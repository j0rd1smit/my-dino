// The first games of memory and tic-tac-toe show his one move (#196, review pt3 cross-game 5; #191): on his turn the
// coach's hand taps a square (tic-tac-toe) soon after the turn opens, or a card 3 s into it (memory) and, once he has
// turned one, at once a second (never the partner of the one up: the move, not the answer), until he has done it himself
// twice (coach skills 'card': two turns of two cards, 'square': two squares; as who is it's dig); then never again. The
// friend's help (the hint ladder's last rung, #192) does not count: he did not do it.
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
hushConsole();
const PARAMS = 'try=games&calm=weather,games&still=0';

/** A lab park at the games table, the T. rex seated; the hand's own cues start clean, nothing learned at the table. */
async function lab(seed) {
  const H = await makeGame({ scenario: 'games', seed, w: 1000, h: 640, params: PARAMS });
  const { G, step } = H;
  const dino = G.icons.dino.bind(G.icons), pics = new Map(); // (node draws no pictures: one blank picture per call, kept)
  G.icons.dino = (...a) => { const k = JSON.stringify(a); if (!pics.has(k)) pics.set(k, dino(...a)); return pics.get(k); };
  H.settle();
  G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
  step(0.5);
  if (!G.openTable(G.actors.find((a) => a.data.id === 1), 'park')) return null;
  await H.untilAsync(() => G.table.state.all.length > 2, 10);
  if (G.save.learn) { delete G.save.learn.card; delete G.save.learn.square; }
  G.coach.ready();
  return H;
}
/** Node lays nothing out: each card and square its box from its style, as the page draws it. */
function boxes(T) {
  for (const e of [...(T.g?.cards ?? []), ...(T.g?.cells ?? [])]) {
    e.getBoundingClientRect = () => { const s = e.style, x = parseFloat(s.left) || 0, y = parseFloat(s.top) || 0, w = parseFloat(s.width) || 0, h = parseFloat(s.height) || 0; return { left: x, top: y, width: w, height: h, right: x + w, bottom: y + h, x, y }; };
    Object.defineProperty(e, 'offsetWidth', { configurable: true, get: () => parseFloat(e.style.width) || 0 });
    e.style.opacity = '1'; // (fully shown: node computes no style from the sheet)
  }
}
const tap = (H, el) => { for (const type of ['pointerdown', 'pointerup']) { el.dispatchEvent(new H.win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 41, isPrimary: true, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1 })); if (type === 'pointerdown') H.clock.t += 80; } };
const ready = (T, k) => T.kind === k && T.turn === 0 && !T.busy;

const rows = [], helped = [];
for (const seed of seeds()) for (const [k, skill] of [['memory', 'card'], ['ttt', 'square']]) {
  const H = await lab(seed), r = { seed, k };
  if (!H) { rows.push({ ...r, missing: 'table' }); continue; }
  const { G, until, step } = H, T = G.table, C = G.coach;
  const things = () => (k === 'memory' ? T.g.cards.filter((c, i) => !T.g.gone[i] && !c.classList.contains('up')) : T.g.cells.filter((_, i) => T.g.b[i] == null));
  const n = () => G.save.learn?.[skill] ?? 0;
  // his first turn: the hand comes soon (memory: 3 s in), on one of his things
  T.start(k); boxes(T);
  if (!until(() => ready(T, k), 30)) { rows.push({ ...r, missing: 'his turn' }); continue; }
  const t0 = G.time;
  r.first = until(() => C.cur?.skill === skill, 5) ? +(G.time - t0).toFixed(1) : null;
  r.on = C.cur?.at?.el && things().includes(C.cur.at.el);
  // he does it: the hand goes (tic-tac-toe: one done; memory: his first card, nothing counted yet)
  T.palmUntil = 0; tap(H, C.cur?.at?.el ?? things()[0]); step(0.2);
  r.gone = C.cur?.skill !== skill; r.n1 = n();
  if (k === 'memory') {
    // his second card: the hand at once on another face-down card, never the partner of the one up; turned, one done
    const t1 = G.time, up = T.g.up[0];
    r.second = until(() => C.cur?.skill === skill, 3) ? +(G.time - t1).toFixed(1) : null;
    const el = C.cur?.at?.el, i = el ? +el.dataset.i : -1;
    r.notMate = i >= 0 && i !== up && T.g.faces[i] !== T.g.faces[up] && things().includes(el);
    T.palmUntil = 0; tap(H, el ?? things()[0]); step(0.3);
    r.n1b = n();
  }
  // the second time (memory: his next turn, two cards; tic-tac-toe: his next turn): learned
  step(1.6);
  until(() => ready(T, k) && things().length > 1, 30);
  T.palmUntil = 0; tap(H, things()[0]); step(0.3);
  if (k === 'memory') { T.palmUntil = 0; tap(H, things()[0]); step(0.3); }
  r.n2 = n(); r.learned = C.learned(skill);
  // a new game: no hand on his turn any more
  T.showMenu(); T.palmUntil = 0; T.start(k); boxes(T);
  until(() => ready(T, k), 30);
  r.later = until(() => C.cur?.skill === skill, 6);
  r.ok = r.first != null && (k === 'memory' ? r.first >= 2.5 && r.first <= 3.6 && r.n1 === 0 && r.second != null && r.second <= 1.5 && r.notMate && r.n1b === 1 : r.first <= 2 && r.n1 === 1)
    && r.on && r.gone && r.n2 === 2 && r.learned && !r.later;
  rows.push(r);
}
// the friend's help does not teach him: memory untouched until the ladder's last rung turns a pair for him
for (const seed of seeds()) {
  const H = await lab(seed), r = { seed };
  if (!H) { helped.push({ ...r, missing: 'table' }); continue; }
  const { G, until } = H, T = G.table, C = G.coach;
  T.start('memory'); boxes(T);
  if (!until(() => ready(T, 'memory'), 30)) { helped.push({ ...r, missing: 'his turn' }); continue; }
  const s0 = T.g.score[0];
  r.hand = until(() => C.cur?.skill === 'card', 5);
  r.pair = until(() => T.g.score[0] === s0 + 1, 90);
  r.n = G.save.learn?.card ?? 0;
  r.ok = r.hand && r.pair && r.n === 0 && !C.learned('card');
  helped.push(r);
}
check('the first games of memory and tic-tac-toe: on his turn the hand taps a square within 2 s, a card 3 s in and his second card at once (never the partner); done by him it goes; learned after two squares or two turns, then no hand in the next game',
  rows.length === seeds().length * 2 && rows.every((x) => x.ok), rows);
