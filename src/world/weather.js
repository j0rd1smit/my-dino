// Weather: now and then a short rain shower (issues #9, #10 and #74).
//
// The sky fills with rain clouds (a band of them comes down over the top of the screen, the sky
// and the light go grey), it rains everywhere for a quarter of a minute – over the whole picture,
// wherever the camera looks, close-up included – and a rainbow comes out afterwards. (Until #74
// one cloud hung low over the park, and the owner found it "strange so low … just fill the sky".)
// What it leaves:
//  - a PUDDLE on the lawn for a few minutes, in the colours of the place (decor.js makePuddle).
//    The dinosaurs love it: one by one they go and wallow in it (the Ankylosaurus' mud act,
//    dino/favourites.js) and come out muddy (dino/mud.js) – happy, funny, and in need of a wash;
//  - WATER for flowers that hang their heads (world/garden.js): nobody watered them, so the
//    rain does (no star).
// Nothing here is asked of the child and nothing is saved: a shower is something to watch.
// The shower comes by itself every five to eight minutes of play (not in the first minutes of
// a new game), or sooner when a thirsty flower bed has waited long enough (Garden). None starts
// in a close-up, the binoculars, a present or at night; one that is running goes on (owner, #58).
import * as THREE from '../three.js';
import { fxTexture } from './fx.js';
import { makeDecor, makePuddle } from './decor.js';

const V3 = THREE.Vector3;
const rand = (a, b) => a + Math.random() * (b - a);
/** Raindrops at most (a wide screen uses them all, an upright phone fewer: the same rain per bit of screen). */
const DROPS = 1300;
/** Seconds: the clouds come in, it rains, the clouds go. */
const IN = 3, RAIN = 15, OUT = 3.5;
/** Seconds a puddle lies on the lawn (with ?care=N a little shorter). */
export const PUDDLE_TIME = 170;
/** Seconds of play between two showers that come by themselves. */
const EVERY = [300, 480];
/** The cloud band's picture: this wide for this high (it repeats sideways). */
const TILE_W = 640, TILE_H = 220;

/**
 * One tile of the cloud band (repeats sideways without a seam): grey at the top, puffy bellies
 * hanging down. All puffs of a row are one shape filled with one gradient: a gradient per puff,
 * or see-through sprites that overlap, showed every circle's edge (a heap of soap bubbles,
 * learnings.md). front: the lighter, lower row.
 */
function bandTile(front) {
  const cv = document.createElement('canvas'); cv.width = TILE_W; cv.height = TILE_H;
  const g = cv.getContext('2d');
  const rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(front ? 1234567 : 7654321);
  const shape = (y0, r0, r1, n) => {
    g.beginPath();
    if (!front) g.rect(-2, -2, TILE_W + 4, y0);
    for (let k = 0; k < n; k++) {
      const x = (k + 0.5) * TILE_W / n + (rnd() - 0.5) * 36, r = r0 + rnd() * (r1 - r0), y = y0 + (rnd() - 0.4) * 36;
      for (const dx of [-TILE_W, 0, TILE_W]) { g.moveTo(x + dx + r, y); g.arc(x + dx, y, r, 0, Math.PI * 2); } // (drawn three times: the tile wraps round)
    }
  };
  g.filter = 'blur(1.5px)';
  if (front) {
    shape(108, 34, 72, 10);
    const gr = g.createLinearGradient(0, 30, 0, TILE_H); gr.addColorStop(0, '#dde2ea'); gr.addColorStop(0.55, '#b3bccb'); gr.addColorStop(1, '#8e98a9');
    g.fillStyle = gr; g.fill('nonzero');
  } else {
    shape(96, 46, 84, 9);
    const gr = g.createLinearGradient(0, 0, 0, TILE_H); gr.addColorStop(0, '#5f6a7c'); gr.addColorStop(0.55, '#7f8a9c'); gr.addColorStop(1, '#6e798b');
    g.fillStyle = gr; g.fill('nonzero');
  }
  return cv.toDataURL();
}

export class Weather {
  constructor(game) {
    this.game = game;
    this.shower = null; // { t, phase: 'in' | 'rain' | 'out', why, watered, puddled }
    this.puddles = []; // { id: 'puddle', puddle: true, obj, pos, user, pop, wob, held: false, age, k, rolled: Set, theme }
    this.rainbow = null;
    this.rainT = rand(160, 280) / this.K; // the first shower of a visit: not at once
    this.showers = 0; // (tests count them)
  }

