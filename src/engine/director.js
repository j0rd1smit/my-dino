// The director (#78, notes/engine-review.md): one answer to "is the stage free?", and the big moments worked out
// from the save instead of being started by whatever happened last.
//
// Before it, about twenty places each wrote their own "is the stage free?" and they disagreed (a gift could open at
// night, a growing-up show could start under a present flying in). A refused moment came back only by chance: the
// next star had to land. Now:
// - every check names a KIND, and STAGE lists, per kind, the FACTS that block it. A new big state is added to FACTS
//   once and to the kinds it should block, in this one file;
// - every half second of game time the director asks the save whether a moment is owed (a present that waits, a
//   favourite thing, a nest, a full star meter) and lands it when the stage is free (Game._checkMeter). A refused
//   moment simply comes on a later tick. `hold(sec)` keeps the moments back for a while: after the start, a trip, a
//   gift's scene, the morning, a growing-up show, a star on its way to the meter.
// Logic runs on game time (Game.step): the star's and the present's flights are pictures only (hud.flyStar,
// hud.flyPresent); what they do happens on the game clock, so a hidden tab or a slow phone cannot reorder it.

/** The facts that can block the stage. Each returns true when it blocks. */
/** Five minutes without a touch: nobody is watching any more (no new game, no box opening by itself; #64's still rule
 *  covers the rest). Together re-exports it. */
export const NOBODY = 300;

export const FACTS = {
  off: (G) => !G.started, // the start: the eggs to choose from, before the first baby
  away: (G) => !!G.travelling, // on the way to another place
  night: (G) => !!G.night,
  still: (G) => !!G.still, // nobody has touched the screen for a minute (#64)
  mode: (G) => G.mode !== 'play', // a close-up, the binoculars, a present's scene, the intro
  scene: (G) => !!G.rewards?.active, // a present's or an egg's scene
  show: (G) => !!G.growShow, // a growing-up show
  flying: (G) => !!G.presentFlying, // a gift box on its way from the meter into the park
  present: (G) => !!G.present, // a gift box, a big present or a nest stands in the park
  growing: (G) => G.actors.some((a) => a.growing && !a.removed), // somebody is about to grow up: the show comes first
  held: (G) => !!G.held, // food in his hand
  playing: (G) => !!G.together?.on, // a game of their own (tag, tug …, #21): a present would end it
  sheet: (G) => !!G.hud?.overlay && !G.hud.overlay.classList.contains('hidden'), // the album or the grown-ups' page
  finger: (G) => G.pointers?.size > 0, // a finger on the screen (he is in the middle of something)
  choosing: (G) => !!(G.hud?.open || G.hud?._drag || G.hud?.calling), // a pocket open, a picture dragged out of it, the whistle's faces (the hud's own drag is not in G.pointers)
  nobody: (G) => G.noTouchFor(NOBODY), // nobody has touched the screen for five minutes: nobody is watching
};

/**
 * Per kind of thing that wants the stage: the facts that block it (the first one that holds is the reason given).
 * Some callers add a check of their own about one dinosaur or one toy; this is only about the stage.
 */
