// Spot the difference at the games table (#171, the games lab; the owner's own idea, 28 Dec 2026). Played together
// (turns: false): two paintings side by side (a phone: each half the board) or one above the other (a tall board). Every
// game a new painting (spotdiff-pic.js: many places, times of day, things and dinosaurs; the last ten never again) and
// differences of many kinds (missing, a colour, another thing, a hat, facing the other way, big and small, a number,
// moved; on the top rungs a shade and a detail), chosen by his level (the shared rule of the games he plays alone:
// src/dino/skill.js, the `skill` ladder below): 2 big obvious ones at first, up to 10 small and subtle ones for a
// grown-up (#194). He taps a difference in EITHER picture (a generous circle round it, at least 64 px across; a little
// smaller on the top rungs): a ring sparkles round it in both pictures, a chime, the dinosaur at the table cheers, a ring
// fills in the table's row at the top (how many are left, without numbers). A tap on nothing: a tiny puff where he
// tapped, nothing else (counted, never shown as a mistake). A burst of them: the pictures rest for a breath with the
// friend (the calm-down, #194). Stuck (the table's nudge): the place of one difference glows in both pictures. Tapping
// all over at random finds them too (the circles are generous): the game tells the table's random-tapping rule what it
// sees (`darts`, #194), so such a game ends in the party but pays no star. The first time (until he has found two: the
// coach's skill 'spot', #196), after LOOK s of looking without a find, the pointing hand taps gently on one difference
// ("tap where they differ").
import { SPECIES_IDS } from '../../dino/species.js';
import { deal, prepare, drawn, draw, spot, RUNGS, OLD_TO_NEW, RECENT, ASPECT } from './spotdiff-pic.js';
import { el } from '../../ui/dom.js';


/** Every kind: his own (as he dressed them, their own size), then the kinds he has not hatched (plain). */
function pool(T) {
  const G = T.game, own = (G.save.dinos ?? []).map((d) => ({ sp: d.sp, seed: d.seed, stage: G.actors.find((a) => a.data === d)?.stage ?? 2, outfit: d.outfit ?? null, own: true }));
  const mine = own.filter((o, i) => own.findIndex((q) => q.sp === o.sp) === i);
  return [...mine, ...SPECIES_IDS.filter((sp) => !mine.some((o) => o.sp === sp)).map((sp) => ({ sp, seed: 1, stage: 2, outfit: null, own: false }))];
}

// Random tapping (#194, the play-test-3 review S1): at 1–2 taps a second all over the pictures a game is won at every rung,
// and the table's own signs see only one thing (a hit rate at chance): it is always his turn, so no early or fast taps, and
// 1–2 a second is under its 3 a second. This game's own sign (as who is it's rushing): a DART is a puff on nothing that
// comes less than DART_S after his last tap and lands more than DART_D (of the picture's short side) away from it: a tap
// that did not look. A child who looks taps seconds apart; one who pats the same wrong spot is not darting.
const DART_S = 1.5, DART_D = 0.15, DARTS = 3;
// The calm-down (#194; the play-test-3 review S1: "after 3 misses in 2 s, the pictures 'blink' closed for a breath, as a
// playful pause and not a punishment"): BURST puffs within BURST_S s, each a try at a new spot (`newSpots`: a child
// patting the one spot he is sure of is not mashing; a finger smeared over the picture is; puffs before his last find do
// not count: no rest straight after a find), and the pictures rest for REST s of game time (they
// close softly like eyes and breathe, and open again once the rest is over, so on a slow tablet they never look open while a
// tap still does nothing; the friend breathes with them, without a sound). Meanwhile a tap does nothing but the table's
// soft boop (as while the friend's footprint is on its way) and is not his turn (T.busy: the table counts such taps,
// its "early" sign). Nothing scolds, nothing is counted as a mistake, and a tap the rest refused is no try (the review:
// a toddler who sees nothing happen taps again, and the game's own pause must not cost him his star). It never stacks: only puffs after the last rest
// count towards the next one, which comes COOL s after the last one ended at the earliest.
const BURST = 3, BURST_S = 2, REST = 0.9, COOL = 3; // (REST: closing 0.5 s, then closed; the lids open in 0.5 s after it)
const LOOK = 5; // s of looking without a find before the first-time hand points at one (gently: he may well find it first)
const WELL_TAPS = 3; // played well (#214): at most this many tries on the pictures per difference he found himself (tries: below)
const PAT = 48; // px: a tap this near the middle of a run of taps on one spot is the same try (a pat: a toddler's taps on
// one place land a fingertip or two apart, sd 12–18 px: the review of #194, whose patter rested 16 games in 18 at 24 px)
let games = 0; // (a number per game: the hand's key is new for every difference of every game)
/** His darts in a game's taps ([{ t, x, y, o: 'find' | 'bump' | 'puff' }], x and y in a picture's own px; U: its short side). */
export function darts(taps, U) {
  let n = 0;
  for (let i = 1; i < taps.length; i++) {
    const a = taps[i - 1], b = taps[i];
    if (b.o === 'puff' && b.t - a.t < DART_S && Math.hypot(b.x - a.x, b.y - a.y) > DART_D * U) n++;
  }
  return n;
}