  get K() { return Math.min(this.game.careK ?? 1, 6); }
  get raining() { return this.shower?.phase === 'rain'; }

  /** May a shower start now? Only in the park, by day, with nothing else on the stage (not in a close-up: owner, #58). */
  _can() {
    const G = this.game;
    return G.director.free('weather') && G.actors.some((a) => !a.removed);
  }

  /** A shower comes over (why: 'time' | 'thirst' | a test). Returns false when it cannot now. */
  start(why = 'time') {
    if (this.shower || !this._can()) return false;
    const G = this.game, W = G.world, b = W.bounds;
    this._build();
    this.shower = { t: 0, phase: 'in', why, watered: false, puddled: false, rippleT: 0, soundT: 0 };
    if (why !== 'time') this.rainT = Math.max(this.rainT, rand(...EVERY) / this.K); // any shower (a thirsty one too) resets the clock: not two in a row (review)
    this._fit();
    const p = this.rain.geometry.attributes.position;
    for (let i = 0; i < DROPS; i++) this._drop(i, p, true);
    p.needsUpdate = true;
    this.rain.material.opacity = 0;
    this.rain.visible = true;
    this._band(true);
    W.gloomTarget = 1;
    this.showers++;
    // "what is that?" – they look up at the sky
    this.sky.set(0, 12, -b.rz * 1.5);
    for (const a of G.actors) if (!a.busy && !a.asleep && !a.removed) { a.lookTarget = this.sky; a.lookTime = 3; }
    return true;
  }

