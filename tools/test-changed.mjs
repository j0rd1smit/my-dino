// npm run test:changed: the loop before a push (#184 step 6; the owner, 30 Dec 2026: "if you see value in them"). Runs
// the node test files and the browser sections that touch what changed since origin/main (committed or not), and says
// why each was picked. A help while working, not a gate: the gates before a push stay as CLAUDE.md says.
//   npm run test:changed              node files, then the browser sections (a server must be up; BROWSER=0: node only)
//   npm run test:changed -- --dry     only say which and why (FILES=a,b: for those files instead of the changes)
// When in doubt it picks more, never less (review of #218: picking by mention let a change to the HUD run 2 files):
// - node: a changed node test runs; a helper it imports runs those that import it; a games file (scenes/games, the
//   table, a helper only the games use) runs the files that name it (or name a module that imports it), and a helper
//   several games share runs every game's file; ANY other change to the game or the harness (the park's modules, the
//   engine, index.html, the scenarios, the fixtures, vendor/, package.json) runs every file.
// - browser: a smoke module its section (a module the story calls: the story); the games "games"; css or index.html the
//   whole suite; other game code the sections whose module uses it by name, and the story (the one walk through it all).
// - a changed file that picks nothing says so, and everything runs.
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { posix } from 'node:path';

process.chdir(new URL('..', import.meta.url).pathname); // (from any folder: the checkout this script is in)
const dry = process.argv.includes('--dry');
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).split('\n').filter(Boolean);
const base = process.env.BASE_REF ?? 'origin/main';
const changed = process.env.FILES ? process.env.FILES.split(',')
  : [...new Set([...git('diff', '--name-only', base), ...git('ls-files', '--others', '--exclude-standard')])];
const NOTES = /^(notes\/|README|CLAUDE\.md|GUIDE|about\/|\.github\/ISSUE)/;
const code = changed.filter((f) => !NOTES.test(f));
if (!code.length) { console.log(`test:changed: nothing but notes changed since ${base}`); process.exit(0); }

