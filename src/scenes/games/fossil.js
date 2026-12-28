// Fossil dig at the games table (#170, the games lab; owner, 28 Dec 2026: "I like the idea but I have to see it to see if
// it is fun"). Played together (turns: false): a patch of sand with a dinosaur skeleton in it. He smears the sand away
// with a finger, several fingers or a whole hand (every pointer that moves digs a big soft round hole; a finger held
// still digs slowly too). Sand puffs, a soft "shhh". When about 70 % of the bones show (counted on the bone pixels, not
// the sand) the rest of the sand blows away, the skeleton glows, the living dinosaur of that species hops in beside it
// and its name is said; the dinosaur at the table cheers; then the table's party for both.
//   - Which skeleton: the species of the dinosaur at the table first, then his other species in turn; from the third dig
//     on, sometimes one he does not have yet (a hint of what hatches), more often as his level grows.
//   - The skeleton is drawn in 2-D from the species' own shape data (dino/species.js: the spine stations, the skull's
//     profile, the limbs, horns, frill, plates, sail, crest, club …), side on, head to the right: a column of vertebrae
//     with spines, ribs, hips and shoulder blade, leg bones with knobbly ends, the skull with its eye hole. Soft parts
//     (feathers, plumes, fans) are left out: they do not fossilise.
//   - Level 0…4 (two digs a level): a bigger skeleton to uncover and deeper (darker, slower) sand. Nothing to fail.
//   - Stuck (the table's idle nudge, 20 s): the sand over the biggest still-buried part sparkles and wiggles, and the
//     dinosaur at the table looks there ("it sniffs at the right spot").
//   - Measuring: no pixel reads while digging. The bone pixels are sampled once (a coarse grid) and every dab lowers the
//     sand over the samples it touches, exactly as it erases the canvas (destination-out multiplies); the fraction is
//     counted a few times a second.
import { SPECIES, SPECIES_IDS } from '../../dino/species.js';
import { dinoText } from '../../engine/i18n.js';

const DEG = Math.PI / 180;
const DONE = 0.7; // the share of the bone samples that must show
const SHOWN = 0.3; // a sample shows when less than this much sand is left over it
const MAX_LEVEL = 4;
const MAX_PX = 1.1e6; // the sand canvas's pixels at most (a slow tablet erases and composites it)
const el = (tag, cls = '') => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ------------------------------------------------------------------ the skeleton (side on, in the species' design units, y up)
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return p1.map((_, k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3));
}
/** A station curve sampled: f (fractional station index) → interpolated station. */
function curve(st, sub = 6) {
  const pts = [], n = st.length;
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < sub; k++) pts.push(catmull(st[Math.max(0, i - 1)], st[i], st[i + 1], st[Math.min(n - 1, i + 2)], k / sub));
  pts.push(st[n - 1].slice());
  const at = (f) => { const x = clamp(f * sub, 0, pts.length - 1), i = Math.min(pts.length - 2, Math.floor(x)), t = x - i; return pts[i].map((v, k) => lerp(v, pts[i + 1][k], t)); };
  return { pts, at };
}

/**
 * The bones of a species as drawing commands: { back, front } (back: the far legs and the far row of plates, drawn a shade
 * darker behind the rest). Each: { k: 'cap', a, b, r, r2 } a tapered rod; { k: 'bone', a, b, r } a long bone with knobbly
 * ends; { k: 'ell', x, y, rx, ry, rot }; { k: 'poly', pts }; { k: 'rib', p0, p1, p2, w } a curved rod; cut: true cuts a hole.
 */
