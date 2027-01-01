// Memory at the games table (#157, the games lab): him against the dinosaur: the same cards, dealt once, never moved; the
// most pairs wins. The dinosaur plays at his rung (src/dino/memory-bot.js: it sees every card turned, his and its own,
// and forgets as a person does) and finds his level (src/dino/ladder.js, #189). The first rungs take turns (a pair does not
// play again, for both); from rung 2 a pair found is another go. Dinosaurs on the cards (his own first, in the outfits he
// gave them; the kinds he has not hatched are plain), 5 to 15 pairs as he gets good. A pair found: its name is said, and the cards go to the finder's pile beside the board (the
// piles grow into columns, so the bigger pile is the taller one); at the end his pairs are counted out loud. His turn the
// cards breathe (CSS); its turn its footprint comes onto each card it turns. Its feelings through the table's feel(): aha
// when it remembers a card, a gulp and nervous when its miss showed him a pair he just saw, eager in a close finish; his
// pair ooh (envy first on a streak); its miss oops, a grunt or a giggle in turn; its pair a hop. The table does the rest:
// whose turn, the badges and piles, the hint ladder, the end, the star, the menu. Its styles are the table's
// (css/style.css: .gcard). Moved here from scenes/table.js (#181): the same code, the same order of random draws.
import { t, dinoText } from '../../engine/i18n.js';
import * as MB from '../../dino/memory-bot.js';
import { LADDERS } from '../../dino/ladder.js';
import { el } from '../../ui/dom.js';

const LAD = LADDERS.memory;
/** The cards: `pairs` faces, each on two cards, shuffled once. */
export function deal(pairs, rnd) {
  const faces = [];
  for (let i = 0; i < pairs; i++) faces.push(i, i);
  for (let i = faces.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [faces[i], faces[j]] = [faces[j], faces[i]]; }
  return { faces, gone: faces.map(() => false), score: [0, 0] };
}
const over = (g) => g.gone.every(Boolean);
/** What the bot sees of the game: the faces, the cards gone, the turn, the grid's columns (a card's neighbours). */
const view = (g) => ({ faces: g.faces, gone: g.gone, turn: g.turnNo, cols: g.cols });

const copy = (src) => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return c; };
const SHOW_MISS = 1.6, SHOW_DINO_MISS = 2.0, SHOW_PAIR = 1.1; // seconds two turned cards stay up
// After a pair (owner, 31 Dec 2026: "it needs to be clear … whose turn it is and if you can go again"): at the take-turns
// rungs the swap sign shows on the finder's badge, then the turn passes (SWAP_WAIT s later: the ring flies, table.js _fly);
// from rung 2 the again sign, and it plays on AGAIN_WAIT s later (his turn is open at once). The lesson's sign is longer.
const SWAP_WAIT = 0.9, AGAIN_WAIT = 1.0;
const RULE_SEEN = 1.2; // s: the rule sign up this long counts as seen (not shown again while the rule stays the same)
const RULE_HOLD = 2.8; // s: the rule sign at a game's start (RULE_IN s in, 2.2 s on the board): its first move (its footprint) waits for it to go
const RULE_IN = 0.5; // s: the rule sign comes once the ring from the board's middle has landed on whoever begins (table.js _fly, #235)
const MAX_CARD = 140; // px: a desktop does not get a blown-up phone
// seconds its end shows at least (the winner's side, his pile counted out loud) before the menu, and longer while his
// pairs are counted (the table's END_T: the other games against the dinosaur show END_T − 1)
const END_T = 4.6;

