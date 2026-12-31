// Spot the difference at the games table (#171, the games lab), in node: the game rules of tools/smoke-games-spotdiff.mjs
// (#184 wave 3). The ladder (#194: its knobs never easier going up, its floor as easy as before, rungs 1–7 the ladder of
// before); the paintings' recipe (deal, spot: pure) on every rung at six picture sizes; a game at the table in the
// lab's park (dev/scenarios.json `games`, the test save slot): a puff on nothing, a find and its rings, the nudge, the end
// and his level, ten games in a row, random taps and the calm-down after a burst of them, every rung played to its end,
// the top rung on a phone. What stays in the browser: the paintings'
// pixels (node's canvas draws nothing: "drawn, the two pictures differ inside every hit circle"), and the real rectangles
// (the board here has no ✕ beside it, so it is wider than a real one: the pictures' and rings' places below are the
// game's own numbers).
// The browser opened its park with ?calm=weather,games: the harness applies the test flags from PARAMS once, as main.js
// does, so no shower and no game of the dinosaurs starts by itself; here the lab page's quiet too (no meter, no wishes).
import { makeGame, hushConsole, seeds } from './lib-story.mjs';
import { check } from './t.mjs';
import { readFileSync } from 'node:fs';
hushConsole();
const M = await import('../../src/scenes/games/spotdiff-pic.js');
const SD = (await import('../../src/scenes/games/spotdiff.js')).default, { tries } = await import('../../src/scenes/games/spotdiff.js');
const { SPECIES_IDS } = await import('../../src/dino/species.js');
const PARAMS = 'try=games&calm=weather,games&still=0';
const SEEDS = seeds();
const r1 = (x) => +(+x).toFixed(1);
/**
 * A dinosaur's picture kept once drawn, as the browser keeps it. Node's canvas draws nothing, so every picture is a failed
 * render there, drawn again (twice) on every ask: two models built for each game's picture in the menu, on every return to
 * it, a quarter of a second each time (#226). One blank picture per ask, kept (as games-bots and lib-lessons do); a
 * picture's model draws no random numbers (PICTURE), so the park is the same.
 */
function keepPictures(G) {
  const dino = G.icons.dino.bind(G.icons), pics = new Map();
  G.icons.dino = (...a) => { const k = JSON.stringify(a); if (!pics.has(k)) pics.set(k, dino(...a)); return pics.get(k); };
}

/**
 * The lab's park (the browser's labPage): the test flags, no meter, no wishes, no games of their own, no tricks to learn;
 * the table open with the T. rex (id 1) at its menu, the lab's games loaded. lv: his spot the difference record
 * (save.games.lv.spotdiff) before the table opens, of this ladder (old: as it is, a record of the ladder before #194 has
 * no version). → the harness handles and T, or null (said why).
 */
async function labTable(seed, { w = 1180, h = 820, lv = null, old = false } = {}) {
  const H = await makeGame({ scenario: 'games', seed, w, h, params: PARAMS, edit: lv ? (s) => { s.games = { ...(s.games ?? {}), lv: { spotdiff: old ? lv : { v: SD.skill.v, ...lv } } }; } : null }); // (v: a record of this ladder, not mapped from the one before #194)
  const { G } = H;
  keepPictures(G);
  G._checkMeter = () => {}; G.wishes.off = true; G.together.off = true;
  for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  if (G.learning) G.learning.nextAt = 1e9;
  H.settle();
  if (!G.calm?.weather || !G.calm?.games) { console.log(`FAIL  the lab's park is calm (seed ${seed}: ${JSON.stringify(G.calm)})`); process.exitCode = 1; }
  if (!G.openTable(G.actors.find((a) => a.data.id === 1), 'park')) { console.log(`WAIT-TIMEOUT the games table opens (seed ${seed}, mode ${G.mode})`); return null; }
  const T = G.table;
  if (!(await H.untilAsync(() => T.root?.dataset.phase === 'menu' && T.actor?.data.id === 1 && T.state.all.includes('spotdiff'), 20))) return null;
  T.palmUntil = 0;
  return { ...H, T };
}

/** A finger on picture p at (x, y) in the picture's own px (node has no rectangles: the picture's left and top are 0). */
function at(H, p, x, y, { up = true, id = 7 } = {}) {
  const e = H.T.root.querySelector(`.sdpic[data-p="${p}"]`);
  if (!e) return false;
  const o = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: id, isPrimary: true, pointerType: 'touch', button: 0 };
  e.dispatchEvent(new H.win.PointerEvent('pointerdown', { ...o, buttons: 1 }));
  if (up) { H.clock.t += 80; e.dispatchEvent(new H.win.PointerEvent('pointerup', { ...o, buttons: 0 })); }
  return true;
}
/** A button of the page (a picture in the table's menu): pressed and lifted. */
function press(H, e, id = 7) {
  const o = { bubbles: true, cancelable: true, clientX: 0, clientY: 0, pointerId: id, isPrimary: true, pointerType: 'touch', button: 0 };
  e.dispatchEvent(new H.win.PointerEvent('pointerdown', { ...o, buttons: 1 }));
  H.clock.t += 80;
  e.dispatchEvent(new H.win.PointerEvent('pointerup', { ...o, buttons: 0 }));
}
const lab = (T) => T.state.lab;
const phase = (T) => T.root?.dataset.phase;
const px = (v) => parseFloat(v) || 0;
/** A record sure of `rung` (of this ladder). */
const sure = (rung) => ({ lv: rung, sd: 0.5, last: rung, ys: [], n: 9 });
const TOP = M.RUNGS.length - 1;

// ------------------------------------------------------------------ the ladder (#194)
// (one knob a rung, never easier going up; rungs 1–7 are the ladder of before, knob for knob, so an old level keeps its
// difficulty (OLD_TO_NEW: old rung r → r + 1); rung 0 below it is at least as easy as the old floor on every knob; the
// hit circles smaller only above the old top; the level rule's numbers (T, E, chance, pause) cover every rung)
{
  const OLD = [[3, 0, 0, 0, 3, 7, 2], [3, 1, 0, 0, 3, 8, 2], [4, 2, 1, 0, 3, 8, 3], [4, 2, 1, 1, 2, 9, 3], [5, 3, 2, 1, 2, 9, 3], [5, 4, 2, 1, 2, 10, 3], [6, 4, 3, 2, 2, 10, 3]]; // (n, maxD, small, minSmall, easy, fill, dinos of the old rungs 0–6)
  const knobs = (R) => [R.n, R.maxD, R.small, R.minSmall, R.easy, R.fill, R.dinos];
  const R = M.RUNGS, sk = SD.skill, bad = [];
  OLD.forEach((o, r) => { const q = R[M.OLD_TO_NEW[r]]; if (knobs(q).join() !== o.join() || q.hit !== 1 || q.kinds.some((k) => ['shade', 'detail'].includes(k)) || sk.T(r + 1) <= 0) bad.push({ old: r, now: M.OLD_TO_NEW[r], knobs: knobs(q), hit: q.hit }); });
  const floor = knobs(R[0]), old0 = OLD[0];
  if (!(R[0].n < old0[0] && floor[1] <= old0[1] && floor[2] === 0 && floor[3] === 0 && R[0].easy >= R[0].n && floor[5] <= old0[5] && floor[6] <= old0[6] && R[0].hit === 1 && sk.T(0) < sk.T(1) && sk.E(0) <= sk.E(1))) bad.push({ floor });
  for (let r = 1; r < R.length; r++) {
    const a = R[r - 1], b = R[r];
    const harder = b.n >= a.n && b.maxD >= a.maxD && b.small >= a.small && b.minSmall >= a.minSmall && b.fill >= a.fill && b.hit <= a.hit && a.kinds.every((k) => b.kinds.includes(k)) && sk.T(r) >= sk.T(r - 1) && sk.E(r) >= sk.E(r - 1);
    const moved = knobs(a).join() !== knobs(b).join() || a.kinds.length !== b.kinds.length || a.hit !== b.hit;
    if (!harder || !moved) bad.push({ rung: r, harder, moved });
  }
  const top = R.at(-1);
  check(`spot the difference: the ladder (#194, ${R.length} rungs): never easier going up, something harder on every rung; rungs 1–7 are the old 0–6 knob for knob (an old level keeps its difficulty); rung 0 below them, as easy as the old floor on every knob (${R[0].n} big ones); the new kinds (a shade, a detail) and smaller hit circles only above the old top, which has ${top.n} differences at ${top.hit} × the circle`,
    bad.length === 0 && M.OLD_TO_NEW.length === 7 && M.OLD_TO_NEW.every((x, i) => x === i + 1) && sk.top === TOP && sk.v === 2 && sk.OLD_TO_NEW?.[1] === M.OLD_TO_NEW
      && R.findIndex((q) => q.hit < 1) > 7 && R.findIndex((q) => q.kinds.includes('shade')) > 7 && top.n >= 10 && top.hit >= 0.75 && R.every((_, r) => sk.pause(r) >= 10 && sk.chance(r) > 0),
    bad);
}