  /** The rain and the cloud band (made once, hidden between showers). */
  _build() {
    if (this.rain) return;
    const G = this.game;
    this.sky = new V3();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(DROPS * 3), 3));
    this.speed = Float32Array.from({ length: DROPS }, () => rand(7, 9.5));
    const mat = new THREE.PointsMaterial({ map: fxTexture('drop'), color: 0xd8ecff, size: 0.6, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, fog: false });
    // (a drop right in front of the lens must not cover the screen: at most 6% of its height)
    mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <fog_vertex>', 'gl_PointSize = min( gl_PointSize, scale * 0.12 );\n#include <fog_vertex>'); };
    this.rain = new THREE.Points(geo, mat);
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.rain.renderOrder = 6;
    G.scene.add(this.rain);
    // the clouds: a band over the top of the screen, in front of the picture and behind the buttons
    const el = document.createElement('div');
    el.className = 'rainsky';
    el.hidden = true;
    el.innerHTML = '<i class="back"></i><i class="front"></i>';
    el.children[0].style.backgroundImage = `url(${bandTile(false)})`;
    el.children[1].style.backgroundImage = `url(${bandTile(true)})`;
    const hud = document.getElementById('hud');
    if (hud?.parentNode) hud.parentNode.insertBefore(el, hud); else document.body.appendChild(el);
    this.band = el;
    this.drift = 0;
    this.slide = 0; // 0: up out of sight … 1: down (its own clock, not a CSS transition: the thought bubbles must know where it is)
    this.lift = 0; // 1: a close-up, where the band hangs higher (only its bellies show: the dinosaur's head and bubble are up there)
  }

  /** The cloud band comes down (on) or goes up again (off): it slides in _bandStep. */
  _band(on) {
    const el = this.band;
    if (!el) return;
    if (on) { el.hidden = false; this._measure(); }
    el.classList.toggle('on', on);
  }

  /** The band's size (again after a turn of the screen: the sideways scroll wraps at its tile width). */
  _measure() {
    this.bandW = innerWidth; this.bandH = innerHeight;
    this.bandPx = this.band.offsetHeight;
    this.tileW = Math.max(1, this.bandPx * TILE_W / TILE_H);
  }

  /**
   * The band slides down or up, hangs higher in a close-up, and drifts slowly sideways; the
   * thought bubbles keep below it (Fx.cover: a wish must always be seen, review of #74).
   */
  _bandStep(dt, look) {
    const G = this.game, el = this.band;
    if (innerWidth !== this.bandW || innerHeight !== this.bandH) this._measure();
    const on = el.classList.contains('on');
    this.slide = on ? Math.min(1, this.slide + dt / IN) : Math.max(0, this.slide - dt / IN);
    this.lift += ((G.mode === 'visit' ? 1 : 0) - this.lift) * Math.min(1, dt * 2);
    const k = this.slide * this.slide * (3 - 2 * this.slide), up = 1.05 * (1 - k) + 0.4 * this.lift; // (part of its height above the screen's edge)
    el.style.transform = `translateY(${(-up * 100).toFixed(2)}%)`;
    G.fx.cover = look ? 0 : Math.max(0, (this.bandPx * (1 - up) + 6) / innerHeight);
    if (el.classList.contains('look') !== look) el.classList.toggle('look', look);
    this.drift += dt;
    el.children[0].style.transform = `translateX(${-((this.drift * 9) % this.tileW)}px)`;
    el.children[1].style.transform = `translateX(${-((this.drift * 16 + this.tileW * 0.3) % (this.tileW * 0.78))}px)`; // (the front row is 78% as high: so is its tile)
  }

  /** The band is put away (the shower is over). */
  _bandOff() {
    this.band.hidden = true; this.band.classList.remove('on', 'look');
    this.slide = 0; this.lift = 0;
    this.game.fx.cover = 0;
  }

  /**
   * How much rain, and how far away, for the camera that looks now (the park on any screen, a
   * close-up): from a little in front of the lens to a little behind what it looks at, so the
   * drops are about as big on every screen; and as many as the screen is wide.
   */
  _fit() {
    const G = this.game, cam = G.camera, D = Math.max(2, cam.position.distanceTo(G.world.camLookCur));
    cam.updateMatrixWorld(); // (_drop reads it; without drawing – the pace bot – nobody else updates it)
    this.near = Math.max(1.4, D * 0.35); this.far = D * 1.5 + 4;
    // (each drop is drawn see-through over the picture: on a big sharp screen that is a lot of
    // pixels, review of #74, so fewer drops there – about 0.9 of a screen of drops at 1024×768, 0.55 on a 2× tablet)
    const px = innerWidth * innerHeight * G.renderer.getPixelRatio() ** 2, sharp = Math.min(1, Math.max(0.6, (0.8e6 / px) ** 0.35));
    this.n = Math.round(Math.min(DROPS, Math.max(500, 470 * cam.aspect)) * sharp * (G.mode === 'visit' ? 0.6 : 1)); // (a close-up: lighter, the dinosaur is right there)
    this.rain.geometry.setDrawRange(0, this.n);
  }

  /**
   * A raindrop starts again (fill: the shower starts, anywhere on its way down). Each drop falls
   * down its own column, standing on a spot of the picture chosen more often low on the screen
   * (where the ground is near the lens: a spot high up is far away, and every column passes the
   * top of the picture anyway); the drop starts where its column leaves the top of the picture.
   * So the rain covers the whole picture, from whatever camera looks – the park, a close-up.
   */
  _drop(i, p, fill = false) {
    const cam = this.game.camera, T = Math.tan(cam.fov * Math.PI / 360), A = cam.aspect, e = cam.matrixWorld.elements;
    const nx = rand(-1.05, 1.05), ny = -1 + 2.05 * Math.random() ** 3;
    // the spot in view space (camera at 0, looking down −z): where its ray meets the ground, or (sky, too far) a depth on it
    const up = cam.matrixWorldInverse.elements, ux = up[4], uy = up[5], uz = up[6]; // (world up, in view space)
    const rx = nx * T * A, ry = ny * T; // (the ray through it: (rx, ry, −1) per metre of depth)
    const camY = e[13], dn = rx * ux + ry * uy - uz; // (how fast the ray goes up, per metre of depth)
    let d = dn < -1e-3 ? camY / -dn : Infinity;
    if (!(d >= this.near && d <= this.far)) d = this.near + Math.sqrt(Math.random()) * (this.far - this.near);
    const gx = rx * d, gy = ry * d, gz = -d, gh = camY + dn * d; // (the spot, and its height above the ground)
    // the column above it leaves the top of the picture at height h: (gy + h·uy) = 1.05·T·−(gz + h·uz)
    const T2 = 1.06 * T, den = uy + T2 * uz;
    let h = den > 1e-3 ? (T2 * -gz - gy) / den : 8;
    h = Math.min(14, Math.max(0.6, h + rand(0, 0.6)));
    const y = fill ? rand(0, h) : h;
    _v.set(gx + ux * y, gy + uy * y, gz + uz * y).applyMatrix4(cam.matrixWorld);
    p.setXYZ(i, _v.x, Math.max(0, gh) + y, _v.z);
  }

  update(dt) {
    const G = this.game, W = G.world, K = this.K;
    // the next shower comes by itself after a while of play (not in a brand-new game's first minutes)
    if (!this.shower && this._can() && !G.still && (G.save.wishes ?? 0) >= 4 && G.opened('visit')) { // (still: nobody has touched the screen for a minute, Game.still)
      this.rainT -= dt * K;
      if (this.rainT <= 0) { if (this.start('time')) this.rainT = rand(...EVERY) / K; else this.rainT = 20; }
    }
    if (this.shower) this._showerStep(dt);
    this._puddleStep(dt);
    this._rainbowStep(dt);
  }

  _showerStep(dt) {
    const G = this.game, W = G.world, b = W.bounds, S = this.shower;
    S.t += dt;
    if (G.night && S.phase !== 'out') { S.phase = 'out'; S.t = 0; this._band(false); } // (bedtime: the clouds move on)
    if (S.phase === 'in') {
      if (S.t >= IN) { S.phase = 'rain'; S.t = 0; G.audio.sfx('plop', { gain: 0.4 }); }
    } else if (S.phase === 'rain') {
      this.rain.material.opacity = Math.min(0.85, S.t * 0.9);
      if (!S.watered && S.t > 3) { S.watered = true; G.garden?.rained(); } // thirsty flowers get their water
      if (!S.puddled && S.t > 4) { S.puddled = true; this._puddle(); }
      S.soundT -= dt;
      if (S.soundT < 0) { S.soundT = 0.42; G.audio.sfx('rain'); }
      S.rippleT -= dt;
      if (S.rippleT < 0) { // rings where the drops land
        S.rippleT = 0.12;
        G.fx.ripple(_v.set(rand(-0.95, 0.95) * b.rx, 0, rand(-0.9, 0.8) * b.rz), 0xe8f4ff, rand(0.35, 0.6));
      }
      if (S.t >= RAIN) { S.phase = 'out'; S.t = 0; this._band(false); this._sunshine(); }
    } else {
      this.rain.material.opacity = Math.max(0, 0.85 - S.t * 0.9);
      if (S.t >= OUT) {
        this.rain.visible = false; this._bandOff(); this.shower = null;
        W.gloomTarget = 0;
        return;
      }
    }
    // through the binoculars there is neither band nor rain (they look far away)
    const look = G.mode === 'look';
    this._bandStep(dt, look);
    this.rain.visible = !look;
    if (S.phase !== 'in' || S.t > IN * 0.6) {
      const p = this.rain.geometry.attributes.position, sp = this.speed, cam = G.camera;
      const fall = S.phase === 'out' ? 1 : Math.min(1, S.t + (S.phase === 'rain' ? 1 : 0));
      this._fit();
      _m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      const e = _m.elements, near = this.near;
      for (let i = 0; i < this.n; i++) {
        const x = p.getX(i), y = p.getY(i) - sp[i] * dt * fall, z = p.getZ(i);
        // on the ground, or out of the picture (the camera moved: a close-up, a turn): again at the top
        const w = e[3] * x + e[7] * y + e[11] * z + e[15];
        const nx = (e[0] * x + e[4] * y + e[8] * z + e[12]) / w, ny = (e[1] * x + e[5] * y + e[9] * z + e[13]) / w;
        if (y < 0 || w < near * 0.5 || ny < -1.15 || nx < -1.2 || nx > 1.2 || ny > 1.6) this._drop(i, p);
        else p.setY(i, y);
      }
      p.needsUpdate = true;
    }
  }

  /** The rain stops: the sun comes back, and a rainbow. */
  _sunshine() {
    const G = this.game, W = G.world, b = W.bounds;
    W.gloomTarget = 0;
    G.audio.sfx('heal', { gain: 0.6 });
    for (const a of G.actors) if (!a.busy && !a.asleep && !a.removed && Math.random() < 0.5) G.after(rand(0.2, 1.2), () => { if (!a.busy && !a.asleep && !a.removed) a.play('hop'); }, a);
    const own = G.decor.list.find((d) => d.id === 'rainbow'); // he has one standing there already: it sparkles
    if (own) { G.decor.poke(own); return; }
    // (none while hide and seek is on: it stands behind the fence, where a hider may lie, for 14 s; the owner's play test
    // of 31 Dec 2026 found a dinosaur all but hidden behind the rainbow decoration there)
    if (this.rainbow || G.parkGame) return;
    const obj = makeDecor('rainbow');
    obj.position.set(0, 0, -(b.rz + 3.2));
    obj.scale.setScalar(0.01);
    G.scene.add(obj);
    this.rainbow = { obj, t: 0 };
  }

  _rainbowStep(dt) {
    const R = this.rainbow;
    if (!R) return;
    R.t += dt;
    const k = Math.min(1, R.t / 1.4) * Math.min(1, Math.max(0, (14 - R.t) / 1.5));
    R.obj.scale.setScalar(Math.max(0.01, k * k * (3 - 2 * k)));
    if (R.t > 14 || this.game.night) this.dropRainbow();
  }

  /** The rainbow after a shower goes at once (hide and seek begins: it stands behind the fence, where a hider may lie). */
  dropRainbow() {
    const R = this.rainbow;
    if (!R) return;
    this.game.scene.remove(R.obj);
    R.obj.traverse((c) => { c.geometry?.dispose(); if (c.material && c.material.type === 'MeshBasicMaterial') c.material.dispose(); });
    this.rainbow = null;
  }

  // ------------------------------------------------------------------ puddles
  /** Rain on the lawn makes a muddy puddle: as big as the biggest dinosaur needs, where nothing stands. */
  _puddle() {
    const G = this.game, b = G.world.bounds;
    const L = Math.max(1, ...G.actors.filter((a) => !a.removed).map((a) => a.model.dims.length * a.model.scale));
    const k = Math.min(1.25, Math.max(0.7, L / 2.6));
    const n = G.actors.filter((a) => !a.removed).length >= 3 && this.puddles.length === 0 ? 2 : 1;
    for (let i = 0; i < n && this.puddles.length < 2; i++) {
      let best = null, bd = -Infinity; // (review: starting at -1, a crowded lawn left best null and crashed)
      for (let j = 0; j < 12; j++) { // somewhere in the middle of the lawn, away from things and from each other
        const p = G.items.clearSpot(new V3(rand(-0.55, 0.55) * b.rx, 0, rand(-0.45, 0.35) * b.rz), 1.1 * k, 1.1 * k + 0.4);
        let d = 9;
        for (const o of this.puddles) d = Math.min(d, o.pos.distanceTo(p) - 2.6 * k);
        if (G.present) d = Math.min(d, G.present.pos.distanceTo(p) - 1.6);
        for (const s of G.items.sandpits ?? []) if (!s.gone) d = Math.min(d, s.pos.distanceTo(p) - (1.1 + 1.6 * k)); // (never in the sandpit)
        d -= Math.abs(p.x) * 0.08;
        if (d > bd) { bd = d; best = p; }
      }
      const theme = G.world.themeId, obj = makePuddle(theme);
      obj.position.copy(best); obj.rotation.y = rand(-0.4, 0.4); obj.scale.setScalar(0.01);
      G.scene.add(obj);
      this.puddles.push({ id: 'puddle', puddle: true, obj, pos: best, user: null, pop: 0.01, wob: 0, held: false, age: 0, k, rolled: new Set(), theme });
    }
  }

  _puddleStep(dt) {
    const G = this.game;
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const it = this.puddles[i];
      it.age += dt * this.K;
      if (it.theme !== G.world.themeId) { // another place: the puddle goes with it (slush in the snow, wet sand on the beach)
        const obj = makePuddle(it.theme = G.world.themeId);
        obj.position.copy(it.obj.position); obj.rotation.y = it.obj.rotation.y;
        G.scene.remove(it.obj); it.obj.traverse((c) => c.geometry?.dispose());
        G.scene.add(it.obj = obj);
      }
      const drying = (it.age > PUDDLE_TIME && !it.user) || (G.night && !it.user);
      it.pop += ((drying ? 0 : this.raining || it.age > 6 ? 1 : it.age / 6) - it.pop) * Math.min(1, dt * (drying ? 0.8 : 1.5));
      it.wob *= Math.exp(-dt * 3);
      const sq = 1 + Math.sin(G.time * 16) * it.wob * 0.12;
      it.obj.scale.set(it.k * it.pop / Math.sqrt(sq), it.k * sq, it.k * it.pop / Math.sqrt(sq));
      if (drying && it.pop < 0.05) this._removePuddle(it);
    }
  }

  _removePuddle(it) {
    const i = this.puddles.indexOf(it);
    if (i >= 0) this.puddles.splice(i, 1);
    this.game.scene.remove(it.obj);
    it.obj.traverse((c) => c.geometry?.dispose());
  }

  /** Everything away at once (a new park, tests). */
  clear() {
    for (const it of [...this.puddles]) this._removePuddle(it);
    if (this.shower) { this.shower = null; this.rain.visible = false; this._bandOff(); this.game.world.gloomTarget = 0; }
  }
}

const _v = new V3(), _m = new THREE.Matrix4();
