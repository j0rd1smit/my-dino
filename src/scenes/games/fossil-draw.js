// The fossil drawing for "Who is it?" (games/whois.js, the dig round): moved out of the first lab version's fossil.js
// (#170) so the skeleton can be drawn anywhere. A dinosaur skeleton in 2-D from the species' own shape data
// (dino/species.js: the spine stations, the skull's profile, the limbs, horns, frill, plates, sail, crest, club …), side
// on, head to the right: a column of vertebrae with spines, ribs, hips and shoulder blade, leg bones with knobbly ends,
// the skull with its eye hole. Soft parts (feathers, plumes, fans) are left out: they do not fossilise. Also the rock bed
// under it, the sand over it and the soft brush that digs. Every drawing command carries the body part it belongs to
// (head, neck, back, tail, legs, arms, feet), so a game can ask how much of the telling part shows, leave bones out, or
// put a boulder over a part that does not tell.
import { SPECIES, applyAge } from '../../dino/species.js';
import { mulberry32 } from '../../engine/rng.js';

const DEG = Math.PI / 180;
const AGE = [0, 0.5, 1]; // (a stage's age: baby, kid, grown-up, as dino/model.js STAGE_AGE)
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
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
 * stage: 2 a grown-up's, 1 a kid's, 0 a baby's (#189: the body's own shape at that age, species.js applyAge: a bigger
 * skull, a shorter neck and tail, thicker bones, the horns, crests and plates still growing).
 */
export function skeleton(sp, stage = 2) {
  const tag = (arr, from, part) => { for (let i = from; i < arr.length; i++) arr[i].part ??= part; };
  const base = SPECIES[sp] ?? SPECIES.trex, S = stage === 0 || stage === 1 ? applyAge(base, AGE[stage]) : base;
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
    const rv = clamp(r.ht * 0.26, 0.012, 0.062), rot = Math.atan2(ty, tz), part = p.f < hip - 0.3 ? 'tail' : p.f > chest + 0.5 ? 'neck' : 'back';
    front.push({ k: 'ell', x: p.z, y: p.y, rx: step * 0.42, ry: rv, rot, part });
    const nz = -ty, ny = tz; // (the column's "up")
    let len = r.ht * (p.f < hip ? 0.55 : p.f > chest + 0.5 ? 0.38 : 0.6);
    if (sail && p.f >= sail.f0 && p.f <= sail.f1) len += sail.h * Math.pow(Math.sin(Math.PI * (p.f - sail.f0) / (sail.f1 - sail.f0)), sail.pow ?? 0.5);
    if (len > rv * 1.2) front.push({ k: 'cap', a: [p.z, p.y], b: [p.z + nz * len - tz * len * 0.18, p.y + ny * len - ty * len * 0.18], r: rv * 0.62, r2: rv * 0.4, part });
    if (p.f < hip - 0.3 && r.hb > 0.04) { const c = r.hb * 0.42; front.push({ k: 'cap', a: [p.z, p.y], b: [p.z - nz * c - tz * c * 0.35, p.y - ny * c - ty * c * 0.35], r: rv * 0.5, r2: rv * 0.3, part }); }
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
    const nFoot = out.length, e = pts[pts.length - 1], F = cfg.foot, last = pts[pts.length - 2], br = clamp((cfg.r[cfg.segs.length - 1] ?? 0.05) * 0.3, 0.02, 0.07);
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
    if (kind === 'hind') tag(out, nFoot, 'feet');
  };
  tag(front, 0, 'back');
  for (const [cfg, kind, far] of [[S.hind, 'hind', true], [S.fore, 'fore', true], [S.hind, 'hind', false], [S.fore, 'fore', false]]) {
    const out = far ? back : front, n0 = out.length;
    limb(cfg, kind, far);
    tag(out, n0, kind === 'hind' ? 'legs' : 'arms');
  }
  // the skull: its profile from the species' head stations, pitched as it is held; an eye hole, a nostril, the mouth
  const nHead = front.length;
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
  tag(front, nHead, 'head');
  // the back: plates (two rows, the far one behind), spikes, armour studs, the tail club
  for (const ex of extras) {
    const nf = front.length, nb = back.length;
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
    const part = ex.type === 'tailSpikes' || ex.type === 'club' ? 'tail' : 'back';
    tag(front, nf, part); tag(back, nb, part);
  }
  const skull = hp(H.len * 0.45, 0);
  return { back, front, head: skull, hipZ: ring(hip).z };
}

