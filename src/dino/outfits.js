// Dress-up: hats, glasses and neck wear. Each piece is a small procedural
// Object3D built at "unit head" size and then fitted to a dinosaur using the
// anchors that build.js derives from its skull and neck shape, so every piece
// fits every species (yes, including the tiny Stegosaurus head).
import * as THREE from '../three.js';
import { hardPoints, pieceShape, countClashes, hardTop, skinTris, skinNear, underSkin } from './fit.js';
import { GeoBuf, duckInto } from '../world/props.js';
import { balloonMesh } from '../world/decor.js';

const V3 = THREE.Vector3;
const mats = new Map();
function M(hex, o = {}) {
  const k = hex + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.6, metalness: 0, ...o }));
  return mats.get(k);
}
// The fairy lights' bulbs: one shared glowing material per colour, so the whole park's garlands twinkle together
// (outfitGlow, from Game.update: dim by day, bright at night, each colour on its own beat).
const BULB_COLS = [0xff3b4a, 0xffd23f, 0x3fa0ff, 0x5fe05a, 0xff7fd0];
const bulbMats = BULB_COLS.map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.25, roughness: 0.25, metalness: 0 }));
const bulbMat = (i) => bulbMats[i % bulbMats.length];
/** Every fairy light in the park: night 0 (day) … 1 (night), t the game's clock. */
export function outfitGlow(night, t) {
  bulbMats.forEach((m, i) => {
    const tw = 0.5 + 0.5 * Math.sin(t * (1.7 + i * 0.37) + i * 2.1);
    m.emissiveIntensity = 0.25 + night * (0.7 + 0.9 * tw * tw);
  });
}
/** How bright the fairy lights glow now (tests). */
export const outfitGlowNow = () => Math.max(...bulbMats.map((m) => m.emissiveIntensity));
const mesh = (geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...scl);
  m.castShadow = true;
  return m;
};

