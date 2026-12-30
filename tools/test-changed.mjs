// npm run test:changed: the loop before a push (#184 step 6; the owner, 30 Dec 2026: "if you see value in them"). Runs
// the node test files and the browser sections that touch what changed since origin/main (committed or not), and says
// why each was picked. A help while working, not a gate: the gates before a push stay as CLAUDE.md says.
//   npm run test:changed              node files, then the browser sections (a server must be up; BROWSER=0: node only)
//   npm run test:changed -- --dry     only say which and why
// Node: a file is picked when it changed, when a helper it imports changed, or when it names a changed module (its
// path, or the module's name as the start of the test's name: games/hide.js → hide.test). A changed core module (the
// game, the engine, the harness) picks them all, and so does a changed module no test names (better all than none).
// Browser: a changed smoke module picks its section; a change in the games picks "games"; any other change to the game
// picks "story", the one walk through the core; css picks the whole suite (layout is what the browser is for).
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';

const dry = process.argv.includes('--dry');
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).split('\n').filter(Boolean);
const base = process.env.BASE_REF ?? 'origin/main';
const changed = process.env.FILES ? process.env.FILES.split(',') // (FILES=a,b: say what those would pick)
  : [...new Set([...git('diff', '--name-only', base), ...git('ls-files', '--others', '--exclude-standard')])];
const code = changed.filter((f) => /^(src|tools|css|index\.html|sw\.js|dev\/scenarios)/.test(f));
if (!code.length) { console.log(`test:changed: nothing but notes changed since ${base}`); process.exit(0); }