/**
 * Which of a game's taps are tries (#194): a tap at a new spot. Not a bump on one found already (the game's answer, the
 * review of #214 B4), not a tap the rest refused, and not a tap on the spot he is patting (within PAT px of the middle of
 * that run's taps so far: a child patting the place he is sure of makes one try). Measured from the run's middle, not
 * from its last tap, so taps a little apart in a row (a finger smeared over the picture) are not one try.
 */
function newSpots(taps) {
  let run = null; // ({ x, y, n }: the middle of the run of taps on one spot, and how many)
  return taps.map((q) => {
    if (q.o === 'bump' || q.o === 'rest') return false;
    if (q.o !== 'find' && run && Math.hypot(q.x - run.x, q.y - run.y) <= PAT) {
      run.n++; run.x += (q.x - run.x) / run.n; run.y += (q.y - run.y) / run.n;
      return false;
    }
    run = q.o === 'find' ? null : { x: q.x, y: q.y, n: 1 };
    return true;
  });
}
/** His tries in a game's taps (for "played well": WELL_TAPS a difference he found). */
export const tries = (taps) => newSpots(taps).filter(Boolean).length;
/** Is the last puff the end of a burst (BURST puffs at new spots within BURST_S s, after the last rest and its COOL s and
 * after his last find)? */
function burst(g) {
  const taps = g.taps, t = taps.at(-1)?.t ?? 0;
  if (t < g.restEnd + COOL) return false;
  const tried = newSpots(taps);
  let n = 0;
  for (let i = taps.length - 1; i >= 0 && t - taps[i].t <= BURST_S && taps[i].t > g.restEnd && taps[i].t > g.findAt && taps[i].o !== 'find'; i--) if (taps[i].o === 'puff' && tried[i]) n++; // (findAt: the friend's find too, which logs no tap)
  return n >= BURST;
}

/** A tap on picture p at (x, y) in its own px. */
function tapAt(T, p, x, y) {
  const g = T.g, L = g.lay; if (!L || g.over) return;
  const log = (o) => g.taps.push({ t: +T.game.time.toFixed(2), x: Math.round(x), y: Math.round(y), o }); // (for his signs: darts)
  let best = null;
  for (const d of g.scene.diffs) {
    const s = spot(d, g.scene, L.W, L.H), dist = Math.hypot(s.x - x, s.y - y);
    // one still to be found beats a found one in reach (a found ring never swallows a tap meant for its neighbour)
    if (dist <= s.r && (!best || (best.d.found && !d.found) || (best.d.found === d.found && dist < best.dist))) best = { d, dist };
  }
  if (best && !best.d.found) { log('find'); return found(T, best.d); }
  if (best) { log('bump'); const r = best.d.rings[p]; r.classList.remove('again'); void r.offsetWidth; r.classList.add('again'); return; } // (found already: its ring bumps)
  log('puff');
  g.misses++;
  T.wrong(); // (a puff on nothing: only counted, for his level)
  const puff = el('div', 'sdpuff'); Object.assign(puff.style, { left: `${x}px`, top: `${y}px` });
  g.pics[p].append(puff);
  setTimeout(() => puff.remove(), 700);
  if (burst(g)) rest(T, g);
}