export function skeleton(sp) {
  const S = SPECIES[sp] ?? SPECIES.trex;
  const st = S.spine.map((s) => [s[0], s[1], s[2], s[3], s[4] ?? s[3]]);
  const sp5 = curve(st);
  const ring = (f) => { const [z, y, w, ht, hb] = sp5.at(f); return { z, y, w, ht, hb }; };
  const n = st.length, hip = S.hip, chest = S.chest;
  const back = [], front = [];
  const torso = (f) => clamp(Math.min(f - (hip - 1), (chest + 1) - f), 0, 1); // 1 between the hips and the shoulders, fading out
  const colY = (f) => { const r = ring(f); return r.y + r.ht * (0.12 + 0.36 * torso(f)); };
  // the vertebral column: centra spaced evenly along it, a spine on each, chevrons under the tail
  const dense = [];
  for (let f = 0; f <= n - 1 + 1e-9; f += 0.05) dense.push({ f, z: ring(f).z, y: colY(f) });
  let L = 0; dense[0].d = 0;
  for (let i = 1; i < dense.length; i++) { L += Math.hypot(dense[i].z - dense[i - 1].z, dense[i].y - dense[i - 1].y); dense[i].d = L; }
  const nV = Math.round(clamp(L / 0.095, 26, 52)), step = L / nV;
  const sail = (S.extras ?? []).find((e) => e.type === 'sail');
  const at = (d) => { let i = 1; while (i < dense.length - 1 && dense[i].d < d) i++; const a = dense[i - 1], b = dense[i], t = (d - a.d) / ((b.d - a.d) || 1); return { f: lerp(a.f, b.f, t), z: lerp(a.z, b.z, t), y: lerp(a.y, b.y, t), tz: b.z - a.z, ty: b.y - a.y }; };
  for (let i = 0; i < nV; i++) {
    const p = at((i + 0.5) * step), r = ring(p.f), l = Math.hypot(p.tz, p.ty) || 1, tz = p.tz / l, ty = p.ty / l;
    const rv = clamp(r.ht * 0.26, 0.012, 0.062), rot = Math.atan2(ty, tz);
    front.push({ k: 'ell', x: p.z, y: p.y, rx: step * 0.42, ry: rv, rot });
    const nz = -ty, ny = tz; // (the column's "up")
    let len = r.ht * (p.f < hip ? 0.55 : p.f > chest + 0.5 ? 0.38 : 0.6);
    if (sail && p.f >= sail.f0 && p.f <= sail.f1) len += sail.h * Math.pow(Math.sin(Math.PI * (p.f - sail.f0) / (sail.f1 - sail.f0)), sail.pow ?? 0.5);
    if (len > rv * 1.2) front.push({ k: 'cap', a: [p.z, p.y], b: [p.z + nz * len - tz * len * 0.18, p.y + ny * len - ty * len * 0.18], r: rv * 0.62, r2: rv * 0.4 });
    if (p.f < hip - 0.3 && r.hb > 0.04) { const c = r.hb * 0.42; front.push({ k: 'cap', a: [p.z, p.y], b: [p.z - nz * c - tz * c * 0.35, p.y - ny * c - ty * c * 0.35], r: rv * 0.5, r2: rv * 0.3 }); }
  }
  // ribs: from just in front of the hips to the shoulders, curving down and back
  const f0 = hip + 0.25, f1 = chest + 0.3, nR = Math.round(clamp((f1 - f0) * 4.5, 7, 13));
  for (let i = 0; i < nR; i++) {
    const f = lerp(f0, f1, i / (nR - 1)), r = ring(f), y0 = colY(f), u = lerp(0.6, 1, Math.sin(Math.PI * clamp((i + 1) / nR, 0, 1) * 0.75));
    const deep = (r.y - r.hb * 0.84 - y0) * u;
    front.push({ k: 'rib', p0: [r.z, y0], p1: [r.z + r.hb * 0.42, y0 + deep * 0.45], p2: [r.z - r.hb * 0.1, y0 + deep], w: clamp(r.hb * 0.075, 0.018, 0.034) });
  }
  // the hips and the shoulder blade
  { const r = ring(hip), y = colY(hip);
    front.push({ k: 'cap', a: [r.z, r.y - r.hb * 0.2], b: [r.z + r.hb * 0.5, r.y - r.hb * 0.92], r: 0.034, r2: 0.05 });
    front.push({ k: 'cap', a: [r.z, r.y - r.hb * 0.2], b: [r.z - r.hb * 0.55, r.y - r.hb * 0.78], r: 0.032, r2: 0.022 });
    front.push({ k: 'ell', x: r.z + 0.02, y: y - 0.03, rx: r.hb * 0.78, ry: r.hb * 0.3, rot: 0 });
    front.push({ k: 'ell', x: r.z + 0.04, y: r.y - r.hb * 0.12, rx: 0.045, ry: 0.045, rot: 0, cut: true }); }
  { const r = ring(chest), y = colY(chest);
    front.push({ k: 'cap', a: [r.z - 0.06, y + 0.03], b: [r.z + 0.1, r.y - r.hb * 0.55], r: 0.065, r2: 0.035 }); }
  // the legs (the far ones behind, a little swung)
  const limb = (cfg, kind, far) => {
    if (!cfg) return;
    const a = ring(cfg.at), jy = a.y + cfg.y * (cfg.y < 0 ? a.hb : a.ht), jz = a.z + (cfg.dz ?? 0);
    const footH = cfg.foot.h ?? 0.05;
    let k = 1;
    if (cfg.ground !== false) k = (jy - footH) / cfg.segs.reduce((s, g) => s + g[0] * Math.cos(g[1] * DEG), 0);
    const pts = [[jz, jy]], out = far ? back : front;
    cfg.segs.forEach((g, i) => { const A = (g[1] + (far ? (i === 0 ? 14 : -6) : 0)) * DEG, p = pts[i]; pts.push([p[0] + g[0] * k * Math.sin(A), p[1] - g[0] * k * Math.cos(A)]); });
    for (let i = 0; i < cfg.segs.length; i++) out.push({ k: 'bone', a: pts[i], b: pts[i + 1], r: clamp((cfg.r[i] ?? 0.05) * 0.3, 0.02, 0.07) });
    const e = pts[pts.length - 1], F = cfg.foot, last = pts[pts.length - 2], br = clamp((cfg.r[cfg.segs.length - 1] ?? 0.05) * 0.3, 0.02, 0.07);
    if (F.type === 'toes') {
      const len = F.len ?? 0.2;
      for (const [ang, s] of [[-6, 1], [12, 0.8]]) {
        const A = ang * DEG, b = [e[0] + Math.cos(A) * len * s, e[1] + Math.sin(A) * len * s - footH * 0.5];
        out.push({ k: 'cap', a: e, b, r: br * 0.7, r2: br * 0.45 });
        const c = F.claw ?? 0.05; out.push({ k: 'cap', a: b, b: [b[0] + c * 0.9, b[1] - c * 0.6], r: br * 0.45, r2: 0.004 });
      }
      if (F.sickle) out.push({ k: 'cap', a: e, b: [e[0] + 0.05, e[1] + 0.08], r: br * 0.5, r2: 0.005 });
    } else if (F.type === 'stump') {
      out.push({ k: 'ell', x: e[0] + 0.02, y: e[1] - footH * 0.35, rx: br * 1.9, ry: Math.max(footH * 0.55, br * 0.8), rot: 0 });
      for (let i = 0; i < (F.nails ?? 3); i++) out.push({ k: 'ell', x: e[0] + br * 1.7 + i * 0.012, y: e[1] - footH * 0.5 + i * 0.02, rx: 0.026, ry: 0.02, rot: 0 });
    } else { // a hand: fingers carry on from the forearm, with their claws
      const dz = e[0] - last[0], dy = e[1] - last[1], l = Math.hypot(dz, dy) || 1, ux = dz / l, uy = dy / l;
      const nf = Math.min(3, F.n ?? 3), c = F.claw ?? 0.05;
      for (let i = 0; i < nf; i++) {
        const A = (i - (nf - 1) / 2) * 0.35, cx = ux * Math.cos(A) - uy * Math.sin(A), cy = ux * Math.sin(A) + uy * Math.cos(A);
        const b = [e[0] + cx * 0.06, e[1] + cy * 0.06];
        out.push({ k: 'cap', a: e, b, r: br * 0.55, r2: br * 0.45 });
        out.push({ k: 'cap', a: b, b: [b[0] + cx * c * 1.1 + 0.01, b[1] + cy * c * 1.1 - c * 0.3], r: br * 0.45, r2: 0.004 });
      }
    }
  };
  limb(S.hind, 'hind', true); limb(S.fore, 'fore', true);
  limb(S.hind, 'hind', false); limb(S.fore, 'fore', false);
  // the skull: its profile from the species' head stations, pitched as it is held; an eye hole, a nostril, the mouth
  const H = S.head, p = (H.pitch ?? 0) * DEG, J = [st[n - 1][0], st[n - 1][1]];
  const hf = [Math.cos(p), -Math.sin(p)], hu = [Math.sin(p), Math.cos(p)];
  const hp = (z, y) => [J[0] + hf[0] * z + hu[0] * y, J[1] + hf[1] * z + hu[1] * y];
  const hs = curve(H.st.map((s) => [s[0], s[1], s[2], s[3] ?? s[2]]), 4);
  const topAt = (t) => { let b = hs.pts[0]; for (const r of hs.pts) if (Math.abs(r[0] - t) < Math.abs(b[0] - t)) b = r; return { top: b[2], bot: b[3] }; };
  const extras = S.extras ?? [];
  // (the frill grows out of the back of the skull and lies behind it)
  for (const ex of extras.filter((e) => e.type === 'frill')) {
    const tilt = (ex.tilt ?? 32) * DEG + (ex.dish ?? 10) * DEG * 0.5, span = (ex.span ?? 118) * DEG, z0 = ex.t * H.len, r0 = topAt(ex.t);
    const lenAt = (phi) => ex.len * (1 - 0.8 * Math.pow(Math.abs(phi) / span, ex.round ?? 2.4));
    const outer = [], base = [];
    for (let i = 0; i <= 12; i++) {
      const phi = (i / 12) * span, Lp = lenAt(phi), y0 = (Math.cos(phi) > 0 ? r0.top : r0.bot) * 0.86 * Math.cos(phi);
      outer.push(hp(z0 - Lp * Math.cos(tilt), y0 + Math.cos(phi) * Lp * Math.sin(tilt)));
      base.push(hp(z0 + 0.04, y0));
    }
    front.push({ k: 'poly', pts: [...outer, ...base.reverse()] });
    for (const [u, ph] of [[0.55, 0.12], [0.5, 0.42]]) { const Lp = lenAt(ph * span) * u, c = hp(z0 - Lp * Math.cos(tilt), r0.top * 0.5 * Math.cos(ph * span) + Math.cos(ph * span) * Lp * Math.sin(tilt)); front.push({ k: 'ell', x: c[0], y: c[1], rx: ex.len * 0.13, ry: ex.len * 0.09, rot: tilt - p, cut: true }); }
    if (ex.spikes) {
      for (const [i, f] of ex.spikes.at.entries()) {
        const phi = f * span, Lp = lenAt(phi), y0 = r0.top * 0.86 * Math.cos(phi);
        const rim = [z0 - Lp * Math.cos(tilt), y0 + Math.cos(phi) * Lp * Math.sin(tilt)];
        const dz = -Math.cos(tilt), dy = Math.sin(tilt) * Math.cos(phi) + (ex.spikes.up ?? 0.3), l = Math.hypot(dz, dy), len = ex.spikes.len * (ex.spikes.sizes?.[i] ?? 1);
        front.push({ k: 'cap', a: hp(rim[0] + 0.03 * Math.cos(tilt), rim[1] - 0.03), b: hp(rim[0] + dz / l * len, rim[1] + dy / l * len), r: ex.spikes.r ?? 0.05, r2: 0.006 });
      }
    }
  }
  for (const ex of extras.filter((e) => e.type === 'crest')) { // a hadrosaur's crest: a tube along a curve in head space
    const [a, b, c] = ex.path;
    for (let i = 0; i <= 14; i++) {
      const t = i / 14, z = (1 - t) ** 2 * a[0] + 2 * t * (1 - t) * b[0] + t * t * c[0], y = (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * b[1] + t * t * c[1], q = hp(z, y), r = lerp(ex.r0, ex.r1, t) * 0.9;
      front.push({ k: 'ell', x: q[0], y: q[1], rx: r, ry: r, rot: 0 });
    }
  }
  const top = [], bot = [];
  for (const r of hs.pts) { top.push(hp(r[0] * H.len, r[2] * 0.92)); bot.push(hp(r[0] * H.len, -r[3] * 0.9)); }
  front.push({ k: 'poly', pts: [...top, ...bot.reverse()] });
  front.push({ k: 'ell', x: J[0], y: J[1], rx: topAt(0).top * 0.7, ry: topAt(0).top * 0.7, rot: 0 }); // (the back of the skull)
  for (const ex of extras.filter((e) => e.type === 'dome')) { const c = hp(ex.t * H.len, ex.y); front.push({ k: 'ell', x: c[0], y: c[1], rx: ex.r[2], ry: ex.r[1], rot: -p }); }
  for (const ex of extras.filter((e) => e.type === 'fins')) for (const f of ex.list) {
    const ol = f.outline ?? [[-0.5, 0], [-0.3, 0.9], [0.2, 0.8], [0.5, 0]];
    front.push({ k: 'poly', pts: ol.map(([u, v]) => hp(f.t * H.len + u * f.len, lerp(f.y, f.y1 ?? f.y, u + 0.5) + v * f.h)) });
  }
  const meat = S.diet === 'meat';
  const E = H.eye, eT = topAt(E.t), eye = hp(E.t * H.len, E.y * eT.top * 0.9);
  front.push({ k: 'ell', x: eye[0], y: eye[1], rx: E.r * 1.5, ry: E.r * 1.35, rot: 0, cut: true });
  if (meat) { const t = Math.min(0.62, E.t + 0.24), c = hp(t * H.len, topAt(t).top * 0.25); front.push({ k: 'ell', x: c[0], y: c[1], rx: H.len * 0.11, ry: topAt(t).top * 0.28, rot: -p - 0.15, cut: true }); }
  { const t = H.nostril?.t ?? 0.88, c = hp(t * H.len, topAt(t).top * 0.45); front.push({ k: 'ell', x: c[0], y: c[1], rx: 0.03, ry: 0.02, rot: -p, cut: true }); }
  const M = H.mouth, gap = meat ? 0.04 : 0.022, mouth = [];
  for (let i = 0; i <= 10; i++) { const t = lerp(Math.max(0.05, M.hinge - 0.12), 0.97, i / 10), kk = clamp((t - M.hinge) / (1 - M.hinge), 0, 1); mouth.push(hp(t * H.len, lerp(M.y0, M.y1, kk) - (M.smile ?? 0.02) * Math.sin(Math.PI * kk) * H.len)); }
  front.push({ k: 'line', pts: mouth, w: gap, cut: true });
  if (H.teeth) for (let i = 0; i < H.teeth.n + 3; i++) {
    const t = lerp(H.teeth.t0 ?? 0.4, 0.93, i / (H.teeth.n + 2)), q = mouth.reduce((b, m) => (Math.abs(m[0] - hp(t * H.len, 0)[0]) < Math.abs(b[0] - hp(t * H.len, 0)[0]) ? m : b), mouth[0]);
    const l = H.teeth.len * 0.55;
    front.push({ k: 'poly', pts: [[q[0] - l * 0.3, q[1] + gap * 0.5], [q[0] + l * 0.3, q[1] + gap * 0.5], [q[0] + l * 0.05, q[1] + gap * 0.5 - l]] });
  }
  for (const ex of extras.filter((e) => e.type === 'horns')) for (const h of ex.list) {
    const b = hp(h.t * H.len, h.y * 0.92), dz = hf[0] * h.dir[2] + hu[0] * h.dir[1], dy = hf[1] * h.dir[2] + hu[1] * h.dir[1], l = Math.hypot(dz, dy) || 1;
    let ux = dz / l, uy = dy / l;
    if (h.bend) { const bz = hf[0] * h.bend[2] + hu[0] * h.bend[1], by = hf[1] * h.bend[2] + hu[1] * h.bend[1]; ux += bz * (h.curl ?? 0) * 0.4; uy += by * (h.curl ?? 0) * 0.4; const m = Math.hypot(ux, uy); ux /= m; uy /= m; }
    front.push({ k: 'cap', a: b, b: [b[0] + ux * h.len, b[1] + uy * h.len], r: h.r, r2: h.blunt ? h.r * 0.7 : 0.006 });
  }
  // the back: plates (two rows, the far one behind), spikes, armour studs, the tail club
  for (const ex of extras) {
    if (ex.type === 'plates') {
      for (let i = 0; i < ex.n; i++) {
        const u = i / Math.max(1, ex.n - 1), f = lerp(ex.f0, ex.f1, u), r = ring(f), s = ex.size * lerp(ex.min ?? 0.3, 1, Math.pow(Math.sin(Math.PI * Math.pow(u, ex.skew ?? 1)), 1.4));
        const by = r.y + r.ht * 0.82, z = r.z + (i % 2 ? 0.05 : -0.05), lean = (ex.lean ?? 0.1) * s;
        (i % 2 ? back : front).push({ k: 'poly', pts: [[z - s * 0.3, by], [z - s * 0.36 - lean * 0.3, by + s * 0.45], [z - lean, by + s], [z + s * 0.3 - lean * 0.5, by + s * 0.5], [z + s * 0.26, by]] });
      }
    } else if (ex.type === 'tailSpikes') {
      for (let i = 0; i < ex.pairs; i++) {
        const f = lerp(ex.f0, ex.f1, ex.pairs > 1 ? i / (ex.pairs - 1) : 0.5), r = ring(f), y = r.y + r.ht * 0.5, dz = -(ex.back ?? 0.6), dy = ex.up ?? 0.7, l = Math.hypot(dz, dy);
        back.push({ k: 'cap', a: [r.z + 0.04, y], b: [r.z + 0.04 + dz / l * ex.len * 0.9, y + dy / l * ex.len * 0.9], r: (ex.r ?? 0.04) * 1.4, r2: 0.005 });
        front.push({ k: 'cap', a: [r.z, y], b: [r.z + dz / l * ex.len, y + dy / l * ex.len], r: (ex.r ?? 0.04) * 1.5, r2: 0.005 });
      }
    } else if (ex.type === 'armor') {
      const rows = ex.rows ?? 4;
      for (let i = 0; i < rows; i++) {
        const f = lerp(ex.f0, ex.f1, rows > 1 ? i / (rows - 1) : 0.5), r = ring(f);
        for (const a of ex.angles) {
          if (a > 1.2) continue;
          const y = r.y + r.ht * Math.cos(a) * 0.98, s = ex.size;
          if (ex.spiky) front.push({ k: 'cap', a: [r.z, y - s * 0.3], b: [r.z - s * (ex.sweep ?? 0.3), y + s * (ex.spikeLen ?? 2.2) * 0.7], r: s * 0.7, r2: 0.005 });
          else front.push({ k: 'ell', x: r.z, y, rx: s * (ex.long ?? 1.2) * 0.8, ry: s * 0.6, rot: 0 });
        }
      }
    } else if (ex.type === 'club') {
      const r = ring(ex.f); // (two lobes of bone, not an egg)
      for (const sd of [1, -1]) front.push({ k: 'ell', x: r.z - ex.r * 0.1, y: r.y + sd * ex.r * 0.22, rx: ex.r * 0.55, ry: ex.r * 0.36, rot: sd * 0.25 });
    }
  }
  const skull = hp(H.len * 0.45, 0);
  return { back, front, head: skull, hipZ: ring(hip).z };
}

/** The bounds of a skeleton's drawing commands. */
function boundsOf(sk) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const add = (x, y, r = 0) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); };
  for (const c of [...sk.back, ...sk.front]) {
    if (c.cut) continue;
    if (c.k === 'ell') add(c.x, c.y, Math.max(c.rx, c.ry));
    else if (c.k === 'cap' || c.k === 'bone') { const r = c.k === 'bone' ? c.r * 1.6 : Math.max(c.r, c.r2 ?? c.r); add(...c.a, r); add(...c.b, r); }
    else if (c.k === 'rib') { add(...c.p0, c.w); add(...c.p1, c.w); add(...c.p2, c.w); }
    else for (const q of c.pts) add(...q, c.w ?? 0);
  }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