/** His tap on card i (from its pointerdown, through T.tap: a palm turns none, #193). */
function tapCard(T, i) {
  const g = T.g;
  if (T.kind !== 'memory' || T.palm()) return;
  if (g.mixing) { T.nope(null); return; } // (the lesson's cards being mixed, #238: the boop and its paw, but no wiggle: it would throw a card of the heap back to its place)
  if (T.busy || T.turn !== 0 || g.gone[i] || T.g.up.includes(i)) { if (!g.gone[i]) T.nope(T.g.cards[i]); return; }
  T.idle = 0;
  // (the first games' hand, #196, #191: his turn of two cards is the move it teaches, counted when he turns the second
  // himself; his first one only ends the hand that showed it, the next one shows the second card)
  if (T.g.up.length === 1) T.game.coach?.done('card'); else T.game.coach?.hide('card');
  if (g.again && !g.up.length) T.game.coach?.done('gAgain'); // (his own first card of a go again: the lesson counts it)
  hisCard(T, i);
}

/** His card turns (his tap, or the friend's help: the ladder's last rung). */
function hisCard(T, i, friend = false) {
  T.placed(T.g.cards[i], friend); // (the card: a hint that showed it counts, #216; the friend's turn of it is not his step)
  T.g.again = false; // (his go again has started: the lesson's hand goes)
  if (T.g.up.length === 0 && T.actor?.mood) T.feel('calm'); // (his move: the mood ends)
  M.flip(T, i, true);
  T.g.up.push(i);
  T.actor && T.lookAt(T.g.cards[i]); // (it watches the card he turns)
  T.game.audio.sfx('tap', { gain: 0.6 });
  T.stepped();
  if (friend) T.g.friendTurn = true; // (a turn the friend's step was in: not his blunder)
  if (T.g.up.length === 2) { T.busy = true; M.settle(T, 0); }
}

function flip(T, i, on) {
  T.g.cards[i].classList.toggle('up', on);
  if (on) { T.g.seenAt[i] = T.g.turnNo; T.root?.querySelector('.grule')?.remove(); } // (a card turns: the game is on, the rule sign goes)
}

/**
 * A pair at the take-turns rungs (or the lesson's pair): the swap sign on the finder's badge, the board stops asking, and
 * SWAP_WAIT s later the turn passes (the ring flies); then `then` (its pair: "your turn!").
 */
function passing(T, who, then = null) {
  const g = T.g;
  T.sign(who, 'swap');
  T.root.classList.add('passing'); // (CSS: his cards stop breathing while the turn is about to go; _sides takes it off)
  T.after(SWAP_WAIT, () => { if (T.g !== g) return; T.turn = 1 - who; T.next(); then?.(); });
}

/**
 * Two cards up: the bot sees both (his blunders first, for the ladder: a pair he had seen face up in the last two turns,
 * or the endgame, missed); a pair goes to the finder's pile (who goes again: from rung 2), else they turn back and the
 * turn passes.
 */