check('the first games of memory: a pair the friend turned with him (the hint ladder\'s last rung) does not count as his: the hand still has to teach it',
  helped.length === seeds().length && helped.every((x) => x.ok), helped);

// A child who played these games before their first-time hands came (December 2026, #195, #196) knows them: the hands
// are learned at his first game after the update, so they never show and never count as help that holds his level back
// (the review of #195: an old hand at spot the difference stayed at 5.00 instead of 5.56). Only the games he played (one
// he finished: a child who only opened and left spot the difference and the jigsaw keeps those hands, #210: his level's
// count `n` counts left games too; the song's own count did as well before #210, so for the song an old save cannot tell);
// a new child keeps all his hands; once per save, so a hand he still has to learn is never learned for him later.
{
  const rows = [];
  for (const seed of seeds()) {
    for (const old of ['played', 'left', false]) {
      const H = await makeGame({ scenario: 'games', seed, w: 1000, h: 640, params: PARAMS, edit: (s) => {
        s.learn = {};
        const g = (s.games && typeof s.games === 'object' ? s.games : (s.games = {}));
        delete g.hands; delete g.memory; delete g.ttt; g.lv = {};
        if (old) { g.lv.song = { lv: 1, sd: 0.5, n: 3 }; g.lv.spotdiff = { lv: 2, sd: 0.5, n: 1 }; g.lv.jigsaw = { lv: 1, sd: 0.5, n: 2 }; } // (his level's count: games finished or left)
        if (old === 'played') { g.memory = { won: 2, lost: 1 }; g.ttt = { left: 2 }; g.song = { played: 3 }; g.spotdiff = { played: 1, pics: [] }; g.jigsaw = { done: 2 }; }
        if (old === 'left') { g.memory = { left: 1 }; g.ttt = { left: 2 }; g.song = { played: 3 }; g.spotdiff = { played: 0, pics: [] }; g.jigsaw = { done: 0 }; } // (as the old code wrote it: the song counted a left game in `played`)
      } });
      const { G } = H;
      H.settle();
      G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
      G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
      if (!G.openTable(G.actors.find((a) => a.data.id === 1), 'park') || !(await H.untilAsync(() => G.table.state.all.length > 2, 10))) { rows.push({ seed, old, missing: 'table' }); continue; }
      const T = G.table, C = G.coach;
      const before = ['card', 'square', 'song', 'spot', 'jigsaw'].map((k) => C.learned(k));
      T.start('ttt'); H.step(0.5);
      const after = Object.fromEntries(['card', 'square', 'song', 'spot', 'jigsaw'].map((k) => [k, C.learned(k)]));
      // later: the same save, its learning lost (a hand he still has to learn), then another game: not learned for him
      delete G.save.learn.card; T.showMenu(); T.palmUntil = 0; T.start('memory'); H.step(0.5);
      const hands = [...(G.save.games.hands ?? [])];
      // a save from before a game's hand came: only that hand is done now (one he played: learned)
      G.save.games.hands = hands.filter((k) => k !== 'jigsaw'); delete G.save.learn.jigsaw; T.showMenu(); T.palmUntil = 0; T.start('memory'); H.step(0.5);
      rows.push({ seed, old, before, after, later: C.learned('card'), hands, added: C.learned('jigsaw'), again: G.save.games.hands?.length });
    }
  }
  check('the games\' first-time hands: a child who played memory, the song, spot the difference and the jigsaw before they came has those hands learned at his first game (never tic-tac-toe\'s, which he only left; nor spot the difference\'s, the jigsaw\'s or memory\'s for a child who only opened and left them); a new child none; and only once a save and hand (a hand added later is done once too)',
    rows.every((r) => !r.missing && r.before.every((b) => !b) && r.hands.length === 5 && !r.later && r.again === 5 && r.added === (r.old === 'played')
      && (r.old === 'played' ? r.after.card && r.after.song && r.after.spot && r.after.jigsaw && !r.after.square
        : r.old === 'left' ? r.after.song && !r.after.card && !r.after.square && !r.after.spot && !r.after.jigsaw : Object.values(r.after).every((v) => !v))), rows);
}
