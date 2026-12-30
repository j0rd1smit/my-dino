// Shared by tools/smoke.mjs and its tools/smoke-*.mjs modules (#60): waits in game time, the test flags, sections.
//
// Every page of the full suite opens with TEST_FLAGS: a seeded Math.random and a fixed step (src/engine/testflags.js).
// A wait (`until`) then steps the game inside the page until the condition holds (game.advanceUntil): its timeout
// is in game time (ms / 1000 × fast game seconds: what the old wall-clock wait gave at full speed), the same on a
// slow machine as on a fast one, and the condition is checked after every step, so a short phase is never missed.
// Conditions that are not about the game (the page loading, a DOM animation, a sound) still get their wall-clock
// time: when the game seconds are spent, the rest of `ms` is an ordinary poll.
//   notes/learnings.md, "Writing smoke steps"

/**
 * A local server must serve this checkout. A server left running from another worktree on the same port answered, the
 * new one could not listen, and the suite tested that worktree's files (30 Dec 2026: two full runs passed on the wrong
 * code). A few files compared byte for byte; a remote BASE is not checked. Exits the run when they differ.
 */
export async function sameCheckout(base) {
  if (!/\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(base)) return;
  const { readFileSync } = await import('node:fs');
  for (const f of ['index.html', 'src/game.js', 'src/scenes/table.js', 'src/dino/actor.js']) {
    const here = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    let served = null;
    try { served = await (await fetch(`${base}/${f}`)).text(); } catch { /* (no server: the first page load says so) */ return; }
    if (served !== here) {
      console.log(`FAIL  the server at ${base} does not serve this checkout (${f} differs): another server holds the port (a worktree's?). Stop it, or set BASE.`);
      process.exit(2);
    }
  }
}

/** Added to every game address in the suite. ?calm= is chosen per page (see testflags.js). */
export const TEST_FLAGS = '&seed=1&fixed=1';

const DOM = /document\.|classList|getComputedStyle|getBoundingClientRect|getAnimations|dataset|\.hidden\b|\.style\b|textContent|isConnected/;
const fnSrc = (js) => (typeof js === 'function' ? `(${js})()` : js);

/**
 * Wait for `js` (an expression, or a function without arguments) to be true in the page: in game time when the page
 * runs ?fixed=1, else (no game yet, a page without the flag) by polling. Resolves like page.waitForFunction (a
 * handle), rejects on timeout.
 */
export async function gameWait(page, js, ms = 60000, polling = 100) {
  const t0 = Date.now();
  const src = fnSrc(js);
  // a condition on the page (a class, a style, a rectangle) is mostly about its animations and timers, which run on the
  // wall clock: polled while the game plays on at its frame pace, as before. Stepping the game meanwhile raced it tens of
  // game seconds ahead in a 1.4 s pop-in (a coach hint came that the step had not waited for).
  if (DOM.test(src)) return page.waitForFunction(js, null, { timeout: ms, polling });
  // ('nav': the page went away meanwhile, a reload or a new address: the rest is a poll, as before)
  const r = await page.evaluate(async ([src, ms]) => {
    const G = window.game;
    if (!G || !G.fixed || !G.advanceUntil || G._advancing) return 'poll';
    const f = new Function(`return (${src});`);
    return (await G.advanceUntil(f, (ms / 1000) * Math.max(1, G.fast))) ? 'ok' : 'spent';
  }, [src, ms]).catch((e) => { if (/context was destroyed|navigat/i.test(e.message)) return 'nav'; throw e; });
  if (r === 'ok') return true;
  const left = Math.max(r === 'spent' ? 1 : ms, ms - (Date.now() - t0));
  return page.waitForFunction(js, null, { timeout: left, polling });
}

// Waits that ran out (#184, notes/testing.md). A step may let a wait run out on purpose (it then checks what it found),
// but it must never be silent: a silent one let "a reload in the middle of a tug" pass every night on CI with no tug to
// reload. Each one is printed at once (WAIT-TIMEOUT file:line) and counted in the run's summary.
export const waitsOut = [];
const callSite = () => {
  const l = new Error().stack.split('\n').slice(1).find((x) => /tools\/[\w-]+\.mjs:\d+/.test(x) && !/smoke-lib\.mjs/.test(x));
  const m = l?.match(/tools\/([\w-]+\.mjs):(\d+)/);
  return m ? `${m[1]}:${m[2]}` : '?';
};
const noteOut = (js, ms, at) => {
  const what = String(js ?? '').replace(/\s+/g, ' ').slice(0, 140);
  waitsOut.push({ at, ms: ms ?? null, what });
  console.log(`WAIT-TIMEOUT ${at}${ms ? ` (${ms} ms)` : ''} ${what}`);
};
/** A wait that may run out: resolves true or false, and one that ran out is printed and counted. `soft(fn)` wraps a wait. */
export const soft = (fn) => (js, ms, ...rest) => { const at = callSite(); return Promise.resolve().then(() => fn(js, ms, ...rest)).then(() => true, () => { noteOut(js, ms, at); return false; }); };
/** For `.catch(timedOut())` on a wait whose timeout a step allows: printed and counted, never silent. */
export const timedOut = (what = '') => { const at = callSite(); return () => noteOut(what, null, at); };