// Hats are built with their base at y = 0, sized for a head 1 unit wide.
const HATS = {
  party() {
    const g = new THREE.Group();
    const cone = new THREE.ConeGeometry(0.3, 0.72, 20, 6, true);
    const c = cone.attributes.position, colors = [];
    const a = new THREE.Color(0xff4f7a), b = new THREE.Color(0xffe14f), cc = new THREE.Color(0x4fc3ff);
    for (let i = 0; i < c.count; i++) {
      const k = Math.floor(((Math.atan2(c.getZ(i), c.getX(i)) / (Math.PI * 2)) * 6 + (c.getY(i) + 0.36) * 4 + 12)) % 3;
      const col = [a, b, cc][k]; colors.push(col.r, col.g, col.b);
    }
    cone.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.add(mesh(cone, M(0xffffff, { vertexColors: true }), [0, 0.36, 0]));
    g.add(mesh(new THREE.SphereGeometry(0.085, 12, 8), M(0xffffff), [0, 0.75, 0]));
    g.add(mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 20), M(0xffffff), [0, 0.02, 0], [Math.PI / 2, 0, 0]));
    return g;
  },
  cowboy() {
    const g = new THREE.Group();
    const brim = new THREE.CylinderGeometry(0.62, 0.62, 0.035, 24, 1);
    const p = brim.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + p.getX(i) * p.getX(i) * 0.55); // curl the sides up
    brim.computeVertexNormals();
    g.add(mesh(brim, M(0x9a6a3c), [0, 0.03, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.25, 0.32, 0.34, 20), M(0x9a6a3c), [0, 0.2, 0]));
    g.add(mesh(new THREE.SphereGeometry(0.25, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(0x9a6a3c), [0, 0.36, 0], [0, 0, 0], [1, 0.35, 1]));
    g.add(mesh(new THREE.CylinderGeometry(0.325, 0.33, 0.07, 20), M(0x5a3a20), [0, 0.09, 0]));
    return g;
  },
  crown() {
    const g = new THREE.Group();
    const gold = M(0xffcf3f, { metalness: 0.6, roughness: 0.3 });
    g.add(mesh(new THREE.CylinderGeometry(0.33, 0.31, 0.18, 24, 1, true), M(0xffcf3f, { metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide }), [0, 0.09, 0]));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.add(mesh(new THREE.ConeGeometry(0.085, 0.24, 4), gold, [Math.cos(a) * 0.32, 0.29, Math.sin(a) * 0.32], [0, -a, 0]));
      g.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), M([0xff4f6a, 0x4fb0ff, 0x6fe07a][i % 3], { roughness: 0.2 }), [Math.cos(a) * 0.335, 0.1, Math.sin(a) * 0.335]));
    }
    return g;
  },
  tophat() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.04, 24), M(0x26262e), [0, 0.02, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.3, 0.28, 0.6, 24), M(0x26262e), [0, 0.32, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.1, 24), M(0xe8425a), [0, 0.1, 0]));
    return g;
  },
  cap() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(0.36, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(0x3f7fe0), [0, 0, 0], [0, 0, 0], [1, 0.8, 1]));
    g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 20, 1, false, -Math.PI / 2, Math.PI), M(0xe8425a), [0, 0.03, 0.22], [0.12, 0, 0], [1, 1, 1.2]));
    g.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), M(0xffffff), [0, 0.29, 0]));
    return g;
  },
  flower() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(0.15, 12, 8), M(0xffd23f), [0, 0.1, 0], [0, 0, 0], [1, 0.7, 1]));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.add(mesh(new THREE.SphereGeometry(0.16, 10, 6), M(i % 2 ? 0xff8fc0 : 0xffb3d6), [Math.cos(a) * 0.27, 0.07, Math.sin(a) * 0.27], [0, -a, 0], [1.2, 0.3, 0.75]));
    }
    return g;
  },
  propeller() {
    const g = new THREE.Group();
    const cols = [0xff4f5e, 0xffd23f, 0x3f8fff, 0x4fd06a];
    for (let i = 0; i < 4; i++) g.add(mesh(new THREE.SphereGeometry(0.34, 8, 8, (i * Math.PI) / 2, Math.PI / 2, 0, Math.PI / 2), M(cols[i]), [0, 0, 0], [0, 0, 0], [1, 0.75, 1]));
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 6), M(0x555555), [0, 0.32, 0]));
    const prop = new THREE.Group();
    prop.add(mesh(new THREE.BoxGeometry(0.62, 0.02, 0.1), M(0xff4f5e)));
    prop.add(mesh(new THREE.SphereGeometry(0.04, 8, 6), M(0xffd23f)));
    prop.position.y = 0.41;
    prop.userData.spin = 14;
    g.add(prop);
    return g;
  },
  pirate() {
    const g = new THREE.Group();
    const black = M(0x22222a);
    const geo = new THREE.SphereGeometry(0.4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    g.add(mesh(geo, black, [0, 0, 0], [0, 0, 0], [1.25, 0.8, 0.55]));
    g.add(mesh(new THREE.CylinderGeometry(0.5, 0.52, 0.06, 20), black, [0, 0.03, 0], [0, 0, 0], [1.1, 1, 0.6]));
    g.add(mesh(new THREE.SphereGeometry(0.08, 10, 8), M(0xffffff), [0, 0.16, 0.2], [0, 0, 0], [1, 1, 0.4]));
    g.add(mesh(new THREE.BoxGeometry(0.2, 0.035, 0.02), M(0xffffff), [0, 0.07, 0.21], [0, 0, 0.5]));
    g.add(mesh(new THREE.BoxGeometry(0.2, 0.035, 0.02), M(0xffffff), [0, 0.07, 0.21], [0, 0, -0.5]));
    return g;
  },
  chef() { // a tall white chef's hat: a band and a big puffy top
    const g = new THREE.Group();
    const white = M(0xffffff, { roughness: 0.85 });
    g.add(mesh(new THREE.CylinderGeometry(0.3, 0.28, 0.4, 20), white, [0, 0.2, 0]));
    g.add(mesh(new THREE.SphereGeometry(0.37, 14, 8), white, [0, 0.68, 0], [0, 0, 0], [1, 0.75, 1]));
    for (let i = 0; i < 6; i++) { // the puffs round the top
      const a = (i / 6) * Math.PI * 2;
      g.add(mesh(new THREE.SphereGeometry(0.17, 9, 6), white, [Math.cos(a) * 0.28, 0.58, Math.sin(a) * 0.28]));
    }
    return g;
  },
  viking() { // a round silver helmet with a gold band and two curved horns
    const g = new THREE.Group();
    const metal = M(0xc3ccd6, { metalness: 0.45, roughness: 0.35 }), gold = M(0xffcf3f, { metalness: 0.5, roughness: 0.35 });
    g.add(mesh(new THREE.SphereGeometry(0.37, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), metal, [0, 0, 0], [0, 0, 0], [1, 0.9, 1]));
    g.add(mesh(new THREE.CylinderGeometry(0.385, 0.385, 0.1, 22), gold, [0, 0.05, 0]));
    g.add(mesh(new THREE.TorusGeometry(0.335, 0.035, 5, 12, Math.PI), gold, [0, 0, 0], [0, Math.PI / 2, 0], [1, 0.97, 1]));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      g.add(mesh(new THREE.SphereGeometry(0.032, 5, 3), metal, [Math.cos(a) * 0.39, 0.05, Math.sin(a) * 0.39]));
    }
    const horn = hornGeometry(0.66, 0.11, 1.35), ivory = M(0xfff1d2, { roughness: 0.5 });
    for (const sd of [1, -1]) g.add(mesh(horn, ivory, [sd * 0.28, 0.15, 0.02], [0, sd > 0 ? -0.4 : Math.PI + 0.4, 0.1])); // out, a little forward, curling up
    return g;
  },
  wizard() { // a tall deep-blue wizard's hat with yellow stars and moons; its tip flops over backwards and bobs as it walks
    const g = new THREE.Group();
    const blue = M(0x2c3fb8, { roughness: 0.75 }), yellow = M(0xffd83a, { roughness: 0.4 });
    const R = 0.37, H = 1.5, h0 = 0.6, r0 = R * (1 - h0 / H);
    const brim = new THREE.CylinderGeometry(0.6, 0.6, 0.04, 30, 1);
    const bp = brim.attributes.position;
    for (let i = 0; i < bp.count; i++) { const d = Math.hypot(bp.getX(i), bp.getZ(i)); bp.setY(i, bp.getY(i) - Math.max(0, d - 0.36) * 0.22); } // the brim droops a little
    brim.computeVertexNormals();
    g.add(mesh(brim, blue, [0, 0.03, 0]));
    g.add(mesh(new THREE.CylinderGeometry(r0, R, h0, 26, 1, true), blue, [0, h0 / 2, 0]));
    // the floppy top: a cone that bends over backwards, in its own pivot so it can bob
    const top = new THREE.CylinderGeometry(0.004, r0, H - h0, 26, 12, true);
    top.translate(0, (H - h0) / 2, 0);
    const bend = (h) => 2.1 * Math.pow(h / (H - h0), 1.5); // how far it has bent over at height h
    const centre = [[0, 0, 0]]; // the bent centre line, in steps
    const N = 48, dh = (H - h0) / N;
    for (let i = 1; i <= N; i++) { const [y, z] = centre[i - 1], a = bend((i - 0.5) * dh); centre.push([y + Math.cos(a) * dh, z - Math.sin(a) * dh]); }
    const at = (h) => { const k = Math.min(N, Math.max(0, h / dh)), i = Math.floor(Math.min(k, N - 1)), f = k - i; return [lerp(centre[i][0], centre[i + 1][0], f), lerp(centre[i][1], centre[i + 1][1], f)]; };
    const tp = top.attributes.position;
    for (let i = 0; i < tp.count; i++) {
      const h = tp.getY(i), a = bend(h), [y, z] = at(h), x = tp.getX(i), zz = tp.getZ(i);
      tp.setXYZ(i, x, y + zz * Math.sin(a), z + zz * Math.cos(a));
    }
    top.computeVertexNormals();
    const tip = new THREE.Group();
    tip.position.y = h0;
    tip.add(mesh(top, blue));
    const [ty, tz] = at(H - h0);
    for (const ry of [0, Math.PI / 2]) tip.add(mesh(starGeometry(0.11, 0.04), yellow, [0, ty - 0.02, tz - 0.02], [0, ry, 0])); // a star at the very tip (two crossed: it shows from every side)
    tip.userData.swing = { axis: 'x', rest: 0, k: 0.16, ph: 0.6 };
    g.add(tip);
    g.add(mesh(new THREE.TorusGeometry(r0 + 0.012, 0.03, 8, 26), yellow, [0, h0, 0], [Math.PI / 2, 0, 0])); // a band over the seam
    // stars and moons all round the straight part (the front, the sides and the back)
    const slope = Math.atan2(R, H);
    [[0, 0.24, 'star', 0.1], [1.15, 0.33, 'moon', 0.1], [-1.2, 0.17, 'star', 0.085], [2.3, 0.2, 'star', 0.085], [-2.4, 0.33, 'moon', 0.09], [Math.PI, 0.12, 'star', 0.08]].forEach(([az, h, kind, r]) => {
      const rr = R * (1 - h / H) + 0.006;
      const m = mesh(kind === 'star' ? starGeometry(r, 0.02) : moonGeometry(r, 0.02), yellow, [Math.sin(az) * rr, h, Math.cos(az) * rr]);
      m.rotation.set(-slope, az, kind === 'moon' ? 0.5 : az * 0.3, 'YXZ'); // facing out of the cone
      g.add(m);
    });
    return g;
  },
  bunnyears() { // two tall white bunny ears, pink inside; one stands up, the other's tip flops over; they bounce as it walks
    const g = new THREE.Group();
    const white = M(0xffffff, { roughness: 0.9 }), pink = M(0xff9cc8, { roughness: 0.8 });
    const lobe = (grp, len, wid, y) => {
      grp.add(mesh(new THREE.SphereGeometry(0.5, 14, 10), white, [0, y, 0], [0, 0, 0], [wid, len, wid * 0.42]));
      grp.add(mesh(new THREE.SphereGeometry(0.5, 14, 10), pink, [0, y + len * 0.02, wid * 0.13], [0, 0, 0], [wid * 0.62, len * 0.84, wid * 0.22]));
    };
    for (const sd of [1, -1]) {
      const base = new THREE.Group();
      base.position.set(sd * 0.19, -0.04, -0.04);
      base.userData.swing = { axis: 'z', rest: -sd * 0.2, k: 0.08, ph: sd };
      lobe(base, 0.9, 0.32, 0.4);
      const tip = new THREE.Group();
      tip.position.y = 0.78;
      tip.userData.swing = sd > 0 ? { axis: 'x', rest: -0.12, k: 0.22, ph: 1.5 } : { axis: 'z', rest: 1.5, k: 0.3, ph: 2.2 }; // (the flopped one dangles out sideways)
      lobe(tip, 0.62, 0.3, 0.27);
      base.add(tip);
      g.add(base);
    }
    g.add(mesh(new THREE.SphereGeometry(0.11, 10, 8), pink, [0, 0.02, 0.0], [0, 0, 0], [2.6, 0.7, 1])); // where they join, on the head
    return g;
  },
  headphones(f = HEAD) { // big round bright headphones: a cup over each side of the head, the band over the top (fitted: f)
    const g = new THREE.Group();
    const cup = M(0x1fb2ff, { roughness: 0.35 }), pad = M(0x2a2f3a, { roughness: 0.9 }), dot = M(0xffd23f, { roughness: 0.35 });
    const tall = f.topY - f.botY;
    const cr = Math.min(Math.max(tall * 0.33, 0.2), 0.42), dep = cr * 0.8;
    const yc = lerp(f.axisY, f.topY, 0.3);
    const zc = Math.min(-0.04, f.eyeZ - f.eyeR * 1.3 - cr); // behind the eyes, never over them
    const x = f.hw + dep * 0.42;
    for (const sd of [1, -1]) {
      g.add(mesh(new THREE.CylinderGeometry(cr, cr * 0.94, dep, 24), cup, [sd * x, yc, zc], [0, 0, Math.PI / 2]));
      g.add(mesh(new THREE.TorusGeometry(cr * 0.8, cr * 0.2, 8, 22), pad, [sd * (x - dep * 0.5), yc, zc], [0, Math.PI / 2, 0]));
      g.add(mesh(new THREE.CylinderGeometry(cr * 0.5, cr * 0.5, 0.03, 20), dot, [sd * (x + dep * 0.5), yc, zc], [0, 0, Math.PI / 2]));
    }
    // the band: a squarish arch from cup to cup over the top of the head
    const y0 = yc + cr * 0.6, y1 = Math.max(f.topY, f.crownY(zc) + 0.05, 0) + 0.12, X = x - dep * 0.1, n = 2.8; // (over a crest too)
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI, c = Math.cos(a), sn = Math.sin(a);
      pts.push(new V3(X * Math.sign(c) * Math.pow(Math.abs(c), 2 / n), y0 + (y1 - y0) * Math.pow(sn, 2 / n), zc));
    }
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.055, 8), cup));
    g.add(mesh(new THREE.BoxGeometry(X * 0.9, 0.07, 0.16), pad, [0, y1 + 0.02, zc])); // the soft pad on top
    return g;
  },

  // ---- the gift ladder, third block (#106) ----
  beanie() { return knitHat(); }, // a knitted red bobble hat with white stripes and a white turned-up cuff; the big fluffy bobble wobbles as it walks
  sombrero() { // a huge straw sombrero: the brim curls up all round, a tall round crown with a bright zigzag band, pompoms swinging from the brim
    const g = new THREE.Group();
    const strawD = M(0xf0b83a, { roughness: 0.85 });
    const brim = new THREE.RingGeometry(0.2, 0.86, 40, 4);
    brim.rotateX(-Math.PI / 2);
    const bp = brim.attributes.position;
    for (let i = 0; i < bp.count; i++) { const d = Math.hypot(bp.getX(i), bp.getZ(i)); bp.setY(i, Math.pow(Math.max(0, d - 0.42) / 0.44, 2) * 0.2); } // flat round the crown, curling up at the edge
    brim.computeVertexNormals();
    g.add(mesh(brim, M(0xffd35a, { roughness: 0.85, side: THREE.DoubleSide }), [0, 0.04, 0]));
    g.add(mesh(new THREE.TorusGeometry(0.86, 0.04, 8, 40), M(0xe8303c, { roughness: 0.6 }), [0, 0.24, 0], [Math.PI / 2, 0, 0])); // a red trim round the edge
    const crown = [[0.001, 0.62], [0.12, 0.61], [0.2, 0.56], [0.24, 0.45], [0.27, 0.2], [0.3, 0.04], [0.3, 0]].map(([r, y]) => new THREE.Vector2(r, y));
    g.add(mesh(new THREE.LatheGeometry(crown.reverse(), 26), strawD, [0, 0.03, 0]));
    // the band: a zigzag of pink and green triangles round the crown
    const band = new THREE.CylinderGeometry(0.285, 0.3, 0.16, 32, 1, true), np = band.attributes.position, nc = [];
    const pink = new THREE.Color(0xff3f8e), green = new THREE.Color(0x2fc46a);
    for (let i = 0; i < np.count; i++) { const a = Math.atan2(np.getZ(i), np.getX(i)); const c = (Math.floor(((a / (Math.PI * 2)) * 32 + 64)) % 2) ? pink : green; nc.push(c.r, c.g, c.b); }
    band.setAttribute('color', new THREE.Float32BufferAttribute(nc, 3));
    g.add(mesh(band, M(0xffffff, { vertexColors: true, roughness: 0.6 }), [0, 0.15, 0]));
    const pom = [0xff3f8e, 0x2fc46a, 0x3fa0ff, 0xffffff];
    for (let i = 0; i < 10; i++) { // pompoms on short strings round the brim, swinging
      const a = (i / 10) * Math.PI * 2 + 0.3, hang = new THREE.Group();
      hang.position.set(Math.cos(a) * 0.82, 0.21, Math.sin(a) * 0.82);
      hang.rotation.y = -a;
      hang.userData.swing = { axis: 'x', rest: 0, k: 0.45, ph: i * 0.7 };
      hang.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 4), M(0xe8303c), [0, -0.05, 0]));
      hang.add(mesh(new THREE.SphereGeometry(0.055, 8, 6), M(pom[i % pom.length], { roughness: 1 }), [0, -0.12, 0]));
      g.add(hang);
    }
    return g;
  },
  firehelmet() { // a shiny red firefighter's helmet: a round dome with a ridge and a silver band, a yellow brim that is long at the back, a big gold badge in front
    const g = new THREE.Group();
    const red = M(0xe0222e, { roughness: 0.25, metalness: 0.1 }), gold = M(0xffc21f, { metalness: 0.55, roughness: 0.28 });
    g.add(mesh(new THREE.SphereGeometry(0.38, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), red, [0, 0.02, 0], [0, 0, 0], [1, 1.05, 1.08]));
    const brim = new THREE.RingGeometry(0.33, 0.62, 36, 3);
    brim.rotateX(-Math.PI / 2);
    const bp = brim.attributes.position;
    for (let i = 0; i < bp.count; i++) { // short in front, long and sloping down at the back (as a real one)
      const x = bp.getX(i), z = bp.getZ(i), a = Math.atan2(z, x), d = Math.hypot(x, z), back = Math.max(0, -Math.sin(a)) ** 1.5;
      const r = 0.36 + (d - 0.33) / 0.29 * (0.13 + 0.3 * back);
      bp.setXYZ(i, Math.cos(a) * r, -(r - 0.36) * 0.35 * back - (r - 0.36) * 0.1, Math.sin(a) * r);
    }
    brim.computeVertexNormals();
    g.add(mesh(brim, M(0xffc21f, { roughness: 0.3, metalness: 0.2, side: THREE.DoubleSide }), [0, 0.03, 0])); // a yellow brim: red on a red T. rex alone barely showed
    g.add(mesh(new THREE.CylinderGeometry(0.392, 0.4, 0.075, 30, 1, true), M(0xe8eef2, { roughness: 0.3, metalness: 0.45, side: THREE.DoubleSide }), [0, 0.065, 0], [0, 0, 0], [1, 1, 1.08])); // and a silver band round the dome
    g.add(mesh(new THREE.TorusGeometry(0.385, 0.03, 6, 30, Math.PI), gold, [0, 0.03, 0], [0, Math.PI / 2, 0], [1, 1.13, 1.08])); // a gold ridge over the top, front to back
    // the badge: a gold shield standing up at the front, a red ring and a white star on it
    const sh = new THREE.Shape();
    sh.moveTo(0, -0.17); sh.quadraticCurveTo(0.17, -0.1, 0.17, 0.08); sh.lineTo(0.1, 0.16); sh.lineTo(0, 0.12); sh.lineTo(-0.1, 0.16); sh.lineTo(-0.17, 0.08); sh.quadraticCurveTo(-0.17, -0.1, 0, -0.17);
    const badge = new THREE.Group();
    badge.position.set(0, 0.3, 0.33);
    badge.rotation.x = -0.35;
    badge.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.012, bevelSegments: 2 }), gold, [0, 0, -0.015]));
    badge.add(mesh(new THREE.CircleGeometry(0.075, 18), M(0xe0222e, { roughness: 0.4 }), [0, 0.0, 0.03]));
    badge.add(mesh(starGeometry(0.055, 0.01), M(0xffffff, { roughness: 0.4 }), [0, 0.0, 0.036]));
    g.add(badge);
    return g;
  },
  unicorn() { // a unicorn's horn: long, slim and pearly white with a deep spiral groove (not the party hat's rainbow cone), two pointed white ears and a little pink mane tuft behind it
    const g = new THREE.Group();
    const L = 1.0, R0 = 0.15, horn = new THREE.ConeGeometry(R0, L, 24, 40);
    const hp = horn.attributes.position, hc = [];
    const pearl = new THREE.Color(0xfffaf4), blush = new THREE.Color(0xffa8d4), lilac = new THREE.Color(0xc3adff), c = new THREE.Color();
    for (let i = 0; i < hp.count; i++) {
      const y = hp.getY(i) + L / 2, a = Math.atan2(hp.getZ(i), hp.getX(i));
      const w = Math.sin(a * 2 - y * 17); // the spiral: two grooves winding up, three and a half turns
      const k = 1 + 0.16 * Math.max(w, -0.4); // ridged, the grooves cut deep
      hp.setX(i, hp.getX(i) * k); hp.setZ(i, hp.getZ(i) * k);
      c.copy(pearl).lerp(w < 0 ? lilac : blush, w < 0 ? Math.min(1, -w * 2.5) * 0.85 : Math.max(0, w - 0.55) * 1.2); hc.push(c.r, c.g, c.b); // pearly: white, a pink and lilac sheen in the grooves
    }
    horn.setAttribute('color', new THREE.Float32BufferAttribute(hc, 3));
    horn.computeVertexNormals();
    g.add(mesh(horn, M(0xffffff, { vertexColors: true, roughness: 0.22, metalness: 0.15 }), [0, L / 2 - 0.04, 0.1], [0.22, 0, 0]));
    g.add(mesh(new THREE.TorusGeometry(R0 * 1.05, 0.045, 8, 22), M(0xffcf3f, { metalness: 0.5, roughness: 0.3 }), [0, 0.03, 0.1], [Math.PI / 2 + 0.22, 0, 0])); // a gold ring at its foot
    const white = M(0xffffff, { roughness: 0.9 }), pink = M(0xff9cc8, { roughness: 0.8 });
    for (const sd of [1, -1]) { // little pointed ears
      const ear = new THREE.Group();
      ear.position.set(sd * 0.27, 0, -0.08); ear.rotation.set(-0.15, 0, -sd * 0.35);
      ear.add(mesh(new THREE.ConeGeometry(0.1, 0.26, 10), white, [0, 0.12, 0], [0, 0, 0], [1, 1, 0.55]));
      ear.add(mesh(new THREE.ConeGeometry(0.06, 0.18, 8), pink, [0, 0.11, 0.035], [0, 0, 0], [1, 1, 0.3]));
      g.add(ear);
    }
    const tuft = new THREE.Group(); // a small pink mane tuft at the horn's foot, falling to one side; it bobs as it walks
    tuft.position.set(-0.14, 0.06, 0.02);
    tuft.userData.swing = { axis: 'z', rest: 0, k: 0.25, ph: 0.6 };
    [[0xff4f9e, 0, 0.06, 0.04, 1.15], [0xff7fbd, -0.07, 0.01, -0.04, 1], [0xff4f9e, -0.12, -0.05, 0.05, 0.9], [0xffa8d4, -0.04, 0.0, -0.13, 0.9]].forEach(([col, x, y, z, sz]) => {
      tuft.add(mesh(fluffGeometry(0.08 * sz), M(col, { roughness: 0.9 }), [x, y, z], [0, 0, 0.6], [1.5, 1, 1]));
    });
    g.add(tuft);
    return g;
  },

  // ---- the longer ladder (December 2026) ----
  duckhat() { // a yellow rubber duck (the sandpit's find, world/props.js) sitting on its head, looking where it looks; it bobs as it walks
    const g = new THREE.Group(), duck = new THREE.Group();
    const b = new GeoBuf();
    duckInto(b, new THREE.Matrix4().compose(new V3(0, 0, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -Math.PI / 2, 0)), new V3(2.8, 2.8, 2.8)));
    duck.add(mesh(b.build(), M(0xffffff, { vertexColors: true, roughness: 0.35 })));
    duck.position.set(0, -0.02, -0.04);
    duck.userData.swing = { axis: 'x', rest: 0, k: 0.22, ph: 0.4 }; // (it rocks to and fro like a duck on the water)
    g.add(duck);
    return g;
  },
  umbrellahat() { // a little striped umbrella on a headband (an arch over the head), turning slowly round
    const g = new THREE.Group();
    const band = M(0xff4f8a, { roughness: 0.5 }), pole = M(0xf4f4f8, { roughness: 0.4 });
    g.add(mesh(new THREE.TorusGeometry(0.34, 0.04, 8, 24, Math.PI), band, [0, -0.2, 0])); // the headband: an arch from side to side over the top
    g.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), band, [0, 0.15, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 8), pole, [0, 0.45, 0]));
    const top = new THREE.Group();
    top.position.y = 0.72;
    top.userData.spin = 1.3; // (slowly round, like an umbrella twirled)
    const cone = new THREE.ConeGeometry(0.62, 0.28, 8, 1, true).toNonIndexed(), p = cone.attributes.position, cols = [];
    const C1 = new THREE.Color(0xff3b4a), C2 = new THREE.Color(0xffffff), C3 = new THREE.Color(0x3f9bff);
    for (let i = 0; i < p.count; i += 3) { // (one colour per panel: the face's middle angle)
      const a = Math.atan2((p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3);
      const k = Math.floor(((a / (Math.PI * 2)) * 8 + 8)) % 8, c = k % 2 ? C2 : k % 4 ? C3 : C1;
      for (let j = 0; j < 3; j++) cols.push(c.r, c.g, c.b);
    }
    cone.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    cone.computeVertexNormals();
    top.add(mesh(cone, M(0xffffff, { vertexColors: true, roughness: 0.5, side: THREE.DoubleSide, flatShading: true })));
    top.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), M(0xffd23f, { roughness: 0.35 }), [0, 0.16, 0])); // the knob on top
    for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; top.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), pole, [Math.cos(a) * 0.6, -0.15, Math.sin(a) * 0.6])); } // the rib tips
    g.add(top);
    return g;
  },
  // (the second wave, rungs 73–84)
  toadstool() { // a toadstool's cap: a round red dome with big white dots, cream gills under its rim and a short cream stalk
    const g = new THREE.Group();
    const R = 0.52, T = 1.15, K = 0.85, rimY = 0.13, y0 = rimY - R * Math.cos(T) * K; // (the dome's sphere: its rim at rimY)
    g.add(mesh(new THREE.SphereGeometry(R, 30, 12, 0, Math.PI * 2, 0, T), M(0xe8202c, { roughness: 0.45 }), [0, y0, 0], [0, 0, 0], [1, K, 1]));
    g.add(mesh(new THREE.CircleGeometry(R * Math.sin(T), 30).rotateX(Math.PI / 2), M(0xfff0d2, { roughness: 0.9, side: THREE.DoubleSide }), [0, rimY, 0])); // the gills underneath
    g.add(mesh(new THREE.TorusGeometry(R * Math.sin(T) - 0.02, 0.025, 6, 30), M(0xfff0d2, { roughness: 0.9 }), [0, rimY, 0], [Math.PI / 2, 0, 0])); // (a soft cream lip, so the rim reads)
    g.add(mesh(new THREE.CylinderGeometry(0.24, 0.29, rimY + 0.02, 20), M(0xfff6e4, { roughness: 0.85 }), [0, rimY / 2, 0]));
    const white = M(0xffffff, { roughness: 0.6 });
    for (const [th, ph, s] of [[0.05, 0, 0.1], [0.55, 0.3, 0.085], [0.6, 1.6, 0.09], [0.55, 2.9, 0.085], [0.6, 4.3, 0.09], [0.95, 0.95, 0.07], [0.95, 2.3, 0.07], [1.0, 3.6, 0.07], [0.95, 5.1, 0.07], [0.9, 5.9, 0.06]]) {
      const n = new V3(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph));
      const dot = mesh(new THREE.SphereGeometry(s, 12, 6), white, [n.x * R, y0 + n.y * R * K, n.z * R], [0, 0, 0], [1, 0.3, 1]);
      dot.quaternion.setFromUnitVectors(new V3(0, 1, 0), new V3(n.x, n.y / K, n.z).normalize());
      g.add(dot);
    }
    return g;
  },
  hardhat() { // a yellow builder's hard hat: a round dome with three raised ridges front to back and a short brim with a peak in front
    const g = new THREE.Group();
    const yel = M(0xffc21f, { roughness: 0.3, metalness: 0.05 }), ridge = M(0xf0a810, { roughness: 0.32, metalness: 0.05 });
    g.add(mesh(new THREE.SphereGeometry(0.38, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2), yel, [0, 0.02, 0], [0, 0, 0], [1, 1.02, 1.1]));
    const brim = new THREE.RingGeometry(0.34, 0.56, 36, 3);
    brim.rotateX(-Math.PI / 2);
    const bp = brim.attributes.position;
    for (let i = 0; i < bp.count; i++) { // a short brim all round, a long peak in front (+z), tipped down a little
      const x = bp.getX(i), z = bp.getZ(i), a = Math.atan2(z, x), d = Math.hypot(x, z), front = Math.max(0, Math.sin(a)) ** 2;
      const r = 0.36 + ((d - 0.34) / 0.22) * (0.07 + 0.2 * front);
      bp.setXYZ(i, Math.cos(a) * r, -(r - 0.36) * (0.18 + 0.25 * front), Math.sin(a) * r * 1.1);
    }
    brim.computeVertexNormals();
    g.add(mesh(brim, M(0xffc21f, { roughness: 0.3, side: THREE.DoubleSide }), [0, 0.035, 0]));
    for (const k of [0, -0.42, 0.42]) { // the ridges: arcs over the top from the brim in front to the back, the middle one the biggest
      const r = new THREE.Group();
      r.rotation.z = k;
      r.add(mesh(new THREE.TorusGeometry(0.39, k ? 0.022 : 0.035, 6, 30, Math.PI), ridge, [0, 0.025, 0], [0, Math.PI / 2, 0], [1.1, 1.04, 1])); // (its local x lies along the dome's long way)
      g.add(r);
    }
    return g;
  },
  /**
   * A shiny silver knight's helmet: a round dome with a ridge over the top, a band with rivets, its visor pushed up over
   * the front (two dark eye slits on it: the dinosaur's own eyes stay free below) and a big red plume that sways as it
   * walks. Bright silver with a dark rim, so it shows on a grey or white dinosaur too.
   */
  knight() {
    const g = new THREE.Group();
    const steel = M(0xd8dee6, { metalness: 0.35, roughness: 0.22 }), dark = M(0x6f7884, { metalness: 0.3, roughness: 0.35 }), slit = M(0x1c2028, { roughness: 0.6 });
    const red = M(0xe0222e, { roughness: 0.7 }), gold = M(0xffc21f, { metalness: 0.5, roughness: 0.3 });
    // the dome, a little pointed at the top
    const dome = new THREE.SphereGeometry(0.4, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), dp = dome.attributes.position;
    for (let i = 0; i < dp.count; i++) { const y = dp.getY(i) / 0.4; dp.setY(i, dp.getY(i) * (1 + 0.28 * y * y * y)); }
    dome.computeVertexNormals();
    g.add(mesh(dome, steel, [0, 0.02, 0], [0, 0, 0], [1, 1, 1.06]));
    g.add(mesh(new THREE.CylinderGeometry(0.412, 0.42, 0.09, 30, 1, true), dark, [0, 0.05, 0], [0, 0, 0], [1, 1, 1.06])); // the band round its foot
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.add(mesh(new THREE.SphereGeometry(0.022, 6, 4), steel, [Math.cos(a) * 0.425, 0.05, Math.sin(a) * 0.45])); } // rivets
    g.add(mesh(new THREE.TorusGeometry(0.405, 0.028, 6, 30, Math.PI), steel, [0, 0.02, 0], [0, Math.PI / 2, 0], [1, 1.28, 1.06])); // a ridge over the top, front to back
    // the visor, pushed up: a curved plate hinged at the sides, lying up over the front of the dome, with its eye slits
    const vis = new THREE.Group();
    vis.position.set(0, 0.12, 0);
    vis.rotation.x = -0.95;
    const plate = new THREE.CylinderGeometry(0.44, 0.44, 0.2, 24, 1, true, -Math.PI * 0.42, Math.PI * 0.84);
    vis.add(mesh(plate, M(0xc9d0d9, { metalness: 0.35, roughness: 0.25, side: THREE.DoubleSide }), [0, 0.02, 0], [0, 0, 0], [1, 1, 1.08]));
    vis.add(mesh(new THREE.TorusGeometry(0.44, 0.016, 5, 24, Math.PI * 0.84), dark, [0, 0.12, 0], [Math.PI / 2, 0, Math.PI * 0.08], [1, 1.08, 1])); // its rim
    for (const sd of [1, -1]) { const a = sd * 0.32; vis.add(mesh(new THREE.BoxGeometry(0.17, 0.035, 0.03), slit, [Math.sin(a) * 0.45, 0.04, Math.cos(a) * 0.47], [0, a, 0])); } // the eye slits
    for (const sd of [1, -1]) vis.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), gold, [sd * 0.41, 0.02, 0.17])); // its hinges
    g.add(vis);
    // the plume: a holder on top and a big tuft of red feathers curving back; it sways as it walks
    g.add(mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.1, 10), gold, [0, 0.54, -0.02]));
    const plume = new THREE.Group();
    plume.position.set(0, 0.58, -0.02);
    for (let k = 0; k < 7; k++) {
      const a = -0.5 + (k / 6) * 1.0, f = new THREE.Group(); // fanned out side to side, each curving backwards
      f.rotation.set(-0.35 - 0.25 * Math.abs(a), 0, a * 0.55);
      const len = 0.68 - Math.abs(a) * 0.2;
      f.add(mesh(new THREE.SphereGeometry(1, 10, 8), k % 2 ? red : M(0xff4a4a, { roughness: 0.7 }), [0, len * 0.5, -len * 0.2], [-0.4, 0, 0], [0.09, len * 0.5, 0.075]));
      plume.add(f);
    }
    plume.userData.swing = { axis: 'x', rest: 0, k: 0.22, ph: 0.4 };
    g.add(plume);
    return g;
  },

  // ---- holiday gifts (src/holidays.js): they come the week round a holiday, outside the ladder ----
  santahat() { // a floppy red Santa hat: a thick white furry cuff, the top flops over backwards and its white pompom swings as it walks
    const g = new THREE.Group();
    const red = M(0xe02a36, { roughness: 0.85 }), white = M(0xffffff, { roughness: 1 });
    const r0 = 0.4, r1 = 0.22, h0 = 0.52, L = 0.62; // the straight part, the floppy top's length
    g.add(mesh(new THREE.CylinderGeometry(r1, r0, h0, 26, 1, true), red, [0, 0.06 + h0 / 2, 0]));
    g.add(mesh(new THREE.SphereGeometry(r1 * 1.02, 22, 12), red, [0, 0.06 + h0 - 0.02, 0])); // (the bend: no gap where the top flops over)
    const tip = new THREE.Group(); // the floppy top, on its own pivot: it hangs over backwards
    tip.position.y = 0.06 + h0 - 0.02;
    tip.rotation.x = -0.8;
    tip.userData.swing = { axis: 'x', rest: -0.8, k: 0.18, ph: 0.3 };
    const top = new THREE.CylinderGeometry(0.03, r1, L, 22, 8, true);
    top.translate(0, L / 2, 0);
    const tp = top.attributes.position;
    for (let i = 0; i < tp.count; i++) { const y = tp.getY(i); tp.setZ(i, tp.getZ(i) - 0.3 * Math.pow(y / L, 2)); } // (it curls on further, like cloth)
    top.computeVertexNormals();
    tip.add(mesh(top, red));
    tip.add(mesh(fluffGeometry(0.14), white, [0, L + 0.02, -0.31]));
    g.add(tip);
    // the cuff: a fat fluffy white ring
    const cuff = new THREE.TorusGeometry(r0 + 0.01, 0.1, 10, 30), cp = cuff.attributes.position, v = new V3();
    for (let i = 0; i < cp.count; i++) { v.fromBufferAttribute(cp, i); const k = 1 + 0.06 * Math.sin(v.x * 37) * Math.cos(v.y * 41 + v.z * 29); cp.setXYZ(i, v.x * (1 + (k - 1) * 0.3), v.y * k, v.z * (1 + (k - 1) * 0.3)); }
    cuff.computeVertexNormals();
    g.add(mesh(cuff, white, [0, 0.08, 0], [Math.PI / 2, 0, 0]));
    return g;
  },
  chickhat() { // a fluffy yellow Easter chick sitting on its head, looking where it looks; it bobs its little head as it walks
    const g = new THREE.Group();
    const yellow = M(0xffd83a, { roughness: 1 }), orange = M(0xff9a1f, { roughness: 0.5 }), black = M(0x22262e, { roughness: 0.3 }), wing = M(0xffc21f, { roughness: 1 });
    g.add(mesh(fluffGeometry(0.3), yellow, [0, 0.27, -0.04], [0, 0, 0], [1, 0.85, 1.12])); // the round fluffy body
    for (const sd of [1, -1]) g.add(mesh(new THREE.SphereGeometry(0.14, 12, 8), wing, [sd * 0.27, 0.27, -0.06], [0, 0, sd * 0.5], [0.45, 0.9, 1.2])); // the stubby wings
    g.add(mesh(new THREE.ConeGeometry(0.07, 0.16, 10), yellow, [0, 0.27, -0.38], [-Math.PI / 2 - 0.5, 0, 0])); // a little tail
    const head = new THREE.Group();
    head.position.set(0, 0.5, 0.1);
    head.userData.swing = { axis: 'x', rest: 0, k: 0.14, ph: 0.8 };
    head.add(mesh(fluffGeometry(0.2), yellow, [0, 0.12, 0]));
    head.add(mesh(new THREE.ConeGeometry(0.06, 0.14, 10), orange, [0, 0.1, 0.24], [Math.PI / 2, 0, 0])); // the beak
    for (const sd of [1, -1]) head.add(mesh(new THREE.SphereGeometry(0.038, 10, 8), black, [sd * 0.095, 0.17, 0.17]));
    for (const a of [-0.35, 0, 0.35]) head.add(mesh(new THREE.ConeGeometry(0.025, 0.1, 6), yellow, [Math.sin(a) * 0.05, 0.34, -0.02], [0, 0, a])); // a tuft on top
    g.add(head);
    return g;
  },

  // ---- Dutch holidays through the year (src/holidays.js) ----
  newyearhat() { // New Year: the bright orange bobble hat of the New Year's dive into the cold sea
    return knitHat({ main: 0xff7a00, stripe: 0xffa94d, cuff: 0xff8c1a, bob: 0xff7a00 });
  },
  jesterhat() { // Carnival: a fool's cap in red, yellow and green, three floppy points with a golden bell on each; they flop as it walks
    const g = new THREE.Group();
    const cols = [0xe8303c, 0xffd23f, 0x2fa84f], gold = M(0xffcf3f, { metalness: 0.6, roughness: 0.3 });
    g.add(mesh(new THREE.CylinderGeometry(0.38, 0.4, 0.16, 26, 1, true), M(0x2fa84f, { roughness: 0.8, side: THREE.DoubleSide }), [0, 0.08, 0]));
    g.add(mesh(new THREE.SphereGeometry(0.37, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(0xffd23f, { roughness: 0.8 }), [0, 0.14, 0], [0, 0, 0], [1, 0.55, 1]));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(mesh(new THREE.SphereGeometry(0.04, 8, 6), gold, [Math.cos(a) * 0.4, 0.08, Math.sin(a) * 0.4])); } // studs round the band
    const L = 0.62;
    [[Math.PI / 2, cols[0]], [-Math.PI / 2, cols[2]], [0, cols[1]]].forEach(([az, c], i) => {
      const piv = new THREE.Group();
      piv.position.set(0, 0.2, 0);
      piv.rotation.set(-0.75, az, 0, 'YXZ'); // (leans out to the side or the back, then flops over)
      piv.userData.swing = { axis: 'x', rest: -0.75, k: 0.2, ph: i * 1.3 };
      const geo = new THREE.CylinderGeometry(0.035, 0.17, L, 18, 8, true);
      geo.translate(0, L / 2, 0);
      const gp = geo.attributes.position;
      for (let k = 0; k < gp.count; k++) { const y = gp.getY(k); gp.setZ(k, gp.getZ(k) - 0.42 * Math.pow(y / L, 2)); }
      geo.computeVertexNormals();
      piv.add(mesh(geo, M(c, { roughness: 0.8 })));
      piv.add(mesh(new THREE.SphereGeometry(0.075, 12, 10), gold, [0, L + 0.02, -0.44]));
      g.add(piv);
    });
    return g;
  },
  heartboppers() { // Valentine's Day: a pink headband with two red hearts on springs that bob about as it walks
    const g = new THREE.Group();
    const pink = M(0xff5c8a, { roughness: 0.5 }), red = M(0xff2d55, { roughness: 0.35 }), spring = M(0xe0e4ec, { metalness: 0.5, roughness: 0.3 });
    g.add(mesh(new THREE.TorusGeometry(0.42, 0.04, 8, 28, Math.PI), pink, [0, -0.33, 0])); // over the top, ear to ear
    const sh = new THREE.Shape(heartPoints(0.16));
    const heart = new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2 });
    heart.translate(0, 0, -0.035);
    for (const sd of [1, -1]) {
      const bob = new THREE.Group();
      bob.position.set(sd * 0.17, 0.04, 0);
      bob.rotation.z = -sd * 0.25;
      bob.userData.swing = { axis: 'z', rest: -sd * 0.25, k: 0.35, ph: sd * 1.1 };
      const coil = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => new V3(Math.cos(i * 0.9) * 0.03, i * 0.009, Math.sin(i * 0.9) * 0.03))), 80, 0.008, 5);
      bob.add(mesh(coil, spring));
      bob.add(mesh(heart, red, [0, 0.5, 0]));
      g.add(bob);
    }
    return g;
  },
  orangecrown() { // King's Day: a soft, puffy orange crown with round tips, a red-white-blue band and white pompoms
    const g = new THREE.Group();
    const orange = M(0xff7a00, { roughness: 0.6 }), white = M(0xffffff, { roughness: 1 });
    g.add(mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.26, 26, 1, true), M(0xff7a00, { roughness: 0.6, side: THREE.DoubleSide }), [0, 0.13, 0]));
    [0xe8303c, 0xffffff, 0x1f4fb8].forEach((c, i) => g.add(mesh(new THREE.TorusGeometry(0.385 - i * 0.001, 0.022, 6, 30), M(c, { roughness: 0.6 }), [0, 0.035 + i * 0.045, 0], [Math.PI / 2, 0, 0])));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
      g.add(mesh(new THREE.ConeGeometry(0.13, 0.3, 12), orange, [Math.cos(a) * 0.32, 0.4, Math.sin(a) * 0.32], [Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2]));
      g.add(mesh(fluffGeometry(0.075), white, [Math.cos(a) * 0.35, 0.57, Math.sin(a) * 0.35]));
    }
    return g;
  },
  panhat() { // Luilak: a shiny saucepan worn upside down as a helmet, its long handle sticking out sideways (to wake the lie-abeds)
    const g = new THREE.Group();
    const steel = M(0xc9d1db, { metalness: 0.75, roughness: 0.28 }), dark = M(0x2a2f3a, { roughness: 0.5 });
    g.add(mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.36, 28, 1, true), M(0xc9d1db, { metalness: 0.75, roughness: 0.28, side: THREE.DoubleSide }), [0, 0.18, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.03, 28), steel, [0, 0.37, 0])); // (its bottom, now on top)
    g.add(mesh(new THREE.TorusGeometry(0.43, 0.03, 8, 30), steel, [0, 0.01, 0], [Math.PI / 2, 0, 0])); // the rim
    g.add(mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.6, 10), dark, [0.7, 0.2, 0], [0, 0, Math.PI / 2 + 0.15])); // the handle
    g.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), dark, [1.0, 0.24, 0]));
    return g;
  },
  fancyhat() { // Prinsjesdag, the day of the hats: a wide purple hat with a big pink flower and a long feather sweeping back that sways
    const g = new THREE.Group();
    const purple = M(0x7a3fc8, { roughness: 0.6 });
    const brim = new THREE.CylinderGeometry(0.72, 0.72, 0.03, 36, 1);
    const bp = brim.attributes.position;
    for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), z = bp.getZ(i), d = Math.hypot(x, z); bp.setY(i, bp.getY(i) + Math.max(0, d - 0.4) * 0.35 * Math.sin(Math.atan2(z, x))); } // a wavy brim, up at one side
    brim.computeVertexNormals();
    g.add(mesh(brim, purple, [0, 0.03, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.26, 26), purple, [0, 0.17, 0]));
    g.add(mesh(new THREE.TorusGeometry(0.33, 0.035, 8, 28), M(0xffd23f, { roughness: 0.4 }), [0, 0.08, 0], [Math.PI / 2, 0, 0]));
    const fl = new THREE.Group(); fl.position.set(0.32, 0.2, 0.12); g.add(fl); // the flower, at the side
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; fl.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), M(0xff6fae, { roughness: 0.6 }), [Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.02], [0, 0, a], [1, 0.55, 0.3])); }
    fl.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), M(0xffd23f), [0, 0, 0.05]));
    fl.rotation.y = 0.9;
    const fe = new THREE.Group(); fe.position.set(0.25, 0.25, -0.05); fe.rotation.set(-0.5, 0, -0.55); // the feather, sweeping back
    fe.userData.swing = { axis: 'x', rest: -0.5, k: 0.12, ph: 0.7 };
    fe.add(mesh(hornGeometry(0.9, 0.08, 0.9), M(0x3fc8e8, { roughness: 0.7 }), [0, 0, 0], [0, Math.PI / 2, Math.PI / 2], [1, 1, 0.35]));
    g.add(fe);
    return g;
  },
  mitre() { // Sinterklaas: his tall red mitre with a gold border, a gold band and a gold cross on the front
    const g = new THREE.Group();
    const red = M(0xd2242f, { roughness: 0.6 }), gold = M(0xffcf3f, { metalness: 0.55, roughness: 0.3 });
    const W = 0.4, H = 1.05;
    const sh = new THREE.Shape();
    sh.moveTo(-W, 0); sh.lineTo(-W, H * 0.45); sh.quadraticCurveTo(-W * 0.95, H * 0.85, 0, H); sh.quadraticCurveTo(W * 0.95, H * 0.85, W, H * 0.45); sh.lineTo(W, 0); sh.lineTo(-W, 0);
    const body = new THREE.ExtrudeGeometry(sh, { depth: 0.44, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.08, bevelSegments: 3, curveSegments: 16 });
    body.translate(0, 0, -0.22);
    const bp = body.attributes.position;
    for (let i = 0; i < bp.count; i++) { const y = bp.getY(i); bp.setZ(i, bp.getZ(i) * (1 - 0.75 * Math.max(0, y / H))); } // thin towards the point, from the side too
    body.computeVertexNormals();
    g.add(mesh(body, red));
    g.add(mesh(new THREE.BoxGeometry(W * 2 + 0.12, 0.1, 0.62), gold, [0, 0.05, 0])); // the band round the bottom
    for (const z of [1, -1]) {
      const zz = z * 0.33;
      g.add(mesh(new THREE.BoxGeometry(0.1, H * 0.78, 0.03), gold, [0, H * 0.43, zz * (1 - 0.75 * 0.43)], [z * 0.25, 0, 0])); // the band up the middle
    }
    const cz = 0.33 * (1 - 0.75 * 0.62) + 0.04;
    g.add(mesh(new THREE.BoxGeometry(0.07, 0.3, 0.03), gold, [0, H * 0.62, cz], [0.28, 0, 0])); // the cross
    g.add(mesh(new THREE.BoxGeometry(0.22, 0.07, 0.03), gold, [0, H * 0.66, cz - 0.01], [0.28, 0, 0]));
    return g;
  },

  // ---- the games' prizes (src/prizes.js): the tenth game of a kind played well, outside the ladder ----
  /**
   * Tic-tac-toe's prize: a gold crown with a red velvet cap, and on its six points, in turn, a big red X and a big blue O
   * (the game's own marks). Round-topped points with the marks on them, no spikes and no gems: never the ladder's crown.
   */
  xocrown() {
    const g = new THREE.Group();
    const gold = M(0xffc928, { metalness: 0.55, roughness: 0.3 }), red = M(0xe8303c, { roughness: 0.4 }), blue = M(0x2f6fd6, { roughness: 0.4 });
    g.add(mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.24, 28, 1, true), M(0xffc928, { metalness: 0.55, roughness: 0.3, side: THREE.DoubleSide }), [0, 0.12, 0]));
    g.add(mesh(new THREE.TorusGeometry(0.385, 0.035, 8, 32), gold, [0, 0.02, 0], [Math.PI / 2, 0, 0])); // the rim at the bottom
    g.add(mesh(new THREE.TorusGeometry(0.365, 0.028, 8, 32), gold, [0, 0.235, 0], [Math.PI / 2, 0, 0])); // and at the top
    g.add(mesh(new THREE.SphereGeometry(0.34, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(0xc81e3c, { roughness: 0.95 }), [0, 0.16, 0], [0, 0, 0], [1, 0.62, 1])); // the velvet cap
    g.add(mesh(new THREE.SphereGeometry(0.07, 12, 10), gold, [0, 0.38, 0])); // a gold knob on top
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 2, x = Math.cos(a) * 0.36, z = Math.sin(a) * 0.36; // (the first point at the front: +z)
      g.add(mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.14, 10), gold, [x, 0.3, z])); // the point's post
      const mark = new THREE.Group(); // its mark, standing up, facing out
      mark.position.set(x * 1.04, 0.47, z * 1.04);
      mark.rotation.y = Math.PI / 2 - a;
      if (i % 2 === 0) for (const t of [Math.PI / 4, -Math.PI / 4]) mark.add(mesh(new THREE.BoxGeometry(0.26, 0.075, 0.07), red, [0, 0, 0], [0, 0, t]));
      else mark.add(mesh(new THREE.TorusGeometry(0.09, 0.036, 10, 24), blue));
      g.add(mark);
    }
    return g;
  },
};

