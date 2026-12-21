// Shared by tools/smoke.mjs and its tools/smoke-*.mjs modules (#60): waits in game time, the test flags, sections.
//
// Every page of the full suite opens with TEST_FLAGS: a seeded Math.random and a fixed step (src/engine/testflags.js).
// A wait (`until`) then steps the game inside the page until the condition holds (game.advanceUntil): its timeout
// is in game time (ms / 1000 × fast game seconds: what the old wall-clock wait gave at full speed), the same on a
// slow machine as on a fast one, and the condition is checked after every step, so a short phase is never missed.
// Conditions that are not about the game (the page loading, a DOM animation, a sound) still get their wall-clock
// time: when the game seconds are spent, the rest of `ms` is an ordinary poll.
//   notes/learnings.md, "Writing smoke steps"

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
    console.log(`--- ${name}`);
    try { await fn(); } catch (e) { check(`section "${name}" ran to its end`, false, (e?.stack ?? String(e)).split('\n').slice(0, 6).join('\n   ')); }
    // (pages a failed section left open would go on drawing, and slow down every section after it)
    for (const c of browser?.contexts() ?? []) if (!had.has(c)) await c.close().catch(() => {});
    const s = (Date.now() - T0) / 1000;
    times.push([name, s]);
    console.log(`--- ${name}: ${s.toFixed(0)} s`);
  };
  run.report = () => {
    if (!times.length) return;
    console.log('seconds per section: ' + times.map(([n, s]) => `${n} ${s.toFixed(0)}`).join(', ') + `; total ${(times.reduce((a, [, s]) => a + s, 0) / 60).toFixed(1)} min`);
  };
  return run;
}
