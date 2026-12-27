// The body tricks of the close-up (#46, made big in #83): give a paw and sit. Each has a start
// (a wiggle or a hop), a held peak (long enough to be seen from across the room) and a finish
// (it lets go with a bounce). The poses themselves are per species and solved in model.js
// (spec.paw, spec.sit); this file only says what happens when. Pure: it writes pose targets and
// returns how high to hop, so the lab can show any moment of it (dev/lab.html?trick=paw&t=1.5).
//
// Tricks learned as it grows (#108): a baby knows its four (its two body tricks, spin, speak); it
// learns to jump when it becomes a kid (it shows it at the end of the growing-up show), and after
// growing up it learns more, one at a time, from the care it gets (d.learn, LEARN_AT): flop (a gentle
// "play dead"), roll over where it does not have it and can, in the order of spec.learns. A learned
// trick is never lost (d.tricks in the save; old saves: sanitize gives a kid and a grown-up the jump).

/**
 * Every trick there is, each a picture in the close-up's play row (#46, speak #71, roll and bow #83, jump and flop #108;
 * #111: a species' own big trick, learned as a grown-up: the Pachycephalosaurus' gentle bonk of a ball with its dome, the
 * Iguanodon's two thumbs up; December 2026: the Allosaurus claps, the Styracosaurus shows its crown, the Diplodocus swishes
 * its tail, the Corythosaurus trumpets; the second wave: the Dilophosaurus' crest dance, the Therizinosaurus' tummy scratch).
 * The ids are in saves (d.tricks): append only.
 */
export const TRICKS = ['paw', 'sit', 'spin', 'speak', 'roll', 'bow', 'jump', 'flop', 'bonk', 'thumbs', 'clap', 'crown', 'swish', 'trumpet', 'crests', 'tummy'];
/** The two body tricks a species does when spec.tricks does not say otherwise. */
const BODY = ['paw', 'sit'];

/** The four tricks every baby of this species knows, in the play row's order: its two body tricks (spec.tricks), spin and speak. */
export function tricksOf(spec) { return [...(spec?.tricks ?? BODY), 'spin', 'speak']; }

/** The trick a dinosaur learns as it reaches a stage (shown at the end of its growing-up show). */
export const STAGE_TRICK = { 1: 'jump' };
/** Care points after growing up (d.learn) for the 1st, 2nd, 3rd learned trick, each counted from the one before (#112's pace plan). */
export const LEARN_AT = [30, 40, 50];

/** What a grown-up of this species learns after growing up, in that order (spec.learns; default: flop, and roll over if it has not got it). */
export function learnsOf(spec) {
  const own = tricksOf(spec);
  return (spec?.learns ?? ['flop', 'roll']).filter((k) => TRICKS.includes(k) && !own.includes(k)).slice(0, LEARN_AT.length);
}

/** Every trick this dinosaur (d: its save record) knows: its four, then what it learned, in the order it learned them. */
export function knownTricks(spec, d) {
  const own = tricksOf(spec), can = new Set([...Object.values(STAGE_TRICK), ...learnsOf(spec)]);
  return [...own, ...(d?.tricks ?? []).filter((k, i, all) => can.has(k) && !own.includes(k) && all.indexOf(k) === i)];
}

/** The trick it learned last (null: none yet). */
export function newestTrick(spec, d) { const k = knownTricks(spec, d); return k.length > 4 ? k[k.length - 1] : null; }

/** Care points (d.learn) it takes to learn the n-th trick after growing up (n from 0). */
export const learnNeed = (n) => LEARN_AT.slice(0, n + 1).reduce((a, b) => a + b, 0) + Math.max(0, n + 1 - LEARN_AT.length) * LEARN_AT[LEARN_AT.length - 1];

/** The trick this grown-up is ready to learn now (enough care since it grew up), or null. adult: it is grown up. */
export function learnDue(spec, d, adult = true) {
  if (!adult || !d) return null;
  const list = learnsOf(spec), have = d.tricks ?? [];
  const n = list.filter((k) => have.includes(k)).length, next = list.find((k) => !have.includes(k));
  return next && (d.learn ?? 0) >= learnNeed(n) ? next : null;
}