function settle(T, who, silly = false) {
  const G = T.game, g = T.g, [a, b] = g.up, pair = g.faces[a] === g.faces[b];
  if (who === 0 && !g.friendTurn) { const q = MB.blunders(view(g), g.M, a, b); g.his.bl += q.n1x + q.n2; g.his.dec += q.n1xo + q.n2o; }
  g.friendTurn = false;
  for (const i of [a, b]) MB.look(g.M, i, g.faces[i], g.turnNo); // (every card turned, his and its own, with the turn)
  if (pair) { g.gone[a] = g.gone[b] = true; g.score[who]++; }
  const again = MB.again(g.rung, pair); // (the take-turns rungs: a pair does not play again)
  T.g.turnNo++;
  T.moveNo++; // (a pair is another go: each turn of two cards is a move)
  const danger = T.g.danger; T.g.danger = null;
  if (pair) {
    const [sp] = T.g.cardPics[T.g.faces[a]];
    T.after(SHOW_PAIR * 0.3, () => {
      G.audio.sfx('chime'); G.speech.say(dinoText(sp).say);
      T.lookAtHim(); // (its pair too: "did you see?")
      if (who === 1) { T.feel('hop'); return; }
      // his pair: impressed, not a full cheer for every pair (it cheered five times in a row as it lost: emotions review);
      // a short "aww" face first when he scores again and again or leads by two
      T.g.hisRun = (T.g.hisRun ?? 0) + 1;
      T.feel(T.g.hisRun >= 2 || T.g.score[0] - T.g.score[1] >= 2 ? 'envy' : 'ooh');
    });
    T.after(SHOW_PAIR, () => {
      T.toPile(who, T.g.cards[a]); T.toPile(who, T.g.cards[b]); T.g.up = [];
      if (over(T.g)) { T.after(0.8, () => T.finish()); return; }
      if (!again) { // (take turns: the turn passes, as after a miss; the swap sign first, so the pair is seen to pass it)
        passing(T, who, () => { if (T.turn === 0) T.sayAfter(t('your_turn'), () => T.g === g && T.turn === 0 && !g.up.length); }); // (its pair: "your turn!")
        return;
      }
      // a pair is another go: the again sign on the finder's badge. His: "again!" (every time while he is learning it,
      // then the first of a game), and his first go-agains are the lesson (coach skill gAgain: the sign bigger and longer,
      // the hand on a card). Its own: the sign only (a spoken "again!" in its turn asked him to tap: the review of #234)
      const lesson = who === 0 && !T.game.coach?.learned('gAgain');
      T.sign(who, 'again', lesson);
      T.busy = who === 1; // (he goes again: his turn is open; it goes again: it plays on)
      if (who === 1) T.after(AGAIN_WAIT, () => dinoCards(T));
      else {
        g.again = true; T.sides(0); T.lookAtHim();
        if (lesson || !g.saidAgain) T.sayAfter(t('go_again'), () => T.g === g && !!g.again, undefined, () => { g.saidAgain = true; }); // (dropped once he turns a card: then not said, and the next go again says it)
      }
    });
  } else {
    // its miss: "uh-oh", a grunt or a giggle in turn (the same grunt every time, nothing to see: emotions review)
    if (who === 1) {
      // its miss showed him a pair he saw a moment ago (the partner face up in the last 3 turns: a toddler remembers that
      // much): a gulp, and nervous on his turn, its eyes on the card it just showed; else "uh-oh", a grunt or a giggle in turn
      // (T.missN: kept on the table, so the three go round across his games, as they did)
      const x = [a, b].find((c) => { const p = T.g.faces.findIndex((f, j) => f === T.g.faces[c] && j !== c && j !== a && j !== b && !T.g.gone[j]); return p >= 0 && T.g.seenAt[p] >= T.g.turnNo - 3; });
      if (x != null) { T.g.danger = { card: x }; T.feel('gave', T.g.cards[x], 0.5); }
      else { const n = (T.missN = (T.missN ?? 0) + 1) % 3; T.feel(silly || n === 2 ? 'giggle' : n === 1 ? 'oops' : 'hmpf', null, 0.5); }
    } else { T.g.hisRun = 0; T.feel(danger ? 'phew' : 'tilt', null, 0.4); } // (his miss: a curious look; the pair it gave away and he missed: phew)
    T.after(who === 1 ? SHOW_DINO_MISS : SHOW_MISS, () => {
      M.flip(T, a, false); M.flip(T, b, false); T.g.up = [];
      G.audio.sfx('pop', { gain: 0.4 });
      T.turn = 1 - who;
      T.after(0.35, () => T.next());
    });
  }
}

/** Its turn: two cards (memory-bot.js at his rung: its second as if it had just seen the first), its footprint on each. */
function dinoCards(T) {
  if (!T.root || T.kind !== 'memory' || !T.actor) return;
  const g = T.g;
  if (g.ruleUntil && T.game.time < g.ruleUntil) { T.after(g.ruleUntil - T.game.time, () => dinoCards(T)); return; } // (the rule sign over the board's middle: its first cards wait for it to go)
  if (g.demo) { g.demo = false; demoCards(T); return; } // (his first game: it shows a pair, #191)
  const [a, b] = M.think(view(g), g.M, g.rung, T.rnd);
  T.lookAt(T.g.cards[a]); // (its "hmm" is the thinking face's, at the start of its turn)
  T.point(T.g.cards[a], () => {
    M.flip(T, a, true); T.game.audio.sfx('tap', { gain: 0.5 });
    const silly = T.g.seenAt[b] >= T.g.turnNo - 2; // (it giggles at itself only when it just saw that card: late in a game every card has been seen once)
    const knew = g.faces[b] === g.faces[a] && g.M.face[b] === g.faces[a]; // (a pair whose card it had seen: it remembered)
    if (knew) T.feel('aha'); // ("aha, I remember!": then it turns the partner briskly; a guess takes a moment longer)
    T.after(knew ? 0.75 : 1.0, () => { T.lookAt(T.g.cards[b]); T.point(T.g.cards[b], () => { M.flip(T, b, true); T.game.audio.sfx('tap', { gain: 0.5 }); T.g.up = [a, b]; M.settle(T, 1, silly); }); });
  });
}

