// Dino lab: a bare viewer for iterating on species shapes.
//   /dev/lab.html?s=trex&stage=2&seed=7          one species: side, 3/4 and front views
//   &views=90,45,0,-135                          …or any list of turn angles (degrees; 90 = side view)
//   /dev/lab.html?all=1&stage=0                  every species in a row, true relative size
//   /dev/lab.html?grid=1&pose=sleep              every species in a grid, all drawn the same length
//        &cols=4 &rot=60 &ids=trex,spinosaurus   (grid / all: columns, turn angle, which species)
//   &pose=walk|run|roar|sleep|lie|sit|eat|look|happy|turn|cross|sad|ouch|sleepy|paw|situp|flop|jump|stomp|thumbs|clap|crown|swish|trumpet|crests|tummy  &t=1.3
//                                                freeze an animation at time t (paw, situp: the tricks at their peak)
//   &trick=paw|sit|roll|bow|jump|flop|bonk|thumbs|clap|crown|swish|trumpet|crests|tummy &t=1.5  a trick of the close-up as it plays, at time t (#83, jump and flop #108,
//                                                bonk and thumbs #111: the bonk's ball is only in the game;
//                                                clap, crown, swish, trumpet: December 2026, the four after the first ten; crests, tummy: the two after them;
//                                                a heavy grown-up's jump is its stomp); &learn=1: it learns it (t from the first try)
//   &paw={"ang":110} &sit={"pitch":0.9}          try other trick poses (JSON, merged over every species' spec.paw / spec.sit)
//   &game=1                                      look from the game's camera (front, ~20° above), game grass
//   &pitch=20                                    camera elevation in degrees (default 8, game 20)
//   &face=1 &views=50                            close-up of the head
//   &outfit=party,glasses,scarf                  dress them (hat, eyes, neck; empty = none)
//   &cam=x,y,z &look=x,y,z                       override the camera
// window.labReady is set once the first frame is on screen (for screenshot scripts).
import * as THREE from '../src/three.js';
import { DinoModel } from '../src/dino/model.js';
import { SPECIES, SPECIES_IDS } from '../src/dino/species.js';
import { trickPose, LEARN_TRY } from '../src/dino/tricks.js';
import { applyOutfit } from '../src/dino/outfits.js';

const q = new URLSearchParams(location.search);
const num = (k, d) => (q.get(k) != null && q.get(k) !== '' ? Number(q.get(k)) : d);
const game = !!q.get('game');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa9d0ee);
const hemi = new THREE.HemisphereLight(0xdfefff, 0x6b7a4a, 1.5);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2dd, 2.6);
sun.position.set(4, 9, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.1, far: 40 });
sun.shadow.bias = -0.0005;
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: game ? 0x7db557 : 0x7fae5d, roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

for (const k of ['paw', 'sit', 'roll']) if (q.get(k)) for (const sp of Object.values(SPECIES)) sp[k] = { ...(sp[k] ?? {}), ...JSON.parse(q.get(k)) }; // (variants to compare, #83)
const stage = num('stage', 2);
const seed = num('seed', 7);
const outfit = q.get('outfit') ? (([hat, eyes, neck]) => ({ hat: hat || null, eyes: eyes || null, neck: neck || null }))(q.get('outfit').split(',')) : null;
const models = [];
const make = (id, sd) => { const m = new DinoModel(id, { seed: sd }, stage); if (outfit) applyOutfit(m, outfit); scene.add(m.group); models.push(m); return m; };
const ids = (q.get('ids') ?? SPECIES_IDS.join(',')).split(',');
let span = 6, maxH = 1;
if (q.get('grid')) {
  // same drawn length for everyone: judge shapes and poses, not sizes (orthographic, see below)
  const cols = num('cols', 4), rot = num('rot', 60) * Math.PI / 180;
  const cell = num('cell', 1.25);
  const rows = Math.ceil(ids.length / cols);
  const cellH = (cols * cell) / (innerWidth / innerHeight) / rows;
  const rowGap = cellH / Math.sin(num('pitch', game ? 20 : 12) * Math.PI / 180);
  ids.forEach((id, i) => {
    const m = make(id, seed + i);
    m.group.scale.setScalar(1 / (m.dims.length * m.scale));
    m.group.rotation.y = rot;
    m.group.position.set(((i % cols) - (cols - 1) / 2) * cell, 0, (Math.floor(i / cols) - (rows - 1) / 2) * rowGap);
  });
  span = cols * cell;
} else if (q.get('all')) {
  let x = 0;
  const gap = num('gap', 0.5);
  const rot = num('rot', 55) * Math.PI / 180;
  ids.forEach((id, i) => {
    const m = make(id, seed + i);
    const w = Math.max(m.dims.length * Math.abs(Math.sin(rot)), m.dims.width * 1.6) * m.scale;
    x += w / 2;
    m.group.position.set(x, 0, 0);
    m.group.rotation.y = rot;
    x += w / 2 + gap;
  });
  span = x;
  for (const m of models) m.group.position.x -= span / 2;
  maxH = Math.max(...models.map((m) => m.dims.height * m.scale));
} else {
  const id = q.get('s') ?? 'trex';
  const rots = (q.get('views') ?? '90,45,0').split(',').map((d) => Number(d) * Math.PI / 180);
  const m0 = make(id, seed);
  const L = m0.dims.length * m0.scale;
  span = L * (rots.length - 1) * 0.95 + L * 0.9;
  rots.forEach((r, i) => {
    const m = i === 0 ? m0 : make(id, seed);
    m.group.position.set((i - (rots.length - 1) / 2) * L * 0.95, 0, 0);
    m.group.rotation.y = r;
  });
  maxH = m0.dims.height * m0.scale;
}
window.models = models;

