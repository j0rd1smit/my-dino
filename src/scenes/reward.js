// Reward scenes: choosing and hatching an egg, and opening a gift box.
// They play on a little "stage" just in front of the paddock (where no
// dinosaur can walk), with the camera moved in close. Any tap helps – it is
// impossible to do this wrong, and if nobody taps the scene moves on by itself.
import * as THREE from '../three.js';
import { SPECIES } from '../dino/species.js';
import { resolvePalette, mulberry32 } from '../dino/skin.js';
import { outfitPreview, OUTFITS } from '../dino/outfits.js';
import { makeDecor, DECOR_IDS } from '../world/decor.js';
import { makeItemMesh, TOY_IDS } from '../world/items.js';
import { isGame } from '../ladder.js';

const V3 = THREE.Vector3;
const hex = (h) => '#' + (h >>> 0).toString(16).padStart(6, '0').slice(-6);
const easeOutBack = (u) => { const c = 1.9; const x = Math.min(1, Math.max(0, u)) - 1; return 1 + (c + 1) * x * x * x + c * x * x; };

// ---------------------------------------------------------------- models
let eggGeo = null;
function eggGeometry() {
  if (eggGeo) return eggGeo;
  const pts = [];
  for (let i = 0; i <= 18; i++) {
    const th = (i / 18) * Math.PI;
    pts.push(new THREE.Vector2(Math.max(0.0001, 0.37 * Math.sin(th) * (1 + 0.2 * Math.cos(th))), 0.5 - 0.5 * Math.cos(th)));
  }
  eggGeo = new THREE.LatheGeometry(pts, 28);
  return eggGeo;
}

const GENERIC = { belly: 0xfff4d6, base: 0xffb86b, back: 0x8fd0f0, mark: 0x9be07b };

/**
 * An egg about 1 unit tall, standing on y = 0. Coloured after the species
 * that sleeps inside (or a cheerful generic egg when sp is null).
 */