/** A fluffy ball (a bobble): a lumpy sphere. */
// A knitted bobble hat (the beanie; the New Year's dive hat in orange). Its own function, not a HATS entry with a
// colour argument: applyOutfit calls every hat with the head's fit (review: the beanie turned white).
function knitHat(c = { main: 0xe8303c, stripe: 0xffffff, cuff: 0xffffff, bob: 0xffffff }) {
  const g = new THREE.Group();
  const dome = new THREE.SphereGeometry(0.39, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = dome.attributes.position, cols = [];
  const red = new THREE.Color(c.main), white = new THREE.Color(c.stripe);
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i), rib = 1 + 0.035 * Math.cos(a * 22); // knitted ribs
    p.setXYZ(i, p.getX(i) * rib, y * 1.18, p.getZ(i) * rib);
    const k = y > 0.12 && y < 0.18 || y > 0.27 && y < 0.32 ? white : red; cols.push(k.r, k.g, k.b);
  }
  dome.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  dome.computeVertexNormals();
  g.add(mesh(dome, M(0xffffff, { vertexColors: true, roughness: 0.95 }), [0, 0.05, 0]));
  const cuff = new THREE.CylinderGeometry(0.42, 0.43, 0.17, 28, 1, true);
  const cp = cuff.attributes.position;
  for (let i = 0; i < cp.count; i++) { const a = Math.atan2(cp.getZ(i), cp.getX(i)), k = 1 + 0.04 * Math.cos(a * 22); cp.setX(i, cp.getX(i) * k); cp.setZ(i, cp.getZ(i) * k); }
  cuff.computeVertexNormals();
  g.add(mesh(cuff, M(c.cuff, { roughness: 0.95, side: THREE.DoubleSide }), [0, 0.07, 0]));
  const bob = new THREE.Group(); // the bobble, on its own pivot so it can wobble
  bob.position.y = 0.5;
  bob.userData.swing = { axis: 'z', rest: 0, k: 0.3, ph: 0.4 };
  bob.add(mesh(fluffGeometry(0.2), M(c.bob, { roughness: 1 }), [0, 0.13, 0]));
  g.add(bob);
  return g;
}

function fluffGeometry(r) {
  const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position, v = new V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const h = Math.sin(Math.round(v.x * 400) * 12.9898 + Math.round(v.y * 400) * 78.233 + Math.round(v.z * 400) * 37.719) * 43758.5453;
    v.multiplyScalar(0.9 + 0.2 * (h - Math.floor(h)));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** A cone along +x from the origin that curls up by `bend` radians on the way to its tip. */
function hornGeometry(len, r, bend) {
  const g = new THREE.ConeGeometry(r, len, 10, 5);
  g.translate(0, len / 2, 0);
  const p = g.attributes.position, R = len / bend;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), a = (p.getY(i) / len) * bend;
    p.setXYZ(i, R * Math.sin(a) - x * Math.sin(a), R * (1 - Math.cos(a)) + x * Math.cos(a), p.getZ(i));
  }
  g.computeVertexNormals();
  return g;
}

/** A five-pointed star, flat (thickness d) in the xy plane, facing +z. */
function starGeometry(r, d) {
  const sh = new THREE.Shape();
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 + Math.PI / 2, q = k % 2 ? r * 0.45 : r; sh[k ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false });
  g.translate(0, 0, -d / 2);
  return g;
}

/** A crescent moon, flat (thickness d) in the xy plane, facing +z, opening to the right. */
function moonGeometry(r, d) {
  const sh = new THREE.Shape(), n = 14;
  for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + (i / n) * Math.PI; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  for (let i = n - 1; i > 0; i--) { const a = Math.PI / 2 + (i / n) * Math.PI; sh.lineTo(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.92); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false });
  g.translate(r * 0.3, 0, -d / 2);
  return g;
}

/**
 * A head for a hat that needs to know it (the headphones): in the hat's own units (base at y = 0,
 * x sideways, z forward), the skull's half-width hw at the hat, the heights of its axis, top and
 * bottom, and where the eye is (z, y, radius). This one is a plain round head, for the pocket picture.
 */
const HEAD = { hw: 0.42, axisY: -0.3, topY: 0.04, botY: -0.66, eyeZ: 0.3, eyeR: 0.1, crownY: () => 0 };
function headFit(built, a, k) {
  const e = built.eyes[0], rel = e.pos.clone().sub(a.pos);
  return {
    hw: a.w / k, axisY: -a.y / k, topY: (a.top - a.y) / k, botY: -(a.bot + a.y) / k, eyeZ: rel.dot(a.fwd) / k, eyeR: e.r / k,
    crownY: (z) => (a.crown(z * k) - a.y) / k, // the top of the skull or a crest at z (0 at the hat)
  };
}

/** A bib's band (#145): the arc of the ring that goes under the throat, up to the cheeks (radians, centred at the bottom). */
const BIB_ARC = Math.PI * 0.95;
function ringAroundNeck(a, thick, hex, lift = 1.0) {
  // an elliptical torus that hugs the neck cross-section (a bib: only its lower arc, ends rounded off: fitNeck)
  const g = new THREE.Group();
  const r = (a.w + (a.ht + a.hb) / 2) / 2;
  const geo = a.bib ? new THREE.TorusGeometry(1, thick / r, 10, 20, BIB_ARC).rotateZ(-Math.PI / 2 - BIB_ARC / 2) : new THREE.TorusGeometry(1, thick / r, 10, 28);
  const t = mesh(geo, M(hex)), sx = a.w * lift + thick * 0.4, sy = ((a.ht + a.hb) / 2) * lift + thick * 0.4;
  t.scale.set(sx, sy, r);
  t.userData.ring = true; // (the band round the neck: neckShows counts it apart from what hangs on it)
  g.add(t);
  if (a.bib) for (const e of [-1, 1]) { const th = -Math.PI / 2 + (e * BIB_ARC) / 2, end = mesh(new THREE.SphereGeometry(thick, 10, 8), M(hex), [Math.cos(th) * sx, Math.sin(th) * sy, 0]); end.userData.ring = true; g.add(end); }
  g.userData.centreY = (a.ht - a.hb) / 2;
  return g;
}

// Neck wear is sized from the *thin* side of the neck, and never bigger than suits the head.
// The half-width alone made a tyre of the scarf on a wide, flat neck (Ankylosaurus: twice as
// wide as high) and a horse collar on a neck that is nearly the body (Triceratops).
const pieceSize = (a) => Math.max(Math.min(a.w, (a.ht + a.hb) / 2, (a.head ?? 9) * 0.3), 0.06) * (a.grow ?? 1); // (grow: the species' neckGrow for this piece, fitNeck)

/**
 * The neck piece's frame (see applyOutfit: x sideways, y the back of the neck, z along it to the
 * head) and in it the way down and the way forward of the standing dinosaur, for what should hang
 * down or face the front whichever way the neck points.
 */
function neckFrame(a) {
  const tan = (a.tan ?? new V3(0, 0, 1)).clone().normalize(), up = new V3().crossVectors(tan, new V3(1, 0, 0)).normalize();
  return { down: new V3(0, -up.y, -tan.y).normalize(), fwd: new V3(0, up.z, tan.z).normalize() };
}

/** A classic bell (mouth down, its top at the origin) with its clapper. */
function bellGroup(s) {
  const g = new THREE.Group();
  const gold = M(0xffc21f, { metalness: 0.55, roughness: 0.28 });
  const prof = [[0.001, 0], [0.16, -0.01], [0.27, -0.08], [0.32, -0.25], [0.36, -0.45], [0.46, -0.6], [0.5, -0.66], [0.47, -0.69], [0.001, -0.62]]
    .map(([r, y]) => new THREE.Vector2(r * s, y * s));
  g.add(mesh(new THREE.LatheGeometry(prof, 22), gold));
  g.add(mesh(new THREE.SphereGeometry(0.12 * s, 10, 8), M(0xb8860b, { metalness: 0.5, roughness: 0.4 }), [0, -0.7 * s, 0])); // the clapper
  g.add(mesh(new THREE.TorusGeometry(0.1 * s, 0.035 * s, 6, 14), gold, [0, 0.06 * s, 0])); // the loop it hangs from
  return g;
}