function drawCmds(g, cmds) {
  for (const c of cmds) {
    g.globalCompositeOperation = c.cut ? 'destination-out' : 'source-over';
    g.beginPath();
    if (c.k === 'ell') g.ellipse(c.x, c.y, c.rx, c.ry, c.rot ?? 0, 0, Math.PI * 2);
    else if (c.k === 'cap' || c.k === 'bone') {
      const [ax, ay] = c.a, [bx, by] = c.b, r1 = c.r, r2 = c.r2 ?? c.r, l = Math.hypot(bx - ax, by - ay) || 1e-6, nx = -(by - ay) / l, ny = (bx - ax) / l;
      g.moveTo(ax + nx * r1, ay + ny * r1); g.lineTo(bx + nx * r2, by + ny * r2); g.lineTo(bx - nx * r2, by - ny * r2); g.lineTo(ax - nx * r1, ay - ny * r1); g.closePath();
      g.moveTo(ax + r1, ay); g.arc(ax, ay, r1, 0, Math.PI * 2);
      g.moveTo(bx + r2, by); g.arc(bx, by, r2, 0, Math.PI * 2);
      if (c.k === 'bone') { // knobbly ends: two bumps each, a little in from the joint
        const ux = (bx - ax) / l, uy = (by - ay) / l, k = Math.min(c.r * 0.6, l * 0.15);
        for (const [px, py, s] of [[ax + ux * k, ay + uy * k, 1], [bx - ux * k, by - uy * k, 1]]) for (const sd of [1, -1]) {
          const cx = px + nx * sd * c.r * 0.62, cy = py + ny * sd * c.r * 0.62; g.moveTo(cx + c.r * 0.78 * s, cy); g.arc(cx, cy, c.r * 0.78 * s, 0, Math.PI * 2);
        }
      }
    } else if (c.k === 'rib') {
      g.lineWidth = c.w; g.lineCap = 'round'; g.moveTo(...c.p0); g.quadraticCurveTo(...c.p1, ...c.p2); g.stroke(); continue;
    } else if (c.k === 'line') {
      g.lineWidth = c.w; g.lineCap = 'round'; g.lineJoin = 'round'; c.pts.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.stroke(); continue;
    } else { c.pts.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.closePath(); }
    g.fill();
  }
  g.globalCompositeOperation = 'source-over';
}