export function makeEgg(sp, seed = 1) {
  const pal = sp ? resolvePalette(SPECIES[sp], { seed }) : GENERIC;
  const rnd = mulberry32(seed * 7 + 3);
  const N = 256;
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d');
  // shell: a pale tint of the animal's own colour, so each egg looks different
  const shell = sp ? new THREE.Color(pal.base).lerp(new THREE.Color(pal.belly), 0.35).lerp(new THREE.Color(0xffffff), 0.5) : new THREE.Color(pal.belly);
  const hsl = {}; shell.getHSL(hsl); shell.setHSL(hsl.h, Math.min(1, hsl.s * 1.9 + 0.12), Math.min(0.86, hsl.l));
  g.fillStyle = '#' + shell.getHexString(); g.fillRect(0, 0, N, N);
  const mk = (c, sat = 1.5, light = 1) => { const k = new THREE.Color(c); const h = {}; k.getHSL(h); k.setHSL(h.h, Math.min(1, h.s * sat + 0.08), Math.min(0.8, h.l * light)); return k.getHex(); };
  const cols = sp ? [mk(pal.back, 1.6, 1.25), mk(pal.base, 1.7, 0.9), mk(pal.mark, 1.4, 1.5)] : [pal.base, pal.back, pal.mark, 0xff8fab];
  // the marks follow the animal's own pattern: striped babies come from striped eggs
  const pattern = sp ? (SPECIES[sp].skin.pattern ?? 'none') : 'spots';
  const wrap = (fn) => { for (const ox of [-N, 0, N]) fn(ox); };
  if (pattern === 'stripes') {
    for (let i = 0; i < 9; i++) {
      const x = (i + rnd() * 0.5) * (N / 9), w = 5 + rnd() * 6;
      g.strokeStyle = hex(cols[i % 2]); g.lineWidth = w; g.lineCap = 'round';
      wrap((ox) => { g.beginPath(); g.moveTo(x + ox, 44 + rnd() * 20); g.quadraticCurveTo(x + ox + 16, N / 2, x + ox - 6, N - 50 - rnd() * 20); g.stroke(); });
    }
  } else if (pattern === 'bands') {
    for (let i = 0; i < 4; i++) {
      const y = 46 + i * 46 + rnd() * 10;
      g.strokeStyle = hex(cols[i % 2]); g.lineWidth = 10 + rnd() * 8; g.lineJoin = 'round';
      g.beginPath();
      for (let x = -10; x <= N + 10; x += 16) g[x < 0 ? 'moveTo' : 'lineTo'](x, y + ((x / 16) % 2 ? 9 : -9));
      g.stroke();
    }
  } else if (pattern === 'blotches') {
    for (let i = 0; i < 12; i++) {
      const x = rnd() * N, y = 30 + rnd() * (N - 60), r = 16 + rnd() * 18;
      g.fillStyle = hex(cols[Math.floor(rnd() * cols.length)]);
      wrap((ox) => { g.beginPath(); g.ellipse(x + ox, y, r * 0.75, r, rnd() * 3, 0, 7); g.fill(); });
    }
  } else if (pattern === 'spots') {
    for (let i = 0; i < 30; i++) {
      const x = rnd() * N, y = 20 + rnd() * (N - 40), r = 7 + rnd() * 13;
      g.fillStyle = hex(cols[Math.floor(rnd() * cols.length)]);
      wrap((ox) => { g.beginPath(); g.ellipse(x + ox, y, r * 0.55, r, 0, 0, 7); g.fill(); });
    }
  } else { // plain animals: fine freckles
    for (let i = 0; i < 110; i++) {
      const x = rnd() * N, y = 14 + rnd() * (N - 28), r = 2 + rnd() * 4;
      g.fillStyle = hex(cols[Math.floor(rnd() * cols.length)]);
      wrap((ox) => { g.beginPath(); g.ellipse(x + ox, y, r * 0.6, r, 0, 0, 7); g.fill(); });
    }
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping;
  const mesh = new THREE.Mesh(eggGeometry(), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, metalness: 0 }));
  mesh.castShadow = true;
  const group = new THREE.Group();
  group.add(mesh);
  const egg = {
    group, mesh, tex, sp, seed, shell: shell.getHex(), spot: cols[0], level: 0,
    wob: 0, wobT: 0, y: 0, vy: 0, landed: true, size: 1,
    /** Draw the next ring of cracks. */
    crack() {
      this.level++;
      const r2 = mulberry32(seed + this.level * 31);
      g.strokeStyle = '#4a3b2a'; g.lineWidth = 3.2; g.lineJoin = 'round'; g.lineCap = 'round';
      const y0 = N * (0.38 + 0.06 * this.level);
      const span = this.level >= 3 ? N : N * 0.42 * this.level;
      const start = N * 0.75 - span / 2; // u = 0.75 faces the camera (+Z)
      for (const ox of [-N, 0, N]) {
        g.beginPath();
        let x = start, y = y0, i = 0;
        const rr = mulberry32(seed + this.level * 31);
        g.moveTo(x + ox, y);
        while (x < start + span) { x += 9 + rr() * 9; y = y0 + (i++ % 2 ? -1 : 1) * (6 + rr() * 12); g.lineTo(x + ox, y); }
        g.stroke();
        // little side branches
        for (let k = 0; k < this.level + 1; k++) { const bx = start + r2() * span, by = y0; g.beginPath(); g.moveTo(bx + ox, by); g.lineTo(bx + ox + (r2() - 0.5) * 26, by + (r2() - 0.5) * 60); g.stroke(); }
      }
      tex.needsUpdate = true;
    },
    dispose() { if (this.disposed) return; this.disposed = true; tex.dispose(); mesh.material.dispose(); },
  };
  return egg;
}

const giftMats = {};
// (the geometries are shared too, like the materials: a gift or nest built each time used to leave 9 or 4 behind, #79)
const giftGeos = {};
const geo = (k, make) => (giftGeos[k] ??= make());
/**
 * A gift box. big: the present a dinosaur gets for growing up (its favourite thing): half as big again, sky blue with gold.
 * colours ({ box, lid, rib }): a holiday box (src/holidays.js), a little bigger than an ordinary one, in the holiday's colours.
 */
