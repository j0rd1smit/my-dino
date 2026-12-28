// Spot the difference at the games table (#171, the games lab; the owner's own idea, 28 Dec 2026). Played together
// (turns: false): two pictures of a little park (sky, grass, the sun, a cloud, trees, his dinosaurs, an egg, a rock,
// flowers), drawn flat on canvases and seeded so every game differs, side by side (a phone: each half the board) or one
// above the other (a tall board). They differ in 3 things at first, big and obvious (a whole thing missing, a hat on a
// dinosaur, another colour of a big thing); later 4 and 5, and smaller ones (a flower, the cloud, a dinosaur facing the
// other way). He taps a difference in EITHER picture (a generous circle round it, at least 64 px across): a ring sparkles
// round it in both pictures, a chime, the dinosaur at the table cheers, a star fills in the row of rings above (how many
// are left, without numbers). A tap on nothing: a tiny puff where he tapped, nothing else. Stuck (the table's nudge): the
// place of one difference glows in both pictures. (A first version: the real 3-D park twice is for later.)

const el = (tag, cls = '') => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** The steps of difficulty: [differences, of which small ones]. */
export const LEVELS = [[3, 0], [4, 0], [4, 2], [5, 3]];
const MAX_LEVEL = LEVELS.length - 1;
const MIN_R = 32; // px: the smallest hit circle's radius (64 px across: a toddler's finger on a phone)
const COLOURS = { tree: ['#3f9e4a', '#ff8a3d'], egg: ['#f6ecd2', '#7cc8ff'], rock: ['#9aa3ab', '#b07cff'], sun: ['#ffd23d', '#ff7b42'] };
const FLOWERS = ['#ff5d73', '#ffd23d', '#b36bff', '#ff9f43'];

/**
 * A scene and its differences (pure): pics = [[sp, seed, stage]…] (his own first). Six cells on the grass (3 × 2 on a wide
 * picture, 2 × 3 on a tall one; cells 0 and 1 are at the back in both, so the trees stand there), flowers beside some of
 * the things, the sun and a cloud in the sky. A difference: { i (the item), kind: gone | hat | colour | flip, side (the
 * picture with the change: 0 or 1), small }.
 */
export function deal(level, pics, rnd) {
  const [n, small] = LEVELS[Math.max(0, Math.min(MAX_LEVEL, level | 0))];
  const back = shuffle(['tree', rnd() < 0.6 ? 'tree' : 'rock'], rnd);
  const front = shuffle(['dino', 'dino', 'dino', 'egg'], rnd);
  const items = [];
  let d = 0;
  [...back, ...front].forEach((k, cell) => {
    const it = { k, cell, jx: (rnd() - 0.5) * 0.08 };
    if (k === 'dino') { it.pic = pics[d % pics.length]; it.face = d === 1 ? -1 : 1; d++; }
    else it.col = COLOURS[k][0];
    items.push(it);
  });
  // flowers beside four of the things (on the other side of their cell)
  for (const it of shuffle(items.slice(), rnd).slice(0, 4)) { const c = Math.floor(rnd() * FLOWERS.length); items.push({ k: 'flower', cell: it.cell, jx: 0, col: FLOWERS[c], alt: FLOWERS[(c + 2) % FLOWERS.length] }); }
  const left = rnd() < 0.5;
  items.push({ k: 'sun', left, col: COLOURS.sun[0] }, { k: 'cloud', left: !left });
  // the differences: big ones first, a different kind of change each while there are kinds left
  const idx = (k) => items.map((it, i) => (it.k === k ? i : -1)).filter((i) => i >= 0);
  const big = [];
  for (const i of [...idx('tree'), ...idx('dino'), ...idx('egg'), ...idx('rock'), ...idx('sun')]) big.push({ i, kind: 'gone' });
  for (const i of idx('dino')) big.push({ i, kind: 'hat' });
  for (const i of [...idx('tree'), ...idx('egg'), ...idx('rock')]) big.push({ i, kind: 'colour' });
  const little = [...idx('flower').map((i) => ({ i, kind: rnd() < 0.5 ? 'gone' : 'colour' })), ...idx('cloud').map((i) => ({ i, kind: 'gone' })), ...idx('dino').map((i) => ({ i, kind: 'flip' }))];
  const out = [], used = new Set();
  const take = (list, cnt) => {
    shuffle(list, rnd);
    for (let pass = 0; pass < 2; pass++) for (const c of list) {
      if (out.length >= cnt || used.has(c.i)) continue;
      if (pass === 0 && out.some((o) => o.kind === c.kind)) continue; // (variety first)
      out.push({ ...c, side: rnd() < 0.5 ? 0 : 1, small: list === little }); used.add(c.i);
    }
  };
  take(little, small);
  take(big, n);
  return { items, diffs: out };
}

