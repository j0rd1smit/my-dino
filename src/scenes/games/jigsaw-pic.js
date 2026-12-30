// The jigsaw's pictures (#174; the owner's play test 2: "always the same image, not fun … every time a different image,
// many, to avoid repeating; random poses or decoration"). A picture is a little scene drawn from parts, from a recipe:
// a place (the park's six themes: their sky, hills, ground, plants and flowers), a time of day (morning, day, evening,
// night), the weather (clear, clouds, a rainbow, snow), a few props (a ball, a kite, balloons, a nest, a sandcastle, a
// snowman, a pond, butterflies …) and one to three dinosaurs of any kind, in a pose (a 3-D model posed and rendered by
// the icon renderer): his own wear what he gave them, the others are plain, babies and grown-ups. The sky is never empty
// (mountains, clouds, birds, a sun or a moon and stars) and the ground is sprinkled with flowers and tufts, so that even
// at 36 pieces no two pieces look alike. `recipe()` picks one that is not among the last pictures (the record keeps ten).
import { THEMES, THEME_IDS } from '../../world/world.js';
import { DinoModel, PICTURE } from '../../dino/model.js';
import { applyOutfit } from '../../dino/outfits.js';

export const PIC = 800; // px: the picture's canvas (a 620 px frame on a desktop; a tablet's 450 px frame at 2× is sharp enough)
export const RECENT = 10; // pictures remembered: none of these comes back
const TIMES = ['day', 'day', 'morning', 'evening', 'night'];
const WEATHER = ['clear', 'clouds', 'clouds', 'rainbow'];
// poses the icon renderer can hold (DinoModel.labUpdate); 'jump' is drawn in the air
const POSES = ['happy', 'roar', 'sit', 'bow', 'jump', 'eat', 'walk', 'sleep', 'trumpet', 'stomp', 'situp', 'look', 'paw'];
const SKY_PROPS = ['kite', 'balloons', 'birds', 'butterflies'];
const GROUND_PROPS = ['ball', 'nest', 'pond', 'mushrooms', 'fence', 'blanket', 'castle', 'snowman', 'eggs', 'log'];

/** A small seeded random (mulberry32): the same seed draws the same picture. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (rnd, list) => list[Math.floor(rnd() * list.length)];

/**
 * A new picture's recipe: { sig, seed, place, time, weather, cast: [{ sp, seed, stage, outfit, pose, flip }], props }.
 * `pool`: { sp, seed, stage, outfit, own } for every kind: his own dinosaurs (in their outfits) and every other kind (plain).
 * `recent`: the last pictures' sigs (never again), `side`: pieces per side (more dinosaurs in a bigger puzzle).
 */
export function recipe(pool, recent = [], side = 3, rnd = Math.random) {
  const last = recent[recent.length - 1]?.split(':') ?? [];
  let best = null;
  for (let k = 0; k < 40; k++) {
    const r = make(pool, side, Math.floor(rnd() * 2 ** 31));
    // never one of the last pictures; and not the same kind, place or time as the last one (it would feel the same)
    if (recent.includes(r.sig)) continue;
    if (r.cast[0].sp === last[0] || r.place === last[2]) { best ??= r; continue; }
    return r;
  }
  return best ?? make(pool, side, Math.floor(rnd() * 2 ** 31));
}

function make(pool, side, seed) {
  const rnd = seeded(seed), own = pool.filter((p) => p.own);
  const place = pick(rnd, THEME_IDS), time = pick(rnd, TIMES);
  let weather = pick(rnd, WEATHER);
  if (place === 'snow' && rnd() < 0.5) weather = 'snow';
  if (time === 'night' && weather === 'rainbow') weather = 'clouds';
  const dino = (p, stage) => ({ sp: p.sp, seed: p.own ? p.seed : 1 + Math.floor(rnd() * 6), stage: stage ?? (p.own ? p.stage : rnd() < 0.3 ? 0 : 2), outfit: p.own ? p.outfit : null, pose: pick(rnd, POSES), flip: rnd() < 0.5 });
  // the star of the picture: one of his own a third of the time (if he has any), else any kind
  const first = own.length && rnd() < 0.35 ? pick(rnd, own) : pick(rnd, pool);
  const cast = [dino(first)];
  const more = side <= 3 ? 0 : side === 4 ? (rnd() < 0.5 ? 1 : 0) : 1 + (rnd() < 0.5 ? 1 : 0);
  for (let i = 0; i < more; i++) {
    if (i === 0 && rnd() < 0.4) cast.push({ ...dino(first, 0), seed: cast[0].seed, outfit: null }); // (a family: its baby)
    else { let p = pick(rnd, pool); for (let t = 0; t < 5 && cast.some((c) => c.sp === p.sp); t++) p = pick(rnd, pool); cast.push(dino(p)); }
  }
  if (cast[0].pose === 'sleep' && cast.length === 1 && rnd() < 0.5) cast[0].pose = 'happy';
  const props = [pick(rnd, time === 'night' ? ['birds', 'butterflies'] : SKY_PROPS)];
  const ground = GROUND_PROPS.filter((p) => (p !== 'castle' || ['beach', 'island', 'desert'].includes(place)) && (p !== 'snowman' || place === 'snow') && (p !== 'pond' || place !== 'desert'));
  for (let i = 0, n = 1 + Math.floor(rnd() * 2) + (side >= 5 ? 1 : 0); i < n; i++) { const p = pick(rnd, ground); if (!props.includes(p)) props.push(p); }
  const sig = `${cast[0].sp}:${cast[0].pose}:${place}:${time}:${cast.slice(1).map((c) => c.sp).join('+')}`;
  return { sig, seed, place, time, weather, cast, props };
}

