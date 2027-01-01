// Copy the song at the games table (#173, the games lab; owner, 28 Dec 2026; play test 2, notes/games/song.md). Played
// together (turns: false): big round singing stones (3, 4, 6, 8 or 9 of them, each its own colour, note and picture) sing
// a short tune, each lighting up as it sings, and the dinosaur at the table looks at each one; a row of dots (the table's
// shared row, T.progress) fills in the colour of each stone as it sings, so he sees how long the tune is (at the grown-ups'
// top the tune comes faster, and then the stones only sing it, unlit: #189). Then it is his turn: the dots empty, each
// tap lights and sings that stone and fills the next dot in its colour; the dinosaur nods at every right note. Right all the way: the dinosaur cheers, the stones echo his tune, and the next tune is the same one
// with one note more. A wrong note: no buzzer: the stone wobbles, a soft comic "wah-wah", the dinosaur shakes its head
// (big: "no-no-no"), then "listen!" (eyes wide, a look at him and at the first stone, a paw up, ding-ding), the stones
// shimmer, and the tune plays again, a little slower (nothing lost). A game is TUNES tunes; when the same tune has been
// played again REPLAYS times and he misses once more, it ends kindly anyway (a party, never a fail), but only once he has
// copied a tune in this game: before that a wrong note is a try, never a miss (#195: a first-timer who explored was out in
// 20 s). Until he has copied two tunes (the coach's skill 'song'), his turn opens with the pointing hand on the first stone
// ("now you"); a tap while the stones sing gets a soft glow on that stone (never anything that reads as wrong). The end of
// a game he copied: the dinosaur dances to his tune. His level is the table's shared rule (src/dino/skill.js): a rung of LADDER.
import { el } from '../../ui/dom.js';

// The stones, low to high: [colour, note (Hz, one pentatonic scale over two octaves: G A C D E G A C D, so no two clash),
// its picture (for colour-blind eyes too; no letters), the picture's colour]. Rainbow order with the pitch.
const STONES = [
  ['#ff5a4e', 392, 'heart', '#fff'],
  ['#ff9a3c', 440, 'sun', '#fff'],
  ['#ffd84a', 523, 'star', '#b07a00'],
  ['#6fd06a', 587, 'leaf', '#fff'],
  ['#2ec4b6', 659, 'drop', '#fff'],
  ['#5ab0ff', 784, 'moon', '#fff'],
  ['#a77bff', 880, 'flower', '#fff'],
  ['#ff7ac8', 1047, 'cloud', '#fff'],
  ['#f4f1ea', 1175, 'diamond', '#8b8fa0'],
];
// which stones lie on the table for a count (the four of the park's singing stepping stones first: red, yellow, green,
// blue; three: red, yellow and blue, far apart in colour and pitch)
const SETS = { 3: [0, 2, 5], 4: [0, 2, 3, 5], 6: [0, 1, 2, 3, 5, 6], 8: [0, 1, 2, 3, 4, 5, 6, 7], 9: [0, 1, 2, 3, 4, 5, 6, 7, 8] };
// the ladder (skill.md 3.1; #189, levels.md 3.4: one knob a rung): the stones, the first tune's length (when the stones
// go up, the tune gets one note shorter), the gap between its notes (fast: GAP_FAST) and listen (the stones do not light
// while it plays: the pitch alone, for grown-ups)
const RUNG = (stones, first, o = {}) => ({ stones, first, gap: GAP, listen: false, ...o });
const GAP = 0.62, GAP_FAST = 0.5; // s between two notes the first time; each replay 35 % slower
export const LADDER = [
  RUNG(3, 2), // 0 new: 3 stones
  RUNG(4, 2), // 1 (first ladder 0)
  RUNG(4, 3), // 2 (1)
  RUNG(6, 2), // 3 (2)
  RUNG(6, 3), // 4 (3)
  RUNG(8, 3), // 5 (4)
  RUNG(8, 4), // 6 (5)
  RUNG(9, 4), // 7 (6)
  RUNG(9, 5), // 8 (7)
  RUNG(9, 6), // 9 new
  RUNG(9, 7), // 10 new: a grown-up's span for such tunes is roughly 6 to 9
  RUNG(9, 7, { gap: GAP_FAST }), // 11 new: faster
  RUNG(9, 8, { gap: GAP_FAST }), // 12 new
  RUNG(9, 8, { gap: GAP_FAST, listen: true }), // 13 new: listen only
];
export const LADDER_V = 2, OLD_TO_NEW = { 1: [1, 2, 3, 4, 5, 6, 7, 8] };
// s of his turn a note (the expected time: skill.md 2.4); listening only, a note takes longer to find (LISTEN_NOTE more)
const PER_NOTE = { 3: 0.85, 4: 0.9, 6: 1.1, 8: 1.3, 9: 1.4 }, LISTEN_NOTE = 0.5;
const perNote = (L) => PER_NOTE[L.stones] + (L.listen ? LISTEN_NOTE : 0);
const WELL_AFTER = 0.5; // played well (#214): at least this share of his notes right after the first tune he copied
// the grids a count may take (the biggest stones win): [cols, rows]; a single row of 4 lies in a gentle zig-zag
const GRIDS = { 3: [[3, 1], [1, 3]], 4: [[4, 1], [2, 2]], 6: [[3, 2], [2, 3], [6, 1]], 8: [[4, 2], [2, 4]], 9: [[3, 3]] };
export const TUNES = 3; // tunes in a game
const TRIES = 8; // wrong notes before his first copied tune that are only tries, while he is learning the song (#195)
const REPLAYS = 2; // a tune played again this often, and a miss once more: the game ends kindly (once a tune has been copied)
const MAX_D = 210; // px: a stone on a desktop
const BEAT = 0.5; // s a note while it dances (the dance bounces twice a second)
const HAND = { gesture: 'tap', prio: 90 }; // the coach's hand on the first stone ('song': learned after two tunes copied; its gaps in ui/coach.js)
let games = 0; // (a number per game: the hand's key is new for every turn of every game)

