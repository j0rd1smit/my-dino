// `npm run test:node [names…]`: every tools/sim/*.test.mjs in its own node process (the real game, no browser: #184,
// notes/testing.md), a few at a time. Names pick files ("touch" → touch.test.mjs). Prints each file's lines, a summary,
// and exits 1 on any failure.
import { readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('.', import.meta.url));
const only = process.argv.slice(2);
const files = readdirSync(dir).filter((f) => f.endsWith('.test.mjs') && (!only.length || only.some((n) => f.startsWith(n)))).sort();
const width = Math.max(1, Math.min(Number(process.env.JOBS) || 4, cpus().length));
const T0 = Date.now();
let ok = 0, bad = 0, broken = 0;
const one = (f) => new Promise((done) => {
  const t0 = Date.now(), out = [];
  const p = spawn(process.execPath, ['--import', fileURLToPath(new URL('./register.mjs', import.meta.url)), dir + f], { stdio: ['ignore', 'pipe', 'pipe'] });
  p.stdout.on('data', (d) => out.push(d)); p.stderr.on('data', (d) => out.push(d));
  p.on('close', (code) => {
    const text = Buffer.concat(out).toString().trimEnd();
    ok += (text.match(/^  ok /gm) ?? []).length; bad += (text.match(/^FAIL /gm) ?? []).length;
    if (code && !/^FAIL /m.test(text)) { broken++; console.log(`FAIL  ${f} did not run to its end (exit ${code})`); }
    console.log(`--- ${f}: ${((Date.now() - t0) / 1000).toFixed(1)} s\n${text}`);
    done();
  });
});
const queue = [...files];
await Promise.all(Array.from({ length: width }, async () => { while (queue.length) await one(queue.shift()); }));
console.log(`node tests: ${files.length} files, ${ok} ok, ${bad + broken} failed, ${((Date.now() - T0) / 1000).toFixed(1)} s`);
process.exit(bad || broken || !files.length ? 1 : 0);