// ------------------------------------------------------------------ the dinosaurs: posed 3-D models, rendered flat
const sprites = new Map(); // (a few, reused: the same dinosaur in the same pose is drawn once)
function sprite(icons, d) {
  const key = `${d.sp}:${d.seed}:${d.stage}:${d.pose}:${d.outfit ? Object.values(d.outfit).filter(Boolean).join(',') : ''}`; // (what it wears, not its empty slots: two keys for one look would read as a stale copy)
  if (sprites.has(key)) return sprites.get(key);
  let out = null;
  try {
    const m = new DinoModel(d.sp, { seed: d.seed }, d.stage, PICTURE);
    if (d.outfit && Object.values(d.outfit).some(Boolean)) applyOutfit(m, d.outfit);
    m.blinkT = 99; // (never caught mid-blink)
    m.group.rotation.y = d.pose === 'walk' ? 1.35 : 1.0; // (head to the right; a walk more from the side)
    for (let i = 0; i < 90; i++) m.labUpdate(d.pose, i / 60, 1 / 60);
    // (the renderer drawn at 400 px for it, as whois-pics does: the icons' own 192 px stretched looked blurry, review 2)
    icons._init(); const R = icons.renderer, n0 = icons.size; R.setSize(400, 400, false);
    // (under a key of its own, as the icons' cache draws: the snapshot's stale-picture guard compares it with the last
    // picture, and a stale or empty copy is drawn once more, then left out; #183: a stale copy could show the wrong dinosaur)
    let cv = null; const k0 = icons._key;
    try {
      for (let k = 0; k < 2 && !cv; k++) {
        icons.failed = false; icons._key = 'jigsaw:' + key;
        try { cv = icons.snapshot(m.group, { dir: [0.2, 0.18, 1], margin: 1.02, size: 400 }); } finally { icons._key = k0; }
        if (icons.failed) cv = null;
      }
    } finally { R.setSize(n0, n0, false); }
    m.dispose();
    out = cv && trim(cv);
  } catch (e) { console.warn('jigsaw: a dinosaur not drawn', e); }
  if (sprites.size > 24) sprites.delete(sprites.keys().next().value);
  if (out) sprites.set(key, out);
  return out;
}

/** The drawn part of a canvas only (the render is square, the dinosaur long). */
function trim(cv) {
  const g = cv.getContext('2d'), { width: w, height: h } = cv, d = g.getImageData(0, 0, w, h).data;
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const c = document.createElement('canvas'); c.width = x1 - x0 + 2; c.height = y1 - y0 + 2;
  c.getContext('2d').drawImage(cv, x0, y0, c.width, c.height, 0, 0, c.width, c.height);
  return c;
}