/**
 * His first game of memory in his park (#191, notes/games/pt3/release.md 3): the dinosaur goes first and turns a pair,
 * slowly (its footprint stays on each card longer, a pause between them), so he sees what a pair does before his own
 * first turn: the name is said, then the cards are mixed and the real game starts (restart). No dice: the pair nearest
 * the middle.
 */
function demoCards(T) {
  const g = T.g, n = g.cards.length, mid = (n - 1) / 2;
  const free = g.faces.map((_, i) => i).filter((i) => !g.gone[i]);
  const a = free.reduce((m, i) => (Math.abs(i - mid) < Math.abs(m - mid) ? i : m), free[0]);
  const b = g.faces.findIndex((f, j) => j !== a && f === g.faces[a] && !g.gone[j]);
  if (a == null || b < 0) { dinoCards(T); return; }
  T.lookAt(g.cards[a]);
  T.point(g.cards[a], () => {
    if (T.g !== g) return;
    M.flip(T, a, true); T.game.audio.sfx('tap', { gain: 0.5 });
    T.after(1.4, () => {
      if (T.g !== g) return;
      T.lookAt(g.cards[b]);
      T.point(g.cards[b], () => { if (T.g !== g) return; M.flip(T, b, true); T.game.audio.sfx('tap', { gain: 0.5 }); g.up = [a, b]; restart(T, a, b); }, DEMO_HOLD);
    });
  }, DEMO_HOLD);
}
const DEMO_HOLD = 1.3; // s: its footprint on a card of the first game's pair (its usual turn: 0.6)

/**
 * The lesson's pair (demoCards), then the real game (owner, 1 Jan 2027, #238: a pair that shrank away, no one's, read as
 * a bug, "make it more clear it is a tutorial, e.g. reshuffle and restart"). Its name is said; the pair turns back; every
 * card slides to the middle of the board, they are mixed (new places for all: no one knows a card, no one has a point)
 * and dealt out again; then the game begins as any game does, with his turn: the ring from the board's middle to his
 * badge (table.js _fly, #235), and the rule sign as a game's start shows it (ruleSign). Nobody's turn while the cards are
 * mixed: no badge lit, no card breathing, a tap gets the boop and its paw (never a wiggle). He began the real game, so the next one is the dinosaur's to
 * start (turn and turn about: endGame turns childFirst). A pair that counted gave the dinosaur a lead before he had
 * played (the owner's answer 3: "early on it must be obvious he can win").
 */