// the pictures inside the stones (a 100 × 100 box)
const star = (cx, cy, R, r) => Array.from({ length: 10 }, (_, k) => { const a = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? r : R; return `${(cx + q * Math.cos(a)).toFixed(1)} ${(cy + q * Math.sin(a)).toFixed(1)}`; }).join(' L');
const rays = Array.from({ length: 8 }, (_, k) => { const a = (k * Math.PI) / 4, p = (d, o) => `${(50 + d * Math.cos(a + o)).toFixed(1)} ${(50 + d * Math.sin(a + o)).toFixed(1)}`; return `M${p(26, -0.2)} L${p(42, 0)} L${p(26, 0.2)}Z`; }).join(' ');
const SYM = {
  heart: '<path d="M50 84 C22 64 10 48 16 32 C22 16 42 14 50 30 C58 14 78 16 84 32 C90 48 78 64 50 84Z"/>',
  sun: `<circle cx="50" cy="50" r="19"/><path d="${rays}"/>`,
  star: `<path d="M${star(50, 53, 38, 16)}Z"/>`,
  leaf: '<path d="M18 82 C16 44 40 18 84 16 C86 58 62 84 18 82Z"/><path d="M22 78 L62 38" stroke="var(--c)" stroke-width="5" stroke-linecap="round" fill="none"/>',
  drop: '<path d="M50 12 C62 34 76 48 76 62 A26 26 0 0 1 24 62 C24 48 38 34 50 12Z"/>',
  moon: '<path d="M60 14 A37 37 0 1 0 86 66 A30 30 0 1 1 60 14Z"/>',
  flower: `${[0, 1, 2, 3, 4].map((k) => { const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5; return `<circle cx="${(50 + 21 * Math.cos(a)).toFixed(1)}" cy="${(52 + 21 * Math.sin(a)).toFixed(1)}" r="15"/>`; }).join('')}<circle cx="50" cy="52" r="10" fill="var(--c)"/>`,
  cloud: '<path d="M26 74 A15 15 0 0 1 24 44 A20 20 0 0 1 60 34 A17 17 0 0 1 82 54 A11 11 0 0 1 76 74Z"/>',
  diamond: '<path d="M50 12 L82 50 L50 88 L18 50Z"/>',
};

