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
import { boxes, table, press } from './lib-lessons.mjs';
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
  const { said, saidAt } = voice(G);
  const ok = G.openTable(G.actors.find((a) => a.data.id === 1), 'park');
  if (ok) await H.untilAsync(() => G.table.state.all.length > 2, 10);
  const T = ok ? G.table : null;
  /**
   * A game at rung lv (a record that has played: no first-game lesson), his turn first; the rule sign it showed, if any.
   * A child who watches the sign until it goes (it counts as seen once it stayed up); `watch` false: one who taps at once.
   */
  const start = (lv, first = true, watch = true) => {
    G.save.games = { ...(G.save.games ?? {}), memory: { v: 2, lo: { lv, step: 1, dir: 0, wins: 0 }, won: 3, lost: 1, tied: 0, left: 0, childFirst: first } };
    T.palmUntil = 0; T.start('memory');
    step(0.6);
    const r = T.root.querySelector('.grule');
    if (r && watch) H.until(() => !r.isConnected, 4);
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
  return { ...H, ev, tap, T, said, saidAt, start, pair, miss, flew, sign };
}

/**
 * What the game says, with when (game time), and a voice that takes TALK s to say a line (node has no voice: `talking`
 * would always be false, and "after the name" would test nothing; a dinosaur's name takes 1.4–1.8 s).
 */
const TALK = 2.0; // (longer than any name's clip, and than the 1.67 s from its pair's name to "your turn!" without a wait: the review)
function voice(G) {
  const said = [], saidAt = [];
  let till = -1;
  const say = G.speech.say.bind(G.speech);
  G.speech.say = (text, o) => { said.push(text); saidAt.push({ text, t: G.time, over: G.time < till }); till = G.time + TALK; return say(text, o); };
  Object.defineProperty(G.speech, 'talking', { get: () => G.time < till, configurable: true });
  return { said, saidAt };
}

/** Its next turn is these two cards (memory's own think, put back after). */
const itsNext = (cards) => { const think = MEM.think; MEM.think = () => { MEM.think = think; return cards; }; };