/** One layer of bone (white mask → an outline, an ivory fill, a shaded lower edge, a lit upper edge, speckles) onto out. */
function paintBone(out, cmds, xf, tone, rnd) {
  const W = out.width, H = out.height, m = canvas(W, H), g = m.getContext('2d');
  g.setTransform(...xf); g.fillStyle = g.strokeStyle = '#fff'; drawCmds(g, cmds); g.setTransform(1, 0, 0, 1, 0, 0);
  const tint = (fill, dx = 0, dy = 0, cut = null) => {
    const c = canvas(W, H), q = c.getContext('2d');
    q.drawImage(m, dx, dy); q.globalCompositeOperation = 'source-in'; q.fillStyle = fill; q.fillRect(0, 0, W, H);
    if (cut) { q.globalCompositeOperation = 'destination-out'; q.drawImage(m, cut[0], cut[1]); }
    return c;
  };
  const o = out.getContext('2d'), ow = Math.max(1.4, W * 0.0024), sh = Math.max(1.2, W * 0.0028);
  const edge = tint(tone.edge);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; o.drawImage(edge, Math.cos(a) * ow, Math.sin(a) * ow); }
  const grad = o.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, tone.fill[0]); grad.addColorStop(1, tone.fill[1]);
  const fill = tint(grad), fq = fill.getContext('2d');
  fq.globalCompositeOperation = 'source-atop';
  for (let i = 0, nDots = (W * H) / 260; i < nDots; i++) { fq.fillStyle = rnd() < 0.5 ? tone.speck : '#fffaf0'; fq.globalAlpha = 0.25 + rnd() * 0.35; fq.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1 + rnd() * 2); }
  o.drawImage(fill, 0, 0);
  o.globalAlpha = 0.8; o.drawImage(tint(tone.shade, 0, 0, [-sh, -sh]), 0, 0);
  o.globalAlpha = 0.55; o.drawImage(tint('#fffbf0', 0, 0, [sh * 0.8, sh * 0.8]), 0, 0);
  o.globalAlpha = 1;
}