// ------------------------------------------------------------------ the paintings (the module alone, no game)
// (the browser's PURE: the lab save's own dinosaurs first, then every other kind; 40 deals a rung a seed)
{
  const save = JSON.parse(readFileSync(new URL('../../dev/scenarios.json', import.meta.url), 'utf8')).find((x) => x.id === 'games').save;
  const own = save.dinos.map((d) => ({ sp: d.sp, seed: d.seed, stage: 2, outfit: d.outfit ?? null, own: true }));
  const pool = [...own, ...SPECIES_IDS.filter((s) => !own.some((o) => o.sp === s)).map((sp) => ({ sp, seed: 1, stage: 2, outfit: null, own: false }))];
  const sizes = [[283, 335], [598, 352], [214, 278], [325, 423], [400, 400], [520, 351]];
  const bad = [], fallback = [], touch = [], sized = { all: 0, less: 0 }, cover = M.RUNGS.map(() => 0), kinds = new Set(), things = new Set();
  let deals = 0;
  const placesAt = M.RUNGS.map(() => ({})), tried = M.RUNGS.map(() => []);
  for (const seed of SEEDS) {
    let z = 12345 + seed * 7919; const rnd = () => ((z = (z * 16807) % 2147483647) / 2147483647);
    for (let rung = 0; rung < M.RUNGS.length; rung++) {
      const R = M.RUNGS[rung];
      for (let k = 0; k < 40; k++) {
        let calls = 0; const sc = M.deal(rung, pool, [], () => (calls++, rnd())); deals++;
        if (rung >= 9) tried[rung].push(sc.rung != null ? Infinity : calls - 6); // (room on the top rungs, below: 6 draws order the places, then one a painting tried)
        placesAt[rung][sc.place] = (placesAt[rung][sc.place] ?? 0) + 1;
        sc.diffs.forEach((d) => kinds.add(d.kind)); sc.things.forEach((t) => things.add(t));
        // the rung's rules (a rung below only if no place at all has a painting for it: never seen since #205; counted, and
        // then the painting says its rung)
        const holds = (Q) => sc.diffs.length === Q.n && !sc.diffs.some((d) => d.d > Q.maxD || !Q.kinds.includes(d.kind)) && sc.diffs.filter((d) => d.small).length <= Q.small && sc.diffs.filter((d) => d.small).length >= Q.minSmall;
        if (!holds(R)) {
          if (M.RUNGS.slice(0, rung).some(holds)) fallback.push({ seed, rung, n: sc.diffs.length });
          else bad.push({ seed, rung, rule: sc.diffs.map((d) => d.kind + d.d + (d.small ? 's' : '')) });
        }
        if (new Set(sc.diffs.map((d) => d.i)).size !== sc.diffs.length) bad.push({ seed, rung, twice: true });
        const nd = sc.items.filter((it) => it.k === 'dino').length; // (its dinosaurs: the rung's, or one more; two at least)
        if (nd < 2 || nd > R.dinos + 1) bad.push({ seed, rung, dinos: nd });
        // spread: the differences are not all in one part of the picture
        const xs = sc.diffs.map((d) => M.spot(d, sc, 400, 400).x);
        if (Math.max(...xs) - Math.min(...xs) < 120) bad.push({ seed, rung, spread: xs.map(Math.round) });
        for (const [W, H] of sizes) {
          const S = sc.diffs.map((d) => M.spot(d, sc, W, H));
          // (the 64 px floor makes a circle bigger than its rung's size on a picture whose short side is under
          // MIN_PX ÷ (hit × MIN_R + GAP / 2): 213 px below the old top, 272 px at the top's 0.75 ×; there two may touch, and a
          // tap goes to the nearer one still to find. Above it, never)
          const k = R.hit ?? 1, roomy = Math.min(W, H) >= M.MIN_PX / (k * M.MIN_R + M.GAP / 2);
          if (W === 400) for (const [i, d] of sc.diffs.entries()) { // (the rung's circle against the bottom rungs' one for the same difference)
            const one = M.spot(d, { ...sc, hit: 1 }, W, H);
            if (S[i].r > one.r + 0.01) bad.push({ seed, rung, bigger: [S[i].r, one.r] });
            if (k < 1) { sized.all++; if (S[i].r < one.r - 0.5) sized.less++; }
          }
          for (let i = 0; i < S.length; i++) {
            if (S[i].r < 32) bad.push({ seed, rung, W, H, small: S[i].r });
            for (let j = 0; j < i; j++) {
              const dd = Math.hypot(S[i].x - S[j].x, S[i].y - S[j].y);
              if (dd < S[i].r + S[j].r || dd < S[j].ring + S[i].r) (roomy ? bad : touch).push({ seed, rung, W, H, overlap: [sc.diffs[i].kind, sc.diffs[j].kind, Math.round(dd), Math.round(S[i].r + S[j].r)] });
            }
          }
          if (W === 400) cover[rung] += covered(S, W, H); // (the share of a square picture the circles cover, on a 4 px grid)
        }
      }
    }
  }
  const per = deals / M.RUNGS.length, cv = cover.map((c) => +(c / per).toFixed(3)), chance = M.RUNGS.map((_, r) => SD.skill.chance(r));
  check(`spot the difference: dealt on every rung at six picture sizes, no two hit circles overlap (nor a found ring another's circle) where the picture is big enough for the rung's circles (on the smallest, 214 px, two of the top rungs' may touch through the 64 px floor: ${touch.length} pairs), each is at least 64 px across and smaller above the old top, the rung's rules hold (how many, how hard, which kinds, how many small, how many dinosaurs; a rung lower only if no place had a painting for it in 60 tries each: ${fallback.length} of ${deals}), and the differences are spread out`,
    deals === SEEDS.length * 40 * M.RUNGS.length && bad.length === 0 && fallback.length === 0 && touch.every((t) => M.RUNGS[t.rung].hit < 1) && sized.less >= sized.all * 0.6, { n: bad.length, bad: bad.slice(0, 6), fallback, sized, touch: touch.slice(0, 3) });
  // every place about a sixth of the paintings (#205: the snow was 27–30 % on the upper rungs). Pooled over rungs 2–6, where
  // the bias was (200 deals a seed), each place within 0.11–0.23: a perfectly even dealer fails that 0.03 % of the time at
  // 3 seeds, the old dealer every time. Per rung at 40 deals it was chance: an even dealer failed 1 run in 2 (review of #205).
  const up = {}; for (const m of placesAt.slice(2)) for (const [k, v] of Object.entries(m)) up[k] = (up[k] ?? 0) + v;
  const nUp = Object.values(up).reduce((a, b) => a + b, 0), share = Object.fromEntries(Object.entries(up).map(([k, v]) => [k, +(v / nUp).toFixed(3)]));
  check('spot the difference: the six places come about evenly on the upper rungs (each 11–23 % of the paintings, a sixth is 17 %)',
    Object.keys(share).length === 6 && Object.values(share).every((v) => v >= 0.11 && v <= 0.23), { share, deals: nUp });
  check('spot the difference: the paintings use many kinds of thing and of difference (missing, colour, another thing, a hat, facing the other way, big and small, a number, moved; on the top rungs a shade and a detail, #194)',
    things.size >= 25 && ['gone', 'colour', 'swap', 'hat', 'flip', 'size', 'count', 'moved', 'shade', 'detail'].every((k) => kinds.has(k)), { things: things.size, kinds: [...kinds].sort() });
  check('spot the difference: what a blind tap would hit (the share of a square picture the hit circles cover) is never more than the chance the level rule is told, on every rung',
    cv.every((c, r) => c > 0.05 && c <= chance[r]), { cover: cv, chance });

  // room on the top rungs (#194): ten differences with their gaps, checked over every picture shape, fill about half a
  // picture: near what random places allow. A painting gets 60 tries at a place before the next place, and a lower rung's
  // painting only after all six; the margin is how many tries a painting needs (counted on the deals above: rungs 9 to the
  // top, 40 a seed; until #226 40 deals of their own a rung, the same measure). Measured at 120 deals a rung: a median of
  // 4–7 on rungs 9–12, never over 47. Spaced by the bottom rungs' circles, or with 80 tries a place, the top's median was
  // 12–18 and 5–11 deals in 120 needed a second place: the fallback was 1 deal in 1 560 then
  const rows = tried.flatMap((t, rung) => {
    if (!t.length) return [];
    const q = [...t].sort((a, b) => a - b);
    return [{ rung, deals: q.length, median: q[q.length >> 1], over: q.filter((x) => x > 60).length, max: q.at(-1) }];
  });
  check(`spot the difference: the top rungs have room: a painting comes within a few tries at a place (median at most 10 of its 60: ${rows.map((r) => r.median).join(', ')} on rungs 9–${TOP}), so a painting of a lower rung is never needed`,
    rows.length === TOP - 8 && rows.every((r) => r.median <= 10 && r.over <= r.deals / 40), rows);
}