/** The bounds of a skeleton's drawing commands. */
export function boundsOf(sk) {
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
 * The skeleton of sp drawn into a W × H canvas, fitted into the box [x, y, w, h] (pixels). o:
 *   tilt    radians, turned about the box's middle (the fit allows for the turn);
 *   upside  on its back, legs up (mirrored top to bottom; the head stays on the right);
 *   crop    up to 40 % of the tail may run off the left edge when that makes the rest bigger (a tall patch on a tablet);
 *   drop    the share of the bones (drawing commands) left out ("an old broken fossil"); never the skull's outline, and
 *           of the key part only keepKey of it may go (0: none);
 *   key     the telling part ('head' | 'neck' | 'back' | 'tail' | 'legs' | 'arms' | 'feet'): its bones are also drawn
 *           white into keyMask (the same size), so a game can count how much of THAT part shows;
 *   mirror  the other way round, head to the left (turned about the box's middle; #189);
 *   stage   a kid's (1) or a baby's (0) skeleton instead of a grown-up's (2; #189).
 * Returns { canvas, keyMask, head: [x, y] (the skull, px), box: the bones' bounding box in px [x0, y0, x1, y1], scale, xf }.
 */
export function drawSkeleton(sp, W, H, box, o = {}) {
  const { tilt = 0, upside = false, crop = false, drop = 0, key = null, keepKey = 1, rnd = Math.random, mirror = false, stage = 2 } = o;
  const sk = skeleton(sp, stage), b = boundsOf(sk), out = canvas(W, H);
  if (drop > 0) { // (whole bones go, never the skull's outline (the biggest poly of the head) or a hole without its bone)
    const skull = sk.front.filter((c) => c.part === 'head' && c.k === 'poly').sort((x, y) => y.pts.length - x.pts.length)[0];
    const gone = (c) => !c.cut && c !== skull && rnd() < (c.part === key ? drop * keepKey : drop);
    for (const arr of [sk.front, sk.back]) for (let i = arr.length - 1; i >= 0; i--) if (gone(arr[i])) arr.splice(i, 1);
  }
  const cut = crop ? Math.max(0, sk.hipZ - b.x0) * 0.4 : 0;
  const c = Math.cos(tilt), si = Math.sin(tilt), ac = Math.abs(c), as = Math.abs(si);
  const bw = b.w - cut, rw = ac * bw + as * b.h, rh = as * bw + ac * b.h; // (the turned bones' size)
  const s = Math.min(box[2] / rw, box[3] / rh), cx = box[0] + box[2] / 2, cy = box[1] + box[3] / 2;
  const fy = upside ? 1 : -1; // (y up in design units; on its back: not flipped, so the legs point up)
  const ox = cut ? box[0] + box[2] / 2 + s * (bw / 2) - s * b.x1 : cx - s * (b.x0 + b.x1) / 2, oy = cy + fy * -s * (b.y0 + b.y1) / 2;
  // (x, y) → scaled, y flipped (or not), then turned by tilt about the box's middle: [a b c d e f] of setTransform
  const xf = [c * s, si * s, -si * fy * s, c * fy * s, cx + c * (ox - cx) - si * (oy - cy), cy + si * (ox - cx) + c * (oy - cy)];
  if (mirror) { xf[0] = -xf[0]; xf[2] = -xf[2]; xf[4] = 2 * cx - xf[4]; } // (x → 2·cx − x after it all: the same bones, head to the left)
  paintBone(out, sk.back, xf, TONE_BACK, rnd);
  paintBone(out, sk.front, xf, TONE_FRONT, rnd);
  const P = (x, y) => [xf[0] * x + xf[2] * y + xf[4], xf[1] * x + xf[3] * y + xf[5]];
  let keyMask = null;
  if (key) {
    keyMask = canvas(W, H); const g = keyMask.getContext('2d');
    g.setTransform(...xf); g.fillStyle = g.strokeStyle = '#fff';
    drawCmds(g, [...sk.back, ...sk.front].filter((q) => q.part === key || (key === 'legs' && q.part === 'feet')));
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  const corners = [P(b.x0 + cut, b.y0), P(b.x1, b.y0), P(b.x0 + cut, b.y1), P(b.x1, b.y1)];
  const bb = [Math.min(...corners.map((q) => q[0])), Math.min(...corners.map((q) => q[1])), Math.max(...corners.map((q) => q[0])), Math.max(...corners.map((q) => q[1]))];
  return { canvas: out, keyMask, head: P(...sk.head), box: bb, scale: s, xf, parts: partCentres(sk, P) };
}

/** The middle of each part's bones (px), for a sparkle on the key part or a boulder on another. */
function partCentres(sk, P) {
  const acc = {};
  for (const c of [...sk.front, ...sk.back]) {
    if (c.cut || !c.part) continue;
    const q = c.k === 'ell' ? [c.x, c.y] : c.a ? [(c.a[0] + c.b[0]) / 2, (c.a[1] + c.b[1]) / 2] : c.p0 ? c.p1 : c.pts[0];
    const a = (acc[c.part] ??= [0, 0, 0]); a[0] += q[0]; a[1] += q[1]; a[2]++;
  }
  return Object.fromEntries(Object.entries(acc).map(([k, [x, y, n]]) => [k, P(x / n, y / n)]));
}

// ------------------------------------------------------------------ the ground
export function paintBed(W, H, rnd) {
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

/** The sand over it (deep 0…1: a darker, more orange sand). */
export function paintSand(W, H, deep, rnd) {
  const c = canvas(W, H), g = c.getContext('2d');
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

export function brushSprite() {
  const c = canvas(128, 128), g = c.getContext('2d'), rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(0.5, 'rgba(0,0,0,0.8)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  return c;
}
/** The brush's strength at u = distance / radius (the sprite's gradient, exactly). */
export const prof = (u) => (u >= 1 ? 0 : u < 0.5 ? 1 - 0.4 * u : 1.6 * (1 - u));

/** A small seeded generator (the menu picture looks the same every time). */
export const mulberry = mulberry32; // (engine/rng.js)