const TONE_FRONT = { edge: '#6b4a2a', fill: ['#f6eed8', '#e2d1a8'], shade: '#b79a68', speck: '#a88a5c' };
const TONE_BACK = { edge: '#5a3d22', fill: ['#d9c89f', '#c3ad80'], shade: '#9c8054', speck: '#8c7048' };

/**
 * The skeleton of sp drawn into a W × H canvas, fitted into the box [x, y, w, h] (pixels), tilted a little. crop: up to
 * 40 % of the tail may run off the left edge when that makes the rest bigger (a tall patch on a tablet).
 */
export function drawSkeleton(sp, W, H, box, tilt = 0, rnd = Math.random, crop = false) {
  const sk = skeleton(sp), b = boundsOf(sk), out = canvas(W, H);
  const cut = crop ? Math.max(0, sk.hipZ - b.x0) * 0.4 : 0;
  const s = Math.min(box[2] / (b.w - cut), box[3] / b.h), cx = box[0] + box[2] / 2, cy = box[1] + box[3] / 2;
  const ox = s * b.w <= box[2] ? cx - s * (b.x0 + b.x1) / 2 : box[0] + box[2] - s * b.x1, oy = cy + s * (b.y0 + b.y1) / 2;
  const c = Math.cos(tilt), si = Math.sin(tilt);
  // (x, y) → scaled, y flipped, then turned by tilt about the box's middle: [a b c d e f] of setTransform
  const xf = [c * s, si * s, si * s, -c * s, cx + c * (ox - cx) - si * (oy - cy), cy + si * (ox - cx) + c * (oy - cy)];
  paintBone(out, sk.back, xf, TONE_BACK, rnd);
  paintBone(out, sk.front, xf, TONE_FRONT, rnd);
  const [hx, hy] = sk.head;
  return { canvas: out, head: [xf[0] * hx + xf[2] * hy + xf[4], xf[1] * hx + xf[3] * hy + xf[5]], scale: s };
}

// ------------------------------------------------------------------ the ground
function paintBed(W, H, rnd) {
  const c = canvas(W, H), g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, '#a87b4a'); grad.addColorStop(1, '#8e6339');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  g.lineCap = 'round';
  for (let i = 0; i < 7; i++) { // faint layers of rock
    const y = (i + 0.5) * H / 7 + (rnd() - 0.5) * H * 0.05; g.strokeStyle = i % 2 ? '#7a532e33' : '#c0915e33'; g.lineWidth = H * (0.02 + rnd() * 0.03);
    g.beginPath(); for (let x = -20; x <= W + 20; x += W / 12) g.lineTo(x, y + Math.sin(x / W * 6 + i) * H * 0.015); g.stroke();
  }
  for (let i = 0, n = (W * H) / 180; i < n; i++) { g.fillStyle = rnd() < 0.5 ? '#6e4a2944' : '#d3a87444'; g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2.5, 1 + rnd() * 2.5); }
  const u = Math.min(W, H);
  for (let i = 0; i < 9; i++) { // pebbles
    const x = rnd() * W, y = rnd() * H, r = u * (0.008 + rnd() * 0.018);
    g.fillStyle = ['#8a7a66', '#9a8a70', '#6f6253'][i % 3]; g.beginPath(); g.ellipse(x, y, r * 1.3, r, rnd() * 3, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff33'; g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.3, r * 0.5, r * 0.3, 0, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 2; i++) { // a little ammonite or two
    const x = W * (0.08 + rnd() * 0.84), y = H * (i ? 0.85 : 0.12) + (rnd() - 0.5) * H * 0.06, r = u * 0.035;
    g.strokeStyle = '#e6d4ad'; g.lineWidth = r * 0.28; g.beginPath();
    for (let a = 0; a < Math.PI * 6; a += 0.2) { const rr = r * Math.exp(-a * 0.16); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.stroke();
  }
  return c;
}

function paintSand(W, H, level, rnd) {
  const c = canvas(W, H), g = c.getContext('2d'), deep = level / MAX_LEVEL;
  const grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, deep > 0.4 ? '#ecc472' : '#f5dc98'); grad.addColorStop(1, deep > 0.4 ? '#dca85a' : '#e8c477');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  const u = Math.min(W, H);
  for (let i = 0; i < 6; i++) { // damp patches
    const x = rnd() * W, y = rnd() * H, r = u * (0.12 + rnd() * 0.2), rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, '#c99a5233'); rg.addColorStop(1, '#c99a5200'); g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.lineCap = 'round';
  for (let i = 0; i < 16; i++) { // ripples
    const y = rnd() * H, x = rnd() * W, w = u * (0.15 + rnd() * 0.25);
    g.strokeStyle = '#fff4d066'; g.lineWidth = u * 0.008; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y - u * 0.03, x + w, y); g.stroke();
    g.strokeStyle = '#b8853f33'; g.beginPath(); g.moveTo(x - w, y + u * 0.012); g.quadraticCurveTo(x, y - u * 0.018, x + w, y + u * 0.012); g.stroke();
  }
  for (let i = 0, n = (W * H) / 90; i < n; i++) { g.fillStyle = rnd() < 0.55 ? '#a8783a55' : '#fff8dc77'; g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 1.6, 1 + rnd() * 1.6); }
  return c;
}

