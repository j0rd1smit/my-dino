// `npm run test:node [names…]`: every tools/sim/*.test.mjs in its own node process (the real game, no browser: #184,
// notes/testing.md), a few at a time. Names pick files ("touch" → touch.test.mjs). Prints each file's lines, a summary,
// and exits 1 on any failure.
import { readdirSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';

// happy-dom: CI's `npm ci` puts it in the repo's node_modules. Locally it goes into tools/sim/node_modules on its own
// (`npm run setup:sim`): a whole `npm install` would also bring the lock's playwright, which wants a browser build this
// container does not have (the container's own playwright and browser are found when the repo has none).
try { createRequire(import.meta.url).resolve('happy-dom'); } catch {
  console.log('(happy-dom is not installed: npm run setup:sim)');
  const r = spawnSync('npm', ['run', 'setup:sim'], { cwd: fileURLToPath(new URL('../../', import.meta.url)), stdio: 'inherit' });
  if (r.status) process.exit(r.status);
}

const dir = fileURLToPath(new URL('.', import.meta.url));
const only = process.argv.slice(2);
const files = readdirSync(dir).filter((f) => f.endsWith('.test.mjs') && (!only.length || only.some((n) => f.startsWith(n)))).sort();
const width = Math.max(1, Math.min(Number(process.env.JOBS) || 4, cpus().length));
const T0 = Date.now();
let ok = 0, bad = 0, broken = 0, waits = 0;
// A file that builds its own parks (a fixed set, moved by SEED: hide.test.mjs) and says so with `@seeds-by-offset` runs
// again at SEED=10, 20, … when SEEDS asks for more than the gate's 3 (SEEDS=10: four runs, four times the parks).
const jobs = files.flatMap((f) => {
  const more = +process.env.SEEDS > 3 && !process.env.SEED && readFileSync(dir + f, 'utf8').includes('@seeds-by-offset') ? Math.ceil(+process.env.SEEDS / 3) : 1;
  return Array.from({ length: more }, (_, i) => ({ f, env: i ? { SEED: String(i * 10) } : {} }));
});
const one = ({ f, env }) => new Promise((done) => {
  const t0 = Date.now(), out = [], label = f + (env.SEED ? ` (SEED=${env.SEED})` : '');
  const p = spawn(process.execPath, ['--import', fileURLToPath(new URL('./register.mjs', import.meta.url)), dir + f], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env } });
  p.stdout.on('data', (d) => out.push(d)); p.stderr.on('data', (d) => out.push(d));
  p.on('close', (code) => {
    const text = Buffer.concat(out).toString().trimEnd();
    ok += (text.match(/^  ok /gm) ?? []).length; bad += (text.match(/^FAIL /gm) ?? []).length; waits += (text.match(/^WAIT-TIMEOUT /gm) ?? []).length; // (a wait that ran out fails the run, as in the browser's)
    if (code && !/^FAIL /m.test(text)) { broken++; console.log(`FAIL  ${label} did not run to its end (exit ${code})`); }
    console.log(`--- ${label}: ${((Date.now() - t0) / 1000).toFixed(1)} s\n${text}`);
    done();
  });
});
const queue = [...jobs];
await Promise.all(Array.from({ length: width }, async () => { while (queue.length) await one(queue.shift()); }));
console.log(`node tests: ${files.length} files${jobs.length > files.length ? ` (${jobs.length} runs)` : ''}, ${ok} ok, ${bad + broken} failed, ${waits} waits ran out, ${((Date.now() - T0) / 1000).toFixed(1)} s`);
process.exit(bad || broken || waits || !files.length ? 1 : 0);
