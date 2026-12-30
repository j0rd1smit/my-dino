// Icons: every button in the game is a picture. Pictures of things that exist
// in the park (food, toys, hats, dinosaurs) are rendered from the very same
// 3-D models with a tiny second renderer, so a button always shows exactly
// what will appear. Symbols (moon, megaphone…) are small inline SVGs.
import * as THREE from '../three.js';
import { makeItemMesh } from '../world/items.js';
import { outfitPreview, applyOutfit } from '../dino/outfits.js';
import { makeDecor } from '../world/decor.js';
import { DinoModel, PICTURE } from '../dino/model.js';
import { THEMES } from '../world/world.js';
import { fxTexture, starPath } from '../world/fx.js';

const V3 = THREE.Vector3;
const hex = (h) => '#' + h.toString(16).padStart(6, '0');

export class Icons {
  constructor() {
    this.cache = new Map();
    this.size = 192;
    this.renderer = null;
  }

  _init() {
    if (this.renderer) return;
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    r.setPixelRatio(1);
    r.setSize(this.size, this.size, false);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.setClearColor(0x000000, 0);
    r.domElement.addEventListener('webglcontextlost', () => { if (this.renderer === r) this.renderer = null; }); // (a new one next time)
    this.renderer = r;
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9fa8, 2.0));
    const sun = new THREE.DirectionalLight(0xffffff, 2.3);
    sun.position.set(-3, 6, 5);
    this.scene.add(sun);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    this.holder = new THREE.Group();
    this.scene.add(this.holder);
  }

  /**
   * Render any Object3D to a new square canvas, framed to fit. `pts` (world points) frames a
   * part of it instead; `trim(x0, x1, y0, y1)` may still change the frame (view space: x right, y up).
   */
  snapshot(obj, { dir = [0.55, 0.4, 1], margin = 1.08, size = this.size, pts = null, trim = null } = {}) {
    this._init();
    const out = document.createElement('canvas');
    out.width = out.height = size;
    try {
      this.holder.add(obj);
      obj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(obj);
      const c = box.getCenter(new V3());
      const cam = this.cam;
      cam.position.copy(c).addScaledVector(new V3(...dir).normalize(), 60);
      cam.up.set(0, 1, 0);
      cam.lookAt(c);
      cam.updateMatrixWorld(true);
      // fit the 8 box corners in view space (or the given world points: a part of the object)
      let mx = 1e-3, my = 1e-3, cx0 = 1e9, cx1 = -1e9, cy0 = 1e9, cy1 = -1e9;
      const p = new V3();
      for (let i = 0; i < (pts ? pts.length : 8); i++) {
        if (pts) p.copy(pts[i]); else p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
        p.applyMatrix4(cam.matrixWorldInverse);
        cx0 = Math.min(cx0, p.x); cx1 = Math.max(cx1, p.x); cy0 = Math.min(cy0, p.y); cy1 = Math.max(cy1, p.y);
      }
      if (trim) [cx0, cx1, cy0, cy1] = trim(cx0, cx1, cy0, cy1);
      mx = (cx1 - cx0) / 2; my = (cy1 - cy0) / 2;
      const half = Math.max(mx, my, 1e-3) * margin;
      const ox = (cx0 + cx1) / 2, oy = (cy0 + cy1) / 2;
      cam.left = ox - half; cam.right = ox + half; cam.top = oy + half; cam.bottom = oy - half;
      cam.updateProjectionMatrix();
      const r = this.renderer, gl = r.getContext();
      if (gl.isContextLost()) throw new Error('context lost');
      r.setRenderTarget(null); r.clear(); // (a render that silently does nothing must not leave the last picture to copy)
      r.render(this.scene, cam);
      if (gl.isContextLost()) throw new Error('context lost');
      const g = out.getContext('2d');
      g.drawImage(r.domElement, 0, 0, size, size);
      // the same pixels as the last, different picture: a stale copy (a tablet showed the plaster for the toothbrush,
      // in its tile and its pocket, for the rest of the session: play test of 27 Dec 2026)
      const d = g.getImageData(0, 0, size, size).data; let h = size, n = 0;
      for (let i = 3; i < d.length; i += 4 * 7) { h = (Math.imul(h, 31) + d[i] + d[i - 1] * 3 + d[i - 3] * 7) | 0; n += d[i] > 0; }
      if (!n || (h === this._lastSig && this._key && this._key !== this._lastKey)) throw new Error(n ? 'stale picture' : 'empty picture');
      if (this._key) { this._lastSig = h; this._lastKey = this._key; }
    } catch (e) {
      console.warn('icon render failed', e);
      this.failed = true; // (not kept: _cached draws it again next time)
      out.getContext('2d').clearRect(0, 0, size, size); // (better nothing than the wrong thing)
      if (this.renderer?.getContext().isContextLost()) this.renderer = null;
    } finally {
      this.holder.remove(obj);
    }
    return out;
  }

  /** `look` names what the drawing shows when two keys draw the same render (a portrait and its silhouette). */
  _cached(key, make, look = key) {
    if (this.cache.has(key)) return this.cache.get(key);
    let pic;
    for (let k = 0; k < 2; k++) { // (one more go at a failed drawing, then the next ask tries again)
      this.failed = false; this._key = look;
      try { pic = make(); } finally { this._key = null; }
      if (!this.failed) { this.cache.set(key, pic); break; }
    }
    return pic;
  }

  /** Food and toys: 'fern' | 'fruit' | 'meat' | 'fish' | 'ball'. */
  item(type) {
    return this._cached('item:' + type, () => {
      const m = makeItemMesh(type);
      m.castShadow = false;
      return this.snapshot(m, { dir: type === 'fish' || type === 'meat' ? [0.15, 0.3, 1] : type === 'plaster' ? [0.15, 1, 0.45] : type === 'frisbee' ? [0.25, 0.9, 1] : type === 'kite' ? [0.12, 0.15, 1] : type === 'tugrope' ? [0.1, 1, 0.75] : type === 'sandpit' ? [0.3, 0.8, 1] : type === 'seesaw' ? [0.2, 0.45, 1] : type === 'hulahoop' ? [0.1, 0.35, 1] : type === 'ballpit' ? [0.3, 0.75, 1] : type === 'bowling' ? [0.3, 0.3, 1] : [0.5, 0.45, 1] });
    });
  }

  outfit(id) {
    return this._cached('outfit:' + id, () => this.snapshot(outfitPreview(id), { dir: [0.35, 0.35, 1] }));
  }

  decor(id) {
    return this._cached('decor:' + id, () => { const m = makeDecor(id); return this.snapshot(m, { dir: m.userData.low || m.userData.flat ? [0.3, 0.8, 1] : [0.35, 0.3, 1] }); }); // (flat things are shown from above)
  }

  /**
   * Portrait of a dinosaur: the head and the front half in three-quarter view, so that every
   * species fills its picture about equally (fitted whole, a long tail made the animal small).
   * The tail leaves the picture, and so do the feet of a very tall one.
   * silhouette = mystery card for the album.
   */
  dino(sp, seed, stage = 2, silhouette = false, outfit = null) {
    // outfit: what it wears (a save record's outfit: { hat, eyes, neck, … }); the picture wears it too (memory's cards: owner, 28 Dec 2026)
    const worn = outfit ? Object.entries(outfit).filter(([, v]) => v).sort().map(([k, v]) => `${k}=${v}`).join(',') : '';
    const look = `dino:${sp}:${seed}:${stage}${worn ? ':' + worn : ''}`;
    return this._cached(`dino:${sp}:${seed}:${stage}:${silhouette ? 1 : 0}${worn ? ':' + worn : ''}`, () => {
      const m = new DinoModel(sp, { seed }, stage, PICTURE);
      if (worn) applyOutfit(m, outfit);
      m.group.rotation.y = 0.95; // head to the right of the picture
      m.update(0.016); m.snap(); m.update(0.016);
      // the part to fit: from one body radius behind the hips to the snout, in the model's own axes
      m.group.updateMatrixWorld(true);
      const d = m.dims, z0 = Math.max(d.back, m.built.bones[m.built.B.hips].pos.z - d.bodyR);
      const pts = [];
      for (let i = 0; i < 8; i++) pts.push(new V3((i & 1 ? 0.5 : -0.5) * d.width, i & 2 ? d.height : 0, i & 4 ? d.front : z0).applyMatrix4(m.inner.matrixWorld));
      if (worn) { // (a hat on top, a cape behind: in the picture, not cut off)
        const top = new THREE.Box3();
        for (const o of m.attachments ?? []) top.expandByObject(o);
        if (!top.isEmpty()) for (let i = 0; i < 8; i++) pts.push(new V3(i & 1 ? top.max.x : top.min.x, i & 2 ? top.max.y : top.min.y, i & 4 ? top.max.z : top.min.z));
      }
      // …and never much longer than high (cut at the tail side) or much higher than long (cut at the feet)
      const trim = (x0, x1, y0, y1) => {
        const w = x1 - x0, h = y1 - y0;
        if (w > h * 1.15) x0 = x1 - h * 1.15; else if (h > w * 1.15) y0 = y1 - w * 1.15;
        return [x0, x1, y0, y1];
      };
      const cv = this.snapshot(m.group, { dir: [0.25, 0.22, 1], margin: 1.04, pts, trim });
      m.dispose();
      if (silhouette) {
        const g = cv.getContext('2d');
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = '#5b6b86';
        g.fillRect(0, 0, cv.width, cv.height);
        g.globalCompositeOperation = 'source-over';
      }
      return cv;
    }, look);
  }

  forget(prefix) { for (const k of [...this.cache.keys()]) if (k.startsWith(prefix)) this.cache.delete(k); }

  /** Little landscape painting for a theme button. */
  theme(id) {
    return this._cached('theme:' + id, () => {
      const T = THEMES[id] ?? THEMES.valley;
      const s = this.size;
      const cv = document.createElement('canvas'); cv.width = cv.height = s;
      const g = cv.getContext('2d');
      g.save();
      g.beginPath(); g.roundRect(s * 0.06, s * 0.1, s * 0.88, s * 0.8, s * 0.16); g.clip();
      const sky = g.createLinearGradient(0, 0, 0, s * 0.7);
      sky.addColorStop(0, hex(T.sky[0])); sky.addColorStop(1, hex(T.sky[1]));
      g.fillStyle = sky; g.fillRect(0, 0, s, s);
      // sun
      g.fillStyle = '#fff3b0'; g.beginPath(); g.arc(s * 0.74, s * 0.3, s * 0.09, 0, 7); g.fill();
      // far mountain / volcano
      g.fillStyle = hex(T.far[0]);
      g.beginPath(); g.moveTo(s * 0.05, s * 0.66); g.lineTo(s * 0.3, s * 0.3); g.lineTo(s * 0.36, s * 0.3); g.lineTo(s * 0.62, s * 0.66); g.closePath(); g.fill();
      if (id === 'snow') { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(s * 0.215, s * 0.42); g.lineTo(s * 0.3, s * 0.3); g.lineTo(s * 0.36, s * 0.3); g.lineTo(s * 0.45, s * 0.42); g.closePath(); g.fill(); }
      if (T.volcanoAt) { // (the island: its own volcano, near and big, dark with glowing lava, rising behind the sea)
        g.fillStyle = '#5a4c4a'; g.beginPath(); g.moveTo(s * 0.12, s * 0.68); g.lineTo(s * 0.36, s * 0.24); g.lineTo(s * 0.46, s * 0.24); g.lineTo(s * 0.74, s * 0.68); g.closePath(); g.fill();
        g.strokeStyle = '#ff8a1c'; g.lineWidth = s * 0.03; g.lineCap = 'round';
        g.beginPath(); g.moveTo(s * 0.38, s * 0.25); g.quadraticCurveTo(s * 0.36, s * 0.36, s * 0.31, s * 0.45); g.stroke();
        g.beginPath(); g.moveTo(s * 0.44, s * 0.25); g.quadraticCurveTo(s * 0.47, s * 0.34, s * 0.52, s * 0.42); g.stroke();
        g.fillStyle = '#ffb02a'; g.fillRect(s * 0.36, s * 0.235, s * 0.1, s * 0.025);
      }
      if (T.volcano) { g.fillStyle = 'rgba(255,255,255,0.8)'; for (const [x, y, r] of [[0.35, 0.24, 0.045], [0.4, 0.17, 0.055], [0.47, 0.12, 0.04]]) { g.beginPath(); g.arc(s * x, s * y, s * r, 0, 7); g.fill(); } }
      // hills + water + ground
      g.fillStyle = hex(T.hills[0]); g.beginPath(); g.ellipse(s * 0.75, s * 0.72, s * 0.4, s * 0.16, 0, 0, 7); g.fill();
      if (T.water) { g.fillStyle = '#3fb6d8'; g.fillRect(0, s * 0.56, s, s * 0.12); }
      g.fillStyle = hex(T.ground[0]); g.beginPath(); g.ellipse(s * 0.5, s * 0.98, s * 0.75, s * 0.36, 0, 0, 7); g.fill();
      // one signature plant
      const trunk = hex(T.bark), leaf = hex(T.leaf);
      if (id === 'snow') {
        g.fillStyle = trunk; g.fillRect(s * 0.235, s * 0.7, s * 0.03, s * 0.12);
        g.fillStyle = hex(T.pine);
        for (let i = 0; i < 3; i++) { const y = s * (0.72 - i * 0.11), w = s * (0.14 - i * 0.03); g.beginPath(); g.moveTo(s * 0.25 - w, y); g.lineTo(s * 0.25, y - s * 0.17); g.lineTo(s * 0.25 + w, y); g.closePath(); g.fill(); }
      } else if (id === 'desert') {
        g.fillStyle = hex(T.rock[0]); g.beginPath(); g.ellipse(s * 0.27, s * 0.78, s * 0.13, s * 0.09, 0, 0, 7); g.fill();
        g.fillStyle = hex(T.rock[1]); g.beginPath(); g.ellipse(s * 0.24, s * 0.75, s * 0.07, s * 0.045, 0, 0, 7); g.fill();
      } else if (id === 'jungle') { // a tree fern: an umbrella of drooping fronds, and a big leaf at its foot
        g.strokeStyle = trunk; g.lineWidth = s * 0.035; g.lineCap = 'round';
        g.beginPath(); g.moveTo(s * 0.26, s * 0.86); g.lineTo(s * 0.27, s * 0.46); g.stroke();
        g.strokeStyle = leaf; g.lineWidth = s * 0.04;
        for (const a of [-3.0, -2.5, -2.0, -1.15, -0.65, -0.15]) { g.beginPath(); g.moveTo(s * 0.27, s * 0.46); g.quadraticCurveTo(s * 0.27 + Math.cos(a) * s * 0.12, s * 0.46 + Math.sin(a) * s * 0.1, s * 0.27 + Math.cos(a) * s * 0.2, s * 0.53); g.stroke(); }
        g.fillStyle = hex(T.leafDark); g.beginPath(); g.ellipse(s * 0.4, s * 0.8, s * 0.09, s * 0.05, -0.5, 0, 7); g.fill();
        g.fillStyle = '#ff4a4a'; g.beginPath(); g.arc(s * 0.16, s * 0.82, s * 0.035, 0, 7); g.fill();
      } else {
        if (id === 'island') { g.fillStyle = hex(T.rock[0]); g.beginPath(); g.ellipse(s * 0.4, s * 0.83, s * 0.08, s * 0.05, 0, 0, 7); g.fill(); g.fillStyle = '#ff4a3a'; g.beginPath(); g.arc(s * 0.15, s * 0.83, s * 0.03, 0, 7); g.fill(); } // (a black basalt rock and a red flower by the palm)
        g.strokeStyle = trunk; g.lineWidth = s * 0.03; g.lineCap = 'round';
        g.beginPath(); g.moveTo(s * 0.24, s * 0.84); g.quadraticCurveTo(s * 0.22, s * 0.64, s * 0.28, s * 0.5); g.stroke();
        g.strokeStyle = leaf; g.lineWidth = s * 0.035;
        for (const a of [-2.7, -2.1, -1.4, -0.7, -0.1]) { g.beginPath(); g.moveTo(s * 0.28, s * 0.5); g.quadraticCurveTo(s * 0.28 + Math.cos(a) * s * 0.1, s * 0.5 + Math.sin(a) * s * 0.14, s * 0.28 + Math.cos(a) * s * 0.18, s * 0.5 + Math.sin(a) * s * 0.08 + s * 0.05); g.stroke(); }
      }
      g.restore();
      g.strokeStyle = '#fff'; g.lineWidth = s * 0.04;
      g.beginPath(); g.roundRect(s * 0.06, s * 0.1, s * 0.88, s * 0.8, s * 0.16); g.stroke();
      return cv;
    });
  }

  /** Flat symbols that also appear inside thought bubbles. */
  symbol(name) {
    return this._cached('sym:' + name, () => {
      if (name === 'heart' || name === 'cloud') return fxTexture(name).image;
      const s = this.size;
      const cv = document.createElement('canvas'); cv.width = cv.height = s;
      const g = cv.getContext('2d');
      if (name === 'star') { starPath(g, s / 2, s / 2 + 4, s * 0.44, s * 0.2); g.fillStyle = '#ffd53d'; g.fill(); g.lineWidth = 8; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.stroke(); }
      if (name === 'pet') { // "stroke me": an open hand on a happy head, with a little heart (a heart alone did not say "pet")
        const ink = '#3a4a66';
        g.lineJoin = g.lineCap = 'round'; g.strokeStyle = ink; g.lineWidth = s * 0.03;
        // the head being stroked: eyes closed, smiling
        g.fillStyle = '#86cf7e'; g.beginPath(); g.ellipse(s * 0.5, s * 0.86, s * 0.34, s * 0.24, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
        for (const x of [0.38, 0.62]) { g.beginPath(); g.arc(s * x, s * 0.78, s * 0.045, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
        // the hand: fingers together, thumb out, lying on the head
        g.save(); g.translate(s * 0.47, s * 0.47); g.rotate(-0.2);
        g.fillStyle = '#ffe2c2';
        g.beginPath(); g.ellipse(-s * 0.2, s * 0.09, s * 0.07, s * 0.11, -0.9, 0, 7); g.fill(); g.stroke(); // thumb
        g.beginPath(); g.roundRect(-s * 0.27, -s * 0.12, s * 0.54, s * 0.24, s * 0.12); g.fill(); g.stroke(); // palm and fingers
        g.lineWidth = s * 0.02;
        for (const y of [-0.06, 0, 0.06]) { g.beginPath(); g.moveTo(s * 0.02, s * y); g.lineTo(s * 0.24, s * y); g.stroke(); } // fingers
        g.restore();
        // it moves: back and forth
        g.lineWidth = s * 0.028;
        for (const [x, d] of [[0.1, 1], [0.88, -1]]) { g.beginPath(); g.arc(s * (x + d * 0.06), s * 0.46, s * 0.1, d > 0 ? Math.PI * 0.75 : -Math.PI * 0.25, d > 0 ? Math.PI * 1.25 : Math.PI * 0.25); g.stroke(); }
        g.drawImage(fxTexture('heart').image, s * 0.64, s * 0.02, s * 0.3, s * 0.3);
      }
      if (name === 'moon') { // "I am sleepy"
        g.fillStyle = '#ffd95e'; g.strokeStyle = '#fff'; g.lineWidth = 8; g.lineJoin = 'round';
        g.beginPath(); g.arc(s * 0.5, s * 0.52, s * 0.36, 0.5, Math.PI * 2 - 1.3); g.arc(s * 0.68, s * 0.4, s * 0.3, Math.PI * 2 - 1.86, 1.02, true); g.closePath(); g.stroke(); g.fill();
        starPath(g, s * 0.74, s * 0.3, s * 0.1, s * 0.045); g.fillStyle = '#fff'; g.fill();
      }
      if (name === 'bubbles') {
        for (const [x, y, r] of [[0.36, 0.6, 0.26], [0.7, 0.36, 0.18], [0.72, 0.76, 0.11]]) g.drawImage(fxTexture('bubble').image, s * (x - r), s * (y - r), s * r * 2, s * r * 2);
      }
      if (name === 'music') {
        g.fillStyle = '#7a5cff'; g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineJoin = 'round';
        const note = (x, y, k) => {
          g.beginPath(); g.ellipse(s * x, s * y, s * 0.11 * k, s * 0.085 * k, -0.4, 0, 7); g.stroke(); g.fill();
          g.beginPath(); g.rect(s * (x + 0.075 * k), s * (y - 0.42 * k), s * 0.04 * k, s * 0.42 * k); g.stroke(); g.fill();
        };
        note(0.3, 0.72, 1); note(0.66, 0.62, 1);
        g.beginPath(); g.moveTo(s * 0.375, s * 0.3); g.lineTo(s * 0.775, s * 0.2); g.lineTo(s * 0.775, s * 0.3); g.lineTo(s * 0.375, s * 0.4); g.closePath(); g.stroke(); g.fill();
      }
      // tricks (#46): a footprint (give a paw), a dino sitting down (sit), a turning arrow (spin); speak (#71), bow and roll over (#83) below
      if (name === 'paw') {
        g.fillStyle = '#c98a4b'; g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineJoin = 'round';
        g.beginPath(); g.ellipse(s * 0.5, s * 0.66, s * 0.2, s * 0.17, 0, 0, 7); g.stroke(); g.fill(); // the pad
        for (const [x, y, r] of [[0.27, 0.38, -0.5], [0.5, 0.26, 0], [0.73, 0.38, 0.5]]) { // three toes with claws
          g.save(); g.translate(s * x, s * y); g.rotate(r);
          g.beginPath(); g.ellipse(0, 0, s * 0.075, s * 0.13, 0, 0, 7); g.stroke(); g.fill();
          g.beginPath(); g.moveTo(-s * 0.04, -s * 0.11); g.lineTo(0, -s * 0.2); g.lineTo(s * 0.04, -s * 0.11); g.closePath(); g.stroke(); g.fill();
          g.restore();
        }
      }
      if (name === 'sit') {
        g.fillStyle = '#5fb35a'; g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineJoin = g.lineCap = 'round';
        g.beginPath(); // tail on the ground, body upright, neck up to the head
        g.moveTo(s * 0.06, s * 0.84); g.quadraticCurveTo(s * 0.3, s * 0.8, s * 0.42, s * 0.72);
        g.quadraticCurveTo(s * 0.4, s * 0.42, s * 0.58, s * 0.36); g.lineTo(s * 0.6, s * 0.22);
        g.quadraticCurveTo(s * 0.64, s * 0.1, s * 0.82, s * 0.14); g.quadraticCurveTo(s * 0.92, s * 0.2, s * 0.84, s * 0.28);
        g.lineTo(s * 0.72, s * 0.3); g.quadraticCurveTo(s * 0.74, s * 0.5, s * 0.72, s * 0.62);
        g.quadraticCurveTo(s * 0.78, s * 0.8, s * 0.7, s * 0.86); g.lineTo(s * 0.3, s * 0.88); g.closePath(); g.stroke(); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(s * 0.74, s * 0.19, s * 0.028, 0, 7); g.fill(); // eye
        g.strokeStyle = '#fff'; g.lineWidth = s * 0.03; g.beginPath(); g.moveTo(s * 0.04, s * 0.92); g.lineTo(s * 0.96, s * 0.92); g.stroke(); // the ground
      }
      if (name === 'bow') { // the T. rex's trick instead of a paw (#83): a dino bowing deeply, tail up high, head down by the ground
        g.fillStyle = '#5fb35a'; g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineJoin = g.lineCap = 'round';
        g.beginPath();
        g.moveTo(s * 0.06, s * 0.12); g.quadraticCurveTo(s * 0.3, s * 0.36, s * 0.5, s * 0.46); // the tail, up high
        g.quadraticCurveTo(s * 0.66, s * 0.52, s * 0.74, s * 0.62); g.quadraticCurveTo(s * 0.8, s * 0.66, s * 0.94, s * 0.66); // back, neck down to the head
        g.quadraticCurveTo(s * 0.98, s * 0.72, s * 0.92, s * 0.78); g.lineTo(s * 0.74, s * 0.78);
        g.quadraticCurveTo(s * 0.62, s * 0.74, s * 0.56, s * 0.7); g.lineTo(s * 0.56, s * 0.88); g.lineTo(s * 0.46, s * 0.88); // a leg
        g.lineTo(s * 0.44, s * 0.66); g.quadraticCurveTo(s * 0.26, s * 0.5, s * 0.06, s * 0.12); g.closePath(); g.stroke(); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(s * 0.86, s * 0.69, s * 0.026, 0, 7); g.fill(); // eye
        g.strokeStyle = '#fff'; g.lineWidth = s * 0.03; g.beginPath(); g.moveTo(s * 0.04, s * 0.92); g.lineTo(s * 0.96, s * 0.92); g.stroke(); // the ground
      }
      if (name === 'roll') { // the Ankylosaurus' trick instead of a paw (#83): on its back, four legs up in the air, and a turning arrow over it
        g.lineJoin = g.lineCap = 'round';
        g.strokeStyle = '#fff'; g.lineWidth = s * 0.13; g.beginPath(); g.arc(s * 0.5, s * 0.5, s * 0.36, Math.PI * 1.12, Math.PI * 1.88); g.stroke();
        g.strokeStyle = '#ff8a3d'; g.lineWidth = s * 0.07; g.beginPath(); g.arc(s * 0.5, s * 0.5, s * 0.36, Math.PI * 1.12, Math.PI * 1.88); g.stroke();
        const ax = s * 0.5 + Math.cos(Math.PI * 1.88) * s * 0.36, ay = s * 0.5 + Math.sin(Math.PI * 1.88) * s * 0.36;
        g.fillStyle = '#ff8a3d'; g.strokeStyle = '#fff'; g.lineWidth = 6;
        g.beginPath(); g.moveTo(ax - s * 0.1, ay - s * 0.1); g.lineTo(ax + s * 0.12, ay - s * 0.02); g.lineTo(ax + s * 0.0, ay + s * 0.13); g.closePath(); g.stroke(); g.fill();
        g.fillStyle = '#5fb35a'; g.strokeStyle = '#fff'; g.lineWidth = 7;
        for (const x of [0.3, 0.42, 0.58, 0.7]) { g.beginPath(); g.roundRect(s * (x - 0.045), s * 0.5, s * 0.09, s * 0.24, s * 0.04); g.stroke(); g.fill(); } // legs up
        g.beginPath(); g.moveTo(s * 0.06, s * 0.8); // tail … belly up … head on the ground
        g.quadraticCurveTo(s * 0.2, s * 0.76, s * 0.24, s * 0.7); g.quadraticCurveTo(s * 0.5, s * 0.56, s * 0.76, s * 0.7);
        g.quadraticCurveTo(s * 0.86, s * 0.72, s * 0.94, s * 0.8); g.quadraticCurveTo(s * 0.9, s * 0.88, s * 0.78, s * 0.88);
        g.lineTo(s * 0.22, s * 0.88); g.closePath(); g.stroke(); g.fill();
        g.fillStyle = '#fbf3dc'; g.beginPath(); g.ellipse(s * 0.5, s * 0.72, s * 0.2, s * 0.07, 0, Math.PI, 0); g.fill(); // the pale belly
        g.fillStyle = '#fff'; g.beginPath(); g.arc(s * 0.86, s * 0.8, s * 0.026, 0, 7); g.fill(); // eye
      }
      if (name === 'jump') { // learned as a kid (#108): a dino up in the air, legs tucked, arms up, its shadow far below and lines where it sprang from
        g.lineJoin = g.lineCap = 'round';
        g.fillStyle = 'rgba(30,60,30,0.35)'; g.beginPath(); g.ellipse(s * 0.5, s * 0.9, s * 0.2, s * 0.045, 0, 0, 7); g.fill(); // the shadow on the ground
        g.strokeStyle = '#fff'; g.lineWidth = s * 0.035;
        for (const x of [0.38, 0.5, 0.62]) { g.beginPath(); g.moveTo(s * x, s * 0.66); g.lineTo(s * x, s * 0.8); g.stroke(); } // it sprang up from here
        g.fillStyle = '#5fb35a'; g.lineWidth = 7;
        for (const [x, r] of [[0.4, 0.5], [0.56, 0.2]]) { g.save(); g.translate(s * x, s * 0.5); g.rotate(r); g.beginPath(); g.roundRect(-s * 0.05, 0, s * 0.1, s * 0.13, s * 0.045); g.stroke(); g.fill(); g.restore(); } // legs tucked
        g.beginPath(); // tail up behind … round body … neck up to the head
        g.moveTo(s * 0.04, s * 0.2); g.quadraticCurveTo(s * 0.2, s * 0.4, s * 0.32, s * 0.4);
        g.quadraticCurveTo(s * 0.48, s * 0.26, s * 0.64, s * 0.32); g.lineTo(s * 0.7, s * 0.2);
        g.quadraticCurveTo(s * 0.74, s * 0.08, s * 0.9, s * 0.12); g.quadraticCurveTo(s * 0.98, s * 0.18, s * 0.9, s * 0.25);
        g.lineTo(s * 0.8, s * 0.27); g.quadraticCurveTo(s * 0.78, s * 0.46, s * 0.66, s * 0.55);
        g.quadraticCurveTo(s * 0.48, s * 0.62, s * 0.34, s * 0.52); g.quadraticCurveTo(s * 0.2, s * 0.46, s * 0.04, s * 0.2);
        g.closePath(); g.stroke(); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(s * 0.83, s * 0.16, s * 0.028, 0, 7); g.fill(); // eye
        g.strokeStyle = '#fff'; g.lineWidth = s * 0.03; g.beginPath(); g.moveTo(s * 0.06, s * 0.95); g.lineTo(s * 0.94, s * 0.95); g.stroke(); // the ground
      }
      if (name === 'flop') { // "play dead", gently (#108): on its side on the ground, legs folded, a smile, one eye shut and one peeking open
        g.lineJoin = g.lineCap = 'round';
        g.fillStyle = '#5fb35a'; g.strokeStyle = '#fff'; g.lineWidth = 7;
        for (const [x, r] of [[0.33, -0.45], [0.53, 0.35]]) { // legs folded, up from the belly (drawn first: the body covers where they join)
          g.save(); g.translate(s * x, s * 0.66); g.rotate(r);
          g.beginPath(); g.roundRect(-s * 0.05, -s * 0.15, s * 0.1, s * 0.2, s * 0.045); g.stroke(); g.fill(); // thigh
          g.beginPath(); g.roundRect(-s * 0.04, -s * 0.2, s * 0.16, s * 0.08, s * 0.04); g.stroke(); g.fill(); // shin, bent over
          g.restore();
        }
        g.beginPath(); // the tail along the ground … the body on its side … the head lying on the ground
        g.moveTo(s * 0.04, s * 0.74); g.quadraticCurveTo(s * 0.12, s * 0.82, s * 0.22, s * 0.78);
        g.quadraticCurveTo(s * 0.4, s * 0.5, s * 0.62, s * 0.66); g.quadraticCurveTo(s * 0.7, s * 0.58, s * 0.84, s * 0.6);
        g.quadraticCurveTo(s * 0.98, s * 0.64, s * 0.96, s * 0.78); g.quadraticCurveTo(s * 0.94, s * 0.88, s * 0.76, s * 0.88);
        g.lineTo(s * 0.22, s * 0.88); g.quadraticCurveTo(s * 0.1, s * 0.88, s * 0.04, s * 0.74); g.closePath(); g.stroke(); g.fill();
        g.fillStyle = '#fbf3dc'; g.beginPath(); g.ellipse(s * 0.43, s * 0.74, s * 0.17, s * 0.07, 0, Math.PI, 0); g.fill(); // the pale belly
        g.strokeStyle = '#fff'; g.lineWidth = s * 0.025;
        g.beginPath(); g.arc(s * 0.8, s * 0.7, s * 0.035, 0.2, Math.PI - 0.2); g.stroke(); // one eye shut (⌣) …
        g.fillStyle = '#fff'; g.beginPath(); g.arc(s * 0.9, s * 0.69, s * 0.045, 0, 7); g.fill(); // … and one peeking open
        g.fillStyle = '#2a2a2a'; g.beginPath(); g.arc(s * 0.905, s * 0.695, s * 0.022, 0, 7); g.fill();
        g.beginPath(); g.arc(s * 0.86, s * 0.78, s * 0.05, 0.3, Math.PI - 0.3); g.stroke(); // a smile
        for (const [x, y, a] of [[0.06, 0.6, -0.6], [0.13, 0.58, 0]]) { g.save(); g.translate(s * x, s * y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -s * 0.07); g.stroke(); g.restore(); } // the tail tip wags
        g.drawImage(fxTexture('spark').image, s * 0.86, s * 0.48, s * 0.16, s * 0.16); // (peek!)
      }
      if (name === 'spin') {
        g.lineCap = 'round';
        const arc = (w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(s * 0.5, s * 0.52, s * 0.3, -Math.PI * 0.35, Math.PI * 1.35); g.stroke(); };
        arc(s * 0.16, '#fff'); arc(s * 0.1, '#ff8a3d');
        const tx = s * 0.5 + Math.cos(-Math.PI * 0.35) * s * 0.3, ty = s * 0.52 + Math.sin(-Math.PI * 0.35) * s * 0.3; // the arrow head at the end
        g.fillStyle = '#ff8a3d'; g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(tx - s * 0.17, ty - s * 0.06); g.lineTo(tx + s * 0.13, ty - s * 0.08); g.lineTo(tx + s * 0.02, ty + s * 0.2); g.closePath(); g.stroke(); g.fill();
      }
      if (name === 'bonk') { // the Pachycephalosaurus' own trick (#111): head down, its round dome against a ball, which springs up (boing lines)
        g.lineJoin = g.lineCap = 'round';
        // the ball, up and away from the dome, and the boing lines under it
        const bx = s * 0.76, by = s * 0.3, br = s * 0.15;
        g.strokeStyle = '#fff'; g.lineWidth = s * 0.03;
        for (const a of [1.9, 2.4, 2.9]) { g.beginPath(); g.moveTo(bx + Math.cos(a) * (br + s * 0.04), by + Math.sin(a) * (br + s * 0.04)); g.lineTo(bx + Math.cos(a) * (br + s * 0.12), by + Math.sin(a) * (br + s * 0.12)); g.stroke(); } // (boing!)
        g.strokeStyle = '#fff'; g.lineWidth = 6;
        for (const [k, c] of [[0, '#ff4f5e'], [1, '#3f8fff'], [2, '#ffd23f']]) { g.fillStyle = c; g.beginPath(); g.moveTo(bx, by); g.arc(bx, by, br, k * 2.09 - 0.5, (k + 1) * 2.09 - 0.5); g.closePath(); g.fill(); }
        g.beginPath(); g.arc(bx, by, br, 0, 7); g.stroke();
        // the dinosaur: tail up behind, body, neck down to a head whose dome is to the front
        g.fillStyle = '#5fb35a'; g.lineWidth = 7;
        g.beginPath();
        g.moveTo(s * 0.04, s * 0.38); g.quadraticCurveTo(s * 0.22, s * 0.5, s * 0.34, s * 0.52); // tail
        g.quadraticCurveTo(s * 0.48, s * 0.48, s * 0.56, s * 0.58); g.lineTo(s * 0.6, s * 0.66); // back down to the neck
        g.lineTo(s * 0.52, s * 0.8); g.quadraticCurveTo(s * 0.46, s * 0.74, s * 0.44, s * 0.7); // the head (low), under the dome
        g.lineTo(s * 0.44, s * 0.88); g.lineTo(s * 0.36, s * 0.88); g.lineTo(s * 0.34, s * 0.7); // a leg
        g.quadraticCurveTo(s * 0.2, s * 0.6, s * 0.04, s * 0.38); g.closePath(); g.stroke(); g.fill();
        g.fillStyle = '#e9b98c'; g.beginPath(); g.ellipse(s * 0.62, s * 0.62, s * 0.1, s * 0.085, -0.7, 0, 7); g.stroke(); g.fill(); // the dome, to the front
        g.fillStyle = '#fff'; for (const [x, y] of [[0.53, 0.56], [0.57, 0.53], [0.7, 0.72], [0.66, 0.75]]) { g.beginPath(); g.arc(s * x, s * y, s * 0.018, 0, 7); g.fill(); } // its knobs
        g.beginPath(); g.arc(s * 0.55, s * 0.71, s * 0.024, 0, 7); g.fill(); // eye
        g.strokeStyle = '#fff'; g.lineWidth = s * 0.03; g.beginPath(); g.moveTo(s * 0.04, s * 0.92); g.lineTo(s * 0.96, s * 0.92); g.stroke(); // the ground
      }
      if (name === 'thumbs') { // the Iguanodon's own trick (#111): standing up, both hands out, a big pointed thumb on each pointing at the sky
        g.lineJoin = g.lineCap = 'round';
        g.fillStyle = '#5fb35a'; g.strokeStyle = '#fff'; g.lineWidth = 7;
        for (const sd of [-1, 1]) { // the arms, out to the sides, and the hands
          g.beginPath(); g.moveTo(s * (0.5 + sd * 0.1), s * 0.5); g.quadraticCurveTo(s * (0.5 + sd * 0.25), s * 0.52, s * (0.5 + sd * 0.32), s * 0.46);
          g.lineTo(s * (0.5 + sd * 0.32), s * 0.56); g.quadraticCurveTo(s * (0.5 + sd * 0.22), s * 0.62, s * (0.5 + sd * 0.1), s * 0.6); g.closePath(); g.stroke(); g.fill();
          g.beginPath(); g.arc(s * (0.5 + sd * 0.35), s * 0.5, s * 0.075, 0, 7); g.stroke(); g.fill(); // the hand
        }
        g.fillStyle = '#fbf3dc';
        for (const sd of [-1, 1]) { const x = s * (0.5 + sd * 0.35); g.beginPath(); g.moveTo(x - s * 0.05, s * 0.46); g.lineTo(x + sd * s * 0.015, s * 0.16); g.lineTo(x + s * 0.05, s * 0.46); g.closePath(); g.stroke(); g.fill(); } // the thumb spikes, up
        g.fillStyle = '#5fb35a';
        g.beginPath(); // the body, standing up, the head on top with its long snout to the side (a dinosaur, not a skittle)
        g.moveTo(s * 0.4, s * 0.88); g.lineTo(s * 0.38, s * 0.5); g.quadraticCurveTo(s * 0.38, s * 0.3, s * 0.44, s * 0.22);
        g.quadraticCurveTo(s * 0.48, s * 0.12, s * 0.58, s * 0.13); g.quadraticCurveTo(s * 0.7, s * 0.14, s * 0.75, s * 0.2);
        g.quadraticCurveTo(s * 0.76, s * 0.27, s * 0.66, s * 0.27); g.lineTo(s * 0.57, s * 0.29);
        g.quadraticCurveTo(s * 0.62, s * 0.5, s * 0.6, s * 0.88); g.closePath(); g.stroke(); g.fill();
        g.fillStyle = '#fbf3dc'; g.beginPath(); g.ellipse(s * 0.5, s * 0.62, s * 0.07, s * 0.18, 0, 0, 7); g.fill(); // the pale belly
        g.fillStyle = '#fff'; g.beginPath(); g.arc(s * 0.54, s * 0.18, s * 0.026, 0, 7); g.fill(); // eye
        g.strokeStyle = '#fff'; g.lineWidth = s * 0.02; g.beginPath(); g.arc(s * 0.65, s * 0.2, s * 0.05, 0.4, Math.PI - 0.6); g.stroke(); g.lineWidth = 7; // a smile
        for (const sd of [-1, 1]) g.drawImage(fxTexture('spark').image, s * (0.5 + sd * 0.36) - s * 0.08, s * 0.02, s * 0.16, s * 0.16); // a sparkle at each tip
        g.strokeStyle = '#fff'; g.lineWidth = s * 0.03; g.beginPath(); g.moveTo(s * 0.2, s * 0.92); g.lineTo(s * 0.8, s * 0.92); g.stroke(); // the ground
      }
      if (name === 'clap') { // the Allosaurus' own trick (December 2026): two three-fingered hands meeting, clap lines round them, a sparkle
        g.lineJoin = g.lineCap = 'round';
        g.strokeStyle = '#fff'; g.lineWidth = s * 0.035;
        for (const [a, r0, r1] of [[-2.2, 0.3, 0.42], [-1.57, 0.3, 0.44], [-0.94, 0.3, 0.42], [2.2, 0.3, 0.42], [0.94, 0.3, 0.42]]) { g.beginPath(); g.moveTo(s * (0.5 + Math.cos(a) * r0), s * (0.52 + Math.sin(a) * r0)); g.lineTo(s * (0.5 + Math.cos(a) * r1), s * (0.52 + Math.sin(a) * r1)); g.stroke(); } // (clap!)
        g.fillStyle = '#5fb35a'; g.lineWidth = 7;
        for (const sd of [-1, 1]) { // an arm up from below each side, and the hand standing up, palm to palm
          g.save(); g.translate(s * (0.5 + sd * 0.062), s * 0.56); g.scale(sd, 1);
          g.beginPath(); g.moveTo(s * 0.02, s * 0.06); g.quadraticCurveTo(s * 0.2, s * 0.12, s * 0.26, s * 0.4); g.lineTo(s * 0.14, s * 0.42); g.quadraticCurveTo(s * 0.1, s * 0.22, s * 0.0, s * 0.16); g.closePath(); g.stroke(); g.fill(); // the arm
          g.fillStyle = '#fbf3dc';
          for (const x of [-0.035, 0.01, 0.055]) { g.beginPath(); g.moveTo(s * (x - 0.012), s * -0.1); g.lineTo(s * (x - 0.02), s * -0.2); g.lineTo(s * (x + 0.025), s * -0.1); g.closePath(); g.stroke(); g.fill(); } // three claws, up
          g.fillStyle = '#5fb35a';
          g.beginPath(); g.ellipse(s * 0.01, 0, s * 0.065, s * 0.12, 0, 0, 7); g.stroke(); g.fill(); // the hand
          g.restore();
        }
        g.drawImage(fxTexture('spark').image, s * 0.38, s * 0.14, s * 0.24, s * 0.24);
      }
      if (name === 'crown') { // the Styracosaurus' own trick (December 2026): its face from the front, the frill a fan of long glowing spikes
        g.lineJoin = g.lineCap = 'round';
        g.strokeStyle = '#fff'; g.lineWidth = 6;
        for (let i = 0; i < 6; i++) { // the six spikes of the crown, glowing gold
          const a = Math.PI * (1.12 + i * 0.152), x0 = s * 0.5 + Math.cos(a) * s * 0.28, y0 = s * 0.6 + Math.sin(a) * s * 0.28;
          g.fillStyle = '#ffc53d'; g.beginPath(); g.moveTo(x0 + Math.cos(a + 1.57) * s * 0.05, y0 + Math.sin(a + 1.57) * s * 0.05);
          g.lineTo(s * 0.5 + Math.cos(a) * s * 0.47, s * 0.6 + Math.sin(a) * s * 0.47); g.lineTo(x0 - Math.cos(a + 1.57) * s * 0.05, y0 - Math.sin(a + 1.57) * s * 0.05); g.closePath(); g.stroke(); g.fill();
        }
        g.fillStyle = '#5fb35a'; g.beginPath(); g.arc(s * 0.5, s * 0.6, s * 0.3, Math.PI, 0); g.closePath(); g.stroke(); g.fill(); // the frill
        g.fillStyle = '#4a9a46'; g.beginPath(); g.ellipse(s * 0.5, s * 0.66, s * 0.16, s * 0.2, 0, 0, 7); g.stroke(); g.fill(); // the face
        g.fillStyle = '#fbf3dc'; g.beginPath(); g.moveTo(s * 0.46, s * 0.62); g.lineTo(s * 0.5, s * 0.4); g.lineTo(s * 0.54, s * 0.62); g.closePath(); g.stroke(); g.fill(); // the big nose horn
        g.fillStyle = '#fff'; for (const sd of [-1, 1]) { g.beginPath(); g.arc(s * (0.5 + sd * 0.085), s * 0.62, s * 0.03, 0, 7); g.fill(); } // eyes
        g.strokeStyle = '#fff'; g.lineWidth = s * 0.02; g.beginPath(); g.arc(s * 0.5, s * 0.74, s * 0.06, 0.4, Math.PI - 0.4); g.stroke(); // a smile
        for (const [x, y] of [[0.1, 0.18], [0.78, 0.1]]) g.drawImage(fxTexture('spark').image, s * x, s * y, s * 0.14, s * 0.14);
      }
      if (name === 'swish') { // the Diplodocus' own trick (December 2026): a long whip tail swung in an arc, soft whoosh lines behind it
        g.lineJoin = g.lineCap = 'round';
        g.strokeStyle = '#fff'; g.lineWidth = s * 0.035;
        for (const [r, a0, a1] of [[0.34, 3.5, 4.5], [0.42, 3.4, 4.6], [0.5, 3.5, 4.4]]) { g.beginPath(); g.arc(s * 0.62, s * 0.78, s * r, a0, a1); g.stroke(); } // whoosh
        g.fillStyle = '#5fb35a'; g.lineWidth = 7;
        g.beginPath(); // the body on the right, the tail tapering out to the upper left in a curve
        g.moveTo(s * 0.98, s * 0.7); g.quadraticCurveTo(s * 0.86, s * 0.52, s * 0.64, s * 0.6);
        g.quadraticCurveTo(s * 0.36, s * 0.66, s * 0.12, s * 0.3); g.quadraticCurveTo(s * 0.34, s * 0.78, s * 0.66, s * 0.8);
        g.lineTo(s * 0.98, s * 0.84); g.closePath(); g.stroke(); g.fill();
        g.fillStyle = '#ff9a3d'; for (const [x, y] of [[0.84, 0.58], [0.74, 0.58], [0.64, 0.6], [0.54, 0.6], [0.44, 0.57]]) { g.beginPath(); g.moveTo(s * (x - 0.03), s * (y + 0.02)); g.lineTo(s * x, s * (y - 0.06)); g.lineTo(s * (x + 0.03), s * (y + 0.02)); g.closePath(); g.fill(); } // its little back spines
        g.drawImage(fxTexture('spark').image, s * 0.02, s * 0.16, s * 0.2, s * 0.2);
        g.strokeStyle = '#fff'; g.lineWidth = s * 0.03; g.beginPath(); g.moveTo(s * 0.5, s * 0.92); g.lineTo(s * 0.98, s * 0.92); g.stroke(); // the ground
      }
      if (name === 'trumpet') { // the Corythosaurus' own trick (December 2026): its head up, the round helmet crest, music notes out of it
        g.lineJoin = g.lineCap = 'round';
        g.fillStyle = '#5fb35a'; g.strokeStyle = '#fff'; g.lineWidth = 7;
        g.beginPath(); // the neck up from the bottom, the head with a duck bill to the right
        g.moveTo(s * 0.2, s * 0.98); g.quadraticCurveTo(s * 0.22, s * 0.62, s * 0.36, s * 0.5);
        g.quadraticCurveTo(s * 0.5, s * 0.4, s * 0.66, s * 0.46); g.quadraticCurveTo(s * 0.8, s * 0.5, s * 0.86, s * 0.56);
        g.quadraticCurveTo(s * 0.86, s * 0.64, s * 0.72, s * 0.64); g.quadraticCurveTo(s * 0.56, s * 0.64, s * 0.5, s * 0.7);
        g.quadraticCurveTo(s * 0.44, s * 0.8, s * 0.46, s * 0.98); g.closePath(); g.stroke(); g.fill();
        g.fillStyle = '#ff6a3d'; g.beginPath(); g.ellipse(s * 0.46, s * 0.47, s * 0.14, s * 0.2, 0, Math.PI * 1.02, Math.PI * 1.98); g.closePath(); g.stroke(); g.fill(); // the round helmet crest
        g.fillStyle = '#fff'; g.beginPath(); g.arc(s * 0.56, s * 0.52, s * 0.028, 0, 7); g.fill(); // eye
        g.fillStyle = '#ffd23f';
        for (const [x, y, k] of [[0.6, 0.2, 0.8], [0.78, 0.1, 1], [0.32, 0.12, 0.7]]) { // the notes
          g.beginPath(); g.ellipse(s * x, s * (y + 0.12 * k), s * 0.045 * k, s * 0.035 * k, -0.4, 0, 7); g.stroke(); g.fill();
          g.lineWidth = 4; g.beginPath(); g.moveTo(s * (x + 0.04 * k), s * (y + 0.12 * k)); g.lineTo(s * (x + 0.04 * k), s * y); g.lineTo(s * (x + 0.09 * k), s * (y + 0.03 * k)); g.stroke(); g.lineWidth = 7;
        }
      }
      if (name === 'crests') { // the Dilophosaurus' own trick (the second wave): its head with the two red crests, bobbing side to side, a note
        g.lineJoin = g.lineCap = 'round';
        g.strokeStyle = '#fff'; g.lineWidth = s * 0.035;
        for (const sd of [-1, 1]) for (const r of [0.36, 0.44]) { g.beginPath(); g.arc(s * 0.5, s * 0.55, s * r, sd > 0 ? -0.5 : Math.PI - 0.3, sd > 0 ? 0.3 : Math.PI + 0.5); g.stroke(); } // (side to side!)
        g.lineWidth = 7;
        g.lineWidth = 5;
        for (const [x, h] of [[0.36, 0.32], [0.48, 0.26]]) { // the two thin crests, red with a white rim, tallest at the back
          g.fillStyle = '#ff4a32'; g.beginPath(); g.moveTo(s * (x - 0.06), s * 0.52); g.quadraticCurveTo(s * (x - 0.07), s * (0.52 - h), s * (x + 0.01), s * (0.52 - h)); g.quadraticCurveTo(s * (x + 0.08), s * (0.52 - h * 0.6), s * (x + 0.16), s * 0.52); g.closePath(); g.stroke(); g.fill();
        }
        g.lineWidth = 7;
        g.fillStyle = '#b3c832'; g.beginPath(); // the head: a long low snout to the right, the neck down from it
        g.moveTo(s * 0.3, s * 0.98); g.quadraticCurveTo(s * 0.26, s * 0.62, s * 0.38, s * 0.52);
        g.quadraticCurveTo(s * 0.5, s * 0.44, s * 0.68, s * 0.5); g.quadraticCurveTo(s * 0.82, s * 0.54, s * 0.84, s * 0.6);
        g.quadraticCurveTo(s * 0.8, s * 0.66, s * 0.64, s * 0.66); g.quadraticCurveTo(s * 0.54, s * 0.68, s * 0.52, s * 0.76);
        g.quadraticCurveTo(s * 0.5, s * 0.86, s * 0.54, s * 0.98); g.closePath(); g.stroke(); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(s * 0.46, s * 0.55, s * 0.03, 0, 7); g.fill(); // eye
        g.drawImage(fxTexture('spark').image, s * 0.62, s * 0.08, s * 0.2, s * 0.2);
      }
      if (name === 'tummy') { // the Therizinosaurus' own trick (the second wave): sitting, its big round tummy, a long-clawed hand scratching it, a happy heart
        g.lineJoin = g.lineCap = 'round';
        g.strokeStyle = '#fff'; g.lineWidth = 7; g.fillStyle = '#dcb878';
        for (const x of [0.36, 0.62]) { g.beginPath(); g.ellipse(s * x, s * 0.92, s * 0.1, s * 0.05, 0, 0, 7); g.stroke(); g.fill(); } // its feet
        g.beginPath(); // the long neck up to the small head (to the left), the round body
        g.moveTo(s * 0.4, s * 0.5); g.quadraticCurveTo(s * 0.3, s * 0.3, s * 0.3, s * 0.18); g.quadraticCurveTo(s * 0.3, s * 0.08, s * 0.2, s * 0.1);
        g.quadraticCurveTo(s * 0.08, s * 0.12, s * 0.08, s * 0.18); g.quadraticCurveTo(s * 0.12, s * 0.22, s * 0.2, s * 0.22); g.quadraticCurveTo(s * 0.22, s * 0.36, s * 0.3, s * 0.5);
        g.closePath(); g.stroke(); g.fill();
        g.beginPath(); g.ellipse(s * 0.5, s * 0.66, s * 0.28, s * 0.27, 0, 0, 7); g.stroke(); g.fill();
        g.fillStyle = '#b04a26'; g.beginPath(); g.ellipse(s * 0.27, s * 0.11, s * 0.05, s * 0.025, -0.6, 0, 7); g.fill(); // russet head feathers
        g.fillStyle = '#3a332d'; g.beginPath(); g.arc(s * 0.19, s * 0.15, s * 0.022, 0, 7); g.fill(); // a happy shut eye
        g.fillStyle = '#fbf0d8'; g.beginPath(); g.ellipse(s * 0.5, s * 0.7, s * 0.19, s * 0.2, 0, 0, 7); g.fill(); // the pale round tummy
        g.strokeStyle = '#d8b880'; g.lineWidth = s * 0.025;
        for (const x of [0.42, 0.5, 0.58]) { g.beginPath(); g.moveTo(s * x, s * 0.6); g.lineTo(s * (x - 0.03), s * 0.78); g.stroke(); } // scratch scratch
        g.strokeStyle = '#fff'; g.lineWidth = 6; g.fillStyle = '#dcb878';
        g.beginPath(); g.ellipse(s * 0.74, s * 0.58, s * 0.07, s * 0.06, 0, 0, 7); g.stroke(); g.fill(); // the hand …
        g.fillStyle = '#3a332d';
        for (const [dx, dy] of [[-0.03, -0.02], [0, 0.02], [0.02, 0.06]]) { // … and its three long dark claws, curled onto the tummy
          g.beginPath(); g.moveTo(s * (0.72 + dx), s * (0.56 + dy)); g.quadraticCurveTo(s * (0.66 + dx), s * (0.72 + dy), s * (0.55 + dx), s * (0.72 + dy)); g.quadraticCurveTo(s * (0.66 + dx), s * (0.64 + dy), s * (0.76 + dx), s * (0.55 + dy)); g.closePath(); g.fill();
        }
        g.drawImage(fxTexture('heart').image, s * 0.68, s * 0.06, s * 0.26, s * 0.26);
      }
      if (name === 'speak') { // the speak trick (#71): a wide-open mouth and sound waves coming out of it
        const mx = s * 0.33, my = s * 0.52;
        g.lineJoin = g.lineCap = 'round';
        g.fillStyle = '#e94b5f'; g.strokeStyle = '#fff'; g.lineWidth = 7;
        g.beginPath(); g.ellipse(mx, my, s * 0.22, s * 0.25, 0, 0, 7); g.stroke(); g.fill(); // the lips
        g.fillStyle = '#5a1f2e'; g.beginPath(); g.ellipse(mx, my + s * 0.01, s * 0.15, s * 0.18, 0, 0, 7); g.fill(); // inside
        g.save(); g.beginPath(); g.ellipse(mx, my + s * 0.01, s * 0.15, s * 0.18, 0, 0, 7); g.clip();
        g.fillStyle = '#ff8fa3'; g.beginPath(); g.ellipse(mx, my + s * 0.17, s * 0.13, s * 0.09, 0, 0, 7); g.fill(); // the tongue
        g.fillStyle = '#fff'; for (const x of [-0.09, -0.03, 0.03, 0.09]) { g.beginPath(); g.moveTo(mx + s * (x - 0.028), my - s * 0.2); g.lineTo(mx + s * (x + 0.028), my - s * 0.2); g.lineTo(mx + s * x, my - s * 0.1); g.closePath(); g.fill(); } // teeth
        g.restore();
        for (const [r, w] of [[0.33, 1], [0.46, 0.95], [0.59, 0.9]]) { // three waves, white-edged
          for (const [lw, c] of [[s * 0.075, '#fff'], [s * 0.045, '#ff8a3d']]) { g.strokeStyle = c; g.lineWidth = lw * w; g.beginPath(); g.arc(mx, my, s * r, -0.62, 0.62); g.stroke(); }
        }
      }
      return cv;
    });
  }

  /** Canvas for anything a thought bubble or button may ask for by name. */
  get(name) {
    if (['fern', 'fruit', 'meat', 'fish', 'ball', 'stick', 'trampoline', 'frisbee', 'drum', 'kite', 'tugrope', 'bigball', 'sandpit', 'seesaw', 'sprinkler', 'hulahoop', 'bowling', 'ballpit', 'plaster', 'medicine', 'poop', 'toothbrush', 'sponge', 'can'].includes(name)) return this.item(name);
    return this.symbol(name);
  }
}

/** Inline SVG symbols for buttons (white line art on the coloured button). */
const P = (d, extra = '') => `<path d="${d}" ${extra}/>`;
const SVG = {
  moon: P('M40 8a24 24 0 1 0 16 42A20 20 0 0 1 40 8z', 'fill="#ffe58a" stroke="#fff" stroke-width="3" stroke-linejoin="round"') + P('M14 14l1.8 4.2L20 20l-4.2 1.8L14 26l-1.8-4.2L8 20l4.2-1.8z', 'fill="#fff"'),
  sun: '<circle cx="32" cy="32" r="13" fill="#ffd53d" stroke="#fff" stroke-width="3"/>' + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<rect x="30" y="4" width="4" height="10" rx="2" fill="#fff" transform="rotate(${a} 32 32)"/>`).join(''),
  call: P('M10 26v12h9l17 12V14L19 26z', 'fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round"') + P('M43 23a12 12 0 0 1 0 18M49 16a21 21 0 0 1 0 32', 'fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"'),
  gear: P('M32 21a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm0-15l4 7 8-2 2 8 8 2-2 8 7 4-7 4 2 8-8 2-2 8-8-2-4 7-4-7-8 2-2-8-8-2 2-8-7-4 7-4-2-8 8-2 2-8 8 2z', 'fill="#fff" fill-rule="evenodd"'),
  speaker: P('M10 25v14h9l14 11V14L19 25z', 'fill="#fff"') + P('M41 24a10 10 0 0 1 0 16', 'fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"'),
  close: P('M16 16l32 32M48 16L16 48', 'stroke="#fff" stroke-width="7" stroke-linecap="round"'),
  left: P('M40 12L20 32l20 20', 'fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"'),
  right: P('M24 12l20 20-20 20', 'fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"'),
  play: P('M22 12l30 20-30 20z', 'fill="#fff" stroke="#fff" stroke-width="6" stroke-linejoin="round"'),
  none: '<circle cx="32" cy="32" r="20" fill="none" stroke="#fff" stroke-width="6"/>' + P('M18 46L46 18', 'stroke="#fff" stroke-width="6" stroke-linecap="round"'),
  star: P('M32 6l7.6 16.6 18.2 2-13.6 12.2 3.8 17.8L32 45.6l-16 9 3.8-17.8L6.2 24.6l18.2-2z', 'fill="#ffd53d" stroke="#fff" stroke-width="3" stroke-linejoin="round"'),
  egg: P('M32 6c-11 0-19 17-19 30a19 19 0 0 0 38 0C51 23 43 6 32 6z', 'fill="#fff7e0" stroke="#fff" stroke-width="3"') + '<circle cx="25" cy="30" r="4" fill="#ffb86b"/><circle cx="39" cy="40" r="5" fill="#8fd0f0"/><circle cx="35" cy="20" r="3" fill="#9be07b"/>',
  gift: '<rect x="10" y="26" width="44" height="30" rx="4" fill="#ff6f91" stroke="#fff" stroke-width="3"/><rect x="6" y="18" width="52" height="12" rx="4" fill="#ff8fab" stroke="#fff" stroke-width="3"/><rect x="28" y="18" width="8" height="38" fill="#ffe066"/>' + P('M32 18c-6-12-18-8-12 0zM32 18c6-12 18-8 12 0z', 'fill="#ffe066" stroke="#fff" stroke-width="3" stroke-linejoin="round"'),
  nest: '<ellipse cx="20" cy="30" rx="8.5" ry="11" fill="#fff7e0" stroke="#fff" stroke-width="2.5"/><ellipse cx="44" cy="30" rx="8.5" ry="11" fill="#d6efff" stroke="#fff" stroke-width="2.5"/><ellipse cx="32" cy="27" rx="9" ry="12" fill="#ffe1ea" stroke="#fff" stroke-width="2.5"/><circle cx="30" cy="24" r="2.4" fill="#ff8fab"/><circle cx="35" cy="31" r="2" fill="#ff8fab"/><circle cx="19" cy="28" r="2" fill="#ffb86b"/><circle cx="45" cy="29" r="2.2" fill="#6cc4ff"/>' + P('M4 36c2 14 12 20 28 20s26-6 28-20c-6 5-16 8-28 8S10 41 4 36z', 'fill="#c99a4c" stroke="#fff" stroke-width="3" stroke-linejoin="round"') + P('M12 46l8 2M26 50l9 0M42 49l8-3', 'stroke="#8f6a2e" stroke-width="2.5" stroke-linecap="round"'),
  hand: P('M26 58c-6-6-14-14-14-20 0-4 5-5 8-1V16a5 5 0 0 1 10 0v12c2-3 8-2 8 2 3-2 8-1 8 3 3-1 6 1 6 5 0 8-2 14-6 20z', 'fill="#fff" stroke="#3a4a66" stroke-width="3" stroke-linejoin="round"'),
  // an open hand, palm up, cupped: the food he took lies on it (#134)
  palm: P('M5 33c2-3 6-3 8 0 1-3 5-4 8-1 2-3 6-3 8 0 2-2 6-2 8 1h9c3-5 9-7 12-4 2 2 1 5-1 7-2 3-4 5-5 8-3 9-11 15-21 15S8 54 6 45c-1-4-2-8-1-12z', 'fill="#fff" stroke="#3a4a66" stroke-width="3" stroke-linejoin="round"') + P('M13 33c4 3 11 4 19 4s16-1 20-3', 'fill="none" stroke="#c9d6e8" stroke-width="2.5" stroke-linecap="round"'),
  paw: '<ellipse cx="32" cy="42" rx="13" ry="11" fill="#fff"/><ellipse cx="14" cy="28" rx="5.5" ry="7.5" fill="#fff" transform="rotate(-20 14 28)"/><ellipse cx="26" cy="17" rx="5.5" ry="8" fill="#fff"/><ellipse cx="40" cy="17" rx="5.5" ry="8" fill="#fff"/><ellipse cx="51" cy="28" rx="5.5" ry="7.5" fill="#fff" transform="rotate(20 51 28)"/>',
  // the album: a little book of dinosaurs
  // the whistle (calling them, notes/game-loop.md "Areas"): a round yellow whistle with its mouthpiece, and its sound
  whistle: P('M20 21h31a6 6 0 0 1 6 6v4a6 6 0 0 1-6 6H36', 'fill="#ffd53d" stroke="#fff" stroke-width="3" stroke-linejoin="round"') + '<circle cx="23" cy="39" r="16" fill="#ffd53d" stroke="#fff" stroke-width="3"/><circle cx="23" cy="39" r="6" fill="#c98a12"/>' + P('M43 13l3-8M52 16l8-5M34 12l-1-8', 'stroke="#fff" stroke-width="3.5" stroke-linecap="round"'),
  book: P('M32 14c-7-5-17-6-26-4v42c9-2 19-1 26 4 7-5 17-6 26-4V10c-9-2-19-1-26 4z', 'fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round"') + P('M32 14v42', 'stroke="#45c46a" stroke-width="3"') + '<circle cx="19" cy="30" r="6" fill="#ffb347"/><circle cx="45" cy="30" r="6" fill="#57b8ff"/>' + P('M12 42h14M38 42h14', 'stroke="#c9d6e8" stroke-width="3" stroke-linecap="round"'),
  box: P('M8 26h48l-4 28H12z', 'fill="#ffb347" stroke="#fff" stroke-width="3" stroke-linejoin="round"') + P('M5 16h54v10H5z', 'fill="#ffcf7a" stroke="#fff" stroke-width="3" stroke-linejoin="round"') + P('M32 6v15M25 15l7 7 7-7', 'fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"') + P('M24 38h16', 'stroke="#fff" stroke-width="4" stroke-linecap="round"'),
  camera: '<rect x="6" y="19" width="52" height="35" rx="9" fill="#fff"/>' + P('M21 20l5-9h12l5 9z', 'fill="#fff"') + '<circle cx="32" cy="36" r="12.5" fill="#3d4f7a"/><circle cx="32" cy="36" r="8" fill="#57b8ff"/><circle cx="29" cy="33" r="2.6" fill="#fff"/><rect x="45" y="24" width="8" height="5" rx="2.5" fill="#ffd53d"/>',
  binoculars: '<rect x="13" y="8" width="13" height="12" rx="4" fill="#fff"/><rect x="38" y="8" width="13" height="12" rx="4" fill="#fff"/><rect x="7" y="16" width="24" height="38" rx="11" fill="#fff"/><rect x="33" y="16" width="24" height="38" rx="11" fill="#fff"/><rect x="27" y="24" width="10" height="12" rx="2" fill="#fff"/><circle cx="19" cy="42" r="7.5" fill="#57b8ff"/><circle cx="45" cy="42" r="7.5" fill="#57b8ff"/><circle cx="16.5" cy="39.5" r="2.4" fill="#fff"/><circle cx="42.5" cy="39.5" r="2.4" fill="#fff"/>',
  // (the four promises on the page for parents)
  picture: '<rect x="8" y="12" width="48" height="40" rx="7" fill="none" stroke="#fff" stroke-width="5"/><circle cx="23" cy="26" r="5" fill="#fff"/>' + P('M12 46l13-12 9 8 8-10 12 14', 'fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"'),
  shield: P('M32 6l21 8v15c0 14-9 23-21 29C20 52 11 43 11 29V14z', 'fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"') + P('M22 31l8 8 13-15', 'fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"'),
  lock: '<rect x="14" y="28" width="36" height="27" rx="7" fill="#fff"/>' + P('M22 28v-8a10 10 0 0 1 20 0v8', 'fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"'),
  clock: '<circle cx="32" cy="32" r="23" fill="none" stroke="#fff" stroke-width="5"/>' + P('M32 18v14l9 6', 'fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"'),
  // a sunny green hill with a flower: in the close-up the door shows it, "back to the park"
  meadow: '<circle cx="46" cy="17" r="8" fill="#ffd53d" stroke="#fff" stroke-width="3"/>' + P('M3 58c4-20 18-30 32-24 8-6 20-3 26 8v16z', 'fill="#6cc24a" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"')
    + P('M14 50l-2-7M19 49l1-8M40 46l-1-7M46 47l3-6', 'stroke="#3f8f2f" stroke-width="2.6" stroke-linecap="round"') + '<circle cx="29" cy="43" r="4.2" fill="#ff7aa8" stroke="#fff" stroke-width="1.8"/><circle cx="29" cy="43" r="1.6" fill="#ffe066"/>',
  // (#84) "turn me": a phone with a little dinosaur on it turns sideways (the .ph group turns, css #turn)
  turn: '<g class="ph"><rect x="20" y="6" width="24" height="52" rx="5" fill="#3a4a66" stroke="#fff" stroke-width="3"/><rect x="23" y="12" width="18" height="40" rx="2" fill="#9fd98f"/>'
    + '<g transform="rotate(90 32 32)"><ellipse cx="30" cy="31" rx="9" ry="5.5" fill="#ff9d3c"/>' + P('M35 29l4-2', 'stroke="#ff9d3c" stroke-width="4" stroke-linecap="round"') + '<circle cx="41" cy="27" r="3.8" fill="#ff9d3c"/>' + P('M21.5 30l-7 3 7 1.5z', 'fill="#ff9d3c"') + P('M26 35.5v3.5M33 35.5v3.5', 'stroke="#ff9d3c" stroke-width="2.4" stroke-linecap="round"') + '<circle cx="42.2" cy="26.2" r="1" fill="#3a4a66"/></g></g>'
    + P('M52 42a22 22 0 0 0 0-20', 'fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" class="arrow"') + P('M47 25l5-4 3 6', 'fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" class="arrow"'),
  // full screen on (corners out) and off (corners in): a grown-up's button, behind a press-and-hold
  full: P('M10 25V10h15M39 10h15v15M54 39v15H39M25 54H10V39', 'fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"'),
  unfull: P('M25 10v15H10M39 10v15h15M54 39H39v15M10 39h15v15', 'fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"'),
  mic: '<rect x="24" y="8" width="16" height="30" rx="8" fill="#fff"/>' + P('M16 30a16 16 0 0 0 32 0M32 46v10M22 56h20', 'fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"'),
};

export function svgIcon(name) {
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${SVG[name] ?? ''}</svg>`;
}