/** Where things are in a picture of W × H px: the horizon, the cells, the unit size. */
function frame(W, H) {
  const tall = W / H < 0.85, cols = tall ? 2 : 3, rows = 6 / cols, hz = tall ? 0.26 : 0.33;
  const cw = W / cols, ch = ((0.97 - hz - 0.04) * H) / rows, U = tall ? Math.min(cw * 0.85, ch * 1.1) / 1.2 : Math.min(cw, ch * 1.2) / 1.2;
  return { tall, cols, rows, hz, cw, ch, U };
}

/** An item's box in a picture: its middle (cx, cy), its size (w, h) and the hit circle's radius r. */
function box(it, W, H, F = frame(W, H)) {
  if (it.k === 'sun') { const s = F.U * 0.9; return { cx: (it.left ? 0.17 : 0.83) * W, cy: F.hz * H * 0.42, w: s, h: s }; }
  if (it.k === 'cloud') { const s = F.U * 1.3; return { cx: (it.left ? 0.22 : 0.78) * W, cy: F.hz * H * 0.5, w: s, h: s * 0.55 }; }
  const col = it.cell % F.cols, row = Math.floor(it.cell / F.cols);
  const base = (F.hz + 0.04) * H + (row + 1) * F.ch, mid = (col + 0.5 + it.jx) * F.cw;
  const s = it.k === 'tree' ? F.U * 1.6 : it.k === 'dino' ? F.U * 1.3 : it.k === 'flower' ? F.U * 0.42 : F.U * 0.85;
  // the things of one row lean the other way from the row behind (a checkerboard: less hidden); a flower on the other side
  const lean = (col + row) % 2 ? 1 : -1, flower = it.k === 'flower';
  const cx = Math.max(s / 2 + 2, Math.min(W - s / 2 - 2, mid + (flower ? -lean : lean) * (flower ? 0.37 : 0.13) * F.cw));
  return { cx, cy: base - s / 2, w: s, h: s, base };
}

/** The hit circle of a difference (a hat: the dinosaur's head too). */
export function spot(dif, items, W, H) {
  const b = box(items[dif.i], W, H);
  // r: where a finger counts (generous); ring: the ring drawn once found, tight round the thing itself, so it never
  // covers a small difference next to it that is still to be found (owner's play test 2: a ring hid a little flower)
  return { x: b.cx, y: b.cy, r: Math.max(MIN_R, Math.max(b.w, b.h) * 0.62), ring: Math.max(12, Math.max(b.w, b.h) * 0.56 + 3) };
}

const headAt = new WeakMap();
/** The top of a portrait's head (it faces right): the highest opaque pixel in its right part, as fractions. */
function head(pic) {
  if (headAt.has(pic)) return headAt.get(pic);
  let at = { x: 0.75, y: 0.2 };
  try {
    const W = pic.width, H = pic.height, d = pic.getContext('2d').getImageData(0, 0, W, H).data;
    outer: for (let y = 0; y < H; y++) for (let x = Math.floor(W * 0.6); x < W; x++) if (d[(y * W + x) * 4 + 3] > 60) { at = { x: x / W, y: y / H }; break outer; }
  } catch { /* (a picture that cannot be read: the default) */ }
  headAt.set(pic, at);
  return at;
}