/** The share of a W × H picture's points on a 4 px grid (2, 6, 10, … px) inside any of the circles S: row by row, each
 * circle's span of the row merged with the others' (the same count as testing every point against every circle, a hundred
 * times quicker). */
function covered(S, W, H) {
  const nx = Math.ceil((W - 2) / 4);
  let hit = 0, all = 0;
  for (let y = 2; y < H; y += 4) {
    all += nx;
    const spans = [];
    for (const s of S) { const dy = s.y - y; if (Math.abs(dy) <= s.r) { const h = Math.sqrt(s.r * s.r - dy * dy); spans.push([s.x - h, s.x + h]); } }
    spans.sort((a, b) => a[0] - b[0]);
    let last = -1; // (the last point of the row counted: the spans come by their start, so a later one only adds what lies past it)
    for (const [a, b] of spans) {
      const i0 = Math.max(last + 1, Math.ceil((a - 2) / 4)), i1 = Math.min(nx - 1, Math.floor((b - 2) / 4));
      if (i1 >= i0) { hit += i1 - i0 + 1; last = i1; }
    }
  }
  return hit / all;
}

// ------------------------------------------------------------------ a try, and the calm-down's edges (#194)
// (the rules exactly. A try is a tap at a new spot: a bump on one found is none, nor a tap the rest refused; a run of
// pats within 48 px of the run's middle is one; a smear 25 px a step leaves the run's middle behind every third tap; taps
// 60 px apart are each a try; a find ends a run. The calm-down comes on the third puff at a new spot within 2 s (not on
// the second), not for three that take longer than 2 s, not for pats on one spot, not when he found one among them; a
// tap while the pictures rest finds nothing and is no try)
{
  const q = (o, x) => ({ t: 0, x, y: 100, o });
  const cases = {
    bump: [[q('find', 100), q('bump', 100), q('bump', 300), q('puff', 500)], 2],
    pats: [[100, 110, 95, 118, 104].map((x) => q('puff', x)), 1],
    smear: [[100, 125, 150, 175, 200, 225, 250].map((x) => q('puff', x)), 3],
    sweep: [[100, 160, 220, 280, 340].map((x) => q('puff', x)), 5],
    find: [[q('puff', 100), q('find', 105), q('puff', 100)], 3],
    rest: [[q('puff', 100), q('rest', 300), q('rest', 500), q('puff', 700)], 2],
  };
  const got = Object.fromEntries(Object.entries(cases).map(([k, [taps]]) => [k, tries(taps)]));
  check('spot the difference: a try is a tap at a new spot: a bump on one found is none, nor a tap the rest refused; patting one spot is one, a finger smeared over the picture or taps 60 px apart are many, a find ends a run (#194)',
    Object.entries(cases).every(([k, [, n]]) => got[k] === n), got);

  const H = await labTable(SEEDS[0], { lv: sure(2) });
  let row = { missing: 'table' };
  if (H) {
    const { G, T } = H;
    T.start('spotdiff');
    if (H.until(() => lab(T)?.W > 0 && !T.busy, 5)) {
      const s = lab(T), free = [];
      for (let y = 30; y < s.H - 20; y += 45) for (let x = 30; x < s.W - 20; x += 45) if (s.diffs.every((d) => Math.hypot(d.x - x, d.y - y) > d.r + 30) && free.every(([a, b]) => Math.hypot(a - x, b - y) > 100)) free.push([x, y]); // (each a new spot: far apart)
      const puff = (i) => { at(H, 0, ...free[i]); }, rest = () => !!lab(T).rest;
      row = { free: free.length };
      puff(0); H.step(0.4); puff(1); H.step(0.4); row.two = rest();
      puff(2); row.three = rest(); row.busy = T.busy;
      const d = s.diffs[0], n0 = T.g.taps.length, f0 = T.g.found;
      at(H, 0, d.x, d.y); row.restTap = T.g.taps.slice(n0).map((t) => t.o).join(); row.restFind = T.g.found !== f0; row.restTry = tries(T.g.taps) === tries(T.g.taps.slice(0, n0));
      row.lids = T.root.querySelector('.sdpic.rest') ? 'closed' : 'open';
      H.step(1.0); row.over = !rest() && !T.busy; row.wake = !!T.root.querySelector('.sdpic.wake') && !T.root.querySelector('.sdpic.rest');
      H.step(3.5); puff(3); H.step(1.1); puff(4); H.step(1.1); puff(5); row.slow = rest();
      H.step(3.5); for (let i = 0; i < 5; i++) { at(H, 0, free[6][0] + (i % 2) * 8, free[6][1]); H.step(0.15); } row.pats = rest();
      // (puff, puff, a find, puff, all within 1.5 s: the find ends the burst, so no rest straight after it)
      H.step(3.5); const e = s.diffs[0], f1 = T.g.found; puff(7); H.step(0.4); puff(1); H.step(0.3); at(H, 1, e.x, e.y); H.step(0.3); puff(2); row.afterFind = rest(); row.found2 = T.g.found === f1 + 1;
      // (the same with the friend's find, which he did not tap: puff, puff, the friend's step finds one, a puff at once)
      H.step(3.5); puff(3); H.step(0.4); puff(4); const f2 = T.g.found; row.helped = SD.help(T); H.until(() => T.g.found > f2 || T.g.over, 5); puff(5); row.afterFriend = rest(); row.friendFound = T.g.found === f2 + 1 && !T.g.over;
      row.rests = T.g.rests;
    } else row = { missing: 'game' };
    T.showMenu?.();
  }
  check('spot the difference: the calm-down comes on the third puff at a new spot within 2 s, not the second; a tap while the pictures rest finds nothing and is no try; then his turn again; no rest straight after his find or the friend\'s; three puffs over more than 2 s, or pats on one spot, never rest them (#194)',
    row.free >= 8 && row.two === false && row.three === true && row.busy === true && row.restTap === 'rest' && row.restFind === false && row.restTry === true && row.lids === 'closed' && row.over === true && row.wake === true && row.slow === false && row.pats === false && row.afterFind === false && row.found2 && row.helped === true && row.friendFound && row.afterFriend === false && row.rests === 1, row);
}