function brushSprite() {
  const c = canvas(128, 128), g = c.getContext('2d'), rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(0.5, 'rgba(0,0,0,0.8)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  return c;
}
/** The brush's strength at u = distance / radius (the sprite's gradient, exactly). */
const prof = (u) => (u >= 1 ? 0 : u < 0.5 ? 1 - 0.4 * u : 1.6 * (1 - u));

// ------------------------------------------------------------------ the game
const level = (rec) => clamp(rec.level | 0, 0, MAX_LEVEL);

/** Which skeleton: his dinosaur's species first, then his others in turn; from the third dig, now and then a new one. */
function choose(T, rec) {
  const G = T.game, pics = T.pics(SPECIES_IDS.length), ownSp = new Set(G.save.dinos.map((d) => d.sp));
  const own = pics.filter(([sp]) => ownSp.has(sp));
  const fresh = pics.filter(([sp]) => !ownSp.has(sp));
  if (!rec.n || !own.length) return { pic: own[0] ?? pics[0], own: true };
  if (rec.n >= 2 && fresh.length && T.rnd() < Math.min(0.45, 0.15 + 0.08 * level(rec))) return { pic: fresh[Math.floor(T.rnd() * fresh.length)], own: false };
  const next = own.filter(([sp]) => sp !== rec.last);
  return { pic: (next.length ? next : own)[Math.floor(T.rnd() * (next.length || own.length))], own: true };
}

function build(T, w, h) {
  const g = T.g, lv = level(T.rec);
  const dpr = Math.min(devicePixelRatio || 1, 2), k = Math.min(dpr, Math.sqrt(MAX_PX / Math.max(1, w * h)));
  const W = Math.round(w * k), H = Math.round(h * k), rnd = T.rnd;
  g.W = W; g.H = H;
  for (const c of [g.bedC, g.boneC, g.sandC]) { c.width = W; c.height = H; }
  g.bedC.getContext('2d').drawImage(paintBed(W, H, rnd), 0, 0);
  g.sandC.getContext('2d').drawImage(paintSand(W, H, lv, rnd), 0, 0);
  // the skeleton: bigger as he gets better (more to uncover), tilted a little, as found
  const fill = lerp(0.72, 0.92, lv / MAX_LEVEL), bw = W * fill, bh = H * lerp(0.72, 0.86, lv / MAX_LEVEL);
  const sk = drawSkeleton(g.sp, W, H, [(W - bw) / 2, (H - bh) / 2, bw, bh], (rnd() - 0.5) * 0.14, rnd, W < H * 1.3);
  g.boneC.getContext('2d').drawImage(sk.canvas, 0, 0);
  g.head = sk.head;
  // the bone samples: a coarse grid over the bone pixels (read once), bucketed for the brush
  const step = Math.max(4, Math.round(Math.min(W, H) / 90)), data = sk.canvas.getContext('2d').getImageData(0, 0, W, H).data;
  const px = [], py = [];
  for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) if (data[(Math.floor(y) * W + Math.floor(x)) * 4 + 3] > 140) { px.push(x); py.push(y); }
  g.px = Float32Array.from(px); g.py = Float32Array.from(py); g.sand = new Float32Array(px.length).fill(1);
  g.R = clamp(Math.min(W, H) * 0.1, 26 * k, 95 * k) * (1 - 0.05 * lv); // (a big brush: a finger digs a palm's width)
  g.strength = lerp(0.27, 0.16, lv / MAX_LEVEL); // (deeper sand: more rubs)
  g.cell = g.R; g.cols = Math.ceil(W / g.cell); g.rows = Math.ceil(H / g.cell);
  g.buckets = Array.from({ length: g.cols * g.rows }, () => []);
  for (let i = 0; i < px.length; i++) g.buckets[Math.min(g.rows - 1, Math.floor(py[i] / g.cell)) * g.cols + Math.min(g.cols - 1, Math.floor(px[i] / g.cell))].push(i);
  g.ready = true;
}

/** A soft round hole in the sand at (x, y) (bitmap px), radius r, and the same off the bone samples under it. */
function dab(T, x, y, r, s) {
  const g = T.g, q = g.sandC.getContext('2d');
  q.globalCompositeOperation = 'destination-out'; q.globalAlpha = s;
  q.drawImage(g.brush, x - r, y - r, r * 2, r * 2);
  q.globalAlpha = 1; q.globalCompositeOperation = 'source-over';
  const c0 = Math.max(0, Math.floor((x - r) / g.cell)), c1 = Math.min(g.cols - 1, Math.floor((x + r) / g.cell));
  const r0 = Math.max(0, Math.floor((y - r) / g.cell)), r1 = Math.min(g.rows - 1, Math.floor((y + r) / g.cell));
  for (let row = r0; row <= r1; row++) for (let col = c0; col <= c1; col++) for (const i of g.buckets[row * g.cols + col]) {
    const d = Math.hypot(g.px[i] - x, g.py[i] - y);
    if (d < r) g.sand[i] *= 1 - s * prof(d / r);
  }
  g.dirty = true;
}

function measure(g) { let n = 0; for (let i = 0; i < g.sand.length; i++) if (g.sand[i] < SHOWN) n++; return g.sand.length ? n / g.sand.length : 1; }

/** Where the most bone is still under sand (bitmap px): the middle of the buried samples in the fullest cell of a coarse grid. */
function buriedSpot(g) {
  const C = 5, R = 4, cnt = new Array(C * R).fill(0), sx = new Array(C * R).fill(0), sy = new Array(C * R).fill(0);
  for (let i = 0; i < g.sand.length; i++) {
    if (g.sand[i] < SHOWN) continue;
    const k = Math.min(R - 1, Math.floor(g.py[i] / g.H * R)) * C + Math.min(C - 1, Math.floor(g.px[i] / g.W * C));
    cnt[k]++; sx[k] += g.px[i]; sy[k] += g.py[i];
  }
  let best = 0; for (let k = 1; k < cnt.length; k++) if (cnt[k] > cnt[best]) best = k;
  return cnt[best] ? [sx[best] / cnt[best], sy[best] / cnt[best]] : g.head;
}

/** Bitmap px → px inside the patch (css). */
const toCss = (g, x, y) => [x * g.lay.w / g.W, y * g.lay.h / g.H];

function puff(T, x, y, big = false) {
  const g = T.g, [cx, cy] = toCss(g, x, y), p = el('i', 'fpuff');
  const s = (big ? 26 : 12) + T.rnd() * (big ? 24 : 12);
  Object.assign(p.style, { left: `${cx - s / 2}px`, top: `${cy - s / 2}px`, width: `${s}px`, height: `${s}px` });
  p.style.setProperty('--dx', `${(T.rnd() - 0.5) * (big ? 180 : 70)}px`); p.style.setProperty('--dy', `${-20 - T.rnd() * (big ? 120 : 50)}px`);
  g.patch.append(p);
  setTimeout(() => p.remove(), 900);
}