/** A tidy record (kept in place: the table keeps the same object for the whole game). His level is the table's (save.games.lv.song). */
function clean(raw) {
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  delete r.level; // (the game's own level before the shared rule)
  r.played = Number.isFinite(r.played) ? Math.max(0, r.played | 0) : 0;
  return r;
}

/** A note that is not the one before it (a tune that hops about is easier to follow than one stone twice). */
function nextNote(T, tune, n) {
  const last = tune[tune.length - 1];
  let i = Math.floor(T.rnd() * n);
  if (i === last) i = (i + 1 + Math.floor(T.rnd() * (n - 1))) % n;
  return i;
}

const colour = (g, i) => STONES[g.set[i]][0];
const DARK_DOT = '#fff'; // (a dot of the listen-only tune: no stone's colour)
/** For the tests and the owner: what the stones and the dinosaur did, on the game's clock. */
const log = (T, k, i = null) => { const g = T.g; if (g) g.log.push({ k, t: +T.game.time.toFixed(2), emote: T.actor?.emote ? T.actor.emoteName : null, ...(i != null ? { i } : {}) }); };

/** The shared row of dots (the table's T.progress): one a note of this tune, done ones in the colour of their stone. */
function dots(T, g, done, cols) { T.progress(done, g.tune.length, { colors: cols, frac: g.tunesDone / TUNES, unit: 1 / TUNES }); }

/** Stone i lights up and sings (hold: seconds it stays lit); dark: it only sings (the listen-only rung's tune, #189). */
function sing(T, i, hold = 0.42, dark = false) {
  const g = T.g, s = g.stones[i];
  T.game.audio.sfx('note', { f: STONES[g.set[i]][1] });
  if (dark) return;
  s.classList.remove('lit'); void s.offsetWidth; s.classList.add('lit');
  const k = (g.litN[i] = (g.litN[i] ?? 0) + 1);
  T.after(hold, () => { if (g.litN[i] === k) s.classList.remove('lit'); });
  const n = el('i', 'snote'); n.textContent = '\u266a'; s.append(n); setTimeout(() => n.remove(), 1000); // (a note floats up)
}

/**
 * The stones play the tune (slower on a replay), the dots filling as they sing; then it is his turn (the dots empty). On
 * the listen-only rung (g.listen) the stones only sing: none lights, the dinosaur does not look at them and the dots fill
 * in white, so the pitch alone tells which stone. Before a new tune there, the stones run up once, low to high, each
 * lighting as it sings (RUN s apart): the notes to name, heard where they lie (without it only perfect pitch could name
 * the first note of the tune; most grown-ups would spend a miss to hear one: the review of step 6, B2).
 */
const RUN = 0.2, RUN_REST = 0.6; // s between the stones of the run up before a listen-only tune, and its rest before the tune
function play(T, lead = 0.55) {
  const g = T.g, gap = g.gap * (1 + 0.35 * Math.min(g.replays, REPLAYS)), id = ++g.playN; // (the first tune can be played again any number of times: never slower than the last replay)
  g.phase = 'tune'; g.pos = 0; g.picked = []; T.busy = true; g.helped = false;
  dots(T, g, 0, []);
  if (g.listen && !g.replays) {
    g.stones.forEach((_, i) => T.after(lead + i * RUN, () => { if (g.playN === id) { sing(T, i, RUN * 0.8); if (i === 0) log(T, 'run'); } }));
    const t0 = T.game.time + lead; lead += g.stones.length * RUN + RUN_REST;
    g.runs.push([t0, T.game.time + lead]); // (taps along the run up are no mashing: `signs`, the review of the step 6 fixes, 5)
  }
  g.tune.forEach((n, k) => T.after(lead + k * gap, () => {
    if (g.playN !== id) return;
    if (k === 0) log(T, g.replays ? 'replay' : 'tune');
    sing(T, n, gap * 0.7, g.listen);
    if (!g.listen) T.lookAt(g.stones[n]);
    dots(T, g, k + 1, g.tune.slice(0, k + 1).map((x) => (g.listen ? DARK_DOT : colour(g, x))));
    if (k === 0 && T.actor?.bubbleAnchor) T.game.fx.notes(T.actor.bubbleAnchor(), 1); // (it listens along)
  }));
  T.after(lead + g.tune.length * gap + 0.15, () => {
    if (g.phase !== 'tune' || g.playN !== id) return;
    g.phase = 'his'; T.busy = false; T.idle = 0;
    dots(T, g, 0, []);
    log(T, 'his');
    T.lookAtHim();
  });
}