// ------------------------------------------------------------------ the lids hold while the pictures rest (#194, the review)
// (node draws no CSS: the classes are checked above, the rules here. The lids close and stay closed (forwards) for as long
// as the game says the pictures rest, and only the wake opens them, so on a slow tablet they never look open while a tap
// does nothing; the picture's breath is over within the rest, so a tap that counts never lands on a scaled picture)
{
  const css = SD.css.replace(/\s+/g, ' '), rule = (sel) => [...css.matchAll(new RegExp(`${sel.replace(/[.]/g, '\\.')}[^{]*\\{([^}]*)\\}`, 'g'))].at(-1)?.[1] ?? ''; // (the last rule of a selector: the one that wins)
  const lid = rule('.sdpic.rest::before, .gtable .g-spotdiff .sdpic.rest::after'), wake = rule('.sdpic.wake::before, .gtable .g-spotdiff .sdpic.wake::after'), breath = rule('.sdpic.rest ');
  const kf = (n) => css.match(new RegExp(`@keyframes ${n} \\{(.*?\\} )\\}`))?.[1] ?? '';
  check('spot the difference: the lids close and hold while the pictures rest (animation forwards), open only on the wake, and the picture\'s breath is back to its size within the rest (#194)',
    /sdlidin [^;]*forwards/.test(lid) && /sdlidout [^;]*forwards/.test(wake) && /100% \{ transform: scaleY\(\.9\)/.test(kf('sdlidin')) && /sdbreath \.9s/.test(breath) && /0%, 100% \{ transform: none/.test(kf('sdbreath')) && !/forwards/.test(breath),
    { lid, wake, breath, sdlidin: kf('sdlidin'), sdbreath: kf('sdbreath') });
}

// ------------------------------------------------------------------ an old level at the table (#189 step 6, the review)
// (the table hands the game's own ladder to skill.js clean: an old record, with no version, opens one rung up on the
// longer ladder, where the same paintings are, and says its version from then on; a new record says it at once. Every
// other record here carries the version, so without this a table that forgot the ladder would pass: old players would
// get the new floor of two big ones again)
{
  const rows = [];
  for (const old of [true, false]) {
    const H = await labTable(SEEDS[0], old ? { old: true, lv: { lv: 3, sd: 0.5, last: 3, ys: [], n: 9 } } : {});
    if (!H) { rows.push({ old, missing: 'table' }); continue; }
    const { G, T } = H;
    T.start('spotdiff');
    if (!H.until(() => lab(T)?.W > 0 && !T.busy, 5)) { rows.push({ old, missing: 'game' }); await H.close(); continue; }
    const r = G.save.games.lv.spotdiff;
    rows.push({ old, lv: r.lv, last: r.last, v: r.v, rung: T.rung, explore: T.explore, played: lab(T).rung });
    T.showMenu?.();
    await H.close();
  }
  const [o, n] = rows;
  check('spot the difference: an old level (no version) opens one rung up on the longer ladder at the table, with its paintings, and says its version from then on; a new one says it at once (#189, #194)',
    o?.lv === 4 && o.last === 4 && o.v === SD.skill.v && (o.explore || (o.rung === 4 && o.played === 4)) && n?.v === SD.skill.v && n.lv === 0, rows);
}

// ------------------------------------------------------------------ the first game, on a tablet (one game a seed)
// (the browser's story of one game: the first game on the bottom rung, a puff on nothing, a find and the same one again,
// the nudge, the rest found and the end; each later step reads what the earlier ones left, as a child's game does)
{
  const rows = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { G, T } = H, row = { seed };
    rows.push(row);
    // (a step that needs the game still going says so in its row when an earlier one ended it, instead of crashing)
    const on = () => (T.kind === 'spotdiff' && T.g && !T.g.over ? T.g : null);
    const menu = !!T.menu.querySelector('.ggame[data-game="spotdiff"]');
    T.start('spotdiff');
    if (!(await H.untilAsync(() => lab(T)?.W > 0, 5))) { row.missing = 'game'; continue; }
    const s0 = lab(T), L = T.g.lay;
    const pics = [...T.root.querySelectorAll('.sdpic')].map((e) => ({ x: px(e.style.left), y: px(e.style.top), w: px(e.style.width), h: px(e.style.height) }));
    row.first = { menu, rung: s0.rung, tRung: T.state.rung, n: s0.n, diffs: s0.diffs.map((d) => ({ small: d.small, d: d.d, r: Math.round(d.r) })),
      pics: pics.length, inside: pics.every((p) => p.x >= -0.5 && p.y >= -0.5 && p.x + p.w <= L.w + 0.5 && p.y + p.h <= L.h + 0.5), sized: pics.every((p) => p.w === s0.W && p.h === s0.H),
      rings: T.root.querySelectorAll('.gprog > i').length, on: T.root.querySelectorAll('.gprog > i.on').length, own: T.root.querySelectorAll('.sdstar').length };
    // a tap on nothing (at least 6 px outside every hit circle): a puff there, counted as a miss, nothing found
    const free = (() => { for (let y = 8; y < s0.H; y += 12) for (let x = 8; x < s0.W; x += 12) if (s0.diffs.every((d) => Math.hypot(d.x - x, d.y - y) > d.r + 6)) return [x, y]; return null; })();
    if (!free) { row.missing = 'a free spot'; continue; }
    const g = T.g;
    at(H, 0, free[0], free[1]);
    const puffs = [...T.root.querySelectorAll('.sdpuff')];
    row.miss = { puff: puffs.length, where: puffs.map((p) => [px(p.style.left), px(p.style.top)]), inPic0: puffs.every((p) => p.parentNode?.dataset.p === '0'), free, misses: g.misses, found: g.found };
    if (!on()) { row.missing = 'the game, after the tap on nothing'; continue; }
    // a difference tapped in the first picture, a little off its middle: rings in both, a ring of the row, a cheer
    const A = T.actor, played = [];
    const play0 = A.play.bind(A); A.play = (n, ...r) => { played.push(n); return play0(n, ...r); };
    const d0 = s0.diffs[0], dd0 = g.scene.diffs[0], tF = G.time;
    at(H, 0, d0.x + d0.r * 0.3, d0.y);
    H.until(() => played.includes('cheer'), 2);
    row.find = { found: g.found, rings: dd0.rings.filter((r) => r.isConnected && r.classList.contains('on')).length, row: T.root.querySelectorAll('.gprog > i.on').length, played: [...played], after: r1(G.time - tF),
      ringW: dd0.rings[0].classList.contains('on') ? px(dd0.rings[0].style.width) : null, r: d0.r };
    if (!on()) { row.missing = 'the game, after the first find'; continue; }
    // the same one again, in the other picture, right on its middle: its ring bumps, nothing counts twice
    at(H, 1, d0.x, d0.y);
    row.twice = { found: g.found, misses: g.misses, bumped: dd0.rings[1].classList.contains('again') };
    if (!on()) { row.missing = 'the game, after the same one again'; continue; }
    // stuck: 20 s untouched, the place of one still to find glows in both pictures
    const t1 = G.time;
    H.until(() => T._nudged === true || !on(), 40);
    row.nudge = { glow: [...T.root.querySelectorAll('.sdhint.wiggle')].map((e) => [+e.dataset.d, e.parentNode?.dataset.p]), nudges: g.nudges, after: r1(G.time - t1), found: g.scene.diffs.map((d) => d.found) };
    if (!on()) { row.missing = 'the game, after the nudge'; continue; }
    // the rest, in the second picture: the end is a party for both
    const stars0 = G.save.stars;
    for (const [j, d] of s0.diffs.entries()) if (j > 0) at(H, 1, d.x, d.y);
    H.until(() => phase(T) === 'end', 15);
    const rec = G.save.games.spotdiff;
    row.end = { last: T.state.last, result: T.root.dataset.result, played: rec?.played, pics: rec?.pics, sig0: s0.sig, sig: T.state.lastSig, lv: G.save.games.lv?.spotdiff?.lv, stars: G.save.stars - stars0 };
  }
  check('spot the difference: in the menu; two paintings on the board, each the size the game gives and inside it; a first game is on the bottom rung: 2 big, easy differences (#194), each with a hit circle at least 64 px across; the table\'s one row of rings shows how many (no row of its own)',
    rows.every(({ first: f }) => f && f.menu && f.rung === 0 && f.tRung === 0 && f.n === 2 && f.diffs.every((d) => !d.small && d.d === 0 && d.r >= 32) && f.pics === 2 && f.inside && f.sized && f.rings === 2 && f.on === 0 && f.own === 0),
    rows.map((r) => ({ seed: r.seed, missing: r.missing, first: r.first })));
  check('spot the difference: a tap on no difference makes a little puff there and nothing else (counted as a miss, nothing found)',
    rows.every(({ miss: m }) => m && m.puff === 1 && m.inPic0 && m.where[0][0] === m.free[0] && m.where[0][1] === m.free[1] && m.misses === 1 && m.found === 0), rows.map((r) => ({ seed: r.seed, missing: r.missing, miss: r.miss })));
  check('spot the difference: the ring round a found one is tight round the thing (smaller than where a finger counts), so it hides no neighbour still to be found',
    rows.every(({ find: f }) => f && f.ringW > 20 && f.ringW < f.r * 2 - 4), rows.map((r) => ({ seed: r.seed, missing: r.missing, ringW: r.find?.ringW, r: r.find?.r })));
  check('spot the difference: a difference tapped (near its middle) sparkles in both pictures, a ring of the row fills, the dinosaur cheers; tapped again (in the other picture) it does not count twice',
    rows.every(({ find: f, twice: t }) => f && t && f.found === 1 && f.rings === 2 && f.row === 1 && f.played.includes('cheer') && t.found === 1 && t.misses === 1 && t.bumped),
    rows.map((r) => ({ seed: r.seed, missing: r.missing, find: r.find, twice: r.twice })));
  check('spot the difference: stuck for 20 s, the place of a difference not found yet glows in both pictures (the dinosaur helps)',
    rows.every(({ nudge: n }) => n && n.glow.length === 2 && n.glow.every(([d]) => d === 1 && !n.found[d]) && new Set(n.glow.map((g) => g[1])).size === 2 && n.nudges === 1 && n.after >= 19.5 && n.after <= 21),
    rows.map((r) => ({ seed: r.seed, missing: r.missing, nudge: r.nudge })));
  check('spot the difference: all found (in either picture): a party for both; his signals counted (2 right, 1 puff, 1 hint) and, helped once, his level does not go up; the painting is remembered',
    rows.every(({ end: e }) => e && e.last?.game === 'spotdiff' && e.last.r === 1 && e.result === 'together' && e.played === 1 && e.pics?.length === 1 && e.pics[0] === e.sig0
      && e.sig?.right === 2 && e.sig.err === 1 && e.sig.hints >= 1 && e.sig.done && e.lv <= 0.01),
    rows.map((r) => ({ seed: r.seed, missing: r.missing, end: r.end && { ...r.end, sig: r.end.sig && { right: r.end.sig.right, err: r.end.sig.err, hints: r.end.sig.hints, y: r.end.sig.y, t: r.end.sig.t } } })));
}

// ------------------------------------------------------------------ ten games in a row, each found cleanly and quickly
{
  const runs = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { runs.push({ seed, missing: 'table' }); continue; }
    const { G, T } = H, games = [], run = { seed, games };
    runs.push(run);
    for (let k = 0; k < 10; k++) {
      if (!H.until(() => phase(T) === 'menu', 30)) { run.missing = `the menu before game ${k}`; break; }
      const b = T.menu.querySelector('.ggame[data-game="spotdiff"]');
      if (!b) { run.missing = `the picture in the menu before game ${k}`; break; }
      T.palmUntil = 0; press(H, b);
      if (!H.until(() => lab(T)?.W > 0 && !T.busy && phase(T) === 'spotdiff', 5)) { run.missing = `game ${k}`; break; }
      const s = lab(T);
      games.push({ sig: s.sig, place: s.place, time: s.time, things: s.things, rung: s.rung, kinds: s.diffs.map((d) => d.kind) });
      for (const d of s.diffs) { at(H, 0, d.x, d.y); H.step(0.6); }
      if (!H.until(() => phase(T) === 'end', 15)) { run.missing = `the end of game ${k}`; break; }
    }
    run.rec = G.save.games.spotdiff;
  }
  const R = runs.filter((r) => !r.missing);
  // (the same place twice running: never since #205, which picks the place first; a deal without the place rule repeats
  // about one game in six)
  const repeats = R.flatMap(({ seed, games: g }) => g.slice(1).map((x, i) => ({ seed, k: i + 1, rung: x.rung, place: x.place, same: x.place === g[i].place })).filter((x) => x.same));
  const pairs = R.reduce((n, r) => n + r.games.length - 1, 0);
  check('spot the difference: ten games in a row give ten different paintings (the record remembers the last ten), never the same place twice running, other things each time',
    R.length === runs.length && R.every(({ games: g, rec }) => g.length === 10 && new Set(g.map((x) => x.sig)).size === 10
      && g.slice(1).every((x, i) => x.things.join() !== g[i].things.join()) && rec.pics.length === 10 && g.every((x) => rec.pics.includes(x.sig)) && rec.played === 10)
      && repeats.length === 0 && pairs > 0,
    { repeats, pairs, runs: runs.map((r) => ({ seed: r.seed, missing: r.missing, games: r.games.map((g) => `${g.place}/${g.time}/${g.things.length}/r${g.rung}`), pics: r.rec?.pics?.length })) });
  check('spot the difference: clean games move his level up (2 big ones on the bottom rung, more and harder ones later), and over ten games at least five kinds of difference come up',
    R.length === runs.length && R.every(({ games: g }) => g[0].rung === 0 && g[9].rung > g[0].rung && g.every((x, i) => !i || x.rung >= g[i - 1].rung) && new Set(g.flatMap((x) => x.kinds)).size >= 5),
    runs.map((r) => ({ seed: r.seed, missing: r.missing, rungs: r.games.map((g) => g.rung), kinds: [...new Set(r.games.flatMap((g) => g.kinds))] })));
}

