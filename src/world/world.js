// World: sky, ground, scenery, lighting, day/night and camera framing.
// The playable area is an ellipse on the ground plane (y = 0) centred on the
// origin; the camera looks at it from +Z. Themes only change colours and the
// plant mix, so switching place is instant.
import * as THREE from '../three.js';
import { GeoBuf, fern, palm, conifer, treefern, bigleaf, rock, bush, grassTuft, flower, hill, makeRng, col } from './props.js';
import { makeDecor } from './decor.js';

const V3 = THREE.Vector3;
const lerp = THREE.MathUtils.lerp;
/** How far fingers (or the mouse wheel) may zoom: 1 = the whole park fits the screen. */
export const ZOOM_MIN = 0.8, ZOOM_MAX = 3.2;
/** Height (m) up to which the overview leaves room for a thought bubble above the head (`_layout`). */
const TALL_CAP = 2.1;
/**
 * The long-necks' far hill, round this point (world/sights.js). The tall trees in a lane from the
 * park towards it are left out, so that the binoculars can see it from every park size: from a small
 * park the tree wall hid nearly all of the hill (made for the far meadow, #5, which lived there).
 */
const MEADOW_AT = { x: -22, z: -53 };
const LANE = { x0: 0, z0: 12, half: 2 };
/** Does a tree (its crown: middle x, z and radius r) reach into the lane to the far hill? */
const inLane = (x, z, r) => {
  if (z > -2.5) return false;
  const dx = MEADOW_AT.x - LANE.x0, dz = MEADOW_AT.z - LANE.z0, L = Math.hypot(dx, dz);
  return Math.abs((x - LANE.x0) * dz - (z - LANE.z0) * dx) / L < LANE.half + r * 0.55;
};

/**
 * Themes. Colours are sRGB hex. `plants` weights choose what grows around the
 * paddock; `ground` = [base, dark, light] used by the ground texture.
 */
export const THEMES = {
  valley: {
    sky: [0x3f93dd, 0xbfe6f7], fog: 0xcdeaf2, ground: [0x7db557, 0x5f9a42, 0x9ccc6e], dirt: 0xb99a6b,
    hills: [0x5d9a5f, 0x8fbf7a], far: [0x7fa6b8, 0xa9c7d1], volcano: true,
    leaf: 0x58a646, leafDark: 0x2f6e35, pine: 0x3d7f4a, pineDark: 0x245238, bark: 0x6b4c33, barkLight: 0x9a7a55,
    rock: [0x7c7a74, 0xa9a69c], grass: [0x4f9440, 0x9ad06a], flowers: [0xff7aa8, 0xffe066, 0xffffff, 0xc58bff],
    plants: { palm: 3, conifer: 2, fern: 4, bush: 2, rock: 2 },
  },
  beach: {
    sky: [0x2f9fe6, 0xc9f1ff], fog: 0xd8f3fb, ground: [0xecd9a0, 0xdcc486, 0xf7eac0], dirt: 0xe2cc94,
    hills: [0x6fb072, 0xa4d08a], far: [0x86b9d6, 0xb6dbe8], water: true,
    leaf: 0x5cb04c, leafDark: 0x2f7a3a, pine: 0x3d7f4a, pineDark: 0x245238, bark: 0x7a5a3c, barkLight: 0xa88962,
    rock: [0x9a8f80, 0xc7bca8], grass: [0x7fae58, 0xbcd98a], flowers: [0xff9f5a, 0xff6f91, 0xffffff],
    plants: { palm: 6, fern: 1, bush: 1, rock: 3 },
  },
  snow: {
    sky: [0x6aa9e0, 0xe6f4fb], fog: 0xe9f5fb, ground: [0xf3f8fb, 0xdde9f0, 0xffffff], dirt: 0xcfdde6,
    hills: [0xcfe0ea, 0xffffff], far: [0xb4cbe0, 0xe2eef5], snowfall: true,
    leaf: 0x4b8f5e, leafDark: 0x2b5a45, pine: 0x3c7a5e, pineDark: 0x234a40, bark: 0x5e4a3a, barkLight: 0x8a7460,
    rock: [0x8b949c, 0xdfe8ee], grass: [0xa8c8b8, 0xe6f2ee], flowers: [0xffffff, 0xbfe3ff],
    plants: { conifer: 7, rock: 3, bush: 1 },
  },
  desert: {
    sky: [0x4aa0de, 0xfbe3b8], fog: 0xf6e2c0, ground: [0xe0b071, 0xc9955a, 0xf0c98e], dirt: 0xd19e62,
    hills: [0xc98654, 0xe8b27a], far: [0xd9a37c, 0xf0cfa6], volcano: true,
    leaf: 0x7fa650, leafDark: 0x4d7a3a, pine: 0x6d8f4e, pineDark: 0x46653a, bark: 0x7d5a3a, barkLight: 0xa98560,
    rock: [0xa8704a, 0xdba070], grass: [0x9aa65a, 0xd6d28a], flowers: [0xff7a5a, 0xffd94a],
    plants: { rock: 6, palm: 2, bush: 2, fern: 1 },
  },
  // the fifth place (#114, 26 December 2026): the jungle of the picture books. Deep, saturated greens and red-brown soil,
  // a warm hazy sky, tree ferns and giant leaves, big red and orange flowers. Only `canopy` (the Microraptor glides from
  // tree to tree here): nearly every sight fits there.
  // (Append new places at the END: the scenery's seed is the place's number, and links carry AREA_IDS by number.)
  jungle: {
    sky: [0x3f9fd0, 0xd8f0d0], fog: 0xcfe8cf, ground: [0x5a9a3e, 0x3f7a2c, 0x7ab454], dirt: 0x8a5a3a,
    hills: [0x2f7a3a, 0x5aa04a], far: [0x5f9a8a, 0x93c2b0], canopy: true,
    leaf: 0x3fa03a, leafDark: 0x1f6a2c, pine: 0x2f7a3c, pineDark: 0x1d4f2e, bark: 0x5a3a26, barkLight: 0x7a5236,
    rock: [0x6f7466, 0x9aa08c], grass: [0x3f8a34, 0x7cc45a], flowers: [0xff4a4a, 0xff9a2a, 0xff4ab4, 0xffe066],
    plants: { treefern: 5, bigleaf: 4, fern: 4, palm: 2, bush: 2, rock: 1 },
  },
  // the sixth place (rungs 85–90, December 2026): a volcano island. The beach and a volcano in one place: dark grey-brown
  // volcanic sand (not black: a charcoal Allosaurus still shows on it), black basalt rocks, palms, red and orange
  // flowers, a golden sky, and the volcano near and big, rising out of the sea (`volcanoAt` [x, z] and `volcanoSize`, a
  // scale of the far one; its smoke, its lava and the binoculars' volcano go with it). The sea's sights and the
  // volcano's both live here (the geyser does not: `not: 'water'`). It stands right of the far ridge's end (x 8), so the
  // long-necks and the Gallimimus walking along the ridge never disappear into it. The park's camera looks down too
  // steeply to see it (18° on a tablet, 36° on a phone: the horizon is never in the picture), so a little smoking
  // volcano stands in the sea just behind the beach (`islet` [x, z, height]: right of the lane to the far hill, its
  // crater in the picture on a tablet and an upright phone; on a phone held sideways only its foot, #165).
  island: {
    sky: [0x5a9ed8, 0xffd68a], fog: 0xf4dcb0, ground: [0x6b625c, 0x57504b, 0x837a72], dirt: 0x4e4641,
    hills: [0x4f6a44, 0x7f9a5c], far: [0x8f8c9a, 0xc9bcae], water: true, volcano: true, volcanoAt: [38, -54], volcanoSize: 1.3,
    islet: [5, -14.5, 3.0], // (a little smoking volcano in the sea just behind the beach, where the park's camera sees it: #165)
    leaf: 0x4fa848, leafDark: 0x2a6e34, pine: 0x3d7f4a, pineDark: 0x245238, bark: 0x6a4a34, barkLight: 0x8f6c4c,
    rock: [0x3a3735, 0x5e5853], grass: [0x6f9a46, 0xa9c96e], flowers: [0xff4a3a, 0xffb02a, 0xff6fb4, 0xffffff],
    plants: { palm: 4, rock: 5, fern: 2, bush: 2 },
  },
};
export const THEME_IDS = Object.keys(THEMES);