export const STAGE = {
  moment: ['off', 'away', 'present', 'flying', 'show', 'scene', 'mode', 'night', 'still', 'growing', 'sheet', 'held', 'playing'], // a present, a nest, a favourite thing (#62, #64, #66; not while he carries food or they play: review of #78)
  land: ['mode', 'night', 'scene', 'show', 'sheet'], // a box that has flown in lands in the park (else it waits in the save, #66)
  grow: ['show', 'scene', 'flying', 'mode', 'night', 'sheet'], // a growing-up show (#62: it waits for the morning; not under the album, review of #186)
  travel: ['off', 'away', 'mode', 'night', 'scene', 'show', 'flying', 'growing'], // going to another place (not while somebody is about to grow up: its show and its nest come here first, review of #186, #220)
  look: ['off', 'away', 'mode', 'scene', 'show', 'flying'], // the binoculars
  visit: ['away', 'show', 'scene', 'present', 'flying'], // a close-up (also from the binoculars; a present shuts it, #66)
  table: ['away', 'show', 'scene', 'present', 'flying', 'night'], // the games table (#157, a lab)
  moon: ['away', 'show', 'flying', 'scene'], // the moon button (the sun only checks 'away')
  game: ['off', 'mode', 'night', 'away', 'scene', 'show', 'present', 'flying', 'held'], // their games, the kite, the rope (#21)
  learn: ['mode', 'night', 'still', 'away', 'scene', 'show', 'flying', 'held'], // a trick shown after growing up (#108)
  visitor: ['off', 'mode', 'night', 'still', 'away', 'scene', 'show', 'present', 'flying'], // a Pteranodon or the plesiosaur comes (#110)
  care: ['mode', 'night', 'still', 'scene', 'show'], // squabbles, ouches, piles (#64: not while nobody plays)
  weather: ['off', 'mode', 'night', 'scene', 'show'], // a shower
  garden: ['off', 'mode', 'night', 'still', 'scene', 'show'], // the flowers wilt
  coach: ['off', 'scene', 'show', 'away', 'flying'], // the pointing hand: none during a big moment (ui/coach.js `_big`)
  arrive: ['mode', 'night', 'scene', 'show'], // a new button arrives (one at a time)
  wish: ['off', 'night', 'scene', 'show'], // wishes are shown (in the park and the close-up: the mode is checked by wishes.js)
  whistle: ['mode', 'night', 'away', 'present', 'flying', 'scene', 'show'], // the whistle's first showing waits for these
  boxopens: ['off', 'away', 'mode', 'night', 'scene', 'show', 'flying', 'growing', 'sheet', 'held', 'finger', 'choosing', 'nobody'], // a gift box left unopened opens by itself (#206); the minutes count only while this is free
};

/** How often (game seconds) the director looks whether a moment is owed. */
const TICK = 0.5;
/** After a moment (a box flies or lands, a nest goes to another place, a favourite thing comes): the next one waits this long. */
export const PAUSE = 5;

export class Director {
  constructor(game) {
    this.game = game;
    this.t = 0;
    this.holdUntil = 0; // (game time) no moment before then
    this.holds = {}; // why → { t: (game time) its end, area: the place it holds }, let go early with let(why): after a games box (#191)
    this.ticks = 0; // (tests)
  }

  /** '' when the stage is free for this kind, else the name of the first fact that blocks it. */
  why(kind) {
    const list = STAGE[kind];
    if (!list) throw new Error(`director: unknown kind ${kind}`);
    for (const f of list) if (FACTS[f](this.game)) return f;
    return '';
  }

  /** Is the stage free for this kind? */
  free(kind) { return !this.why(kind); }

  /** No moment for the next `sec` game seconds (a moment already owed waits; it is never lost: it is in the save). */
  hold(sec) { this.holdUntil = Math.max(this.holdUntil, this.game.time + sec); }

  /**
   * The same, under a name that can let it go early (`let`), and in one place (`area`, a save.areas key): a games box
   * holds the next moment in its place until he opens the table (#191). Its end is a game time: a trip away does not stop
   * its clock, and in another place it holds nothing (a nest waiting there lands; back here it holds again, #191's reviews).
   */
  holdFor(why, sec, area) { this.holds[why] = { t: Math.max(this.holds[why]?.t ?? 0, this.game.time + sec), area }; }
  let(why) { delete this.holds[why]; }
  /** Is a named hold on here? (an ended one goes) */
  held() {
    const here = this.game.save?.area;
    for (const [k, h] of Object.entries(this.holds)) {
      if (this.game.time >= h.t) { delete this.holds[k]; continue; }
      if (h.area === here) return true;
    }
    return false;
  }

  /** Once per Game.step: now and then, a moment that is owed and may come, comes. */
  update(dt) {
    if ((this.t -= dt) > 0) return;
    this.t = TICK;
    const G = this.game;
    if (G.time < this.holdUntil || this.held() || !this.free('moment')) return;
    this.ticks++;
    const before = this._sig();
    G._checkMeter();
    if (this._sig() !== before) this.hold(PAUSE); // (one at a time, with a pause: a nest sent elsewhere was followed by a box 0.5 s later, review of #78)
  }

  /** What the moments have done so far: changes when one comes. */
  _sig() {
    const G = this.game;
    return `${!!G.present}|${!!G.presentFlying}|${Object.values(G.save?.areas ?? {}).filter((A) => A?.pending).length}|${G.save?.rewards}`;
  }
}