// ------------------------------------------------------------------ random taps all over a picture, and the calm-down (#194)
// (fast, as the browser's: a finger dragged over the picture, ten taps a second, row by row and again, as long as the game
// lasts. A burst of puffs (3 in 2 s at other places) and the pictures rest for a breath (0.9 s, then they open; meanwhile a tap does
// nothing but a soft boop); the next rest 3 s after one ended at the earliest, so they never stack and a game goes on. It
// ends (the circles are generous), but it was not played: no star, no level up. The stars games may pay are reset first,
// so an honest game here would pay one. One table a seed, both games at it: his record set at the menu, as a new park's
// would be)
{
  const rows = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { G, T } = H;
    for (const rung of [2, TOP]) {
      if (!H.until(() => phase(T) === 'menu', 30)) { rows.push({ seed, rung, missing: 'menu' }); continue; }
      (G.save.games.lv ??= {}).spotdiff = { v: SD.skill.v, lv: rung, sd: 0.6, last: rung, ys: [], n: 3 };
      G.save.games.stars = null; T.palmUntil = 0;
      T.start('spotdiff');
      if (!H.until(() => lab(T)?.W > 0 && !T.busy, 5)) { rows.push({ seed, missing: 'game' }); continue; }
      const s = lab(T), stars0 = G.save.stars, t0 = G.time, rests = [];
      let taps = 0, was = false, restFinds = 0;
      const grid = []; for (let y = 6; y < s.H; y += 22) for (let x = 6; x < s.W; x += 22) grid.push([x, y]);
      while (phase(T) === 'spotdiff' && T.g && !T.g.over && G.time - t0 < 200) {
        const [x, y] = grid[taps++ % grid.length], resting = !!T.g.rest, f0 = T.g.found;
        at(H, 0, x, y);
        if (resting && T.g.found !== f0) restFinds++; // (a tap while they rest never finds)
        H.step(0.1);
        const L = lab(T);
        if (L.rest && !was) rests.push({ t: +(G.time - t0).toFixed(2), busy: T.busy });
        if (!L.rest && was) rests.at(-1).end = +(G.time - t0).toFixed(2);
        was = L.rest;
      }
      const found = lab(T)?.found, n = s.n;
      const ended = H.until(() => phase(T) === 'menu', 30);
      const sig = T.state.lastSig, lv = G.save.games.lv.spotdiff;
      T.palmUntil = 0; T.start('spotdiff'); H.step(0.1);
      const gaps = rests.slice(1).map((r, i) => +(r.t - (rests[i].end ?? Infinity)).toFixed(2)), lens = rests.filter((r) => r.end != null).map((r) => +(r.end - r.t).toFixed(2));
      rows.push({ seed, rung: s.rung, n, taps, found, ended, secs: +(G.time - t0).toFixed(0), rests: rests.length, busy: rests.every((r) => r.busy), lens: [Math.min(...lens), Math.max(...lens)], gap: Math.min(...gaps), restFinds,
        random: sig?.random, why: sig?.why, done: sig?.done, lv: lv?.lv, stars: G.save.stars - stars0, left: G.save.games.stars, next: lab(T)?.rung });
      T.showMenu(); // (the next game, seen at its start only, put away unscored: the record is set anew for the next rung)
    }
    await H.close();
  }
  check('spot the difference: random taps all over a picture, ten a second, on rung 2 and the top: the pictures rest for a breath after each burst of puffs (0.9 s, no find meanwhile), never two without 3 s between them, and the game still ends (the circles are generous): seen as random, no star, and his level does not go up (#194)',
    rows.every((r) => !r.missing && r.found === r.n && r.ended && r.rests >= 2 && r.busy && r.lens[0] >= 0.75 && r.lens[1] <= 1.1 && r.gap >= 2.95 && r.restFinds === 0
      && r.random === true && r.done && r.stars === 0 && r.left === null && r.lv <= r.rung + 1e-4 && r.next <= r.rung), rows);
}

