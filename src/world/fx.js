// FX: pooled sprite particles (hearts, stars, sparkles, Zzz…), ground ripples
// and the thought bubbles that float above a dinosaur's head.
import * as THREE from '../three.js';

const V3 = THREE.Vector3;
const _r = new V3(), _h = new V3(), _c = new V3();

function draw(size, fn) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d');
  fn(g, size);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function heartPath(g, s) {
  g.beginPath();
  g.moveTo(s * 0.5, s * 0.86);
  g.bezierCurveTo(s * 0.05, s * 0.55, s * 0.08, s * 0.16, s * 0.32, s * 0.16);
  g.bezierCurveTo(s * 0.43, s * 0.16, s * 0.5, s * 0.25, s * 0.5, s * 0.32);
  g.bezierCurveTo(s * 0.5, s * 0.25, s * 0.57, s * 0.16, s * 0.68, s * 0.16);
  g.bezierCurveTo(s * 0.92, s * 0.16, s * 0.95, s * 0.55, s * 0.5, s * 0.86);
  g.closePath();
}

export function starPath(g, cx, cy, R, r, n = 5) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n, rr = i % 2 ? r : R;
    g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  g.closePath();
}

const TEX = {};
function textures() {
  if (TEX.heart) return TEX;
  TEX.heart = draw(96, (g, s) => {
    heartPath(g, s); g.fillStyle = '#ff4f7b'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(s * 0.33, s * 0.32, s * 0.07, s * 0.045, -0.6, 0, 7); g.fill();
  });
  TEX.star = draw(96, (g, s) => {
    starPath(g, s / 2, s / 2 + 2, s * 0.44, s * 0.2); g.fillStyle = '#ffd53d'; g.fill(); g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.stroke();
  });
  TEX.spark = draw(64, (g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,244,180,0.9)'); gr.addColorStop(1, 'rgba(255,220,120,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(s / 2, 4); g.lineTo(s / 2, s - 4); g.moveTo(4, s / 2); g.lineTo(s - 4, s / 2); g.stroke();
  });
  TEX.zzz = draw(96, (g, s) => {
    g.font = `bold ${s * 0.8}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 8; g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.strokeText('z', s / 2, s / 2); g.fillStyle = '#6aa6ff'; g.fillText('z', s / 2, s / 2);
  });
  TEX.note = draw(96, (g, s) => {
    g.fillStyle = '#7a5cff'; g.strokeStyle = '#fff'; g.lineWidth = 5;
    g.beginPath(); g.ellipse(s * 0.36, s * 0.72, s * 0.15, s * 0.11, -0.4, 0, 7); g.fill(); g.stroke();
    g.beginPath(); g.rect(s * 0.47, s * 0.18, s * 0.06, s * 0.55); g.fill();
    g.beginPath(); g.moveTo(s * 0.5, s * 0.16); g.quadraticCurveTo(s * 0.8, s * 0.2, s * 0.76, s * 0.48); g.quadraticCurveTo(s * 0.68, s * 0.34, s * 0.5, s * 0.34); g.closePath(); g.fill();
  });
  TEX.puff = draw(64, (g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  });
  TEX.crumb = draw(32, (g, s) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(s / 2, s / 2, s * 0.4, 0, 7); g.fill(); });
  TEX.shell = draw(48, (g, s) => {
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(s * 0.1, s * 0.7); g.lineTo(s * 0.3, s * 0.15); g.lineTo(s * 0.6, s * 0.3); g.lineTo(s * 0.9, s * 0.2); g.lineTo(s * 0.8, s * 0.85); g.closePath(); g.fill();
  });
  TEX.confetti = draw(32, (g, s) => { g.fillStyle = '#fff'; g.fillRect(s * 0.2, s * 0.3, s * 0.6, s * 0.4); });
  TEX.bubble = draw(96, (g, s) => {
    const gr = g.createRadialGradient(s * 0.5, s * 0.5, s * 0.25, s * 0.5, s * 0.5, s * 0.47);
    gr.addColorStop(0, 'rgba(190,235,255,0.08)'); gr.addColorStop(0.85, 'rgba(170,225,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0.95)');
    g.fillStyle = gr; g.beginPath(); g.arc(s / 2, s / 2, s * 0.47, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.ellipse(s * 0.34, s * 0.3, s * 0.1, s * 0.06, -0.7, 0, 7); g.fill();
  });
  // a little storm cloud: "somebody is cross" (picture-book language, no words)
  TEX.cloud = draw(128, (g, s) => {
    g.fillStyle = '#6f7c93'; g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineJoin = 'round';
    g.beginPath();
    g.arc(s * 0.32, s * 0.46, s * 0.17, Math.PI * 0.5, Math.PI * 1.5);
    g.arc(s * 0.47, s * 0.32, s * 0.19, Math.PI, Math.PI * 1.9);
    g.arc(s * 0.68, s * 0.42, s * 0.17, Math.PI * 1.4, Math.PI * 0.5);
    g.closePath(); g.stroke(); g.fill();
    g.fillStyle = '#ffd53d'; g.strokeStyle = '#fff'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(s * 0.52, s * 0.6); g.lineTo(s * 0.4, s * 0.8); g.lineTo(s * 0.5, s * 0.8); g.lineTo(s * 0.44, s * 0.97); g.lineTo(s * 0.64, s * 0.74); g.lineTo(s * 0.54, s * 0.74); g.lineTo(s * 0.62, s * 0.6); g.closePath(); g.stroke(); g.fill();
  });
  TEX.tear = draw(64, (g, s) => {
    g.fillStyle = '#6cc4ff'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(s * 0.5, s * 0.08); g.bezierCurveTo(s * 0.5, s * 0.3, s * 0.82, s * 0.5, s * 0.82, s * 0.66); g.arc(s * 0.5, s * 0.66, s * 0.32, 0, Math.PI); g.bezierCurveTo(s * 0.18, s * 0.5, s * 0.5, s * 0.3, s * 0.5, s * 0.08); g.closePath(); g.stroke(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.ellipse(s * 0.4, s * 0.62, s * 0.06, s * 0.1, 0.4, 0, 7); g.fill();
  });
  // a nervous sweat drop (the games table, emotions of play test 2): paler and rounder than a tear, with a big shine and a
  // little white flick line, so it reads as "phew, hot!" and never as crying (it flies off the top of the head, outwards)
  TEX.sweat = draw(64, (g, s) => {
    g.fillStyle = '#bfefff'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(s * 0.5, s * 0.06); g.bezierCurveTo(s * 0.52, s * 0.3, s * 0.84, s * 0.46, s * 0.84, s * 0.64); g.arc(s * 0.5, s * 0.64, s * 0.34, 0, Math.PI); g.bezierCurveTo(s * 0.16, s * 0.46, s * 0.48, s * 0.3, s * 0.5, s * 0.06); g.closePath(); g.stroke(); g.fill();
    g.strokeStyle = '#4fb6e8'; g.lineWidth = 3; g.beginPath(); g.arc(s * 0.5, s * 0.64, s * 0.24, 0.2, Math.PI - 0.2); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(s * 0.38, s * 0.56, s * 0.09, s * 0.15, 0.45, 0, 7); g.fill();
  });
  // a raindrop: a short soft streak (world/weather.js draws the rain as points with this picture)
  TEX.drop = draw(32, (g, s) => {
    const gr = g.createLinearGradient(0, 0, 0, s);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(240,248,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(s / 2, s / 2, s * 0.1, s * 0.46, 0, 0, 7); g.fill();
  });
  // a butterfly (white, tinted per particle): flowers that were watered (world/garden.js)
  TEX.fly = draw(64, (g, s) => {
    g.lineWidth = 3; g.strokeStyle = '#3a2a40'; g.fillStyle = '#fff';
    for (const d of [-1, 1]) {
      g.beginPath(); g.ellipse(s / 2 + d * s * 0.2, s * 0.36, s * 0.19, s * 0.23, d * 0.5, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(s / 2 + d * s * 0.15, s * 0.68, s * 0.13, s * 0.15, -d * 0.4, 0, 7); g.fill(); g.stroke();
    }
    g.fillStyle = '#3a2a40'; g.beginPath(); g.ellipse(s / 2, s / 2, s * 0.045, s * 0.26, 0, 0, 7); g.fill();
  });
  // a sound wave: an arc on the right of the picture, turned to point away from a calling mouth (#71)
  TEX.wave = draw(128, (g, s) => {
    g.lineCap = 'round';
    for (const [w, c] of [[s * 0.13, 'rgba(60,50,90,0.35)'], [s * 0.09, '#fff'], [s * 0.045, '#ffb02e']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(s / 2, s / 2, s * 0.38, -0.85, 0.85); g.stroke(); }
  });
  TEX.ring = draw(128, (g, s) => {
    g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 9; g.beginPath(); g.arc(s / 2, s / 2, s * 0.42, 0, 7); g.stroke();
  });
  return TEX;
}
export function fxTexture(name) { return textures()[name]; }

const CONFETTI = [0xff5e7e, 0xffd23f, 0x4fd1ff, 0x7be07b, 0xb18cff, 0xff9f43];

export class Fx {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.pool = [];
    this.live = [];
    this.rings = [];
    this.bubbles = [];
    this.badges = [];
    /** How much of the screen's height, from the top, something covers (the rain clouds' band, weather.js): no thought bubble goes there. */
    this.cover = 0;
    textures();
    this.ringGeo = new THREE.PlaneGeometry(1, 1); this.ringGeo.rotateX(-Math.PI / 2);
  }

  /** Highest a thought bubble's top edge may be now (screen units, 1 = the top edge). */
  /** Highest a thought bubble's top edge may be, as the screen's y (1 = top edge): under the rain clouds' band while it is down. */
  get bubbleTop() { return 1 - 2 * Math.max(BUBBLE_TOP_PX, this.cover); }

  _sprite(tex) {
    let s = this.pool.pop();
    if (!s) { s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false })); s.renderOrder = 20; }
    s.material.map = tex; s.material.color.set(0xffffff); s.material.opacity = 1; s.material.rotation = 0;
    s.material.blending = THREE.NormalBlending;
    this.scene.add(s);
    return s;
  }

  /**
   * Spawn n particles of a kind at pos.
   * opts: speed, up, gravity, life, size, spread, color(s), spin, grow; dir {x, z}: thrown that way (a cone of ±cone rad, default 0.5) instead of all round
   */
  burst(kind, pos, n = 6, o = {}) {
    if (this.live.length > 220) return;
    const tex = textures()[kind];
    for (let i = 0; i < n; i++) {
      const s = this._sprite(tex);
      const a = o.dir ? Math.atan2(o.dir.z, o.dir.x) + (Math.random() - 0.5) * 2 * (o.cone ?? 0.5) : Math.random() * Math.PI * 2;
      const sp = (o.speed ?? 1.2) * (0.5 + Math.random() * 0.8);
      const spread = o.spread ?? 0.25;
      s.position.set(pos.x + (Math.random() - 0.5) * spread, pos.y + (Math.random() - 0.5) * spread, pos.z + (Math.random() - 0.5) * spread);
      const size = (o.size ?? 0.4) * (0.7 + Math.random() * 0.6);
      s.scale.setScalar(size * 0.01);
      if (o.colors) s.material.color.set(o.colors[Math.floor(Math.random() * o.colors.length)]);
      else if (o.color != null) s.material.color.set(o.color);
      if (o.additive) s.material.blending = THREE.AdditiveBlending;
      if (o.rot != null) s.material.rotation = o.rot;
      this.live.push({
        s, size, age: -(o.stagger ?? 0) * i, life: (o.life ?? 1.2) * (0.8 + Math.random() * 0.4),
        vx: Math.cos(a) * sp * (o.flat ?? 1), vy: (o.up ?? 1.6) * (0.7 + Math.random() * 0.6), vz: Math.sin(a) * sp * (o.flat ?? 1) * (o.dir ? 1 : 0.6),
        g: o.gravity ?? 0, spin: (o.spin ?? 0) * (Math.random() - 0.5) * 2, grow: o.grow ?? 0, sway: o.sway ?? 0, phase: Math.random() * 6,
      });
    }
  }

  hearts(pos, n = 4) { this.burst('heart', pos, n, { speed: 0.5, up: 1.3, life: 1.4, size: 0.5, sway: 0.5, stagger: 0.09 }); }
  stars(pos, n = 6) { this.burst('star', pos, n, { speed: 1.8, up: 2.6, gravity: -5, life: 1.1, size: 0.42, spin: 4 }); }
  sparkle(pos, n = 8, size = 0.4) { this.burst('spark', pos, n, { speed: 1.2, up: 0.8, life: 0.7, size, additive: true, spread: 0.5 }); }
  puff(pos, n = 6, color = 0xffffff, size = 0.8) { this.burst('puff', pos, n, { speed: 0.9, up: 0.5, life: 0.7, size, color, grow: 1.2 }); }
  zzz(pos) { this.burst('zzz', pos, 1, { speed: 0.15, up: 0.7, life: 2.2, size: 0.5, sway: 0.4, grow: 0.5 }); }
  notes(pos, n = 2) { this.burst('note', pos, n, { speed: 0.5, up: 1.2, life: 1.5, size: 0.5, sway: 0.6, colors: [0x7a5cff, 0xff5e9e, 0x2fb8ff, 0xffa53d] }); }
  /** One sound wave rolling out of a mouth at pos, the way the head points (dir, a unit-ish vector), size m across at first (#71). */
  calls(pos, dir, size = 0.5) {
    if (this.live.length > 220) return;
    const s = this._sprite(textures().wave), cam = this.camera;
    // (it rolls across the picture, never at the camera: towards the camera a wave grew to fill the screen)
    const f = cam.getWorldDirection(_u), k = dir.dot(f);
    const d = _x.copy(dir).addScaledVector(f, -k);
    if (d.lengthSq() < 1e-4) d.set(0, 1, 0);
    d.normalize();
    _v.copy(pos).project(cam); _w.copy(pos).add(d).project(cam);
    s.material.rotation = Math.atan2((_w.y - _v.y) / (cam.aspect || 1), _w.x - _v.x); // (the arc bulges the way the head points on the screen)
    s.position.copy(pos);
    s.scale.setScalar(size * 0.01);
    this.live.push({ s, size, age: 0, life: 0.75, vx: d.x * size * 1.6, vy: d.y * size * 1.6, vz: d.z * size * 1.6, g: 0, spin: 0, grow: 1.6, sway: 0, phase: 0 });
  }

  crumbs(pos, color, n = 5) { this.burst('crumb', pos, n, { speed: 1.2, up: 1.6, gravity: -7, life: 0.6, size: 0.13, color }); }
  confetti(pos, n = 40) { this.burst('confetti', pos, n, { speed: 3, up: 5, gravity: -6, life: 2.2, size: 0.22, colors: CONFETTI, spin: 9, spread: 0.4 }); }
  shells(pos, color, n = 10) { this.burst('shell', pos, n, { speed: 2.4, up: 3.6, gravity: -9, life: 1.3, size: 0.3, color, spin: 7 }); }

  butterflies(pos, n = 3) { this.burst('fly', pos, n, { speed: 0.45, up: 0.55, life: 3.4, size: 0.34, sway: 1.1, spin: 1.5, spread: 0.5, colors: [0xffd23f, 0xff8fc0, 0x8fd3ff, 0xffa64f, 0xc6a2ff], stagger: 0.15 }); }
  /** Foam while washing: soap bubbles and a soft white puff. */
  foam(pos, n = 4, size = 0.22) { this.burst('bubble', pos, n, { speed: 0.5, up: 0.7, life: 0.9, size, spread: size, grow: 0.3 }); this.burst('puff', pos, 2, { speed: 0.3, up: 0.3, life: 0.6, size: size * 2.2, grow: 0.8 }); }
  /** Water: little drops that fall and bounce (from the watering can, or a splash). */
  drops(pos, n = 5, o = {}) { this.burst('crumb', pos, n, { speed: 0.6, up: 0.4, gravity: -9, life: 0.7, size: 0.09, color: 0x9fdcff, spread: 0.12, ...o }); }

  /**
   * A nervous sweat drop (the games table): flicked off the top of the head, outwards to one side and a little up, then
   * it falls away. Never down the cheek: that would read as a tear. side: +1 to the camera's right, -1 left (else turn about).
   */
  sweat(actor, n = 1, side = 0) {
    const cam = this.camera, right = _r.setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize(), m = actor.model;
    const head = m.boneWorld('head', _h), toCam = _c.copy(cam.position).sub(head).normalize();
    this.sweats = (this.sweats ?? 0) + n; // (for the tests)
    for (let i = 0; i < n; i++) {
      const sd = side || ((this._swSide = -(this._swSide || 1)));
      // over the eye on that side of the picture, a little out and in front of the head (at the table the head fills its
      // column: there is no room beside it): it pops out there, rises a little, then slides off outwards and away. Sized
      // by the eye, so it reads the same on a baby and a Brachiosaurus.
      const eyes = (m.eyes ?? []).map((e) => ({ e, p: e.socket.getWorldPosition(new V3()) }));
      const eye = eyes.sort((a, b) => sd * (b.p.clone().sub(head).dot(right) - a.p.clone().sub(head).dot(right)))[0];
      const r = (eye?.e.r ?? m.dims.headLen * 0.12) * m.scale, p = eye ? eye.p : head.clone();
      p.addScaledVector(right, sd * r * 0.7).addScaledVector(toCam, r * 1.6); p.y += r * 1.7;
      this.burst('sweat', p, 1, { dir: { x: right.x * sd, z: right.z * sd }, cone: 0.1, speed: r * 0.9, up: r * 1.6, gravity: -r * 6, life: 1.1, size: r * 2.4, spread: 0.005, rot: -sd * 0.5, flat: 1 });
    }
  }

  tears(pos, n = 1) { this.burst('tear', pos, n, { speed: 0.25, up: 0.2, gravity: -3.2, life: 0.9, size: 0.2, spread: 0.1 }); }

  /** A small picture that hovers over an actor's head for a while ('cloud' = cross). */
  badge(actor, kind, time = 3) {
    for (const b of this.badges) if (b.actor === actor && b.kind === kind) { b.time = Math.max(b.time, b.age + time); return b; }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures()[kind], transparent: true, depthWrite: false, depthTest: false, fog: false }));
    s.renderOrder = 29;
    this.scene.add(s);
    const b = { s, actor, kind, age: 0, time };
    this.badges.push(b);
    return b;
  }

  clearBadge(actor, kind = null) { for (const b of this.badges) if (b.actor === actor && (!kind || b.kind === kind)) b.time = Math.min(b.time, b.age + 0.2); }

  /** Expanding ring on the ground where a finger landed. */
  ripple(pos, color = 0xffffff, size = 1.6) {
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ map: textures().ring, transparent: true, depthWrite: false, color, fog: false }));
    m.position.set(pos.x, 0.04, pos.z);
    m.renderOrder = 5;
    this.scene.add(m);
    this.rings.push({ m, age: 0, size });
  }

  /**
   * Thought bubble above an actor. icon = canvas / image to draw inside.
   * Returns a handle; bubbles remove themselves after `time` seconds.
   */
  bubble(actor, icon, time = 3.5) {
    for (const b of this.bubbles) if (b.actor === actor) b.age = Math.max(b.age, b.time - 0.2);
    const tex = this._bubbleTex(icon, 1);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, fog: false }));
    s.renderOrder = 30;
    this.scene.add(s);
    const b = { s, actor, age: 0, time, tex, icon, drawn: 1 };
    this.bubbles.push(b);
    return b;
  }

  /**
   * The picture of a thought bubble with this icon in it, its tail on that side (1: the bubble right of the head,
   * the tail down to the left; -1: the other way). Drawn once per icon and side and kept (#79: every bubble used
   * to draw a canvas of its own); the icons are cached canvases too, so there are only so many. Only the tail
   * moves: mirroring the whole texture mirrored the picture in it too (#82).
   */
  _bubbleTex(icon, side) {
    const key = icon ?? 'none', m = (this._bubbleTexs ??= new Map());
    let e = m.get(key);
    if (!e) m.set(key, (e = {}));
    return (e[side] ??= draw(160, (g, s) => {
      const x = (u) => (side < 0 ? 1 - u : u) * s;
      g.fillStyle = '#fff'; g.strokeStyle = 'rgba(40,60,90,0.35)'; g.lineWidth = 4;
      g.beginPath(); g.arc(s * 0.5, s * 0.42, s * 0.38, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.arc(x(0.3), s * 0.86, s * 0.075, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.arc(x(0.2), s * 0.96, s * 0.035, 0, 7); g.fill(); g.stroke();
      if (icon) g.drawImage(icon, s * 0.22, s * 0.14, s * 0.56, s * 0.56);
    }));
  }

  /** The thought bubble (one that stays: a wish's) under this screen point, generously (a finger is wide), or null. */
  bubbleAt(x, y) {
    let best = null, bd = 1e9;
    for (const b of this.bubbles) {
      if (!b.sr || b.time < 1e5 || !b.s.visible) continue;
      const d = Math.hypot(x - b.sx, y - b.sy) / (b.sr + 12);
      if (d < 1 && d < bd) { bd = d; best = b; }
    }
    return best;
  }

  /** A little bounce of this dinosaur's bubble. */
  bump(actor) { for (const b of this.bubbles) if (b.actor === actor && b.time >= 1e5) b.bump = 0.45; }

  clearBubble(actor) { for (const b of this.bubbles) if (b.actor === actor) b.age = Math.max(b.age, b.time - 0.2); }

  update(dt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      p.age += dt;
      if (p.age < 0) { p.s.visible = false; continue; }
      p.s.visible = true;
      const u = p.age / p.life;
      if (u >= 1) { this.scene.remove(p.s); this.pool.push(p.s); this.live.splice(i, 1); continue; }
      p.vy += p.g * dt;
      p.s.position.x += (p.vx + Math.sin(p.age * 3 + p.phase) * p.sway) * dt;
      p.s.position.y += p.vy * dt;
      p.s.position.z += p.vz * dt;
      if (p.g && p.s.position.y < 0.05) { p.s.position.y = 0.05; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; }
      const pop = Math.min(1, p.age * 8);
      p.s.scale.setScalar(p.size * pop * (1 + p.grow * u));
      p.s.material.opacity = u > 0.7 ? (1 - u) / 0.3 : 1;
      p.s.material.rotation += p.spin * dt;
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      const u = r.age / 0.6;
      if (u >= 1) { this.scene.remove(r.m); r.m.material.dispose(); this.rings.splice(i, 1); continue; }
      r.m.scale.setScalar(r.size * (0.3 + u));
      r.m.material.opacity = 1 - u;
    }
    // Badges and thought bubbles are placed on the screen, beside their dinosaur's head, and only then
    // put into the world: whatever the camera does (a zoom, a close-up, a turned screen) they stay with
    // their dinosaur, at a size that can be seen on a phone and does not fill a close-up (#67).
    const cam = this.camera;
    cam.updateMatrixWorld();
    const W = window.innerWidth || 1, H = window.innerHeight || 1, short = Math.min(W, H);
    const topY = Math.max(BUBBLE_TOP_PX * H, this.cover * H, this.topPx?.() ?? 0); // (the close-up's faces and name at the top would cover a bubble; so would the rain clouds' band while it is down, #74)
    for (let i = this.badges.length - 1; i >= 0; i--) {
      const b = this.badges[i];
      b.age += dt;
      if (b.age >= b.time || b.actor.removed) { this.scene.remove(b.s); b.s.material.dispose(); this.badges.splice(i, 1); continue; }
      const k = Math.min(1, b.age * 6) * Math.min(1, (b.time - b.age) * 5);
      const at = this._onScreen(b.actor, W, H);
      if (!at) { b.s.visible = false; continue; }
      b.s.visible = true;
      const S = THREE.MathUtils.clamp(0.72 * at.perM, 40, 0.13 * short);
      const above = at.y - 0.62 * S, y = Math.max(topY + S / 2, above + Math.sin(b.age * 3) * 0.05 * S);
      // no room above the head (a close-up on a short screen): like a bubble, it slides down and sits
      // beside the head, not on its eyes (#82); on the other side from its bubble, else on the side with room.
      // (Aside as soon as it comes down at all: by the time it would touch the head it is half its size aside)
      const drop = Math.max(0, topY + S / 2 - above);
      let x = at.x;
      if (drop > 0) {
        const m = b.actor.model, clear = 0.5 * S + 0.4 * m.dims.headLen * m.scale * at.perM, bub = this.bubbles.find((o) => o.actor === b.actor && o.side);
        let side = bub ? -bub.side : (b.side ?? (at.x > W * 0.5 ? -1 : 1));
        if ((side > 0 ? W - S / 2 - at.x : at.x - S / 2) < clear && (side > 0 ? at.x - S / 2 : W - S / 2 - at.x) >= clear) side = -side; // (no room there: the other side)
        b.side = side;
        x += side * Math.min(drop * 4.2, clear);
      }
      x = THREE.MathUtils.clamp(x + Math.sin(b.age * 23) * 0.02 * S, S / 2, W - S / 2);
      this._put(b.s, x, y, at, W, H);
      b.s.scale.setScalar((S / at.perM) * k * (1 + 0.06 * Math.sin(b.age * 9)));
    }
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.age += dt;
      if (b.age >= b.time || b.actor.removed) { this.scene.remove(b.s); b.s.material.dispose(); this.bubbles.splice(i, 1); continue; } // (its picture is kept: _bubbleTex)
      const k = Math.min(1, b.age * 6) * Math.min(1, (b.time - b.age) * 6);
      b.bump = Math.max(0, (b.bump ?? 0) - dt); // (a bounce: "me! it is for me!", or the pop of a tap on it)
      const pop = k * (1 + 0.12 * Math.sin(b.age * 5)) * (1 + (b.bump > 0 ? 0.3 * Math.sin((1 - b.bump / 0.45) * Math.PI) : 0));
      const at = this._onScreen(b.actor, W, H);
      b.sr = 0;
      if (!at) { b.s.visible = false; continue; }
      b.s.visible = true;
      // 1.05 m in the park; never smaller than a picture a child can make out on a phone, never more than a fifth of the screen
      const S = THREE.MathUtils.clamp(1.05 * at.perM, 56, 0.22 * short);
      // up and to the right of the head; to the left when the head is near the right edge (the tail then points the other way)
      b.side = b.side === -1 ? (at.x < W * 0.55 ? 1 : -1) : (at.x > W * 0.7 ? -1 : 1);
      const top = topY + S / 2;
      let y = at.y - 0.57 * S + Math.sin(b.age * 2) * 0.05 * S;
      // no room above the head (a very tall dinosaur, or the head near the top in a close-up): the
      // bubble slides down and sits beside the head instead of on it
      const drop = Math.max(0, top - y);
      y += drop;
      let x = at.x + b.side * (0.33 * S + Math.min(drop, 0.75 * S));
      x = THREE.MathUtils.clamp(x, S / 2 + 4, W - S / 2 - 4);
      y = Math.min(y, H - S / 2);
      this._put(b.s, x, y, at, W, H);
      b.s.scale.setScalar((S / at.perM) * pop);
      b.sx = x; b.sy = y; b.sr = k > 0.5 ? 0.42 * S : 0; // (where it is on the screen: a tap on it is "show me", Fx.bubbleAt)
      const side = b.side < 0 ? -1 : 1;
      if (b.drawn !== side) { b.drawn = side; b.tex = b.s.material.map = this._bubbleTex(b.icon, side); } // (the tail to the other side; the picture stays the right way round)
    }
  }

  /** Where an actor's head is on the screen (px) and how many pixels a metre is there; null when behind the camera. */
  _onScreen(actor, W, H) {
    const cam = this.camera, p = actor.bubbleAnchor(_v);
    const fwd = _f.set(0, 0, -1).applyQuaternion(cam.quaternion);
    const dist = _w.copy(p).sub(cam.position).dot(fwd);
    if (dist < cam.near * 2) return null;
    _w.copy(p).project(cam);
    if (Math.abs(_w.x) > 1.08 || _w.y < -1.1 || _w.y > 1.5) return null; // (its dinosaur is out of the picture: so is its bubble)
    return { x: (_w.x + 1) / 2 * W, y: (1 - _w.y) / 2 * H, z: _w.z, perM: H / (2 * dist * Math.tan((cam.fov * Math.PI) / 360)) };
  }

  /** Put a sprite where a screen point is, at the depth of the head it belongs to. */
  _put(sprite, x, y, at, W, H) {
    sprite.position.set((x / W) * 2 - 1, 1 - (y / H) * 2, at.z).unproject(this.camera);
  }
}

const _v = new V3(), _w = new V3(), _f = new V3(), _u = new V3(), _x = new V3();
/** Highest a thought bubble's top edge may be on the screen, from the top, as a share of its height. */
const BUBBLE_TOP_PX = 0.05;