/** Put the sniff spot over the biggest buried part (for the nudge, and the first hint). */
function placeSniff(T) {
  const g = T.g; if (!g.ready || !g.lay) return null;
  const [x, y] = buriedSpot(g), [cx, cy] = toCss(g, x, y), s = Math.max(110, (g.R * 3.2) * g.lay.w / g.W);
  Object.assign(g.sniff.style, { left: `${cx - s / 2}px`, top: `${cy - s / 2}px`, width: `${s}px`, height: `${s}px` });
  g.sniffAt = [x, y];
  return g.sniff;
}

function reveal(T) {
  const g = T.g, G = T.game, A = T.actor;
  if (g.done) return;
  g.done = true; T.busy = true; g.downs.clear();
  g.sandC.classList.add('gone');
  G.audio.sfx('whoosh');
  for (let i = 0; i < 18; i++) puff(T, T.rnd() * g.W, T.rnd() * g.H, true);
  T.after(0.8, () => { g.boneC.classList.add('glow'); G.audio.sfx('find'); A?.play('ooh', true); T.lookAt(g.patch); });
  T.after(1.7, () => {
    g.dino.classList.add('in'); G.audio.sfx('chime');
    T.after(0.35, () => { G.speech.say(dinoText(g.sp).say); });
    T.after(0.6, () => { A?.play('cheer', true); T.lookAtHim(); });
  });
  T.after(3.6, () => T.finish());
}