// ------------------------------------------------------------------ random tapping at a toddler's pace, and a calm aimed game (#194)
// (the play-test-3 review's spot-rand: 1–2 taps a second at random points of either picture, rung 0 and the top rung. The
// circles are generous, so it is won; until #194 the table's signs saw only the hit rate at chance, and a star was paid
// every time. Now the game's own sign, its darts, makes two: the party, no star, never a level up. Children who look pay
// as before: a calm aimed game (a look of 2–5 s before each find, now and then a puff near one); one who first pats one
// wrong spot five times quickly (not darting: the same spot); one who guesses two wrong places before each find, a few
// seconds apart (not darting: he looked between them; his hit rate is at chance, which alone is one sign, not two). One
// table a seed for its eight games, his record set sure of the rung at the menu before each, as the every-rung check does)
{
  const rows = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { G, T } = H;
    for (const rung of [0, TOP]) for (const who of ['random', 'calm', 'patter', 'guesser']) {
      if (!H.until(() => phase(T) === 'menu', 30)) { rows.push({ seed, rung, who, missing: 'menu' }); continue; }
      (G.save.games.lv ??= {}).spotdiff = { ...sure(rung), v: SD.skill.v };
      G.save.games.stars = null; T.palmUntil = 0;
      T.start('spotdiff');
      if (!H.until(() => lab(T)?.W > 0 && !T.busy, 5)) { rows.push({ seed, rung, who, missing: 'game' }); continue; }
      const s = lab(T), stars0 = G.save.stars, lv0 = G.save.games.lv.spotdiff.lv, t0 = G.time;
      let z = 7 + seed * 977 + rung * 31; const rnd = () => ((z = (z * 16807) % 2147483647) / 2147483647);
      const live = () => phase(T) === 'spotdiff' && T.g && !T.g.over;
      let taps = 0;
      if (who === 'random') while (live() && G.time - t0 < 300) { at(H, rnd() < 0.5 ? 0 : 1, rnd() * s.W, rnd() * s.H); taps++; H.step(0.5 + rnd() * 0.5); }
      else while (live() && G.time - t0 < 300) {
        const L = lab(T), d = L.diffs.find((x) => !x.found); if (!d) break;
        const free = (m = 6) => { for (let k = 0; k < 200; k++) { const x = 8 + rnd() * (L.W - 16), y = 8 + rnd() * (L.H - 16); if (L.diffs.every((q) => Math.hypot(q.x - x, q.y - y) > q.r + m)) return [x, y]; } return [4, 4]; }; // (m: how far outside every circle)
        // (a toddler's pats scatter: sd 12 px around the spot, on either picture as he compares; the review of #194 measured
        // a rest in 10 of 18 such games when a pat had to land within 24 px of the run's first)
        const near = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2832 * rnd()) * 12;
        if (who === 'patter' && !taps) { const [x, y] = free(40); H.step(2); // (40 px clear of every circle: his pats scatter, and they are all wrong)
          for (let k = 0; k < 5; k++) { at(H, k % 2, Math.min(L.W - 2, Math.max(2, x + near())), Math.min(L.H - 2, Math.max(2, y + near()))); taps++; H.step(0.35); } }
        if (who === 'guesser') for (let k = 0; k < 2; k++) { H.step(2 + rnd()); const [x, y] = free(); at(H, rnd() < 0.5 ? 0 : 1, x, y); taps++; }
        H.step(2 + rnd() * 3);
        if (who === 'calm' && rnd() < 0.3) { const a = rnd() * 6.28, q = d.r * (1.3 + rnd() * 0.6); at(H, rnd() < 0.5 ? 0 : 1, Math.min(L.W - 2, Math.max(2, d.x + Math.cos(a) * q)), Math.min(L.H - 2, Math.max(2, d.y + Math.sin(a) * q))); taps++; H.step(0.5 + rnd()); }
        if (live()) { at(H, rnd() < 0.5 ? 0 : 1, d.x + (rnd() - 0.5) * d.r * 0.6, d.y + (rnd() - 0.5) * d.r * 0.6); taps++; }
      }
      const darts = T.g?.taps ? lab(T).darts : null, rests = T.g?.rests;
      const ended = H.until(() => phase(T) === 'menu', 30);
      const sig = T.state.lastSig;
      rows.push({ seed, rung, who, played: s.rung, n: s.n, taps, darts, rests, secs: +(G.time - t0).toFixed(1), ended, result: T.state.last?.game === 'spotdiff' ? T.state.last.r : null, random: sig?.random, why: sig?.why, done: sig?.done, well: sig?.well,
        lv0, lv: G.save.games.lv.spotdiff.lv, stars: G.save.stars - stars0, left: G.save.games.stars });
    }
    await H.close();
  }
  const R = rows.filter((r) => r.who === 'random'), C = rows.filter((r) => r.who !== 'random');
  // (a random game won by luck within its first few taps, under 3 darts and at most 3 tries a difference (#214's "played
  // well"), cannot be told from a child who looks: it pays and may move him up as a clean game does (on the bottom rung's
  // two big ones, #194: two found with the first two taps, seed 10 of the nightly's, 0 → 0.61), and is rare (about 1 in
  // 12 games of random taps at rung 0, under 1 in 50 at rung 1 and above; spotdiff.md "random"). What holds over many
  // games is below: ten in a row stay at the bottom)
  const flagged = (r) => r.random === true && r.why?.includes('dart') && r.why.includes('chance') && r.stars === 0 && r.left === null && r.lv <= r.lv0 + 1e-9;
  const lucky = (r) => r.random === false && r.darts < 3 && r.well <= 3 && r.stars === 1 && r.lv <= r.lv0 + 0.7, nLucky = R.filter(lucky).length;
  check(`spot the difference: random taps at 1–2 a second all over the pictures, on the bottom and the top rung, win the game (the party) but are seen as random (its darts and a hit rate at chance): no star, and his level does not go up (#194); except a game luck won in its first few taps (under 3 darts, at most 3 taps a difference: played well, #214), which cannot be told from a look: it pays and may move him up as a clean game would, in at most one game in ten (${nLucky} of ${R.length})`,
    R.length === SEEDS.length * 2 && R.every((r) => !r.missing && r.played === r.rung && r.ended && r.done && r.result === 1 && (flagged(r) || lucky(r))) && nLucky <= Math.ceil(R.length / 10), R.filter((r) => !(flagged(r) || lucky(r))).concat(R.filter(lucky)));
  check('spot the difference: children who look are not random, on the bottom and the top rung, and are paid a star: a calm aimed game (now and then a puff near one), one who first pats a wrong spot five times (one try: on the bottom rung\'s 2 differences five taps would be more than 3 a difference), one who guesses two wrong places a few seconds apart before each find (#194); none of them makes the pictures rest',
    C.length === SEEDS.length * 6 && C.every((r) => !r.missing && r.played === r.rung && r.ended && r.done && r.random === false && !r.why?.includes('dart') && r.stars === 1 && r.rests === 0), C);
}