/** Draw one picture (side 0 or 1) of the scene. */
export function draw(T, cv, W, H, scene, side) {
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const g = cv.getContext('2d'), F = frame(W, H);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, F.hz * H); sky.addColorStop(0, '#7fc8f5'); sky.addColorStop(1, '#d6f1ff');
  g.fillStyle = sky; g.fillRect(0, 0, W, F.hz * H + 2);
  g.fillStyle = '#a5d98a'; g.beginPath(); g.moveTo(0, F.hz * H);
  for (let x = 0; x <= W; x += W / 8) g.lineTo(x, F.hz * H - Math.sin((x / W) * Math.PI * 2 + 0.6) * H * 0.03 - H * 0.02);
  g.lineTo(W, F.hz * H); g.closePath(); g.fill();
  const grass = g.createLinearGradient(0, F.hz * H, 0, H); grass.addColorStop(0, '#86c95f'); grass.addColorStop(1, '#5aa83f');
  g.fillStyle = grass; g.fillRect(0, F.hz * H, W, H);
  const mods = (i) => scene.diffs.filter((d) => d.i === i && d.side === side).map((d) => d.kind);
  const order = scene.items.map((it, i) => [it, i]).sort((a, b) => (box(a[0], W, H, F).base ?? 0) - (box(b[0], W, H, F).base ?? 0) || (a[0].k === 'flower') - (b[0].k === 'flower'));
  for (const [it, i] of order) {
    const m = mods(i);
    if (m.includes('gone')) continue;
    const b = box(it, W, H, F), col = m.includes('colour') ? (it.alt ?? COLOURS[it.k]?.[1]) : it.col;
    g.save();
    g.lineJoin = 'round'; g.lineCap = 'round';
    if (it.k === 'sun') {
      g.strokeStyle = col; g.lineWidth = Math.max(2, b.w * 0.07);
      for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5; g.beginPath(); g.moveTo(b.cx + Math.cos(a) * b.w * 0.42, b.cy + Math.sin(a) * b.w * 0.42); g.lineTo(b.cx + Math.cos(a) * b.w * 0.58, b.cy + Math.sin(a) * b.w * 0.58); g.stroke(); }
      g.fillStyle = col; g.beginPath(); g.arc(b.cx, b.cy, b.w * 0.33, 0, Math.PI * 2); g.fill();
    } else if (it.k === 'cloud') {
      g.fillStyle = '#ffffff';
      for (const [dx, dy, r] of [[-0.3, 0.05, 0.22], [0, -0.08, 0.3], [0.3, 0.05, 0.22], [0, 0.12, 0.22]]) { g.beginPath(); g.arc(b.cx + dx * b.w, b.cy + dy * b.w, r * b.w, 0, Math.PI * 2); g.fill(); }
    } else if (it.k === 'tree') {
      g.fillStyle = '#8b5a2b'; g.fillRect(b.cx - b.w * 0.08, b.base - b.h * 0.45, b.w * 0.16, b.h * 0.45);
      g.fillStyle = col;
      for (const [dx, dy, r] of [[-0.2, -0.55, 0.26], [0.2, -0.55, 0.26], [0, -0.72, 0.3], [0, -0.5, 0.24]]) { g.beginPath(); g.arc(b.cx + dx * b.w, b.base + dy * b.h, r * b.w, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#ffffff22'; g.beginPath(); g.arc(b.cx - b.w * 0.12, b.base - b.h * 0.8, b.w * 0.1, 0, Math.PI * 2); g.fill();
    } else if (it.k === 'dino') {
      const pic = (scene.pics[i] ??= T.dinoPic(...it.pic));
      const face = it.face * (m.includes('flip') ? -1 : 1);
      g.translate(b.cx, b.cy); g.scale(face, 1);
      g.fillStyle = '#00000022'; g.beginPath(); g.ellipse(0, b.h * 0.46, b.w * 0.36, b.h * 0.06, 0, 0, Math.PI * 2); g.fill();
      g.drawImage(pic, -b.w / 2, -b.h / 2, b.w, b.h);
      if (m.includes('hat')) { // a party hat on its head
        const hp = head(pic), hx = (hp.x - 0.5) * b.w, hy = (hp.y - 0.5) * b.h + b.h * 0.05, s = b.w * 0.3;
        g.translate(hx, hy); g.rotate(0.25);
        g.fillStyle = '#ff4f8b'; g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.5, s * 0.06);
        g.beginPath(); g.moveTo(-s * 0.45, 0); g.lineTo(0, -s * 1.1); g.lineTo(s * 0.45, 0); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#ffd23d'; for (const [x, y] of [[-0.15, -0.25], [0.15, -0.35], [0, -0.6]]) { g.beginPath(); g.arc(x * s, y * s, s * 0.08, 0, Math.PI * 2); g.fill(); }
        g.beginPath(); g.arc(0, -s * 1.15, s * 0.16, 0, Math.PI * 2); g.fill(); g.stroke();
      }
    } else if (it.k === 'egg') {
      g.fillStyle = col; g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, b.w * 0.05);
      g.beginPath(); g.ellipse(b.cx, b.base - b.h * 0.5, b.w * 0.34, b.h * 0.46, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#00000026'; for (const [x, y, r] of [[-0.1, -0.6, 0.07], [0.12, -0.42, 0.06], [-0.05, -0.28, 0.05]]) { g.beginPath(); g.arc(b.cx + x * b.w, b.base + y * b.h, r * b.w, 0, Math.PI * 2); g.fill(); }
    } else if (it.k === 'rock') {
      g.fillStyle = col; g.beginPath();
      g.moveTo(b.cx - b.w * 0.48, b.base); g.quadraticCurveTo(b.cx - b.w * 0.5, b.base - b.h * 0.55, b.cx - b.w * 0.1, b.base - b.h * 0.6);
      g.quadraticCurveTo(b.cx + b.w * 0.4, b.base - b.h * 0.62, b.cx + b.w * 0.48, b.base); g.closePath(); g.fill();
      g.fillStyle = '#ffffff40'; g.beginPath(); g.ellipse(b.cx - b.w * 0.12, b.base - b.h * 0.4, b.w * 0.12, b.h * 0.07, -0.3, 0, Math.PI * 2); g.fill();
    } else if (it.k === 'flower') {
      g.strokeStyle = '#2f8a3a'; g.lineWidth = Math.max(2, b.w * 0.12);
      g.beginPath(); g.moveTo(b.cx, b.base); g.lineTo(b.cx, b.base - b.h * 0.55); g.stroke();
      g.fillStyle = col;
      for (let k = 0; k < 5; k++) { const a = (k * 2 * Math.PI) / 5; g.beginPath(); g.arc(b.cx + Math.cos(a) * b.w * 0.24, b.base - b.h * 0.7 + Math.sin(a) * b.w * 0.24, b.w * 0.2, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#fff3a0'; g.beginPath(); g.arc(b.cx, b.base - b.h * 0.7, b.w * 0.14, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }
}

const STAR = '<svg viewBox="0 0 64 64"><path d="M32 4l8.2 17.6 19.3 2.3-14.2 13.2 3.8 19L32 46.6 14.9 56.1l3.8-19L4.5 23.9l19.3-2.3z" fill="#ffd23d" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg>';

/** A tap on picture p at (x, y) in its own px. */
function tapAt(T, p, x, y) {
  const g = T.g, L = g.lay; if (!L || g.over) return;
  let best = null;
  for (const d of g.scene.diffs) {
    const s = spot(d, g.scene.items, L.W, L.H), dist = Math.hypot(s.x - x, s.y - y);
    // one still to be found beats a found one in reach (a found ring never swallows a tap meant for its neighbour)
    if (dist <= s.r && (!best || (best.d.found && !d.found) || (best.d.found === d.found && dist < best.dist))) best = { d, dist };
  }
  if (best && !best.d.found) return found(T, best.d);
  if (best) { const r = best.d.rings[p]; r.classList.remove('again'); void r.offsetWidth; r.classList.add('again'); return; } // (found already: its ring bumps)
  g.misses++;
  const puff = el('div', 'sdpuff'); Object.assign(puff.style, { left: `${x}px`, top: `${y}px` });
  g.pics[p].append(puff);
  setTimeout(() => puff.remove(), 700);
}

function found(T, d) {
  const g = T.g, G = T.game;
  d.found = true; g.found++;
  for (const r of d.rings) r.classList.add('on');
  g.stars[g.found - 1]?.classList.add('got');
  G.audio.sfx('chime');
  T.lookAt(d.rings[0]);
  T.after(0.3, () => { T.lookAtHim(); T.actor?.play(g.found % 2 ? 'cheer' : 'hop', true); });
  if (g.found < g.scene.diffs.length) return;
  g.over = true; T.busy = true;
  // his level: all found without the dinosaur's help and few taps on nothing, a step up; helped twice or more, a step down
  const rec = g.rec, n = g.scene.diffs.length;
  if (!g.nudges && g.misses <= n * 2) rec.level = Math.min(MAX_LEVEL, rec.level + 1);
  else if (g.nudges >= 2) rec.level = Math.max(0, rec.level - 1);
  T.after(1.4, () => { if (T.g === g) T.finish(); });
}

function place(T) {
  const g = T.g, L = g.lay; if (!L) return;
  const { W, H } = L;
  g.pics.forEach((p, k) => {
    Object.assign(p.style, { left: `${L.x[k]}px`, top: `${L.y[k]}px`, width: `${W}px`, height: `${H}px` });
    if (g.drawn !== `${W}x${H}`) draw(T, g.canvases[k], W, H, g.scene, k);
  });
  g.drawn = `${W}x${H}`;
  for (const d of g.scene.diffs) {
    const s = spot(d, g.scene.items, W, H);
    for (const e of d.hints) Object.assign(e.style, { left: `${s.x - s.r}px`, top: `${s.y - s.r}px`, width: `${s.r * 2}px`, height: `${s.r * 2}px` });
    for (const e of d.rings) Object.assign(e.style, { left: `${s.x - s.ring}px`, top: `${s.y - s.ring}px`, width: `${s.ring * 2}px`, height: `${s.ring * 2}px` });
  }
  const n = g.stars.length, ss = L.ring * 0.9, rw = n * ss + (n - 1) * ss * 0.35;
  g.stars.forEach((e, i) => Object.assign(e.style, { left: `${(L.w - rw) / 2 + i * ss * 1.35}px`, top: `${L.top}px`, width: `${ss}px`, height: `${ss}px` }));
}

export default {
  id: 'spotdiff',
  turns: false,
  clean: (raw) => ({ level: Number.isFinite(raw?.level) ? Math.max(0, Math.min(MAX_LEVEL, Math.round(raw.level))) : 0, played: Number.isFinite(raw?.played) ? raw.played : 0 }),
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
    const scene = deal(rec.level, T.pics(3), T.rnd);
    scene.pics = {};
    const g = { rec, level: rec.level, scene, found: 0, misses: 0, nudges: 0, over: false, lay: null, drawn: null };
    g.pics = [0, 1].map((k) => {
      const p = el('div', 'sdpic'); p.dataset.p = k;
      p.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!T.touched() || T.busy) return;
        const r = p.getBoundingClientRect();
        tapAt(T, k, e.clientX - r.left, e.clientY - r.top);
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
    g.stars = scene.diffs.map(() => { const s = el('div', 'sdstar'); s.innerHTML = STAR; T.board.append(s); return s; });
    T.busy = false;
    return g;
  },

  layout(T, w, h) {
    const g = T.g; if (!g) return;
    const gap = Math.max(8, Math.min(w, h) * 0.025), ring = Math.min(40, Math.max(26, h * 0.075));
    const avail = h - ring - gap;
    // side by side when the board is wide (a phone: each picture half the board), one above the other when it is tall
    const side = w >= avail * 1.05;
    let W = side ? (w - gap) / 2 : w, H = side ? avail : (avail - gap) / 2;
    W = Math.min(W, H * 1.8); H = Math.min(H, W * 2); // (never a strip)
    const top = Math.max(0, (h - ring - gap - (side ? H : H * 2 + gap)) / 2), y0 = top + ring + gap;
    const x = side ? [(w - W * 2 - gap) / 2, (w - W * 2 - gap) / 2 + W + gap] : [(w - W) / 2, (w - W) / 2];
    const y = side ? [y0, y0] : [y0, y0 + H + gap];
    g.lay = { w, h, W: Math.floor(W), H: Math.floor(H), x, y, ring, top, side };
    place(T);
  },

  result: (T) => (T.g?.over ? 1 : null),
  nudge(T) {
    const g = T.g, d = g.scene.diffs.find((x) => !x.found); if (!d) return null;
    g.nudges++;
    const b = d.hints[1]; b.classList.remove('wiggle'); void b.offsetWidth; b.classList.add('wiggle'); // (the table wiggles the other one)
    return d.hints[0];
  },
  state: (T) => {
    const g = T.g, L = g.lay;
    return { level: g.level, n: g.scene.diffs.length, found: g.found, misses: g.misses, nudges: g.nudges, over: g.over, side: L?.side, W: L?.W, H: L?.H,
      diffs: g.scene.diffs.map((d) => ({ kind: d.kind, k: g.scene.items[d.i].k, small: d.small, found: d.found, ...(L ? spot(d, g.scene.items, L.W, L.H) : {}) })) };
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
.gtable .g-spotdiff .sdpuff { position: absolute; width: 26px; height: 26px; margin: -13px 0 0 -13px; border-radius: 50%; background: #ffffffcc; pointer-events: none; animation: sdpuff .6s ease-out forwards; }
@keyframes sdpuff { 0% { transform: scale(.3); opacity: .9; } 100% { transform: scale(1.6); opacity: 0; } }
.gtable .g-spotdiff .sdstar { position: absolute; border-radius: 50%; background: #0000001a; box-shadow: inset 0 0 0 3px #fff9; display: grid; place-items: center; pointer-events: none; }
.gtable .g-spotdiff .sdstar > svg { width: 80%; height: 80%; opacity: 0; transform: scale(.3); transition: opacity .3s, transform .4s cubic-bezier(.3,1.6,.5,1); }
.gtable .g-spotdiff .sdstar.got { background: #fff6e4; box-shadow: 0 0 0 3px #ffd53d; }
.gtable .g-spotdiff .sdstar.got > svg { opacity: 1; transform: none; }
`,
};
