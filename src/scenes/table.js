// The games table (#157, a LAB: only in a test slot with save.labs ['games'], see Game.labOn). A scene of its own, like
// the binoculars: the park's buttons go, the dinosaur he plays with sits at the top of the screen, a table with the game
// fills the bottom. Two ways in, to try which fits (owner, 27 Dec 2026: "I'm still leaning toward a complete separate
// scene since I'm afraid it getting crowded"): a picture in the close-up's play pocket (that dinosaur plays), and a
// button in the park beside the binoculars (he picks who plays at the table). At the table: the games as pictures, a
// tap starts one. Two games, real rules, a real winner; the dinosaur goes easy and finds his level (dino/opponent.js).
//   - memory: his own dinosaurs on the cards, 3 to 6 pairs; a pair found is another go; the piles at the sides.
//   - tic-tac-toe: his apples, its footprints.
// The red ✕ leaves (back to the close-up or the park). Nothing to read; nothing asked of him in the park meanwhile
// (the mode is not 'play': no wishes, no presents land, no games of their own).
import * as THREE from '../three.js';
import { svgIcon } from '../ui/icons.js';
import * as O from '../dino/opponent.js';

const V3 = THREE.Vector3;
const GAMES = ['memory', 'ttt'];
const MENU_IDLE = 30; // seconds untouched at the table's menu: back to where he came from
const NUDGE = 20, SWEEP = 45; // his turn untouched: a card wiggles; then the game is put away (no result)
const SHOW_MISS = 1.6, SHOW_DINO_MISS = 2.0, SHOW_PAIR = 0.9; // seconds two turned cards stay up

const el = (tag, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const copy = (src) => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return c; };

export class Table {
  constructor(game) {
    this.game = game;
    this.actor = null; this.via = null; this.kind = null; this.g = null;
    this.idle = 0; this.waits = []; this.fingers = new Set();
    this.rnd = Math.random;
  }

  get active() { return !!this.root; }

  // ------------------------------------------------------------------ open, close
  /** via: 'visit' (from the close-up, with its dinosaur) or 'park' (the button: he picks who plays). */
  open(actor, via) {
    const G = this.game;
    this.via = via; this.idle = 0;
    this.root = el('div', 'gtable');
    this.root.dataset.via = via;
    this.board = el('div', 'gboard');
    this.mine = el('div', 'gside me'); this.theirs = el('div', 'gside it');
    this.mine.append(el('div', 'who', svgIcon('hand')), el('div', 'pile'));
    this.theirs.append(el('div', 'who'), el('div', 'pile'));
    this.menu = el('div', 'gmenu');
    this.marker = el('div', 'gmark', svgIcon('paw'));
    this.root.append(this.mine, this.board, this.theirs, this.menu, this.marker);
    // fingers: the first touch on a card wins; a second finger down at the same time (a palm) does nothing
    this.root.addEventListener('pointerdown', (e) => { this.fingers.add(e.pointerId); this.idle = 0; G.idle = 0; }, true);
    const up = (e) => this.fingers.delete(e.pointerId);
    this.root.addEventListener('pointerup', up, true); this.root.addEventListener('pointercancel', up, true);
    G.hud.root.append(this.root);
    this._resize = () => this.layout();
    addEventListener('resize', this._resize);
    if (actor) this.seat(actor); else this.showMenu();
  }

  /** The dinosaur he plays with sits down across the table. */
  seat(a) {
    const G = this.game;
    if (this.actor && this.actor !== a) this._release(this.actor);
    this.actor = a;
    a.stop(); a.setState('idle'); a.idleFor = 1.5;
    if (a.emote) { a.emote.end?.(a); a.emote = null; }
    a.emoteQueue.length = 0;
    a.frozen = true;
    G.select(a, true); G.ringT = 0;
    this.frame();
    G.dismissAudience(); G.gatherAudience(a);
    a.lookTarget = G.camera.position; a.lookTime = 1e9;
    a.play('wave', true);
    const who = this.theirs.querySelector('.who');
    who.innerHTML = ''; who.append(copy(G.icons.dino(a.data.sp, a.data.seed, a.stage)));
    this.showMenu();
  }

  _release(a) { a.frozen = false; a.lookTime = 1; a.setState('idle'); a.idleFor = 1.2; a.askT = Math.max(a.askT ?? 0, 4); }