function restart(T, a, b) {
  const G = T.game, g = T.g, [sp] = g.cardPics[g.faces[a]];
  const live = () => T.g === g && T.kind === 'memory' && !!T.root;
  g.turnNo++; T.moveNo++;
  T.after(SHOW_PAIR * 0.3, () => { if (!live()) return; G.audio.sfx('chime'); G.speech.say(dinoText(sp).say); T.lookAtHim(); });
  T.after(LESSON_UP, () => {
    if (!live()) return;
    M.flip(T, a, false); M.flip(T, b, false); g.up = [];
    G.audio.sfx('pop', { gain: 0.4 });
    T.sides(null); // (nobody's turn while the cards are mixed)
    g.mixing = true;
    T.after(0.5, () => {
      if (!live()) return;
      g.heap = true; heap(T); // (to the middle, in a loose heap)
      G.audio.sfx('whoosh', { gain: 0.5 });
      T.after(0.45, () => {
        if (!live()) return;
        const d = deal(g.faces.length / 2, T.rnd); // (mixed: a new deal of the same cards)
        g.faces = d.faces; g.gone = d.gone; g.score = d.score;
        g.seenAt = g.faces.map(() => -9); g.M = MB.mind(g.faces.length); g.danger = null; g.hisRun = 0; g.howEl = null;
        g.cards.forEach((c, i) => { dress(T, c, g.faces[i]); c.classList.remove('mix'); void c.offsetWidth; c.classList.add('mix'); });
        G.audio.sfx('flutter', { gain: 0.6 });
        T.after(MIX_T, () => {
          if (!live()) return;
          g.heap = false; for (const c of g.cards) { c.classList.remove('mix'); c.style.transform = ''; } // (dealt out again, each to its place)
          G.audio.sfx('whoosh', { gain: 0.4 });
          T.after(0.5, () => {
            if (!live()) return;
            g.mixing = false; g.lesson = false; // (his taps count for the level's signs again: table.js _tapSig)
            if (T.rec) T.rec.childFirst = true; // (he begins the real game: endGame turns it, the next is the dinosaur's)
            T.turn = 0; T.next(); // (a game starts: the ring from the board's middle to him)
            ruleSign(T, g);
          });
        });
      });
    });
  });
}
/** The lesson's heap: each card slid from its place to the board's middle, a little turned (by its place, not the game's dice); again after a layout (a turned screen). */
function heap(T) {
  const g = T.g, bs = T.board.style, cx = (parseFloat(bs.width) || 0) / 2, cy = (parseFloat(bs.height) || 0) / 2;
  g.cards.forEach((c, i) => {
    const s = c.style, x = (parseFloat(s.left) || 0) + (parseFloat(s.width) || 0) / 2, y = (parseFloat(s.top) || 0) + (parseFloat(s.height) || 0) / 2;
    s.transform = `translate(${(cx - x).toFixed(1)}px, ${(cy - y).toFixed(1)}px) rotate(${((i * 37) % 17) - 8}deg)`;
  });
}
const LESSON_UP = 1.9; // s: the lesson's pair stays face up (its name said) before the cards are mixed
const MIX_T = 0.6; // s: the heap in the middle jiggles (CSS .gcard.mix)

/** A card's face: the friend picture of face f, in what he dressed it in (owner, 28 Dec 2026). */
function dress(T, c, f, g = T.g) {
  const [sp, seed, st, wear] = g.cardPics[f];
  c.querySelector('.front').replaceChildren(copy(T.game.icons.dino(sp, seed, st, false, wear)));
}

/**
 * The rule of this game, big on the board as it starts: the first memory game since the page opened, and whenever it
 * changed (the jump to "a pair is another go" at rung 2, or back; owner, 31 Dec 2026). In the lesson's first game it
 * comes at the real game's start, once the cards are mixed (restart), not over its slow pair. Its first cards wait
 * until the sign has gone (RULE_HOLD: it covered the board's middle), and his first card takes it away (the review of #234).
 */
function ruleSign(T, g) {
  const rule = MB.again(g.rung, true) ? 'again' : 'swap';
  if (T.lastRule === rule) return;
  g.ruleUntil = T.game.time + RULE_HOLD;
  // (seen once it stayed up RULE_SEEN s: a child who taps at once, or leaves, gets it again next game; the review)
  T.after(RULE_IN, () => { if (T.g === g && !g.up.length && !g.gone.some(Boolean)) { T.rule(rule); T.after(RULE_SEEN, () => { if (T.g === g && T.root?.querySelector('.grule')) T.lastRule = rule; }); } });
}