/** The sky under a rain shower (world/weather.js, #74): the day colours go this way with `gloom`. */
const GLOOM = { top: new THREE.Color(0x7f8a99), bottom: new THREE.Color(0xb7c0cb), fog: new THREE.Color(0xc3cad3) };

const SKY_VERT = `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const SKY_FRAG = `
uniform vec3 top; uniform vec3 bottom; varying vec3 vDir;
void main(){ float h = clamp(vDir.y * 1.6 + 0.08, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.7)), 1.0); }`;

function softCircleTexture(inner = 0.0, color = '255,255,255') {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 64 * inner, 64, 64, 64);
  gr.addColorStop(0, `rgba(${color},1)`); gr.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function cloudTexture() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
  const g = cv.getContext('2d');
  const blobs = [[70, 78, 44], [118, 62, 56], [170, 76, 46], [140, 88, 40], [96, 90, 36], [200, 90, 30], [44, 92, 28]];
  for (const [x, y, r] of blobs) {
    const gr = g.createRadialGradient(x, y - r * 0.2, r * 0.2, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function groundTexture(theme) {
  const N = 512;
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d');
  const hex = (h) => '#' + h.toString(16).padStart(6, '0');
  g.fillStyle = hex(theme.ground[0]); g.fillRect(0, 0, N, N);
  const rnd = makeRng(99);
  // wrap-around dabs so the texture tiles seamlessly
  const dab = (x, y, rx, ry, rot, style) => {
    g.fillStyle = style;
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      if (x + ox < -rx * 2 || x + ox > N + rx * 2 || y + oy < -ry * 2 || y + oy > N + ry * 2) continue;
      g.beginPath(); g.ellipse(x + ox, y + oy, rx, ry, rot, 0, 7); g.fill();
    }
  };
  for (let i = 0; i < 260; i++) dab(rnd() * N, rnd() * N, 14 + rnd() * 40, 10 + rnd() * 26, rnd() * 3, hex(theme.ground[rnd() < 0.5 ? 1 : 2]) + '30');
  for (let i = 0; i < 2600; i++) {
    const c = theme.ground[1 + Math.floor(rnd() * 2)];
    dab(rnd() * N, rnd() * N, 1 + rnd() * 2.2, 2 + rnd() * 5, (rnd() - 0.5) * 0.9, hex(c) + '66');
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 14); t.anisotropy = 4;
  return t;
}

export class World {
  /**
   * @param {THREE.Scene} scene
   * @param {THREE.PerspectiveCamera} camera
   */
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.bounds = { rx: 7.5, rz: 4.2 };
    this.themeId = null;
    this.night = 0; // 0 day … 1 night (smoothed)
    this.nightTarget = 0;
    this.gloom = 0; this.gloomTarget = 0; // 0 sunny … 1 under a rain cloud (world/weather.js)
    this.time = 0;
    this.camBase = new V3(0, 5, 14);
    this.camLook = new V3(0, 0.9, 0);
    this.camFocus = null; // {pos, look} temporary close-up
    this.camPos = new V3(0, 5, 14); this._camV = new V3(); this._lookV = new V3(); // (and how fast they are moving: update())
    this.camLookCur = new V3(0, 0.9, 0);
    this.shake = 0;
    this.zoom = 1; // chosen by the player (pinch / wheel); the overview is 1
    this.pan = new V3(); // while zoomed in: where on the ground the camera looks, relative to the overview
    this.zoomLookY = null; // height to look at while zoomed in (the game sets it when following somebody)
    this.snappy = 0; // seconds during which the camera answers quickly (fingers are steering it)
    this.binoc = null; // binoculars: { yaw, pitch, fov } looked through from the usual standpoint (scenes/lookout.js)
    this.baseFov = 42;

    // --- sky dome
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } },
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(120, 24, 12), this.skyMat);
    this.sky.renderOrder = -10;
    scene.add(this.sky);
    scene.fog = new THREE.Fog(0xffffff, 40, 110);

    // --- lights
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1.4);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.4);
    this.sun.position.set(6, 12, 7);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, { left: -13, right: 13, top: 10, bottom: -10, near: 1, far: 40 });
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    scene.add(this.hemi, this.sun, this.sun.target);

    // --- sun, moon, stars, clouds
    const glow = softCircleTexture(0.15);
    this.sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xfff3c4, fog: false, depthWrite: false }));
    this.sunSprite.scale.setScalar(26); this.sunSprite.position.set(-38, 46, -80); scene.add(this.sunSprite);
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: softCircleTexture(0.72), color: 0xfdfbe8, fog: false, depthWrite: false, transparent: true, opacity: 0 }));
    this.moon.scale.setScalar(12); this.moon.position.set(30, 44, -80); scene.add(this.moon);
    const starPos = [];
    const sr = makeRng(5);
    for (let i = 0; i < 260; i++) {
      const a = sr() * Math.PI * 2, e = 0.08 + sr() * 1.3;
      starPos.push(Math.cos(a) * Math.cos(e) * 100, Math.sin(e) * 100, Math.sin(a) * Math.cos(e) * 100 - 10);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.1, sizeAttenuation: true, transparent: true, opacity: 0, fog: false, depthWrite: false, map: glow }));
    scene.add(this.stars);
    this.clouds = [];
    const ct = cloudTexture();
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, fog: false, depthWrite: false, transparent: true, opacity: 0.9 }));
      const sc = 22 + sr() * 22;
      s.scale.set(sc, sc * 0.5, 1);
      s.position.set(-90 + i * 30 + sr() * 12, 26 + sr() * 22, -85 - sr() * 10);
      s.userData.speed = 0.25 + sr() * 0.35;
      scene.add(s); this.clouds.push(s);
    }
    // fireflies for cosy nights
    const fp = [];
    for (let i = 0; i < 40; i++) fp.push((sr() - 0.5) * 22, 0.4 + sr() * 2.6, (sr() - 0.5) * 14);
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
    this.fireflyBase = fp.slice();
    this.fireflies = new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xfff6a0, size: 0.22, transparent: true, opacity: 0, depthWrite: false, map: glow, blending: THREE.AdditiveBlending, fog: false }));
    scene.add(this.fireflies);

    // --- ground + scenery (rebuilt per theme)
    this.groundMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, vertexColors: true });
    this.ground = null;
    this.sceneryMat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, vertexColors: true, side: THREE.DoubleSide });
    this.scenery = null;
    this.farMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true });
    this.far = null;
    this.water = null;
    this.snow = null;
    this.smoke = [];
    this.occluders = []; // the big things of the scenery, for `blocked()`
    this.decor = new THREE.Group();
    scene.add(this.decor);

    this.dayCol = { hemiSky: new THREE.Color(), hemiGround: new THREE.Color(), sun: new THREE.Color(), top: new THREE.Color(), bottom: new THREE.Color(), fog: new THREE.Color() };
    this.nightCol = {
      hemiSky: new THREE.Color(0x8fa6e8), hemiGround: new THREE.Color(0x46557e), sun: new THREE.Color(0xbfd0ff),
      top: new THREE.Color(0x0e1a44), bottom: new THREE.Color(0x3b4f8f), fog: new THREE.Color(0x2c3d73),
    };
  }

  setTheme(id) {
    if (!THEMES[id]) id = 'valley';
    if (id === this.themeId) return;
    this.themeId = id;
    const T = THEMES[id];
    this.theme = T;
    for (const k of ['ground', 'scenery', 'far', 'water', 'snow']) {
      if (this[k]) { this.scene.remove(this[k]); this[k].geometry.dispose(); this[k] = null; }
    }
    for (const s of this.smoke) this.scene.remove(s);
    this.smoke = [];
    if (this.islet) { this.scene.remove(this.islet); this.islet.traverse((c) => c.geometry?.dispose()); this.islet.userData.dispose?.(); }
    for (const m of this.isletPuffs ?? []) { this.scene.remove(m); m.material.dispose(); }
    this.isletPuffs?.[0]?.geometry.dispose();
    this.isletTop = this.islet = this.isletPuffs = null;

    this.dayCol.top.set(T.sky[0]); this.dayCol.bottom.set(T.sky[1]); this.dayCol.fog.set(T.fog);
    this.dayCol.hemiSky.set(0xffffff).lerp(new THREE.Color(T.sky[1]), 0.35);
    this.dayCol.hemiGround.set(T.ground[0]).multiplyScalar(0.75);
    this.dayCol.sun.set(0xfff1d8);

    // ground: big disc, vertex colours darken it away from the clearing
    if (this.groundMat.map) this.groundMat.map.dispose();
    this.groundMat.map = groundTexture(T);
    this.groundMat.needsUpdate = true;
    const gg = new THREE.CircleGeometry(80, 48);
    gg.rotateX(-Math.PI / 2);
    const uv = gg.attributes.uv; // CircleGeometry maps 0..1 across the disc – fine for tiling via texture.repeat
    const gc = new Float32Array(gg.attributes.position.count * 3);
    for (let i = 0; i < gg.attributes.position.count; i++) {
      const r = Math.hypot(gg.attributes.position.getX(i), gg.attributes.position.getZ(i));
      const k = r < 1 ? 1.06 : 0.86;
      gc[i * 3] = gc[i * 3 + 1] = gc[i * 3 + 2] = k;
    }
    gg.setAttribute('color', new THREE.BufferAttribute(gc, 3));
    void uv;
    this.ground = new THREE.Mesh(gg, this.groundMat);
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    this._buildScenery(T);
    this._applyLight();
  }

  _buildScenery(T) {
    const rnd = makeRng(THEME_IDS.indexOf(this.themeId) * 977 + 11);
    const pal = {
      leaf: col(T.leaf), leafDark: col(T.leafDark), pine: col(T.pine), pineDark: col(T.pineDark), bark: col(T.bark), barkLight: col(T.barkLight),
      grassDark: col(T.grass[0]), grassLight: col(T.grass[1]),
    };
    const rockA = col(T.rock[0]), rockB = col(T.rock[1]);
    const buf = new GeoBuf();
    // every big thing remembers which triangles are its own and a ball around them: `blocked()` asks them whether
    // something far away can be seen at all (the binoculars must not "find" what a tree is hiding)
    const occ = this.occluders = [];
    const big = (kind, build) => {
      const i0 = buf.pos.length;
      build();
      const P = buf.pos, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      for (let i = i0; i < P.length; i++) { const c = i % 3; if (P[i] < lo[c]) lo[c] = P[i]; if (P[i] > hi[c]) hi[c] = P[i]; }
      const o = { kind, i0, i1: P.length, x: (lo[0] + hi[0]) / 2, y: (lo[1] + hi[1]) / 2, z: (lo[2] + hi[2]) / 2, r: 0, top: hi[1] };
      for (let i = i0; i < P.length; i += 3) o.r = Math.max(o.r, Math.hypot(P[i] - o.x, P[i + 1] - o.y, P[i + 2] - o.z));
      occ.push(o);
    };
    const kinds = Object.entries(T.plants);
    const total = kinds.reduce((a, [, w]) => a + w, 0);
    const pick = () => { let r = rnd() * total; for (const [k, w] of kinds) { r -= w; if (r <= 0) return k; } return kinds[0][0]; };
    const RX = 9.4, RZ = 6.2; // scenery keeps clear of the largest play ellipse
    for (let i = 0; i < 150; i++) {
      const a = rnd() * Math.PI * 2;
      const ring = 1.06 + Math.pow(rnd(), 1.6) * 2.4;
      const x = Math.cos(a) * RX * ring, z = Math.sin(a) * RZ * ring - 0.5;
      const front = z > 2.5; // towards the camera: keep things low so nothing hides the dinos
      if (front && (Math.abs(x) < 8 || z > 9)) continue;
      const at = new V3(x, 0, z);
      let k = pick();
      if (front && (k === 'palm' || k === 'conifer' || k === 'treefern')) k = rnd() < 0.5 ? 'fern' : 'rock';
      const depth = Math.max(0, Math.min(1, (-z + 4) / 16));
      let stem = null; // (a palm's or a tree fern's trunk, for the Microraptor: world/sights.js)
      const make = (B) => {
        if (k === 'palm') stem = palm(B, at, 2.2 + rnd() * 2.6 + depth * 2, rnd, pal);
        else if (k === 'conifer') conifer(B, at, 3 + rnd() * 3 + depth * 3, rnd, pal);
        else if (k === 'fern') fern(B, at, 0.7 + rnd() * 0.8, rnd, pal);
        else if (k === 'treefern') stem = treefern(B, at, 2.4 + rnd() * 2.2 + depth * 2, rnd, pal);
        else if (k === 'bigleaf') bigleaf(B, at, 0.8 + rnd() * 0.7, rnd, pal);
        else if (k === 'bush') bush(B, at, 0.7 + rnd() * 0.8, rnd, pal);
        else rock(B, at, 0.3 + rnd() * 0.9, rnd, rockA, rockB);
      };
      big(k, () => make(buf));
      const o = occ[occ.length - 1];
      if (stem) o.stem = stem;
      // a tall tree in the lane to the far hill is taken out again (built first, so every other tree stays where it was)
      const tree = k === 'palm' || k === 'conifer' || k === 'treefern';
      if (tree && inLane(o.x, o.z, o.r)) { buf.pos.length = buf.col.length = buf.nor.length = o.i0; occ.pop(); }
    }
    // grass tufts + flowers sprinkled everywhere, including the play area edge
    for (let i = 0; i < 420; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 2.6;
      const x = Math.cos(a) * RX * r, z = Math.sin(a) * RZ * r;
      if (z > 8.5) continue;
      const inside = (x * x) / (RX * RX) + (z * z) / (RZ * RZ) < 0.85;
      if (inside && rnd() < 0.55) continue;
      if (rnd() < 0.14 && T.flowers) flower(buf, new V3(x, 0, z), 0.16 + rnd() * 0.14, rnd, pal, col(T.flowers[Math.floor(rnd() * T.flowers.length)]));
      else grassTuft(buf, new V3(x, 0, z), 0.14 + rnd() * 0.2, rnd, pal);
    }
    // mid-distance hills
    const hl = col(T.hills[0]), hh = col(T.hills[1]);
    for (let i = 0; i < 9; i++) {
      const x = -52 + i * 13 + rnd() * 6;
      big('hill', () => hill(buf, new V3(x, -0.5, -30 - rnd() * 14), 10 + rnd() * 8, 4 + rnd() * 5, rnd, hl, hh));
    }
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) big('hill', () => hill(buf, new V3(sx * (30 + i * 12 + rnd() * 6), -0.5, -14 + i * 4 - rnd() * 8), 9 + rnd() * 6, 3 + rnd() * 4, rnd, hl, hh));
    // a little smoking volcano in the sea, where the park's camera sees it (the island, #165); its own random numbers, so
    // nothing else of the place moves. It is scenery: `blocked()` knows what it hides.
    if (T.islet) {
      const [ix, iz, ih] = T.islet, irnd = makeRng(4242), k = ih / 0.94; // (the park's little volcano is 0.94 m tall)
      big('islet', () => {
        hill(buf, new V3(ix, -0.6, iz), ih * 0.95, 1.0, irnd, col(T.rock[1]), col(T.rock[0])); // a low basalt island in the sea
        hill(buf, new V3(ix, 0, iz), ih * 0.62, ih * 0.88, irnd, col(T.rock[0]), col(T.rock[0]), null, 0.2); // (inside the volcano: what it hides, for blocked())
      });
      const v = makeDecor('minivolcano'); // the park's own little volcano (decor.js), a size up: the same friendly look, its glow and puffs
      v.scale.setScalar(k); v.position.set(ix, 0.3, iz); v.rotation.y = -0.6;
      v.traverse((o) => { o.castShadow = false; });
      this.scene.add(v); this.islet = v;
      this.isletTop = new V3(ix, 0.3 + 0.75 * 1.25 * k, iz); // (its crater: the smoke rises from there)
      // its smoke: round white cartoon puffs, lit (soft sprites, as the far volcano's, did not show against the far
      // mountain behind it), one after another, growing as they rise and drift
      const pm = new THREE.MeshStandardMaterial({ color: 0xf6f2ee, roughness: 1, transparent: true, flatShading: true }), pg = new THREE.IcosahedronGeometry(1, 1);
      this.isletPuffs = Array.from({ length: 4 }, (_, i) => { const m = new THREE.Mesh(pg, pm.clone()); m.userData.t = i / 4; this.scene.add(m); return m; });
      pm.dispose();
    }
    this.scenery = new THREE.Mesh(buf.build(), this.sceneryMat);
    this.scenery.castShadow = true;
    this.scenery.receiveShadow = true;
    this.scene.add(this.scenery);

    // far mountains: unlit so they stay hazy
    const far = new GeoBuf();
    const fl = col(T.far[0]), fh = col(T.far[1]);
    for (let i = 0; i < 8; i++) hill(far, new V3(-84 + i * 24 + rnd() * 8, -1, -78 - rnd() * 10), 20 + rnd() * 12, 12 + rnd() * 12, rnd, fl, fh, this.themeId === 'snow' || rnd() < 0.4 ? col(0xffffff) : null);
    if (T.volcano) {
      // far behind on the right; a place may bring it nearer and make it bigger (the island): then it is less hazy
      const [vx, vz] = T.volcanoAt ?? [26, -70], k = T.volcanoSize ?? 1, near = T.volcanoAt ? 0.45 : 1;
      const at = new V3(vx, -1, vz);
      hill(far, at, 22 * k, 26 * k, rnd, col(0x6d5a58).lerp(fl, 0.4 * near), col(0x4f4040).lerp(fl, 0.3 * near), null, 0.2);
      this.volcanoTop = new V3(at.x, k === 1 ? 20.5 : at.y + 26 * k * 0.83, at.z); // (the crater's rim; 20.5 as it always was for the far one)
      const puff = softCircleTexture(0.1);
      for (let i = 0; i < 6; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: 0xf3ece6, transparent: true, opacity: 0.6, depthWrite: false, fog: false }));
        s.userData.t = i / 6;
        this.scene.add(s); this.smoke.push(s);
      }
    }
    this.far = new THREE.Mesh(far.build(), this.farMat);
    this.scene.add(this.far);

    if (T.water) {
      const wg = new THREE.PlaneGeometry(260, 60, 1, 1); wg.rotateX(-Math.PI / 2);
      this.water = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: 0x3fb6d8, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.92 }));
      this.water.position.set(0, 0.03, -42);
      this.scene.add(this.water);
    }
    if (T.snowfall) {
      const n = 320, p = [];
      for (let i = 0; i < n; i++) p.push((rnd() - 0.5) * 40, rnd() * 14, (rnd() - 0.5) * 26);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      this.snow = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, transparent: true, opacity: 0.9, depthWrite: false, map: softCircleTexture(0.3) }));
      this.snow.frustumCulled = false;
      this.scene.add(this.snow);
    }
  }

  /**
   * Is the straight line between two points cut by the scenery (a tree, a bush, a rock, a hill)?
   * Exact and cheap: only the triangles of the few things whose ball the line passes are tested
   * (typically a few hundred), so it can be asked a few times a second on an old tablet.
   */
  blocked(from, to) {
    const P = this.scenery?.geometry.attributes.position.array;
    if (!P) return false;
    let dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-4) return false;
    dx /= len; dy /= len; dz /= len;
    const ox = from.x, oy = from.y, oz = from.z, far = len - 0.05;
    for (const o of this.occluders) {
      const mx = o.x - ox, my = o.y - oy, mz = o.z - oz;
      const t = mx * dx + my * dy + mz * dz;
      if (t < -o.r || t > len + o.r || mx * mx + my * my + mz * mz - t * t > o.r * o.r) continue;
      for (let i = o.i0; i < o.i1; i += 9) { // Möller–Trumbore, both faces
        const ax = P[i], ay = P[i + 1], az = P[i + 2];
        const e1x = P[i + 3] - ax, e1y = P[i + 4] - ay, e1z = P[i + 5] - az, e2x = P[i + 6] - ax, e2y = P[i + 7] - ay, e2z = P[i + 8] - az;
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
        const det = e1x * px + e1y * py + e1z * pz;
        if (det > -1e-9 && det < 1e-9) continue;
        const inv = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az;
        const u = (sx * px + sy * py + sz * pz) * inv;
        if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
        const v = (dx * qx + dy * qy + dz * qz) * inv;
        if (v < 0 || u + v > 1) continue;
        const w = (e2x * qx + e2y * qy + e2z * qz) * inv;
        if (w > 0.05 && w < far) return true;
      }
    }
    return false;
  }

  setNight(on, instant = false) {
    this.nightTarget = on ? 1 : 0;
    if (instant) { this.night = this.nightTarget; this._applyLight(); }
  }

  _applyLight() {
    const n = this.night, D = this.dayCol, N = this.nightCol;
    const g = this.gloom * (1 - n); // (a shower greys the day sky, #74; it never rains at night)
    this.skyMat.uniforms.top.value.copy(D.top).lerp(N.top, n).lerp(GLOOM.top, g * 0.75);
    this.skyMat.uniforms.bottom.value.copy(D.bottom).lerp(N.bottom, n).lerp(GLOOM.bottom, g * 0.7);
    this.scene.fog.color.copy(D.fog).lerp(N.fog, n).lerp(GLOOM.fog, g * 0.6);
    this.hemi.color.copy(D.hemiSky).lerp(N.hemiSky, n);
    this.hemi.groundColor.copy(D.hemiGround).lerp(N.hemiGround, n);
    this.hemi.intensity = lerp(1.5, 1.7, n);
    this.sun.color.copy(D.sun).lerp(N.sun, n);
    this.sun.intensity = lerp(2.5, 1.5, n) * (1 - 0.45 * this.gloom); // (gloom: a rain cloud overhead, world/weather.js)
    this.hemi.intensity *= 1 - 0.12 * this.gloom;
    this.sunSprite.material.opacity = (1 - n) * (1 - 0.85 * this.gloom);
    this.moon.material.opacity = n;
    this.stars.material.opacity = n * 0.95;
    this.fireflies.material.opacity = n * 0.95;
    for (const c of this.clouds) { c.material.opacity = lerp(0.9, 0.25, n); c.material.color.setScalar(1 - 0.35 * g); }
    this.farMat.color.setScalar(lerp(1, 0.32, n));
  }

  /** The camera of the park's overview on this screen (not the one he zoomed or panned): null before the first layout. */
  get overviewCam() { return this.laidOut ? this._cam : null; }

  /** Viewport changed (or the buttons along the bottom, or the rail of tiles on the right edge, grew/shrank). */
  resize(width, height, bottomInset = 0, rightInset = 0, leftInset = 0) {
    this.view = { width, height, inset: bottomInset, right: rightInset, left: leftInset };
    this._layout();
  }

  /**
   * The herd changed. The paddock grows with the family, so a single baby is
   * not lost in a huge field and eight grown-ups still have room.
   * @param {number} area  wanted floor space in m²
   * @param {number} tall  height of the tallest dinosaur in m
   * @param {number} long  length of the longest dinosaur in m
   * @param {number} small height of the smallest dinosaur in m
   */
  setHerd(area, tall, long = tall * 2, small = tall, ease = false) {
    this.herd = { area, tall, long, small };
    if (!this.view) return;
    // (a new baby, one going out: the park eases to its new size, as the camera does. Snapped, the scenery
    // on it, the gate and the beds jumped and the ones at the rim were shoved in, all at once, #90)
    const was = ease && this.laidOut ? { rx: this.bounds.rx, rz: this.bounds.rz } : null;
    this._layout();
    if (was && (Math.abs(was.rx - this.bounds.rx) > 0.01 || Math.abs(was.rz - this.bounds.rz) > 0.01)) {
      this.boundsTo = { rx: this.bounds.rx, rz: this.bounds.rz };
      this.bounds.rx = was.rx; this.bounds.rz = was.rz;
    }
  }

  /**
   * How the overview frames the park on this screen (#70). `t` 0 = upright … 1 = wide.
   * `bigH` / `bigL`: the most of the picture the biggest dinosaur may take when it stands in the
   * middle of the park (its height as a share of the room between the buttons and the top, its
   * length as a share of the width). On a phone a park of three grown-ups used to fill the
   * screen: the camera now steps back until they fit, and the park takes the lawn that leaves.
   */
  _frame() {
    const { width, height } = this.view;
    const aspect = width / height, t = THREE.MathUtils.clamp((aspect - 0.7) / (1.5 - 0.7), 0, 1);
    // how much of a phone this screen is: 1 below a short side of 420 px, 0 from 620 px (tablets, laptops: as before)
    // (the window's pixels, whatever the device; screen.isPhone() is the device: why they differ, notes/architecture.md, #82)
    const ph = THREE.MathUtils.clamp((620 - Math.min(width, height)) / 200, 0, 1);
    const T = this.tune ?? {};
    return {
      t, ph,
      fov: T.fov ?? lerp(46, 40, t),
      // a phone held sideways looks down a little more: more lawn per centimetre of screen, and the dinosaurs stand
      // less tall in it (upright the park is deep already: a steeper look only pushed the camera back, review of #70)
      // (and only for a herd with big ones in it: a lone baby is seen from as low as on a tablet)
      pitch: T.pitch ?? lerp(0.36, 0.32, t) + 0.3 * ph * t * THREE.MathUtils.clamp(((this.herd?.tall ?? 1.2) - 1.2) / 0.8, 0, 1),
      // (upright the width is short: a long neck or tail at 30 % of 390 px sent everybody 40 m away; 45 % there)
      bigH: T.bigH ?? lerp(1, 0.24, ph), bigL: T.bigL ?? lerp(1, lerp(0.45, 0.3, t), ph),
      // and however big the others are, the smallest stays a dinosaur he can see: at least this many pixels tall
      minPx: T.minPx ?? 36 * ph,
      // and its park may take all the lawn the scenery leaves (it used to stop at 115 % of the phone's standard park)
      capX: T.capX ?? (ph > 0 ? lerp(Math.min(8.2, this._maxR.x * 1.15), 8.2, ph) : null),
      capZ: T.capZ ?? (ph > 0 ? lerp(Math.min(5.4, this._maxR.z * 1.15), 5.4, ph) : null),
    };
  }

  /** Pick play-area size and camera distance for the current viewport and herd. */
  _layout(slide = false) {
    this.boundsTo = null; // (a change of the screen snaps)
    const { width, height, inset, right = 0, left = 0 } = this.view;
    const aspect = width / height;
    // (measured with a camera of its own: the real one may be looking through the binoculars, or easing)
    const cam = (this._cam ??= new THREE.PerspectiveCamera());
    const t = THREE.MathUtils.clamp((aspect - 0.7) / (1.5 - 0.7), 0, 1);
    const small = Math.min(width, height) < 520; // phones: the standard park (for the family's size) is a little smaller
    const maxRx = lerp(3.6, small ? 6.2 : 7.0, t), maxRz = lerp(5.2, small ? 3.3 : 3.9, t);
    this._maxR = { x: maxRx, z: maxRz };
    const F = this._frame();
    const herd = this.herd ?? { area: 20, tall: 1.2, long: 2.4 };
    // a big family gets a little more room than the standard park (the camera steps back for it)
    const k = THREE.MathUtils.clamp(Math.sqrt(herd.area / (Math.PI * maxRx * maxRz)), 0.36, 1.15);
    this.bounds.rx = maxRx * k;
    this.bounds.rz = maxRz * k;
    cam.aspect = aspect;
    cam.fov = F.fov;
    cam.near = this.camera.near; cam.far = this.camera.far;
    cam.updateProjectionMatrix();
    this.baseFov = F.fov;
    this.camera.aspect = aspect;
    if (!this.laidOut) this.camera.fov = F.fov;
    this.camera.updateProjectionMatrix();
    const pitch = F.pitch;
    // Head room for thought bubbles, up to the height of an ordinary big dinosaur. One that is
    // much taller (Brachiosaurus) only has to keep its head in the picture: stepping back until
    // its bubble fitted as well made everybody else small (fx.js slides that bubble beside the head).
    const tall = Math.max(Math.min(herd.tall, TALL_CAP) * 1.1 + 0.9, herd.tall + 0.3);
    const ptsFor = (rx, rz) => [
      [-rx - 0.3, 0, 0], [rx + 0.3, 0, 0], [0, 0, rz + 0.3], [-rx * 0.72, 0, rz * 0.72], [rx * 0.72, 0, rz * 0.72],
      [0, tall, -rz], [-rx * 0.7, tall, -rz * 0.7], [rx * 0.7, tall, -rz * 0.7],
    ].map((p) => new V3(...p));
    const lowY = -1 + (2 * (inset + 8)) / height;
    // The rail of tiles stands on the right edge (#92). Where the park, framed as always, would reach under
    // it (a tablet, a laptop: there the width decides), it is framed again in the band left of the rail
    // (`slide`): the camera slides right (it does not turn), so the park's middle lands in the band's
    // middle (NDC `mid`), and everything that had to fit the screen's width fits the band's (half-width
    // `half`). On a phone held sideways the height decides and the park never reached the rail: as before.
    // The place windows down the left edge, when they need a second column (five places on a phone, #114): the park
    // is framed right of them the same way, always (`left`, from ui/hud.js leftInset; 0 while one column holds them).
    const sh = slide ? THREE.MathUtils.clamp(right / width, 0, 0.3) : 0, sl = THREE.MathUtils.clamp(left / width, 0, 0.3), mid = sl - sh, half = 1 - sh - sl;
    const v = new V3(), v2 = new V3(), aim = new V3();
    const place = (d, look) => {
      const s = (sh - sl) * Math.tan((F.fov * Math.PI) / 360) * aspect * d;
      cam.position.set(look.x + s, look.y + Math.sin(pitch) * d, look.z + Math.cos(pitch) * d);
      cam.lookAt(aim.set(look.x + s, look.y, look.z));
      cam.updateMatrixWorld();
    };
    // the biggest dinosaur, standing in the middle of the park, takes no more of the picture than the screen allows (#70)
    const bigH = Math.min(herd.tall, TALL_CAP), bigL = herd.long, band = 0.95 - lowY, smallH = herd.small ?? herd.tall;
    const modest = () => {
      if (F.bigH >= 1 && F.bigL >= 1) return true;
      // (a floor that wins: once the smallest would be smaller than minPx, the big ones may take more of the picture)
      v.set(0, 0, 0).project(cam); v2.set(0, smallH, 0).project(cam);
      if ((v2.y - v.y) / 2 * height < F.minPx) return true;
      v.set(0, 0, 0).project(cam); v2.set(0, bigH, 0).project(cam);
      if (v2.y - v.y > F.bigH * band) return false;
      v.set(-bigL / 2, 0, 0).project(cam); v2.set(bigL / 2, 0, 0).project(cam);
      return (v2.x - v.x) / 2 <= F.bigL * half;
    };
    const fits = (pts) => pts.every((p) => { v.copy(p).project(cam); return Math.abs(v.x - mid) <= 0.98 * half && v.y <= 0.95 && v.y >= lowY; }) && modest();
    // the nearest camera that shows all of it
    const nearest = (pts, look) => {
      let lo = 2, hi = 90;
      for (let i = 0; i < 24; i++) { const d = (lo + hi) / 2; place(d, look); if (fits(pts)) hi = d; else lo = d; }
      return hi;
    };
    // Where the camera aims decides how the park sits in the frame. With a fixed aim the front
    // edge reached the buttons while the top half of the screen was trees, so the camera stayed
    // far away and the park was a thin band (#41). Try aim points from the back to the front of
    // the park and keep the one that lets the camera come nearest.
    let pts = ptsFor(this.bounds.rx, this.bounds.rz);
    const look = new V3(0, 0.5 + 0.3 * k, -0.2 * k);
    let d = nearest(pts, look);
    // (what counts is how near the camera comes to the middle of the park, not to its aim point)
    const away = (dd, L) => Math.hypot(L.z + Math.cos(pitch) * dd, L.y + Math.sin(pitch) * dd - look.y);
    let best = away(d, look);
    const z0 = look.z, tries = [];
    for (let dz = -1; dz <= 1.001; dz += 0.05) {
      const L = new V3(0, look.y, z0 + dz * this.bounds.rz);
      const dd = nearest(pts, L), a = away(dd, L);
      tries.push({ L, dd, a });
      if (a < best - 1e-3) { best = a; d = dd; look.copy(L); }
    }
    // When the size of the dinosaurs decides the distance (#70), many aims come equally near: take the
    // one that puts the park lowest on the screen, just above the buttons, so no empty lawn is left in front.
    let lowest = Infinity;
    for (const c of tries) {
      if (c.a > best * 1.01 + 0.02) continue;
      place(c.dd, c.L); v.set(0, 0, this.bounds.rz + 0.3).project(cam);
      if (v.y < lowest - 1e-3) { lowest = v.y; d = c.dd; look.copy(c.L); }
    }
    // Lawn left over at the sides (a wide screen) or in front (an upright phone, #26): the
    // park takes it, with a margin so that a dinosaur at the edge is still whole, and never
    // further than the scenery leaves free (trees stand beyond 9.4 m across, 6 m deep).
    place(d, look);
    const roomy = (pts, side) => pts.every((p) => { v.copy(p).project(cam); return Math.abs(v.x - mid) <= side * half && v.y <= 0.95 && v.y >= lowY; });
    const capX = Math.max(this.bounds.rx, F.capX ?? Math.min(8.2, maxRx * 1.15)), capZ = Math.max(this.bounds.rz, F.capZ ?? Math.min(5.4, maxRz * 1.15));
    for (let grew = true; grew;) {
      grew = false;
      const rx = Math.min(capX, this.bounds.rx + 0.05), rz = Math.min(capZ, this.bounds.rz + 0.05);
      if (rx > this.bounds.rx && roomy(ptsFor(rx, this.bounds.rz), 0.9)) { this.bounds.rx = rx; grew = true; }
      if (rz > this.bounds.rz && roomy(ptsFor(this.bounds.rx, rz), 0.98)) { this.bounds.rz = rz; grew = true; }
    }
    place(d, look);
    if (!slide && right > 0) { // (does its right end reach under the rail?)
      const xr = 1 - (2 * right) / width;
      for (let i = -6; i <= 6; i++) { const a = (i / 12) * Math.PI; v.set(Math.cos(a) * this.bounds.rx, 0, Math.sin(a) * this.bounds.rz).project(cam); if (v.x > xr) { this._layout(true); return; } }
    }
    this.camBase.copy(cam.position);
    this.camLook.copy(aim);
    // first layout snaps; later changes (tray opening, rotation, new babies) ease in via update()
    if (!this.laidOut) { this.laidOut = true; this.camPos.copy(this.camBase); this.camLookCur.copy(aim); }
    this._clampPan();
  }

  // ------------------------------------------------------------- zooming
  /**
   * Zoom in or out by a factor. `ground` = the spot under the fingers: it stays where it is
   * on the screen, the way a pinch on a map works.
   */
  zoomBy(factor, ground = null) {
    const z0 = this.zoom, z1 = THREE.MathUtils.clamp(z0 * factor, ZOOM_MIN, ZOOM_MAX);
    if (z1 === z0) return;
    if (ground) {
      const lx = this.camLook.x + this.pan.x, lz = this.camLook.z + this.pan.z, k = z0 / z1;
      this.pan.x = ground.x + (lx - ground.x) * k - this.camLook.x;
      this.pan.z = ground.z + (lz - ground.z) * k - this.camLook.z;
    }
    this.zoom = z1;
    this.snappy = 0.4;
    this._clampPan();
  }

  /** Slide the zoomed-in view over the ground (two fingers dragging). */
  panBy(dx, dz) {
    this.pan.x += dx; this.pan.z += dz;
    this.snappy = 0.4;
    this._clampPan();
  }

  /** Drift the zoomed-in view towards a ground point (following a dinosaur). */
  panToward(p, dt, rate = 1.6) {
    const k = 1 - Math.exp(-dt * rate);
    this.pan.x += (p.x - this.camLook.x - this.pan.x) * k;
    this.pan.z += (p.z - this.camLook.z - this.pan.z) * k;
    this._clampPan();
  }

  /** Back to the overview (big moments call this so nothing happens off screen). */
  resetZoom() { this.zoom = 1; this.pan.set(0, 0, 0); this.zoomLookY = null; }

  /** The view may wander as far as the zoom allows: never off the park, and not at all in the overview. */
  _clampPan() {
    const f = Math.max(0, 1 - 1 / this.zoom);
    const rx = (this.bounds.rx + 1.2) * f, rz = (this.bounds.rz + 1.2) * f;
    if (rx < 0.01) { this.pan.set(0, 0, 0); return; }
    const k = (this.pan.x * this.pan.x) / (rx * rx) + (this.pan.z * this.pan.z) / (rz * rz);
    if (k > 1) { const s = 1 / Math.sqrt(k); this.pan.x *= s; this.pan.z *= s; }
  }

  /** Camera position and look point of the (possibly zoomed) overview. */
  _overview(pos, look) {
    const z = this.zoom, s = THREE.MathUtils.clamp((z - 1) / 1.6, 0, 1);
    look.copy(this.camLook);
    look.x += this.pan.x; look.z += this.pan.z;
    if (this.zoomLookY != null) look.y = lerp(look.y, this.zoomLookY, s);
    pos.subVectors(this.camBase, this.camLook).multiplyScalar(1 / z);
    pos.y *= lerp(1, 0.78, s); // closer also means lower: more face, less back
    pos.add(look);
  }

  /**
   * Temporarily move the camera (close-ups). Pass null to return to the overview. `reframe` works
   * the close-up out again when the screen changes shape (Game.resize). `owner` names who has the camera now
   * ('visit', 'grow', 'reward'): only that owner gives it back (release), so a scene that ends after another one
   * took the camera over cannot pull the camera away from it (#80, #65).
   */
  focus(pos, look, reframe = null, owner = null) {
    if (!pos) { this.release(); return; }
    this.camFocus = { pos: pos.clone(), look: look.clone(), owner };
    this.reframe = reframe;
  }

  /** Jump to the focus at once (no glide), e.g. behind a fade: the games table switching who plays. */
  cut() { if (!this.camFocus) return; this.camPos.copy(this.camFocus.pos); this.camLookCur.copy(this.camFocus.look); this._camV.set(0, 0, 0); this._lookV.set(0, 0, 0); }

  /** Jump to the park's own view (the overview, unzoomed) at once, no glide left: hide and seek, whose spots are chosen for it. */
  cutToBase() { this.camPos.copy(this.camBase); this.camLookCur.copy(this.camLook); this._camV.set(0, 0, 0); this._lookV.set(0, 0, 0); }

  /** Back to the overview, if `owner` still has the camera (no owner: whoever has it). True when it was let go. */
  release(owner = null) {
    if (this.camFocus && owner != null && this.camFocus.owner !== owner) return false;
    this.camFocus = null; this.reframe = null;
    return true;
  }

  /** Clamp a point into the play ellipse (optionally shrunk by a margin). */
  /**
   * p kept inside the paddock (`margin` metres in from the fence). `out` lets it go that far outside the
   * fence, but short of the trees (the scenery starts at about 1.06 × (9.4, 6.2) m round z = -0.5, and a
   * plant's leaves reach further in; 8.6 × 5 keeps a grown-up's body clear of it): the audience of a close-up
   * waits there (#99).
   */
  clamp(p, margin = 0, out = 0) {
    const ox = out ? Math.max(this.bounds.rx, Math.min(this.bounds.rx + out, 8.6)) : this.bounds.rx;
    const oz = out ? Math.max(this.bounds.rz, Math.min(this.bounds.rz + out, 5)) : this.bounds.rz;
    const rx = Math.max(0.5, ox - margin), rz = Math.max(0.5, oz - margin);
    const k = (p.x * p.x) / (rx * rx) + (p.z * p.z) / (rz * rz);
    if (k > 1) { const s = 1 / Math.sqrt(k); p.x *= s; p.z *= s; }
    return p;
  }

  randomPoint(rnd = Math.random, margin = 0.8) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd());
    return new V3(Math.cos(a) * (this.bounds.rx - margin) * r, 0, Math.sin(a) * (this.bounds.rz - margin) * r);
  }

  update(dt) {
    this.time += dt;
    if (this.boundsTo) { // the park easing to its new size (setHerd): what stands on its rim goes with it
      const B = this.bounds, T = this.boundsTo, k = 1 - Math.exp(-dt * 2.5);
      B.rx += (T.rx - B.rx) * k; B.rz += (T.rz - B.rz) * k;
      if (Math.abs(T.rx - B.rx) < 0.01 && Math.abs(T.rz - B.rz) < 0.01) { B.rx = T.rx; B.rz = T.rz; this.boundsTo = null; }
      this._clampPan();
      this.onBounds?.();
    }
    if (this.night !== this.nightTarget) {
      const dir = Math.sign(this.nightTarget - this.night);
      this.night = THREE.MathUtils.clamp(this.night + dir * dt * 0.6, 0, 1);
      this._applyLight();
    }
    if (this.gloom !== this.gloomTarget) {
      this.gloom = THREE.MathUtils.clamp(this.gloom + Math.sign(this.gloomTarget - this.gloom) * dt * 0.5, 0, 1);
      if (Math.abs(this.gloom - this.gloomTarget) < 0.01) this.gloom = this.gloomTarget;
      this._applyLight();
    }
    for (const c of this.clouds) { c.position.x += c.userData.speed * dt; if (c.position.x > 110) c.position.x = -110; }
    this.islet?.userData.tick?.(this.islet, this.time, dt, this.night); // (the island's little volcano: its glow and puffs)
    if (this.isletPuffs) for (const m of this.isletPuffs) { // (its smoke: up, out to the right, bigger, gone)
      const u = (m.userData.t = (m.userData.t + dt * 0.16) % 1), T = this.isletTop;
      m.position.set(T.x + u * 1.1 + Math.sin(u * 7) * 0.12, T.y + 0.1 + u * 1.5, T.z);
      m.scale.setScalar(0.2 + u * 0.55);
      m.material.opacity = Math.min(1, u * 6) * (1 - u * u) * lerp(0.95, 0.5, this.night);
    }
    if (this.smoke.length) {
      for (const s of this.smoke) {
        s.userData.t = (s.userData.t + dt * 0.07) % 1;
        const u = s.userData.t;
        s.position.set(this.volcanoTop.x + u * 9 + Math.sin(u * 9) * 1.2, this.volcanoTop.y + u * 16, this.volcanoTop.z);
        s.scale.setScalar(5 + u * 12);
        s.material.opacity = 0.55 * Math.sin(Math.PI * u) * lerp(1, 0.4, this.night);
      }
    }
    if (this.night > 0.01) {
      const p = this.fireflies.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        p.setXYZ(i, this.fireflyBase[i * 3] + Math.sin(this.time * 0.5 + i) * 0.7, this.fireflyBase[i * 3 + 1] + Math.sin(this.time * 0.8 + i * 2.1) * 0.35, this.fireflyBase[i * 3 + 2] + Math.cos(this.time * 0.4 + i * 1.3) * 0.7);
      }
      p.needsUpdate = true;
    }
    if (this.snow) {
      const p = this.snow.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let y = p.getY(i) - dt * (0.9 + (i % 5) * 0.12);
        if (y < 0) y += 14;
        p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(this.time + i) * dt * 0.25);
      }
      p.needsUpdate = true;
    }
    if (this.water) this.water.position.y = 0.03 + Math.sin(this.time * 0.8) * 0.015;

    // binoculars narrow the view (and take it back when they are put down)
    const B = this.binoc, fovT = B ? B.fov : this.baseFov;
    if (Math.abs(this.camera.fov - fovT) > 0.02) { this.camera.fov += (fovT - this.camera.fov) * (1 - Math.exp(-dt * 7)); this.camera.updateProjectionMatrix(); }
    if (!B) this.binocT = 0;
    if (B) { // from where the child stands, look where the binoculars point (no idle drift: they magnify every wobble)
      this._camV.set(0, 0, 0); this._lookV.set(0, 0, 0);
      this.camPos.lerp(this.camBase, 1 - Math.exp(-dt * 4));
      const cp = Math.cos(B.pitch);
      _zl.set(this.camPos.x + Math.sin(B.yaw) * cp * 20, this.camPos.y + Math.sin(B.pitch) * 20, this.camPos.z - Math.cos(B.yaw) * cp * 20);
      // (it eases from the park's view as they come up; after that it points exactly where the glass does, so the spot under
      // a finger stays under it: the glass's own glide and turns are smooth already, #138)
      this.binocT = (this.binocT ?? 0) + dt;
      if (this.binocT > 0.6) this.camLookCur.copy(_zl); else this.camLookCur.lerp(_zl, 1 - Math.exp(-dt * 16));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLookCur);
      return;
    }
    // camera easing + gentle idle drift so the diorama feels alive
    let target = this.camFocus;
    if (!target) { this._overview(_zp, _zl); target = _zt; }
    this.snappy = Math.max(0, this.snappy - dt);
    if (this.snappy > 0 && !this.camFocus) { // fingers steering the overview: it answers at once
      const k = 1 - Math.exp(-dt * 16);
      this.camPos.lerp(target.pos, k); this.camLookCur.lerp(target.look, k);
      this._camV.set(0, 0, 0); this._lookV.set(0, 0, 0);
    } else { // anything else: a critically damped spring (#83: the old ease set off at full speed, ~6 m/s for a trick's step back)
      spring(this.camPos, this._camV, target.pos, CAM_W, dt);
      spring(this.camLookCur, this._lookV, target.look, CAM_W, dt);
    }
    this.shake = Math.max(0, this.shake - dt * 2.2);
    const sh = this.shake * this.shake * 0.12;
    this.camera.position.set(
      this.camPos.x + Math.sin(this.time * 0.23) * 0.12 + Math.sin(this.time * 47) * sh,
      this.camPos.y + Math.sin(this.time * 0.31) * 0.06 + Math.sin(this.time * 53) * sh,
      this.camPos.z,
    );
    this.camera.lookAt(this.camLookCur);
  }
}

/**
 * How briskly the camera follows (rad/s of a critically damped spring): it starts gently, peaks at about
 * 0.37·w·distance (a 1.85 m step back: 2.5 m/s, the exponential ease it replaced: 5.9 m/s at once) and
 * settles in about 1.3 s, without overshooting or wobbling (owner, #83: "as long as it does not shake or
 * move too fast").
 */
const CAM_W = 3.6;
/** One step of a critically damped spring (exact for any dt, so a long frame cannot make it swing): `x` towards `to`. */
function spring(x, v, to, w, dt) {
  const e = Math.exp(-w * dt);
  for (const c of ['x', 'y', 'z']) {
    const d = x[c] - to[c], tmp = (v[c] + w * d) * dt;
    v[c] = (v[c] - w * tmp) * e;
    x[c] = to[c] + (d + tmp) * e;
  }
}
const _zp = new V3(), _zl = new V3();
const _zt = { pos: _zp, look: _zl };