/** A bow tie's wing, from the knot (origin) out along +x: narrow at the knot, wide and round at the end. */
function bowtieWing(w, h, d) {
  const sh = new THREE.Shape();
  sh.moveTo(0, -h * 0.22);
  sh.bezierCurveTo(w * 0.45, -h * 0.25, w * 0.6, -h * 0.55, w * 0.9, -h * 0.5);
  sh.bezierCurveTo(w * 1.06, -h * 0.45, w * 1.06, h * 0.45, w * 0.9, h * 0.5);
  sh.bezierCurveTo(w * 0.6, h * 0.55, w * 0.45, h * 0.25, 0, h * 0.22);
  sh.lineTo(0, -h * 0.22);
  const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelThickness: d * 0.6, bevelSize: h * 0.06, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -d / 2);
  return g;
}

const NECK = {
  balloon(a) { // a red balloon (the balloons decoration's, world/decor.js) on a string tied round the neck, floating up over it and bobbing
    const s = pieceSize(a), th = s * 0.06, head = a.head ?? 1;
    const g = ringAroundNeck(a, th, 0xffffff, 1.03);
    const pre = a.head == null; // (the pocket's picture, with no neck to fit: a short string and a big balloon, so it reads at that size)
    const L = pre ? 0.6 : head * 1.25 + s * 2.2, R = pre ? 0.34 : Math.max(head * 0.3, s * 1.3);
    const sx = a.w * 1.03, sy = ((a.ht + a.hb) / 2) * 1.03, ang = a.bib ? -Math.PI / 2 + BIB_ARC / 2 - 0.1 : 0.35; // (the knot on its side, a little up; a bib: at the end of its arc)
    const knot = new THREE.Group();
    knot.position.set(Math.cos(ang) * sx, Math.sin(ang) * sy, 0);
    knot.userData.knot = { L, R }; // (applyOutfit leans the string back where it would go up through the head or a hat: balloonLean)
    knot.add(mesh(new THREE.SphereGeometry(th * 2.2, 8, 6), M(0xffffff)));
    const up = new THREE.Group(); // (it floats straight up whichever way the neck points: model.js turns it, userData.float)
    up.userData.float = { k: 0.12, ph: 0.7, back: 0, out: 0, sign: 1 }; // (back, out: the lean, applyOutfit: balloonLean)
    const balloon = balloonMesh(0xff3346, R);
    balloon.position.y = L;
    up.add(balloon);
    const str = mesh(new THREE.CylinderGeometry(th * 0.6, th * 0.6, L, 5), M(0xffffff), [0, L / 2, 0]);
    str.castShadow = false;
    up.add(str);
    knot.add(up);
    g.add(knot);
    return g;
  },
  fairylights(a) { // a garland of little coloured bulbs on a green wire round the neck; they twinkle at night (outfitGlow)
    const s = pieceSize(a), th = s * 0.045;
    const g = ringAroundNeck(a, th, 0x2f6a34, 1.04);
    const sx = a.w * 1.04 + th * 0.4, sy = ((a.ht + a.hb) / 2) * 1.04 + th * 0.4;
    const n = a.bib ? 7 : 12, from = a.bib ? -Math.PI / 2 - BIB_ARC / 2 + 0.12 : 0, span = a.bib ? BIB_ARC - 0.24 : Math.PI * 2;
    const bulbGeo = new THREE.SphereGeometry(s * 0.16, 10, 8), cap = M(0x2f6a34, { roughness: 0.6 });
    for (let i = 0; i < n; i++) {
      const t = from + (span * (i + (a.bib ? 0 : 0.5))) / (a.bib ? n - 1 : n), c = Math.cos(t), sn = Math.sin(t);
      const out = new V3(c / sx, sn / sy, 0).normalize(); // (straight out from the wire: the ellipse's normal)
      const b = new THREE.Group();
      b.position.set(c * sx, sn * sy, 0);
      b.quaternion.setFromUnitVectors(new V3(0, 1, 0), out);
      b.add(mesh(new THREE.CylinderGeometry(s * 0.06, s * 0.07, s * 0.1, 8), cap, [0, s * 0.05, 0]));
      const bulb = mesh(bulbGeo, bulbMat(i), [0, s * 0.24, 0], [0, 0, 0], [1, 1.35, 1]);
      bulb.castShadow = false;
      b.add(bulb);
      g.add(b);
    }
    return g;
  },
  swimring(a) { // a fat red-and-white swim ring round the neck
    const s = pieceSize(a), th = s * 0.52;
    const g = new THREE.Group(), r = (a.w + (a.ht + a.hb) / 2) / 2;
    const geo = new THREE.TorusGeometry(1, th / r, 14, 40), p = geo.attributes.position, cols = [];
    const red = new THREE.Color(0xf0303a), white = new THREE.Color(0xffffff);
    for (let i = 0; i < p.count; i++) { const c = Math.floor(((Math.atan2(p.getY(i), p.getX(i)) / (Math.PI * 2)) * 8 + 8.25)) % 2 ? white : red; cols.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const t = mesh(geo, M(0xffffff, { vertexColors: true, roughness: 0.3 }));
    t.scale.set(a.w * 1.04 + th * 0.55, ((a.ht + a.hb) / 2) * 1.04 + th * 0.55, r);
    t.userData.ring = true;
    g.add(t);
    g.userData.centreY = (a.ht - a.hb) / 2;
    return g;
  },
  bellcollar(a) { // a red collar with a big golden bell under the chin that swings (and rings: actor.js) as it walks
    const s = pieceSize(a), th = s * 0.17;
    const g = ringAroundNeck(a, th, 0xd92b3a, 1.02);
    const F = neckFrame(a);
    const hang = new THREE.Group(); // at the bottom of the collar, turned so the bell hangs straight down
    hang.position.set(0, -((a.ht + a.hb) / 2) - th * 1.2, 0);
    hang.quaternion.setFromUnitVectors(new V3(0, -1, 0), F.down);
    const swing = new THREE.Group();
    swing.userData.swing = { axis: 'x', rest: 0, k: 0.35, ph: 0 };
    swing.userData.jingle = true;
    const bell = bellGroup(s * 1.6);
    bell.position.y = -s * 0.1;
    swing.add(bell);
    hang.add(swing);
    g.add(hang);
    return g;
  },
  bowtie(a) { // a big flat blue bow tie with white polka dots, wide at the throat, facing the front
    const s = pieceSize(a), th = s * 0.07;
    const g = ringAroundNeck(a, th, 0x1f5fd6, 1.01);
    const F = neckFrame(a);
    const blue = M(0x2a6ff0, { roughness: 0.55 }), white = M(0xffffff, { roughness: 0.6 });
    const W = s * 1.45, H = s * 1.25, D = s * 0.26;
    const tie = new THREE.Group();
    // its face looks forward (and a little down); it sits below the throat, clear of the neck
    const n = F.fwd.clone().addScaledVector(F.down, 0.35).normalize();
    const along = Math.abs(n.z); // how much it faces along the neck (then it has to hang lower, or half of it is inside)
    tie.position.set(0, 0, 0).addScaledVector(new V3(0, -1, 0), (a.ht + a.hb) / 2 + th + H * 0.32 * along).addScaledVector(n, D * 0.9);
    tie.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3(1, 0, 0), new V3().crossVectors(n, new V3(1, 0, 0)), n));
    const dots = [[0.4, 0.12], [0.66, -0.25], [0.86, 0.18], [0.62, 0.3]];
    for (const sd of [1, -1]) {
      const wing = new THREE.Group(); // swept back a little round the throat: from the side it shows a face, not an edge
      wing.rotation.y = sd * 0.45;
      wing.add(mesh(bowtieWing(W, H, D), blue, [0, 0, 0], [0, sd > 0 ? 0 : Math.PI, 0]));
      for (const [u, v] of dots) wing.add(mesh(new THREE.CircleGeometry(H * 0.09, 12), white, [sd * u * W, v * H, D * 1.12]));
      tie.add(wing);
    }
    tie.add(mesh(new THREE.SphereGeometry(0.5, 14, 10), blue, [0, 0, D * 0.3], [0, 0, 0], [H * 0.42, H * 0.5, D * 2.2])); // the knot
    tie.add(mesh(new THREE.CircleGeometry(H * 0.08, 12), white, [0, 0.02 * H, D * 0.3 + D * 1.12]));
    g.add(tie);
    return g;
  },
  tie(a) { // Father's Day: a dad's necktie, red with yellow dots, a knot under the chin and a long tie hanging down in front
    const s = pieceSize(a);
    const g = ringAroundNeck(a, s * 0.09, 0xf4f4f8, 1.01);
    const red = M(0xd8283a, { roughness: 0.55 }), dot = M(0xffd23f, { roughness: 0.5 });
    const y0 = -a.hb - s * 0.12, L = s * 1.7;
    g.add(mesh(new THREE.CylinderGeometry(s * 0.2, s * 0.14, s * 0.3, 4), red, [0, y0, s * 0.18], [0, Math.PI / 4, 0], [1, 1, 0.55])); // the knot
    const blade = new THREE.Shape();
    blade.moveTo(-s * 0.12, 0); blade.lineTo(s * 0.12, 0); blade.lineTo(s * 0.3, -L * 0.85); blade.lineTo(0, -L); blade.lineTo(-s * 0.3, -L * 0.85); blade.lineTo(-s * 0.12, 0);
    const bg = new THREE.ExtrudeGeometry(blade, { depth: s * 0.07, bevelEnabled: false });
    const b = mesh(bg, red, [0, y0 - s * 0.12, s * 0.16], [0.18, 0, 0]);
    g.add(b);
    for (const [u, v] of [[0, 0.25], [-0.12, 0.45], [0.12, 0.55], [0, 0.72]]) b.add(mesh(new THREE.CircleGeometry(s * 0.06, 10), dot, [u * s, -v * L, s * 0.075]));
    return g;
  },
  bow(a) {
    const s = pieceSize(a);
    const g = ringAroundNeck(a, s * 0.14, 0xe8425a);
    const y = -a.hb - s * 0.05;
    const red = M(0xe8425a);
    for (const sd of [1, -1]) g.add(mesh(new THREE.ConeGeometry(s * 0.55, s * 0.9, 4), red, [sd * s * 0.5, y, s * 0.2], [0, 0, sd * Math.PI / 2], [1, 1, 0.5]));
    g.add(mesh(new THREE.SphereGeometry(s * 0.24, 10, 8), M(0xb82f45), [0, y, s * 0.2]));
    return g;
  },
  scarf(a) {
    const s = pieceSize(a);
    const g = ringAroundNeck(a, s * 0.34, 0x3fa0e8, 1.02);
    g.add(mesh(new THREE.BoxGeometry(s * 0.5, s * 1.5, s * 0.16), M(0x3fa0e8), [s * 0.55, -a.hb - s * 0.55, s * 0.15], [0.2, 0, -0.25]));
    g.add(mesh(new THREE.BoxGeometry(s * 0.5, s * 0.22, s * 0.17), M(0xffffff), [s * 0.67, -a.hb - s * 1.0, s * 0.24], [0.2, 0, -0.25]));
    return g;
  },
  medal(a) {
    const s = pieceSize(a);
    const g = ringAroundNeck(a, s * 0.1, 0x3f7fe0);
    g.add(mesh(new THREE.CylinderGeometry(s * 0.42, s * 0.42, s * 0.1, 20), M(0xffcf3f, { metalness: 0.6, roughness: 0.3 }), [0, -a.hb - s * 0.5, s * 0.15], [Math.PI / 2, 0, 0]));
    return g;
  },
  /**
   * Memory's prize (src/prizes.js): a winner's medal, much bigger than the ladder's: a big shiny gold medal with a red star
   * on it and a raised rim, hanging from a wide ribbon, red with a white stripe, that comes down from the neck in a V.
   * Its face looks forward and hangs straight down whichever way the neck points (as the bow tie, the bell).
   */
  starmedal(a) {
    const s = pieceSize(a), th = s * 0.11;
    const g = ringAroundNeck(a, th, 0xe02a36, 1.02);
    const F = neckFrame(a);
    const gold = M(0xffc928, { metalness: 0.6, roughness: 0.28 }), red = M(0xe02a36, { roughness: 0.55 }), white = M(0xffffff, { roughness: 0.6 });
    const R = s * 0.6, D = s * 0.12; // the medal's radius and thickness
    const n = F.fwd.clone().addScaledVector(F.down, 0.3).normalize(); // its face: forward, a little down
    const along = Math.abs(n.z); // (how much it faces along the neck: then it hangs lower, as the bow tie)
    const drop = (a.ht + a.hb) / 2 + th + R * (1.15 + 0.35 * along);
    const hang = new THREE.Group();
    hang.position.set(0, -drop, 0).addScaledVector(n, D * 1.2);
    hang.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3(1, 0, 0), new V3().crossVectors(n, new V3(1, 0, 0)), n));
    hang.add(mesh(new THREE.CylinderGeometry(R, R, D, 28), gold, [0, 0, 0], [Math.PI / 2, 0, 0]));
    hang.add(mesh(new THREE.TorusGeometry(R * 0.86, R * 0.08, 8, 28), gold, [0, 0, D * 0.5])); // the raised rim
    const st = new THREE.Shape();
    for (let i = 0; i <= 10; i++) { const k = (i / 10) * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? R * 0.27 : R * 0.62; st[i ? 'lineTo' : 'moveTo'](Math.cos(k) * rr, Math.sin(k) * rr); }
    hang.add(mesh(new THREE.ExtrudeGeometry(st, { depth: D * 0.5, bevelEnabled: true, bevelThickness: D * 0.2, bevelSize: R * 0.04, bevelSegments: 1 }), red, [0, 0, D * 0.45]));
    // the ribbon: two wide strips from the medal's top to the ring at the sides of the throat, a V; a white stripe down
    // each. Worked out in the piece's own frame from both ends, so they meet the ring whichever way the neck points.
    hang.updateMatrix();
    const sx = a.w * 1.02 + th * 0.4, sy = ((a.ht + a.hb) / 2) * 1.02 + th * 0.4, w = s * 0.34;
    for (const sd of [-1, 1]) {
      const p0 = new V3(sd * R * 0.22, R * 0.62, -D * 0.7).applyMatrix4(hang.matrix), t = -Math.PI / 2 + sd * 0.75;
      const p1 = new V3(Math.cos(t) * sx, Math.sin(t) * sy, 0), d = p1.clone().sub(p0), L = d.length() + th;
      const yA = d.normalize(), zA = n.clone().addScaledVector(yA, -n.dot(yA)).normalize(), xA = new V3().crossVectors(yA, zA);
      const strip = new THREE.Group();
      strip.position.copy(p0).lerp(p1, 0.5);
      strip.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xA, yA, zA));
      const band = mesh(new THREE.BoxGeometry(w, L, s * 0.04), red); band.userData.ring = true; strip.add(band);
      const line = mesh(new THREE.BoxGeometry(w * 0.3, L, s * 0.045), white, [0, 0, s * 0.004]); line.userData.ring = true; strip.add(line);
      g.add(strip);
    }
    g.add(hang);
    return g;
  },
  binocs(a) { // a pair of binoculars on a strap, for a dinosaur that likes to look far
    const s = pieceSize(a);
    const g = ringAroundNeck(a, s * 0.07, 0x6b4a2e);
    const y = -a.hb - s * 0.55, z = s * 0.2;
    const body = M(0x2f3a4d, { roughness: 0.5 }), lens = M(0x7fd0ff, { roughness: 0.1, metalness: 0.2 }), rim = M(0xffcf3f, { metalness: 0.5, roughness: 0.35 });
    for (const sd of [1, -1]) {
      g.add(mesh(new THREE.CylinderGeometry(s * 0.27, s * 0.21, s * 0.72, 14), body, [sd * s * 0.3, y, z], [Math.PI / 2, 0, 0]));
      g.add(mesh(new THREE.CylinderGeometry(s * 0.29, s * 0.29, s * 0.09, 14), rim, [sd * s * 0.3, y, z + s * 0.36], [Math.PI / 2, 0, 0]));
      g.add(mesh(new THREE.CircleGeometry(s * 0.23, 14), lens, [sd * s * 0.3, y, z + s * 0.41]));
    }
    g.add(mesh(new THREE.BoxGeometry(s * 0.3, s * 0.2, s * 0.3), body, [0, y, z]));
    return g;
  },
  flowers(a) {
    const s = pieceSize(a);
    const g = ringAroundNeck(a, s * 0.08, 0x4fa64a);
    const cols = [0xff8fc0, 0xffd23f, 0xffffff, 0xff7a5a, 0xc58bff];
    const rx = a.w + s * 0.05, ry = (a.ht + a.hb) / 2 + s * 0.05;
    // one flower every 0.55 s along the ring: a wide, flat neck takes more than twelve
    const N = 96, arc = [0];
    for (let i = 1; i <= N; i++) {
      const t0 = ((i - 1) / N) * Math.PI * 2, t1 = (i / N) * Math.PI * 2;
      arc.push(arc[i - 1] + Math.hypot((Math.cos(t1) - Math.cos(t0)) * rx, (Math.sin(t1) - Math.sin(t0)) * ry));
    }
    let n = Math.max(12, Math.round(arc[N] / (s * 0.55)));
    if (a.bib) n = Math.round(n * BIB_ARC / (Math.PI * 2)) + 1; // (the arc only: as close together as round a neck)
    else if (n % cols.length === 1) n++; // or the first and the last would have the same colour
    for (let i = 0, k = 0; i < n; i++) {
      while (k < N && arc[k + 1] < (i / n) * arc[N]) k++;
      const th = a.bib ? -Math.PI / 2 + ((k / N) - 0.5) * BIB_ARC : (k / N) * Math.PI * 2; // (a bib: a garland under the throat)
      const fl = mesh(new THREE.SphereGeometry(s * 0.26, 8, 6), M(cols[i % cols.length]), [Math.cos(th) * rx, Math.sin(th) * ry, 0], [0, 0, 0], [1, 1, 0.7]);
      fl.userData.ring = true; // (the flowers are the band)
      g.add(fl);
    }
    return g;
  },
};

// ---------------------------------------------------------- pieces that lie on the body
// The cape and the wings hang from the neck (slot 'neck': a save needs nothing new) but lie
// on the back. They are fitted to the body surface itself (anchors.body from build.js) and
// keep clear of what grows there: the cape gets a slit for plates, a sail or a feather mane,
// lies over low armour and stops above side spikes; the wings sit beside plates and sails.
const lerp = (a, b, t) => a + (b - a) * t;

/** What stands up from the back: lo…hi along the spine, th0…th1 round it, tall or low (h high). */
function backBumps(model) {
  const A = model.built.anchors.body, out = [];
  for (const ex of model.spec.extras ?? []) {
    if (!['plates', 'sail', 'feathers', 'quills', 'armor'].includes(ex.type)) continue;
    const a = ex.f0 != null ? A.sOf(ex.f0) : (ex.s0 ?? 0), b = ex.f1 != null ? A.sOf(ex.f1) : (ex.s1 ?? 1);
    const bump = { lo: Math.min(a, b), hi: Math.max(a, b), th0: 0, th1: 0.3, tall: true, h: 0 };
    if (ex.type === 'plates') Object.assign(bump, { th1: (ex.spread ?? 0.22) + 0.14, h: ex.size });
    else if (ex.type === 'sail') Object.assign(bump, { th1: 0.16, h: ex.h });
    else if (ex.type === 'armor') {
      const angs = ex.angles.map(Math.abs);
      if (ex.spiky) Object.assign(bump, { th0: Math.min(...angs) - 0.3, th1: Math.max(...angs) + 0.3, h: ex.size * (ex.spikeLen ?? 2.2) });
      else Object.assign(bump, { th1: Math.max(...angs) + 0.3, tall: false, h: ex.size * (ex.height ?? 0.5) * 1.2 });
    } else { const th = Math.abs(ex.th ?? 0); Object.assign(bump, { th0: Math.max(0, th - 0.25), th1: th + 0.25, h: ex.len * (ex.out ?? 0.5) }); }
    if (ex.low) bump.tall = false; // (short fluff, the Therizinosaurus': the cape lies over it, as over low armour)
    out.push(bump);
  }
  return out;
}

/**
 * Over s0…s1: the slit tall things on the midline need (gap) and how tall they are (high), the
 * widest angle before side spikes (side), the lift over low armour (lift).
 */
function clearance(bumps, s0, s1) {
  const c = { gap: 0, high: 0, side: 9, lift: 0 };
  for (const b of bumps) {
    if (b.hi < s0 || b.lo > s1) continue;
    if (!b.tall) c.lift = Math.max(c.lift, b.h);
    else if (b.th0 < 0.1) { c.gap = Math.max(c.gap, b.th1); c.high = Math.max(c.high, b.h); }
    else c.side = Math.min(c.side, b.th0);
  }
  return c;
}