const aspect = innerWidth / innerHeight;
const pitch = num('pitch', game ? 20 : q.get('grid') ? 12 : 8) * Math.PI / 180;
let camera;
if (q.get('grid')) {
  const hw = span / 2, hh = hw / aspect;
  camera = new THREE.OrthographicCamera(-hw, hw, hh, -hh, 0.1, 200);
  const lift = num('lift', 0.22) / Math.cos(pitch); // puts the feet below the middle of each cell
  camera.position.set(0, lift + 60 * Math.sin(pitch), 60 * Math.cos(pitch));
  camera.lookAt(0, lift, 0);
} else {
  camera = new THREE.PerspectiveCamera(game ? 43 : 30, aspect, 0.1, 200);
  const tanH = Math.tan((camera.fov * Math.PI / 180) / 2);
  const dist = Math.max((span * 0.56) / tanH / aspect, maxH * 2.6);
  const lookY = maxH * 0.48;
  let cam = [0, lookY + dist * Math.sin(pitch), dist * Math.cos(pitch)], look = [0, lookY, 0];
  if (q.get('cam')) cam = q.get('cam').split(',').map(Number);
  if (q.get('look')) look = q.get('look').split(',').map(Number);
  camera.position.set(...cam);
  camera.lookAt(...look);
}

const trick = q.get('trick');
const pose = q.get('pose') ?? (trick ? 'trick' : null);
if (trick) { // the trick's timeline (src/dino/tricks.js) on top of standing still, with its hop
  for (const m of models) {
    const y0 = m.group.position.y, hop = (0.45 * m.scale + 0.15) * m.group.scale.x; // (actor.hopHeight; a grid draws everyone the same length)
    const t0 = q.get('learn') ? LEARN_TRY : 0; // (learning it: t counts from its first try, #108)
    m.labUpdate = (_, t, dt) => { const P = m.pose; for (const k in P) P[k] = 0; m.group.position.y = y0 + hop * trickPose(P, trick, t - t0, { bow: m.spec.bow, stomp: m.jumpPose.stomp }); m.update(dt); };
  }
}
const tFreeze = q.get('t') != null ? Number(q.get('t')) : null;
// pre-roll so smoothed pose channels have settled before the first frame
if (tFreeze != null) for (const m of models) m.blinkT = 1e9; // no random blink in a still picture
if (pose) for (const m of models) for (let i = 0; i < Math.round((tFreeze ?? 3) * 60); i++) m.labUpdate(pose, i / 60, 1 / 60);
if (q.get('face') && camera.isPerspectiveCamera) {
  // close-up of the first model's head: &face=1 (&views=50 picks the angle)
  const m = models[0];
  m.group.updateMatrixWorld(true);
  const h = m.boneWorld('head', new THREE.Vector3()), j = m.boneWorld('jaw', new THREE.Vector3());
  const r = m.dims.headLen * m.scale;
  const c = h.lerp(j, 0.5);
  c.x += Math.sin(m.group.rotation.y) * r * 0.3; c.z += Math.cos(m.group.rotation.y) * r * 0.3;
  const d = r * num('facedist', 4.2);
  camera.position.set(c.x, c.y + d * Math.sin(pitch), c.z + d * Math.cos(pitch));
  camera.lookAt(c);
}
const clock = new THREE.Clock();
let time = 0, frames = 0;
function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  time += dt;
  if (tFreeze == null || frames === 0) for (const m of models) m.labUpdate(pose, tFreeze ?? time, tFreeze == null ? dt : 0);
  renderer.render(scene, camera);
  if (++frames >= 2) window.labReady = true;
  requestAnimationFrame(frame);
}
frame();
