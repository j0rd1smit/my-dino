// "Who is it?" (games/whois.js): what a game deals, its ladder and its signs for the shared level rule. Pure (no page, no game): the rounds, the
// look-alike tables, the skill spec and the rushing sign live here so a sim can play them through the shared level rule
// (src/dino/skill.js; tools/whois-sim.mjs, in npm run check).
// Design: notes/games/pt2/who-is-it.md (§2 the ladder, §3 the safeguard, §5 the signals); what was built: notes/games/whois.md.
import { SPECIES_IDS } from '../../dino/species.js';

/** Who looks like whom (the families), and the part that tells them apart (where the telling detail is). */
export const FAMILY = {
  brachiosaurus: 'necks', diplodocus: 'necks',
  triceratops: 'horns', styracosaurus: 'horns',
  stegosaurus: 'armour', ankylosaurus: 'armour',
  trex: 'meat', allosaurus: 'meat', spinosaurus: 'meat',
  parasaurolophus: 'crests', corythosaurus: 'crests', iguanodon: 'crests',
  velociraptor: 'small', dilophosaurus: 'small', therizinosaurus: 'small',
  pachycephalosaurus: 'dome',
};
export const KEY = {
  triceratops: 'head', styracosaurus: 'head', parasaurolophus: 'head', corythosaurus: 'head', pachycephalosaurus: 'head',
  allosaurus: 'head', dilophosaurus: 'head', trex: 'head', brachiosaurus: 'neck', diplodocus: 'neck',
  stegosaurus: 'back', spinosaurus: 'back', ankylosaurus: 'tail', therizinosaurus: 'arms', iguanodon: 'arms', velociraptor: 'head', // (the sickle claw was the design's pick: 15 bone samples in the dig, a few pixels in a shadow; the head and its crest read)
};
/** Pairs whose telling detail is SMALL (brow horns, two thin crests, helmet or dome in a shadow): only at the top level. */
const CLOSE = [['trex', 'allosaurus'], ['velociraptor', 'dilophosaurus'], ['corythosaurus', 'pachycephalosaurus'], ['allosaurus', 'dilophosaurus'], ['iguanodon', 'pachycephalosaurus']];
export const close = (a, b) => a !== b && CLOSE.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
/** Near: the same family (the telling detail is big: the tube or the helmet, the sail or the big head). */
export const near = (a, b) => a !== b && FAMILY[a] === FAMILY[b] && !close(a, b);
export const far = (a, b) => a !== b && FAMILY[a] !== FAMILY[b] && !close(a, b);

/** What the friend acts out for each family (a hint that narrows the choice: strong at level 0, weak at level 4). */
export const CHARADE = { meat: 'roar', horns: 'huff', necks: 'stretch', armour: 'swish', crests: 'honk', dome: 'bonk', small: 'hops' };
export const charadeOf = (sp) => (sp === 'therizinosaurus' ? 'wave' : CHARADE[FAMILY[sp]] ?? 'hops');

/**
 * The ladder: each step makes exactly one thing harder (who-is-it.md §2.2; since #189 15 rungs, from a 3-year-old's first
 * game to a grown-up's: notes/games/pt3/levels.md 3.1).
 *   n       choices        near / close: look-alikes among them      rounds: quick rounds + the dig (at a random round)
 *   kinds   the quick clues this level may deal (never the same twice in a row; the newest first)
 *   cover   how much a bush covers (0.25 never the key part; 0.5 some of it, never all); bushFlip: a bush may stand either side
 *   dig     the dig round: choices (the rung whose pictures it deals: a skeleton is harder than a shadow, so the rung
 *           below's, as the first ladder did), tilt (degrees, ±), missing (share of the bones), upside (on its back) /
 *           boulder (over a part that does not tell): odd, keepKey (of the key part's bones may go), place (anywhere in the
 *           patch, a little smaller, and either way round: PLACE), stage (a kid's skeleton (1) or a baby's (0): a bigger
 *           head, a shorter neck and tail, as the bodies grow)
 * The rungs of the first ladder (0–6) are rungs 1, 3, 5, 6, 9, 10 and 11 here (OLD_TO_NEW), each as it was, with the
 * knobs of the new rungs below it (the dig's place from rung 2, a kid's skeleton from rung 7).
 */