// ------------------------------------------------------------------ colours
const hex = (h) => '#' + h.toString(16).padStart(6, '0');
const rgb = (c) => typeof c === 'number' ? [(c >> 16) & 255, (c >> 8) & 255, c & 255] : [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const TINT = { day: null, morning: ['#ffc9a0', 0.12], evening: ['#ff8a50', 0.22], night: ['#1c2a5c', 0.5] };

// ------------------------------------------------------------------ the picture
/** Draw a recipe: a PIC × PIC canvas. `icons`: the game's icon renderer (the dinosaurs). */
export function draw(r, icons) {
  const S = PIC, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), rnd = seeded(r.seed ^ 0x5bd1e995), Th = THEMES[r.place] ?? THEMES.valley;
  const tint = TINT[r.time], col = (h) => { const x = typeof h === 'number' ? hex(h) : h; return tint ? mix(x, tint[0], tint[1]) : x; };
  const night = r.time === 'night', hy = S * (0.5 + rnd() * 0.08); // the horizon
  const R = (a, b) => a + rnd() * (b - a);

  // the sky
  const sky = g.createLinearGradient(0, 0, 0, hy);
  const top = { day: hex(Th.sky[0]), morning: mix(hex(Th.sky[0]), '#9db8ff', 0.4), evening: '#5b6cc4', night: '#101a44' }[r.time];
  const low = { day: hex(Th.sky[1]), morning: '#ffd8b8', evening: '#ffb27a', night: '#34467e' }[r.time];
  sky.addColorStop(0, top); sky.addColorStop(1, low);
  g.fillStyle = sky; g.fillRect(0, 0, S, hy + 4);
  if (night) { // stars, many and of every size, everywhere in the sky
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,${240 + R(0, 15) | 0},200,${R(0.5, 1)})`; star(g, R(0, S), R(0, hy * 0.95), R(1.5, 5), rnd); }
  }
  // the sun or the moon
  const sx = R(0.12, 0.88) * S, sy = r.time === 'evening' ? hy * R(0.55, 0.75) : R(0.1, 0.25) * S;
  if (night) { g.fillStyle = '#fff6cc'; g.beginPath(); g.arc(sx, sy, S * 0.06, 0, 7); g.fill(); g.fillStyle = top; g.beginPath(); g.arc(sx + S * 0.03, sy - S * 0.015, S * 0.05, 0, 7); g.fill(); }
  else {
    const sr = S * (r.time === 'evening' ? 0.1 : 0.07), sc = r.time === 'evening' ? '#ff9a3a' : r.time === 'morning' ? '#ffd36a' : '#ffe066';
    g.strokeStyle = sc; g.lineWidth = S * 0.012; g.lineCap = 'round';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.moveTo(sx + Math.cos(a) * sr * 1.25, sy + Math.sin(a) * sr * 1.25); g.lineTo(sx + Math.cos(a) * sr * 1.6, sy + Math.sin(a) * sr * 1.6); g.stroke(); }
    g.fillStyle = sc; g.beginPath(); g.arc(sx, sy, sr, 0, 7); g.fill();
  }
  if (r.weather === 'rainbow') { // a rainbow, its two feet on the hills
    const cx = R(0.3, 0.7) * S, rr = S * R(0.38, 0.5);
    g.lineWidth = S * 0.022; g.globalAlpha = 0.75;
    ['#ff5a5a', '#ffa64a', '#ffe14a', '#6ad05a', '#4ab0ff', '#8a6aff'].forEach((k, i) => { g.strokeStyle = k; g.beginPath(); g.arc(cx, hy + S * 0.05, rr - i * S * 0.022, Math.PI, 0); g.stroke(); });
    g.globalAlpha = 1;
  }
  // far mountains (a volcano in some places), across the whole width: the sky is never one empty colour
  const peaks = 3 + Math.floor(rnd() * 3);
  for (let i = 0; i < peaks; i++) {
    const x = (i + R(0.1, 0.9)) / peaks * S, h = S * R(0.14, 0.3), w = S * R(0.22, 0.36);
    g.fillStyle = col(i % 2 ? Th.far[0] : Th.far[1]);
    g.beginPath(); g.moveTo(x - w, hy + 2); g.quadraticCurveTo(x - w * 0.2, hy - h * 1.1, x, hy - h); g.quadraticCurveTo(x + w * 0.2, hy - h * 1.1, x + w, hy + 2); g.fill();
    if (r.place === 'snow' || h > S * 0.26) { g.fillStyle = col('#ffffff'); g.beginPath(); g.moveTo(x - w * 0.22, hy - h * 0.8); g.quadraticCurveTo(x, hy - h * 1.06, x + w * 0.22, hy - h * 0.8); g.quadraticCurveTo(x, hy - h * 0.72, x - w * 0.22, hy - h * 0.8); g.fill(); }
    if (Th.volcano && i === 1 && rnd() < 0.6) { g.fillStyle = 'rgba(255,255,255,0.75)'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + k * S * 0.02, hy - h - S * (0.03 + k * 0.035), S * (0.022 + k * 0.008), 0, 7); g.fill(); } g.fillStyle = '#ff8a2a'; g.fillRect(x - S * 0.02, hy - h - 2, S * 0.04, S * 0.012); }
  }
  // clouds: in every third of the sky
  const nc = (r.weather === 'clouds' ? 5 : 3) + Math.floor(rnd() * 2);
  const cc = night ? '#5a6590' : r.time === 'evening' ? '#ffd2c0' : '#ffffff';
  for (let i = 0; i < nc; i++) cloud(g, ((i % 3) + R(0.15, 0.85)) / 3 * S, R(0.06, 0.34) * S, S * R(0.05, 0.08), cc, rnd);
  // …and something small in every patch of sky (a puff, a pair of birds), so that no sky piece is one plain colour
  for (let row = 0; row < 3; row++) for (let k = 0; k < 5; k++) {
    const x = (k + R(0.2, 0.8)) / 5 * S, y = (row + R(0.2, 0.8)) / 3 * (hy - S * 0.1);
    if (rnd() < 0.6) cloud(g, x, y, S * R(0.014, 0.024), cc, rnd);
    else { g.strokeStyle = night ? '#c8d0ff' : '#3a3a4a'; g.lineWidth = S * 0.004; g.lineCap = 'round'; for (const [dx, dy] of [[0, 0], [S * 0.025, S * 0.012]]) { const w = S * 0.011; g.beginPath(); g.moveTo(x + dx - w, y + dy - w * 0.4); g.quadraticCurveTo(x + dx - w * 0.4, y + dy - w * 0.8, x + dx, y + dy); g.quadraticCurveTo(x + dx + w * 0.4, y + dy - w * 0.8, x + dx + w, y + dy - w * 0.4); g.stroke(); } }
  }
  // hills, two rows
  for (const [k, y0, a] of [[1, hy - S * 0.02, 0.06], [0, hy + S * 0.04, 0.05]]) {
    g.fillStyle = col(Th.hills[k]); g.beginPath(); g.moveTo(0, S);
    const ph = R(0, 6), f = R(1.5, 3);
    for (let x = 0; x <= S; x += S / 40) g.lineTo(x, y0 - Math.sin(x / S * Math.PI * f + ph) * S * a - S * a);
    g.lineTo(S, S); g.fill();
  }
  if (Th.water) { // the sea behind the beach
    const wy = hy + S * 0.05;
    g.fillStyle = col('#3fb6d8'); g.fillRect(0, wy, S, S * 0.07);
    g.strokeStyle = col('#bfefff'); g.lineWidth = S * 0.005;
    for (let i = 0; i < 14; i++) { const x = R(0, S), y = wy + R(0.01, 0.06) * S; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + S * 0.015, y - S * 0.008, x + S * 0.03, y); g.stroke(); }
  }
  // the ground: the theme's colours, then tufts and specks everywhere (no two pieces of plain green)
  const gy = hy + S * (Th.water ? 0.11 : 0.07);
  const gr = g.createLinearGradient(0, gy, 0, S); gr.addColorStop(0, col(Th.ground[2])); gr.addColorStop(1, col(Th.ground[1]));
  g.fillStyle = gr; g.beginPath(); g.moveTo(0, gy + S * 0.02); g.quadraticCurveTo(S * 0.5, gy - S * 0.03, S, gy + S * 0.02); g.lineTo(S, S); g.lineTo(0, S); g.fill();
  for (let i = 0; i < 140; i++) {
    const x = R(0, S), y = R(gy + S * 0.02, S), s = S * 0.006 * (1 + (y - gy) / S * 3);
    g.strokeStyle = col(rnd() < 0.5 ? (Th.snowfall ? Th.pine : Th.grass[0]) : Th.ground[1]); g.lineWidth = s * 0.6;
    g.beginPath(); g.moveTo(x - s, y); g.lineTo(x - s * 1.4, y - s * 2.4); g.moveTo(x, y); g.lineTo(x, y - s * 3); g.moveTo(x + s, y); g.lineTo(x + s * 1.4, y - s * 2.4); g.stroke();
  }
  // plants: at the back on the hills (small) and at the sides in front (big)
  const kinds = Object.entries(Th.plants).flatMap(([k, n]) => Array(n).fill(k));
  const items = [];
  for (let i = 0, n = 5 + Math.floor(rnd() * 3); i < n; i++) items.push({ k: pick(rnd, kinds), x: (i + R(0.1, 0.9)) / n * S, y: gy + R(-0.01, 0.03) * S, s: S * R(0.12, 0.18) });
  for (const x of [R(0.02, 0.14), R(0.86, 0.98)]) items.push({ k: pick(rnd, kinds), x: x * S, y: S * R(0.86, 0.98), s: S * R(0.26, 0.34) });
  // the props on the ground, and the dinosaurs
  for (const p of r.props) if (GROUND_PROPS.includes(p)) items.push({ prop: p, x: R(0.12, 0.88) * S, y: S * R(0.72, 0.95), s: S * R(0.07, 0.1) });
  const n = r.cast.length, slots = n === 1 ? [R(0.35, 0.65)] : n === 2 ? [R(0.2, 0.36), R(0.62, 0.8)] : [R(0.14, 0.26), R(0.42, 0.58), R(0.74, 0.86)];
  r.cast.forEach((d, i) => { const big = i === 0 ? 1 : 0.75; items.push({ dino: d, x: slots[i] * S, y: S * (n === 1 ? R(0.88, 0.93) : R(0.8, 0.95)), s: S * (n === 1 ? 0.6 : n === 2 ? 0.44 : 0.36) * big * (d.stage === 0 ? 0.62 : 1) }); });
  items.sort((a, b) => a.y - b.y);
  // flowers: sprinkled, between the far plants and the near ones
  const fl = [...Th.flowers, ...(r.place === 'snow' ? [0xff7aa8, 0xc58bff, 0xffd84a] : [])].map((f) => col(f)); // (white flowers on snow: add some colour)
  for (let i = 0; i < 45; i++) { const y = R(gy + S * 0.03, S), s = S * 0.007 * (1 + (y - gy) / S * 3); flower(g, R(0, S), y, s, pick(rnd, fl), col('#ffd84a')); }
  for (const it of items) {
    if (it.dino) dinoAt(g, icons, it, col, tint, S);
    else if (it.prop) prop(g, it.prop, it.x, it.y, it.s, col, Th, rnd);
    else plant(g, it.k, it.x, it.y, it.s, col, Th, rnd);
  }
  // in the sky: birds, a kite, balloons, butterflies
  for (const p of r.props) if (!GROUND_PROPS.includes(p)) skyProp(g, p, S, hy, night, rnd);
  if (night) { g.fillStyle = '#fff59a'; for (let i = 0; i < 16; i++) { g.globalAlpha = R(0.5, 1); g.beginPath(); g.arc(R(0, S), R(hy, S), S * R(0.004, 0.008), 0, 7); g.fill(); } g.globalAlpha = 1; } // fireflies
  if (r.weather === 'snow') { g.fillStyle = '#ffffff'; for (let i = 0; i < 80; i++) { g.globalAlpha = R(0.6, 1); g.beginPath(); g.arc(R(0, S), R(0, S), S * R(0.004, 0.009), 0, 7); g.fill(); } g.globalAlpha = 1; }
  return c;
}

function star(g, x, y, r, rnd) {
  if (r < 3) { g.beginPath(); g.arc(x, y, r * 0.6, 0, 7); g.fill(); return; }
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2 + rnd() * 0.05, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.fill();
}

function cloud(g, x, y, r, c, rnd) {
  g.fillStyle = c; g.globalAlpha = 0.92;
  for (const [dx, dy, k] of [[0, 0, 1], [0.9, -0.35, 1.15], [1.9, 0, 0.95], [0.95, 0.3, 1.1], [-0.6, 0.2, 0.7], [2.6, 0.25, 0.65]]) { g.beginPath(); g.arc(x + dx * r * (0.9 + rnd() * 0.2), y + dy * r, r * k, 0, 7); g.fill(); }
  g.globalAlpha = 1;
}

function flower(g, x, y, s, c, mid) {
  g.fillStyle = c;
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.beginPath(); g.arc(x + Math.cos(a) * s, y + Math.sin(a) * s, s * 0.85, 0, 7); g.fill(); }
  g.fillStyle = mid; g.beginPath(); g.arc(x, y, s * 0.6, 0, 7); g.fill();
}

function plant(g, k, x, y, s, col, Th, rnd) {
  const bark = col(Th.bark), leaf = col(Th.leaf), dark = col(Th.leafDark);
  g.lineCap = 'round';
  if (k === 'palm') {
    const lean = (rnd() - 0.5) * s * 0.5;
    g.strokeStyle = bark; g.lineWidth = s * 0.07; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + lean * 0.2, y - s * 0.5, x + lean, y - s); g.stroke();
    g.strokeStyle = leaf; g.lineWidth = s * 0.06;
    for (let i = 0; i < 7; i++) { const a = -Math.PI + (i / 6) * Math.PI; g.beginPath(); g.moveTo(x + lean, y - s); g.quadraticCurveTo(x + lean + Math.cos(a) * s * 0.3, y - s - s * 0.2 * Math.abs(Math.sin(a)) - s * 0.1, x + lean + Math.cos(a) * s * 0.5, y - s + s * 0.15); g.stroke(); }
    g.fillStyle = col('#7a4a2a'); for (const d of [-1, 1]) { g.beginPath(); g.arc(x + lean + d * s * 0.04, y - s + s * 0.05, s * 0.04, 0, 7); g.fill(); }
  } else if (k === 'conifer') {
    g.fillStyle = bark; g.fillRect(x - s * 0.04, y - s * 0.2, s * 0.08, s * 0.2);
    for (let i = 0; i < 3; i++) {
      const yy = y - s * (0.15 + i * 0.25), w = s * (0.34 - i * 0.08);
      g.fillStyle = col(i % 2 ? Th.pine : Th.pineDark); g.beginPath(); g.moveTo(x - w, yy); g.lineTo(x, yy - s * 0.42); g.lineTo(x + w, yy); g.fill();
      if (Th.snowfall) { g.fillStyle = col('#ffffff'); g.beginPath(); g.moveTo(x - w * 0.35, yy - s * 0.27); g.lineTo(x, yy - s * 0.42); g.lineTo(x + w * 0.35, yy - s * 0.27); g.fill(); }
    }
  } else if (k === 'fern' || k === 'treefern') {
    const top = k === 'treefern' ? s * 0.6 : s * 0.05;
    if (top > s * 0.1) { g.strokeStyle = bark; g.lineWidth = s * 0.06; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - top); g.stroke(); }
    g.strokeStyle = leaf; g.lineWidth = s * 0.045;
    for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.1 + i * 0.8 / 6); g.beginPath(); g.moveTo(x, y - top); g.quadraticCurveTo(x + Math.cos(a) * s * 0.3, y - top + Math.sin(a) * s * 0.35, x + Math.cos(a) * s * 0.45, y - top + Math.sin(a) * s * 0.1 + s * 0.08); g.stroke(); }
  } else if (k === 'bigleaf') {
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI * (0.2 + i * 0.2);
      g.fillStyle = i % 2 ? leaf : dark; g.beginPath(); g.ellipse(x + Math.cos(a) * s * 0.22, y + Math.sin(a) * s * 0.22, s * 0.24, s * 0.1, a, 0, 7); g.fill();
      g.strokeStyle = col('#ffffff55'); g.lineWidth = s * 0.012; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * s * 0.44, y + Math.sin(a) * s * 0.44); g.stroke();
    }
  } else if (k === 'bush') {
    for (const [dx, dy, r, d] of [[-0.18, -0.12, 0.16, 1], [0.16, -0.12, 0.15, 1], [0, -0.22, 0.18, 0], [-0.05, -0.08, 0.14, 0]]) { g.fillStyle = d ? dark : leaf; g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s, 0, 7); g.fill(); }
    if (rnd() < 0.6) { g.fillStyle = col(rnd() < 0.5 ? '#ff4a5a' : '#5a7aff'); for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x + (rnd() - 0.5) * s * 0.5, y - s * (0.08 + rnd() * 0.2), s * 0.025, 0, 7); g.fill(); } }
  } else { // a rock
    g.fillStyle = col(Th.rock[0]); g.beginPath(); g.ellipse(x, y - s * 0.08, s * 0.24, s * 0.14, 0, Math.PI, 0); g.lineTo(x + s * 0.24, y); g.lineTo(x - s * 0.24, y); g.fill();
    g.fillStyle = col(Th.rock[1]); g.beginPath(); g.ellipse(x - s * 0.06, y - s * 0.14, s * 0.09, s * 0.05, -0.3, 0, 7); g.fill();
  }
}

function prop(g, k, x, y, s, col, Th, rnd) {
  g.lineCap = 'round';
  if (k === 'ball') {
    const cs = ['#ff4a4a', '#ffffff', '#3a8aff', '#ffd84a'];
    for (let i = 0; i < 4; i++) { g.fillStyle = col(cs[i]); g.beginPath(); g.moveTo(x, y - s * 0.5); g.arc(x, y - s * 0.5, s * 0.5, i * Math.PI / 2, (i + 1) * Math.PI / 2); g.fill(); }
  } else if (k === 'nest' || k === 'eggs') {
    if (k === 'nest') { g.fillStyle = col('#a0703a'); g.beginPath(); g.ellipse(x, y - s * 0.12, s * 0.7, s * 0.25, 0, 0, 7); g.fill(); }
    for (const [dx, c] of [[-0.3, '#fff3d6'], [0.05, '#cfe9ff'], [0.38, '#ffd6e6']]) { g.fillStyle = col(c); g.beginPath(); g.ellipse(x + dx * s, y - s * 0.35, s * 0.2, s * 0.28, 0, 0, 7); g.fill(); g.fillStyle = col('#00000022'); g.beginPath(); g.arc(x + dx * s + s * 0.05, y - s * 0.42, s * 0.04, 0, 7); g.fill(); }
  } else if (k === 'pond') {
    g.fillStyle = col('#4ab8e0'); g.beginPath(); g.ellipse(x, y - s * 0.2, s * 1.4, s * 0.38, 0, 0, 7); g.fill();
    g.fillStyle = col('#9be2ff'); g.beginPath(); g.ellipse(x - s * 0.4, y - s * 0.3, s * 0.4, s * 0.08, 0, 0, 7); g.fill();
    g.fillStyle = col('#5ab84a'); for (const dx of [0.5, 0.85]) { g.beginPath(); g.arc(x + dx * s, y - s * 0.15, s * 0.14, 0.3, Math.PI * 2 - 0.3); g.lineTo(x + dx * s, y - s * 0.15); g.fill(); }
    flower(g, x + s * 0.5, y - s * 0.18, s * 0.05, col('#ff8ac0'), col('#ffe066'));
  } else if (k === 'mushrooms') {
    for (const [dx, h, r] of [[-0.3, 0.4, 0.28], [0.2, 0.3, 0.22], [0.5, 0.2, 0.15]]) {
      g.fillStyle = col('#fff3dc'); g.fillRect(x + dx * s - s * 0.05, y - h * s, s * 0.1, h * s);
      g.fillStyle = col('#ff4a3a'); g.beginPath(); g.arc(x + dx * s, y - h * s, r * s, Math.PI, 0); g.fill();
      g.fillStyle = col('#ffffff'); for (const d of [-0.4, 0.3]) { g.beginPath(); g.arc(x + dx * s + d * r * s, y - h * s - r * s * 0.45, r * s * 0.18, 0, 7); g.fill(); }
    }
  } else if (k === 'fence') {
    g.fillStyle = col('#c8925a');
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(x + (i - 2) * s * 0.4 - s * 0.08, y); g.lineTo(x + (i - 2) * s * 0.4 - s * 0.08, y - s * 0.7); g.lineTo(x + (i - 2) * s * 0.4, y - s * 0.82); g.lineTo(x + (i - 2) * s * 0.4 + s * 0.08, y - s * 0.7); g.lineTo(x + (i - 2) * s * 0.4 + s * 0.08, y); g.fill(); }
    g.fillRect(x - s * 0.95, y - s * 0.55, s * 1.9, s * 0.1); g.fillRect(x - s * 0.95, y - s * 0.25, s * 1.9, s * 0.1);
  } else if (k === 'blanket') {
    g.save(); g.translate(x, y - s * 0.2); g.transform(1, 0, -0.5, 0.45, 0, 0);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = col((i + j) % 2 ? '#ff5a6a' : '#ffffff'); g.fillRect((i - 2) * s * 0.35, (j - 2) * s * 0.35, s * 0.35, s * 0.35); }
    g.restore();
    g.fillStyle = col('#ff9a3a'); g.beginPath(); g.arc(x + s * 0.1, y - s * 0.3, s * 0.12, 0, 7); g.fill(); // (an orange on it)
  } else if (k === 'castle') {
    g.fillStyle = col('#e8c47a');
    g.fillRect(x - s * 0.5, y - s * 0.5, s, s * 0.5);
    for (const dx of [-0.5, -0.1, 0.3]) g.fillRect(x + dx * s, y - s * 0.75, s * 0.2, s * 0.25);
    g.fillStyle = col('#c89a4a'); g.fillRect(x - s * 0.1, y - s * 0.3, s * 0.2, s * 0.3);
    g.strokeStyle = col('#7a5a3a'); g.lineWidth = s * 0.03; g.beginPath(); g.moveTo(x, y - s * 0.75); g.lineTo(x, y - s * 1.1); g.stroke();
    g.fillStyle = col('#ff4a5a'); g.beginPath(); g.moveTo(x, y - s * 1.1); g.lineTo(x + s * 0.25, y - s * 1.02); g.lineTo(x, y - s * 0.94); g.fill();
  } else if (k === 'snowman') {
    g.fillStyle = col('#ffffff');
    for (const [dy, r] of [[-0.35, 0.35], [-0.85, 0.25], [-1.2, 0.18]]) { g.beginPath(); g.arc(x, y + dy * s, r * s, 0, 7); g.fill(); }
    g.fillStyle = col('#ff8a2a'); g.beginPath(); g.moveTo(x, y - 1.2 * s); g.lineTo(x + s * 0.22, y - 1.17 * s); g.lineTo(x, y - 1.14 * s); g.fill();
    g.fillStyle = '#333'; for (const d of [-0.06, 0.06]) { g.beginPath(); g.arc(x + d * s, y - 1.26 * s, s * 0.025, 0, 7); g.fill(); }
    g.fillStyle = col('#ff4a5a'); g.fillRect(x - s * 0.2, y - 1.05 * s, s * 0.4, s * 0.07);
  } else { // a log
    g.fillStyle = col('#8a5a34'); g.fillRect(x - s * 0.7, y - s * 0.35, s * 1.4, s * 0.35);
    g.fillStyle = col('#c89a6a'); g.beginPath(); g.ellipse(x + s * 0.7, y - s * 0.175, s * 0.1, s * 0.175, 0, 0, 7); g.fill();
    g.strokeStyle = col('#8a5a34'); g.lineWidth = s * 0.02; g.beginPath(); g.ellipse(x + s * 0.7, y - s * 0.175, s * 0.05, s * 0.09, 0, 0, 7); g.stroke();
  }
}

function skyProp(g, k, S, hy, night, rnd) {
  const R = (a, b) => a + rnd() * (b - a);
  g.lineCap = 'round';
  if (k === 'birds') {
    g.strokeStyle = night ? '#c8d0ff' : '#3a3a4a'; g.lineWidth = S * 0.005;
    for (let i = 0, n = 3 + Math.floor(rnd() * 4); i < n; i++) { const x = R(0.05, 0.95) * S, y = R(0.05, 0.4) * S, w = S * R(0.012, 0.022); g.beginPath(); g.moveTo(x - w, y - w * 0.4); g.quadraticCurveTo(x - w * 0.4, y - w * 0.8, x, y); g.quadraticCurveTo(x + w * 0.4, y - w * 0.8, x + w, y - w * 0.4); g.stroke(); }
  } else if (k === 'kite') {
    const x = R(0.15, 0.85) * S, y = R(0.1, 0.25) * S, w = S * 0.05;
    g.strokeStyle = '#ffffffaa'; g.lineWidth = S * 0.003; g.beginPath(); g.moveTo(x, y + w * 1.4); g.quadraticCurveTo(x + S * 0.05, y + S * 0.25, x - S * 0.02, hy + S * 0.2); g.stroke();
    for (const [c, a] of [['#ff4a6a', 0], ['#ffd84a', 1], ['#4ab0ff', 2], ['#6ad05a', 3]]) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y + w * 0.3); const P = [[0, -w], [w * 0.8, 0], [0, w * 1.4], [-w * 0.8, 0]]; g.lineTo(x + P[a][0], y + P[a][1]); g.lineTo(x + P[(a + 1) % 4][0], y + P[(a + 1) % 4][1]); g.fill(); }
    g.fillStyle = '#ff4a6a'; for (let i = 1; i < 4; i++) { g.beginPath(); g.arc(x + S * 0.01 * i, y + w * 1.4 + S * 0.03 * i, S * 0.008, 0, 7); g.fill(); }
  } else if (k === 'balloons') {
    const x = R(0.15, 0.85) * S, y = R(0.12, 0.3) * S;
    g.strokeStyle = '#ffffffcc'; g.lineWidth = S * 0.0025;
    [['#ff4a6a', -0.03, 0], ['#ffd84a', 0.02, -0.03], ['#4ab0ff', 0.05, 0.01]].forEach(([c, dx, dy]) => {
      g.beginPath(); g.moveTo(x + dx * S, y + dy * S + S * 0.035); g.lineTo(x + S * 0.01, y + S * 0.14); g.stroke();
      g.fillStyle = c; g.beginPath(); g.ellipse(x + dx * S, y + dy * S, S * 0.028, S * 0.036, 0, 0, 7); g.fill();
      g.fillStyle = '#ffffff88'; g.beginPath(); g.arc(x + dx * S - S * 0.01, y + dy * S - S * 0.012, S * 0.007, 0, 7); g.fill();
    });
  } else { // butterflies, low over the flowers
    for (let i = 0; i < 4; i++) {
      const x = R(0.05, 0.95) * S, y = R(hy - S * 0.05, S * 0.8), w = S * 0.016, c = night ? '#fff59a' : pick(rnd, ['#ff7ab8', '#ffd84a', '#8a7aff', '#ff9a3a']);
      g.fillStyle = c; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(x + d * w * 0.7, y - w * 0.3, w * 0.8, w * 0.6, d * 0.5, 0, 7); g.fill(); g.beginPath(); g.ellipse(x + d * w * 0.5, y + w * 0.5, w * 0.5, w * 0.4, -d * 0.4, 0, 7); g.fill(); }
      g.fillStyle = '#333'; g.fillRect(x - w * 0.1, y - w * 0.6, w * 0.2, w * 1.3);
    }
  }
}

function dinoAt(g, icons, it, col, tint, S) {
  const d = it.dino, sp = sprite(icons, d);
  // its shadow on the grass
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(it.x, it.y, it.s * 0.45, it.s * 0.07, 0, 0, 7); g.fill();
  if (!sp) return;
  const k = Math.min(it.s / sp.height, (it.s * 1.6) / sp.width), w = sp.width * k, h = sp.height * k;
  const up = d.pose === 'jump' ? it.s * 0.18 : 0, x = Math.max(4, Math.min(S - w - 4, it.x - w / 2)), y = it.y - h - up + it.s * 0.04;
  let pic = sp;
  if (tint) { // (evening and night colour the dinosaurs too)
    pic = document.createElement('canvas'); pic.width = sp.width; pic.height = sp.height;
    const q = pic.getContext('2d'); q.drawImage(sp, 0, 0); q.globalCompositeOperation = 'source-atop'; q.globalAlpha = tint[1] * 0.8; q.fillStyle = tint[0]; q.fillRect(0, 0, pic.width, pic.height);
  }
  g.save();
  if (d.flip) { g.translate(x + w, y); g.scale(-1, 1); g.drawImage(pic, 0, 0, w, h); } else g.drawImage(pic, x, y, w, h);
  g.restore();
  if (d.pose === 'sleep') { g.fillStyle = col('#ffffff'); g.globalAlpha = 0.85; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x + (d.flip ? w * 0.15 : w * 0.85) + i * S * 0.02 * (d.flip ? -1 : 1), y - S * (0.01 + i * 0.03), S * (0.008 + i * 0.005), 0, 7); g.fill(); } g.globalAlpha = 1; }
}