// 1. the take-turns rungs (0, 1): the rule sign ⇄ at the start; his pair: the swap sign on his badge, then the turn
//    passes (the ring flies to its badge); its pair: the swap sign on its badge, the turn comes to him, "your turn!"
const floor = [];
for (const seed of seeds()) {
  const L = await lab(seed), L0 = L, { G, T, step, until, tap, said, start, pair, miss, flew, sign } = L;
  if (!T) { floor.push({ seed, missing: 'table' }); continue; }
  const r = { seed };
  r.rule1 = start(0);
  r.turn0 = T.root.dataset.turn;
  const [a, b] = pair();
  tap(T.g.cards[a]); tap(T.g.cards[b]);
  until(() => !!T.root.querySelector('.gsign'), 3);
  r.his = { sign: sign(), turnWhile: T.turn, flewWhile: flew(), passing: T.root.classList.contains('passing') };
  until(() => T.turn === 1 && T.root.dataset.turn === '1', 3);
  r.his.turn = T.turn; r.his.flew = flew(); r.his.dataTurn = T.root.dataset.turn; r.passingAfter = T.root.classList.contains('passing');
  // its pair, then the turn comes to him: "your turn!" (after the pair's name)
  const [c, d] = pair(); itsNext([c, d]);
  const n0 = said.length;
  until(() => T.g.gone[c] && T.g.gone[d], 12);
  until(() => !!T.root.querySelector('.gsign[data-who="1"]'), 3);
  r.its = { sign: sign() };
  until(() => T.turn === 0 && !T.busy, 4);
  step(0.4);
  r.its.flew = flew(); r.its.said = said.slice(n0); r.its.turn = T.turn;
  { const L = L0.saidAt.slice(n0); r.its.after = L.length === 2 ? +(L[1].t - L[0].t).toFixed(2) : null; } // ("your turn!" once the name is said)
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
  r.ok = r.rule1 === 'swap' && r.turn0 === '0' && r.his.sign?.k === 'swap' && r.his.sign.who === 0 && r.his.sign.side === 0 && r.his.turnWhile === 0 && r.his.passing && r.his.flewWhile === null
    && r.his.turn === 1 && r.his.flew === '1' && r.his.dataTurn === '1' && !r.passingAfter
    && r.its.sign?.k === 'swap' && r.its.sign.who === 1 && r.its.sign.side === 1 && r.its.turn === 0 && r.its.flew === '0' && r.its.said.at(-1) === t('your_turn') && r.its.said.length === 2 && r.its.after >= TALK - 0.01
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
    until(() => said.length > n0 + 1, TALK + 0.6); step(0.1); // (he waits for "again!", if it comes; part 4: a quick child)
    // (over: "again!" said over another line; a pair's name is his tap's, said at once)
    const at0 = L.saidAt.slice(n0), name = at0[0], ag = at0.find((x) => x.text === t('go_again'));
    const go = { k, sign: s, turn: T.turn, flew: flew(), said: said.slice(n0), gap: name && ag ? +(ag.t - name.t).toFixed(2) : null, over: at0.some((x) => x.over && x.text === t('go_again')), hand, onCard: at != null && !T.g.gone[at] && !T.g.up.includes(at), learn: G.save.learn?.gAgain ?? 0, learned: C.learned('gAgain') };
    r.goes.push(go);
    T.root.querySelectorAll('.gsign').forEach((x) => x.remove());
  }
  const learned = r.goes.map((g) => g.learn);
  // a new game, the rule the same: no rule sign; its first go again says "again!" again, the sign plain
  T.showMenu();
  r.rule2 = start(2);
  { const n0 = said.length, [a, b] = pair(); tap(T.g.cards[a]); tap(T.g.cards[b]); until(() => !!T.root.querySelector('.gsign'), 3); r.next = { sign: sign() }; until(() => !T.busy, 3); step(TALK + 0.6); r.next.said = said.slice(n0); } // (after the name)
  // its pair (it starts this game): the again sign on its badge, it plays on (its next two cards turn, no ring flies)
  T.showMenu();
  r.rule3 = start(2, false);
  { const [c, d] = pair(); itsNext([c, d]); const n0 = said.length;
    until(() => T.g.gone[c] && T.g.gone[d], 12);
    until(() => !!T.root.querySelector('.gsign'), 3);
    r.its = { sign: sign() };
    const flips = T.g.turnNo;
    until(() => T.g.turnNo > flips || T.turn === 0, 8);
    r.its.flew = flew(); r.its.playedOn = T.g.turnNo > flips; r.its.said = said.slice(n0);
  }
  // the turn back at the take-turns rung: the rule sign ⇄ again (it changed)
  T.showMenu(); r.rule4 = start(1);
  const g = r.goes;
  r.ok = r.rule0 === 'swap' && r.rule1 === 'again' && r.rule2 === null && r.rule3 === null && r.rule4 === 'swap'
    && g.every((x) => x.sign?.k === 'again' && x.sign.who === 0 && x.turn === 0 && x.flew === null)
    && g[0].sign.big && g[1].sign.big && !g[2].sign.big && !g[3].sign.big // (the lesson: his first two)
    && g[0].hand && g[0].onCard && g[1].hand && !g[2].hand && !g[3].hand
    && learned.join() === '0,1,2,3' && !g[1].learned && g[2].learned // (his first card of each go again counts: learned after two)
    && g[0].said.at(-1) === t('go_again') && g[1].said.at(-1) === t('go_again') && g[0].gap >= TALK - 0.01 && g.every((x) => !x.over) && !g[2].said.includes(t('go_again')) && !g[3].said.includes(t('go_again'))
    && r.next.sign?.k === 'again' && !r.next.sign.big && r.next.said.at(-1) === t('go_again')
    && r.its.sign?.k === 'again' && r.its.sign.who === 1 && r.its.sign.side === 1 && !r.its.sign.big && r.its.playedOn && r.its.flew === null && !r.its.said.includes(t('go_again'));
  two.push(r);
  await L.close();
}
check('memory from rung 2: the rule sign (↻) when the rule changed (and ⇄ when it changes back); his pair shows the again sign on his badge, his turn stays (no ring flies), "again!"; his first two go-agains are the lesson (the sign bigger, the hand on a face-down card at once; coach skill gAgain learned after two); after it the sign is plain and "again!" comes with a game\'s first go again only; its pair: the again sign on its badge (plain, nothing said: "again!" is his) and it plays on; "again!" waits for the name and is never said over a line',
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

// 4. a line is for its moment (the review of #234): a quick child who turns a card of his go again while the pair's name
//    is still said hears no "Again!" after it; the rule sign at the start: when it starts, its first card waits until the
//    sign has gone (it covered the board's middle); his first card takes the sign away at once
const moment = [];
for (const seed of seeds()) {
  const L = await lab(seed), { G, T, step, until, tap, said, start, pair } = L;
  if (!T) { moment.push({ seed, missing: 'table' }); continue; }
  const r = { seed };
  start(2, true, false); // (the rule sign ↻: new this page)
  T.root.querySelectorAll('.grule').forEach((x) => x.remove());
  const n0 = said.length, [a, b] = pair();
  tap(T.g.cards[a]); tap(T.g.cards[b]);
  until(() => !T.busy && T.turn === 0 && !!T.g.again, 3);
  const [c] = pair(); tap(T.g.cards[c]); // (at once: the name is still being said)
  step(3);
  r.quick = said.slice(n0);
  // (the lesson learned: "again!" with a game's first go again only. Dropped for the quick child, so his next go again
  // in this game says it)
  { const [c2] = [T.g.up[0]], mate = T.g.faces.findIndex((f, i) => i !== c2 && f === T.g.faces[c2] && !T.g.gone[i]);
    G.save.learn = { ...(G.save.learn ?? {}), gAgain: 9 };
    const n1 = said.length; tap(T.g.cards[mate]); until(() => !T.busy && T.turn === 0 && !!T.g.again, 3); step(TALK + 0.6);
    r.later = said.slice(n1); }
  // the rule sign and its first move (a new rule: rung 0; it starts)
  T.showMenu(); start(0, false, false);
  const g = T.g;
  r.rule = { shown: !!T.root.querySelector('.grule'), until: g.ruleUntil != null };
  // (its footprint or a card of its, while the sign is there: none)
  let clash = 0;
  until(() => { if (T.root.querySelector('.grule') && (g.up.length || T.marker.classList.contains('on'))) clash++; return g.up.length > 0; }, 8);
  r.rule.clash = clash; r.rule.signAfter = !!T.root.querySelector('.grule'); r.rule.turned = g.up.length;
  // his first card takes the rule sign away (a new page: the sign shows again)
  const M = await lab(seed + 100);
  M.start(1, true, false);
  r.his = { shown: !!M.T.root.querySelector('.grule') };
  const [d] = M.pair(); M.tap(M.T.g.cards[d]);
  r.his.after = !!M.T.root.querySelector('.grule');
  // (tapped away at once, it was not seen: the next game at the same rule shows it again; the second review)
  M.T.showMenu(); r.his.again = M.start(1, true, false);
  // its go again while he has not learned his yet: the plain sign (the lesson's big one is his), nothing said, no hand
  M.T.showMenu(); M.start(2, false);
  { const MT = M.T, [c, d] = M.pair(), n0 = M.said.length; itsNext([c, d]);
    M.until(() => MT.g.gone[c] && MT.g.gone[d], 12);
    M.until(() => !!MT.root.querySelector('.gsign'), 3);
    const s = MT.root.querySelector('.gsign');
    r.its = { k: s?.dataset.k, big: !!s?.classList.contains('big'), learned: M.G.coach.learned('gAgain') };
    M.step(TALK + 0.6);
    r.its.said = M.said.slice(n0); r.its.hand = M.G.coach.cur?.skill === 'gAgain';
  }
  r.ok = !r.quick.includes(t('go_again')) && r.quick.length === 1 && r.later.at(-1) === t('go_again') && r.rule.shown && r.rule.until && r.rule.clash === 0 && r.rule.turned > 0 && !r.rule.signAfter && r.his.shown && !r.his.after && r.his.again === 'swap'
    && r.its.k === 'again' && !r.its.big && !r.its.learned && !r.its.said.includes(t('go_again')) && !r.its.hand;
  moment.push(r);
  await M.close();
  await L.close();
}
check('memory: a line is for its moment: a quick child who turns his go again\'s card while the name is said hears no late "Again!" (and hears it at his next go again); the rule sign (seen once it stayed up: tapped away at once, it shows next game too): its footprint and first card wait until the sign has gone (it covered the board\'s middle), and his first card takes it away; its go again while he learns his: the plain sign, nothing said',
  moment.every((r) => r.ok), moment);

// 5. the first-game lesson (his own park, nothing played): no sign over its slow pair, and no "your turn!": its pair is
//    not a move of the game (#238: the cards are mixed and the real game starts). The rule sign comes at the real game's
//    start (after the start ring, as any game's start: ⇄ at rung 0, ↻ at a first game at rung 2, his level from
//    elsewhere), over a board of cards all face down, his turn. A tap while they are mixed turns nothing (no card up, no
//    wiggle that would throw a card back to its place); he can leave while they are mixed: no lesson timer reaches the
//    menu or the next game, and that one starts as it should (his to start: he left the first before it was his)
const demo = [];
for (const seed of seeds()) {
  const r = { seed };
  for (const lv of [0, 2]) {
    const H = await table(seed, lv ? { edit: (s) => { s.games.memory = { v: 2, lo: { lv, step: 2, dir: 0, wins: 0 }, won: 0, lost: 0, tied: 0, left: 0, childFirst: true }; } } : {});
    if (!H) { r.missing = 'table'; break; }
    const { G, until } = H, T = G.table, { said } = voice(G), signs = [], rules = [];
    const s0 = T.sign.bind(T), r0 = T.rule.bind(T);
    T.sign = (who, k, big) => { signs.push(`${who}:${k}`); return s0(who, k, big); };
    T.rule = (k) => { rules.push({ k, up: T.g.cards.some((c) => c.classList.contains('up')), turn: T.turn }); return r0(k); };
    T.palmUntil = 0; T.start('memory'); boxes(T);
    const isDemo = !!T.g.demo;
    // a tap on a card of the heap while it is mixed: nothing turns, nothing wiggles, but it answers (the boop, its paw)
    let tapped = null;
    const sfx = [], play = [], sf0 = G.audio.sfx.bind(G.audio), pl0 = T.actor.play.bind(T.actor);
    G.audio.sfx = (n, ...a) => { sfx.push(n); return sf0(n, ...a); }; T.actor.play = (n, ...a) => { play.push(n); return pl0(n, ...a); };
    until(() => { if (T.g.mixing && T.g.cards.some((c) => c.classList.contains('mix'))) { const c = T.g.cards[0], s0 = sfx.length, p0 = play.length, n0 = T._sig?.taps.length ?? 0; T.palmUntil = 0; press(H, c); tapped = { up: T.g.cards.some((x) => x.classList.contains('up')), wiggle: c.classList.contains('wiggle'), mixing: T.g.mixing, boop: sfx.slice(s0).includes('boop'), paw: play.slice(p0).includes('wave'), sig: (T._sig?.taps.length ?? 0) - n0 }; return true; } return false; }, 20);
    // the screen turned under the heap (a narrower window): the heap goes to the new middle, not apart (the review of #238)
    let turned = null;
    if (T.g.heap) {
      const px = (q) => parseFloat(q) || 0, R = T.root, w0 = R.clientWidth || innerWidth, h0 = R.clientHeight || innerHeight;
      const size = (w, h) => { for (const [k, v] of [['clientWidth', w], ['clientHeight', h]]) Object.defineProperty(R, k, { value: v, configurable: true, writable: true }); };
      const bw0 = px(T.board.style.width); size(Math.round(w0 * 0.6), h0); T.layout();
      const bs = T.board.style, cx = px(bs.width) / 2, cy = px(bs.height) / 2;
      const far = Math.max(...T.g.cards.map((c) => { const q = c.style, m = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(q.transform); return m ? Math.hypot(px(q.left) + px(q.width) / 2 + +m[1] - cx, px(q.top) + px(q.height) / 2 + +m[2] - cy) : 1e9; }));
      turned = { bw0, bw: px(bs.width), far: +far.toFixed(1) }; delete R.clientWidth; delete R.clientHeight; T.layout();
    }
    until(() => T.kind === 'memory' && T.turn === 0 && !T.busy, 40);
    H.step(2.5);
    r[`lv${lv}`] = { demo: isDemo, rung: T.g.rung, signs, rules, said: [...said], turn: T.turn, tapped, turned };
    await H.close();
  }
  // leaving while the cards are mixed
  const L = await table(seed);
  if (L) {
    const T = L.G.table; T.palmUntil = 0; T.start('memory'); boxes(T);
    L.until(() => T.g?.mixing && T.g.cards.some((c) => c.classList.contains('mix')), 20);
    const mid = !!T.g?.mixing;
    T._leaveGame('x'); T.showMenu(); L.step(4);
    const menu = { kind: T.kind, turn: T.root?.dataset.turn ?? null, phase: T.root?.dataset.phase };
    T.palmUntil = 0; T.start('memory'); L.step(4);
    const g = T.g;
    r.left = { mid, menu, demo: !!g.demo, turn: T.turn, clean: g.cards.every((c) => !c.style.transform && !c.classList.contains('mix')), pairs: g.faces.length / 2 };
    await L.close();
  } else r.missing = 'table';
  const A = r.lv0, B = r.lv2, rule = (x, k) => x.rules.length === 1 && x.rules[0].k === k && !x.rules[0].up && x.rules[0].turn === 0;
  const quiet = (x) => x.said.length === 1 && !x.said.includes(t('your_turn')) && !x.signs.length;
  const tap = (x) => x.tapped && !x.tapped.up && !x.tapped.wiggle && x.tapped.mixing && x.tapped.boop && x.tapped.paw && x.tapped.sig === 0;
  const heaped = (x) => x.turned && x.turned.bw < x.turned.bw0 - 20 && x.turned.far < 1;
  r.ok = !r.missing && A.demo && A.rung === 0 && quiet(A) && rule(A, 'swap') && A.turn === 0 && tap(A) && heaped(A)
    && B.demo && B.rung === 2 && quiet(B) && rule(B, 'again') && B.turn === 0 && tap(B)
    && r.left.mid && r.left.menu.kind == null && !r.left.menu.turn && !r.left.demo && r.left.turn === 0 && r.left.clean;
  demo.push(r);
}
check('memory\'s first-game lesson (#238): its pair shows no sign and no "your turn!" (only its name is said); the rule sign comes at the real game\'s start, over cards all face down, his turn (⇄ at rung 0, ↻ at a first game at rung 2); a tap on the mixed heap turns and wiggles nothing but answers (the boop, its paw) and is no sign of his play; a narrower screen under the heap keeps it in the new middle; leaving while they are mixed: no lesson timer reaches the menu, and the next game starts clean, his to start',
  demo.every((r) => r.ok), demo);

// 6. the voice is busy while a line's clip is still on its way (fetched and decoded the first time, up to 2.5 s): a line
//    that waits for the name (sayAfter) must not cut it off before it is heard (the review of #234)
{
  const { Speech } = await import('../../src/engine/speech.js');
  const S = new Speech({ enabled: true, ctx: { state: 'running' } });
  const played = [];
  S.clipFor = (text) => `clip:${text}`;
  S._buffer = (url) => new Promise((ok) => setTimeout(() => ok({ url, duration: 1 }), 120)); // (a name's clip on its way)
  S._play = (buf) => { played.push(buf.url); S.src = { stop() {} }; };
  S.say('Parasaurolophus');
  const loading = S.talking;
  await new Promise((ok) => setTimeout(ok, 300));
  const playing = S.talking;
  S.src = null; // (it ended)
  const after = S.talking;
  check('the voice is busy while a line\'s clip is still on its way (so "again!" waits for the name), and while it plays; free after',
    loading && playing && !after && played.join() === 'clip:Parasaurolophus', { loading, playing, after, played });
  clearTimeout(S._late);
}

// 7. who begins, seen (owner, 1 Jan 2027, #235): as a game with turns starts (memory, tic-tac-toe, connect four), the ring
//    comes from the middle of the board to whoever begins (its own class: a .gfly is "the turn passed"), and takes itself
//    away once it has landed; memory's rule sign comes after it has landed (they met in the board's middle); a game
//    played together (no turns) has none; back to the menu mid-flight takes it away
{
  const rows = [];
  for (const seed of seeds()) {
    const L = await lab(seed), { G, T, step } = L;
    if (!T) { rows.push({ seed, missing: 'table' }); continue; }
    const r = { seed, games: [] };
    // (where the ring starts: its place as it is put on the page, before it moves; node has no transition, it is at its
    // end at once after)
    const starts = [], append = T.root.append.bind(T.root);
    T.root.append = (...els) => { for (const e of els) if (e.classList?.contains('gstart')) starts.push([parseFloat(e.style.left), parseFloat(e.style.top)]); return append(...els); };
    const mid = () => { const b = T.board.style; return [(parseFloat(b.left) || 0) + (parseFloat(b.width) || 0) / 2, (parseFloat(b.top) || 0) + (parseFloat(b.height) || 0) / 2]; };
    const badge = (side) => { const w = side.querySelector('.who'), d = w.offsetWidth || 60; return [(parseFloat(side.style.left) || 0) + w.offsetLeft + d / 2, (parseFloat(side.style.top) || 0) + w.offsetTop + d / 2]; };
    const near = (p, q) => !!p && !!q && Math.hypot(p[0] - q[0], p[1] - q[1]) < 1;
    for (const k of ['memory', 'ttt', 'connect4']) {
      for (const first of [true, false]) {
        G.save.games = { ...(G.save.games ?? {}), [k]: { ...(G.save.games?.[k] ?? {}), v: G.save.games?.[k]?.v ?? 2, childFirst: first } };
        if (k === 'memory') G.save.games.memory = { v: 2, lo: { lv: 0, step: 1, dir: 0, wins: 0 }, won: 3, lost: 1, tied: 0, left: 0, childFirst: first };
        T.lastRule = null; // (memory: a rule sign due, as on a new page)
        const n0 = starts.length;
        T.palmUntil = 0; T.start(k); step(1 / 60);
        const s = T.root.querySelectorAll('.gstart'), f = s[0];
        const end = f ? [parseFloat(f.style.left), parseFloat(f.style.top)] : null, mine = badge(T.mine), theirs = badge(T.theirs);
        const row = { k, first, turn: T.turn, n: s.length, to: f?.dataset.to ?? null, fly: T.root.querySelectorAll('.gfly').length,
          fromMid: starts.length === n0 + 1 && near(starts[n0], mid()) && !near(starts[n0], mine) && !near(starts[n0], theirs),
          toHis: near(end, T.turn === 0 ? mine : theirs) && !near(end, T.turn === 0 ? theirs : mine) };
        step(0.42); // (the ring lands 0.45 s after the start: CSS .gstart's transition; the rule sign comes at memory.js RULE_IN)
        row.rule0 = !!T.root.querySelector('.grule');
        step(0.2);
        row.rule = !!T.root.querySelector('.grule');
        step(0.25); // (gone by table.js START_RING, 0.8 s)
        row.gone = !T.root.querySelector('.gstart');
        r.games.push(row);
        T.showMenu();
      }
    }
    // a game played together: none
    T.palmUntil = 0; T.start('jigsaw'); step(1 / 60);
    r.together = { kind: T.kind, n: T.root.querySelectorAll('.gstart, .gfly').length };
    T.showMenu();
    // back to the menu while it flies: gone
    T.palmUntil = 0; T.start('ttt'); step(1 / 60);
    const flying = !!T.root.querySelector('.gstart');
    T.showMenu();
    r.menu = { flying, clean: !T.root.querySelector('.gstart, .gfly') };
    T.root.append = append;
    rows.push(r);
    await L.close();
  }
  check('who begins, seen (#235): as memory, tic-tac-toe and connect four start, one ring comes from the middle of the board to whoever begins (him or the dinosaur), no "turn passed" ring; it is gone a second later; memory\'s rule sign comes only once it has landed',
    rows.length && rows.every((r) => !r.missing && r.games.length === 6 && r.games.every((x) => x.n === 1 && x.fromMid && x.toHis && x.to === String(x.turn) && x.turn === (x.first ? 0 : 1) && x.fly === 0 && x.gone && !x.rule0 && (x.k !== 'memory' || x.rule))),
    rows);
  check('…a game played together (the jigsaw) has no ring at its start, and back at the menu while it flies the ring goes',
    rows.length && rows.every((r) => !r.missing && r.together.kind === 'jigsaw' && r.together.n === 0 && r.menu.flying && r.menu.clean), rows.map((r) => ({ seed: r.seed, together: r.together, menu: r.menu })));
}
