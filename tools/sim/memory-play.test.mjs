// Memory at the games table in node (#157, the games lab; #184 wave 2, ported from tools/smoke-games.mjs): played to the
// end with real rules through the cards on the page (his first turn misses, then the dinosaur plays; after that he finds
// every pair he can, with a finger resting on the table), at the floor (rung 0: take turns, a pair passes the turn) and
// at rung 2 (a pair is another go), and from an old lab save; its reactions one a move, and the cards of his own
// dinosaurs in what he dressed them in. A new lab park per seed. (What a card looks like is a browser step: node draws
// nothing.)
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
hushConsole();
const MEM = (await import('../../src/scenes/games/memory.js')).default; // (memory's own steps, #181: watched below, put back after each game)
const MB = await import('../../src/dino/memory-bot.js');
const PARAMS = 'try=games&calm=weather,games&still=0';

/** A lab park at the games table, the T. rex seated (the browser's labPage); tap(el): a finger down and up on an element. edit(save): before it loads. */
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
 * nothing handed over between), or with `turns` (the floor's house rule) a pair passes the turn too. Returns the first
 * place the log breaks a rule, or null.
 */
function turnRule(log, turns = false) {
  for (let i = 0; i < log.length; i++) {
    const e = log[i];
    if (e.e !== 'settle') continue;
    const n = log.slice(i + 1).find((x) => x.e === 'settle' || x.e === 'next');
    if (e.pair && !turns && n && !(n.e === 'settle' && n.who === e.who)) return { at: i, e, n, why: 'a pair is another go' };
    if (e.pair && turns && n && !(n.e === 'next' && n.turn === 1 - e.who)) return { at: i, e, n, why: 'take turns: a pair passes the turn' };
    if (!e.pair && !(n?.e === 'next' && n.turn === 1 - e.who)) return { at: i, e, n, why: 'a miss passes the turn' };
  }
  return null;
}

/** A record at rung `lv` (his level on memory's ladder, dino/ladder.js). */
const atRung = (lv, more = {}) => ({ v: 2, lo: { lv, step: 1, dir: 0, wins: 0 }, won: 0, lost: 0, tied: 0, left: 0, childFirst: true, ...more });

/**
 * One game, played through the page: his first turn misses, then he finds every pair he can. how: 'floor' (a new park:
 * rung 0), 'rung2' (a record at rung 2), 'old' (an old lab save's record, { s, pairs }: it starts at the floor).
 */
async function play(seed, how) {
  const edit = how === 'old' ? (S) => { S.games = { ...(S.games ?? {}), memory: { s: 0.6, step: 0.1, pairs: 7, won: 5, lost: 2, tied: 0, left: 0, childFirst: true } }; } : null;
  const L = await lab(seed, edit), { G, step, until, ev, tap, T } = L, r = { seed, how };
  if (!T) return { seed, how, missing: 'table' };
  if (how === 'rung2') G.save.games = { ...(G.save.games ?? {}), memory: atRung(2) };
  r.rec0 = JSON.parse(JSON.stringify(G.save.games?.memory ?? null));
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
  try {
    const deal = T.state.lab;
    r.cards = deal.faces.length; r.rung = deal.rung;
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
    until(() => T.state.phase !== 'memory', 30);
    r.his = T.g && { ...T.g.his }; r.score = T.g && [...T.g.score]; // (at its end, before the menu takes the game away)
    until(() => T.state.phase === 'menu', 30);
    const s = T.state, rec = s.games?.memory;
    const its = log.filter((e) => e.e === 'settle' && e.who === 1).length;
    r.turns = { its, itsCards, his: log.filter((e) => e.e === 'settle' && e.who === 0).length, pairs: log.filter((e) => e.e === 'settle' && e.pair).length, broken: turnRule(log, MB.MEM_RUNGS[r.rung]?.turns), first: log.slice(0, 2) };
    r.stars = G.save.stars - stars0;
    r.rec = rec; r.last = s.last;
    r.again = [...T.root.querySelectorAll('.ggame.again')].map((x) => x.dataset.game);
    r.felt = s.felt;
    return { r, L };
  } finally { MEM.settle = settle; MEM.flip = flip; }
}

// his level after the game, worked out here from the ladder's rule (levels.md §2.1): a win half the step up (+1 more for a
// clean win: no blunder, a moment for one, most of the pairs his), a loss a step down, at the floor 0
const after = (r) => {
  const lv0 = r.rec0?.v === 2 ? r.rec0.lo.lv : 0, st = r.rec0?.v === 2 ? r.rec0.lo.step : 2, res = Math.sign(r.score[0] - r.score[1]);
  const clean = res > 0 && r.his.bl === 0 && r.his.dec >= 1 && r.score[0] >= 0.7 * (r.cards / 2);
  return Math.max(0, res > 0 ? lv0 + st / 2 + (clean && st >= 1 ? 1 : 0) : res < 0 ? lv0 - st : lv0);
};
const rows = [];
for (const seed of seeds()) {
  const out = await play(seed, 'floor');
  if (!out.r) { rows.push(out); continue; }
  const { r, L: { T } } = out, s = { felt: r.felt }, rec = r.rec, its = r.turns.its, itsCards = r.turns.itsCards;
  const slots = s.felt.filter((x) => x.kind !== 'eager').map((x) => x.move);
  // one reaction a move: a second one asked for in the same move does not play (asked of the table directly, in a new game:
  // in memory as it is played no move asks for two)
  T.palmUntil = 0; T.start('memory');
  r.slot = { first: T.feel('oops'), second: T.feel('giggle'), log: T.state.felt.map((x) => x.kind) };
  T.showMenu();
  r.feltOk = s.felt.length >= 2 && new Set(slots).size === slots.length && r.slot.first === true && r.slot.second === false && r.slot.log.join() === 'oops';
  r.felt = s.felt.map((x) => [x.kind, x.move]);
  r.ok = r.started && r.cards === 10 && r.rung === 0 && r.resting === 2 && !r.stuck && T.state.phase === 'menu'
    && r.turns.first[0]?.e === 'settle' && r.turns.first[0].who === 0 && !r.turns.first[0].pair && r.turns.first[1]?.e === 'next' && r.turns.first[1].turn === 1 // (his miss hands the turn to it)
    && its >= 1 && itsCards === 2 * its && r.turns.pairs >= 1 && !r.turns.broken && r.stars === 1 && r.his.bl === 0 // (he finds every pair he knows: no blunder)
    && !!rec && rec.v === 2 && rec.won + rec.lost + rec.tied === 1 && r.last?.game === 'memory' && r.last.rung === 0 && rec.last === 0 && rec.lo.lv === after(r) && r.last.lv === rec.lo.lv
    && rec.childFirst === false && r.again.join() === 'memory';
  rows.push(r);
}
check('games lab · memory: its reactions go through the table\'s feel() (its turn thinks; a miss, a pair: one reaction a move at most: a second one asked for in a move does not play)',
  rows.every((r) => r.feltOk), rows.map(({ seed, felt, slot }) => ({ seed, felt, slot })));
check('games lab: memory is played to the end at the floor (rung 0: 5 pairs, take turns: his miss and every pair pass the turn, the dinosaur turns two cards; a finger resting on the table blocks nothing); one star for it; he who finds every pair he knows makes no blunder; his level moves by the ladder\'s rule (and the dinosaur starts the next), and the game he played glows in its place at the table',
  rows.every((r) => r.ok), rows.map(({ felt, feltOk, slot, ...r }) => r));

// rung 2: the real rule (a pair is another go, for both); an old lab save's record ({ s, pairs }, before the ladder)
// starts at the floor, its counts kept (levels.md §5)
{
  const two = [], old = [];
  for (const seed of seeds()) {
    const a = await play(seed, 'rung2');
    if (a.r) { const { r } = a; r.ok = r.started && r.rung === 2 && r.cards === 2 * MB.MEM_RUNGS[2].pairs && !r.stuck && r.turns.its >= 1 && r.turns.pairs >= 2 && !r.turns.broken && r.rec?.lo.lv === after(r) && r.rec.last === 2; two.push(r); } else two.push(a);
    const b = await play(seed, 'old');
    if (b.r) { const { r } = b; r.ok = r.started && r.rung === 0 && r.cards === 10 && r.rec0?.v === 2 && r.rec0.lo.lv === 0 && r.rec0.lo.step === 2 && r.rec0.won === 5 && !r.stuck && !r.turns.broken && r.rec?.won + r.rec?.lost + r.rec?.tied === 8 && r.rec.lo.lv === after(r); old.push(r); } else old.push(b);
  }
  const show = (rs) => rs.map(({ felt, rec0, ...r }) => ({ ...r, rec: r.rec && { lo: r.rec.lo, last: r.rec.last, won: r.rec.won, lost: r.rec.lost } }));
  check('games lab · memory at rung 2: the real rule (a pair is another go, his and its own: no turn handed over after a pair), its pairs as the rung says; his level moves by the ladder\'s rule',
    two.every((r) => r.ok), show(two));
  check('games lab · memory: an old lab save (games.memory = { s: 0.6, pairs: 7 }, before the ladder) opens, starts at the floor (rung 0, 10 cards, a 2-rung step) with its counts kept, and plays to the end',
    old.every((r) => r.ok), show(old));
}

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