/** The calm-down (BURST above): the pictures and the friend rest for a breath; then his turn again. */
function rest(T, g) {
  g.rest = true; g.rests++; T.busy = true;
  for (const p of g.pics) { p.classList.remove('rest', 'wake'); void p.offsetWidth; p.classList.add('rest'); }
  T.lookAtHim(); T.actor?.play('breathe', true);
  T.after(REST, () => {
    if (T.g !== g || !g.rest) return;
    g.rest = false; g.restEnd = +T.game.time.toFixed(2);
    for (const p of g.pics) { p.classList.remove('rest'); p.classList.add('wake'); } // (the lids open now: closed until the game says)
    if (!g.over) T.busy = false;
  });
}

function found(T, d, friend = false) {
  const g = T.g, G = T.game;
  d.found = true; g.found++; g.look = 0; g.findAt = +G.time.toFixed(2); // (his find or the friend's: a burst counts only puffs after it)
  if (!friend) G.coach?.done('spot'); // (he found one himself: the hand's lesson, learned after two; not the friend's)
  for (const r of d.rings) r.classList.add('on');
  if (friend) T.stepped(); else T.right(d.hints[0]); // (the friend's find is not his right answer: it would raise the hit rate the random-tapping sign reads, #210; d.hints[0]: what the nudge shows, #216)
  T.progress(g.found, g.scene.diffs.length);
  G.audio.sfx('chime');
  T.lookAt(d.rings[0]);
  T.after(0.3, () => { T.lookAtHim(); T.actor?.play(g.found % 2 ? 'cheer' : 'hop', true); });
  if (g.found < g.scene.diffs.length) return;
  g.over = true; T.busy = true;
  T.after(1.4, () => { if (T.g === g) T.finish(); });
}

function place(T) {
  const g = T.g, L = g.lay; if (!L) return;
  const { W, H } = L;
  g.pics.forEach((p, k) => {
    Object.assign(p.style, { left: `${L.x[k]}px`, top: `${L.y[k]}px`, width: `${W}px`, height: `${H}px` });
    if (g.drawn !== `${W}x${H}`) draw(g.canvases[k], W, H, g.scene, k, Math.min(2, globalThis.devicePixelRatio || 1));
  });
  g.drawn = `${W}x${H}`;
  for (const d of g.scene.diffs) {
    const s = spot(d, g.scene, W, H);
    for (const e of d.hints) Object.assign(e.style, { left: `${s.x - s.r}px`, top: `${s.y - s.r}px`, width: `${s.r * 2}px`, height: `${s.r * 2}px` });
    for (const e of d.rings) Object.assign(e.style, { left: `${s.x - s.ring}px`, top: `${s.y - s.ring}px`, width: `${s.ring * 2}px`, height: `${s.ring * 2}px` });
  }
}

/** The difference the first-time hand shows: the easiest still to find (the kind and size, then the biggest circle). */
function easiest(g) {
  const L = g.lay, r = (d) => spot(d, g.scene, L.W, L.H).r;
  return g.scene.diffs.filter((d) => !d.found).sort((a, b) => a.d - b.d || r(b) - r(a))[0] ?? null;
}
/**
 * Where the hand taps for difference d: its middle in the picture that shows the thing (a missing one: the other), on the
 * screen and with nothing over it; else null (the coach waits).
 */
