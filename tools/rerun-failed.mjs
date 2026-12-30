// The nightly run's second look (#184 step 6; the owner, 30 Dec 2026: re-runs "if you see value in them"). Every section
// of the full suite with a failed check runs once more, on its own, to label the failure for whoever reads the run:
//   "fails alone too"  the game or the step is wrong whatever ran before it: a real failure to fix;
//   "passes alone"     it failed only after the sections before it (their leftovers, a busy runner): a race, a flaky
//                      step, a bug as well (CLAUDE.md: file it).
// Only a label, never a retry: the run stays red either way, and nothing here makes a check pass.
//   node tools/rerun-failed.mjs [results.json]   (default: the newest test-results/smoke-*.json; a server must be up)
// At most MAX sections (the job has a time limit). Writes a table to $GITHUB_STEP_SUMMARY when it is set.
import { readFileSync, readdirSync, appendFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const MAX = 3;
const dir = 'test-results';
const say = (lines) => { console.log(lines.join('\n')); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n'); };
const file = process.argv[2] ?? (existsSync(dir) ? readdirSync(dir).filter((f) => /^smoke-.*\.json$/.test(f)).sort().map((f) => join(dir, f)).pop() : null);
if (!file || !existsSync(file)) { say(['### Failed sections, once more alone', '', 'No results of a full run were written (the run died before its end): nothing to re-run.']); process.exit(0); }
mkdirSync(dir, { recursive: true }); // (the re-runs write their results here)
const run = JSON.parse(readFileSync(file, 'utf8'));
const failed = run.checks.filter((c) => !c.ok);
const bySection = new Map();
for (const c of failed) { const k = c.section ?? '(outside a section)'; bySection.set(k, [...(bySection.get(k) ?? []), c.name]); }
const rows = [];
for (const [sec, names] of bySection) {
  if (sec.startsWith('(') || rows.length >= MAX) { rows.push({ sec, names, label: sec.startsWith('(') ? 'not a section: not re-run' : `not re-run (only ${MAX})` }); continue; }
  const out = join(dir, `rerun-${sec}.json`);
  rmSync(out, { force: true }); // (an old re-run's file must not pass for today's)
  const t0 = Date.now();
  const r = spawnSync(process.execPath, ['tools/smoke.mjs', sec], { encoding: 'utf8', env: { ...process.env, RESULTS: out }, timeout: 8 * 60e3 });
  const again = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : null;
  const still = again ? names.filter((n) => again.checks.some((c) => c.name === n && !c.ok)) : [];
  const ran = again ? names.filter((n) => again.checks.some((c) => c.name === n)) : [];
  const label = !again ? `the re-run did not finish (${r.signal ?? 'exit ' + r.status})`
    : still.length ? `fails alone too (${still.length} of ${names.length}): real`
    : ran.length < names.length ? `passes alone, but ${names.length - ran.length} of the failed checks did not run again: look at the log`
    : 'passes alone: a race with the sections before it (a flaky step: file it)';
  rows.push({ sec, names, label, s: Math.round((Date.now() - t0) / 1000), newFails: again ? again.checks.filter((c) => !c.ok && !names.includes(c.name)).map((c) => c.name) : [] });
}
const lines = ['### Failed sections, once more alone (a label, not a retry: the run stays red)', '', `(from ${file}, ${run.at ?? 'no time'})`, '', '| section | failed checks | alone |', '| --- | --- | --- |',
  ...rows.map((x) => `| ${x.sec} | ${x.names.map((n) => n.slice(0, 90).replace(/\|/g, '/')).join('<br>')} | ${x.label}${x.newFails?.length ? ` (and ${x.newFails.length} other check(s) failed alone)` : ''}${x.s != null ? ` · ${x.s} s` : ''} |`)];
say(lines);
