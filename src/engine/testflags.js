// Flags for the smoke tests (#60). None of them does anything unless its URL parameter is given:
// a child's game never has them.
//
//   ?seed=N    Math.random is a seeded generator from here on: the same park every run. This module
//              is the first import of main.js, so it runs before any other module's code.
//   ?fixed=1   every simulation step is exactly 1/60 s (game.js frame), whatever the frame rate; and
//              game.advanceUntil() steps the game without drawing (the tests' waits in game time). A trip's iris and the
//              grown-ups' pages closing by themselves run on the game's clock too (ui/hud.js iris, _now).
//   ?calm=1    nothing starts by itself: no rain, squabble or ouch, pile, wish, favourite visit or game
//              of their own. `?calm=weather,games` names only some. A test switches one on again with
//              `game.calm.weather = false` (wishes and games: `game.wishes.off` / `game.together.off`,
//              the switches the game already has). Applied by applyCalm() right after the Game is built.
//   ?hold=1   frames draw the park but never step the game: only the test moves time on (game.advanceUntil), so
//              nothing happens between two of its calls however slow the machine (#184 step 5). A wait on the page
//              alone (smoke-lib's gameWait sends a condition that reads the page to waitForFunction) then never ends,
//              nor does a trip under ?fixed=1: such a page waits with advanceUntil. (No browser page uses it yet.)
//   ?fixed=1 also gives the tests game.every(fn) / game.unwatch(fn): fn runs after every simulation step (a
//              setInterval samples the wall clock, and advanceUntil can run many steps between two of its calls);
//              and game.quiet(keep): the park at rest for a test, one place instead of a copy in every test (#184).
import { pageParams } from './params.js';
const params = pageParams(); // (on the live site no test flag survives: engine/params.js, #218)

if (params.has('seed')) { // (mulberry32, as in engine/rng.js; copied, not imported: this must run before any other module's code)
  let a = (Number(params.get('seed')) || 1) >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const CALM_KINDS = ['weather', 'ouch', 'piles', 'wishes', 'favourites', 'games'];

/** The test flags that need the game: ?calm (below) and, with ?fixed=1, game.every / game.unwatch / game.quiet. */
export function applyTestFlags(G, P = params) { // (P: the node harness passes the address its game was made with, tools/sim/harness.mjs)
  applyCalm(G, P);
  if (!P.has('fixed')) return;
  const watch = new Set(), step = G.step.bind(G);
  G.step = (dt) => { step(dt); for (const f of watch) f(); };
  G.every = (fn) => { watch.add(fn); return fn; };
  G.unwatch = (fn) => { watch.delete(fn); };
  G.quiet = (keep = null) => quiet(G, keep);
}

/**
 * The park at rest for a test: no gifts, moments, games together, new wishes, squabbles or ouches; nothing lying about,
 * nothing in his hand; every dinosaur idle, all but `keep` frozen (none, without keep); the close-up closed. What the
 * tests used to write out by hand, each its own copy (the node harness's H.quiet is this one).
 */
export function quiet(G, keep = null) {
  G._checkMeter = () => {}; G.save.settings.ouch = false; G.director.hold(1e9); G.fx.bubbleAt = () => null;
  G.together.off = true; G.wishes.off = true; G.items.clear(); G._clearHeld(); G.squabble?.cancel(); G._visitDue = null;
  for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  for (const x of G.actors) { x.data.ouch = null; if (x.emote) { x.emote.end?.(x); x.emote = null; } x.emoteQueue.length = 0; x.stop(); x.setState('idle'); x.idleFor = 30; x.frozen = !!keep && x !== keep; }
  if (G.mode === 'visit') G.closeVisit?.();
}

/** ?calm=1 (everything) or ?calm=weather,ouch (only those): wrap the few places where these start by themselves. */
function applyCalm(G, P) {
  const v = P.get('calm');
  if (v === null) return;
  const on = v === '' || v === '1' ? CALM_KINDS : v.split(',').filter((k) => CALM_KINDS.includes(k));
  const C = (G.calm = Object.fromEntries(CALM_KINDS.map((k) => [k, on.includes(k)])));
  const need = (o, name) => { if (typeof o?.[name] !== 'function') throw new Error(`calm: ${name} is gone`); return o[name].bind(o); };
  // rain by itself ('time'), or for thirsty flowers ('thirst'); a test's own start('test') always comes
  const start = need(G.weather, 'start');
  G.weather.start = (why) => (C.weather && why !== 'test' ? false : start(why));
  // squabbles and ouches: the grown-ups' switch, for the length of one care step (never saved)
  const care = need(G, '_careStep');
  G._careStep = (dt) => {
    const S = G.save.settings, was = S.ouch;
    if (C.ouch) S.ouch = false;
    try { care(dt); } finally { S.ouch = was; }
  };
  const canPoop = need(G, 'canPoop');
  G.canPoop = (a) => !C.piles && canPoop(a);
  const go = need(G.favourites, 'go');
  G.favourites.go = (a) => (C.favourites ? false : go(a));
  if (C.wishes) G.wishes.off = true;
  if (C.games) G.together.off = true;
}