/** A trick this dinosaur does not do (a wish made elsewhere, a test) → the one it does in its place. d: its save record (what it learned). */
export function trickFor(spec, kind, d = null) {
  const own = d ? knownTricks(spec, d) : tricksOf(spec);
  if (own.includes(kind)) return kind;
  const i = BODY.indexOf(kind);
  return i >= 0 ? own[i] : own[0];
}

/** The bonk (#111): the moment the dome touches the ball (learn.js bonkBall flies it from here). */
export const BONK_HIT = 1.3;
/** How long each trick takes (seconds of game time). */
export const TRICK_TIME = { paw: 4.4, sit: 4.4, spin: 2.4, speak: 3, roll: 4.6, bow: 4.4, jump: 2.9, flop: 4.9, bonk: 4.6, thumbs: 4.4, clap: 4.2, crown: 4.6, swish: 4.4, trumpet: 4.4, crests: 4.6, tummy: 5.0 };
/** The claps of the clap and the honks of the trumpet (seconds into the trick). */
export const CLAPS = [0.95, 1.4, 1.85, 2.3], TOOTS = [1.0, 1.65, 2.3];
/** The beats of the crest dance (a step and a flash of the crests on each), and the thumps of the tummy scratch's happy foot. */
export const DANCE = [0.9, 1.45, 2.0, 2.55, 3.1], THUMPS = [1.75, 2.05, 2.35, 2.65, 2.95, 3.25];
/** When the pose is reached: the moment of the sparkle ("look, it did it!"). Jump: it lands (or stomps); flop: one eye pops open. */
export const TRICK_PEAK = { paw: 1.0, sit: 1.35, roll: 1.5, bow: 1.2, jump: 1.3, flop: 2.3, bonk: BONK_HIT, thumbs: 1.0, clap: 0.95, crown: 1.25, swish: 1.3, trumpet: 1.0, crests: 0.9, tummy: 1.3 };
/** Other moments that make a sound or a puff (the close-up and the park both play them): [t, what]. */
export const TRICK_BEATS = {
  jump: [[0.62, 'off']], flop: [[0.78, 'plof'], [3.6, 'up']], bonk: [[0.05, 'ball'], [2.5, 'bounce'], [3.0, 'bounce'], [3.75, 'giggle']], thumbs: [[1.5, 'proud']],
  clap: CLAPS.map((c) => [c, 'clap']).concat([[2.8, 'giggle']]), crown: [[2.1, 'shake']], swish: [[1.15, 'whoosh'], [2.15, 'whoosh2'], [2.9, 'proud']],
  trumpet: TOOTS.map((c, i) => [c, 'toot' + i]).concat([[3.1, 'giggle']]),
  crests: DANCE.map((c, i) => [c, 'beat' + i]).concat([[3.55, 'proud']]), tummy: [[1.0, 'scratch'], ...THUMPS.map((c) => [c, 'thump']), [3.6, 'giggle']],
};
/** Learning a trick (#108): first it tries, wobbles … then it gets it. Seconds of trying before the trick itself. */
export const LEARN_TRY = 1.4;
/** The tricks that are poses written here (trickPose); spin and speak are the close-up's own. */
export const BODY_TRICKS = ['paw', 'sit', 'roll', 'bow', 'jump', 'flop', 'bonk', 'thumbs', 'clap', 'crown', 'swish', 'trumpet', 'crests', 'tummy'];

const ramp = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));

/**
 * Pose targets for a body trick at time t (seconds since it began).
 * @param {object} P pose targets (model.pose)
 * @param {'paw'|'sit'|'roll'|'bow'|'jump'|'flop'} kind
 * @param {number} t (below 0: it is still trying, while it learns it: LEARN_TRY)
 * @param {{ five?: boolean, dur?: number, bow?: number, stomp?: boolean }} o five: the child gave the high five; bow: how far it bows
 *   (radians, spec.bow); stomp: a heavy grown-up's jump is a stomp (model.jumpPose.stomp)
 * @returns {number} hop height as a share of the actor's hop height (0 = on the ground)
 */