const M = {
  id: 'memory',
  turns: true,
  clean: (raw) => LAD.clean(raw),
  /** Its looks give its squares away (nervous, eager) on the lower rungs only (ladder.js TELL). */
  tells: (rung) => LAD.tells(rung),
  /** His level (ladder.js): the rung it played at, his blunders, most of the pairs his (a clean win climbs a rung more). */
  endGame: (m, r, o, T) => LAD.end(m, { r, left: o.left, hold: o.hold, ...T.g?.his, big: !!T.g?.score && T.g.score[0] >= 0.7 * (T.g.faces.length / 2) }, T.g?.rung ?? LAD.rung(m), Date.now()),

  /** Its picture in the menu: a card face down and one face up with the friend at the table on it. */
  pic(T) {
    const c = document.createElement('canvas'); c.width = c.height = 192;
    const g = c.getContext('2d'), I = T.game.icons;
    const card = (x, y, r, up) => {
      g.save(); g.translate(x, y); g.rotate(r);
      g.fillStyle = up ? '#fffaf0' : '#3f9e5a'; g.strokeStyle = '#fff'; g.lineWidth = 7;
      g.beginPath(); g.roundRect(-40, -54, 80, 108, 12); g.fill(); g.stroke();
      if (up) { const a = T.actor; g.drawImage(I.dino(a.data.sp, a.data.seed, a.stage), -38, -38, 76, 76); }
      else { g.fillStyle = '#ffffff66'; g.beginPath(); g.arc(0, 0, 18, 0, Math.PI * 2); g.fill(); }
      g.restore();
    };
    card(62, 100, -0.18, false); card(124, 92, 0.15, true);
    return c;
  },

  /** The deal (his rung's pairs) and the cards: his own dinosaurs first, the one at the table first (15 pairs need 15 kinds: there are 16). */
  start(T, rec) {
    // (his first game in his park, #191: it goes first and shows a pair, demoCards, then the cards are mixed and the
    // real game starts with his turn, restart. Not when he knows the game: the hand learned on another tablet, or memory
    // played in the lab days)
    const G = T.game, rung = LAD.rung(rec), demo = !!T.teach && !(rec.won + rec.lost + rec.tied + rec.left) && !G.coach?.learned('card');
    const pairs = MB.MEM_RUNGS[rung].pairs;
    const g = deal(pairs, T.rnd);
    g.rung = rung; g.M = MB.mind(g.faces.length); g.his = { bl: 0, dec: 0 }; g.cols = MB.colsFor(g.faces.length); // (its mind; his blunders for the ladder; the grid's columns, set by the layout)
    g.seenAt = g.faces.map(() => -9);
    g.cardPics = T.pics(pairs);
    g.cards = g.faces.map((f, i) => {
      const c = el('div', 'gcard');
      c.dataset.i = i;
      const inner = el('div', 'in'), back = el('div', 'back'), front = el('div', 'front');
      inner.append(back, front); c.append(inner);
      c.addEventListener('pointerdown', (e) => { e.preventDefault(); T.tap(e, () => tapCard(T, i)); }); // (a palm turns none: #193)
      T.board.append(c);
      return c;
    });
    g.cards.forEach((c, i) => dress(T, c, g.faces[i], g));
    g.up = []; // (the cards face up now: two at most)
    g.turnNo = 0; g.hisRun = 0; g.danger = null; // (turns of two cards; his pairs in a row; the pair its miss gave away)
    if (demo) { rec.childFirst = false; g.demo = g.lesson = true; } // (the dinosaur shows a pair first: restart gives him the real game's start; lesson: his taps meanwhile are no signs, table.js _tapSig)
    else ruleSign(T, g);
    return g;
  },

  /** The grid that gives the biggest cards (5 to 15 pairs; on a phone about 50 px wide at 15); the piles' cards from it. */
  layout(T, bw, bh) {
    const n = T.g.cards.length, gap = Math.max(6, Math.min(bw, bh) * 0.018);
    let best = null;
    for (let cols = 2; cols <= n; cols++) {
      const rows = Math.ceil(n / cols), cw = Math.min((bw - gap * (cols - 1)) / cols, (bh - gap * (rows - 1)) / rows / 1.3, MAX_CARD);
      if (!best || cw > best.cw + 0.5) best = { cols, rows, cw };
    }
    const { cols, rows, cw } = best, ch = cw * 1.3, y0c = (bh - rows * ch - (rows - 1) * gap) / 2;
    T.g.cols = cols; // (the bot's neighbours of a card: the grid he sees)
    T.g.cards.forEach((c, i) => {
      if (c.parentNode !== T.board) return;
      const row = Math.floor(i / cols), inRow = row < rows - 1 ? cols : n - cols * (rows - 1); // (a short last row is centred)
      const xrow = (bw - inRow * cw - (inRow - 1) * gap) / 2;
      Object.assign(c.style, { left: `${xrow + (i % cols) * (cw + gap)}px`, top: `${y0c + row * (ch + gap)}px`, width: `${cw}px`, height: `${ch}px` });
    });
    if (T.g.heap) heap(T); // (the lesson's heap, a turned screen under it: to the new middle)
    T.pileSize(cw, n); // (the piles' cards: small enough that a whole game's worth fits the side's width)
  },

  dinoTurn: dinoCards,
  /** Its turn starting: the cards it may glance at first (it weighs them up). */
  glance: (T) => T.g.cards.filter((_, i) => !T.g.gone[i]),
  /** His turn: a close finish (two pairs or fewer left, the score within one): eager, both of them on the edge of their seats. */
  hisTurn(T) { if (!T.actor?.mood && T.g.gone.filter((x) => !x).length <= 4 && Math.abs(T.g.score[0] - T.g.score[1]) <= 1) T.feel('eager'); },

  /**
   * The first games (#196, #191): on his turn the coach's hand shows his one move, a turn of two cards: 3 s into his turn
   * it taps a face-down card in the middle of the board, and once he has turned one, at once another (never the partner
   * of the one up: the hand teaches the move, not the answer, #211). Learned after his first two turns done himself (coach
   * skill 'card'; the friend's help does not count). The hand goes when his turn does, and while the hint ladder is on.
   * His go again (a pair from rung 2: `g.again`, until his next card) has a lesson of its own (coach skill gAgain, owner
   * 31 Dec 2026: the rule changes at rung 2): at once, the hand taps a card, "your turn again"; learned after two.
   */
  how(T) {
    const C = T.game.coach, g = T.g, lesson = !!g.again && !!C && !C.learned('gAgain'), k = lesson ? 'gAgain' : 'card';
    if (!C) return;
    if (!lesson && C.cur?.skill === 'gAgain') C.hide('gAgain');
    if (C.learned(k)) return;
    if (T.turn !== 0 || T.busy || T.root.dataset.phase === 'end' || T.lad?.on) { if (C.cur?.skill === k) C.hide(k); return; } // (the hint ladder on: its hints alone, one thing pointing at a time)
    const up = g.up.length, mate = (i) => up && i !== g.up[0] && g.faces[i] === g.faces[g.up[0]];
    const ok = (c) => c?.isConnected && !g.gone[+c.dataset.i] && !g.up.includes(+c.dataset.i) && !mate(+c.dataset.i);
    if (!ok(g.howEl)) {
      const all = g.cards.filter((_, i) => !g.gone[i] && !g.up.includes(i)), list = all.filter((c) => !mate(+c.dataset.i));
      const pool = list.length ? list : all;
      g.howEl = pool[Math.floor(pool.length / 2)] ?? null;
    }
    if (!g.howEl) return;
    // (his go again: a key a pair, the skill's own gaps, at once; else a key a turn and card: his first card 3 s into his
    // turn, the skill's first gap; his second as the next step of the move)
    // (the go again's hand is the next step of his move, the pair just found: 0.6 s after the last hand, not the 3 s
    // between two cues, and nothing new holds it back)
    if (lesson) C._want(k, { key: `gAgain:${g.turnNo}`, at: { el: g.howEl, dy: 0.4 }, gesture: 'tap', prio: 95, move: true, when: () => !T.lad?.on && !!T.g?.again });
    else C._want(k, { key: `card:${g.turnNo}:${up}`, at: { el: g.howEl, dy: 0.4 }, gesture: 'tap', prio: 90, when: () => !T.lad?.on, ...(up ? { move: true, gaps: [0.8, 4, 8, 12, 16] } : {}) }); // (its finger well on it)
  },

  /** The score so far (1 he leads or won, −1 it, 0 even): a game he leaves while behind counts as a loss (ladder.js). */
  result: (T) => Math.sign(T.g.score[0] - T.g.score[1]),
  over: (T) => !!T.g && over(T.g), // (its result is the score so far: whether every pair is taken, the table's ✕ before its end)
  share: (T) => T.g.gone.filter(Boolean).length / T.g.gone.length, // (the pairs taken: most of it played, then left, is a try for a wish: skill.js triedWish)

  /**
   * The hint ladder (#192): a card to turn, the same one all the way up; with one card up, its partner (another card would
   * be a sure miss, and the last rung turns the partner: the second review of #192).
   */
  nudge(T) {
    const L = T.lad, g = T.g;
    const ok = (c) => c?.isConnected && !g.gone[+c.dataset.i] && !T.g.up.includes(+c.dataset.i);
    if (T.g.up.length === 1) {
      const a = T.g.up[0], b = g.faces.findIndex((f, j) => j !== a && f === g.faces[a] && !g.gone[j]);
      if (b >= 0) return T.g.cards[b];
    }
    if (ok(L.el)) return L.el;
    const list = T.g.cards.filter((_, i) => !g.gone[i] && !T.g.up.includes(i));
    return list[Math.floor(T.rnd() * list.length)] ?? null;
  },

  /** The ladder's last rung: its footprint comes onto the card it showed, then its partner, and the pair turns for him. */
  help(T) {
    if (T.busy || T.turn !== 0 || !T.g) return false;
    const g = T.g, still = () => T.g === g && T.root && T.root.dataset.phase !== 'end';
    const free = g.faces.map((_, i) => i).filter((i) => !g.gone[i] && !T.g.up.includes(i)), el0 = T.lad.el && +T.lad.el.dataset.i;
    const a = T.g.up[0] ?? (free.includes(el0) ? el0 : free[Math.floor(T.rnd() * free.length)]);
    if (a == null) return false;
    const b = g.faces.findIndex((f, j) => j !== a && f === g.faces[a] && !g.gone[j]);
    if (b < 0) return false;
    T.busy = true; // (his taps meanwhile wiggle: the friend's footprint is on its way)
    const second = () => { if (!still()) return; T.lookAt(T.g.cards[b]); T.point(T.g.cards[b], () => { if (!still()) return; T.busy = false; hisCard(T, b, true); }); };
    if (T.g.up.length) second();
    else { T.lookAt(T.g.cards[a]); T.point(T.g.cards[a], () => { if (!still()) return; T.busy = false; hisCard(T, a, true); T.busy = true; T.after(0.5, second); }); }
    return true;
  },

  /** The end: his pairs, one by one, out loud (the clips of the catch game), each pair in his pile bobbing as it is counted. */
  end(T) {
    const G = T.game, piled = [...T.mine.querySelectorAll('.pile .gcard')];
    for (let n = 1; n <= T.g.score[0]; n++) T.after(0.5 + n * 0.75, () => { G.speech.say(t('n' + (((n - 1) % 10) + 1)), { rate: 1 }); for (const c of piled.slice((n - 1) * 2, n * 2)) { c.classList.remove('count'); void c.offsetWidth; c.classList.add('count'); } });
    return 0;
  },
  endT: (T) => Math.max(END_T, 1.4 + T.g.score[0] * 0.75),

  state: (T) => ({ faces: [...T.g.faces], gone: [...T.g.gone], score: [...T.g.score], rung: T.g.rung, pairs: T.g.faces.length / 2, his: { ...T.g.his } }),

  // (its steps are called through this object, so a test can watch or script them: tools/sim/memory-play.test.mjs)
  flip,
  settle,
  think: (g, mind, rung, rnd) => MB.choose(g, mind, rung, rnd),
};

export default M;