/** The whole tune copied: a cheer, the stones echo his tune fast ("that was your song!"), then one note more. */
function right(T) {
  const g = T.g, A = T.actor;
  g.phase = 'party'; T.busy = true; g.tunesDone++;
  if (!g.helped) T.game.coach?.done('song'); // (he copied a tune himself: the hand's lesson, learned after two; not one the friend helped with)
  dots(T, g, g.tune.length, g.picked);
  if (g.tunesDone >= TUNES) { T.after(0.6, () => done(T, 'all')); return; } // (the table's cheer and hop, then the dance on his tune)
  T.after(0.45, () => { T.game.audio.sfx('twinkle'); T.lookAtHim(); A?.play(['cheer', 'hop'][(g.tunesDone - 1) % 2], true); });
  g.tune.forEach((n, k) => T.after(0.6 + k * 0.22, () => sing(T, n, 0.18)));
  T.after(Math.max(2.3, 0.9 + g.tune.length * 0.22), () => { g.tune.push(nextNote(T, g.tune, g.stones.length)); g.replays = 0; play(T); });
}

/**
 * A wrong note (emotions.md 2a): the stone wobbles and dims, a soft "wah-wah", a big head shake (two swings the second
 * time), then "listen!" (eyes wide, a look at him, then at the first stone, a paw up, ding-ding), the stones shimmer,
 * and the tune again, slower. The third miss of a tune: no head shake, a curious tilt, and the game ends kindly. Before
 * he has copied a tune in this game, while he is still learning the song (its hand, #195), it is a try, not a miss: the
 * same "listen!" and replay, up to TRIES of them, never towards the end. Not once he knows it: a rung too hard for him
 * then went on with no end (11 head shakes in 94 s; the review). Every wrong note is counted for the table's signs (a
 * random tapper's hit rate), tries too, but only a miss counts against his level.
 */
function wrong(T, i) {
  const g = T.g, A = T.actor, s = g.stones[i], n = g.replays; // (this tune's wrong notes before this one, his tries too: after the 8 tries the next miss ends it kindly, never 3 more head shakes; the third review of #195)
  const counts = g.tunesDone > 0 || g.tries >= TRIES || !!T.game.coach?.learned('song');
  g.phase = 'again'; T.busy = true;
  T.wrong(counts ? 'wrong' : 'try'); // (a try: only for the table's random-tapping hit rate, never against his level)
  if (counts) g.misses++; else g.tries++;
  s.classList.remove('miss'); void s.offsetWidth; s.classList.add('miss');
  T.after(0.6, () => s.classList.remove('miss'));
  log(T, counts ? 'miss' : 'try');
  T.after(0.1, () => { T.game.audio.sfx('wahwah'); log(T, 'wahwah'); });
  if (counts && n >= REPLAYS) { T.after(0.4, () => { A?.play('tilt', true); log(T, 'tilt'); }); T.after(1.5, () => done(T, 'kind')); return; }
  const shake = n === 0 ? 'headshake' : 'headshake2', sd = n === 0 ? 1.2 : 0.8;
  T.after(0.25, () => { A?.play(shake, true); log(T, shake); });
  T.after(0.25 + sd, () => { T.lookAtHim(); A?.play('listen', true); log(T, 'listen'); });
  if (!g.listen) T.after(0.25 + sd + 0.3, () => T.lookAt(g.stones[g.tune[0]])); // (listening only: no look and no glow that would give the first stone away)
  T.after(0.25 + sd + 0.35, () => { // "here it comes": the stones shimmer once, low to high; the first of the tune glows a moment longer
    // (all of them before the replay clears them: nine at 0.08 s put the last one after it, and it kept `ready`, which
    // stopped it breathing on his turns: the review of #235; and none once the replay has begun)
    const dk = Math.min(0.08, 0.5 / g.stones.length);
    g.stones.forEach((x, k) => T.after(k * dk, () => { if (g.phase !== 'again') return; x.classList.remove('ready'); void x.offsetWidth; x.classList.add('ready'); }));
    if (g.listen) return;
    const f = g.stones[g.tune[0]]; f.classList.add('first');
    T.after(0.9, () => f.classList.remove('first'));
  });
  g.replays++;
  T.after(0.25 + sd + 0.95, () => { for (const x of g.stones) x.classList.remove('ready'); play(T, 0.25); });
}