export function makeGift(big = false, colours = null) {
  const own = big ? { box: 0x3f9bff, lid: 0x6fc0ff, rib: 0xffd23f } : colours, tag = big ? 'B' : colours ? ':' + colours.box + ':' + colours.rib : '';
  const M = (k, c) => { if (own) c = own[k] ?? c; k += tag; return (giftMats[k] ??= new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 })); };
  const group = new THREE.Group();
  const add = (parent, geo, mat, pos) => { const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.castShadow = true; parent.add(m); return m; };
  add(group, geo('box', () => new THREE.BoxGeometry(0.8, 0.6, 0.8)), M('box', 0xff6f91), [0, 0.3, 0]);
  add(group, geo('ribX', () => new THREE.BoxGeometry(0.82, 0.6, 0.16)), M('rib', 0xffe066), [0, 0.3, 0]);
  add(group, geo('ribZ', () => new THREE.BoxGeometry(0.16, 0.6, 0.82)), M('rib', 0xffe066), [0, 0.3, 0]);
  const lid = new THREE.Group();
  lid.position.y = 0.6;
  add(lid, geo('lid', () => new THREE.BoxGeometry(0.9, 0.16, 0.9)), M('lid', 0xff8fab), [0, 0.08, 0]);
  add(lid, geo('lidX', () => new THREE.BoxGeometry(0.92, 0.17, 0.16)), M('rib', 0xffe066), [0, 0.08, 0]);
  add(lid, geo('lidZ', () => new THREE.BoxGeometry(0.16, 0.17, 0.92)), M('rib', 0xffe066), [0, 0.08, 0]);
  for (const s of [1, -1]) { const b = add(lid, geo('bow', () => new THREE.SphereGeometry(0.16, 12, 8)), M('rib', 0xffe066), [s * 0.15, 0.24, 0]); b.scale.set(1, 0.6, 0.55); b.rotation.z = s * 0.5; }
  add(lid, geo('knot', () => new THREE.SphereGeometry(0.07, 10, 8)), M('rib', 0xffe066), [0, 0.2, 0]);
  group.add(lid);
  const size = big ? 1.5 : colours ? 1.2 : 1;
  return { group, lid, wob: 0, wobT: 0, y: 0, vy: 0, landed: true, size, size0: size, big };
}

const NEST_EGG = 0.46; // size of an egg while it sits in the nest
/**
 * A straw nest with one egg per species in it: this is what an "egg present"
 * looks like in the park, and the eggs that hop out to be chosen are these very eggs.
 */
export function makeNest(speciesIds) {
  const M = (k, c) => (giftMats[k] ??= new THREE.MeshStandardMaterial({ color: c, roughness: 0.92 }));
  const group = new THREE.Group();
  const add = (geo, mat, y, sx = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = Math.PI / 2; m.position.y = y; m.scale.set(sx, sz, 1); m.castShadow = true; m.receiveShadow = true; group.add(m); return m; };
  add(geo('straw', () => new THREE.TorusGeometry(0.6, 0.2, 9, 22)), M('straw', 0xc99a4c), 0.2);
  add(geo('straw2', () => new THREE.TorusGeometry(0.55, 0.13, 8, 22)), M('straw2', 0xa87c3a), 0.36);
  add(geo('straw3', () => new THREE.TorusGeometry(0.66, 0.1, 7, 22)), M('straw3', 0xdcb468), 0.12);
  const floor = new THREE.Mesh(geo('floor', () => new THREE.CylinderGeometry(0.5, 0.46, 0.12, 20)), M('straw2', 0xa87c3a));
  floor.position.y = 0.1; group.add(floor);
  const n = speciesIds.length;
  const eggs = speciesIds.map((sp, i) => {
    const e = makeEgg(sp, (Math.random() * 1e9) >>> 0);
    const a = n === 1 ? 0 : (i / n) * Math.PI * 2 + Math.PI / 2 + (n === 2 ? Math.PI / 2 : 0);
    const r = n === 1 ? 0 : 0.24;
    e.group.position.set(Math.cos(a) * r, 0.16, Math.sin(a) * r * 0.8);
    e.group.rotation.set(Math.sin(a) * 0.22, Math.random() * 6, -Math.cos(a) * 0.22);
    e.group.scale.setScalar(NEST_EGG);
    group.add(e.group);
    return e;
  });
  return {
    group, eggs, isNest: true, wob: 0, wobT: 0, y: 0, vy: 0, landed: true, size: 1,
    dispose() { for (const e of eggs) e.dispose(); },
  };
}

