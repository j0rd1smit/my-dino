// The page's address parameters (#218). The test flags (engine/testflags.js: ?seed, ?fixed, ?calm, …) work only in a
// dev build: the local server and CI's test runs. The deploy marks the copy it publishes as live (tools/mark-live.mjs,
// run by .github/workflows/deploy.yml, writes LIVE = true into _site/src/engine/params.js), and there only the
// parameters below survive: the owner's play-test tools. Everything that reads the address goes through pageParams()
// (tools/sim/params.test.mjs checks it). Owner, 30 Dec 2026: "those flags should not be on the live server".
// No imports: testflags.js, the first module of the page, reads it before anything else runs.

export const LIVE = false;

/** What works on the live site too, the owner's play-test tools: a test slot (?try=<id>, ?slot=<name>: dev/scenarios.html),
 *  a lab in it (?labs=), the try-out voices (?voice=try), their games often (?games=N: the "play-together" scenario says
 *  so; review of #218), his levels in a try (?lv=jigsaw.8,memory.3 with ?try= only: dev/scenarios.html's pickers, #228).
 *  None of them is ever in the child's address. */
export const LIVE_KEYS = ['try', 'slot', 'labs', 'voice', 'games', 'lv'];
/** The test flags: a dev build only (and anything else the address carries). */
export const TEST_FLAGS = ['seed', 'fixed', 'hold', 'calm', 'date', 'still', 'q', 'fast', 'open', 'care', 'autostart', 'nosw'];

/** The page's address parameters, read when asked (node plays many pages in one process); live: only LIVE_KEYS. */
export function pageParams(search = typeof location === 'undefined' ? '' : location.search, live = LIVE) {
  const P = new URLSearchParams(search);
  if (live) for (const k of [...P.keys()]) if (!LIVE_KEYS.includes(k)) P.delete(k);
  return P;
}