/** The game is over (all its tunes, or kindly): the table's party (and his level: the table's shared rule). */
function done(T, how) {
  const g = T.g;
  g.done = true; g.how = how;
  T.finish();
}

function tap(T, i, friend = false) {
  const g = T.g, s = g.stones[i];
  if (!friend && !T.touched()) return;
  if (g.phase !== 'his' || T.busy) { // (the tune is playing: it waits; the table counts it as not his turn)
    T.game.audio.sfx('boop', { gain: 0.12 });
    s.classList.remove('soft'); void s.offsetWidth; s.classList.add('soft'); // (a soft glow: his stone heard him; nothing that reads as wrong, #195)
    T.after(0.6, () => s.classList.remove('soft'));
    log(T, 'soft', i);
    return;
  }
  T.game.coach?.hide('song'); // (he taps: the hand goes)
  for (const x of g.stones) x.classList.remove('hint', 'wiggle');
  sing(T, i);
  T.lookAt(s);
  if (friend) log(T, 'help', i); else g.taps++; // (the friend's note is not one of his taps)
  if (!friend && g.tunesDone > 0) { g.after[1]++; if (i === g.tune[g.pos]) g.after[0]++; } // (his notes once he has copied a tune: played well, #214)
  g.picked.push(colour(g, i));
  dots(T, g, g.picked.length, g.picked); // (the dot fills in the colour of the stone he picked, right or wrong)
  if (i === g.tune[g.pos]) {
    g.pos++; if (friend) T.stepped(); else T.right(s); // (the friend's note is not his right answer either, #210; s: a hint that showed this stone counts, #216)
    if (g.pos === g.tune.length) right(T);
    else { T.actor?.play('yes', true); log(T, 'yes'); } // (a small nod: "yes")
  } else wrong(T, i);
}

/** The end of a game he copied: the dinosaur dances to his tune (emotions.md 2b), a bounce and a lean on every note, then a run up all the stones. */
function dance(T) {
  const g = T.g, A = T.actor;
  if (!A || !g) return;
  A.play('groove', true);
  log(T, 'dance');
  const b = T.board.getBoundingClientRect(), mid = b.left + b.width / 2;
  g.tune.forEach((n, k) => T.after(0.3 + k * BEAT, () => {
    sing(T, n, BEAT * 0.7);
    const r = g.stones[n].getBoundingClientRect();
    if (T.actor === A) { A._beatT = 0; A._beatSide = r.left + r.width / 2 < mid ? -1 : 1; }
    log(T, 'beat', n);
  }));
  const up = 0.3 + g.tune.length * BEAT + 0.2;
  g.stones.forEach((_, i) => T.after(up + i * 0.11, () => sing(T, i, 0.4)));
}