function handAt(T, d) {
  const g = T.g, L = g?.lay; if (!L) return null;
  const pic = g.pics[d.alt ? d.side : 1 - d.side], r = pic.getBoundingClientRect();
  if (!r.width) return null;
  const s = spot(d, g.scene, L.W, L.H), x = r.left + (s.x * r.width) / L.W, y = r.top + (s.y * r.height) / L.H;
  if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return null;
  const top = document.elementFromPoint?.(x, y);
  if (top && top !== pic && !pic.contains(top)) return null;
  return { x, y, up: y < Math.min(84, innerHeight * 0.1) };
}

/**
 * The ladder's numbers a rung (#194: rung 0 below the old floor, 1–7 the old rungs 0–6, 8–12 above them): the expected
 * active seconds (T), the puffs allowed (E), and what a blind tap hits (the share of a picture the hit circles cover;
 * measured on square pictures, the most crowded: CHANCE is set just above). Starting values: the owner's play tests set
 * the real ones.
 */
export const T_S = [22, 30, 35, 45, 50, 65, 70, 85, 100, 115, 130, 145, 180];
export const E_N = [2, 3, 3, 4, 4, 5, 5, 6, 7, 7, 8, 8, 10];
export const CHANCE = [0.25, 0.3, 0.3, 0.35, 0.35, 0.37, 0.37, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4];
const at = (list, r) => list[Math.max(0, Math.min(list.length - 1, r | 0))];