/** Shared drop / wobble / pop-in animation for eggs and gift boxes. */
export function animateProp(p, dt, time) {
  if (!p.landed) {
    p.vy -= 22 * dt; p.y += p.vy * dt;
    if (p.y <= 0) { p.y = 0; if (p.vy < -3) { p.vy *= -0.32; p.bounced = true; } else { p.vy = 0; p.landed = true; } }
  }
  p.wobT += dt;
  p.wob *= Math.exp(-dt * 3.2);
  p.sizeCur = (p.sizeCur ?? 0.01) + (p.size - (p.sizeCur ?? 0.01)) * Math.min(1, dt * 10);
  const g = p.group;
  g.position.y = p.y;
  g.rotation.z = Math.sin(p.wobT * 17) * p.wob * 0.3;
  g.rotation.x = Math.cos(p.wobT * 13) * p.wob * 0.12;
  const breathe = 1 + Math.sin(time * 3 + (p.phase ?? 0)) * 0.015;
  g.scale.set(p.sizeCur * breathe, p.sizeCur / breathe, p.sizeCur * breathe);
}

// ------------------------------------------------------------- the scene
export class RewardScene {
  constructor(game) {
    this.game = game;
    this.active = false;
    this.phase = null;
    this.t = 0;
    this.idle = 0;
    this.eggs = [];
    this.nest = null;
    this.gift = null;
    this.item = null;
    this.baby = null;
    this.stage = new V3();
    this.glow = null;
  }

  _begin() {
    const G = this.game;
    this.active = true; this.t = 0; this.idle = 0; this.alone = false;
    this.stage.set(0, 0, G.world.bounds.rz + 1.3);
    G.setMode('reward');
    // the others come and watch from the edge of the paddock
    const free = G.actors.filter((a) => !a.asleep && !a.frozen);
    free.forEach((a, i) => {
      const x = (i - (free.length - 1) / 2) * Math.min(1.7, (G.world.bounds.rx * 1.4) / Math.max(1, free.length));
      a.emoteQueue.length = 0;
      a.goTo(new V3(x, 0, G.world.bounds.rz * 0.62 - Math.abs(x) * 0.15), { run: true, then: () => { a.facePoint(this.stage); a.setState('idle'); a.idleFor = 60; a.lookTarget = this.stage; a.lookTime = 60; a.play('peek'); } });
    });
    this._camera(3.9);
  }

  /** Aim the camera at the stage so that `width` metres fit on screen. */
  _camera(width, lookY = 0.6) {
    // (the park's own lens and the screen's shape; a turned screen frames the stage again: #65)
    const W = this.game.world, fov = W.baseFov, aspect = W.view ? W.view.width / W.view.height : this.game.camera.aspect;
    const hf = Math.atan(Math.tan((fov * Math.PI) / 360) * aspect);
    const vf = (fov * Math.PI) / 360;
    const d = Math.max((width / 2) / Math.tan(hf), 1.5 / Math.tan(vf), 3.2);
    W.focus(new V3(this.stage.x, lookY + 0.9 + d * 0.2, this.stage.z + d), new V3(this.stage.x, lookY, this.stage.z), () => { if (this.active) this._camera(width, lookY); }, 'reward');
  }