export default {
  id: 'song',
  turns: false,
  wideFriend: true, // (the friend's feelings are half this game: the head shake, the "listen!", the dance on his tune)
  clean,
  endGame(m, r, o = {}) { if (!o.left) m.played = (m.played | 0) + 1; }, // (games he finished: a game he left is not one he played, #210)

  /** His level (the table's shared rule, src/dino/skill.js; skill.md 3.1 and 2.4): rungs of LADDER, 3 tunes a game. */
  skill: {
    ignore: ['early', 'fast'], // (tapping along while it sings, and a quick first note, are a keen child here: review 1 D)
    // but taps all over its tune, many more than his own notes, are a mash: two signs at once (the smoke's mash: 70+ taps, 3 notes)
    // (his tries before the first tune was copied are answers too, though not mistakes: #195)
    signs: (T, s) => { const runs = T.g?.runs ?? [], over = s?.taps.filter((x) => !x.ready && !runs.some(([a, b]) => x.t >= a && x.t <= b)).length ?? 0; return over >= 12 && over >= 3 * ((s?.right ?? 0) + (s?.wrong ?? 0) + (T.g?.tries ?? 0) + 1) ? ['early', 'mash'] : []; },
    top: LADDER.length - 1,
    v: LADDER_V, OLD_TO_NEW, // (a record of the first ladder maps on to this one: the same stones and tune, #189)
    T: (r) => { const L = LADDER[r] ?? LADDER[0]; let t = 0; for (let k = 0; k < TUNES; k++) t += 1.5 + perNote(L) * (L.first + k); return t; },
    E: () => 3, // (a mistake is a replay: none → up, one → a little up, two → a little down, three → down)
    // the kind end (he could not copy the tune) never moves him up, and counts as its three misses: a first-timer wrong at
    // every note has 8 tries and 1 miss, and with only that 1 his level went up (the fourth review)
    // It is a struggle too (sig.failed): as a finished game his quick wrong taps earned the speed bonus, and a player who
    // failed fast stayed on that rung all day (the review of step 6, B1)
    adjust: (T, sig) => { if (T.g?.how === 'kind') { sig.noUp = true; sig.failed = true; sig.err = Math.max(sig.err, 3); } },
    chance: (r) => 1 / (LADDER[r] ?? LADDER[0]).stones,
    pause: (r) => 1.5 + perNote(LADDER[r] ?? LADDER[0]), // (s: to start his tune, as in T; the 20 s nudge always counts, #216)
    // played well (#214): a tune copied (none: the kind end, owner: "no reward when getting it all wrong"), and at least
    // half his notes right once he had copied one (WELL_AFTER). A random tapper copies a first tune of 2 in 4 stones by luck
    // in 44 % of games (8 tries and a miss) but then gets about one note in four right (pt2/skill.md 2.6)
    well: (sig, T) => { const g = T?.g, [r, n] = g?.after ?? [0, 0], v = g?.tunesDone ? (n ? r / n : 1) : 0; return { v, ok: v >= WELL_AFTER }; },
  },

  pic() {
    const c = document.createElement('canvas'); c.width = c.height = 192;
    const g = c.getContext('2d');
    [[58, 66], [134, 66], [58, 136], [134, 136]].forEach(([x, y], i) => {
      g.fillStyle = STONES[SETS[4][i]][0]; g.strokeStyle = '#fff'; g.lineWidth = 6;
      g.beginPath(); g.arc(x, y, i === 1 ? 36 : 31, 0, Math.PI * 2); g.fill(); g.stroke();
    });
    // a note over the lit one
    g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.ellipse(128, 76, 11, 8, -0.4, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(138, 74); g.lineTo(138, 40); g.quadraticCurveTo(146, 50, 156, 52); g.stroke();
    return c;
  },

  start(T) {
    const rung = Math.max(0, Math.min(LADDER.length - 1, T.rung ?? 0)), { stones: n, first: L, gap, listen } = LADDER[rung];
    const g = { id: ++games, rung, gap, listen, set: SETS[n], tune: [], pos: 0, phase: 'tune', tunesDone: 0, replays: 0, misses: 0, tries: 0, taps: 0, after: [0, 0], done: false, litN: [], picked: [], playN: 0, log: [], runs: [] };
    for (let k = 0; k < L; k++) g.tune.push(nextNote(T, g.tune, n));
    g.stones = g.set.map((si, i) => {
      const [c, , sym, sc] = STONES[si];
      const s = el('div', 'sstone'); s.dataset.i = i; s.dataset.sym = sym; s.style.setProperty('--c', c); s.style.setProperty('--s', sc);
      s.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">${SYM[sym]}</svg>`;
      s.addEventListener('pointerdown', (e) => { e.preventDefault(); T.tap(e, () => tap(T, i)); }); // (a palm sings none: table.js tap(), #193)
      T.board.append(s);
      return s;
    });
    dots(T, g, 0, []); // (the row is there from the start: the stones never jump when it comes)
    T.after(0, () => play(T, 1.1)); // (after the table's whoosh; busy from the first frame: a tap before the tune is not his turn either)
    return g;
  },

  layout(T, w, h) {
    const g = T.g; if (!g?.stones) return;
    const n = g.stones.length;
    let best = null;
    for (const [cols, rows] of GRIDS[n]) {
      const d = Math.min((w / cols) * 0.84, (h / rows) * 0.84, MAX_D);
      if (!best || d > best.d) best = { cols, rows, d };
    }
    const { cols, rows, d } = best, cw = Math.min(w / cols, d * 1.25), ch = Math.min(h / rows, d * 1.25);
    const x0 = (w - cw * cols) / 2, y0 = (h - ch * rows) / 2, zig = rows === 1 ? Math.min(d * 0.12, ((h - d) / 2) * 0.8) : 0;
    g.stones.forEach((s, i) => { // (low to high: left to right, the bottom row first)
      const col = i % cols, row = rows - 1 - Math.floor(i / cols);
      const cx = x0 + (col + 0.5) * cw, cy = y0 + (row + 0.5) * ch + (zig ? (i % 2 ? -1 : 1) * zig : 0);
      Object.assign(s.style, { left: `${cx - d / 2}px`, top: `${cy - d / 2}px`, width: `${d}px`, height: `${d}px`, fontSize: `${d * 0.4}px` });
    });
  },

  result: (T) => (T.g?.done ? 1 : null),

  /**
   * Every frame. His turn (the tune has played, until his copy is right or a note wrong): every stone breathes, as
   * memory's cards and connect four's columns do (owner, 1 Jan 2027, #235: "now you", without words); all of them, never
   * only the right one (that is the idle hint's glow); a stone that is lit, glows or wiggles shows that instead (CSS).
   * The first tunes show how (#195, #196): at his turn, until he has copied two tunes (the coach's 'song'), the pointing
   * hand taps the first stone of the tune, at once and then now and again (the coach's gaps), until he taps a stone.
   */
  tick(T) {
    const g = T.g, C = T.game.coach;
    if (!g?.stones) return;
    const on = g.phase === 'his' && !T.busy;
    if (on !== !!g.breathe) { g.breathe = on; for (const s of g.stones) s.classList.toggle('breathe', on); }
    if (!C || g.phase !== 'his' || T.busy || g.pos > 0 || C.learned('song')) return;
    C._want('song', { key: `song:${g.id}:${g.playN}`, at: { el: g.stones[g.tune[0]], dy: 0.5 }, ...HAND, when: () => T.g === g && g.phase === 'his' && !T.busy && g.pos === 0 });
  },

  /** Idle: the stone he should tap next glows (and the table wiggles it, the dinosaur peeks at it). */
  nudge(T) {
    const g = T.g; if (g.phase !== 'his') return null;
    const s = g.stones[g.tune[g.pos]]; s.classList.add('hint');
    return s;
  },

  /**
   * The hint ladder's last rung (#192): the friend taps the next stone with him (its footprint, then the note sounds as
   * his). A tune it helped with is not one he copied himself (the hand's lesson waits); the rung is a hint for his level.
   */
  help(T) {
    const g = T.g; if (!g || g.phase !== 'his' || T.busy || g.pos >= g.tune.length) return false;
    const i = g.tune[g.pos], s = g.stones[i];
    g.helped = true; T.busy = true; // (his taps meanwhile: the soft glow, not his turn)
    T.lookAt(s);
    T.point(s, () => { if (T.g !== g || g.phase !== 'his') return; T.busy = false; tap(T, i, true); });
    return true;
  },

  /**
   * The end: a game he copied: after the table's cheer and hop the dinosaur dances to his tune (not after a game tapped at
   * random: then only the run up the stones). Ended kindly: a happy run up the stones.
   */
  end(T) {
    const g = T.g;
    if (g.how === 'all') {
      const D = 2.25; // (the table's cheer, then its hop at 1.3 s)
      T.after(D, () => { if (T.lastSig?.random) g.stones.forEach((_, i) => T.after(i * 0.12, () => sing(T, i, 0.5))); else dance(T); });
      return D + 0.3 + g.tune.length * BEAT + 0.2 + g.stones.length * 0.11 + 0.5;
    }
    g.stones.forEach((_, i) => T.after(0.3 + i * 0.12, () => sing(T, i, 0.5)));
    return 1;
  },

  state: (T) => ({ tune: [...T.g.tune], pos: T.g.pos, phase: T.g.phase, tunesDone: T.g.tunesDone, replays: T.g.replays, misses: T.g.misses, tries: T.g.tries, rung: T.g.rung, stones: T.g.stones.length, gap: T.g.gap, listen: T.g.listen,
    done: T.g.done, how: T.g.how ?? null, picked: [...T.g.picked], log: T.g.log.slice(-40) }),

  css: `
.gtable .g-song .sstone { position: absolute; border-radius: 50%; touch-action: none; cursor: pointer; z-index: 2;
  background: radial-gradient(circle at 36% 30%, color-mix(in srgb, var(--c), #fff 45%) 0 12%, var(--c) 45%, color-mix(in srgb, var(--c), #000 22%) 100%);
  box-shadow: 0 7px 0 color-mix(in srgb, var(--c), #000 40%), 0 12px 18px #0005; transition: transform .12s ease-out, filter .12s, box-shadow .12s; }
.gtable .g-song .sstone svg { position: absolute; left: 25%; top: 25%; width: 50%; height: 50%; fill: var(--s); pointer-events: none; filter: drop-shadow(0 2px 2px #0003); }
.gtable .g-song .sstone.lit { transform: translateY(-4px) scale(1.12); filter: brightness(1.3) saturate(1.15);
  box-shadow: 0 0 0 6px #fff, 0 0 38px 16px var(--c), 0 0 70px 24px #fff8; }
.gtable .g-song .sstone.miss { animation: gnope .45s ease-in-out; filter: brightness(.7) saturate(.8); }
.gtable .g-song .sstone.ready { animation: sready .4s ease-out; }
@keyframes sready { 0% { box-shadow: 0 7px 0 color-mix(in srgb, var(--c), #000 40%), 0 0 0 0 #fff0; } 40% { box-shadow: 0 7px 0 color-mix(in srgb, var(--c), #000 40%), 0 0 0 9px #fffe; } 100% { box-shadow: 0 7px 0 color-mix(in srgb, var(--c), #000 40%), 0 0 0 16px #fff0; } }
.gtable .g-song .sstone.first { filter: brightness(1.15); box-shadow: 0 7px 0 color-mix(in srgb, var(--c), #000 40%), 0 0 0 6px #fffc, 0 0 30px 10px var(--c); }
.gtable .g-song .sstone.breathe:not(.lit):not(.hint):not(.wiggle):not(.miss):not(.first):not(.ready) { animation: gbreathe 2.2s ease-in-out infinite; } /* (his turn: every stone, #235) */
.gtable .g-song .sstone.hint { animation: shint 1s ease-in-out infinite alternate; }
@keyframes shint { from { box-shadow: 0 7px 0 color-mix(in srgb, var(--c), #000 40%), 0 0 0 0 #fff0; } to { box-shadow: 0 7px 0 color-mix(in srgb, var(--c), #000 40%), 0 0 0 10px #fffc, 0 0 40px 18px var(--c); } }
.gtable .g-song .sstone.wiggle { animation: gnope .45s ease-in-out; }
.gtable .g-song .sstone.hint.wiggle { animation: gnope .45s ease-in-out, shint 1s ease-in-out infinite alternate; }
.gtable .g-song .sstone::after { content: ''; position: absolute; inset: -5px; border-radius: 50%; box-shadow: 0 0 0 4px #fff, 0 0 18px 6px #fff8; opacity: 0; pointer-events: none; }
.gtable .g-song .sstone.soft::after { animation: ssoft .55s ease-out; }
@keyframes ssoft { 0% { opacity: .75; transform: scale(.94); } 100% { opacity: 0; transform: scale(1.1); } }
.gtable .g-song .snote { position: absolute; left: 50%; top: 18%; color: #fff; font-style: normal; font-weight: 900; text-shadow: 0 2px 4px #0006; pointer-events: none; animation: snote 1s ease-out forwards; }
@keyframes snote { from { transform: translate(-50%, 0) scale(.6); opacity: 1; } to { transform: translate(-30%, -120%) scale(1); opacity: 0; } }
`,
};