  close() {
    if (!this.root) return;
    this._leaveGame();
    if (this.actor) this._release(this.actor);
    removeEventListener('resize', this._resize);
    this.root.remove();
    this.root = null; this.actor = null; this.g = null; this.kind = null; this.waits = [];
  }

  /** Point the camera: the dinosaur in the top part of the screen, its feet just above the table. */
  frame() {
    const a = this.actor, G = this.game, W = G.world;
    if (!a) return;
    const s = a.model.scale, h = a.model.dims.height * s, L = a.model.dims.length * s;
    const aspect = W.view ? W.view.width / W.view.height : G.camera.aspect;
    const vf = Math.tan((W.baseFov * Math.PI) / 360), hf = vf * aspect;
    const hh = Math.min(h, L * 0.6 + 0.4); // (a long neck does not count in full, as in the close-up)
    const c = (this._cam ??= new THREE.PerspectiveCamera());
    c.fov = W.baseFov; c.aspect = aspect; c.updateProjectionMatrix();
    const top = new V3(a.pos.x, h * 1.05, a.pos.z), feet = new V3(a.pos.x, 0, a.pos.z), pos = new V3(), look = new V3();
    const yOf = (p) => (1 - p.clone().project(c).y) / 2;
    let d = Math.max((L * 0.7) / hf, (hh * 1.35) / (vf * 0.9), 3);
    for (let k = 0; k < 14; k++) {
      // the look point's height is searched so the feet stand at 45 % from the top (the table starts at 50 %)
      let lo = -d, hi = h + d;
      for (let i = 0; i < 24; i++) {
        const y = (lo + hi) / 2;
        look.set(a.pos.x, y, a.pos.z); pos.set(a.pos.x + d * 0.1, Math.max(0.9, hh * 0.75), a.pos.z + d);
        c.position.copy(pos); c.lookAt(look); c.updateMatrixWorld();
        if (yOf(feet) > 0.45) hi = y; else lo = y; // (looking higher moves the picture down)
      }
      if (yOf(top) > 0.05) break;
      d *= 1.1; // its head is cut off: a step back
    }
    W.focus(pos.clone(), look.clone(), () => { if (this.actor === a && !a.removed) this.frame(); }, 'table');
    a.faceTo = Math.atan2(pos.x - a.pos.x, pos.z - a.pos.z);
    G.zone = { owner: a, a: a.pos, b: new V3(pos.x, 0, pos.z), r: 0.9 + a.sepR };
  }