const D0 = { tilt: 0, choices: 0 }, D1 = { tilt: 8, choices: 1 }, P = { place: true }, HARD = { tilt: 15, odd: true, missing: 0.25, keepKey: 0.3 };
const K3 = ['baby', 'peek', 'mirror', 'bush'], K4 = ['close', 'peekTail', 'bush', 'baby'], K5 = [...K4, 'mirror'];
export const LEVELS = [
  { n: 2, near: 0, close: 0, rounds: 3, kinds: ['shadow'], cover: 0, dig: D0 }, // 0 new: two pictures, far apart; the dig whole, upright, in the middle
  { n: 3, near: 0, close: 0, rounds: 3, kinds: ['shadow'], cover: 0, dig: D1 }, // 1 (first ladder 0)
  { n: 3, near: 0, close: 0, rounds: 3, kinds: ['shadow'], cover: 0, dig: { ...D1, ...P } }, // 2 new: the dig anywhere, either way round
  { n: 3, near: 1, close: 0, rounds: 3, kinds: ['shadow'], cover: 0, dig: { tilt: 15, choices: 1, ...P } }, // 3 (1): one look-alike
  { n: 3, near: 1, close: 0, rounds: 3, kinds: ['bush', 'shadow'], cover: 0.25, dig: { tilt: 15, choices: 1, ...P } }, // 4 new: bushes
  { n: 3, near: 1, close: 0, rounds: 3, kinds: ['bush', 'shadow'], cover: 0.25, dig: { tilt: 12, missing: 0.15, choices: 3, ...P } }, // 5 (2): bones missing
  { n: 3, near: 1, close: 0, rounds: 3, kinds: K3, cover: 0.25, dig: { tilt: 35, choices: 5, ...P } }, // 6 (3): new clue kinds
  { n: 3, near: 1, close: 0, rounds: 3, kinds: K3, cover: 0.25, dig: { tilt: 35, choices: 5, ...P, stage: 1 } }, // 7 new: a kid's skeleton
  { n: 3, near: 2, close: 0, rounds: 3, kinds: K3, cover: 0.25, dig: { tilt: 35, choices: 5, ...P, stage: 1 } }, // 8 new: two look-alikes
  { n: 3, near: 2, close: 0, rounds: 3, kinds: K4, cover: 0.5, bushFlip: true, dig: { ...HARD, choices: 6, ...P, stage: 1 } }, // 9 (4): a harder dig
  { n: 4, near: 2, close: 0, rounds: 4, kinds: K5, cover: 0.5, bushFlip: true, dig: { ...HARD, choices: 9, ...P, stage: 1 } }, // 10 (5): 4 pictures, 4 rounds
  { n: 4, near: 1, close: 1, rounds: 4, kinds: K5, cover: 0.5, bushFlip: true, dig: { ...HARD, choices: 10, ...P, stage: 1 } }, // 11 (6): a close look-alike
  { n: 4, near: 1, close: 1, rounds: 4, kinds: K5, cover: 0.5, bushFlip: true, dig: { ...HARD, missing: 0.35, choices: 10, ...P, stage: 0 } }, // 12 new: a baby's skeleton
  { n: 5, near: 1, close: 2, rounds: 4, kinds: K5, cover: 0.5, bushFlip: true, dig: { ...HARD, missing: 0.35, choices: 11, ...P, stage: 0 } }, // 13 new: 5 pictures, up to three look-alikes (both close ones where it has two)
  { n: 6, near: 1, close: 2, rounds: 4, kinds: K5, cover: 0.6, bushFlip: true, dig: { ...HARD, missing: 0.35, choices: 13, ...P, stage: 0 } }, // 14 new: 6 pictures, bigger bushes
];
/** The ladder's version and where the first ladder's rungs went (#189: dino/skill.js clean, so a known level keeps its difficulty). */
export const LADDER_V = 2;
export const OLD_TO_NEW = { 1: [1, 3, 5, 6, 9, 10, 11] };
/** The dig's place (from rung 2): its middle up to this share of the patch off centre (never out of it), a scale between these. */
export const PLACE = { off: 0.12, scale: [0.85, 1] };
export const MAX_LEVEL = LEVELS.length - 1;
/** Clue kinds that hide a lot: never in the same round as a close pair (too hard: the detail child must still see it). */
const HEAVY = ['bush', 'peekTail', 'close'];

const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const lvl = (level) => LEVELS[Math.max(0, Math.min(MAX_LEVEL, level | 0))];

/** The other choices for target sp at a level (species ids): look-alikes as the level says, the rest far apart. */
export function pickOthers(sp, level, rnd) {
  const L = lvl(level), others = shuffle(SPECIES_IDS.filter((s) => s !== sp), rnd), pick = [];
  const fits = (s) => !pick.includes(s);
  if (L.close) for (const s of others) if (pick.length < L.close && close(s, sp)) pick.push(s);
  for (const s of others) if (pick.length < L.close + L.near && near(s, sp) && fits(s)) pick.push(s);
  // (a family of two, or the dome: no second look-alike; the rest is far, and far from each other at level 0)
  for (const s of others) if (pick.length < L.n - 1 && fits(s) && far(s, sp) && pick.every((p) => far(p, s))) pick.push(s);
  for (const s of others) if (pick.length < L.n - 1 && fits(s) && far(s, sp)) pick.push(s); // (never short)
  return pick;
}