// Seconds per check, and a JSON record of every run (#184, notes/testing.md): where the minutes go, the before/after
// measure, and which waits ran out. A check's seconds are the time since the check before it (in its section: the
// section's start), so they include the setup it needed.
const rec = { checks: [], sections: [], section: null, t: Date.now(), t0: Date.now() };
/** Wrap a check's printer: `print(name, ok, extra, seconds)`. Returns check(name, ok, extra). */
export function timedCheck(print) {
  return (name, ok, extra = '') => {
    const now = Date.now(), s = (now - rec.t) / 1000;
    rec.t = now;
    rec.checks.push({ section: rec.section, name: String(name).slice(0, 200), ok: !!ok, s: +s.toFixed(1) });
    print(name, ok, extra, s);
  };
}
/** The run's summary (the slowest checks, the waits that ran out) and its JSON (test-results/, or RESULTS=path; RESULTS=0: none). */
export async function finishRun(label) {
  const slow = [...rec.checks].sort((a, b) => b.s - a.s).slice(0, 8);
  console.log(`--- slowest checks: ${slow.map((c) => `${c.s} s ${c.section ?? ''} · ${c.name.slice(0, 60)}`).join('\n    ')}`);
  console.log(`--- waits that ran out: ${waitsOut.length}${waitsOut.length ? '\n    ' + waitsOut.map((w) => `${w.at} ${w.what.slice(0, 80)}`).join('\n    ') : ''}`);
  if (process.env.RESULTS === '0') return;
  const { mkdirSync, writeFileSync } = await import('node:fs');
  const file = process.env.RESULTS || `test-results/${label}-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.json`;
  try {
    if (!process.env.RESULTS) mkdirSync('test-results', { recursive: true });
    writeFileSync(file, JSON.stringify({ label, at: new Date().toISOString(), minutes: +((Date.now() - rec.t0) / 60000).toFixed(2), ok: rec.checks.filter((c) => c.ok).length,
      failed: rec.checks.filter((c) => !c.ok).length, sections: rec.sections, waitsOut, checks: rec.checks }, null, 1));
    console.log(`--- results: ${file}`);
  } catch (e) { console.log(`--- results not written: ${e.message}`); }
}

/** The page's game goes on for `sec` game seconds (stepped, not waited for). */
export async function advance(page, sec) {
  const ok = await page.evaluate(async (sec) => { const G = window.game; if (!G?.advanceUntil || !G.fixed) return false; await G.advanceUntil(() => false, sec); return true; }, sec);
  if (!ok) await page.waitForTimeout(sec * 1000); // (a page without ?fixed=1: real time)
}

/**
 * Sections: a failure (an exception, a timeout) ends its section with a FAIL line and the run goes on with the next.
 * Seconds per section are printed. `only` (the command line's names) runs just those sections.
 */
export function sections(check, only = [], browser = null) {
  const times = [];
  const run = async (name, fn) => {
    if (only.length && !only.includes(name)) return;
    const T0 = Date.now(), had = new Set(browser?.contexts() ?? []);
    rec.section = name; rec.t = T0;
    console.log(`--- ${name}`);
    try { await fn(); } catch (e) { check(`section "${name}" ran to its end`, false, (e?.stack ?? String(e)).split('\n').slice(0, 6).join('\n   ')); }
    // (pages a failed section left open would go on drawing, and slow down every section after it)
    for (const c of browser?.contexts() ?? []) if (!had.has(c)) await c.close().catch(() => {});
    const s = (Date.now() - T0) / 1000;
    times.push([name, s]); rec.sections.push({ name, s: +s.toFixed(1) });
    rec.section = null; // (a check after the sections, the run's own "no page errors", is not the last section's: review of #218)
    console.log(`--- ${name}: ${s.toFixed(0)} s`);
  };
  run.report = () => {
    if (!times.length) return;
    console.log('seconds per section: ' + times.map(([n, s]) => `${n} ${s.toFixed(0)}`).join(', ') + `; total ${(times.reduce((a, [, s]) => a + s, 0) / 60).toFixed(1)} min`);
  };
  return run;
}
