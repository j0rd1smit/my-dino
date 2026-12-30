// The test flags only in a dev build (#218; owner, 30 Dec 2026: "those flags should not be on the live server"). Plain
// node, no game: engine/params.js's filter, every address key the game reads is either a test flag or one of the owner's
// tools, nothing reads the address around pageParams(), and the deploy's own marking (tools/mark-live.mjs) on a copy.
import { readFileSync, readdirSync, statSync, mkdirSync, copyFileSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { check } from './t.mjs';
import { pageParams, LIVE, LIVE_KEYS, TEST_FLAGS } from '../../src/engine/params.js';

const root = new URL('../../', import.meta.url).pathname;
const ALL = '?seed=1&fixed=1&hold=1&calm=1&date=2026-12-25&still=0&q=1&fast=4&open=1&care=9&autostart=1&nosw=1&try=games&slot=try&labs=games&voice=try&utm_source=x';
const keys = (P) => [...new Set(P.keys())].sort();

// 1. the filter
{
  const dev = keys(pageParams(ALL, false)), live = keys(pageParams(ALL, true));
  check('the address in a dev build: every parameter as given; on the live site only a test slot, a lab, the try-out voices (no test flag, nothing else)',
    dev.length === 17 && live.join() === [...LIVE_KEYS].sort().join() && pageParams(ALL, true).get('try') === 'games' && !TEST_FLAGS.some((k) => LIVE_KEYS.includes(k)),
    { dev, live });
}

// 2. the repository is a dev build (the deploy marks its copy, never the source)
check('the repository is a dev build: engine/params.js says LIVE = false (local runs and CI test with the flags)', LIVE === false, { LIVE });

// 3. every key read from the address is classified, and nothing reads it around pageParams()
{
  const files = [];
  const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p); } };
  walk(join(root, 'src'));
  const read = new Map(), around = [];
  for (const f of files) {
    const s = readFileSync(f, 'utf8'), rel = f.slice(root.length);
    for (const m of s.matchAll(/\b(?:params|P|this\.params|pageParams\(\))\.(?:get|has)\('([A-Za-z_]+)'\)/g)) read.set(m[1], [...(read.get(m[1]) ?? []), rel]);
    if (rel !== 'src/engine/params.js' && /new URLSearchParams\(\s*location\.search|[?&]\w+[=\\]\S*\.test\(location\.search\)|location\.search\)\.(?:get|has)/.test(s)) around.push(rel);
  }
  const loose = [...read.keys()].filter((k) => !TEST_FLAGS.includes(k) && !LIVE_KEYS.includes(k));
  check('every address parameter the game reads is a test flag (dev only) or one of the owner\'s tools (live too); none read around pageParams()',
    read.size >= 12 && !loose.length && !around.length && TEST_FLAGS.every((k) => read.has(k)), { read: Object.fromEntries([...read].map(([k, v]) => [k, [...new Set(v)]])), loose, around });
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
  check('the deploy marks its copy live (tools/mark-live.mjs, as .github/workflows/deploy.yml runs it): there the address loses every test flag; marking a copy that is not a dev build fails the deploy',
    ok1 && M.LIVE === true && live.join() === [...LIVE_KEYS].sort().join() && !twice && /mark-live/.test(readFileSync(join(root, '.github/workflows/deploy.yml'), 'utf8')),
    { out: out.trim(), LIVE: M.LIVE, live, twice });
}
