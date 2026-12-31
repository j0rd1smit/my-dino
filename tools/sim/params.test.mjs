// The test flags only in a dev build (#218; owner, 30 Dec 2026: "those flags should not be on the live server"). Plain
// node, no game: engine/params.js's filter, every address key the game reads is either a test flag or one of the owner's
// tools, nothing reads the address around pageParams(), and the deploy's own marking (tools/mark-live.mjs) on a copy.
import { readFileSync, readdirSync, statSync, mkdirSync, copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { check } from './t.mjs';
import { pageParams, LIVE, LIVE_KEYS, TEST_FLAGS } from '../../src/engine/params.js';

const root = new URL('../../', import.meta.url).pathname;
const ALL = '?seed=1&fixed=1&hold=1&calm=1&date=2026-12-25&still=0&q=1&fast=4&open=1&care=9&autostart=1&nosw=1&try=games&slot=try&labs=games&voice=try&games=10&lv=jigsaw.8,memory.3&utm_source=x';
const keys = (P) => [...new Set(P.keys())].sort();

// 1. the filter
{
  const dev = keys(pageParams(ALL, false)), live = keys(pageParams(ALL, true));
  check('the address in a dev build: every parameter as given; on the live site only a test slot, a lab, the try-out voices, his levels in a try (no test flag, nothing else)',
    dev.length === 19 && live.join() === [...LIVE_KEYS].sort().join() && pageParams(ALL, true).get('try') === 'games' && !TEST_FLAGS.some((k) => LIVE_KEYS.includes(k)),
    { dev, live });
}

// 2. the repository is a dev build (the deploy marks its copy, never the source)
check('the repository is a dev build: engine/params.js says LIVE = false (local runs and CI test with the flags)', LIVE === false, { LIVE });

// 3. every key read from the address is classified, and nothing reads it around pageParams(). Broad on purpose (review of
//    #218: a narrower scan let `new URL(location.href).searchParams`, `location.search.includes(…)`, double quotes, a
//    reader under another name and `pageParams(location.search, false)` slip past): any touch of the address outside
//    params.js must be on the short list of lines that read no flag, pageParams() is never called with arguments in the
//    game, and every .get/.has('…') in a file that reads parameters counts as a key.
{
  const files = [];
  const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p); } };
  walk(join(root, 'src'));
  // (the lines that touch the address and read no flag: the scenarios list's URL, the address rewrite after a transfer,
  // the empty parameters a test game gets)
  const ALLOWED = [/fetch\(new URL\('dev\/scenarios\.json', location\.href\)/, /history\.replaceState\(null, '', location\.pathname \+ location\.search\)/, /this\.params = params \?\? new URLSearchParams\(\)/];
  const read = new Map(), around = [], args = [];
  for (const f of files) {
    const s = readFileSync(f, 'utf8'), rel = f.slice(root.length);
    if (rel === 'src/engine/params.js') continue;
    s.split('\n').forEach((line, i) => {
      if (/location\s*\.\s*(search|href)|searchParams|URLSearchParams\s*\(/.test(line) && !ALLOWED.some((a) => a.test(line))) around.push(`${rel}:${i + 1}`);
      if (/pageParams\(\s*[^)\s]/.test(line)) args.push(`${rel}:${i + 1}`);
    });
    if (!/pageParams|\.params\b|\bparams\b/.test(s)) continue;
    for (const m of s.matchAll(/\.(?:get|has)\(\s*(['"`])([A-Za-z_]+)\1\s*\)/g)) read.set(m[2], [...(read.get(m[2]) ?? []), rel]);
  }
  const loose = [...read.keys()].filter((k) => !TEST_FLAGS.includes(k) && !LIVE_KEYS.includes(k));
  check('every address parameter the game reads is a test flag (dev only) or one of the owner\'s tools (live too); nothing touches the address around pageParams(), nor calls it with a live switch of its own',
    read.size >= 12 && !loose.length && !around.length && !args.length && TEST_FLAGS.every((k) => read.has(k)), { read: Object.fromEntries([...read].map(([k, v]) => [k, [...new Set(v)]])), loose, around, args });
}

// 4. the deploy's marking, on a copy
{
  const dir = mkdtempSync(join(tmpdir(), 'live-'));
  mkdirSync(join(dir, 'src/engine'), { recursive: true });
  copyFileSync(join(root, 'src/engine/params.js'), join(dir, 'src/engine/params.js'));
  let out = '', ok1 = true;
  try { out = execFileSync(process.execPath, [join(root, 'tools/mark-live.mjs'), dir], { encoding: 'utf8' }); } catch (e) { ok1 = false; out = String(e.stderr ?? e); }
  const M = await import(pathToFileURL(join(dir, 'src/engine/params.js')).href + '?live');
  let twice = true; try { execFileSync(process.execPath, [join(root, 'tools/mark-live.mjs'), dir], { stdio: 'pipe' }); } catch { twice = false; }
  const live = keys(M.pageParams(ALL));
  // the workflow runs it for real: an uncommented line in the step that collects the site, after the copy and before
  // anything is uploaded (a comment, or the line moved after the upload, passed the old check: review of #218)
  const wf = readFileSync(join(root, '.github/workflows/deploy.yml'), 'utf8').split('\n');
  const cpAt = wf.findIndex((l) => /^\s+cp -r .*\bsrc\b.* _site\/\s*$/.test(l));
  const markAt = wf.findIndex((l) => /^\s+node tools\/mark-live\.mjs _site\s*$/.test(l));
  const upAt = wf.findIndex((l) => /upload-pages-artifact/.test(l));
  const stepOf = (i) => { for (let j = i; j >= 0; j--) if (/^\s+- (name|uses|id):/.test(wf[j])) return j; return -1; };
  const deployMarks = { cpAt, markAt, upAt, ok: cpAt > 0 && markAt > cpAt && markAt < upAt && stepOf(markAt) === stepOf(cpAt) };
  check('the deploy marks its copy live (tools/mark-live.mjs, as .github/workflows/deploy.yml runs it): there the address loses every test flag; marking a copy that is not a dev build fails the deploy',
    ok1 && M.LIVE === true && live.join() === [...LIVE_KEYS].sort().join() && !twice && deployMarks.ok,
    { out: out.trim(), LIVE: M.LIVE, live, twice, deployMarks });
  rmSync(dir, { recursive: true, force: true });
}