// ------------------------------------------------------------------ every rung, played to its end by a child who looks (#194)
// (one table a seed, his record set sure of each rung in turn: a look of 2–4 s before each find, now and then a guess
// beside it first. Every rung's painting can be played to its end, with nothing in the way (no rest, never random), it is
// played well (the star), his level never goes down, and up when he made no guess (a guess is a puff: two on the bottom
// rung's two differences are its E, so that game stays); the bottom rung is the quickest. A game without a guess comes
// 0.75^n of the time (a quarter of them over the 13 rungs): the check asks for one in ten, so the rule is seen at work)
{
  const rows = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { G, T } = H;
    let z = 53 + seed * 977; const rnd = () => ((z = (z * 16807) % 2147483647) / 2147483647);
    for (let rung = 0; rung <= TOP; rung++) {
      if (!H.until(() => phase(T) === 'menu', 30)) { rows.push({ seed, rung, missing: 'menu' }); break; }
      (G.save.games.lv ??= {}).spotdiff = { ...sure(rung), v: SD.skill.v }; G.save.games.stars = null; T.palmUntil = 0;
      T.start('spotdiff');
      if (!H.until(() => lab(T)?.W > 0 && !T.busy, 5)) { rows.push({ seed, rung, missing: 'game' }); continue; }
      const s = lab(T), t0 = G.time, stars0 = G.save.stars;
      let taps = 0;
      while (phase(T) === 'spotdiff' && T.g && !T.g.over && G.time - t0 < 200) {
        const L = lab(T), d = L.diffs.find((x) => !x.found); if (!d) break;
        H.step(2 + rnd() * 2);
        if (rnd() < 0.25) { const a = rnd() * 6.28, q = d.r * 1.5; at(H, 0, Math.min(L.W - 2, Math.max(2, d.x + Math.cos(a) * q)), Math.min(L.H - 2, Math.max(2, d.y + Math.sin(a) * q))); taps++; H.step(1 + rnd()); }
        at(H, rnd() < 0.5 ? 0 : 1, d.x + (rnd() - 0.5) * d.r * 0.5, d.y + (rnd() - 0.5) * d.r * 0.5); taps++;
      }
      const secs = +(G.time - t0).toFixed(1), rests = T.g?.rests ?? 0;
      H.until(() => phase(T) === 'menu', 30);
      const sig = T.state.lastSig;
      rows.push({ seed, rung, played: s.rung, n: s.n, taps, secs, rests, done: sig?.done, random: sig?.random, good: sig?.good, how: sig?.how, stars: G.save.stars - stars0, lv: +G.save.games.lv.spotdiff.lv.toFixed(2), T: SD.skill.T(rung) });
    }
  }
  const bySecs = (r) => rows.filter((x) => x.rung === r).reduce((a, x) => a + (x.secs ?? 0), 0);
  const fine = (r) => !r.missing && r.played === r.rung && r.n === M.RUNGS[r.rung].n && r.done && r.how === 'finished' && r.good && !r.random && r.rests === 0 && r.stars === 1 && r.lv >= r.rung - 1e-9 && (r.taps > r.n || r.lv > r.rung) && r.secs < r.T;
  check(`spot the difference: every rung (0–${TOP}) is played to its end by a child who looks (a look of 2–4 s each, a guess beside one now and then): the party, played well, the star; his level never down, and up after a game without a guess (${rows.filter((r) => r.taps === r.n).length} of ${rows.length}); no rest, never random; the bottom rung the quickest (#194)`,
    rows.length === SEEDS.length * (TOP + 1) && rows.every(fine) && rows.filter((r) => r.taps === r.n).length >= rows.length / 10 && M.RUNGS.every((_, r) => !r || bySecs(0) < bySecs(r)),
    rows.filter((r) => !fine(r)).concat(rows.filter((r) => r.seed === SEEDS[0]).map((r) => ({ rung: r.rung, n: r.n, secs: r.secs, taps: r.taps, lv: r.lv }))));
}

// ------------------------------------------------------------------ luck over many games (#194, #214)
// A random tapper (1–2 taps a second, anywhere) plays ten games in a row from a new record: his level stays at the bottom
// (under rung 1 after every game) and most games pay nothing (at most 3 of 10), whatever luck a single game had
{
  const rows = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { G, T } = H;
    let z = 101 + seed * 977; const rnd = () => ((z = (z * 16807) % 2147483647) / 2147483647);
    const lvs = [], paid = [];
    for (let k = 0; k < 10; k++) {
      H.until(() => phase(T) === 'menu', 30);
      G.save.games.stars = null; T.palmUntil = 0;
      T.start('spotdiff');
      if (!H.until(() => lab(T)?.W > 0 && !T.busy, 5)) break;
      const s = lab(T), t0 = G.time;
      while (phase(T) === 'spotdiff' && T.g && !T.g.over && G.time - t0 < 150) { at(H, rnd() < 0.5 ? 0 : 1, rnd() * s.W, rnd() * s.H); H.step(0.5 + rnd() * 0.5); }
      H.until(() => phase(T) === 'end' || phase(T) === 'menu', 30);
      lvs.push(+G.save.games.lv.spotdiff.lv.toFixed(2)); paid.push(G.save.games.stars === 2 ? 1 : 0);
    }
    const n = paid.reduce((a, b) => a + b, 0);
    rows.push({ seed, ok: lvs.length === 10 && lvs.every((v) => v < 1) && n <= 3, lvs, paid: n });
  }
  check(`spot the difference: a random tapper's ten games in a row from a new record: his level stays under rung 1 after every one, and at most 3 of 10 pay a star (${rows.reduce((a, r) => a + (r.paid ?? 0), 0)} of ${rows.length * 10} paid; max level ${Math.max(...rows.flatMap((r) => r.lvs ?? [0]))})`,
    rows.length === SEEDS.length && rows.every((r) => r.ok), rows.filter((r) => !r.ok));
}