  /**
   * Choose an egg and hatch it. `from` is the nest that was waiting in the park, or
   * (the very first time) a list of species: then a nest comes down from the sky.
   * Either way the eggs hop out of the nest, so it is clear where they come from.
   */
  startEgg(from) {
    this._begin();
    this.kind = 'egg';
    const G = this.game;
    if (Array.isArray(from)) {
      this.nest = makeNest(from);
      this.nest.group.position.set(0, 0, G.world.bounds.rz * 0.3);
      this.nest.y = 6; this.nest.landed = false;
      G.scene.add(this.nest.group);
    } else this.nest = from;
    this.eggs = [];
    this.chosen = null;
    this.phase = 'drop';
    this.hintT = 1.5; this.hintI = 0;
    G.audio.sfx('egg');
  }

  /** The eggs leave the nest and line up on the stage. */
  _hopOut() {
    const G = this.game, n = this.nest.eggs.length;
    this.eggs = this.nest.eggs.slice();
    this.eggs.forEach((e, i) => {
      G.scene.attach(e.group); // keeps its place and size, now free of the nest
      e.home = e.group.position.clone();
      e.x = (i - (n - 1) / 2) * 1.15; e.targetX = e.x;
      e.sizeCur = e.group.scale.x; e.size = 1; e.phase = i * 2;
      e.landed = false;
      e.hop = { from: e.home.clone(), to: new V3(this.stage.x + e.x, 0, this.stage.z), t: -0.28 * i, dur: 0.8, h: 1.5 };
    });
    this.phase = 'hop'; this.t = 0;
  }

  /** Open a gift box (the one from the park, if given) that contains an outfit, a place or a decoration. */
  /** opts.alone: the box opened by itself (#206): its scene goes on without waiting for his touches. */
  startGift(unlockId, box = null, opts = null) {
    this._begin();
    this.alone = !!opts?.alone;
    this.kind = 'gift';
    this.unlockId = unlockId;
    this.gift = box ?? makeGift();
    if (box) { // the box that stood in the park hops over to the stage
      this.gift.hop = { from: box.group.position.clone().setY(0), to: this.stage.clone(), t: 0, dur: 0.8, h: 1.4 };
      this.gift.landed = false;
    } else {
      this.gift.y = 5; this.gift.landed = false;
      this.gift.group.position.copy(this.stage);
      this.game.scene.add(this.gift.group);
    }
    this.taps = 0;
    this.phase = 'drop';
    this._camera(2.6);
    this.game.audio.sfx('gift');
  }

  /** Move a prop along its hop arc. Returns true while it is still in the air. */
  _hop(p, dt) {
    const h = p.hop, G = this.game;
    if (!h) return false;
    h.t += dt;
    if (h.t > 0 && !h.started) { h.started = true; G.audio.sfx('boing', { gain: 0.5 }); }
    const u = Math.min(1, Math.max(0, h.t / h.dur));
    const k = u * u * (3 - 2 * u);
    p.group.position.lerpVectors(h.from, h.to, k);
    p.group.position.y += Math.sin(Math.PI * u) * h.h;
    p.sizeCur = (p.sizeCur ?? 1) + (p.size - (p.sizeCur ?? 1)) * Math.min(1, dt * 6);
    p.group.scale.setScalar(p.sizeCur);
    p.group.rotation.z = Math.sin(u * Math.PI * 2) * 0.28;
    if (u < 1) return true;
    p.hop = null; p.y = 0; p.vy = 0; p.landed = true; p.wob = 0.6; p.wobT = 0;
    G.audio.sfx('plop');
    G.fx.puff(p.group.position.clone().setY(0.1), 4, 0xffffff, 0.5);
    h.then?.();
    return false;
  }

  /** A finger touched the screen. ray = picking ray from the camera. */
  pointer(ray) {
    if (!this.active) return;
    this.idle = 0;
    const G = this.game;
    if (this.kind === 'egg') {
      if (this.phase === 'choose') {
        // whichever egg is closest to the finger – no way to miss
        let best = null, bd = 1e9;
        for (const e of this.eggs) {
          const c = new V3(this.stage.x + e.x, 0.5, this.stage.z);
          const d = ray.distanceSqToPoint(c);
          if (d < bd) { bd = d; best = e; }
        }
        this._choose(best);
      } else if (this.phase === 'crack') this._crack();
      else if (this.phase === 'hatch' && this.t > 1.6) this.t = Math.max(this.t, 99);
    } else if (this.kind === 'gift') {
      if (this.phase === 'open') this._knock();
      else if (this.phase === 'show' && this.t > 1.2) this.t = Math.max(this.t, 99);
    }
    void G;
  }