// ---- node
// (a module that only the games import: dino/connect4.js, dino/skill.js, …)
const srcFiles = git('ls-files', 'src').filter((f) => f.endsWith('.js'));
const deps = new Map(srcFiles.map((g) => [g, [...readFileSync(g, 'utf8').matchAll(/(?:from|import)\s*\(?\s*'(\.[^']+)'/g)].map((m) => posix.join(posix.dirname(g), m[1]))]));
const importers = (f) => srcFiles.filter((g) => deps.get(g).includes(f));
const GAMES = /^src\/scenes\/(table\.js|games\/)/;
/** A helper only the games import (dino/connect4.js); `shared`: several of them do (dino/skill.js: the level rule). */
const gamesOnly = (f, shared = false) => {
  if (!f.startsWith('src/') || GAMES.test(f)) return false;
  const by = importers(f);
  return by.length > (shared ? 1 : 0) && by.every((g) => GAMES.test(g));
};
const GAMES_TESTS = /^(table|memory|connect4|jigsaw|whois|hide|song|spotdiff|games)[-.]/;
const CORE = /^(src\/(game|main|three|holidays|ladder)\.js|src\/engine\/|src\/dino\/(actor|model|build|species|growth)\.js|tools\/sim\/(harness|t|run|register)\.mjs|vendor\/)/;
const tests = readdirSync('tools/sim').filter((f) => f.endsWith('.test.mjs')).sort();
const text = Object.fromEntries(tests.map((f) => [f, readFileSync(`tools/sim/${f}`, 'utf8')]));
const why = new Map(); // test → reason
const add = (t, r) => { if (!why.has(t)) why.set(t, r); };
const core = code.filter((f) => CORE.test(f));
// a changed test helper, and the helpers that import it (one level: lib-story.mjs imports lib-play.mjs)
const libs = (f) => { const n = f.split('/').pop(); return [n, ...readdirSync('tools/sim').filter((x) => /^lib-.*\.mjs$/.test(x) && readFileSync(`tools/sim/${x}`, 'utf8').includes(`'./${n}'`))]; };
const unnamed = [];
const names = (t, f) => { const stem = f.split('/').pop().replace(/\.(m?js|css)$/, ''), tail = f.split('/').slice(-2).join('/');
  return text[t].includes(tail) || [stem, stem.split('-')[0]].some((x) => t.startsWith(x + '.') || t.startsWith(x + '-')); };
if (core.length) for (const t of tests) add(t, `core: ${core[0]}`);
else for (const f of code) {
  const stem = f.split('/').pop().replace(/\.(m?js|css)$/, ''), tail = f.split('/').slice(-2).join('/');
  let hit = false;
  for (const t of tests) {
    const T = text[t];
    if (`tools/sim/${t}` === f) { add(t, 'changed'); hit = true; }
    else if (f.startsWith('tools/sim/') && libs(f).some((l) => T.includes(`'./${l}'`))) { add(t, `imports ${f.split('/').pop()}`); hit = true; }
  }
  if (f.startsWith('src/')) {
    // the tests that name it; when none does, those that name a module importing it (two levels: fossil-draw.js → whois.js)
    let from = [f], seen = new Set();
    for (let depth = 0; depth < 3 && from.length && !hit; depth++) {
      for (const g of from) for (const t of tests) if (names(t, g)) { add(t, g === f ? `names ${tail}` : `names ${g.split('/').slice(-2).join('/')}, which imports ${tail}`); hit = true; }
      from.forEach((g) => seen.add(g));
      from = [...new Set(from.flatMap(importers))].filter((g) => !seen.has(g) && !CORE.test(g));
    }
  }
  if (gamesOnly(f, true)) for (const t of tests) if (GAMES_TESTS.test(t)) { add(t, `the games use ${tail}`); hit = true; }
  if (!hit && f.startsWith('src/')) unnamed.push(f);
}
if (unnamed.length) for (const t of tests) add(t, `no test names ${unnamed[0]}`);

// ---- browser
const smoke = readFileSync('tools/smoke.mjs', 'utf8');
const sectionOf = (mod) => { // (the section whose steps come from tools/<mod>.mjs)
  const names = [...smoke.matchAll(new RegExp(`import \\{([^}]*)\\} from '\\./${mod}\\.mjs'`, 'g'))].flatMap((m) => m[1].split(',').map((x) => x.trim()));
  return [...smoke.matchAll(/await section\('([\w-]+)', \(\) => (\w+)\(/g)].filter((m) => names.includes(m[2])).map((m) => m[1]);
};
const secs = new Map();
for (const f of code) {
  const m = f.match(/^tools\/(smoke-[\w-]+)\.mjs$/);
  if (m) { const mod = m[1].startsWith('smoke-games') ? 'smoke-games' : m[1]; for (const s of sectionOf(mod)) secs.set(s, `changed ${f}`); }
  else if (GAMES.test(f) || gamesOnly(f)) secs.set('games', `changed ${f}`);
  else if (/^css\//.test(f) || f === 'index.html') secs.set('*', `changed ${f} (layout: the whole suite)`);
  else if (/^src\//.test(f) && !secs.has('story')) secs.set('story', `changed ${f}`);
  else if (f === 'tools/smoke.mjs' || f === 'tools/smoke-lib.mjs') secs.set('*', `changed ${f}`);
}

console.log(`test:changed since ${base}: ${code.length} file(s)`);
console.log(`node (${why.size} of ${tests.length}):\n` + [...why].map(([t, r]) => `  ${t.replace('.test.mjs', '')}  (${r})`).join('\n'));
console.log('browser: ' + (secs.has('*') ? `the whole suite (${secs.get('*')})` : [...secs].map(([s, r]) => `${s} (${r})`).join(', ') || 'none'));
if (dry) process.exit(0);
let bad = 0;
if (why.size) bad |= spawnSync(process.execPath, ['tools/sim/run.mjs', ...[...why.keys()].map((t) => t.replace('.mjs', ''))], { stdio: 'inherit' }).status;
if (process.env.BROWSER !== '0' && secs.size) bad |= spawnSync(process.execPath, ['tools/smoke.mjs', ...(secs.has('*') ? [] : [...secs.keys()])], { stdio: 'inherit' }).status;
process.exit(bad ? 1 : 0);