/** A sheet of triangles; on the body every vertex carries its bone weights (it is skinned). */
class Sheet {
  constructor() { this.pos = []; this.col = []; this.si = []; this.sw = []; this.idx = []; }
  v(p, hex, w = [[0, 1]]) {
    const c = new THREE.Color(hex);
    this.pos.push(p.x, p.y, p.z); this.col.push(c.r, c.g, c.b);
    for (let k = 0; k < 4; k++) { this.si.push(w[k]?.[0] ?? 0); this.sw.push(w[k]?.[1] ?? 0); }
    return this.pos.length / 3 - 1;
  }
  grid(rows) {
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].length; j++) {
      const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j], d = rows[i + 1][j + 1];
      this.idx.push(a, c, b, b, c, d);
    }
  }
  fan(c, ring) { for (let k = 0; k < ring.length; k++) this.idx.push(c, ring[k], ring[(k + 1) % ring.length]); }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return g;
  }
}

const CAPE_RED = 0xe8303c, CAPE_GOLD = 0xffc93a, CAPE_STAR = 0xffe14f;
const sheetMat = () => M(0xffffff, { vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 });
// Steps across the cape (0 … 1) with a narrow gold trim at both ends: a crisp edge, not a blur.
const TRIM = 0.07;
const steps = (n, lo = true, hi = true) => {
  const a = lo ? TRIM + 0.005 : 0, b = hi ? 1 - TRIM - 0.005 : 1;
  const out = Array.from({ length: n + 1 }, (_, i) => [lerp(a, b, i / n), false]);
  if (lo) out.unshift([0, true], [TRIM, true]);
  if (hi) out.push([1 - TRIM, true], [1, true]);
  return out;
};
const star = (sheet, at, rho) => { // a five-pointed star; at(x, y) = [point, colour, weights] x along, y across
  const ring = [];
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, r = k % 2 ? rho * 0.45 : rho; ring.push(sheet.v(...at(Math.cos(a) * r, Math.sin(a) * r))); }
  sheet.fan(sheet.v(...at(0, 0)), ring);
};

/**
 * A superhero cape: a gold collar round the bottom of the neck and a red cape with a gold hem
 * over the shoulders and down the back to the hips, with a big yellow star on it. On a back with
 * plates, a sail or a feather mane it has a slit they stand up through, and a star on each side.
 * It is skinned to the dinosaur's own bones, so it bends with the body in every pose.
 */
function capeSheet(model) {
  const A = model.built.anchors.body;
  const sF = lerp(A.sChest, 1, 0.3), sB = lerp(A.sHip, A.sChest, 0.08), span = sF - sB;
  const c = clearance(backBumps(model), sB - 0.04, sF + 0.02);
  const mid = A.at((sF + sB) / 2, 0).r, R = (mid.w + mid.ht) / 2; // the body under the cape
  const lift0 = c.lift + R * 0.035;
  const thIn = c.gap ? c.gap + 0.05 : 0, thOut = Math.min(1.8, c.side - 0.15), thTop = Math.min(1.2, thOut);
  const sheet = new Sheet();
  const pt = (s, th, lift, hex) => { const S = A.at(s, th, lift); return sheet.v(S.p, hex, S.w); };
  // u: collar → hem; v: 0 … 1 from the slit to the edge (split) or from one edge to the other (whole)
  const where = (u, v, sd) => {
    const w = lerp(thTop, thOut, Math.sqrt(u)), e = sd ? v : Math.abs(2 * v - 1);
    const th = sd ? sd * lerp(thIn, w, v) : (2 * v - 1) * w;
    const s = sF - span * u * (1 + 0.1 * (1 - e * e) - 0.06 * e * e); // a round hem, longest in the middle
    return [s, th, lift0 + R * (0.14 * u * e * e + 0.12 * u * u * u)]; // the edges and the hem stand off the body a little: it flies
  };
  const us = steps(8, false, true);
  for (const sd of c.gap ? [1, -1] : [0]) {
    const vs = steps(sd ? 5 : 12, true, true), rows = [];
    for (const [u, tu] of us) {
      const row = vs.map(([v, tv]) => pt(...where(u, v, sd), tu || tv ? CAPE_GOLD : CAPE_RED));
      rows.push(sd < 0 ? row.reverse() : row);
    }
    sheet.grid(rows);
    // the star: in the middle of the cape, or of each half
    const [s, th, lift] = where(0.5, 0.5, sd), r = A.at(s, 0).r, Rl = (r.w + r.ht) / 2;
    const rho = Math.min(span * A.L * 0.2, sd ? (thOut - thIn) * Rl * 0.28 : R * 0.5);
    star(sheet, (x, y) => { const S = A.at(s + x / A.L, th + y / Rl, lift + R * 0.04); return [S.p, CAPE_STAR, S.w]; }, rho);
  }
  // the collar: a gold band round the neck where the cape is tied (open at the top for plates or a sail)
  const a = (R * 0.09) / A.L, rows = [[], []], N = 24;
  for (let j = 0; j <= N; j++) {
    const th = lerp(thIn, Math.PI * 2 - thIn, j / N);
    rows[0].push(pt(sF + a, th, lift0 + R * 0.05, CAPE_GOLD));
    rows[1].push(pt(sF - a, th, lift0 + R * 0.05, CAPE_GOLD));
  }
  sheet.grid(rows);
  return sheet;
}

/**
 * A pink frilly tutu round the hips: a satin waistband just in front of the hips and three tiers of pleated tulle that
 * stand out from the body and back over the hips, deep pink inside to pale pink at the hem, the hem in scallops. Like
 * the cape it is skinned to the dinosaur's own bones (it sways with the hips in every pose) and keeps clear of what
 * grows on the back: a slit where plates, a sail, a feather mane or a row of spikes stand up, lifted over low armour
 * and over side spikes.
 */
const TUTU_IN = 0xff5fae, TUTU_MID = 0xff9bcf, TUTU_HEM = 0xffd3ea, TUTU_BAND = 0xff3f9a;
const TUTU_MAX = 0.12, TUTU_TOP_FLAT = 0.5, TUTU_TOP_LONG = 0.35, TUTU_BELLY = 0.4; // (the frills' depth at most this × the body's length; over the top of the hips they stand out half as far and reach a third further back; under the belly 40 % shorter)
function tutuSheet(model) {
  const A = model.built.anchors.body;
  const sW = lerp(A.sHip, A.sChest, 0.2); // the waist
  const bumps = backBumps(model), c = clearance(bumps, sW - 0.12, sW + 0.04);
  let spikes = 0; // (side spikes at the hips: the frills go over them)
  for (const b of bumps) if (b.tall && b.th0 >= 0.1 && b.hi >= sW - 0.12 && b.lo <= sW + 0.04) spikes = Math.max(spikes, b.h);
  const ring = A.at(sW, 0).r, R0 = Math.min((ring.w + ring.ht) / 2, (ring.ht + ring.hb) * 0.55); // (not by the width alone: an Ankylosaurus is wide and low)
  const R = Math.min(R0, A.L * TUTU_MAX); // (the frills no deeper than suits the body's length: on a stout Triceratops or a baby it was a ruff, #166)
  const lift0 = c.lift + R * 0.03;
  const thIn = c.gap ? c.gap + 0.06 : 0;
  const sheet = new Sheet();
  const pt = (s, th, lift, hex) => { const S = A.at(s, th, lift); return sheet.v(S.p, hex, S.w); };
  const N = c.gap ? 46 : 48; // (round the body: an even number, so the pleats go in and out)
  const thAt = (j) => lerp(thIn, Math.PI * 2 - thIn, j / N);
  const sideUp = (th) => { const k = THREE.MathUtils.smoothstep(Math.abs(Math.sin(th)), 0.5, 0.85); return spikes * 0.85 * k; }; // (smooth round the body: no tear where it starts)
  // over the top of the hips the tulle lies back along the body, as a skirt lies over a rump; at the sides and below it
  // stands out (#166: standing out all round, the top stood up behind the hips like a ruff)
  // (under the belly, between the legs, it is shorter too: on a low Ankylosaurus it reached the grass)
  const topOf = (th) => THREE.MathUtils.smoothstep(Math.cos(th), 0.2, 1), belly = (th) => THREE.MathUtils.smoothstep(-Math.cos(th), 0.3, 1);
  // the tiers, the outermost first: each starts a little further back, stands out a little further and is a little paler
  for (const [k, back, out, len] of [[2, 0.02, 0.82, 0.75], [1, 0.0, 0.66, 0.6], [0, -0.02, 0.48, 0.46]]) {
    const span = (R * len) / A.L, s0 = sW - (R * back) / A.L, rows = [];
    for (let i = 0; i <= 5; i++) {
      const u = i / 5, row = [];
      for (let j = 0; j <= N; j++) {
        const th = thAt(j), pleat = (j % 2 ? 1 : -0.4) * R * 0.09 * u, scal = Math.abs(Math.sin(th * 7)) * 0.16 * u * u;
        const top = topOf(th), s = s0 - span * u * (1 + scal) * (1 + TUTU_TOP_LONG * top), lift = lift0 + sideUp(th) + R * (out * (1 - TUTU_TOP_FLAT * top - TUTU_BELLY * belly(th)) * Math.pow(u, 0.8) + k * 0.05) + pleat; // (over side spikes from the waist on)
        const hex = i === 5 ? TUTU_HEM : u > 0.5 ? (k === 0 ? TUTU_MID : TUTU_HEM) : k === 2 ? TUTU_IN : TUTU_MID;
        row.push(pt(s, th, lift, hex));
      }
      rows.push(row);
    }
    sheet.grid(rows);
  }
  // the satin waistband
  const a = (R * 0.1) / A.L, band = [[], []];
  for (let j = 0; j <= N; j++) { const th = thAt(j), up = sideUp(th); band[0].push(pt(sW + a, th, lift0 + up + R * 0.04, TUTU_BAND)); band[1].push(pt(sW - a, th, lift0 + up + R * 0.06, TUTU_BAND)); }
  sheet.grid(band);
  return sheet;
}

/** The tutu for the pocket picture: a flat frilly ring seen a little from above, the waistband in the middle. */
function tutuFlat() {
  const g = new THREE.Group();
  for (const [k, r0, r1, y, hex] of [[2, 0.2, 0.62, 0, TUTU_HEM], [1, 0.2, 0.5, 0.03, TUTU_MID], [0, 0.2, 0.38, 0.06, TUTU_IN]]) {
    const geo = new THREE.RingGeometry(r0, r1, 48, 2), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getY(i), a = Math.atan2(z, x), d = Math.hypot(x, z), f = (d - r0) / (r1 - r0), sc = 1 + 0.08 * f * Math.abs(Math.sin(a * 7)); p.setXYZ(i, Math.cos(a) * d * sc, y + f * 0.04 * Math.sin(a * 24 + k), Math.sin(a) * d * sc); }
    geo.computeVertexNormals();
    g.add(mesh(geo, M(hex, { roughness: 0.75, side: THREE.DoubleSide })));
  }
  g.add(mesh(new THREE.TorusGeometry(0.2, 0.045, 8, 32), M(TUTU_BAND, { roughness: 0.4 }), [0, 0.08, 0], [Math.PI / 2, 0, 0]));
  g.rotation.x = 0.55;
  return new THREE.Group().add(g);
}

/** The cape for the pocket picture: hanging from its collar, seen from behind, the sides curling away. */
function capeHanging() {
  const sheet = new Sheet();
  const at = (u, v) => {
    const x = v * 2 - 1, w = lerp(0.2, 0.5, Math.pow(u, 0.8));
    return new V3(x * w + Math.sin(x * Math.PI * 1.5) * 0.02 * u, 0.5 - u - 0.06 * u * (1 - x * x), -0.22 * x * x * (0.5 + 0.5 * u) + 0.03 * Math.cos(x * Math.PI * 3) * u);
  };
  const rows = [];
  for (const [u, tu] of steps(8, false, true)) rows.push(steps(12).map(([v, tv]) => sheet.v(at(u, v), tu || tv ? CAPE_GOLD : CAPE_RED)));
  sheet.grid(rows);
  star(sheet, (x, y) => [new V3(y, -0.02 + x, 0.05), CAPE_STAR], 0.17);
  const g = new THREE.Group();
  g.add(mesh(sheet.geometry(), sheetMat()));
  g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.48, 10), M(CAPE_GOLD, { roughness: 0.4 }), [0, 0.5, -0.03], [0, 0, Math.PI / 2])); // the collar
  for (const sd of [1, -1]) g.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), M(CAPE_GOLD, { roughness: 0.4 }), [sd * 0.24, 0.5, -0.03]));
  return g;
}

// Unlit: fairy wings glow a little, and their back is as bright as their front (lit, the side
// turned away from the sun was a dark maroon blot).
let wingMaterial = null;
const wingMat = () => (wingMaterial ??= new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
const WING_COLS = [[0xff2f8c, 0xff9fd0], [0x8a52ff, 0xc4adff]]; // forewing, hindwing: rim, middle

/** One flat lobe of a wing: a teardrop from the root (origin) along +x, lighter in the middle. */
function wingLobe(len, wid, [rim, mid]) {
  const n = 18, cm = new THREE.Color(mid), cr = new THREE.Color(rim);
  const pos = [len * 0.55, 0, 0], col = [cm.r, cm.g, cm.b], idx = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const x = len * 0.5 * (1 + Math.cos(t)), y = Math.sin(t) * wid * 0.5 * (0.4 + 0.6 * (1 + Math.cos(t)) / 2);
    pos.push(x, y, (y * y) / wid * 0.9 + (x * x) / len * 0.18); // cupped and curled a little: it never shows only its edge
    col.push(cr.r, cr.g, cr.b);
    idx.push(0, 1 + i, 1 + ((i + 1) % n));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Fairy wings for one side (sd = 1 left, -1 right) in a frame x = out, y = up, z = forward:
 * a big pink lobe up and back, a smaller lilac one out and forward, in one plane that leans out
 * 45° and back, so it faces the side, the sky and the front about equally (it shows from
 * every direction). The inner group flutters (userData.flap, model.js).
 */
function wingSide(sd, L) {
  const hinge = new THREE.Group(), flap = new THREE.Group();
  hinge.add(flap);
  const e = 0.8, sg = 0.7;
  const S = new V3(sd * Math.cos(e), Math.sin(e), 0), Vv = new V3(0, Math.sin(sg), -Math.cos(sg));
  for (const [phi, len, wid, cols] of [[0.45, L, L * 0.62, WING_COLS[0]], [-0.55, L * 0.74, L * 0.5, WING_COLS[1]]]) {
    const D = S.clone().multiplyScalar(Math.cos(phi)).addScaledVector(Vv, Math.sin(phi));
    const P = S.clone().multiplyScalar(-Math.sin(phi)).addScaledVector(Vv, Math.cos(phi));
    const m = mesh(wingLobe(len, wid, cols), wingMat());
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(D, P, new V3().crossVectors(D, P)));
    flap.add(m);
  }
  flap.userData.flap = sd * 0.2;
  return hinge;
}

/** A flat strap through the points pts (normals ns: the way out of the body there), w wide, lifted d off it. */
function ribbon(pts, ns, w, d) {
  const pos = [], idx = [], side = new V3(), t = new V3();
  pts.forEach((p, i) => {
    t.subVectors(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
    side.crossVectors(ns[i], t).normalize().multiplyScalar(w / 2);
    for (const k of [-1, 1]) pos.push(p.x + side.x * k + ns[i].x * d, p.y + side.y * k + ns[i].y * d, p.z + side.z * k + ns[i].z * d);
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A box w × h × d with its edges rounded off (radius r): the backpack's soft shapes. */
function roundBox(w, h, d, r, seg = 4) {
  const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg), p = g.attributes.position, v = new V3(), c = new V3(), H = new V3(w / 2 - r, h / 2 - r, d / 2 - r);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(Math.max(-H.x, Math.min(H.x, v.x)), Math.max(-H.y, Math.min(H.y, v.y)), Math.max(-H.z, Math.min(H.z, v.z)));
    v.sub(c); if (v.lengthSq() > 1e-12) v.setLength(r);
    p.setXYZ(i, c.x + v.x, c.y + v.y, c.z + v.z);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * The backpack itself, R (the body's half thickness) big: in a frame x across, y out of the back, z along the spine
 * towards the head. A soft red pack, a darker pocket with a yellow zip on its outside, a loop to hang it by at the front.
 */
function packMesh(R) {
  const g = new THREE.Group(), red = M(0xe0303a, { roughness: 0.75 }), dark = M(0xb32430, { roughness: 0.75 }), yel = M(0xffd23f, { roughness: 0.5 });
  const W = R * 1.05, D = R * 0.6, L = R * 1.2;
  g.add(mesh(roundBox(W, D, L, R * 0.18), red, [0, D / 2 - R * 0.06, 0]));
  g.add(mesh(roundBox(W * 0.72, D * 0.32, L * 0.56, R * 0.1), dark, [0, D - R * 0.04, -L * 0.12])); // the pocket on its outside
  g.add(mesh(new THREE.BoxGeometry(W * 0.62, R * 0.03, R * 0.035), yel, [0, D + D * 0.12, -L * 0.12 + L * 0.2])); // its zip
  g.add(mesh(new THREE.SphereGeometry(R * 0.05, 8, 6), yel, [W * 0.3, D + D * 0.12, -L * 0.12 + L * 0.2])); // the zip's pull
  g.add(mesh(roundBox(W * 0.8, R * 0.1, L * 0.3, R * 0.04), dark, [0, D - R * 0.02, L * 0.36])); // the flap over its top at the front
  return g;
}

const BODY = {
  /**
   * A little red backpack on the back, between the hips and the shoulders, with a strap down each side. Like the cape it
   * keeps clear of what grows on the back: over low armour it sits higher, and plates, a sail or a feather mane get two
   * smaller packs, one each side of them (panniers), so nothing goes through it.
   */
  backpack(model) {
    const A = model.built.anchors.body, bones = model.built.bones;
    const s = lerp(A.sHip, A.sChest, 0.55), c = clearance(backBumps(model), s - 0.08, s + 0.08);
    const r = A.at(s, 0).r, R = (r.w + r.ht) / 2, split = c.gap > 0;
    const th = split ? Math.min(c.gap + 0.45, c.side - 0.3) : 0, k = split ? 0.72 : 1, lift = c.lift * 0.25 + R * 0.01; // (over low armour: sunk in a little, the scutes hidden under it)
    const out = [], strap = M(0x8a1f28, { roughness: 0.8, side: THREE.DoubleSide }), buckle = M(0xffd23f, { roughness: 0.45 });
    const ds = (R * 0.42 * k) / A.L; // (the straps: just in front of and behind the pack's middle, in spine units)
    for (const sd of split ? [1, -1] : [0]) {
      const S = A.at(s, sd * th, lift);
      const [bone] = S.w.reduce((a, b) => (b[1] > a[1] ? b : a));
      const n = S.n.clone().normalize(), tan = S.tan.clone().addScaledVector(n, -S.tan.dot(n)).normalize(), right = new V3().crossVectors(n, tan).normalize();
      const pack = packMesh(R * k);
      pack.position.copy(S.p).sub(bones[bone].pos);
      pack.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, n, tan));
      model.bones[bone].add(pack);
      out.push(pack);
      // its straps: from the pack's edge down the side, over armour, stopping above side spikes
      const strapIn = Math.abs(sd * th) + 0.42 * k, strapOut = Math.min(2.1, c.side - 0.12);
      for (const side of sd ? [sd] : [1, -1]) {
        if (strapOut <= strapIn + 0.2) continue;
        for (const d of [ds, -ds]) {
          const pts = [], ns = [];
          for (let i = 0; i <= 10; i++) { const t = strapIn + ((strapOut - strapIn) * i) / 10, S2 = A.at(s + d, side * t, c.lift + R * 0.02); pts.push(S2.p.sub(bones[bone].pos)); ns.push(S2.n); }
          const sm = mesh(ribbon(pts, ns, R * 0.15, R * 0.02), strap);
          sm.castShadow = false;
          pack.parent.add(sm); out.push(sm);
          const b = mesh(new THREE.BoxGeometry(R * 0.11, R * 0.04, R * 0.13), buckle, pts[5].toArray()); // a yellow buckle half way down
          b.quaternion.setFromUnitVectors(new V3(0, 1, 0), A.at(s + d, side * (strapIn + strapOut) / 2).n);
          pack.parent.add(b); out.push(b);
        }
      }
    }
    return out;
  },
  tutu(model) {
    const m = new THREE.SkinnedMesh(tutuSheet(model).geometry(), sheetMat());
    m.castShadow = true;
    m.frustumCulled = false;
    model.mesh.add(m);
    m.bind(model.mesh.skeleton, model.mesh.bindMatrix); // (skinned like the cape: it sways with the hips)
    return [m];
  },
  cape(model) {
    const m = new THREE.SkinnedMesh(capeSheet(model).geometry(), sheetMat());
    m.castShadow = true;
    m.frustumCulled = false;
    model.mesh.add(m);
    m.bind(model.mesh.skeleton, model.mesh.bindMatrix); // the dinosaur's own bones
    return [m];
  },
  wings(model) { // on the shoulders, beside plates or a sail
    const A = model.built.anchors.body, bones = model.built.bones;
    const s = lerp(A.sHip, A.sChest, 0.72), c = clearance(backBumps(model), s - 0.03, s + 0.03);
    const r = A.at(s, 0).r, R = (r.w + r.ht) / 2;
    const th = Math.min(Math.max(0.5, c.gap + 0.2), c.side - 0.2);
    return [1, -1].map((sd) => {
      const S = A.at(s, sd * th, c.lift + R * 0.02);
      const [bone] = S.w.reduce((a, b) => (b[1] > a[1] ? b : a));
      const w = wingSide(sd, Math.max(R * 2, c.high * 1.45, A.L * 0.18)); // bigger than the plates or the sail beside them
      w.position.copy(S.p).sub(bones[bone].pos);
      w.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3(1, 0, 0), S.up, S.tan));
      model.bones[bone].add(w);
      return w;
    });
  },
};

/** Stand-ins for the pocket pictures. */
const BODY_PREVIEW = {
  cape: capeHanging,
  tutu: tutuFlat,
  backpack() { // standing up, its pocket to the front, the loop on top, two straps showing at its sides
    const g = new THREE.Group(), turn = new THREE.Group(), p = packMesh(0.62);
    p.rotation.x = Math.PI / 2; turn.rotation.z = Math.PI; turn.add(p); g.add(turn);
    for (const sd of [1, -1]) g.add(mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 16, Math.PI), M(0x8a1f28, { roughness: 0.8 }), [sd * 0.25, 0.02, -0.05], [0, Math.PI / 2, Math.PI / 2]));
    return g;
  },
  wings() {
    const g = new THREE.Group();
    for (const sd of [1, -1]) { const w = wingSide(sd, 0.5); w.position.x = sd * 0.05; g.add(w); }
    g.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), M(0xffd23f), [0, 0.02, 0], [0, 0, 0], [1, 1, 1.6]));
    return g;
  },
};