// ------------------------------------------------------------------ the first time shows how (#196)
// (until he has found two, the coach's 'spot': after 5 s of looking without a find the pointing hand taps on a difference;
// it goes when he taps; it teaches the game, never a hint (owner, #211 2b). The pictures' boxes as a page lays them out: node has no rectangles; the
// hand drawn there is the browser's)
{
  /** The pictures' boxes from the game's own layout (what the coach's hand aims at). */
  const boxes = (T) => { for (const e of T.root.querySelectorAll('.sdpic')) { const st = e.style, x = px(st.left), y = px(st.top), w = px(st.width), h = px(st.height); e.getBoundingClientRect = () => ({ left: x, top: y, width: w, height: h, right: x + w, bottom: y + h, x, y }); } };
  /** The hand's shows of 'spot' after log entry c0, and whether each tapped the middle of a difference still to find then. */
  const shows = (G, c0) => G.coach.log.slice(c0).filter((e) => e.skill === 'spot');
  /** A tap at (x, y) of picture p's own px, through its box (the game subtracts the box's corner). */
  const atBox = (H, p, x, y) => { const b = H.T.root.querySelector(`.sdpic[data-p="${p}"]`).getBoundingClientRect(); return at(H, p, b.left + x, b.top + y); };
  const onDiff = (T, e) => { const L = lab(T); return L.diffs.some((d) => [0, 1].some((k) => { const b = T.root.querySelector(`.sdpic[data-p="${k}"]`).getBoundingClientRect(); return Math.hypot(b.left + d.x - e.x, b.top + d.y - e.y) <= 1.5; })); };
  const rows = [], quick = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed, { lv: sure(1) }); // (three differences: the hand twice, then a third find without it; the bottom rung has two)
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { G, T } = H, row = { seed, steps: [] };
    rows.push(row);
    if (G.save.learn) delete G.save.learn.spot;
    G.coach.ready();
    T.start('spotdiff');
    if (!H.until(() => lab(T)?.W > 0 && !T.busy, 5)) { row.missing = 'game'; continue; }
    boxes(T);
    // three times: he looks (does nothing) for 12 s (the hand at 5 s, 2.6 s long; the next 8 s after it), then taps the one
    // the hand showed (else the first still to find). The first time he also taps beside it while the hand shows
    for (let k = 0; k < 3 && phase(T) === 'spotdiff'; k++) {
      const c0 = G.coach.log.length, t0 = G.time, learn = G.save.learn?.spot ?? 0, hints0 = T._sig?.hints ?? 0;
      let first = null, during = null;
      H.until(() => shows(G, c0).length, 12);
      if (shows(G, c0).length) first = +(G.time - t0).toFixed(2);
      const pend = T._sig?.pend?.length ?? 0; // (not even a hint waiting for a long pause: #211 2b)
      if (k === 0 && G.coach.cur?.skill === 'spot') { // (the first time he taps beside it while it shows: a puff, and the hand goes)
        const L = lab(T); let p = null;
        for (let i = 0; i < 400 && !p; i++) { const x = 8 + ((i * 37) % 97) / 97 * (L.W - 16), y = 8 + ((i * 61) % 89) / 89 * (L.H - 16); if (L.diffs.every((q) => Math.hypot(q.x - x, q.y - y) > q.r + 6)) p = [x, y]; }
        atBox(H, 1, ...p);
        during = { gone: G.coach.cur?.skill !== 'spot', misses: lab(T).misses };
      }
      H.until(() => G.time - t0 >= 12, 13);
      const S = shows(G, c0), L = lab(T), d = L.diffs.find((q) => !q.found && S.length && [0, 1].some((p) => { const b = T.root.querySelector(`.sdpic[data-p="${p}"]`).getBoundingClientRect(); return Math.hypot(b.left + q.x - S[0].x, b.top + q.y - S[0].y) <= 1.5; })) ?? L.diffs.find((q) => !q.found);
      row.steps.push({ learn, first, during, pend, n: S.length, on: S.every((e) => onDiff(T, e)), hints: (T._sig?.hints ?? 0) - hints0 });
      atBox(H, 0, d.x, d.y);
      row.steps.at(-1).gone = G.coach.cur?.skill !== 'spot' && !G.coach.offers.size; // (the next look starts at this find)
    }
    row.learn = G.save.learn?.spot ?? 0;
    H.until(() => phase(T) === 'menu', 20);
    row.sig = T.state.lastSig && { hints: T.state.lastSig.hints, y: T.state.lastSig.y };
    // the next game: no hand, however long he looks
    T.palmUntil = 0; T.start('spotdiff');
    if (!H.until(() => lab(T)?.W > 0 && !T.busy, 5)) { row.missing = 'the next game'; continue; }
    boxes(T);
    const c1 = G.coach.log.length;
    H.step(20);
    row.next = shows(G, c1).length;
  }
  // a fresh child who finds one every 3 s never needs it: no hand (gently), and he learns it all the same
  for (const seed of SEEDS) {
    const H = await labTable(seed);
    if (!H) { quick.push({ seed, missing: 'table' }); continue; }
    const { G, T } = H;
    if (G.save.learn) delete G.save.learn.spot;
    G.coach.ready();
    T.start('spotdiff');
    if (!H.until(() => lab(T)?.W > 0 && !T.busy, 5)) { quick.push({ seed, missing: 'game' }); continue; }
    boxes(T);
    const c0 = G.coach.log.length;
    for (const d of lab(T).diffs) { H.step(3); atBox(H, 1, d.x, d.y); }
    H.until(() => phase(T) === 'menu', 20);
    quick.push({ seed, shows: shows(G, c0).length, learn: G.save.learn?.spot ?? 0, hints: T.state.lastSig?.hints });
  }
  check('spot the difference: the first time, after 5 s of looking without a find the hand taps on a difference still to find, goes when he taps, and is never a hint (#211 2b); after two found (the coach\'s skill learned) it never comes again, in that game nor the next (#196)',
    rows.every((r) => !r.missing && r.steps.length === 3 && r.steps[0].learn === 0 && r.steps[1].learn === 1 && r.steps[2].learn === 2 && r.learn >= 3
      && r.steps.slice(0, 2).every((u) => u.first >= 4.9 && u.first <= 5.6 && u.n >= 1 && u.on && u.gone && u.hints === 0 && u.pend === 0) && r.steps[0].during?.gone === true && r.steps[0].during.misses === 1 && r.steps[2].n === 0 && r.next === 0 && r.sig?.hints === 0), rows);
  check('spot the difference: a child who finds one every 3 s never sees the first-time hand (it waits for 5 s of looking), and has learned it after his first game (#196)',
    quick.every((r) => !r.missing && r.shows === 0 && r.learn >= 2 && r.hints === 0), quick);
}

// ------------------------------------------------------------------ a phone (landscape) at the top rung
{
  const rows = [];
  for (const seed of SEEDS) {
    const H = await labTable(seed, { w: 844, h: 390, lv: { lv: TOP, sd: 0.6, last: TOP, ys: [], n: 9 } });
    if (!H) { rows.push({ seed, missing: 'table' }); continue; }
    const { T } = H;
    T.start('spotdiff');
    if (!H.until(() => lab(T)?.W > 0, 5)) { rows.push({ seed, missing: 'game' }); continue; }
    const p = lab(T), ov = p.diffs.some((a, i) => p.diffs.some((b, j) => j < i && Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r));
    for (const [j, d] of p.diffs.entries()) { at(H, j % 2, d.x, d.y, { up: false }); H.step(0.4); } // (a finger down is enough: the pictures listen to pointerdown)
    const ended = H.until(() => phase(T) === 'end', 15);
    rows.push({ seed, side: p.side, W: p.W, H: p.H, rung: p.rung, n: p.n, diffs: p.diffs.map((d) => [d.kind, d.k, Math.round(d.r), d.small ? 's' : '']), ov, ended, last: T.state.last?.game });
  }
  check(`spot the difference: on a phone the pictures are side by side; the top rung has ${M.RUNGS[TOP].n} differences, most of them small, each still at least 64 px to hit, none overlapping; all found ends it`,
    rows.every((r) => !r.missing && r.side === true && r.rung === TOP && r.n === M.RUNGS[TOP].n && r.diffs.filter((d) => d[3] === 's').length >= M.RUNGS[TOP].minSmall && r.diffs.every((d) => d[2] >= 32) && !r.ov && r.ended && r.last === 'spotdiff'), rows);
}