  // ------------------------------------------------------------------ the menu
  /** The table between games: who plays (from the park button), and a picture of each game. */
  showMenu(last = null) {
    const G = this.game;
    this.kind = null; this.g = null; this.idle = 0;
    this.board.innerHTML = ''; this.root.dataset.phase = 'menu';
    this._sides(null);
    this.menu.innerHTML = '';
    if (this.via === 'park') {
      const row = el('div', 'gfaces');
      for (const a of G.actors.filter((x) => !x.removed && !x.asleep && x.data.area === G.save.area)) {
        const f = el('button', `gface${a === this.actor ? ' cur' : ''}`);
        f.dataset.id = a.data.id;
        f.append(copy(G.icons.dino(a.data.sp, a.data.seed, a.stage)));
        f.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.fingers.size > 1 || a === this.actor) return; G.audio.sfx('pop'); this.seat(a); });
        row.append(f);
      }
      this.menu.append(row);
    }
    if (this.actor) {
      const row = el('div', 'ggames');
      for (const k of last ? [last, ...GAMES.filter((x) => x !== last)] : GAMES) {
        const b = el('button', `ggame${k === last ? ' again' : ''}`);
        b.dataset.game = k;
        b.append(this._gamePic(k));
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.fingers.size > 1) return; G.audio.sfx('pop'); this.start(k); });
        row.append(b);
      }
      this.menu.append(row);
    }
    this.layout();
  }

  /** The table's own picture (the park's button, the close-up's pocket): a card and a little grid. */
  menuPic() {
    const c = document.createElement('canvas'); c.width = c.height = 192;
    const g = c.getContext('2d');
    g.save(); g.translate(70, 96); g.rotate(-0.16);
    g.fillStyle = '#3f9e5a'; g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.roundRect(-44, -60, 88, 120, 14); g.fill(); g.stroke();
    g.fillStyle = '#ffffff77'; g.beginPath(); g.arc(0, 0, 20, 0, Math.PI * 2); g.fill(); g.restore();
    g.strokeStyle = '#fff'; g.lineWidth = 8; g.lineCap = 'round';
    for (const v of [0, 1]) { const x = 112 + 22 + v * 22; g.beginPath(); g.moveTo(x, 70); g.lineTo(x, 166); g.stroke(); const y = 70 + 32 + v * 32; g.beginPath(); g.moveTo(112, y); g.lineTo(180, y); g.stroke(); }
    g.drawImage(this.game.icons.item('fruit'), 112, 70, 28, 28);
    return c;
  }

  _gamePic(k) {
    const c = document.createElement('canvas'); c.width = c.height = 192;
    const g = c.getContext('2d'), I = this.game.icons;
    const card = (x, y, r, up) => {
      g.save(); g.translate(x, y); g.rotate(r);
      g.fillStyle = up ? '#fffaf0' : '#3f9e5a'; g.strokeStyle = '#fff'; g.lineWidth = 7;
      g.beginPath(); g.roundRect(-40, -54, 80, 108, 12); g.fill(); g.stroke();
      if (up) { const a = this.actor; g.drawImage(I.dino(a.data.sp, a.data.seed, a.stage), -38, -38, 76, 76); }
      else { g.fillStyle = '#ffffff66'; g.beginPath(); g.arc(0, 0, 18, 0, Math.PI * 2); g.fill(); }
      g.restore();
    };
    if (k === 'memory') { card(62, 100, -0.18, false); card(124, 92, 0.15, true); }
    else {
      g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round';
      for (const v of [70, 122]) { g.beginPath(); g.moveTo(v, 22); g.lineTo(v, 170); g.stroke(); g.beginPath(); g.moveTo(22, v); g.lineTo(170, v); g.stroke(); }
      g.drawImage(I.item('fruit'), 22, 22, 46, 46);
      g.drawImage(I.item('fruit'), 124, 124, 46, 46);
      g.fillStyle = '#ffb347';
      for (const [x, y] of [[96, 96], [146, 44]]) { g.beginPath(); g.ellipse(x, y + 6, 15, 12, 0, 0, Math.PI * 2); g.fill(); for (const dx of [-12, 0, 12]) { g.beginPath(); g.arc(x + dx, y - 12, 6, 0, Math.PI * 2); g.fill(); } }
    }
    return c;
  }

  // ------------------------------------------------------------------ a game
  _rec(k) {
    const S = this.game.save;
    S.games = S.games && typeof S.games === 'object' ? S.games : {};
    return (S.games[k] = k === 'memory' ? O.cleanMem(S.games[k]) : O.cleanTtt(S.games[k]));
  }

  start(k) {
    if (!this.actor) return;
    const G = this.game, m = this._rec(k), s = O.playSkill(m);
    this.kind = k; this.idle = 0; this.waits = []; this.busy = false;
    this.menu.innerHTML = ''; this.board.innerHTML = '';
    this.root.dataset.phase = k;
    for (const p of this.root.querySelectorAll('.pile')) p.innerHTML = '';
    if (k === 'memory') {
      this.g = O.deal(m.pairs, this.rnd, s);
      // the pictures: his own dinosaurs first (one of each kind), then others
      const mine = [], seen = new Set();
      for (const d of [...G.save.dinos].sort((x, y) => (x.id === this.actor.data.id ? -1 : y.id === this.actor.data.id ? 1 : 0))) if (!seen.has(d.sp)) { seen.add(d.sp); mine.push([d.sp, d.seed, this.game.actors.find((a) => a.data === d)?.stage ?? 2]); }
      for (const sp of ['trex', 'triceratops', 'stegosaurus', 'brachiosaurus', 'ankylosaurus', 'parasaurolophus', 'velociraptor', 'spinosaurus']) if (!seen.has(sp)) { seen.add(sp); mine.push([sp, 1, 2]); }
      this.pics = mine.slice(0, m.pairs);
      this.cards = this.g.faces.map((f, i) => {
        const c = el('div', 'gcard');
        c.dataset.i = i;
        const inner = el('div', 'in'), back = el('div', 'back'), front = el('div', 'front');
        const [sp, seed, st] = this.pics[f];
        front.append(copy(G.icons.dino(sp, seed, st)));
        inner.append(back, front); c.append(inner);
        c.addEventListener('pointerdown', (e) => { e.preventDefault(); this._tapCard(i); });
        this.board.append(c);
        return c;
      });
      this.up = [];
    } else {
      this.g = { b: Array(9).fill(null), s };
      this.cells = this.g.b.map((_, i) => {
        const c = el('div', 'gcell'); c.dataset.i = i;
        c.addEventListener('pointerdown', (e) => { e.preventDefault(); this._tapCell(i); });
        this.board.append(c);
        return c;
      });
    }
    this.turn = m.childFirst ? 0 : 1;
    this.layout();
    G.audio.sfx('whoosh');
    this._next();
  }

  /** Whose turn: his (the table waits for a finger) or the dinosaur's (it plays after a moment). */
  _next() {
    this._sides(this.turn);
    this.busy = this.turn === 1;
    if (this.turn === 1) this._after(0.8, () => (this.kind === 'memory' ? this._dinoCards() : this._dinoCell()));
  }

  _sides(turn) {
    if (!this.root) return;
    this.mine.classList.toggle('turn', turn === 0);
    this.theirs.classList.toggle('turn', turn === 1);
    this.root.dataset.turn = turn ?? '';
  }

  _after(t, fn) { this.waits.push({ t, fn, kind: this.kind }); }

  // memory ------------------------------------------------------------
  _tapCard(i) {
    const G = this.game, g = this.g;
    if (this.kind !== 'memory' || this.busy || this.turn !== 0 || this.fingers.size > 1 || g.gone[i] || this.up.includes(i)) return;
    this.idle = 0;
    this._flip(i, true);
    this.up.push(i);
    G.audio.sfx('tap', { gain: 0.6 });
    if (this.up.length === 2) { this.busy = true; this._settle(0); }
  }

  _flip(i, on) { this.cards[i].classList.toggle('up', on); }

  /** Two cards up: a pair goes to the finder's pile (who goes again), else they turn back and the turn passes. */
  _settle(who, silly = false) {
    const G = this.game, [a, b] = this.up, pair = O.turnOver(this.g, who, a, b), A = this.actor;
    if (pair) {
      this._after(SHOW_PAIR * 0.4, () => { G.audio.sfx('chime'); if (who === 0) A?.play('cheer', true); else A?.play('hop', true); });
      this._after(SHOW_PAIR, () => {
        this._toPile(who, a); this._toPile(who, b); this.up = [];
        if (O.over(this.g)) { this._after(0.7, () => this._end()); return; }
        this.busy = who === 1; // (he goes again: his turn is open; it goes again: it plays on)
        if (who === 1) this._after(0.7, () => this._dinoCards());
        else this._sides(0);
      });
    } else {
      if (who === 1) this._after(0.5, () => A?.play(silly ? 'giggle' : 'peek', true));
      this._after(who === 1 ? SHOW_DINO_MISS : SHOW_MISS, () => {
        this._flip(a, false); this._flip(b, false); this.up = [];
        G.audio.sfx('pop', { gain: 0.4 });
        this.turn = 1 - who;
        this._after(0.35, () => this._next());
      });
    }
  }

  _toPile(who, i) {
    const c = this.cards[i], pile = (who === 0 ? this.mine : this.theirs).querySelector('.pile');
    const n = this.g.score[who] * 2 - (pile.childElementCount ? 0 : 1);
    const pr = pile.getBoundingClientRect(), cr = c.getBoundingClientRect();
    const tx = pr.left + pr.width / 2 - (cr.left + cr.width / 2), ty = pr.top + pr.height * 0.35 + (pile.childElementCount * 7) - (cr.top + cr.height / 2);
    c.classList.add('gone');
    c.style.transform = `translate(${tx}px, ${ty}px) scale(0.55) rotate(${(n % 2 ? 6 : -5)}deg)`;
    setTimeout(() => { if (!this.root) return; c.style.transform = ''; c.classList.remove('gone'); c.classList.add('piled'); pile.append(c); this.layoutPiles(); }, 420);
  }

  _dinoCards() {
    if (!this.root || this.kind !== 'memory' || !this.actor) return;
    const g = this.g, A = this.actor;
    const know = O.recall(g, this.rnd), a = O.firstCard(g, know, this.rnd);
    A.play('sniff', true);
    this._point(a, () => {
      this._flip(a, true); this.game.audio.sfx('tap', { gain: 0.5 }); g.seen[a] = true;
      const { b, silly } = O.secondCard(g, know, a, this.rnd);
      this._after(0.75, () => this._point(b, () => { this._flip(b, true); this.game.audio.sfx('tap', { gain: 0.5 }); this.up = [a, b]; this._settle(1, silly); }));
    });
  }

  /** Its footprint slides onto a card (or a square), then the thing happens. */
  _point(i, then) {
    const t = (this.kind === 'memory' ? this.cards : this.cells)[i].getBoundingClientRect(), r = this.root.getBoundingClientRect();
    this.marker.classList.add('on');
    this.marker.style.transform = `translate(${t.left - r.left + t.width / 2}px, ${t.top - r.top + t.height / 2}px)`;
    this._after(0.6, then);
    this._after(0.9, () => this.marker.classList.remove('on'));
  }

  // tic-tac-toe -------------------------------------------------------
  _tapCell(i) {
    if (this.kind !== 'ttt' || this.busy || this.turn !== 0 || this.fingers.size > 1 || this.g.b[i] != null) return;
    this.idle = 0;
    this._mark(i, 0);
  }

  _mark(i, who) {
    const G = this.game, b = this.g.b;
    b[i] = who;
    const c = this.cells[i];
    if (who === 0) c.append(copy(G.icons.item('fruit'))); else c.innerHTML = svgIcon('paw');
    c.classList.add('set', who === 0 ? 'me' : 'it');
    G.audio.sfx(who === 0 ? 'plop' : 'thump', { gain: 0.6 });
    if (O.tttOver(b)) { this.busy = true; const L = O.lineOf(b); if (L) for (const j of L) this.cells[j].classList.add('line'); this._after(0.9, () => this._end()); return; }
    this.turn = 1 - who;
    this._next();
  }

  _dinoCell() {
    if (!this.root || this.kind !== 'ttt' || !this.actor) return;
    const i = O.tttMove(this.g.b, this.g.s, this.rnd);
    this.actor.play('peek', true);
    this._point(i, () => this._mark(i, 1));
  }

  // the end -----------------------------------------------------------
  _score() { return this.kind === 'memory' ? O.result(this.g) : O.tttOver(this.g.b) ? O.tttResult(this.g.b) : 0; }

  /** A finished game: a kind winner, a happy loser; the record moves; it pays like play (win or lose). */
  _end() {
    const G = this.game, A = this.actor, r = this._score(), k = this.kind, m = this._rec(k);
    O.endGame(m, r, { played: this.g.s });
    this.last = { game: k, r, s: m.s };
    this._sides(null);
    this.root.dataset.phase = 'end'; this.root.dataset.result = r > 0 ? 'me' : r < 0 ? 'it' : 'tie';
    if (r > 0) { G.fx.confetti(A.pos.clone().setY(A.model.dims.height * A.model.scale), 50); G.audio.sfx('twinkle'); A.play('cheer', true); this.mine.classList.add('won'); }
    else if (r < 0) { G.audio.sfx('boing', { gain: 0.5 }); A.play('hop', true); this._after(1.2, () => A.play('nuzzle', true)); this.theirs.classList.add('won'); }
    else { G.audio.sfx('chime'); A.play('cheer', true); }
    A.reward('game', 1, 60); // (free play: the star clock, a little growth; nothing extra for a win)
    G.persist?.();
    this._after(3.2, () => { this.mine.classList.remove('won'); this.theirs.classList.remove('won'); delete this.root.dataset.result; this.showMenu(k); });
  }

  /** He leaves in the middle of a game (the ✕, night, walking away): no result shown; behind, it counts as a loss. */
  _leaveGame() {
    if (!this.kind || !this.g || this.root?.dataset.phase === 'end') return;
    const r = this.kind === 'memory' ? O.result(this.g) : (O.tttOver(this.g.b) ? O.tttResult(this.g.b) : 0);
    O.endGame(this._rec(this.kind), r, { left: true, played: this.g.s });
    this.kind = null; this.g = null;
  }

  // ------------------------------------------------------------------ every frame
  update(dt) {
    if (!this.root) return;
    const G = this.game;
    for (const w of this.waits.splice(0)) { w.t -= dt; if (w.t > 0) this.waits.push(w); else if (w.kind === this.kind || w.kind == null || this.root.dataset.phase === 'end') w.fn(); }
    this.idle += dt;
    if (this.kind && this.turn === 0 && !this.busy) {
      if (this.idle > NUDGE && !this._nudged) { this._nudged = true; this._nudge(); }
      if (this.idle > SWEEP) { this._leaveGame(); this.actor?.play('yawn', true); this.showMenu(); }
    } else this._nudged = false;
    if (!this.kind && this.idle > MENU_IDLE) G.closeTable();
  }

  _nudge() {
    const list = this.kind === 'memory' ? this.cards.filter((_, i) => !this.g.gone[i]) : this.cells.filter((_, i) => this.g.b[i] == null);
    const c = list[Math.floor(this.rnd() * list.length)];
    if (!c) return;
    c.classList.remove('wiggle'); void c.offsetWidth; c.classList.add('wiggle');
    this.actor?.play('peek', true);
  }

  // ------------------------------------------------------------------ layout
  layout() {
    if (!this.root) return;
    const W = this.root.clientWidth || innerWidth, H = this.root.clientHeight || innerHeight;
    const top = H * 0.5, bh = H - top - Math.max(10, H * 0.03), side = Math.max(70, Math.min(W * 0.14, 150));
    const bw = W - side * 2 - 24;
    Object.assign(this.board.style, { left: `${side + 12}px`, top: `${top}px`, width: `${bw}px`, height: `${bh}px` });
    for (const [s, x] of [[this.mine, 6], [this.theirs, W - side - 6]]) Object.assign(s.style, { left: `${x}px`, top: `${top}px`, width: `${side}px`, height: `${bh}px` });
    this.root.style.setProperty('--side', `${side}px`);
    if (this.kind === 'memory') {
      const n = this.cards.length, cols = n / 2, gap = Math.max(8, bw * 0.02);
      const cw = Math.min((bw - gap * (cols - 1)) / cols, ((bh - gap) / 2) / 1.3), ch = cw * 1.3;
      const x0 = (bw - cols * cw - (cols - 1) * gap) / 2, y0 = (bh - 2 * ch - gap) / 2;
      this.cards.forEach((c, i) => { if (c.parentNode !== this.board) return; Object.assign(c.style, { left: `${x0 + (i % cols) * (cw + gap)}px`, top: `${y0 + Math.floor(i / cols) * (ch + gap)}px`, width: `${cw}px`, height: `${ch}px` }); });
      this.root.style.setProperty('--cw', `${cw}px`);
    } else if (this.kind === 'ttt') {
      const S = Math.min(bw, bh) * 0.98, c = S / 3, x0 = (bw - S) / 2, y0 = (bh - S) / 2;
      this.cells.forEach((e, i) => Object.assign(e.style, { left: `${x0 + (i % 3) * c}px`, top: `${y0 + Math.floor(i / 3) * c}px`, width: `${c}px`, height: `${c}px` }));
    }
    Object.assign(this.menu.style, { left: '0px', top: `${top}px`, width: `${W}px`, height: `${bh}px` });
    this.layoutPiles();
  }

  layoutPiles() {
    if (!this.root) return;
    for (const p of this.root.querySelectorAll('.pile')) [...p.children].forEach((c, i) => { c.style.left = '50%'; c.style.top = `${i * 6}px`; });
  }

  /** For tests and the grown-ups: what is on the table. */
  get state() {
    return { via: this.via, kind: this.kind, actor: this.actor?.data.id ?? null, turn: this.turn, busy: !!this.busy, phase: this.root?.dataset.phase,
      faces: this.kind === 'memory' ? [...this.g.faces] : null, gone: this.kind === 'memory' ? [...this.g.gone] : null, board: this.kind === 'ttt' ? [...this.g.b] : null,
      score: this.kind === 'memory' ? [...this.g.score] : null, last: this.last ?? null, games: this.game.save.games ?? null };
  }
}