// Glasses: the frame colour, the lens tint (none = clear) and the shape of each lens.
const GLASSES = {
  glasses: { frame: 0xe8425a },
  shades: { frame: 0x22222a, tint: 0x20242c },
  stars: { frame: 0xffcf3f, tint: 0x20242c, shape: 'star' },
  hearts: { frame: 0xff2d7a, tint: 0xff5ca3, opacity: 0.78, shape: 'heart' }, // pink heart-shaped sunglasses
};

/** A tube along `curve` whose radius changes along it (rad(t), t 0 … 1): the moustache's fat, tapering halves. */
function fatTube(curve, rad, n = 40, m = 8) {
  const F = curve.computeFrenetFrames(n, false), pos = [], idx = [], p = new V3(), q = new V3();
  for (let i = 0; i <= n; i++) {
    const t = i / n, r = rad(t);
    curve.getPointAt(t, p);
    for (let j = 0; j <= m; j++) {
      const a = (j / m) * Math.PI * 2;
      q.copy(F.normals[i]).multiplyScalar(Math.cos(a) * r).addScaledVector(F.binormals[i], Math.sin(a) * r).add(p);
      pos.push(q.x, q.y, q.z);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A heart outline round the origin, point down, about 2r wide. */
function heartPoints(r, n = 26) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    pts.push(new THREE.Vector2((x / 16) * r * 1.08, ((y + 2.5) / 15) * r));
  }
  return pts;
}

/**
 * The head round the eyes, for face pieces that reach beyond them (the snorkel's tube): in the head
 * bone's space, the way up and forward, the eyes' half span, and how far the top of the skull (or a crest) is over them.
 */
function faceFrame(model) {
  const eyes = model.built.eyes, A = model.built.anchors?.hat;
  const up = A ? A.up.clone().normalize() : new V3(0, 1, 0), fwd = A ? A.fwd.clone().normalize() : new V3(0, 0, 1);
  const mid = eyes[0].pos.clone().lerp(eyes[1].pos, 0.5), span = eyes[0].pos.distanceTo(eyes[1].pos) / 2;
  const top = A ? Math.max(0, A.pos.clone().sub(mid).dot(up)) : eyes[0].r * 2.5;
  return { eyes, up, fwd, mid, span, top };
}
/** A frame round one eye, as the glasses' (z out of the eye, y up), sitting d eye radii out. */
function eyeGroup(e, d) {
  const grp = new THREE.Group();
  grp.position.copy(e.pos).addScaledVector(e.dir, e.r * d);
  grp.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(e.dir, new V3(), new V3(0, 1, 0)));
  return grp;
}

/** The ski goggles' mirrored lens: its colours are the vertices' (a gradient and a glint), a little glow keeps it bright in the shade. */
let skiLens = null;
const skiLensMat = () => (skiLens ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.15, emissive: 0x3a1400, side: THREE.DoubleSide }));

const FACE = {
  /**
   * A red superhero mask (goes with the cape): a flat red piece round each eye with a big round hole, so the eye, its lids
   * and every blink show through, a band over the snout between them, and two short ties fluttering out behind.
   */
  mask(model) {
    const g = new THREE.Group(), eyes = model.built.eyes, red = M(0xe0222e, { roughness: 0.5, side: THREE.DoubleSide });
    const r0 = eyes[0].r, ends = [];
    const bridge = glassesBridge(model.built);
    for (const e of eyes) {
      const r = e.r, grp = eyeGroup(e, 0.5);
      const back = e.side >= 0 ? 1 : -1; // (the group's x points backwards on the right eye, forwards on the left: eyeGroup's lookAt)
      const sh = new THREE.Shape();
      const n = 28;
      for (let i = 0; i <= n; i++) { // the outline: wider than high, a little point at the back corner
        const t = (i / n) * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t), pt = Math.max(0, c * back) ** 4 * 0.35;
        sh[i ? 'lineTo' : 'moveTo'](c * r * (2.35 + pt), sn * r * (sn > 0 ? 1.5 : 1.75) + pt * r * 0.4);
      }
      const hole = new THREE.Path();
      hole.absarc(0, 0, r * 1.1, 0, Math.PI * 2, true);
      sh.holes.push(hole);
      grp.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: r * 0.16, bevelEnabled: true, bevelThickness: r * 0.05, bevelSize: r * 0.05, bevelSegments: 1, curveSegments: 6 }), red, [0, 0, -r * 0.08]));
      for (const k of [-1, 1]) { // the ties: two short ribbons out of the back corner, fluttering
        const tie = new THREE.Group();
        tie.position.set(back * r * 2.5, r * 0.25, 0);
        tie.rotation.z = (back > 0 ? 0 : Math.PI) + k * 0.35;
        tie.userData.swing = { axis: 'y', rest: 0, k: 0.5, ph: k + e.side };
        tie.add(mesh(new THREE.BoxGeometry(r * 1.5, r * 0.32, r * 0.08), red, [r * 0.75, 0, 0]));
        grp.add(tie);
      }
      g.add(grp);
      if (bridge) { const to = bridge.mid.clone().sub(grp.position), dn = e.dir; to.addScaledVector(dn, -to.dot(dn)).normalize(); ends.push(grp.position.clone().addScaledVector(to, r * 2.0)); }
      else ends.push(grp.position.clone().add(new V3(-e.side * r * 1.6, 0, 0)));
    }
    // the band over the snout, between the eye pieces (as the glasses' bridge lies on the skin; without a head, straight across)
    const tube = r0 * 0.6;
    const pts = bridge
      ? [ends[0], bridge.skin(ends[0].clone().lerp(bridge.mid, 0.5)).addScaledVector(bridge.up, tube), bridge.mid.clone().addScaledVector(bridge.up, tube), bridge.skin(ends[1].clone().lerp(bridge.mid, 0.5)).addScaledVector(bridge.up, tube), ends[1]]
      : [ends[0], ends[0].clone().lerp(ends[1], 0.5).add(new V3(0, r0 * 0.3, r0 * 0.2)), ends[1]];
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, tube, 8), red, [0, 0, 0], [0, 0, 0], [1, 1, 1]));
    return g;
  },

  /** A big round shiny red clown nose on the tip of the snout (with a little white shine). */
  clownnose(model) {
    const g = new THREE.Group(), red = M(0xff2028, { roughness: 0.22 }), shine = M(0xffffff, { roughness: 0.2 });
    const A = model.built.anchors?.nose, eyeR = model.built.eyes[0].r;
    if (!A) { // (the pocket's picture: the nose alone)
      g.add(mesh(new THREE.SphereGeometry(0.2, 20, 14), red));
      g.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), shine, [-0.07, 0.09, 0.14], [0, 0, 0], [1, 0.7, 0.5]));
      return g;
    }
    const r = Math.max(eyeR * 1.15, Math.min(A.w * 1.15, A.h * 1.6));
    const up = A.up.clone().normalize(), fwd = A.fwd.clone().normalize(), right = new V3().crossVectors(up, fwd).normalize();
    const nose = new THREE.Group();
    nose.position.copy(A.pos).addScaledVector(fwd, r * 0.55).addScaledVector(up, r * 0.15);
    nose.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, fwd));
    nose.add(mesh(new THREE.SphereGeometry(r, 22, 16), red));
    nose.add(mesh(new THREE.SphereGeometry(r * 0.25, 10, 8), shine, [r * 0.3, r * 0.45, r * 0.68], [0, 0, 0], [1, 0.7, 0.5]));
    g.add(nose);
    return g;
  },

  /**
   * A big curly moustache under the nostrils (on the snout tip, the clown nose's anchor, a little lower): two fat brown
   * halves that hug the sides of the snout and curl up at their ends. It stays low on the snout: the eyes, their lids and
   * every blink show over it.
   */
  moustache(model) {
    const g = new THREE.Group(), brown = M(0x4a2c1a, { roughness: 0.85 });
    const B = model.built, eyeR = B.eyes[0].r, pre = !B.anchors?.nose; // (pre: the pocket's picture, on a plain stand-in snout)
    const A = pre ? { pos: new V3(), w: 0.1, h: 0, up: new V3(0, 1, 0), fwd: new V3(0, 0, 1) } : B.anchors.nose;
    const up = A.up.clone().normalize(), fwd = A.fwd.clone().normalize(), right = new V3().crossVectors(up, fwd).normalize();
    const len = pre ? 1 : B.anchors.hat.len;
    const axis = pre ? (t) => ({ p: new V3(0, 0, (t - 1) * len), w: 0.13 }) : (t) => { const h = B.anchors.hatAt(t); return { p: h.pos.clone().addScaledVector(up, -h.y), w: h.w }; };
    const W = pre ? 0.2 : Math.max(eyeR * 2.2, A.w * 1.8), r0 = W * 0.3;
    const lip = A.pos.clone().sub(axis(1).p).dot(up) - A.h * 0.3; // (under the nostrils: a little below the nose, along the sides of the snout)
    const front = A.pos.clone().addScaledVector(fwd, A.w * 0.25 + W * 0.04).addScaledVector(up, -A.h * 0.25);
    const Lb = Math.min(len * 0.22, W * 0.85);
    const half = (sd) => {
      const P = [front.clone()];
      for (const k of [0.25, 0.5, 0.75, 1]) { const S = axis(1 - (k * Lb) / len); P.push(S.p.addScaledVector(up, lip - W * 0.12 * k).addScaledVector(right, sd * (S.w + r0 * (1 - 0.3 * k)))); }
      const e = P[P.length - 1], out = right.clone().multiplyScalar(sd); // the curl: out, up and round
      for (const [o, u, f] of [[0.3, 0.12, -0.06], [0.46, 0.5, -0.04], [0.3, 0.8, 0.02], [0.1, 0.66, 0.05], [0.16, 0.46, 0.05]]) P.push(e.clone().addScaledVector(out, W * o).addScaledVector(up, W * u).addScaledVector(fwd, W * f));
      return mesh(fatTube(new THREE.CatmullRomCurve3(P), (t) => W * (0.1 + 0.14 * Math.exp(-(((t - 0.28) / 0.18) ** 2))), 56, 10), brown);
    };
    g.add(half(1), half(-1));
    return g;
  },

  /**
   * Big ski goggles (meant for the snow): over each eye a wide rounded lens, mirrored orange (yellow at the top, red at
   * the bottom, a white glint across it) in a fat white frame, a white band over the snout between them as the glasses'
   * bridge lies, and a black strap with a rainbow stripe from each lens back along the side of the head (never over the
   * top: a band over the head reads as headphones, #129).
   */
  skigoggles(model) {
    const g = new THREE.Group(), eyes = model.built.eyes, r0 = eyes[0].r;
    const white = M(0xf6f8fa, { roughness: 0.4 }), strap = M(0x23252c, { roughness: 0.8 }), stripe = M(0xff5a2a, { roughness: 0.6 });
    const lens = skiLensMat();
    const bridge = glassesBridge(model.built), A = model.built.anchors;
    const ends = [];
    const outline = (hw, hh, n = 32) => { const pts = []; for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); pts.push([Math.sign(c) * Math.abs(c) ** 0.6 * hw, Math.sign(s) * Math.abs(s) ** 0.75 * hh]); } return pts; };
    for (const e of eyes) {
      const r = e.r, grp = eyeGroup(e, 0.75), HW = r * 1.85, HH = r * 1.22, F = r * 0.38; // (wide, not tall: a frame high over the skull would read as headphones, check-outfits)
      const back = e.side >= 0 ? 1 : -1; // (as the mask: the group's x points backwards on the right eye, forwards on the left)
      const inner = outline(HW, HH), outer = outline(HW + F, HH + F);
      const sh = new THREE.Shape(), hole = new THREE.Path();
      outer.forEach(([x, y], i) => sh[i ? 'lineTo' : 'moveTo'](x, y));
      [...inner].reverse().forEach(([x, y], i) => hole[i ? 'lineTo' : 'moveTo'](x, y));
      sh.holes.push(hole);
      grp.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: r * 0.34, bevelEnabled: true, bevelThickness: r * 0.08, bevelSize: r * 0.08, bevelSegments: 2, curveSegments: 4 }), white, [0, 0, -r * 0.22]));
      const ls = new THREE.Shape(); inner.forEach(([x, y], i) => ls[i ? 'lineTo' : 'moveTo'](x, y));
      const lg = new THREE.ShapeGeometry(ls, 4), lp = lg.attributes.position, lc = [];
      const top = new THREE.Color(0xffd23f), mid = new THREE.Color(0xff7a1a), bot = new THREE.Color(0xe8264a), c = new THREE.Color();
      for (let i = 0; i < lp.count; i++) { // the mirror: yellow at the top through orange to red, a bright glint across it
        const y = lp.getY(i) / HH, x = lp.getX(i) / HW;
        if (y > 0) c.copy(mid).lerp(top, y); else c.copy(mid).lerp(bot, -y);
        const glint = Math.exp(-(((x * 0.7 + y - 0.35) / 0.16) ** 2)) * 0.7;
        c.lerp(new THREE.Color(0xffffff), glint);
        lc.push(c.r, c.g, c.b);
      }
      lg.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3));
      grp.add(mesh(lg, lens, [0, 0, r * 0.05]));
      g.add(grp);
      if (bridge) { const to = bridge.mid.clone().sub(grp.position), dn = e.dir; to.addScaledVector(dn, -to.dot(dn)).normalize(); ends.push(grp.position.clone().addScaledVector(to, HW + F * 0.6)); }
      else ends.push(grp.position.clone().add(new V3(-e.side * (HW + F * 0.6), 0, 0)));
      // the strap: from the lens's back edge back along the side of the head, lying a little off the skin
      grp.updateMatrix();
      const from = new V3(back * (HW + F * 0.5), 0, -r * 0.1).applyMatrix4(grp.matrix); // (in the head's frame, as the lens)
      const pts = [from];
      if (A?.hatAt && A.hat) {
        const up = A.hat.up.clone().normalize(), fwd = A.hat.fwd.clone().normalize(), eyeT = A.hat.eyeT, len = A.hat.len;
        const t0 = eyeT + from.clone().sub(e.pos).dot(fwd) / len;
        const h0 = A.hatAt(Math.max(0.02, t0)), k = from.clone().sub(h0.pos.clone().addScaledVector(up, -h0.y)).dot(up); // (its height over the head's axis, kept)
        for (let j = 1; j <= 5; j++) {
          const t = Math.max(0.02, t0 - (j / 5) * Math.min(0.32, t0 - 0.02)), h = A.hatAt(t), axis = h.pos.clone().addScaledVector(up, -h.y);
          pts.push(axis.addScaledVector(up, k).add(new V3(e.side * (h.w + r * 0.4), 0, 0))); // (outside the skull's widest: behind the eyes the cheeks bulge)
        }
      } else pts.push(from.clone().add(new V3(e.side * r * 0.3, 0, -r * 2.5)), from.clone().add(new V3(e.side * r * 0.5, 0, -r * 4)));
      const path = new THREE.CatmullRomCurve3(pts);
      g.add(mesh(new THREE.TubeGeometry(path, 24, r * 0.3, 8), strap));
      g.add(mesh(new THREE.TubeGeometry(path, 24, r * 0.12, 6), stripe, [e.side * r * 0.22, 0, 0])); // a bright stripe along its outside
    }
    const tube = r0 * 0.45; // the band over the snout, as the glasses' bridge lies
    const pts = bridge
      ? [ends[0], bridge.skin(ends[0].clone().lerp(bridge.mid, 0.5)).addScaledVector(bridge.up, tube), bridge.mid.clone().addScaledVector(bridge.up, tube), bridge.skin(ends[1].clone().lerp(bridge.mid, 0.5)).addScaledVector(bridge.up, tube), ends[1]]
      : [ends[0], ends[0].clone().lerp(ends[1], 0.5).add(new V3(0, r0 * 0.3, r0 * 0.2)), ends[1]];
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, tube, 8), white));
    return g;
  },

  /**
   * Spot the difference's prize (src/prizes.js): big round spectacles for looking closely, much bigger than the ladder's
   * glasses: thick purple rims round lenses a third wider, each with a bright glint, sitting a little low on the snout as
   * reading glasses do (so the frame never rises over the top of the head: check-outfits), the bridge over the snout.
   */
  spectacles(model) {
    const g = new THREE.Group(), eyes = model.built.eyes, r0 = eyes[0].r;
    const frame = M(0x7a3fd8, { roughness: 0.3 }), lens = M(0xdff2ff, { roughness: 0.05, transparent: true, opacity: 0.28 }), glint = M(0xffffff, { roughness: 0.2, transparent: true, opacity: 0.85 });
    const bridge = glassesBridge(model.built), ends = [];
    for (const e of eyes) {
      const r = e.r * 1.6, grp = eyeGroup(e, 0.7);
      grp.translateY(-e.r * 0.34); // (low on the snout: the eye still in the lens's upper middle)
      grp.add(mesh(new THREE.TorusGeometry(r, r * 0.17, 10, 30), frame));
      grp.add(mesh(new THREE.CircleGeometry(r, 30), lens));
      grp.add(mesh(new THREE.TorusGeometry(r * 0.62, r * 0.07, 6, 16, Math.PI * 0.45), glint, [0, 0, r * 0.02], [0, 0, Math.PI * 0.55])); // the glint: a bright arc in the upper corner
      g.add(grp);
      if (bridge) { const to = bridge.mid.clone().sub(grp.position), dn = e.dir; to.addScaledVector(dn, -to.dot(dn)).normalize(); ends.push(grp.position.clone().addScaledVector(to, r * 1.05)); }
      else ends.push(grp.position.clone().add(new V3(-e.side * r, 0, 0)));
    }
    const tube = r0 * 0.24; // the bridge, as the glasses' lies over the snout
    const pts = bridge
      ? [ends[0], bridge.skin(ends[0].clone().lerp(bridge.mid, 0.5)).addScaledVector(bridge.up, tube * 2), bridge.mid.clone().addScaledVector(bridge.up, tube * 2), bridge.skin(ends[1].clone().lerp(bridge.mid, 0.5)).addScaledVector(bridge.up, tube * 2), ends[1]]
      : [ends[0], ends[0].clone().lerp(ends[1], 0.5).add(new V3(0, r0 * 0.5, r0 * 0.2)), ends[1]];
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, tube, 8), frame));
    return g;
  },

  /**
   * Who is it's prize (src/prizes.js): a detective's magnifying glass held up in front of one eye: a big round lens in a
   * thick black rim with a glint, a gold collar and a wooden handle going down from it. One eye only (the right one, as
   * the snorkel), a little low, so the rim never rises over the top of the head (check-outfits).
   */
  magnifier(model) {
    const g = new THREE.Group(), eyes = model.built.eyes, e = eyes.find((x) => x.side === 1) ?? eyes[0];
    const rim = M(0x26262e, { roughness: 0.35 }), lens = M(0xcfeaff, { roughness: 0.05, transparent: true, opacity: 0.3 }), glint = M(0xffffff, { roughness: 0.2, transparent: true, opacity: 0.85 });
    const wood = M(0xa8642e, { roughness: 0.6 }), gold = M(0xffc928, { metalness: 0.55, roughness: 0.3 });
    const r = e.r * 1.55, grp = eyeGroup(e, 1.0);
    grp.translateY(-e.r * 0.3);
    grp.add(mesh(new THREE.TorusGeometry(r, r * 0.17, 10, 30), rim));
    grp.add(mesh(new THREE.CircleGeometry(r, 30), lens));
    grp.add(mesh(new THREE.TorusGeometry(r * 0.64, r * 0.07, 6, 16, Math.PI * 0.45), glint, [0, 0, r * 0.02], [0, 0, Math.PI * 0.55]));
    // the handle: from the bottom of the rim, down and a little out to the front of the face
    const h = new THREE.Group();
    h.position.set(0, -r * 1.1, 0);
    h.rotation.z = e.side >= 0 ? 0.3 : -0.3; // (down, and a little towards the snout)
    h.add(mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.2, r * 0.28, 12), gold, [0, -r * 0.1, 0]));
    h.add(mesh(new THREE.CylinderGeometry(r * 0.15, r * 0.19, r * 1.3, 12), wood, [0, -r * 0.85, 0]));
    h.add(mesh(new THREE.SphereGeometry(r * 0.19, 12, 8), wood, [0, -r * 1.5, 0]));
    grp.add(h);
    g.add(grp);
    return g;
  },

  /** A diving mask (a chunky yellow frame, blue glass) and a bright orange snorkel up beside the head; now and then it blows bubbles out of it (emotes.js `blub`). */
  snorkel(model) {
    const g = new THREE.Group(), F = faceFrame(model);
    const frame = M(0xffd21f, { roughness: 0.4 }), glass = M(0x5fc8ff, { roughness: 0.1, transparent: true, opacity: 0.45 }), tube = M(0xff7a1f, { roughness: 0.45 }), tip = M(0x7cf03a, { roughness: 0.4 });
    const r0 = F.eyes[0].r, tops = [];
    for (const e of F.eyes) {
      const r = e.r * 1.7, grp = eyeGroup(e, 0.8);
      grp.add(mesh(new THREE.TorusGeometry(r, r * 0.26, 10, 26), frame, [0, 0, 0], [0, 0, 0], [1.18, 0.92, 1]));
      grp.add(mesh(new THREE.CircleGeometry(r, 26), glass, [0, 0, 0], [0, 0, 0], [1.18, 0.92, 1]));
      g.add(grp);
      tops.push(grp.position.clone().addScaledVector(F.up, r * 0.85));
    }
    const mid = tops[0].clone().lerp(tops[1], 0.5).addScaledVector(F.up, F.span * 0.45 + r0 * 0.4); // the strap over the top
    g.add(mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(tops[0], mid, tops[1]), 12, r0 * 0.32, 8), frame));
    // the snorkel: from low behind the mask, back and up past the top of the head
    const e = F.eyes.find((x) => x.side === 1) ?? F.eyes[0], out = e.dir.clone(), c = e.pos.clone().addScaledVector(e.dir, e.r * 0.8), R = r0 * 1.7;
    const at = (f, u, o) => c.clone().addScaledVector(F.fwd, f).addScaledVector(F.up, u).addScaledVector(out, o);
    const H = F.top + F.span * 0.9 + R;
    const pts = [at(-R * 0.55, -R * 1.05, R * 0.45), at(-R * 1.05, -R * 0.75, R * 0.8), at(-R * 1.25, H * 0.35, R * 0.85), at(-R * 1.2, H, R * 0.6)];
    const path = new THREE.CatmullRomCurve3(pts);
    g.add(mesh(new THREE.TubeGeometry(path, 30, R * 0.24, 10), tube));
    g.add(mesh(new THREE.SphereGeometry(R * 0.3, 12, 8), tube, pts[0].toArray())); // (a round end low behind the mask)
    const end = path.getPointAt(1), dir = path.getTangentAt(1);
    const cap = mesh(new THREE.CylinderGeometry(R * 0.36, R * 0.3, R * 0.6, 12), tip, end.toArray());
    cap.quaternion.setFromUnitVectors(new V3(0, 1, 0), dir);
    cap.userData.blow = true; // (the bubbles come out here)
    g.add(cap);
    g.add(mesh(new THREE.BoxGeometry(R * 0.5, R * 0.35, R * 0.35), frame, at(-R * 1.15, 0, R * 0.55).toArray())); // the clip on the mask's strap
    return g;
  },
};