const tests = readdirSync('tools/sim').filter((f) => f.endsWith('.test.mjs')).sort();
const text = Object.fromEntries(tests.map((f) => [f, readFileSync(`tools/sim/${f}`, 'utf8')]));
const srcFiles = git('ls-files', 'src').filter((f) => f.endsWith('.js') && existsSync(f));
const deps = new Map(srcFiles.map((g) => [g, [...readFileSync(g, 'utf8').matchAll(/(?:from|import)\s*\(?\s*'(\.[^']+)'/g)].map((m) => posix.join(posix.dirname(g), m[1]))]));
const importers = (f) => srcFiles.filter((g) => deps.get(g).includes(f));
const GAMES = /^src\/scenes\/(table\.js|games\/)/;
/** A helper only the games import (dino/connect4.js); `shared`: several of them do (dino/skill.js: the level rule). */
const gamesOnly = (f, shared = false) => { const by = importers(f); return by.length > (shared ? 1 : 0) && by.every((g) => GAMES.test(g)); };
const GAMES_TESTS = /^(table|memory|connect4|jigsaw|whois|hide|song|spotdiff|games)[-.]/;
const names = (t, f) => { const stem = f.split('/').pop().replace(/\.(m?js|css)$/, ''), tail = f.split('/').slice(-2).join('/');
  return text[t].includes(tail) || [stem, stem.split('-')[0]].some((x) => t.startsWith(x + '.') || t.startsWith(x + '-')); };

// ---- node
const why = new Map(); // test → reason
const add = (t, r) => { if (!why.has(t)) why.set(t, r); };
const all = (r) => { for (const t of tests) add(t, r); };
const libs = (f) => { const n = f.split('/').pop(); return [n, ...readdirSync('tools/sim').filter((x) => /^lib-.*\.mjs$/.test(x) && readFileSync(`tools/sim/${x}`, 'utf8').includes(`'./${n}'`))]; };
const nothing = [];
for (const f of code) {
  const before = why.size;
  if (!existsSync(f)) all(`${f} was deleted`);
  else if (/^tools\/sim\/[\w-]+\.test\.mjs$/.test(f)) add(f.split('/').pop(), 'changed');
  else if (/^tools\/sim\/lib-[\w-]+\.mjs$/.test(f)) { for (const t of tests) if (libs(f).some((l) => text[t].includes(`'./${l}'`))) add(t, `imports ${f.split('/').pop()}`); }
  else if (/^tools\/sim\//.test(f) || /^(index\.html|dev\/scenarios\.json|tools\/fixtures\/|vendor\/|package(-lock)?\.json)/.test(f)) all(`the harness or what it loads: ${f}`);
  else if (f.startsWith('src/') && (GAMES.test(f) || gamesOnly(f))) {
    if (gamesOnly(f, true)) for (const t of tests) if (GAMES_TESTS.test(t)) add(t, `the games use ${f}`);
    // the files that name it; when none does, those that name a module importing it (two levels: fossil-draw.js → whois.js)
    let from = [f], seen = new Set(), hit = false;
    for (let depth = 0; depth < 3 && from.length && !hit; depth++) {
      for (const g of from) for (const t of tests) if (names(t, g)) { add(t, g === f ? `names ${f}` : `names ${g}, which imports ${f}`); hit = true; }
      from.forEach((g) => seen.add(g));
      from = [...new Set(from.flatMap(importers))].filter((g) => !seen.has(g) && !/^src\/(game|main)\.js$/.test(g));
    }
  } else if (f.startsWith('src/')) all(`the park's code: ${f}`);
  else if (/^(\.github\/workflows\/|tools\/mark-live\.mjs$)/.test(f)) for (const t of tests) if (text[t].includes(f.split('/').pop())) add(t, `reads ${f}`); // (params.test checks the deploy's live mark)
  if (why.size === before && !/^(tools\/(smoke|quick-smoke|shot|pace|monkey)|css\/|sw\.js|assets\/|\.github\/)/.test(f) && !/^tools\/sim\/lib-/.test(f)) nothing.push(f);
}

// ---- browser
const smoke = readFileSync('tools/smoke.mjs', 'utf8');
const sectionAt = (i) => [...smoke.slice(0, i).matchAll(/await section\('([\w-]+)'/g)].pop()?.[1];
/** The sections that run a smoke module's steps: where smoke.mjs calls what it imports from it. */
const sectionsOf = (mod) => {
  const fns = [...smoke.matchAll(new RegExp(`import \\{([^}]*)\\} from '\\./${mod}\\.mjs'`, 'g'))].flatMap((m) => m[1].split(',').map((x) => x.trim()));
  const out = new Set();
  for (const fn of fns) for (const m of smoke.matchAll(new RegExp(`\\b${fn}\\(`, 'g'))) { const s = sectionAt(m.index); if (s) out.add(s); }
  return [...out];
};
const smokeMods = readdirSync('tools').filter((f) => /^smoke-[\w-]+\.mjs$/.test(f) && f !== 'smoke-lib.mjs');
const secs = new Map();
const sec = (s, r) => { if (!secs.has(s)) secs.set(s, r); };
for (const f of code) {
  const m = f.match(/^tools\/(smoke-[\w-]+)\.mjs$/);
  if (m && m[1] !== 'smoke-lib') {
    const got = sectionsOf(m[1].startsWith('smoke-games') ? 'smoke-games' : m[1]);
    for (const s of got) sec(s, `changed ${f}`);
    if (!got.length) sec('*', `changed ${f}, which no section calls by name`);
  } else if (/^(css\/|index\.html$|tools\/smoke(-lib)?\.mjs$|vendor\/|sw\.js$|package(-lock)?\.json$)/.test(f)) sec('*', `changed ${f} (the whole suite)`);
  else if (f === 'dev/scenarios.json' || f.startsWith('dev/scenarios')) { sec('scenarios', `changed ${f}`); sec('story', `changed ${f}`); }
  else if (f === 'tools/quick-smoke.mjs') sec('quick', `changed ${f} (npm run test:quick)`);
  else if (f.startsWith('src/') && (GAMES.test(f) || gamesOnly(f))) sec('games', `changed ${f}`);
  else if (f.startsWith('src/')) {
    sec('story', `changed ${f}`);
    // (and the sections whose module uses it: G.speech, game.visitors, 'gifttoys2' …)
    const stem = f.split('/').pop().replace(/\.js$/, '');
    if (stem.length >= 4) for (const mod of smokeMods) {
      const T = readFileSync(`tools/${mod}`, 'utf8');
      if (T.includes(f.slice(4)) || new RegExp(`\\.${stem}\\b|['"/]${stem}['".]`).test(T)) for (const s of sectionsOf(mod.replace('.mjs', ''))) sec(s, `${mod} uses ${stem}`);
    }
  }
}

console.log(`test:changed since ${base}: ${code.length} file(s)`);
if (nothing.length) { console.log(`picks nothing for ${nothing.join(', ')}: everything runs`); all(`nothing picks ${nothing[0]}`); sec('*', `nothing picks ${nothing[0]}`); }
console.log(`node (${why.size} of ${tests.length}):\n` + [...why].map(([t, r]) => `  ${t.replace('.test.mjs', '')}  (${r})`).join('\n'));
const quick = secs.delete('quick');
console.log('browser: ' + (secs.has('*') ? `the whole suite (${secs.get('*')})` : [...secs].map(([s, r]) => `${s} (${r})`).join(', ') || 'none') + (quick ? '; and the quick smoke' : ''));
if (dry) process.exit(0);
const ok = (r) => r.status === 0; // (a run killed by a signal has status null: not a pass)
let good = true;
if (why.size) good = ok(spawnSync(process.execPath, ['tools/sim/run.mjs', ...[...why.keys()].map((t) => t.replace('.mjs', ''))], { stdio: 'inherit' })) && good;
if (process.env.BROWSER !== '0' && quick) good = ok(spawnSync(process.execPath, ['tools/quick-smoke.mjs'], { stdio: 'inherit' })) && good;
if (process.env.BROWSER !== '0' && secs.size) good = ok(spawnSync(process.execPath, ['tools/smoke.mjs', ...(secs.has('*') ? [] : [...secs.keys()])], { stdio: 'inherit' })) && good;
process.exit(good ? 0 : 1);
