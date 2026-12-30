// Fast checks that need no browser; run before every deployment (and any time you like).
//   node tools/check-site.mjs
// - every JavaScript file parses
// - every relative import points at a file that exists (exact case: GitHub Pages is case-sensitive)
// - the service worker's offline list matches the files of the game
// - English and Dutch have the same text keys
// - JSON files parse, and nothing in the site uses an absolute path (the site lives in a sub-folder)
// - the game uses no array calls newer than what it already needs (Safari 15.4 / Chrome 98)
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
const problems = [];
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
// existsSync is case-insensitive on some laptops; compare against the real directory listing
const exact = (p) => { const d = dirname(p); return existsSync(d) && readdirSync(d).includes(basename(p)); };

const src = walk('src').filter((f) => f.endsWith('.js'));
const scripts = [...src, 'sw.js', ...walk('tools').filter((f) => f.endsWith('.mjs')), ...walk('dev').filter((f) => f.endsWith('.js'))];
for (const f of scripts) {
  try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); }
  catch (e) { problems.push(`${f}: does not parse\n${String(e.stderr).split('\n').slice(0, 6).join('\n')}`); }
}

for (const f of [...src, ...walk('dev').filter((x) => /\.(js|html)$/.test(x))]) {
  const text = readFileSync(f, 'utf8');
  for (const m of text.matchAll(/(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
    const target = join(dirname(f), m[1]);
    if (!exact(target)) problems.push(`${f}: import "${m[1]}" does not exist (check upper / lower case too)`);
  }
}

const sw = readFileSync('sw.js', 'utf8');
const core = [...(/const CORE = \[([\s\S]*?)\];/.exec(sw)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((f) => f !== './');
for (const f of core) if (!exact(f)) problems.push(`sw.js: "${f}" is in the offline list but does not exist`);
for (const f of src) if (!core.includes(f)) problems.push(`sw.js: ${f} is missing from the offline list (CORE)`);

for (const f of ['index.html', 'about/index.html', 'about/nl/index.html', 'css/style.css', 'manifest.webmanifest', 'sw.js', ...src]) {
  const text = readFileSync(f, 'utf8');
  for (const m of text.matchAll(/(?:src|href)=["']\/[^/"']|url\(\s*["']?\/[^/]|(?:fetch|register|import)\(\s*["']\/[^/]|from\s+["']\/[^/]/g)) problems.push(`${f}: absolute path "${m[0]}" breaks when the site is served from a sub-folder`);
}

// The game already needs Safari 15.4 / Chrome 98 (Array at() in save.js, structuredClone in species.js; findLast too).
// Calls newer than that throw on a tablet that runs the rest of the game, at the moment they run (a game's end, a save):
// toSorted, toReversed, toSpliced and an array's with() (Safari 16, Chrome 110), Object / Map.groupBy (Safari 17.4,
// Chrome 117). A loop or a copy does the same (the review of #216)
for (const f of src) {
  const text = readFileSync(f, 'utf8');
  for (const m of text.matchAll(/\.(toSorted|toReversed|toSpliced|with)\(|\b(?:Object|Map)\.groupBy\(/g)) problems.push(`${f}: "${m[0]}" is newer than the browsers the game needs (Safari 15.4, Chrome 98): use a loop or a copy`);
}

for (const f of ['manifest.webmanifest', 'package.json', 'version.json']) {
  try { JSON.parse(readFileSync(f, 'utf8')); } catch (e) { problems.push(`${f}: ${e.message}`); }
}

const i18n = readFileSync('src/engine/i18n.js', 'utf8');
const block = (lang) => {
  const start = i18n.indexOf(`\n  ${lang}: {`);
  if (start < 0) return null;
  let depth = 0, i = i18n.indexOf('{', start);
  const from = i;
  for (; i < i18n.length; i++) { if (i18n[i] === '{') depth++; else if (i18n[i] === '}' && --depth === 0) break; }
  return new Set([...i18n.slice(from, i).matchAll(/^\s{4}([a-zA-Z_][\w]*):/gm)].map((m) => m[1]));
};
const en = block('en'), nl = block('nl');
if (!en || !nl) problems.push('src/engine/i18n.js: could not find the en / nl text blocks');
else {
  for (const k of en) if (!nl.has(k)) problems.push(`i18n: "${k}" has no Dutch text`);
  for (const k of nl) if (!en.has(k)) problems.push(`i18n: "${k}" has no English text`);
}

if (problems.length) { console.log(`${problems.length} problem(s):\n- ${problems.join('\n- ')}`); process.exit(1); }
console.log(`ok – ${scripts.length} scripts parse, ${core.length} files in the offline list, ${en.size} text keys in both languages`);
