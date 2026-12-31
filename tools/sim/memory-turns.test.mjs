// Memory's turns, made visible (owner, 31 Dec 2026: "it needs to be clear that is the way we are playing at this level and
// that [we] play differently from level 3 onwards … whose turn it is and if you can go again or not"): the rule big on the
// board as a game starts (the first this visit, and when it changed), after a pair the swap sign (take turns, rungs 0–1:
// the turn passes all the same) or the again sign (rung 2 on: the finder goes again) on the finder's badge, a ring that
// flies from badge to badge when the turn passes and nowhere when it stays, "your turn!" after its pair at the take-turns
// rungs, "again!" with a go again (every time while he learns it, then the first of a game), and the go again's lesson:
// the hand on a card at once, learned after two (coach skill gAgain). In node: what is on the page and what is said; the
// pictures are a browser step (tools/smoke-games.mjs).
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
import { boxes } from './lib-lessons.mjs';
hushConsole();
const MEM = (await import('../../src/scenes/games/memory.js')).default;
const { t } = await import('../../src/engine/i18n.js');
const PARAMS = 'try=games&calm=weather,games&still=0';

/** A lab park at the games table (memory-play.test.mjs's lab), what the game says, and memory started at rung `lv`. */
async function lab(seed) {
  const H = await makeGame({ scenario: 'games', seed, w: 1000, h: 640, params: PARAMS });
  const { G, win, clock, step } = H;
  H.settle();
  G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  G.together.off = true; if (G.learning) G.learning.nextAt = 1e9;
  step(0.5);
  const ev = (type, el, id = 7) => el.dispatchEvent(new win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, isPrimary: true, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
  const tap = (el, id = 7) => { if (!el) return false; ev('pointerdown', el, id); clock.t += 80; ev('pointerup', el, id); step(0.05); return true; };
  const said = [];
  const say = G.speech.say.bind(G.speech);
  G.speech.say = (text, o) => { said.push(text); return say(text, o); };
  const ok = G.openTable(G.actors.find((a) => a.data.id === 1), 'park');
  if (ok) await H.untilAsync(() => G.table.state.all.length > 2, 10);
  const T = ok ? G.table : null;
  /** A game at rung lv (a record that has played: no first-game lesson), his turn first; the rule sign it showed, if any. */
  const start = (lv, first = true) => {
    G.save.games = { ...(G.save.games ?? {}), memory: { v: 2, lo: { lv, step: 1, dir: 0, wins: 0 }, won: 3, lost: 1, tied: 0, left: 0, childFirst: first } };
    T.palmUntil = 0; T.start('memory');
    step(0.6);
    const r = T.root.querySelector('.grule');
    H.until(() => T.kind === 'memory' && T.turn === (first ? 0 : 1) && (first ? !T.busy : true), 10);
    boxes(T); // (node lays nothing out: the cards' boxes from their style, so the hand can aim at one)
    return r?.dataset.k ?? null;
  };
  /** A pair still on the board: [a, b]. */
  const pair = () => { const g = T.g, L = g.faces.map((f, i) => [f, i]).filter(([, i]) => !g.gone[i]); const [f, a] = L[0]; return [a, L.find(([x, j]) => x === f && j !== a)[1]]; };
  /** Two cards that are not a pair, none of them `not`. */
  const miss = (not = []) => { const g = T.g, L = g.faces.map((f, i) => i).filter((i) => !g.gone[i] && !not.includes(i)); const a = L[0]; return [a, L.find((j) => g.faces[j] !== g.faces[a])]; };
  /** The ring that flew (the one there now): to whom, or null. */
  const flew = () => T.root.querySelector('.gfly')?.dataset.to ?? null;
  const sign = () => { const s = T.root.querySelector('.gsign'); return s ? { k: s.dataset.k, who: +s.dataset.who, big: s.classList.contains('big'), side: s.parentNode === T.mine ? 0 : s.parentNode === T.theirs ? 1 : null } : null; };
  return { ...H, ev, tap, T, said, start, pair, miss, flew, sign };
}

/** Its next turn is these two cards (memory's own think, put back after). */
const itsNext = (cards) => { const think = MEM.think; MEM.think = () => { MEM.think = think; return cards; }; };

// 1. the take-turns rungs (0, 1): the rule sign ⇄ at the start; his pair: the swap sign on his badge, then the turn
//    passes (the ring flies to its badge); its pair: the swap sign on its badge, the turn comes to him, "your turn!"
const floor = [];
for (const seed of seeds()) {
  const L = await lab(seed), { G, T, step, until, tap, said, start, pair, miss, flew, sign } = L;
  if (!T) { floor.push({ seed, missing: 'table' }); continue; }
  const r = { seed };
  r.rule1 = start(0);
  r.turn0 = T.root.dataset.turn;
  const [a, b] = pair();
  tap(T.g.cards[a]); tap(T.g.cards[b]);
  until(() => !!T.root.querySelector('.gsign'), 3);
  r.his = { sign: sign(), turnWhile: T.turn, flewWhile: flew() };
  until(() => T.turn === 1 && T.root.dataset.turn === '1', 3);
  r.his.turn = T.turn; r.his.flew = flew(); r.his.dataTurn = T.root.dataset.turn;
  // its pair, then the turn comes to him: "your turn!" (after the pair's name)
  const [c, d] = pair(); itsNext([c, d]);
  const n0 = said.length;
  until(() => T.g.gone[c] && T.g.gone[d], 12);
  until(() => !!T.root.querySelector('.gsign[data-who="1"]'), 3);
  r.its = { sign: sign() };
  until(() => T.turn === 0 && !T.busy, 4);
  step(0.4);
  r.its.flew = flew(); r.its.said = said.slice(n0); r.its.turn = T.turn;
  // his miss: the turn passes, no sign, nothing said
  const n1 = said.length, [e, f] = miss();
  T.root.querySelectorAll('.gsign').forEach((x) => x.remove());
  tap(T.g.cards[e]); tap(T.g.cards[f]);
  until(() => T.root.dataset.turn === '1', 4);
  r.miss = { sign: sign(), flew: flew(), said: said.slice(n1) };
  // the next game at the same rung: no rule sign (seen this visit); rung 1 (take turns too): none either
  T.showMenu(); r.menuClean = !T.root.querySelector('.gsign, .gfly, .grule');
  r.rule2 = start(0); T.showMenu();
  r.rule3 = start(1);
  r.ok = r.rule1 === 'swap' && r.turn0 === '0' && r.his.sign?.k === 'swap' && r.his.sign.who === 0 && r.his.sign.side === 0 && r.his.turnWhile === 1 && r.his.flewWhile === null
    && r.his.turn === 1 && r.his.flew === '1' && r.his.dataTurn === '1'
    && r.its.sign?.k === 'swap' && r.its.sign.who === 1 && r.its.sign.side === 1 && r.its.turn === 0 && r.its.flew === '0' && r.its.said.at(-1) === t('your_turn') && r.its.said.length === 2
    && r.miss.sign === null && r.miss.flew === '1' && !r.miss.said.length && r.menuClean && r.rule2 === null && r.rule3 === null;
  floor.push(r);
  await L.close();
}
check('memory at the take-turns rungs: the rule sign (⇄) big as the first game starts, not again while it stays the same; a pair shows the swap sign on the finder\'s badge, then the turn passes (the ring flies to the other badge); its pair then "your turn!" after the pair\'s name; a miss passes the turn with no sign and nothing said; the menu clears the signs',
  floor.every((r) => r.ok), floor);

// 2. from rung 2 (a pair is another go): the rule sign ↻ when the rule changed; his pair: the again sign (big: the lesson),
//    the turn stays (no ring flies), "again!", the hand on a card at once; learned after two go-agains of his own; then the
//    sign is plain and "again!" is said with the first go again of a game only. Its pair: the again sign on its badge, it
//    plays on.
const two = [];
for (const seed of seeds()) {
  const L = await lab(seed), { G, T, step, until, tap, said, start, pair, flew, sign } = L;
  if (!T) { two.push({ seed, missing: 'table' }); continue; }
  const C = G.coach, r = { seed, goes: [] };
  r.rule0 = start(0); T.showMenu();
  r.rule1 = start(2);
  for (let k = 0; k < 4; k++) { // four go-agains of his in a row (one game of 5 pairs)
    const n0 = said.length, [a, b] = pair();
    T.root.querySelectorAll('.gfly').forEach((x) => x.remove());
    tap(T.g.cards[a]); tap(T.g.cards[b]);
    until(() => !!T.root.querySelector('.gsign'), 3);
    const s = sign();
    until(() => !T.busy && T.turn === 0, 3);
    const hand = until(() => C.cur?.skill === 'gAgain', 1.5);
    const at = C.cur?.skill === 'gAgain' ? +C.cur.at?.el?.dataset.i : null;
    step(0.6);
    const go = { k, sign: s, turn: T.turn, flew: flew(), said: said.slice(n0), hand, onCard: at != null && !T.g.gone[at] && !T.g.up.includes(at), learn: G.save.learn?.gAgain ?? 0, learned: C.learned('gAgain') };
    r.goes.push(go);
    T.root.querySelectorAll('.gsign').forEach((x) => x.remove());
  }
  const learned = r.goes.map((g) => g.learn);
  // a new game, the rule the same: no rule sign; its first go again says "again!" again, the sign plain
  T.showMenu();
  r.rule2 = start(2);
  { const n0 = said.length, [a, b] = pair(); tap(T.g.cards[a]); tap(T.g.cards[b]); until(() => !!T.root.querySelector('.gsign'), 3); r.next = { sign: sign() }; until(() => !T.busy, 3); step(0.6); r.next.said = said.slice(n0); }
  // its pair (it starts this game): the again sign on its badge, it plays on (its next two cards turn, no ring flies)
  T.showMenu();
  r.rule3 = start(2, false);
  { const [c, d] = pair(); itsNext([c, d]);
    until(() => T.g.gone[c] && T.g.gone[d], 12);
    until(() => !!T.root.querySelector('.gsign'), 3);
    r.its = { sign: sign() };
    const flips = T.g.turnNo;
    until(() => T.g.turnNo > flips || T.turn === 0, 8);
    r.its.flew = flew(); r.its.playedOn = T.g.turnNo > flips;
  }
  // the turn back at the take-turns rung: the rule sign ⇄ again (it changed)
  T.showMenu(); r.rule4 = start(1);
  const g = r.goes;
  r.ok = r.rule0 === 'swap' && r.rule1 === 'again' && r.rule2 === null && r.rule3 === null && r.rule4 === 'swap'
    && g.every((x) => x.sign?.k === 'again' && x.sign.who === 0 && x.turn === 0 && x.flew === null)
    && g[0].sign.big && g[1].sign.big && !g[2].sign.big && !g[3].sign.big // (the lesson: his first two)
    && g[0].hand && g[0].onCard && g[1].hand && !g[2].hand && !g[3].hand
    && learned.join() === '0,1,2,3' && !g[1].learned && g[2].learned // (his first card of each go again counts: learned after two)
    && g[0].said.at(-1) === t('go_again') && g[1].said.at(-1) === t('go_again') && !g[2].said.includes(t('go_again')) && !g[3].said.includes(t('go_again'))
    && r.next.sign?.k === 'again' && !r.next.sign.big && r.next.said.at(-1) === t('go_again')
    && r.its.sign?.k === 'again' && r.its.sign.who === 1 && r.its.sign.side === 1 && r.its.playedOn && r.its.flew === null;
  two.push(r);
  await L.close();
}
check('memory from rung 2: the rule sign (↻) when the rule changed (and ⇄ when it changes back); his pair shows the again sign on his badge, his turn stays (no ring flies), "again!"; his first two go-agains are the lesson (the sign bigger, the hand on a face-down card at once; coach skill gAgain learned after two); after it the sign is plain and "again!" comes with a game\'s first go again only; its pair: the again sign on its badge and it plays on',
  two.every((r) => r.ok), two);

// 3. the ring in the other turn games: tic-tac-toe's turn passes after every mark, the ring flies each time
const ttt = [];
for (const seed of seeds(1)) {
  const L = await lab(seed), { T, step, until, tap, flew } = L;
  if (!T) { ttt.push({ seed, missing: 'table' }); continue; }
  {
    const G = L.G; G.save.games = { ...(G.save.games ?? {}), ttt: { v: 2, lo: { lv: 0, step: 1, dir: 0, wins: 0 }, won: 3, lost: 1, tied: 0, left: 0, childFirst: true } };
    T.palmUntil = 0; T.start('ttt'); step(0.6);
    until(() => T.turn === 0 && !T.busy, 10);
    const r = { seed, side0: T.root.dataset.turn };
    const free = [...T.board.querySelectorAll('.gcell')].find((x) => !x.classList.contains('set'));
    tap(free);
    until(() => T.turn === 1, 3);
    r.toIt = flew();
    until(() => T.turn === 0 && !T.busy, 10);
    step(0.1);
    r.toHim = flew();
    r.ok = r.side0 === '0' && r.toIt === '1' && r.toHim === '0';
    ttt.push(r);
  }
  await L.close();
}
check('the ring in every turn game: in tic-tac-toe it flies to its badge after his mark and back to his after its mark',
  ttt.every((r) => r.ok), ttt);