/**
 * Glasses: a lens round each eye and a bridge between them. The bridge goes **in front**, over the top of the snout
 * just ahead of the eyes, lying on the skin, as glasses sit on a nose (#129: it used to arch high over the top of the
 * skull, and on a baby T. rex, whose big eyes sit on the sides of a big head, the pair read as headphones). Without a
 * built head to lie on (the pocket's picture) the bridge arches over the top as before.
 */
const LENS_R = 1.32, LENS_OUT = 0.62; // (a lens's radius and how far out of the eye it sits, in eye radii)
function buildGlasses(model, kind) {
  if (FACE[kind]) return FACE[kind](model);
  const G = GLASSES[kind] ?? GLASSES.glasses;
  const g = new THREE.Group();
  const eyes = model.built.eyes;
  const frame = M(G.frame, { roughness: 0.35 });
  const lens = G.tint ? M(G.tint, { roughness: 0.15, transparent: true, opacity: G.opacity ?? 0.82 }) : M(0xcfeaff, { roughness: 0.1, transparent: true, opacity: 0.25 });
  const star = G.shape === 'star', heart = G.shape === 'heart';
  const bridge = glassesBridge(model.built);
  const tops = [], ends = [];
  for (const e of eyes) {
    const r = e.r * LENS_R;
    const grp = new THREE.Group();
    grp.position.copy(e.pos).addScaledVector(e.dir, e.r * LENS_OUT);
    grp.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(e.dir, new V3(), new V3(0, 1, 0)));
    if (heart) {
      const pts = heartPoints(r * 1.12);
      const curve = new THREE.CatmullRomCurve3(pts.map((q) => new V3(q.x, q.y, 0)), true);
      grp.add(mesh(new THREE.TubeGeometry(curve, 40, r * 0.17, 6, true), frame));
      grp.add(mesh(new THREE.ShapeGeometry(new THREE.Shape(pts), 2), lens));
    } else {
      grp.add(mesh(new THREE.TorusGeometry(r, r * 0.16, 8, star ? 5 : 22), frame, [0, 0, 0], [0, 0, star ? Math.PI / 10 : 0]));
      grp.add(mesh(new THREE.CircleGeometry(r, star ? 5 : 22), lens, [0, 0, 0], [0, 0, star ? Math.PI / 10 : 0]));
    }
    g.add(grp);
    tops.push(grp.position.clone().add(new V3(0, r * 0.9, 0)));
    if (bridge) { // (where the frame is nearest the bridge's middle: the lens's inner front edge)
      const to = bridge.mid.clone().sub(grp.position), n = e.dir;
      to.addScaledVector(n, -to.dot(n)).normalize();
      ends.push(grp.position.clone().addScaledVector(to, r * (heart ? 0.95 : 1)));
    }
  }
  const tube = eyes[0].r * 0.2;
  if (bridge) { // over the snout in front of the eyes, a little above the skin all the way
    const lift = (p) => bridge.skin(p).addScaledVector(bridge.up, tube * 2);
    const pts = [ends[0], lift(ends[0].clone().lerp(bridge.mid, 0.5)), bridge.mid.clone().addScaledVector(bridge.up, tube * 2), lift(ends[1].clone().lerp(bridge.mid, 0.5)), ends[1]];
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, tube, 6), frame));
  } else { // (the pocket's picture: over the top of the head)
    const mid = tops[0].clone().lerp(tops[1], 0.5);
    mid.y += Math.abs(tops[0].x - tops[1].x) * 0.38 + eyes[0].r * 0.4;
    g.add(mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(tops[0], mid, tops[1]), 10, tube, 6), frame));
  }
  return g;
}

/**
 * Where the glasses' bridge lies (head bone space): `mid`, on the top of the snout a little in front of the eyes, and
 * `skin(p)`: the point p lifted along the head's up onto the top of the skull there (never lowered). Null without a
 * built head (the pocket's picture).
 */
function glassesBridge(built) {
  const A = built.anchors;
  if (!A?.hatAt || !A.hat) return null;
  const up = A.hat.up.clone().normalize(), fwd = A.hat.fwd.clone().normalize();
  const eyeT = A.hat.eyeT, len = A.hat.len, e = built.eyes;
  const c = e[0].pos.clone().lerp(e[1].pos, 0.5);
  const at = (t) => A.hatAt(Math.min(0.95, t));
  // the head's section at t is round-topped: its top (or a crest's) over the head's axis, lower towards the sides
  const skinUp = (p) => {
    const t = eyeT + p.clone().sub(c).dot(fwd) / len, h = at(t), top = Math.max(h.top, h.y / 0.92), side = Math.min(1, Math.abs(p.x) / Math.max(1e-6, h.w));
    const axis = h.pos.clone().addScaledVector(up, -h.y);
    return axis.sub(p).dot(up) + top * Math.sqrt(1 - side * side);
  };
  const skin = (p) => p.clone().addScaledVector(up, Math.max(0, skinUp(p))); // (never lower than the straight line)
  const m = c.clone().addScaledVector(fwd, e[0].r * (LENS_R + 0.3)); // (the middle: ahead of the eyes by about a lens, where a nose would carry it)
  m.x = 0;
  const mid = m.addScaledVector(up, skinUp(m));
  return { mid, up, skin };
}

/**
 * How high the frame of a pair of glasses rises over the top of the skull at the eyes, in eye radii (rest pose):
 * glasses lie on the face, and a frame that arches over the top of the head reads as headphones (#129: on a baby
 * T. rex, whose big eyes sit on the sides of a big head, the bridge arched 1.25 eye radii over the skull).
 * For tools/check-outfits.mjs. (Not for the snorkel: its strap and tube are meant to go over the top.)
 */
export function glassesRise(built, id) {
  const A = built.anchors, h = A.hatAt(A.hat.eyeT), up = A.hat.up.clone().normalize();
  const top = h.pos.clone().addScaledVector(up, Math.max(h.top, h.y / 0.92) - h.y); // (the skull, or a crest or dome, at the eyes)
  const g = buildGlasses({ built }, id), v = new V3();
  g.updateMatrixWorld(true);
  let rise = -Infinity;
  g.traverse((m) => {
    if (!m.isMesh) return;
    const P = m.geometry.attributes.position;
    for (let i = 0; i < P.count; i++) rise = Math.max(rise, v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).sub(top).dot(up));
  });
  g.traverse((m) => m.geometry?.dispose());
  return rise / built.eyes[0].r;
}

/** Catalogue: id → { slot } (the UI order follows this list). */
export const OUTFITS = {
  party: { slot: 'hat' }, cowboy: { slot: 'hat' }, crown: { slot: 'hat' }, tophat: { slot: 'hat' },
  cap: { slot: 'hat' }, flower: { slot: 'hat' }, propeller: { slot: 'hat' }, pirate: { slot: 'hat' },
  chef: { slot: 'hat' }, viking: { slot: 'hat' },
  glasses: { slot: 'eyes' }, shades: { slot: 'eyes' }, stars: { slot: 'eyes' }, hearts: { slot: 'eyes' },
  bow: { slot: 'neck' }, scarf: { slot: 'neck' }, medal: { slot: 'neck' }, binocs: { slot: 'neck' }, flowers: { slot: 'neck' },
  cape: { slot: 'neck' }, wings: { slot: 'neck' }, // (they hang from the neck and lie on the back)
  wizard: { slot: 'hat' }, bellcollar: { slot: 'neck' }, bunnyears: { slot: 'hat' }, headphones: { slot: 'hat', fitted: true }, bowtie: { slot: 'neck' },
  beanie: { slot: 'hat' }, snorkel: { slot: 'eyes' }, firehelmet: { slot: 'hat' }, sombrero: { slot: 'hat', min: 0.085, iconTilt: 0.75 }, swimring: { slot: 'neck', fat: true }, unicorn: { slot: 'hat', brow: true }, // (third block)
  santahat: { slot: 'hat' }, chickhat: { slot: 'hat' }, // (holiday gifts, src/holidays.js)
  newyearhat: { slot: 'hat' }, jesterhat: { slot: 'hat' }, heartboppers: { slot: 'hat' }, orangecrown: { slot: 'hat' }, panhat: { slot: 'hat' },
  fancyhat: { slot: 'hat', iconTilt: 0.6 }, mitre: { slot: 'hat' }, tie: { slot: 'neck' }, // (Dutch holidays)
  duckhat: { slot: 'hat' }, mask: { slot: 'eyes' }, balloon: { slot: 'neck' }, umbrellahat: { slot: 'hat', min: 0.085 }, clownnose: { slot: 'eyes' }, // (the longer ladder, December 2026)
  backpack: { slot: 'neck' }, toadstool: { slot: 'hat' }, moustache: { slot: 'eyes' }, fairylights: { slot: 'neck' }, hardhat: { slot: 'hat' }, // (the longer ladder's second wave)
  skigoggles: { slot: 'eyes' }, tutu: { slot: 'neck' }, knight: { slot: 'hat' }, // (the third wave, rungs 85–90)
  xocrown: { slot: 'hat' }, starmedal: { slot: 'neck' }, magnifier: { slot: 'eyes' }, spectacles: { slot: 'eyes' }, // (the games' prizes, src/prizes.js)
};
export const OUTFIT_IDS = Object.keys(OUTFITS);
export const NECK_IDS = Object.keys(NECK); // (the ring-like neck pieces; the cape and the wings fit themselves to the body)
export const STARTER_OUTFITS = ['party', 'glasses', 'bow'];

// ------------------------------------------------ fitting: out of horns, frills and plates (UX review, December 2026)
// Hats and neck wear are placed by their anchor (build.js), then checked against the dinosaur's own hard
// parts (fit.js): a Triceratops's brow horns went through every hat and its frill through the swim ring, an
// Ankylosaurus's cheek horns through the ring, a Stegosaurus's first plate through the sombrero's brim. The
// fit slides the piece along the skull (between the brow horns and the frill) or along the neck, makes a ring
// a little looser, and only then makes it smaller; it takes the best spot nothing pokes through. No numbers per
// species: a new species fits by itself (tools/check-outfits.mjs checks every piece on every species and stage).

/**
 * A hat is never smaller than HAT_MIN × the dinosaur's length (in hat units, the hat is ~1 unit wide), nor
 * more than HAT_GROW × what its head alone would give: on a grown Brachiosaurus, Stegosaurus or Spinosaurus
 * (tiny heads on big bodies) a hat sized by the head was coin-sized at game size. OUTFITS[id].min overrides
 * HAT_MIN (the sombrero is meant to be huge).
 */
const HAT_MIN = 0.065, HAT_GROW = 1.8;
const hatShapes = new Map();
const hatShape = (id) => hatShapes.get(id) ?? hatShapes.set(id, pieceShape(HATS[id](), 'y', 0)).get(id);
const HAT_DT = [0, -0.03, 0.03, -0.06, 0.06, -0.09, 0.09, -0.12, 0.12, -0.15, -0.18, -0.21, -0.24, -0.28]; // along the skull, in head lengths
const HAT_K = [1, 0.92, 0.84, 0.76, 0.68, 0.6, 0.52, 0.45, 0.38, 0.32];
const HAT_LIFT = [0, 0.05, 0.1, 0.15, 0.2, 0.3]; // off the skull, in hat units (of the size it wants); up to head.hatLift (0.1)
const HAT_TILT = [0, 0.3, 0.6, -0.3]; // pushed back (radians): a brim tipped back lies along a Triceratops's brow horns, against its frill; tipped forward it clears a Stegosaurus's first plate
// a hat whose clean fit is smaller than HAT_SMALL of the size it wants is a crumb: it perches, or keeps HAT_VIS of its
// size and may touch a horn (visibleHat); HAT_SINK: how far a perched hat sits down over the rim (hat units)
const HAT_SMALL = 0.65, HAT_VIS = 0.7, HAT_SINK = 0.12;
const headPos = (built, a) => new V3().copy(built.bones[a.bone].pos).add(a.pos);
/** The hard points within r of the hat's spot (the fit tries hundreds of placements: only these can matter). */
function nearHead(built, a, r) {
  const all = hardPoints(built), o = headPos(built, a), out = [];
  for (let i = 0; i < all.length; i += 3) if ((all[i] - o.x) ** 2 + (all[i + 1] - o.y) ** 2 + (all[i + 2] - o.z) ** 2 < r * r) out.push(all[i], all[i + 1], all[i + 2]);
  return out;
}

// Every dinosaur of one species and stage has the same shape (the seed only paints it), so a fit is worked out once
// per species, stage and piece (tens of milliseconds for a horned head) and shared.
const fits = new Map();
const fitCache = (built) => {
  const key = `${built.dims.length.toFixed(5)}|${built.dims.headLen.toFixed(5)}|${built.dims.height.toFixed(5)}`;
  return fits.get(key) ?? fits.set(key, {}).get(key);
};

/** Where a hat sits on this dinosaur and how big it is: { a (its anchor), k (its scale), want, clash }. Cached. */
export function fitHat(built, id) {
  const cache = fitCache(built);
  if (cache[id]) return cache[id];
  const a0 = built.anchors.hat, k0 = a0.size * 1.15;
  const fitted = !!OUTFITS[id]?.fitted; // (a fitted hat hugs the head: it keeps its size and may only slide, not float, tip or shrink much)
  const want = fitted ? k0 : Math.min(Math.max(k0, (OUTFITS[id]?.min ?? HAT_MIN) * built.dims.length), k0 * HAT_GROW);
  const shape = hatShape(id), pts = nearHead(built, a0, (Math.hypot(shape.rMax, shape.h1) + 0.3) * want + 0.3 * a0.len);
  // try the spots in the order of the best score they could give (the full size there): stop when none can beat the best
  const spots = [];
  const K = fitted ? HAT_K.slice(0, 3) : HAT_K;
  for (const dt of fitted ? HAT_DT.slice(0, 5) : HAT_DT) for (const lift of fitted ? [0] : HAT_LIFT.filter((l) => l <= (a0.maxLift ?? 0.1) + 1e-6)) for (const tilt of fitted ? [0] : HAT_TILT) spots.push({ dt, lift, tilt, top: 1 - 1.5 * Math.abs(dt) - 1.5 * lift - 0.5 * Math.abs(tilt) });
  spots.sort((p, q) => q.top - p.top);
  let best = null;
  for (const { dt, lift, tilt, top } of spots) {
    if (best && best.clash === 0 && top <= best.score) break;
    const t = a0.t + dt;
    if (t < 0.04 || (dt > 0 && t > Math.max(a0.t, a0.eyeT + 0.03))) continue; // not off the back of the skull, not down over the eyes
    const a = built.anchors.hatAt(t), right = new V3().crossVectors(a.up, a.fwd).normalize();
    const up = a.up.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(a.fwd, -Math.sin(tilt)), fwd = a.fwd.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(a.up, Math.sin(tilt));
    // (lifted a little off the skull it can wedge between the brow horns and the frill)
    const sh = fitted ? pieceShape(HATS[id](headFit(built, a, want)), 'y', 0) : shape; // (the headphones hug this head)
    const at = (f) => { const k = want * f; return { k, clash: countClashes(sh, pts, headPos(built, a).addScaledVector(a.up, lift * want), right, up, fwd, k, 0.03) }; };
    let lo = K.length - 1, r = at(K[lo]);
    if (r.clash === 0) { // the biggest that fits here (a binary search: smaller nearly always clashes less)
      let hi = 0;
      while (lo > hi) { const mid = (lo + hi) >> 1, q = at(K[mid]); if (q.clash === 0) { lo = mid; r = q; } else hi = mid + 1; }
    }
    const score = top - (1 - K[lo]) - r.clash * 0.01;
    if (!best || (r.clash === 0 && best.clash > 0) || ((r.clash === 0) === (best.clash === 0) && score > best.score)) best = { a, k: r.k, k0, lift, up, fwd, tilt, want, clash: r.clash, score, dt };
  }
  if (fitted && best.clash) best = { ...best, a: a0, k: k0, lift: 0, up: a0.up, fwd: a0.fwd, tilt: 0, dt: 0 }; // (nowhere clean: where it always sat)
  const perch = a0.perch && !OUTFITS[id]?.brow ? a0.perch : null; // (a horn belongs on the brow)
  if (!fitted && best.k < (perch ? HAT_VIS : HAT_SMALL) * want) best = visibleHat(built, a0, shape, pts, want, k0, spots, perch) ?? best;
  return (cache[id] = best);
}