export default {
  id: 'spotdiff',
  turns: false,
  // his level (the shared rule, src/dino/skill.js): the rungs of spotdiff-pic.js's RUNGS; a game of 3 big ones takes a
  // toddler about half a minute; a puff on nothing now and then is part of looking (E), a tap at random is not
  skill: {
    top: RUNGS.length - 1,
    // the ladder's version (#189 step 6, #194): a level of the first ladder (rungs 0–6, no version) lands on the same
    // difficulty here (OLD_TO_NEW, dino/skill.js clean), so an old player is not dealt 2 big ones again
    v: 2, OLD_TO_NEW: { 1: OLD_TO_NEW },
    T: (r) => at(T_S, r),
    E: (r) => at(E_N, r),
    chance: (r) => at(CHANCE, r),
    stuck: 35, // (no find for 35 s of looking: the place of one glows, as after 20 s untouched)
    pause: (r) => at(T_S, r) / at(RUNGS, r).n, // (s a difference: 10 to 18; the 20 s nudge counts past twice that, #216)
    // played well (#214): his tries on the pictures per difference he found himself, at most 3 (a child who looks taps the
    // one he sees, and guesses a place or two first now and then; a slow random tapper needs 6 on average and stays under
    // 3 in one game in five, pt2/skill.md 2.6). A try: a tap, but patting one spot is one (`tries`, #194: at the new floor
    // of 2 differences, five pats on one wrong spot and the two found were 3.5 taps a difference)
    well: (sig, T) => { const g = T?.g, n = g?.taps ? tries(g.taps) : 0, f = sig.right ?? 0; return { v: f ? n / f : Infinity, ok: f > 0 && n <= WELL_TAPS * f }; }, // (a tap on one found already bumps its ring: the game's answer, no mistake; the review of #214, B4. Patting one spot is one try, #194)
    // (his darts: one more sign for the table's "two of"; with a hit rate at chance, the table's own sign, it is random play)
    signs: (T) => { const g = T.g, L = g?.lay; return g && L && darts(g.taps, Math.min(L.W, L.H)) >= DARTS ? ['dart'] : []; },
  },
  // the record: games played and the last paintings (none of them comes back soon)
  clean: (raw) => ({ played: Number.isFinite(raw?.played) ? raw.played : 0, pics: Array.isArray(raw?.pics) ? raw.pics.filter((x) => typeof x === 'string').slice(-RECENT) : [] }),
  endGame(rec, r, o = {}) { if (!o.left) rec.played = (rec.played ?? 0) + 1; },

  pic(T) {
    const c = document.createElement('canvas'); c.width = c.height = 192;
    const g = c.getContext('2d'), a = T.actor, pic = T.game.icons.dino(a.data.sp, a.data.seed, a.stage);
    for (const [x, hat] of [[10, false], [100, true]]) {
      g.save(); g.beginPath(); g.roundRect(x, 34, 82, 124, 12); g.clip();
      g.fillStyle = '#9fdcff'; g.fillRect(x, 34, 82, 50); g.fillStyle = '#6fbf4f'; g.fillRect(x, 84, 82, 74);
      g.drawImage(pic, x + 6, 70, 70, 70);
      if (hat) { g.fillStyle = '#ff4f8b'; g.beginPath(); g.moveTo(x + 46, 82); g.lineTo(x + 58, 52); g.lineTo(x + 70, 82); g.closePath(); g.fill(); g.fillStyle = '#ffd23d'; g.beginPath(); g.arc(x + 58, 50, 6, 0, Math.PI * 2); g.fill(); }
      else { g.fillStyle = '#ffd23d'; g.beginPath(); g.arc(x + 62, 52, 10, 0, Math.PI * 2); g.fill(); }
      g.restore();
      g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.roundRect(x, 34, 82, 124, 12); g.stroke();
    }
    g.strokeStyle = '#ffd53d'; g.lineWidth = 6; g.beginPath(); g.arc(158, 70, 22, 0, Math.PI * 2); g.stroke(); // (a ring round the difference)
    return c;
  },

  start(T, rec) {
    const rung = Math.max(0, Math.min(RUNGS.length - 1, T.rung ?? 0));
    let scene = deal(rung, pool(T), rec.pics, T.rnd);
    prepare(scene, T.game.icons);
    if (!drawn(scene)) { scene = deal(rung, [], rec.pics, T.rnd); prepare(scene, T.game.icons); } // (a dinosaur not drawn: a painting without any, never a difference he cannot see)
    if (scene.rung != null) T.rung = scene.rung; // (no place had a painting for his rung: the lower one played is the one scored, as the jigsaw's smaller board)
    rec.pics = [...rec.pics, scene.sig].slice(-RECENT);
    const g = { id: ++games, rec, rung: scene.rung ?? rung, scene, found: 0, misses: 0, nudges: 0, over: false, lay: null, drawn: null, taps: [], look: 0, show: null, rest: false, rests: 0, restEnd: -Infinity, findAt: -Infinity };
    g.pics = [0, 1].map((k) => {
      const p = el('div', 'sdpic'); p.dataset.p = k;
      p.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        const r = p.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        T.tap(e, () => { if (T.busy) { const g = T.g; if (g?.rest) g.taps.push({ t: +T.game.time.toFixed(2), x: Math.round(x), y: Math.round(y), o: 'rest' }); if (!g?.over) T.game.audio.sfx('boop', { gain: 0.15 }); return; } T.game.coach?.hide('spot'); // (while the friend's footprint is on its way or the pictures rest: a soft boop, every tap answers; the third review of #192. A tap while they rest is logged for his signs but is no try for "played well": `newSpots`)
        tapAt(T, k, x, y); }); // (a palm finds none: table.js tap(), #193; he taps: the hand goes)
      });
      T.board.append(p);
      return p;
    });
    g.canvases = g.pics.map((p) => { const c = el('canvas'); p.append(c); return c; });
    scene.diffs.forEach((d, j) => {
      d.found = false;
      d.hints = g.pics.map((p) => { const h = el('div', 'sdhint'); h.dataset.d = j; p.append(h); return h; });
      d.rings = g.pics.map((p) => { const r = el('div', 'sdring'); r.dataset.d = j; p.append(r); return r; });
    });
    T.busy = false;
    T.progress(0, scene.diffs.length); // (the table's one row of rings at the top: how many are left)
    return g;
  },

  layout(T, w, h) {
    const g = T.g; if (!g) return;
    const gap = Math.max(8, Math.min(w, h) * 0.025);
    // side by side or one above the other: whichever gives the bigger pictures (their short side: the things' size);
    // a painting works at any shape from 1.3 high to 1.7 wide (ASPECT: its things keep their size and spread out)
    const fit = (W, H) => { W = Math.min(W, H * ASPECT.wide); H = Math.min(H, W * ASPECT.tall); return { W, H, U: Math.min(W, H) }; };
    const sideBy = fit((w - gap) / 2, h), stacked = fit(w, (h - gap) / 2), side = sideBy.U > stacked.U * 1.04;
    const { W, H } = side ? sideBy : stacked;
    const x = side ? [(w - W * 2 - gap) / 2, (w - W * 2 - gap) / 2 + W + gap] : [(w - W) / 2, (w - W) / 2];
    const y0 = (h - (side ? H : H * 2 + gap)) / 2, y = side ? [y0, y0] : [y0, y0 + H + gap];
    g.lay = { w, h, W: Math.floor(W), H: Math.floor(H), x, y, side };
    place(T);
  },

  result: (T) => (T.g?.over ? 1 : null),

  /**
   * The first time shows how (#196): until he has found two (the coach's 'spot'), after LOOK s of looking without a find
   * the pointing hand taps on the easiest one still to find, now and then (the coach's gaps), until he taps. It teaches
   * the game, so it is never a hint for his level (owner, #211 2b).
   */
  tick(T, dt) {
    const g = T.g, C = T.game.coach;
    if (!C || !g?.lay || g.over || T.busy || C.learned('spot')) return;
    if ((g.look += dt) < LOOK) return;
    const d = g.show && !g.show.found ? g.show : (g.show = easiest(g));
    if (!d) return;
    const j = g.scene.diffs.indexOf(d), k = d.alt ? d.side : 1 - d.side;
    C._want('spot', { key: `spot:${g.id}:${j}`, at: () => handAt(T, d), gesture: 'tap', prio: 90, when: () => T.g === g && !g.over && !d.found,
      onShow: () => T.lookAt(d.hints[k]) }); // (never a hint: it teaches the game, not the answer, #211 2b)
  },
  nudge(T) {
    const g = T.g, d = g.scene.diffs.find((x) => !x.found); if (!d) return null;
    g.nudges++;
    const b = d.hints[1]; b.classList.remove('wiggle'); void b.offsetWidth; b.classList.add('wiggle'); // (the table wiggles the other one)
    return d.hints[0];
  },
  /** The hint ladder's last rung (#192): the friend's footprint comes onto the difference the ladder showed, and it is found with him. */
  help(T) {
    const g = T.g; if (!g || g.over || T.busy) return false;
    const d = g.scene.diffs.find((x) => !x.found); if (!d) return false;
    T.busy = true; // (his taps meanwhile wait: the friend's footprint is on its way)
    T.lookAt(d.hints[0]);
    T.point(d.hints[0], () => { if (T.g !== g || g.over) return; T.busy = false; if (!d.found) found(T, d, true); });
    return true;
  },
  state: (T) => {
    const g = T.g, L = g.lay, sc = g.scene;
    return { rung: g.rung, n: sc.diffs.length, found: g.found, misses: g.misses, nudges: g.nudges, over: g.over, side: L?.side, W: L?.W, H: L?.H, darts: L ? darts(g.taps, Math.min(L.W, L.H)) : 0, look: +g.look.toFixed(2), rest: g.rest, rests: g.rests, hit: sc.hit,
      sig: sc.sig, place: sc.place, time: sc.time, things: sc.things,
      diffs: sc.diffs.map((d) => ({ kind: d.kind, k: sc.items[d.i].k, to: d.alt?.k, d: d.d, small: d.small, side: d.side, found: d.found, ...(L ? spot(d, sc, L.W, L.H) : {}) })) };
  },

  css: `
.gtable .g-spotdiff .sdpic { position: absolute; border-radius: 14px; overflow: hidden; box-shadow: 0 0 0 4px #fff, 0 6px 14px #0004; touch-action: none; cursor: pointer; }
.gtable .g-spotdiff .sdpic > canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; pointer-events: none; }
.gtable .g-spotdiff .sdring, .gtable .g-spotdiff .sdhint { position: absolute; border-radius: 50%; pointer-events: none; box-sizing: border-box; }
.gtable .g-spotdiff .sdring { opacity: 0; }
.gtable .g-spotdiff .sdring.on { opacity: .9; border: 3px solid #ffd53d; box-shadow: 0 0 6px 1px #fff8; animation: sdsparkle .7s ease-out; }
.gtable .g-spotdiff .sdring.on.again { animation: sdbump .35s ease-out; }
@keyframes sdsparkle { 0% { transform: scale(1.8); opacity: 0; } 50% { transform: scale(.9); opacity: 1; box-shadow: 0 0 30px 14px #fffb; } 100% { transform: none; } }
@keyframes sdbump { 50% { transform: scale(1.15); } }
.gtable .g-spotdiff .sdhint { opacity: 0; }
.gtable .g-spotdiff .sdhint.wiggle { animation: sdglow 2.4s ease-in-out; }
@keyframes sdglow { 0%, 100% { opacity: 0; transform: scale(.8); } 20%, 60% { opacity: 1; transform: scale(1.05); box-shadow: 0 0 26px 12px #fff9, inset 0 0 20px 8px #fff9; } 40%, 80% { opacity: .5; transform: scale(.95); box-shadow: 0 0 14px 6px #fff7; } }
.gtable .g-spotdiff .sdpic.rest { animation: sdbreath .9s ease-in-out; }
.gtable .g-spotdiff .sdpic.rest::before, .gtable .g-spotdiff .sdpic.rest::after, .gtable .g-spotdiff .sdpic.wake::before, .gtable .g-spotdiff .sdpic.wake::after { content: ''; position: absolute; left: 0; right: 0; height: 50%; z-index: 2; pointer-events: none; background: linear-gradient(#fff6e8, #fff6e8b0); animation: sdlidin .5s ease-in-out forwards; }
.gtable .g-spotdiff .sdpic.wake::before, .gtable .g-spotdiff .sdpic.wake::after { animation: sdlidout .5s ease-in-out forwards; }
.gtable .g-spotdiff .sdpic.rest::before, .gtable .g-spotdiff .sdpic.wake::before { top: 0; transform-origin: top; }
.gtable .g-spotdiff .sdpic.rest::after, .gtable .g-spotdiff .sdpic.wake::after { bottom: 0; transform-origin: bottom; background: linear-gradient(#fff6e8b0, #fff6e8); }
@keyframes sdlidin { 0% { transform: scaleY(0); opacity: 0; } 100% { transform: scaleY(.9); opacity: .85; } }
@keyframes sdlidout { 0% { transform: scaleY(.9); opacity: .85; } 100% { transform: scaleY(0); opacity: 0; } }
@keyframes sdbreath { 0%, 100% { transform: none; } 50% { transform: scale(.97); } }
.gtable .g-spotdiff .sdpuff { position: absolute; width: 26px; height: 26px; margin: -13px 0 0 -13px; border-radius: 50%; background: #ffffffcc; pointer-events: none; animation: sdpuff .6s ease-out forwards; }
@keyframes sdpuff { 0% { transform: scale(.3); opacity: .9; } 100% { transform: scale(1.6); opacity: 0; } }
`,
};
