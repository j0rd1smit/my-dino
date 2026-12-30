// Procedural skin: every dinosaur gets its own canvas-painted colour map,
// seeded from its genes, so no two hatchlings look exactly alike.
//
// Texture layout (must match the UVs written in build.js):
//   U: 0 = tail tip … U_BODY = end of neck … 1 = snout tip
//   V: 0 = belly midline … 1 = back midline (mirrored left/right)
import * as THREE from '../three.js';
import { U_BODY, DOME_V } from './build.js';
import { mulberry32 } from '../engine/rng.js';

export { mulberry32 }; // (engine/rng.js; props.js and reward.js import it from here)

const hex = (h) => '#' + h.toString(16).padStart(6, '0');

/** Shift a colour in HSL space. Used for per-individual variation. */
function tweak(h, dh, ds, dl) {
  const c = new THREE.Color(h);
  const o = {};
  c.getHSL(o, THREE.SRGBColorSpace);
  c.setHSL((o.h + dh + 1) % 1, Math.min(1, Math.max(0, o.s + ds)), Math.min(1, Math.max(0, o.l + dl)), THREE.SRGBColorSpace);
  return c.getHex(THREE.SRGBColorSpace);
}

/** Resolve the concrete colours for one individual. */
export function resolvePalette(spec, genes) {
  const rnd = mulberry32(genes.seed);
  const pals = spec.skin.palettes;
  const p = pals[Math.floor(rnd() * pals.length) % pals.length];
  // small shifts only: an individual must stay recognisably its species' signature colour
  const dh = (rnd() - 0.5) * 0.022, ds = (rnd() - 0.5) * 0.1, dl = (rnd() - 0.5) * 0.07;
  const out = {};
  for (const k of Object.keys(p)) out[k] = tweak(p[k], dh, ds, k === 'belly' ? dl * 0.4 : dl);
  out.rnd = rnd;
  return out;
}