export function trickPose(P, kind, t, o = {}) {
  if (t < 0) return tryPose(P, kind, t + LEARN_TRY);
  const dur = o.dur ?? TRICK_TIME[kind];
  const end = dur - t;
  if (kind === 'jump' && o.stomp) {
    // a heavy grown-up does not leave the ground (#108): front up high … BOOM back down, a dust ring … proud
    const up = ramp(t, 0.25, 0.5) * (t < 1.12 ? 1 : 0);
    P.rear = up;
    P.squash = t < 0.25 ? 0.05 * Math.sin((t / 0.25) * Math.PI) : t > 1.3 && t < 1.5 ? -0.1 * Math.sin(((t - 1.3) / 0.2) * Math.PI) : 0;
    P.lookPitch = -0.18 * up; P.jaw = (0.25 + 0.25 * ramp(t, 0.8, 1.1)) * up; P.tailLift = 0.6 * up;
    const proud = ramp(t, 1.5, 1.8) * ramp(end, 0.2, 0.5);
    P.lidL = 0.55 * proud + 0.3 * up; P.tailWag = 1;
    if (proud > 0) { P.lookPitch = -0.2 * proud; P.jaw = 0.22 * proud; }
    return 0;
  }
  if (kind === 'jump') {
    // a little bounce … down low (wind-up) … up, legs tucked, arms out, tail up … lands with a squash and a dust puff … proud
    const air = t > 0.62 && t < 1.3 ? (t - 0.62) / 0.68 : -1;
    P.jump = t > 0.2 && t < 0.62 ? -1 : air >= 0 ? 1 : t >= 1.3 && t < 1.5 ? -0.6 : 0;
    P.squash = t < 0.2 ? 0.05 * Math.sin((t / 0.2) * Math.PI) : air >= 0 ? 0.06 * Math.sin(air * Math.PI) : t >= 1.3 && t < 1.48 ? -0.1 * Math.sin(((t - 1.3) / 0.18) * Math.PI) : 0;
    if (air >= 0) { P.armWave = 1; P.tailLift = 1; P.jaw = 0.4; P.lidL = 0.5; P.lookPitch = -0.15; P.bodyPitch = 0.12 * Math.cos(air * Math.PI); }
    else if (t > 0.2 && t < 0.62) { P.lookPitch = -0.1; P.tailLift = 0.5; P.lidL = 0.3; }
    const proud = ramp(t, 1.45, 1.75) * ramp(end, 0.2, 0.5);
    if (proud > 0) { P.lidL = 0.55 * proud; P.jaw = 0.25 * proud; P.lookPitch = -0.2 * proud; }
    P.tailWag = 1;
    return air >= 0 ? Math.sin(air * Math.PI) * 1.15 : 0;
  }
  if (kind === 'flop') {
    // "play dead", the gentle way (#108): a wiggle … plof, over onto its side (a big one: belly down, legs splayed), legs
    // folded, eyes shut, mouth closed, the tail tip wagging the whole time … one eye pops open (a peek) … giggles … up it bounces
    const down = t > 0.42 && t < 3.6 ? 1 : 0, shut = ramp(t, 0.55, 0.75) * (1 - ramp(t, 2.95, 3.15));
    P.flop = down;
    P.wiggle = t < 0.42 ? 0.8 : 0;
    P.squash = t < 0.4 ? 0.06 * Math.sin((t / 0.4) * Math.PI) : 0;
    P.lidU = shut; P.lidL = 0.35 * shut;
    P.wink = shut * ramp(t, 2.2, 2.3); // (one eye pops open: the one on top, that the child sees)
    const peek = ramp(t, 2.2, 2.35) * (1 - ramp(t, 3.4, 3.6));
    P.lookPitch = -0.12 * peek; P.headTilt = 0.15 * peek;
    P.jaw = t < 0.42 ? 0.2 : t > 2.95 && t < 3.6 ? 0.3 * (0.6 + 0.4 * Math.sin(t * 25)) : 0; // (mouth closed lying there: no teeth, no tongue; a giggle once it is found out)
    P.tailWag = 1;
    const proud = ramp(t, 4.2, 4.4) * ramp(end, 0.2, 0.4);
    if (proud > 0) { P.lidL = 0.55 * proud; P.jaw = 0.25 * proud; P.lookPitch = -0.2 * proud; }
    return t > 3.8 && t < 4.3 ? Math.sin(((t - 3.8) / 0.5) * Math.PI) * 0.45 : 0;
  }
  if (kind === 'paw') {
    // ready (a little bounce on the spot) … paw up high, held out to the child with a small wave … down, a hop
    const up = ramp(t, 0.3, 0.75) * ramp(end, 0.75, 1.05);
    const hold = up * ramp(t, 0.9, 1.3);
    P.paw = up * (o.five ? 0.85 : 1 - 0.08 * hold * (0.5 + 0.5 * Math.sin(t * 6)));
    P.squash = t < 0.35 ? 0.07 * Math.sin((t / 0.35) * Math.PI) : 0;
    P.headTilt = 0.3 * up;
    P.lookPitch = -0.12 * up;
    P.jaw = 0.3 * up; P.lidL = 0.45 * up; P.tailWag = 1;
    return end < 0.7 && end > 0.15 ? Math.sin(((0.7 - end) / 0.55) * Math.PI) * 0.45 : 0; // (and done: a happy hop)
  }
  if (kind === 'sit') {
    // a hop … down on its bottom, a settling bounce, sitting up proud with the tail sweeping … up again
    const down = ramp(t, 0.45, 0.6) * ramp(end, 0.55, 0.85);
    P.sitUp = down;
    const settle = t > 1.05 && t < 1.45 ? Math.sin(((t - 1.05) / 0.4) * Math.PI) : 0;
    P.squash = -0.06 * settle;
    const proud = ramp(t, 1.1, 1.5) * ramp(end, 0.6, 0.9);
    P.lookPitch = -0.28 * proud; P.lidL = 0.55 * proud; P.jaw = 0.18 * proud; P.tailWag = 1;
    P.wiggle = t < 0.45 ? 0.6 : 0;
    return t > 0.08 && t < 0.45 ? Math.sin(((t - 0.08) / 0.37) * Math.PI) * 0.4 : 0; // (the hop before it sits)
  }
  if (kind === 'roll') {
    // a wiggle … over onto its back, legs pedalling in the air, belly up for a tickle … back onto its feet with a hop
    const over = ramp(t, 0.35, 0.5) * ramp(end, 0.7, 1.0);
    P.roll = over;
    P.squash = t < 0.35 ? 0.06 * Math.sin((t / 0.35) * Math.PI) : 0;
    P.wiggle = t < 0.35 ? 0.8 : 0;
    P.jaw = 0.35 * over; P.lidL = 0.6 * over; P.tailWag = 1;
    return end < 0.55 && end > 0.1 ? Math.sin(((0.55 - end) / 0.45) * Math.PI) * 0.4 : 0;
  }
  if (kind === 'bonk') {
    // (#111, the Pachycephalosaurus) a ball pops up in front of it … eyes on it, head down, the dome to the front, a wiggle of the
    // bottom ("ready …") … a little lunge, and a gentle BONK: up the ball goes … head up to watch it, a giggle … a hop. Never a
    // dinosaur or the child, only the ball; no dizzy stars (spinning stars read as "it hurt")
    const ready = ramp(t, 0.35, 0.9) * (1 - ramp(t, BONK_HIT + 0.05, BONK_HIT + 0.3));
    const lunge = t > 0.95 && t < BONK_HIT + 0.2 ? Math.sin(((t - 0.95) / (BONK_HIT + 0.2 - 0.95)) * Math.PI) : 0;
    const watch = ramp(t, BONK_HIT + 0.1, BONK_HIT + 0.45) * ramp(end, 0.5, 0.8);
    P.lookPitch = 0.25 * (1 - ready) * (1 - watch) + 0.75 * ready + 0.15 * lunge - 0.32 * watch;
    P.bodyPitch = -0.22 * ready - 0.14 * lunge;
    P.wiggle = t > 0.4 && t < 0.95 ? 0.8 : 0;
    P.squash = -0.05 * lunge + (t < 0.3 ? 0.05 * Math.sin((t / 0.3) * Math.PI) : 0);
    P.tailLift = Math.max(ready, 0.6 * watch);
    P.jaw = 0.4 * watch * (t > 3.7 ? 0.6 + 0.4 * Math.sin(t * 25) : 1); P.lidL = 0.55 * watch; P.tailWag = 1;
    return end < 0.6 && end > 0.15 ? Math.sin(((0.6 - end) / 0.45) * Math.PI) * 0.4 : 0; // (and a happy hop)
  }
  if (kind === 'thumbs') {
    // (#111, the Iguanodon) a little bounce … up on its hind legs, both hands out and turned so both thumb spikes point at the sky,
    // a sparkle from each, a proud call … the hands pump a little … down, a hop
    const up = ramp(t, 0.3, 0.75) * ramp(end, 0.75, 1.05);
    P.thumbs = up * (1 - 0.06 * ramp(t, 1.6, 1.9) * (0.5 + 0.5 * Math.sin(t * 7)));
    P.squash = t < 0.35 ? 0.07 * Math.sin((t / 0.35) * Math.PI) : 0;
    P.lookPitch = -0.2 * up; P.jaw = (t > 1.5 && t < 2.3 ? 0.55 : 0.3) * up; P.lidL = 0.55 * up; P.tailWag = 1;
    return end < 0.7 && end > 0.15 ? Math.sin(((0.7 - end) / 0.55) * Math.PI) * 0.45 : 0;
  }
  if (kind === 'clap') {
    // (December 2026, the Allosaurus: unlike the T. rex its arms are long) a little bounce … both hands up in front of its chest …
    // clap, clap, clap, clap (a sparkle between its hands each time), a big smile, a giggle … hands down, a hop
    const up = ramp(t, 0.3, 0.7) * ramp(end, 0.8, 1.2);
    P.clap = up; P.bodyPitch = 0.28 * up; // (standing up a little taller: the hands come up in front of the chest)
    P.clapIn = Math.max(0, ...CLAPS.map((c) => 1 - Math.abs(t - c) / 0.16)); // (in and out over a third of a second: an on/off window of a tenth was skipped by a slow frame, the hands never met)
    P.squash = t < 0.3 ? 0.06 * Math.sin((t / 0.3) * Math.PI) : 0;
    P.lookPitch = 0.12 * up; P.jaw = (t > 2.6 && t < 3.2 ? 0.3 * (0.6 + 0.4 * Math.sin(t * 25)) : 0.3) * up; P.lidL = 0.55 * up; P.tailWag = 1; // (head level: tipped up, its teeth showed)
    P.headTilt = 0.12 * up * Math.sin(t * 5);
    return end < 0.6 && end > 0.15 ? Math.sin(((0.6 - end) / 0.45) * Math.PI) * 0.4 : 0;
  }
  if (kind === 'crown') {
    // (December 2026, the Styracosaurus) standing tall … a deep bow, nose down, so the child sees its whole frill … the crown of
    // spikes lights up and sparkles … a happy shake of the head … up again, a hop
    const tall = ramp(t, 0, 0.3) * (1 - ramp(t, 0.4, 0.8));
    const down = ramp(t, 0.45, 1.0) * ramp(end, 0.9, 1.3);
    const k = down * down * (3 - 2 * down);
    P.bodyPitch = 0.1 * tall - 0.3 * k; // (a shallower bow than the Pachycephalosaurus': deeper, the face went out of sight)
    P.lookPitch = -0.15 * tall + 0.06 * k; // (nose a little down: the frill faces the child, the face still shows)
    P.glow = ramp(t, 0.95, 1.3) * ramp(end, 0.9, 1.4);
    P.tailLift = 1; P.lidL = 0.55 * k; P.jaw = 0.2 * k; P.tailWag = 1 - 0.5 * k;
    P.shake = t > 2.1 && t < 2.9 ? 0.55 : 0;
    return end < 0.6 && end > 0.15 ? Math.sin(((0.6 - end) / 0.45) * Math.PI) * 0.35 : 0;
  }
  if (kind === 'swish') {
    // (December 2026, the Diplodocus) a look back over its shoulder at its tail … the tail swings out to one side … and SWISH, all
    // the way across (a soft whoosh and a sparkle at the tip, never a loud crack) … and a smaller one back … a proud look at the child
    const look = ramp(t, 0.2, 0.6) * (1 - ramp(t, 2.5, 2.9));
    P.lookYaw = 0.9 * look * (t < 1.2 ? -1 : 1);
    P.swish = t < 0.45 ? 0 : t < 1.05 ? -0.9 : t < 1.9 ? 1 : t < 2.5 ? -0.5 : 0;
    P.squash = t < 0.3 ? 0.05 * Math.sin((t / 0.3) * Math.PI) : 0;
    P.bodyRoll = 0.06 * (t > 1.05 && t < 1.6 ? Math.sin(((t - 1.05) / 0.55) * Math.PI) : 0);
    const proud = ramp(t, 2.8, 3.1) * ramp(end, 0.4, 0.7);
    P.jaw = 0.25 * look + 0.25 * proud; P.lidL = 0.5 * Math.max(look, proud); P.lookPitch = -0.15 * proud; P.tailLift = 0.4 * look;
    return end < 0.6 && end > 0.15 ? Math.sin(((0.6 - end) / 0.45) * Math.PI) * 0.3 : 0;
  }
  if (kind === 'trumpet') {
    // (December 2026, the Corythosaurus) a big breath (it puffs up) … head up high … toot, toot, TOOOT, each higher, music notes out
    // of its helmet … a giggle … head down, a hop
    const up = ramp(t, 0.3, 0.8) * ramp(end, 0.8, 1.2);
    const blowing = TOOTS.some((c, i) => t > c && t < c + (i === 2 ? 0.75 : 0.4));
    P.lookPitch = -0.55 * up; P.lidU = (blowing ? 0.45 : 0) * up;
    P.jaw = (blowing ? 0.42 : t > 3.1 && t < 3.6 ? 0.3 * (0.6 + 0.4 * Math.sin(t * 25)) : 0.08) * up;
    P.squash = t < 0.7 ? 0.05 * Math.sin((t / 0.7) * Math.PI) : blowing ? 0.03 : 0; P.tailWag = 1; P.tailLift = 0.5 * up;
    return end < 0.6 && end > 0.15 ? Math.sin(((0.6 - end) / 0.45) * Math.PI) * 0.35 : 0;
  }
  if (kind === 'crests') {
    // (December 2026, the Dilophosaurus: a bird's courtship dance) a little bounce … then on the beat: the head bobs to one side
    // and the other, a two-step shuffle from foot to foot, and on every beat its two crests flash … a proud trill … a hop
    const on = ramp(t, 0.35, 0.6) * ramp(end, 0.9, 1.2);
    const u = (t - 0.35) / (DANCE[1] - DANCE[0]); // (one beat = 1: the side swaps every beat, at its strongest on it)
    const side = Math.sin(Math.PI * u) * on;
    P.lookYaw = 0.42 * side; P.headTilt = -0.3 * side; P.lookPitch = -0.12 * on;
    P.shuffle = side; P.bodyRoll = 0; P.tailWag = 1;
    P.glow = Math.max(0, ...DANCE.map((c) => 1 - Math.abs(t - c) / 0.22)) * on;
    P.squash = t < 0.3 ? 0.06 * Math.sin((t / 0.3) * Math.PI) : -0.035 * Math.abs(Math.cos(Math.PI * u)) * on; // (a dip between the beats)
    P.jaw = 0.25 * on + (t > 3.5 && t < 3.9 ? 0.2 : 0); P.lidL = 0.55 * on;
    return end < 0.6 && end > 0.15 ? Math.sin(((0.6 - end) / 0.45) * Math.PI) * 0.4 : 0;
  }
  if (kind === 'tummy') {
    // (December 2026, the Therizinosaurus) a hop … down it sits … its long claws on its round tummy, scratch scratch, eyes shut
    // with bliss, and one foot thumps the ground like a happy dog's … a giggle … up again, a hop. The claws only ever touch its own tummy
    const down = ramp(t, 0.35, 0.7) * ramp(end, 0.7, 1.0);
    P.sitUp = down;
    const on = ramp(t, 0.8, 1.2) * ramp(end, 1.0, 1.35);
    P.scratch = on; P.rub = Math.sin(t * 11) * on;
    P.thump = Math.max(0, ...THUMPS.map((c) => 1 - Math.abs(t - c) / 0.12)) * on;
    P.lidU = 0.8 * on * (t > 3.55 ? 0.3 : 1); P.lidL = 0.6 * on; P.jaw = 0.22 * on + (t > 3.55 && t < 4.0 ? 0.25 * (0.6 + 0.4 * Math.sin(t * 25)) : 0);
    P.lookPitch = -0.25 * on; P.headTilt = 0.18 * on * Math.sin(t * 2.4); P.tailWag = 1;
    P.wiggle = t < 0.35 ? 0.6 : 0;
    return t > 0.05 && t < 0.35 ? Math.sin(((t - 0.05) / 0.3) * Math.PI) * 0.35 : end < 0.6 && end > 0.15 ? Math.sin(((0.6 - end) / 0.45) * Math.PI) * 0.35 : 0;
  }
  if (kind === 'bow') {
    // standing tall ("ahem") … a deep bow: chest down, tail up high, eyes on the child … up again, a hop
    const tall = ramp(t, 0, 0.3) * (1 - ramp(t, 0.4, 0.8));
    const down = ramp(t, 0.45, 1.0) * ramp(end, 0.75, 1.2);
    const k = down * down * (3 - 2 * down);
    P.bodyPitch = 0.1 * tall - (o.bow ?? 0.55) * k;
    P.tailLift = 1;
    P.lookPitch = -0.15 * tall - 0.6 * k;
    P.armWave = 0.35 * k; P.jaw = 0.2 * k; P.lidL = 0.55 * k; P.tailWag = 1 - 0.5 * k;
    return end < 0.6 && end > 0.15 ? Math.sin(((0.6 - end) / 0.45) * Math.PI) * 0.35 : 0;
  }
  return 0;
}