  _choose(egg) {
    const G = this.game;
    this.chosen = egg;
    let k = 0;
    for (const e of this.eggs) {
      if (e === egg) continue;
      // "not today": back into the nest they go (they will be offered again another time)
      e.size = NEST_EGG;
      e.hop = { from: e.group.position.clone().setY(0), to: e.home.clone(), t: -0.12 * k++, dur: 0.7, h: 1.3, then: () => { this.nest?.group.attach(e.group); e.back = true; } };
    }
    egg.targetX = 0; egg.wob = 1;
    G.audio.sfx('pop'); G.audio.sfx('wobble', { delay: 0.1 });
    G.fx.stars(new V3(this.stage.x + egg.x, 1.1, this.stage.z), 5);
    this.phase = 'crack'; this.t = 0;
    this._camera(2.2);
  }

  _crack() {
    const G = this.game, e = this.chosen;
    if (!e || e.level >= 3) return;
    e.crack(); e.wob = 1.2;
    const p = new V3(this.stage.x + e.x, 0.6, this.stage.z + 0.3);
    G.audio.sfx('crack');
    G.fx.shells(p, e.shell, 4);
    G.world.shake = Math.max(G.world.shake, 0.5);
    if (e.level >= 3) { this.phase = 'burst'; this.t = 0; G.audio.sfx('wobble'); }
  }

  _hatch() {
    const G = this.game, e = this.chosen;
    const p = new V3(this.stage.x, 0.5, this.stage.z);
    G.fx.shells(p, e.shell, 14); G.fx.shells(p, e.spot, 6);
    G.fx.confetti(p.clone().setY(1.2), 46);
    G.fx.sparkle(p, 12, 0.7);
    G.audio.sfx('hatch');
    G.world.shake = 1;
    G.scene.remove(e.group); e.dispose();
    this.eggs = this.eggs.filter((x) => x !== e);
    const baby = G.addDino(e.sp, e.seed, this.stage);
    baby.frozen = true;
    baby.heading = 0; baby.faceTo = null;
    baby.model.group.scale.setScalar(0.01);
    baby.play('cheer', true); baby.play('hop'); baby.play('giggle');
    this.baby = baby;
    this.phase = 'hatch'; this.t = 0;
    this._camera(Math.max(2.2, baby.model.dims.length * baby.model.scale * 1.7), baby.model.dims.height * baby.model.scale * 0.55);
    G.announce(baby, true);
  }

  _knock() {
    const G = this.game, b = this.gift;
    this.taps++;
    b.wob = 1.2;
    G.audio.sfx('wobble');
    G.fx.stars(this.stage.clone().setY(0.9), 3);
    if (this.taps >= 2) this._openGift();
  }