export function makeSkinTexture(spec, genes) {
  const W = 512, Hh = 256;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = Hh;
  const g = cv.getContext('2d');
  const pal = resolvePalette(spec, genes);
  const rnd = pal.rnd;
  const S = spec.skin;

  // base: dark back → flank → pale belly
  const grad = g.createLinearGradient(0, 0, 0, Hh);
  grad.addColorStop(0, hex(pal.back));
  grad.addColorStop(S.backEnd ?? 0.28, hex(pal.base));
  grad.addColorStop(S.bellyStart ?? 0.5, hex(pal.base));
  grad.addColorStop(S.bellyEnd ?? 0.76, hex(pal.belly));
  grad.addColorStop(1, hex(pal.belly));
  g.fillStyle = grad;
  g.fillRect(0, 0, W, Hh);

  // soft mottling so large areas never look flat
  for (let i = 0; i < 260; i++) {
    const x = rnd() * W, y = rnd() * Hh, r = 4 + rnd() * 16;
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
    g.beginPath(); g.ellipse(x, y, r * 1.6, r, 0, 0, Math.PI * 2); g.fill();
  }

  const bodyW = W * U_BODY;
  const mark = hex(pal.mark);
  const pattern = S.pattern;
  g.fillStyle = mark;
  if (pattern === 'stripes') {
    const gap = S.gap ?? 26;
    for (let x = 6 + rnd() * 10; x < W * 0.9; x += gap * (0.7 + rnd() * 0.6)) {
      const tailness = 1 - Math.min(1, x / (bodyW * 0.45));
      const depth = Hh * ((S.depth ?? 0.5) + tailness * 0.25 + rnd() * 0.12);
      const w = (S.stripeW ?? 9) * (0.7 + rnd() * 0.6);
      const lean = (rnd() - 0.5) * 14;
      g.globalAlpha = 0.55 + rnd() * 0.25;
      g.beginPath();
      g.moveTo(x - w, 0);
      g.quadraticCurveTo(x - w * 0.6 + lean * 0.5, depth * 0.5, x + lean, depth);
      g.quadraticCurveTo(x + w * 0.6 + lean * 0.5, depth * 0.5, x + w, 0);
      g.closePath(); g.fill();
    }
  } else if (pattern === 'spots') {
    const n = S.count ?? 90;
    for (let i = 0; i < n; i++) {
      const y = Math.pow(rnd(), 1.5) * Hh * (S.depth ?? 0.6);
      const x = rnd() * W * 0.93;
      const r = (S.spotR ?? 7) * (0.5 + rnd()) * (1 - y / Hh * 0.6);
      g.globalAlpha = 0.45 + rnd() * 0.3;
      g.beginPath(); g.ellipse(x, y, r * 1.5, r, rnd() * 3, 0, Math.PI * 2); g.fill();
    }
  } else if (pattern === 'blotches') {
    const n = S.count ?? 16;
    for (let i = 0; i < n; i++) {
      const cx = rnd() * W * 0.92, cy = rnd() * Hh * (S.depth ?? 0.5);
      g.globalAlpha = 0.4 + rnd() * 0.25;
      for (let k = 0; k < 5; k++) {
        const r = (S.spotR ?? 13) * (0.5 + rnd() * 0.8);
        g.beginPath(); g.ellipse(cx + (rnd() - 0.5) * 30, cy + (rnd() - 0.5) * 18, r * 1.5, r, rnd() * 3, 0, Math.PI * 2); g.fill();
      }
    }
  } else if (pattern === 'bands') {
    // broad saddle bands across the back, good for long necks and tails
    const gap = S.gap ?? 46;
    for (let x = rnd() * 20; x < W * 0.9; x += gap) {
      const w = gap * (0.3 + rnd() * 0.15);
      const depth = Hh * ((S.depth ?? 0.42) + rnd() * 0.08);
      g.globalAlpha = 0.45;
      g.beginPath(); g.ellipse(x, 0, w, depth, 0, 0, Math.PI * 2); g.fill();
    }
  }
  if (S.speckle) {
    g.fillStyle = hex(S.speckleLight ? pal.belly : pal.mark);
    for (let i = 0; i < S.speckle; i++) {
      g.globalAlpha = 0.25 + rnd() * 0.3;
      g.beginPath(); g.arc(rnd() * W, rnd() * Hh * 0.75, 0.8 + rnd() * 1.8, 0, Math.PI * 2); g.fill();
    }
  }
  g.globalAlpha = 1;

  // head details (U_BODY..1). Everything is mirrored, so one dab = both sides.
  const hx = (t) => (U_BODY + (1 - U_BODY) * t) * W;
  const vy = (v) => (1 - v) * Hh;
  const H = spec.head;
  if (S.faceDark) { // darker top of the snout
    const gr = g.createLinearGradient(0, 0, 0, Hh * 0.4);
    gr.addColorStop(0, hex(pal.back)); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.globalAlpha = 0.6; g.fillRect(hx(0), 0, W - hx(0), Hh * 0.4); g.globalAlpha = 1;
  }
  if (H.beak) { // horny beak at the tip of the snout
    const gr = g.createLinearGradient(hx(H.beak.t - 0.06), 0, hx(H.beak.t + 0.04), 0);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, hex(H.beak.color ?? 0x8a7a5c));
    g.fillStyle = gr; g.fillRect(hx(H.beak.t - 0.06), 0, W, Hh);
  }
  for (const D of (spec.extras ?? []).filter((e) => e.type === 'dome')) {
    // (#111) the Pachycephalosaurus dome's bone: build.js maps the dome onto the top strip of the head as seen from above
    // (DOME_V; the skull under the dome is hidden by it). Ochre in the middle, freckled and pitted, fading into the head's
    // own pink from cap[0] to cap[1] × its radius, so the lower half of the dome is skin, not an egg sitting on the head.
    const cap = D.cap ?? [0.6, 0.88];
    const cx = hx(D.t), ax = (D.r[2] / H.len) * (1 - U_BODY) * W, by = DOME_V * Hh;
    g.save(); g.translate(cx, 0); g.scale(ax / by, 1);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, by);
    const col = hex(D.color ?? 0xc9925e);
    gr.addColorStop(0, col); gr.addColorStop(cap[0], col); gr.addColorStop(cap[1], col + '00');
    g.fillStyle = gr; g.fillRect(-by, 0, by * 2, by);
    g.restore();
    for (let i = 0; i < 46; i++) { // freckles and pits, darker and a few lighter
      const a = rnd() * Math.PI, rr = Math.sqrt(rnd()) * cap[0];
      const x = cx + Math.cos(a) * rr * ax, y = Math.sin(a) * rr * by;
      g.fillStyle = i % 4 ? hex(D.freckle ?? 0x8a5530) : 'rgba(255,236,200,1)';
      g.globalAlpha = i % 4 ? 0.25 + rnd() * 0.3 : 0.3;
      g.beginPath(); g.ellipse(x, y, 1.1 + rnd() * 1.1, 1.3 + rnd() * 1.6, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  // nostril
  const nt = H.nostril ?? { t: 0.9, v: 0.8 };
  g.fillStyle = 'rgba(20,12,10,0.85)';
  g.beginPath(); g.ellipse(hx(nt.t), vy(nt.v), 3.2, 2.2, 0, 0, Math.PI * 2); g.fill();
  // soft dark ring where the eye sits helps the eye read from far away
  const E = H.eye;
  const ev = (1 + Math.pow(Math.min(1, Math.max(0, E.y)), (H.sq ?? 2.4) / 2)) / 2;
  const er = g.createRadialGradient(hx(E.t), vy(ev), 1, hx(E.t), vy(ev), 15);
  er.addColorStop(0, 'rgba(0,0,0,0.4)'); er.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = er; g.fillRect(hx(E.t) - 16, vy(ev) - 16, 32, 32);
  // lips: slightly paler line just under the mouth cut
  if (S.accent) { // coloured throat / cheek accent
    g.fillStyle = hex(S.accent); g.globalAlpha = 0.5;
    g.beginPath(); g.ellipse(hx(0.1), vy(0.12), 26, 28, 0, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.userData.palette = pal;
  return tex;
}

let scaleBump = null;
/** Shared tiling "pebbly scales" height map (cells raised, grooves dark). */
export function getScaleBump() {
  if (scaleBump) return scaleBump;
  const N = 256, cells = 20;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d');
  const img = g.createImageData(N, N);
  const rnd = mulberry32(1234);
  const pts = [];
  for (let i = 0; i < cells * cells; i++) pts.push([rnd(), rnd(), 0.75 + rnd() * 0.25]);
  const cs = N / cells;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const cx = Math.floor(x / cs), cy = Math.floor(y / cs);
      let d1 = 1e9, d2 = 1e9, h = 1;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const gx = cx + ox, gy = cy + oy;
          const p = pts[((gy + cells) % cells) * cells + ((gx + cells) % cells)];
          const px = (gx + p[0]) * cs, py = (gy + p[1]) * cs;
          const d = Math.hypot(px - x, py - y);
          if (d < d1) { d2 = d1; d1 = d; h = p[2]; } else if (d < d2) d2 = d;
        }
      }
      let edge = Math.min(1, (d2 - d1) / (cs * 0.5));
      edge = edge * edge * (3 - 2 * edge);
      const v = Math.round(255 * (0.35 + 0.65 * edge * h));
      const o = (y * N + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = v; img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  scaleBump = new THREE.CanvasTexture(cv);
  scaleBump.wrapS = scaleBump.wrapT = THREE.RepeatWrapping;
  scaleBump.channel = 1;
  scaleBump.anisotropy = 4;
  return scaleBump;
}

const eyeTextures = new Map();
/**
 * 1-D eye texture: the eyeball's pole faces outwards, so horizontal bands in
 * the texture become concentric rings: pupil → iris → dark rim → sclera.
 */
export function getEyeTexture(irisHex) {
  if (eyeTextures.has(irisHex)) return eyeTextures.get(irisHex);
  const cv = document.createElement('canvas');
  cv.width = 4; cv.height = 256;
  const g = cv.getContext('2d');
  const iris = new THREE.Color(irisHex);
  const dark = iris.clone().multiplyScalar(0.35);
  const gr = g.createLinearGradient(0, 0, 0, 256);
  // canvas y=0 is the pole (v=1)
  gr.addColorStop(0, '#060505');
  gr.addColorStop(0.165, '#060505');
  gr.addColorStop(0.185, '#' + dark.getHexString());
  gr.addColorStop(0.24, '#' + iris.getHexString());
  gr.addColorStop(0.3, '#' + iris.getHexString());
  gr.addColorStop(0.335, '#' + dark.getHexString());
  gr.addColorStop(0.36, '#f4efe6');
  gr.addColorStop(1, '#e8dccf');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  eyeTextures.set(irisHex, tex);
  return tex;
}
