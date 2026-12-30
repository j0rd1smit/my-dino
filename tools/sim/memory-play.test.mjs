// Memory at the games table in node (#157, the games lab; #184 wave 2, ported from tools/smoke-games.mjs): played to the
// end with real rules through the cards on the page (his first turn misses, then the dinosaur plays; after that he finds
// every pair he can, with a finger resting on the table), its reactions one a move, and the cards of his own dinosaurs
// in what he dressed them in. A new lab park per seed. (What a card looks like is a browser step: node draws nothing.)
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
hushConsole();
const MEM = (await import('../../src/scenes/games/memory.js')).default; // (memory's own steps, #181: watched below, put back after each game)
const PARAMS = 'try=games&calm=weather,games&still=0';

/** A lab park at the games table, the T. rex seated (the browser's labPage); tap(el): a finger down and up on an element. */
async function lab(seed, edit = null) {
  const H = await makeGame({ scenario: 'games', seed, w: 1000, h: 640, edit, params: PARAMS });
  const { G, win, clock, step } = H;
  // (the page's test flags, as main.js applies them, unless the harness did: no shower, no game of their own)
  // (node draws no pictures: a portrait that comes out empty is not kept by the game's icon cache, and the next call builds
  // the dinosaur again, some 40 ms each. Kept here per game: the same blank picture, at once; nothing a check reads)
  const dino = G.icons.dino.bind(G.icons), pics = new Map();
  G.icons.dino = (...a) => { const k = JSON.stringify(a); if (!pics.has(k)) pics.set(k, dino(...a)); return pics.get(k); };
  H.settle();
  G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
  step(0.5);
  const ev = (type, el, id = 7) => el.dispatchEvent(new win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, isPrimary: true, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
  const tap = (el, id = 7) => { if (!el) return false; ev('pointerdown', el, id); clock.t += 80; ev('pointerup', el, id); return true; };
  const ok = G.openTable(G.actors.find((a) => a.data.id === 1), 'park');
  if (ok) await H.untilAsync(() => G.table.state.all.length > 2, 10);
  if (ok) G.table.palmUntil = 0;
  return { ...H, ev, tap, T: ok ? G.table : null };
}

/**
 * The turns as the table played them: every two cards turned (who, a pair?) and every turn handed over (to whom). His
 * miss hands the turn to it, its miss to him; a pair is another go for whoever found it (the next two cards are theirs,
 * nothing handed over between). Returns the first place the log breaks a rule, or null.
 */
function turnRule(log) {
  for (let i = 0; i < log.length; i++) {
    const e = log[i];
    if (e.e !== 'settle') continue;
    const n = log.slice(i + 1).find((x) => x.e === 'settle' || x.e === 'next');
    if (e.pair && n && !(n.e === 'settle' && n.who === e.who)) return { at: i, e, n, why: 'a pair is another go' };
    if (!e.pair && !(n?.e === 'next' && n.turn === 1 - e.who)) return { at: i, e, n, why: 'a miss passes the turn' };
  }
  return null;
}

const rows = [];
for (const seed of seeds()) {
  const L = await lab(seed), { G, step, until, ev, tap, T } = L, r = { seed };
  if (!T) { rows.push({ seed, missing: 'table' }); continue; }
  tap(T.menu.querySelector('.ggame[data-game="memory"]'));
  r.started = T.state.kind === 'memory';
  step(0.3); // (the finger that started it is long gone: two landing together would be a palm)
  until(() => T.state.kind === 'memory' && T.state.turn === 0 && !T.state.busy, 10);
  const stars0 = G.save.stars, log = [];
  // the turns as they are played (who turned two cards and whether they were a pair; who the turn went to; its cards)
  const settle = MEM.settle, next = T._next.bind(T), flip = MEM.flip;
  MEM.settle = (T2, who, ...x) => { log.push({ e: 'settle', who, pair: T.g.faces[T.g.up[0]] === T.g.faces[T.g.up[1]] }); return settle(T2, who, ...x); };
  T._next = () => { log.push({ e: 'next', turn: T.turn }); return next(); };
  let itsCards = 0;
  MEM.flip = (T2, i, on) => { if (on && T.turn === 1) itsCards++; return flip(T2, i, on); };
  const deal = T.state.lab;
  r.cards = deal.faces.length;
  // his first turn misses (two different cards), with a finger resting on the table, put down a moment before (UX review
  // 27 Dec 2026: it blocks nothing; two fingers landing together are a palm)
  const miss = [0, deal.faces.findIndex((f) => f !== deal.faces[0])];
  ev('pointerdown', T.board, 31); step(0.25);
  for (const i of miss) tap(T.g.cards[i]);
  r.resting = T.root.querySelectorAll('.gcard.up').length;
  // then he finds every pair he can, whenever it is his turn
  for (let k = 0; k < 60; k++) {
    if (!until(() => T.state.phase !== 'memory' || (T.state.turn === 0 && !T.state.busy), 60)) { r.stuck = T.state; break; }
    const s = T.state;
    if (s.phase !== 'memory') break;
    const left = s.lab.faces.map((f, i) => [f, i]).filter(([, i]) => !s.lab.gone[i]);
    const [f, a] = left[0], b = left.find(([g, j]) => g === f && j !== a)[1];
    tap(T.g.cards[a]); tap(T.g.cards[b]);
    until(() => T.state.phase !== 'memory' || T.state.busy || T.state.lab.gone[a], 10);
  }
  until(() => T.state.phase === 'menu', 30);
  const s = T.state, rec = s.games?.memory;
  const its = log.filter((e) => e.e === 'settle' && e.who === 1).length;
  r.turns = { its, itsCards, his: log.filter((e) => e.e === 'settle' && e.who === 0).length, broken: turnRule(log), first: log.slice(0, 2) };
  r.stars = G.save.stars - stars0;
  r.rec = rec; r.last = s.last;
  r.again = [...T.root.querySelectorAll('.ggame.again')].map((x) => x.dataset.game);
  r.felt = s.felt.map((x) => [x.kind, x.move]);
  const slots = s.felt.filter((x) => x.kind !== 'eager').map((x) => x.move);
  // one reaction a move: a second one asked for in the same move does not play (asked of the table directly, in a new game:
  // in memory as it is played no move asks for two)
  T.palmUntil = 0; T.start('memory');
  r.slot = { first: T.feel('oops'), second: T.feel('giggle'), log: T.state.felt.map((x) => x.kind) };
  T.showMenu();
  MEM.settle = settle; MEM.flip = flip;
  r.feltOk = s.felt.length >= 2 && new Set(slots).size === slots.length && r.slot.first === true && r.slot.second === false && r.slot.log.join() === 'oops';
  r.ok = r.started && r.cards === 10 && r.resting === 2 && !r.stuck && s.phase === 'menu'
    && r.turns.first[0]?.e === 'settle' && r.turns.first[0].who === 0 && !r.turns.first[0].pair && r.turns.first[1]?.e === 'next' && r.turns.first[1].turn === 1 // (his miss hands the turn to it)
    && its >= 1 && itsCards === 2 * its && !r.turns.broken && r.stars === 1
    && !!rec && rec.won + rec.lost + rec.tied === 1 && s.last?.game === 'memory' && Math.abs(rec.s - Math.max(0.02, 0.2 + (s.last.r > 0 ? 0.15 : s.last.r < 0 ? -0.3 : 0))) < 1e-6
    && rec.childFirst === false && r.again.join() === 'memory';
  rows.push(r);
}
check('games lab · memory: its reactions go through the table\'s feel() (its turn thinks; a miss, a pair: one reaction a move at most: a second one asked for in a move does not play)',
  rows.every((r) => r.feltOk), rows.map(({ seed, felt, slot }) => ({ seed, felt, slot })));
check('games lab: memory is played to the end with real rules (5 pairs to start; his miss passes the turn, the dinosaur turns two cards, a pair is another go; a finger resting on the table blocks nothing); one star for it; the record moves by the result (and the dinosaur starts the next), and the game he played glows in its place at the table',
  rows.every((r) => r.ok), rows.map(({ felt, feltOk, slot, ...r }) => r));

// his dinosaur's card wears what he gave it; a kind he has not hatched is plain (owner, 28 Dec 2026). The picture itself
// is a browser step (node draws nothing): here, what the cards are drawn from and with
{
  const dressed = [];
  for (const seed of seeds()) {
    const L = await lab(seed), { G, T } = L;
    if (!T) { dressed.push({ seed, missing: 'table' }); continue; }
    const a = T.actor;
    a.data.outfit = { ...(a.data.outfit ?? {}), hat: 'party' };
    const drawn = [], dino = G.icons.dino.bind(G.icons);
    G.icons.dino = (sp, seed2, st, x, wear) => { drawn.push({ sp, wear: wear ?? null }); return dino(sp, seed2, st, x, wear); };
    T.palmUntil = 0; T.start('memory');
    G.icons.dino = dino;
    const k = T.g.cardPics.findIndex((p) => p[0] === a.data.sp), j = T.g.cardPics.findIndex((p) => !G.save.dinos.some((d) => d.sp === p[0]));
    const card = (q) => drawn.filter((d) => d.sp === T.g.cardPics[q]?.[0]);
    dressed.push({ seed, sp: a.data.sp, k, j, wear: T.g.cardPics[k]?.[3]?.hat ?? null, other: j >= 0 ? T.g.cardPics[j][3] : 'none', mineDrawn: card(k).map((d) => d.wear?.hat ?? null), otherDrawn: j >= 0 ? card(j).map((d) => d.wear) : [] });
  }
  check('games lab · memory: his own dinosaur\'s card wears its outfit (a party hat); a kind he has not hatched yet is plain (what each card is drawn with; the pictures: a browser step)',
    dressed.every((d) => d.k >= 0 && d.wear === 'party' && d.mineDrawn.length === 2 && d.mineDrawn.every((h) => h === 'party') && d.j >= 0 && d.other === null && d.otherDrawn.length === 2 && d.otherDrawn.every((w) => w === null)), dressed);
}