  _openGift() {
    const G = this.game, id = this.unlockId;
    this.phase = 'show'; this.t = 0;
    const p = this.stage.clone().setY(0.8);
    G.fx.confetti(p, 40); G.fx.sparkle(p, 10, 0.6);
    G.audio.sfx('hatch'); G.audio.sfx('star', { delay: 0.25 });
    G.world.shake = 0.7;
    this.lidV = new V3((Math.random() - 0.5) * 2, 6.5, -2.5);
    // what was inside?
    let obj;
    if (id === 'look' || OUTFITS[id] || DECOR_IDS.includes(id) || TOY_IDS.includes(id)) {
      obj = id === 'look' ? outfitPreview('binocs') /* his own binoculars */ : OUTFITS[id] ? outfitPreview(id) : DECOR_IDS.includes(id) ? makeDecor(id) : makeItemMesh(id);
      const box = new THREE.Box3().setFromObject(obj);
      const size = box.getSize(new V3()), c = box.getCenter(new V3());
      const holder = new THREE.Group();
      obj.position.sub(c);
      holder.add(obj);
      holder.userData.k = (OUTFITS[id] || id === 'look' ? 0.75 : this.gift.big ? 1.45 : 1.1) / Math.max(size.x, size.y, size.z);
      obj = holder;
    } else if (id) { // a place's picture, or a game's (#191: its menu picture, drawn with one of his dinosaurs), as a flat card
      const tex = new THREE.CanvasTexture(isGame(id) ? G.table.giftPic(id, () => { tex.needsUpdate = true; }) : G.icons.theme(id)); tex.colorSpace = THREE.SRGBColorSpace;
      obj = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, fog: false }));
      obj.userData.k = 1.0; obj.userData.flat = true;
    } else { // (nothing left to unlock: never happens, Game._landPresent does not let such a box land; an empty group, no error)
      obj = new THREE.Group(); obj.userData.k = 1;
    }
    obj.position.copy(this.stage).setY(0.5);
    obj.scale.setScalar(0.01);
    G.scene.add(obj);
    this.item = obj;
  }

  update(dt) {
    if (!this.active) return;
    const G = this.game;
    // (the eggs and the box only go on by themselves while he is there: a touch in the last 20 s. One tap on a nest
    // and walking away is not a hatch without him; #64 and its review). A box that opened by itself (`alone`, #206) goes
    // on regardless: he watched without a touch, which is why it opened, and it may not stand on the stage for ever.
    this.t += dt; if (this.alone || !this.game.noTouchFor(20)) this.idle += dt;
    const time = G.time;

    if (this.nest) {
      const n = this.nest, was = n.landed;
      if (n.leaving != null) { n.leaving -= dt; n.y += dt * 3.2; }
      animateProp(n, dt, time);
      if (!was && n.landed) { G.audio.sfx('plop'); G.fx.puff(n.group.position.clone().setY(0.1), 6); n.wob = 0.5; }
      if (n.leaving != null && n.leaving < 0) { G.scene.remove(n.group); n.dispose(); this.nest = null; }
    }
    for (const e of this.eggs) {
      if (this._hop(e, dt)) continue;
      if (e.back) continue;
      const was = e.landed, hadBounce = e.bounced;
      e.x += (e.targetX - e.x) * Math.min(1, dt * 5);
      e.group.position.x = this.stage.x + e.x; e.group.position.z = this.stage.z;
      animateProp(e, dt, time);
      if ((!was && e.landed) || (!hadBounce && e.bounced)) { if (!e.plopped) { e.plopped = true; G.audio.sfx('plop'); G.fx.puff(new V3(this.stage.x + e.x, 0.1, this.stage.z), 4, 0xffffff, 0.5); e.wob = 0.6; } }
      if (e.leaving != null) { e.leaving -= dt; if (e.leaving < 0) { G.scene.remove(e.group); e.dispose(); e.gone = true; } }
    }
    this.eggs = this.eggs.filter((e) => !e.gone && !e.back);

    if (this.kind === 'egg') {
      if (this.phase === 'drop') {
        if (this.nest.landed && this.t > 0.7) this._hopOut();
      } else if (this.phase === 'hop') {
        if (this.eggs.every((e) => !e.hop)) {
          if (this.eggs.length === 1) { this.chosen = this.eggs[0]; this.phase = 'crack'; this._camera(2.2); } else this.phase = 'choose';
          this.t = 0; this.idle = 0;
        }
      } else if (this.phase === 'choose') {
        // the eggs take turns wiggling: "pick me!"
        this.hintT -= dt;
        if (this.hintT < 0) { this.hintT = 1.1; const e = this.eggs[this.hintI++ % this.eggs.length]; e.wob = 0.8; G.audio.sfx('wobble', { gain: 0.5 }); }
        if (this.idle > 14) this._choose(this.eggs[Math.floor(Math.random() * this.eggs.length)]);
      } else if (this.phase === 'crack') {
        if (this.nest && this.nest.leaving == null && this.eggs.length === 1 && this.t > 0.3) {
          this.nest.leaving = 1.1; this.nest.size = 0.01;
          G.fx.sparkle(this.nest.group.position.clone().setY(0.6), 8, 0.5);
        }
        this.hintT -= dt;
        if (this.hintT < 0) { this.hintT = 1.6; this.chosen.wob = Math.max(this.chosen.wob, 0.7); G.audio.sfx('wobble', { gain: 0.5 }); G.fx.ripple(this.stage, 0xffffff, 2.2); }
        if (this.idle > 7) { this.idle = 3; this._crack(); }
      } else if (this.phase === 'burst') {
        this.chosen.wob = 1.5;
        if (this.t > 0.45) this._hatch();
      } else if (this.phase === 'hatch') {
        const b = this.baby;
        b.model.group.scale.setScalar(easeOutBack(this.t / 0.55));
        if (this.t > 4.6) this._finish();
      }
    } else if (this.kind === 'gift') {
      const b = this.gift;
      const was = b.landed;
      if (!this._hop(b, dt)) {
        animateProp(b, dt, time);
        if (!was && b.landed && !b.hopped) { G.audio.sfx('plop'); b.wob = 0.6; }
      } else b.hopped = true;
      if (this.phase === 'drop' && b.landed) { this.phase = 'open'; this.t = 0; this.idle = 0; this.hintT = 1.2; }
      else if (this.phase === 'open') {
        this.hintT -= dt;
        if (this.hintT < 0) { this.hintT = 1.6; b.wob = Math.max(b.wob, 0.7); G.audio.sfx('wobble', { gain: 0.5 }); G.fx.ripple(this.stage, 0xffffff, 2.2); }
        if (this.idle > 7) { this.idle = 3; this._knock(); }
      } else if (this.phase === 'show') {
        // lid flies away, the surprise rises and turns
        this.lidV.y -= 16 * dt;
        b.lid.position.addScaledVector(this.lidV, dt);
        b.lid.rotation.x -= dt * 5; b.lid.rotation.z += dt * 2;
        b.size = this.t > 0.5 ? 0.01 : b.size0 ?? 1;
        const o = this.item;
        const k = o.userData.k * easeOutBack(this.t / 0.6);
        o.scale.setScalar(Math.max(0.01, k));
        o.position.y = 0.5 + Math.min(1, this.t / 0.6) * 0.75 + Math.sin(time * 2.4) * 0.05;
        if (!o.userData.flat) o.rotation.y += dt * 1.8; else o.rotation.y = Math.sin(time * 1.6) * 0.35;
        this.sparkT = (this.sparkT ?? 0) - dt;
        if (this.sparkT < 0) { this.sparkT = 0.22; G.fx.sparkle(o.position, 2, 0.45); }
        if (this.t > 3.4) this._finish();
      }
    }
  }

  _finish() {
    const G = this.game;
    if (this.kind === 'egg') {
      const b = this.baby;
      b.model.group.scale.setScalar(1);
      b.frozen = false;
      b.goTo(new V3((Math.random() - 0.5) * 2, 0, G.world.bounds.rz * 0.35), { then: () => { b.faceCamera(); b.play('hop'); b.setState('idle'); b.idleFor = 2; } });
      this.baby = null;
    } else {
      G.scene.remove(this.gift.group); this.gift = null;
      if (this.item) { G.scene.remove(this.item); this.item.traverse((c) => { if (c.material?.map) { c.material.map.dispose(); c.material.dispose(); } }); this.item = null; }
      G.applyUnlock(this.unlockId);
    }
    for (const e of this.eggs) { G.scene.remove(e.group); e.dispose(); }
    this.eggs = [];
    if (this.nest) { G.scene.remove(this.nest.group); this.nest.dispose(); this.nest = null; }
    this.active = false; this.phase = null;
    if (G.world.release('reward')) G.world.resetZoom(); // (back to the whole park: #65; not if the camera is somebody else's now, #80)
    for (const a of G.actors) if (a.state === 'idle' && a.idleFor > 20) { a.idleFor = a.stateT + 0.4 + Math.random(); a.lookTime = 1; }
    G.rewardDone(this.kind);
  }
}