/**
 * A game's rounds: [{ kind, target: pic, choices: [pic …] (the target among them), ob: {…} }]. own: his kinds as pictures
 * [[sp, seed, stage, outfit] …] (the one at the table first). The mystery is one of his own in about half the rounds.
 * The dig is one of the rounds, at random (play test 3). Pictures: his own wear what he gave them; the other kinds are [sp, 1, 2, null].
 * prev: the last game's targets (not again first).
 */
export function deal(level, own, rnd, prev = [], opt = {}) {
  const L = lvl(level), mine = new Map(own.map((p) => [p[0], p]));
  const pic = (sp) => mine.get(sp) ?? [sp, 1, 2, null];
  const ownSp = shuffle([...mine.keys()], rnd), rest = shuffle(SPECIES_IDS.filter((s) => !mine.has(s)), rnd);
  const targets = [];
  for (let i = 0; i < L.rounds; i++) {
    const wantOwn = ownSp.length && (i === 0 ? rnd() < 0.6 : rnd() < 0.5);
    const from = (wantOwn ? ownSp : rest).filter((s) => !targets.includes(s) && !(i === 0 && prev.includes(s)));
    const any = [...ownSp, ...rest].filter((s) => !targets.includes(s)), alt = any.filter((s) => !(i === 0 && prev.includes(s))); // (the last game's first ones not first again, even when all his own were in it: review 2)
    targets.push((from.length ? from : alt.length ? alt : any)[0]);
  }
  let last = null;
  // how many digs, and which rounds (owner's play test 3: "the order seems fixed, always 2 shadows first and then 1 dig;
  // this should be random … not just a random location, also a random amount: sometimes 1/3, sometimes 2/3 and so on"):
  // one to all of them, at random rounds. (opt.digs / opt.at 'first' | 'last': tests that walk the rounds in order.)
  const nDig = Math.max(1, Math.min(L.rounds, opt.digs ?? 1 + Math.floor(rnd() * L.rounds)));
  const digs = new Set(opt.at === 'last' ? [L.rounds - 1] : opt.at === 'first' ? [0] : shuffle([...Array(L.rounds).keys()], rnd).slice(0, nDig));
  let firstQuick = true;
  return targets.map((sp, i) => {
    const dig = digs.has(i);
    const choiceLv = dig ? L.dig.choices ?? Math.max(0, (level | 0) - 1) : level; // (a skeleton is harder than a shadow: the pictures of a rung easier)
    const others = pickOthers(sp, choiceLv, rnd);
    const hasClose = others.some((s) => close(s, sp));
    const choices = shuffle([sp, ...others], rnd).map(pic);
    if (dig) {
      const D = lvl(level).dig, ob = { tilt: (rnd() < 0.5 ? -1 : 1) * D.tilt * (0.6 + 0.4 * rnd()), missing: D.missing ?? 0, keepKey: D.keepKey ?? 0 };
      if (D.odd) { if (rnd() < 0.5) ob.upside = true; else ob.boulder = true; ob.tilt *= 0.5; }
      // (anywhere in the patch, a little smaller, either way round: whois.js digArgs keeps it inside the patch)
      if (D.place) { ob.dx = (rnd() * 2 - 1) * PLACE.off; ob.dy = (rnd() * 2 - 1) * PLACE.off; ob.scale = PLACE.scale[0] + (PLACE.scale[1] - PLACE.scale[0]) * rnd(); ob.mirror = rnd() < 0.5; }
      if (D.stage != null) ob.stage = D.stage;
      return { kind: 'dig', target: pic(sp), choices, ob, key: KEY[sp] };
    }
    // the quick clue: from what the level allows, never the same kind twice in a row, the level's newest kind first
    let kinds = L.kinds.filter((k) => k !== last && !(hasClose && HEAVY.includes(k)));
    if (!kinds.length) kinds = ['shadow'];
    const kind = firstQuick ? kinds[0] : kinds[Math.floor(rnd() * kinds.length)]; // (the game's first clue: the level's newest kind)
    firstQuick = false;
    last = kind;
    const ob = {};
    if (kind === 'bush') { ob.cover = L.cover || 0.25; ob.flip = !!L.bushFlip && rnd() < 0.4; }
    if (kind === 'mirror') ob.flip = true;
    const tgt = kind === 'baby' ? [sp, pic(sp)[1], 0, null] : pic(sp);
    return { kind, target: tgt, choices, ob, key: KEY[sp] };
  });
}