/**
 * Visible beats perfectly clear (owner, after the first fix): a hat he chose must be seen from across the room, and
 * one shrunk to fit between a Triceratops's brow horns and its frill was a crumb. When the clean fit is smaller than
 * HAT_SMALL of the size the hat wants, it perches on top of the species' `head.hatPerch` parts (a hat on the crest of
 * the frill reads funny and clear; there already below HAT_VIS; never a `brow` piece: the unicorn horn), or else it keeps at least HAT_VIS of its size where the least pokes through
 * it (a brim may touch a horn or a plate). Null: nothing better.
 */
function visibleHat(built, a0, shape, pts, want, k0, spots, perch) {
  if (perch) {
    const T = hardTop(built, perch, a0.up, 0.08 * a0.len);
    if (T) {
      const o = headPos(built, a0), up = T.clone().sub(o).normalize().lerp(a0.up, 0.5).normalize();
      const fwd = a0.fwd.clone().addScaledVector(up, -a0.fwd.dot(up)).normalize();
      const sink = HAT_SINK * want; // (it sits over the rim, as a hat sits on a head: not balanced on a point)
      const a = { ...a0, pos: T.clone().sub(built.bones[a0.bone].pos).addScaledVector(up, -sink), up, fwd };
      return { a, k: want, k0, lift: 0, up, fwd, tilt: 0, want, clash: 0, score: 0, dt: 0, perch: true };
    }
  }
  let best = null;
  for (const { dt, lift, tilt, top } of spots) {
    const t = a0.t + dt;
    if (t < 0.04 || (dt > 0 && t > Math.max(a0.t, a0.eyeT + 0.03))) continue;
    const a = built.anchors.hatAt(t), right = new V3().crossVectors(a.up, a.fwd).normalize();
    const up = a.up.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(a.fwd, -Math.sin(tilt)), fwd = a.fwd.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(a.up, Math.sin(tilt));
    const o = headPos(built, a).addScaledVector(a.up, lift * want);
    for (const f of HAT_K) {
      if (f < HAT_VIS - 1e-6) break;
      const clash = countClashes(shape, pts, o, right, up, fwd, want * f, 0.03);
      const score = top - (1 - f) - clash * 0.02;
      if (!best || score > best.score) best = { a, k: want * f, k0, lift, up, fwd, tilt, want, clash, score, dt, touch: true };
    }
  }
  return best;
}

/**
 * Where a neck piece sits on this dinosaur: { a (its anchor), clash }. Thin pieces (a scarf, a bow) sit at the
 * species' spec.scarfAt and may lie over low scutes or tuck under a frill; a fat one (OUTFITS[id].fat: the swim
 * ring) sits at spec.ringAt (default the same spot), spec.ringGrow times looser round the neck: on a Triceratops
 * the frill covers the whole neck, so the ring goes round its chest behind the frill (ringAt < 0 is behind the
 * chest, on the body); on an Ankylosaurus it sits further back, clear of the cheek horns. `clash` counts hard
 * points that stand out of the skin through the piece (tools/check-outfits.mjs). Cached.
 * **Seen beats the species' spot** (#129): a baby's head is half as big again and its neck shorter, so on a baby
 * T. rex the head and the throat swallowed the neck at scarfAt: the bow and the binoculars were worn and nowhere to
 * be seen. Where the band or what hangs on it is under the skin (neckPeek), the piece slides down the neck towards
 * the chest, NECK_STEP at a time, to the first spot where it shows and pokes through no more than it did; nowhere:
 * the spot where most of it shows. (Only along the neck: a ring round the skull or the body stays where it is.)
 */
const NECK_STEP = 0.06, NECK_SLIDE = 0.6, NECK_LOW = 0.1;
/**
 * **A bib on a frilled one** (#145): a Triceratops's frill covers its short neck (a baby's most of all: its head is
 * big), so a bow or a bell there was a sliver under the frill. On a species with a frill (or a spec.bibAt) a thin
 * piece hangs from the throat instead, in front of the frill like a bib: its band is only the arc under the throat
 * (round the head at BIB_T of its length from the back, between the frill and the brow horns), upright, so what hangs
 * on it hangs straight down. The fat swim ring keeps its ringAt.
 */
const BIB_T = 0.27;
const bibAt = (spec) => spec?.bibAt ?? ((spec?.extras ?? []).some((e) => e.type === 'frill') ? BIB_T : null);
function bibSection(built, t) {
  const h = built.anchors.neckAt(1 + t), hf = h.tan.clone().normalize(), k = 1 / Math.max(0.5, Math.hypot(hf.z, hf.x)); // (a cut straight down through a sloping head is taller than one across it)
  return { ...h, ht: h.ht * k, hb: h.hb * k, tan: new V3(0, 0, 1), bib: true };
}
export function fitNeck(built, id, spec = built.spec) {
  const cache = fitCache(built);
  if (cache[id]) return cache[id];
  const fat = !!OUTFITS[id]?.fat, a0 = built.anchors.neck, grow = spec?.neckGrow?.[id];
  const bib = fat ? null : bibAt(spec);
  if (bib != null) { // (no slide: the throat is the spot)
    const a = { ...bibSection(built, bib), ...(grow ? { grow } : {}) };
    return (cache[id] = { a, clash: neckClash(built, id, a), f: 1 + bib, g: 1, fat, seen: neckPeek(built, id, a).score, slid: 0, bib: true });
  }
  const f0 = fat ? spec?.ringAt ?? a0.f : a0.f, g = fat ? spec?.ringGrow ?? 1 : 1;
  const fs = [f0];
  if (f0 > 0 && f0 <= 1) for (let f = f0 - NECK_STEP; f >= Math.max(NECK_LOW, f0 - NECK_SLIDE) - 1e-6; f -= NECK_STEP) fs.push(f);
  let best = null, clash0 = null;
  for (const f of fs) {
    const a0f = neckAt(built, f, g), a = grow ? { ...a0f, grow } : a0f, peek = neckPeek(built, id, a);
    if (best && peek.score <= best.peek.score) continue; // (no better seen than a spot nearer the species' own)
    const clash = neckClash(built, id, a);
    clash0 ??= clash;
    if (clash > clash0) continue;
    best = { a, clash, f, g, fat, peek };
    if (peek.ok) break;
  }
  const { peek, ...fit } = best;
  return (cache[id] = { ...fit, seen: peek.score, slid: +(f0 - fit.f).toFixed(2) });
}
/** Hard points standing out of the skin through the piece made for the neck section a (see fitNeck). */
function neckClash(built, id, a) {
  const piece = NECK[id](a), ps = pieceSize(a);
  const { o, right, up, tan } = neckPlace(built, a, piece);
  const skin = { w: a.w, ht: a.ht, hb: a.hb, cy: piece.userData.centreY ?? 0, tol: ps * 0.25 };
  const clash = countClashes(pieceShape(piece, 'z', Infinity, ps * 0.15), hardPoints(built), o, right, up, tan, 1, ps * 0.1, skin);
  piece.traverse((m) => m.geometry?.dispose());
  return clash;
}
/**
 * A quick look (a few rays, no piece built: the fit tries many spots) whether a neck piece made for the section a
 * would show: eight points round the band and, for a thin piece, eight where the bow, the medal or the binoculars
 * hang under the throat (the binoculars' two ends too).
 * { ok: the band mostly and the hanging part wholly outside the skin, score: how much of it is }.
 * tools/check-outfits.mjs checks the piece itself afterwards (neckShows).
 */
function neckPeek(built, id, a) {
  const skin = skinTris(built), s = pieceSize(a), cy = (a.ht - a.hb) / 2, ry = (a.ht + a.hb) / 2;
  const { o, right, up, tan } = neckPlace(built, a, { userData: { centreY: cy } });
  const w = new V3(), d = new V3();
  const out = (x, y, z) => { // (x, y, z) in the piece's frame: from the band's centre (the pieces' own origin)
    w.copy(o).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(tan, z);
    d.copy(right).multiplyScalar(x).addScaledVector(up, y);
    if (d.lengthSq() < 1e-12) d.copy(up);
    d.normalize();
    return underSkin(skin, w.x, w.y, w.z, d.x, d.y, d.z) ? 0 : 1;
  };
  let band = 0, hang = 0;
  for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2; band += out(Math.cos(t) * (a.w + s * 0.1), Math.sin(t) * (ry + s * 0.1), 0); }
  // (where NECK's pieces hang things: below -a.hb, a little forward; and the binoculars' length along the neck)
  // (every thin piece looks there, the flowers too: then all of them sit at the same spot of the neck)
  const hangs = !OUTFITS[id]?.fat ? [[0, 0.35, 0.2], [0, 0.7, 0.2], [0.35, 0.5, 0.2], [-0.35, 0.5, 0.2], [0.3, 0.55, -0.15], [-0.3, 0.55, -0.15], [0.3, 0.55, 0.62], [-0.3, 0.55, 0.62]] : [];
  for (const [x, y, z] of hangs) hang += out(x * s, -a.hb - y * s, z * s);
  band /= 8; hang = hangs.length ? hang / hangs.length : 1;
  return { ok: band >= 0.6 && hang >= 1, score: +(band + hang * 2).toFixed(3) };
}
/**
 * How much of a neck piece shows: { ring, rest } = the share of the band round the neck and of what hangs on it (the
 * bow, the medal, the binoculars …) that is outside the skin (rest pose). A piece placed where the neck runs inside a
 * big baby head or a chest is a piece he chose and cannot see (#129). `a`: the neck section it is made for.
 */
export function neckShows(built, id, a) {
  const piece = NECK[id](a);
  const { o, right, up, tan } = neckPlace(built, a, piece);
  piece.updateMatrixWorld(true);
  const R = Math.max(a.w, a.ht, a.hb), cy = piece.userData.centreY ?? 0;
  const skin = skinNear(built, o, R * 4 + (a.head ?? 1) * 0.8);
  const count = { ring: [0, 0], rest: [0, 0] }, v = new V3(), w = new V3(), d = new V3();
  piece.traverse((m) => {
    if (!m.isMesh) return;
    const P = m.geometry.attributes.position, step = Math.max(1, Math.floor(P.count / 30)), c = count[m.userData.ring ? 'ring' : 'rest'];
    for (let i = 0; i < P.count; i += step) {
      v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); // (in the piece's frame: x sideways, y the back of the neck, z along it)
      w.copy(o).addScaledVector(right, v.x).addScaledVector(up, v.y).addScaledVector(tan, v.z);
      d.copy(right).multiplyScalar(v.x).addScaledVector(up, v.y + cy); // straight out from the neck's middle
      if (d.lengthSq() < 1e-12) d.copy(up);
      d.normalize();
      // under the skin only if both ways out say so (a point in a fold between the head and the chest is outside)
      const under = underSkin(skin, w.x, w.y, w.z, d.x, d.y, d.z) && underSkin(skin, w.x, w.y, w.z, tan.x, tan.y, tan.z);
      c[0]++; if (!under) c[1]++;
    }
  });
  piece.traverse((m) => m.geometry?.dispose());
  return { ring: count.ring[0] ? count.ring[1] / count.ring[0] : 1, rest: count.rest[0] ? count.rest[1] / count.rest[0] : 1 };
}
const neckAt = (built, f, g = 1) => { const a = built.anchors.neckAt(f); return g === 1 ? a : { ...a, w: a.w * g, ht: a.ht * g, hb: a.hb * g }; };
/** A neck piece's frame: the ring's plane ⟂ the neck, its +Y the back of the neck; origin and axes in model space (rest). */
function neckPlace(built, a, piece) {
  const tan = a.tan.clone().normalize(), right = new V3(1, 0, 0), up = new V3().crossVectors(tan, right).normalize();
  const local = a.pos.clone().addScaledVector(up, piece.userData.centreY ?? 0);
  return { local, o: local.clone().add(built.bones[a.bone].pos), right, up, tan };
}

/**
 * Which way the balloon's string leans (#159: on a Brachiosaurus the head sits right over the knot, and seen from the
 * front the string went straight up through the head and the hat on it). Rest pose, model space: K is the knot, L the
 * string, R the balloon; `hatPts` the worn hat's points. Returns { back, out } (radians: towards the tail, and outwards
 * to the knot's side), the least lean (0 … LEAN_MAX each) at which the string keeps a gap from every point of the head
 * (the parts that are not the body or a limb: skull, cheeks, eyes, crests, horns, frill) and of the hat at the same
 * height, and the balloon its radius more. Where the head sits over the knot (its chin no lower than 0.15 head lengths
 * under it: the Brachiosaurus, the upright Therizinosaurus, a grown Velociraptor or Dilophosaurus) it must also clear
 * them seen from the front, where behind the head reads as through it: there leaning out is what helps. Where no lean is clear, it stays straight up (a frill
 * beside the knot is not cleared by leaning). `over` and `clear` say which (tools/check-outfits.mjs: a head over the
 * knot must be cleared). model.js turns the string that way (userData.float).
 */
const LEAN_MAX = 0.8, LEAN_STEP = 0.1, NOT_HEAD = new Set(['none', 'body', 'limb', 'toe', 'claw', 'plate', 'sail', 'scute']);
const _lq = new THREE.Quaternion(), _le = new THREE.Euler();
export function balloonDir(lean, sign, v = new V3()) { return v.set(0, 1, 0).applyQuaternion(_lq.setFromEuler(_le.set(-lean.back, 0, -sign * lean.out))); }
export function balloonLean(built, K, L, R, hatPts = []) {
  const mb = built.geometry.userData.mb, P = mb.pos, head = built.anchors.neck.head, gap = head * 0.12, low = K.y + head * 0.25, pts = [];
  let bot = Infinity;
  for (let i = 0; i < P.length / 3; i++) {
    const name = mb.partNames[mb.part[i]];
    if (name === 'head') bot = Math.min(bot, P[i * 3 + 1]);
    if (NOT_HEAD.has(name) || P[i * 3 + 1] < low) continue; // (not what is round the knot: the string starts there)
    pts.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
  }
  for (const p of hatPts) if (p.y >= low) pts.push(p.x, p.y, p.z);
  const over = bot > K.y - head * 0.15, sign = K.x < 0 ? -1 : 1, d = new V3(), tries = [];
  for (let b = 0; b <= LEAN_MAX + 1e-6; b += LEAN_STEP) for (let o = 0; o <= LEAN_MAX + 1e-6; o += LEAN_STEP) tries.push({ back: +b.toFixed(2), out: +o.toFixed(2) });
  tries.sort((p, q) => p.back + p.out - (q.back + q.out) || p.out - q.out);
  let best = null;
  for (const lean of tries) {
    balloonDir(lean, sign, d);
    const top = L * d.y, cx = K.x + L * d.x, cy = K.y + top, cz = K.z + L * d.z;
    let room = Infinity;
    for (let j = 0; j < pts.length && room > (best?.room ?? -Infinity); j += 3) {
      const x = pts[j], y = pts[j + 1], z = pts[j + 2], h = y - K.y;
      if (h <= top) { // (the string at that height; from the front: behind the head, it seems to go through it)
        const sx = K.x + (d.x * h) / d.y, sz = K.z + (d.z * h) / d.y;
        room = Math.min(room, Math.hypot(x - sx, z - sz) - gap);
        if (over && z >= sz) room = Math.min(room, Math.abs(x - sx) - gap);
      }
      room = Math.min(room, Math.hypot(x - cx, y - cy, over ? 0 : z - cz) - R - gap * 0.5); // (the balloon)
    }
    if (room >= 0) return { ...lean, over, clear: true };
    if (!best || room > best.room) best = { lean, room };
  }
  return over ? { ...best.lean, over, clear: false } : { back: 0, out: 0, over, clear: false }; // (over: the most room it found)
}

/** Attach the given outfit ({hat, eyes, neck}) to a model, replacing what it wore. */
export function applyOutfit(model, outfit) {
  for (const o of model.attachments ?? []) { o.parent?.remove(o); o.traverse((c) => c.geometry?.dispose()); } // (materials are shared)
  model.attachments = [];
  model.spinners = [];
  model.flappers = [];
  model.swingers = [];
  model.floaters = [];
  model.jingle = false;
  model.blower = null;
  if (!outfit) return;
  const A = model.built.anchors, hatPts = [];
  if (outfit.hat && HATS[outfit.hat]) {
    const { a, k, lift, up, fwd, want } = fitHat(model.built, outfit.hat);
    const h = HATS[outfit.hat](headFit(model.built, a, k));
    h.position.copy(a.pos).addScaledVector(a.up, lift * want);
    const right = new V3().crossVectors(up, fwd).normalize();
    h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, fwd));
    h.scale.setScalar(k);
    if (outfit.neck === 'balloon') { // (where the hat is, for the balloon's string: balloonLean)
      h.updateMatrixWorld(true);
      const o = model.built.bones[a.bone].pos;
      h.traverse((m) => { if (!m.isMesh) return; const p = m.geometry.attributes.position, st = Math.max(1, Math.floor(p.count / 60)); for (let i = 0; i < p.count; i += st) hatPts.push(new V3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).add(o)); });
    }
    model.bones[a.bone].add(h);
    model.attachments.push(h);
  }
  if (outfit.eyes && OUTFITS[outfit.eyes]?.slot === 'eyes') {
    const g = buildGlasses(model, outfit.eyes);
    model.B.head.add(g);
    model.attachments.push(g);
  }
  if (outfit.neck && NECK[outfit.neck]) {
    const { a } = fitNeck(model.built, outfit.neck, model.spec);
    const n = NECK[outfit.neck](a);
    // ring plane ⟂ neck direction; local +Y = dorsal side of the neck
    const { local, right, up, tan } = neckPlace(model.built, a, n);
    n.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, tan));
    n.position.copy(local);
    n.traverse((c) => { // the balloon's string leans back where it would go up through the head or the hat (#159)
      const kn = c.userData.knot;
      if (!kn) return;
      const p = neckPlace(model.built, a, n), K = p.o.clone().addScaledVector(p.right, c.position.x).addScaledVector(p.up, c.position.y);
      for (const f of c.children) if (f.userData.float) Object.assign(f.userData.float, balloonLean(model.built, K, kn.L, kn.R, hatPts), { sign: K.x < 0 ? -1 : 1 });
    });
    model.bones[a.bone].add(n);
    model.attachments.push(n);
  } else if (outfit.neck && BODY[outfit.neck]) model.attachments.push(...BODY[outfit.neck](model));
  for (const o of model.attachments) o.traverse((c) => {
    if (c.userData.spin) model.spinners.push(c);
    if (c.userData.flap) model.flappers.push(c);
    if (c.userData.swing) model.swingers.push(c); // (it dangles: model.js)
    if (c.userData.float) model.floaters.push(c); // (it floats straight up, a balloon on its string: model.js)
    if (c.userData.jingle) model.jingle = true; // (a bell: it rings as it walks, actor.js)
    if (c.userData.blow) model.blower = c; // (the snorkel's top: the bubbles come out there, emotes.js)
  });
}

/** Stand-alone preview object for the wardrobe thumbnails. */
export function outfitPreview(id) {
  const slot = OUTFITS[id]?.slot;
  if (slot === 'hat') { // (a flat, wide hat is tipped towards the camera: side on, the sombrero was a thin sliver)
    const h = HATS[id](), t = OUTFITS[id].iconTilt;
    if (!t) return h;
    h.rotation.x = t;
    return new THREE.Group().add(h);
  }
  if (slot === 'neck') return NECK[id] ? NECK[id]({ w: 0.3, ht: 0.3, hb: 0.3 }) : BODY_PREVIEW[id]();
  if (slot === 'eyes') {
    const fake = { built: { eyes: [1, -1].map((s) => ({ side: s, pos: new V3(s * 0.22, 0, 0), dir: new V3(s * 0.25, 0, 1).normalize(), r: 0.13 })) } };
    return buildGlasses(fake, id);
  }
  return new THREE.Group();
}