/**
 * Learning a trick (#108): before it gets it, it has a go (u: seconds since it began, 0 … LEARN_TRY). A little of the
 * trick, a wobble, a puzzled tilt of the head, then a determined look: nothing fails, it is just not there yet.
 */
function tryPose(P, kind, u) {
  const wob = ramp(u, 0.5, 0.65) * (1 - ramp(u, 1.05, 1.25));
  P.bodyRoll = 0.16 * wob * Math.sin(u * 14);
  P.headTilt = 0.3 * wob;
  P.lidU = 0.2 * wob; P.brow = -0.4 * wob; P.tailWag = 0.6;
  P.lookPitch = -0.1 * ramp(u, 1.1, 1.3); P.lidL = 0.3 * ramp(u, 1.1, 1.3); // (and now it knows)
  const go = ramp(u, 0.1, 0.25) * (1 - ramp(u, 0.45, 0.6));
  if (kind === 'flop') P.flop = 0.3 * go;
  else if (kind === 'roll') P.roll = 0.2 * go;
  else if (kind === 'jump') P.jump = -0.6 * go;
  else P.squash = -0.05 * go;
  return kind === 'jump' && u > 0.3 && u < 0.55 ? Math.sin(((u - 0.3) / 0.25) * Math.PI) * 0.18 : 0;
}