// ------------------------------------------------------------------ his level: the shared rule (src/dino/skill.js)
// The ladder above is the game's rungs; which rung he plays is the table's (T.rung, from save.games.lv.whois). The game
// reports T.right() (a found one), T.wrong() (each wrong pick), T.hint() (the friend acted the mystery out) and
// T.progress(round, rounds); the table measures his active time (the pictures there, not the looks: the game is busy then),
// the taps and how fast the first pick came after the pictures (the reaction-time sign of random tapping).
export const RUSH = 0.7; // s: a first pick this soon after the pictures came is fast; a fast WRONG one is rushing
export const CALM = 6; // rounds after a rushed one in which a fast pick is still a sign of guessing

/**
 * The skill spec (games/index.js `skill`): expected active seconds per rung (a quick round 3 + 1.5 s a picture once they are
 * there, the dig about 20 s of digging more), the wrong picks allowed (about one in three rounds is at his level: E = 2 for
 * 3 rounds, 3 for 4), and what a blind tapper hits: he never taps a dimmed one twice, so with n pictures he is right on
 * 1 of (n + 1) / 2 picks, 2/(n + 1) (1/n would be the first pick only). start: the first rung of a lab save that played
 * the older games (wave 1's own level, whose shadow's level, the fossil digs: on the first ladder, so mapped onto this
 * one; a save with none starts at the floor). v, OLD_TO_NEW: a record of the first ladder keeps its difficulty (#189).
 * With 5 and 6 pictures a round costs as before (3 + 1.5 s a picture) and E stays 3 (levels.md 3.1).
 */
export const V1_TOP = 6; // (the first ladder's last rung: wave 1's own level is on it)
export const SKILL = {
  top: MAX_LEVEL, v: LADDER_V, OLD_TO_NEW,
  T: (r) => { const L = lvl(r); return L.rounds * (3 + 1.5 * L.n) + 20; }, // (one dig: a game with more is scaled to it, `adjust`)
  E: (r) => (lvl(r).rounds >= 4 ? 3 : 2),
  chance: (r) => 2 / (lvl(r).n + 1),
  pause: (r) => 3 + 1.5 * lvl(r).n, // (s: a round's look and pick, as in T; the act-out comes at twice that, whois.js HESITATE, #219)
  // played well (#214): his wrong picks within the allowance (E). A slow random picker (each wrong one fades) stays in it
  // in about a third of games at 3 pictures and 3 rounds, one in seven at 4 and 4; before, every finished game paid. With
  // 2 pictures (the floor, #189) a blind pick is right half the time: his first pick right in most rounds, one wrong pick,
  // and not one taken the moment the pictures came (a rushed round, the rushing sign's; ctx: the table, its game's log).
  // A slow random picker: half his games, not seven in eight; a fast one about one in five, as at the first ladder's floor
  well: (sig, ctx) => { const L = lvl(sig.rung), e = sig.err ?? 0; return { v: e, ok: L.n <= 2 ? e <= 1 && !ctx?.g?.log?.some((r) => r.rushed) : e <= (L.rounds >= 4 ? 3 : 2) }; },
  start: (games = {}) => {
    if (!Number.isFinite(games.whois?.level) && !games.shadow && !games.fossil) return 0;
    const old = Math.max(0, Math.min(V1_TOP, Math.max(games.whois?.level | 0, games.shadow?.level | 0, Math.floor((games.fossil?.n | 0) / 2) - 1)));
    return OLD_TO_NEW[1][old];
  },
};

/**
 * Who is it's own sign of random play (one more of skill.js's "two of"; the table adds it to randomTapping's signs): a
 * rushed round (a wrong first pick within RUSH s of the pictures), or a fast first pick while he rushed one within the last
 * CALM rounds (a random tapper is right one time in three, fast: those are lucky guesses, not knowing; a child who knows
 * them all and taps at once, never wrongly, keeps his fast picks); two rushed rounds in a game are two signs (random on
 * their own). log: the rounds' signals; calm: rounds since he last rushed, before this game. Returns [], ['rush'] or
 * ['rush', 'rush2'].
 */
export function rushSigns(log, calm = CALM) {
  let c = calm, sign = false, rushed = 0;
  for (const r of log) {
    if (r.rushed) { sign = true; c = 0; rushed++; continue; }
    if (r.fast && c < CALM) sign = true;
    if (r.done) c++;
  }
  return rushed >= 2 ? ['rush', 'rush2'] : sign ? ['rush'] : []; // (two rounds rushed in one game: he did not look, twice: two signs)
}
/** The rounds since he last rushed one, after this game (kept in the game's record). */
export function calmAfter(log, calm = CALM) { let c = calm; for (const r of log) c = r.rushed ? 0 : r.done ? Math.min(99, c + 1) : c; return c; }