export default {
  id: 'fossil',
  turns: false,
  clean(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    return { n: Math.max(0, r.n | 0), level: clamp(r.level | 0, 0, MAX_LEVEL), last: typeof r.last === 'string' ? r.last : null };
  },
  endGame(rec, r, o = {}) { if (o.left || !(r > 0)) return; rec.n = (rec.n | 0) + 1; rec.level = Math.min(MAX_LEVEL, Math.floor(rec.n / 2)); },

  pic(T) {
    const sp = T.actor?.data.sp ?? 'trex', c = canvas(192, 192), q = c.getContext('2d');
    q.save(); q.beginPath(); q.roundRect(10, 10, 172, 172, 26); q.clip();
    q.drawImage(paintBed(192, 192, mulberry(3)), 0, 0);
    q.drawImage(drawSkeleton(sp, 192, 192, [14, 44, 168, 112], -0.05, mulberry(5), true).canvas, 0, 0);
    const sand = paintSand(192, 192, 0, mulberry(7)), sq = sand.getContext('2d');
    sq.globalCompositeOperation = 'destination-out'; sq.lineCap = 'round'; sq.lineJoin = 'round'; sq.lineWidth = 58; sq.strokeStyle = '#000';
    sq.beginPath(); sq.moveTo(200, 80); sq.quadraticCurveTo(120, 60, 110, 110); sq.quadraticCurveTo(100, 150, 40, 140); sq.stroke();
    q.drawImage(sand, 0, 0); q.restore();
    q.strokeStyle = '#fff'; q.lineWidth = 7; q.beginPath(); q.roundRect(10, 10, 172, 172, 26); q.stroke();
    return c;
  },

  start(T, rec) {
    const { pic, own } = choose(T, rec);
    rec.last = pic[0];
    const g = { sp: pic[0], seed: pic[1], stage: pic[2], own, ready: false, done: false, frac: 0, downs: new Map(), lay: null, ooh: false,
      soundT: 0, lookT: 0, holdT: 0, measureT: 0, brush: brushSprite(), dirty: false, sniffAt: null, digs: 0 };
    g.patch = el('div', 'fpatch');
    g.bedC = el('canvas', 'fbed'); g.boneC = el('canvas', 'fbones'); g.sandC = el('canvas', 'fsand');
    g.sniff = el('div', 'fsniff'); for (let i = 0; i < 5; i++) g.sniff.append(el('i'));
    g.focus = el('div', 'ffocus');
    g.dino = el('div', 'fdino'); g.dino.append(T.dinoPic(g.sp, g.seed, g.stage));
    g.patch.append(g.bedC, g.boneC, g.sandC, g.sniff, g.focus, g.dino);
    T.board.append(g.patch);
    const pos = (e) => { const r = g.sandC.getBoundingClientRect(); return [(e.clientX - r.left) * g.W / (r.width || 1), (e.clientY - r.top) * g.H / (r.height || 1)]; };
    // (a palm or a whole hand digs too: no palm filter here, unlike the cards. Every pointer is its own brush)
    const size = (e) => { const s = Math.min(e.width || 0, e.height || 0) * g.W / (g.lay?.w || g.W); return clamp(s * 0.6, g.R, g.R * 1.8); };
    g.patch.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!g.ready || g.done) return;
      try { g.patch.setPointerCapture(e.pointerId); } catch { /* (a synthetic pointer) */ }
      const [x, y] = pos(e);
      g.downs.set(e.pointerId, { x, y, r: size(e), still: 0 });
      dab(T, x, y, size(e), g.strength);
      T.idle = 0; T.game.idle = 0;
    });
    g.patch.addEventListener('pointermove', (e) => {
      const d = g.downs.get(e.pointerId);
      if (!d || g.done) return;
      const [x, y] = pos(e), r = size(e), dist = Math.hypot(x - d.x, y - d.y), sp = r * 0.3, n = Math.floor(dist / sp);
      for (let i = 1; i <= n; i++) dab(T, lerp(d.x, x, (i * sp) / dist), lerp(d.y, y, (i * sp) / dist), r, g.strength);
      if (n) {
        d.x = lerp(d.x, x, (n * sp) / dist); d.y = lerp(d.y, y, (n * sp) / dist); d.still = 0; d.r = r;
        g.digs += n; T.idle = 0; T.game.idle = 0;
        if (T.rnd() < 0.18 * n) puff(T, x, y);
        if (g.soundT <= 0) { T.game.audio.sfx('sand', { gain: 0.35 }); g.soundT = 0.2; }
        g.last = [x, y];
      }
    });
    const up = (e) => g.downs.delete(e.pointerId);
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) g.patch.addEventListener(ev, up);
    // the first time in a game: the spot to dig at sparkles once, and the dinosaur looks at it
    T.after(1.2, () => { if (!g.done && g.frac < 0.05) { const s = placeSniff(T); if (s) { s.classList.remove('wiggle'); void s.offsetWidth; s.classList.add('wiggle'); T.lookAt(s); T.actor?.play('peek', true); } } });
    return g;
  },

  layout(T, w, h) {
    const g = T.g; if (!g) return;
    // (a tall board – a tablet – gets a patch no taller than wide: the skeleton lies long, and a tall patch was mostly empty sand)
    const m = Math.max(6, Math.min(w, h) * 0.025), pw = w - m * 2, ph = Math.min(h - m * 2, pw * 1.05), top = (h - ph) / 2;
    g.lay = { x: m, y: top, w: pw, h: ph };
    Object.assign(g.patch.style, { left: `${m}px`, top: `${top}px`, width: `${pw}px`, height: `${ph}px` });
    if (!g.ready) build(T, pw, ph); // (once: a later resize only stretches the canvases, so nothing dug is lost)
    const s = Math.min(ph * 0.6, pw * 0.42), [hx, hy] = toCss(g, ...g.head);
    Object.assign(g.dino.style, { width: `${s}px`, height: `${s}px`, left: `${clamp(hx - s * 0.2, 0, pw - s)}px`, top: `${clamp(hy - s * 1.05, 0, ph - s)}px` });
    if (g.sniffAt) placeSniff(T);
  },

  dinoTurn() {},

  result: (T) => (T.g?.done ? 1 : null),

  nudge(T) { return T.g && !T.g.done ? placeSniff(T) : null; },

  tick(T, dt) {
    const g = T.g; if (!g?.ready || g.done) return;
    g.soundT -= dt;
    // a finger held still digs too, slowly
    g.holdT += dt;
    if (g.holdT > 0.12) { g.holdT = 0; for (const d of g.downs.values()) if ((d.still += 0.12) > 0.2) dab(T, d.x, d.y, d.r, g.strength * 0.45); }
    // the dinosaur watches where he digs
    if (g.downs.size && g.last && (g.lookT -= dt) <= 0) {
      g.lookT = 1.3; const [cx, cy] = toCss(g, ...g.last);
      Object.assign(g.focus.style, { left: `${cx}px`, top: `${cy}px` }); T.lookAt(g.focus);
    }
    if ((g.measureT -= dt) > 0 || !g.dirty) return;
    g.measureT = 0.25; g.dirty = false;
    g.frac = measure(g);
    if (!g.ooh && g.frac > 0.35) { g.ooh = true; T.actor?.play('ooh', true); T.game.audio.sfx('find', { gain: 0.6 }); }
    if (g.frac >= DONE) reveal(T);
  },

  end() { return 1.4; },

  state: (T) => { const g = T.g; return { sp: g.sp, own: g.own, level: level(T.rec), ready: g.ready, frac: +g.frac.toFixed(3), done: g.done, pts: g.sand?.length ?? 0, R: g.R, sniffAt: g.sniffAt, digs: g.digs }; },

  css: `
.gtable .g-fossil .fpatch { position: absolute; border-radius: 24px; overflow: hidden; touch-action: none; cursor: pointer; background: #8e6339;
  box-shadow: 0 0 0 7px #7a4f28, 0 0 0 11px #d9a066aa, 0 10px 24px #0005; }
.gtable .g-fossil .fpatch canvas { position: absolute; left: 0; top: 0; width: 100%; height: 100%; display: block; pointer-events: none; }
.gtable .g-fossil .fsand { transition: opacity 1.1s ease-out, transform 1.1s ease-out; }
.gtable .g-fossil .fsand.gone { opacity: 0; transform: translate(6%, -3%) scale(1.05); }
.gtable .g-fossil .fbones.glow { animation: fglow 0.9s ease-in-out infinite alternate; }
@keyframes fglow { from { filter: drop-shadow(0 0 3px #fff6c0) brightness(1); } to { filter: drop-shadow(0 0 16px #ffe066) drop-shadow(0 0 6px #fff) brightness(1.12); } }
.gtable .g-fossil .fpuff { position: absolute; border-radius: 50%; background: radial-gradient(circle, #f7e2a8 0%, #e8c477cc 55%, #e8c47700 72%); pointer-events: none; animation: fpuff .85s ease-out forwards; }
@keyframes fpuff { from { transform: translate(0, 0) scale(.6); opacity: .95; } to { transform: translate(var(--dx), var(--dy)) scale(1.6); opacity: 0; } }
.gtable .g-fossil .ffocus { position: absolute; width: 2px; height: 2px; pointer-events: none; }
.gtable .g-fossil .fsniff { position: absolute; pointer-events: none; opacity: 0; border-radius: 50%; background: radial-gradient(circle, #fffbe8 0%, #f3d488 22%, #d9a54fbb 46%, #b8823b66 58%, #b8823b00 70%); }
.gtable .g-fossil .fsniff.wiggle { animation: fsniff 2.8s ease-in-out; }
@keyframes fsniff { 0% { opacity: 0; transform: scale(.6); } 10% { opacity: 1; transform: scale(1.05) rotate(-8deg); } 20% { transform: scale(.95) rotate(7deg); }
  30% { transform: scale(1.06) rotate(-6deg); } 40% { transform: scale(.97) rotate(5deg); } 50% { transform: scale(1.04) rotate(-3deg); } 60% { transform: scale(1) rotate(0); } 85% { opacity: 1; } 100% { opacity: 0; } }
.gtable .g-fossil .fsniff i { position: absolute; width: 32%; height: 32%; background: #fff; clip-path: polygon(50% 0, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0 50%, 39% 39%);
  filter: drop-shadow(0 0 2px #e07b00) drop-shadow(0 0 7px #ffd23f); opacity: 0; }
.gtable .g-fossil .fsniff.wiggle i { animation: ftwinkle .9s ease-in-out 3; }
.gtable .g-fossil .fsniff i:nth-child(1) { left: 10%; top: 14%; } .gtable .g-fossil .fsniff i:nth-child(2) { left: 62%; top: 6%; animation-delay: .2s; }
.gtable .g-fossil .fsniff i:nth-child(3) { left: 40%; top: 40%; animation-delay: .4s; } .gtable .g-fossil .fsniff i:nth-child(4) { left: 70%; top: 62%; animation-delay: .1s; }
.gtable .g-fossil .fsniff i:nth-child(5) { left: 16%; top: 66%; animation-delay: .3s; }
@keyframes ftwinkle { 0%, 100% { opacity: 0; transform: scale(.3) rotate(0); } 50% { opacity: 1; transform: scale(1.1) rotate(45deg); } }
.gtable .g-fossil .fdino { position: absolute; pointer-events: none; opacity: 0; transform: translateX(60%) scale(.4); transform-origin: 50% 100%; }
.gtable .g-fossil .fdino canvas { width: 100%; height: 100%; display: block; filter: drop-shadow(0 6px 8px #0006); }
.gtable .g-fossil .fdino.in { opacity: 1; transform: none; animation: fdinoin 1.1s cubic-bezier(.3,.7,.4,1) forwards, fhop .5s ease-in-out 1.1s 4 alternate; }
@keyframes fdinoin { 0% { opacity: 0; transform: translateX(60%) translateY(0) scale(.4); } 30% { opacity: 1; transform: translateX(35%) translateY(-18%) scale(.7); }
  55% { transform: translateX(15%) translateY(0) scale(.85, .78); } 75% { transform: translateX(5%) translateY(-12%) scale(.95); } 100% { opacity: 1; transform: none; } }
@keyframes fhop { from { transform: none; } to { transform: translateY(-9%) scale(1.03, .98); } }
`,
};

/** A small seeded generator (the menu picture looks the same every time). */
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
