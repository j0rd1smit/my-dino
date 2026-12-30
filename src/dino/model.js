// DinoModel: a built dinosaur ready to put in a scene.
// Owns the skinned mesh, skeleton, eyes and the procedural animation.
// It knows nothing about game rules – actor.js drives it by writing targets
// into `model.pose`; update() smooths them and poses the skeleton.
//
// All animation is procedural (no clips): leg IK in the sagittal plane, a
// travelling wave down the tail, look-at distributed over the neck, springs
// everywhere. See notes/dino-builder.md.
import * as THREE from '../three.js';
import { buildDino } from './build.js';
import { SPECIES, applyAge } from './species.js';
import { makeSkinTexture, getScaleBump, getEyeTexture } from './skin.js';

const V3 = THREE.Vector3;
export const STAGE_AGE = [0, 0.5, 1]; // baby, kid, adult
/** Global size of dinosaurs in the park: specs are authored at 1.0, the paddock wants them smaller. */
export const WORLD_SCALE = 0.72;
const lerp = THREE.MathUtils.lerp;
const clamp = THREE.MathUtils.clamp;
const sstep = THREE.MathUtils.smoothstep;
const TAU = Math.PI * 2;

/** The clap (December 2026): how far both free arms come up, the forearm bends, and swing out (apart) and in (hands together). */
const CLAP = { raise: 1.65, elbow: 0.85, open: 0.32, shut: 1.1 }; // (shut 0.6 left the wrists 60 % of their resting gap apart: no clap)
/** The tummy scratch (the second wave): how far the arms come forward, the forearms bend in to the tummy, the arms swing in, and the rub. */
const SCRATCH = { raise: -0.45, elbow: 0.9, in: 0.55, rub: 0.22 };
/** The Therizinosaurus at its fruit tree (December 2026): one arm (its right) reaches up in front, the forearm bent down, a claw hooked over the branch; the other comes up a little. */
const HOOK = { raise: 2.35, elbow: 0.7, other: 0.3 };
const BROW_TILT = 0.62; // radians of lid slant at brow = ±1
const LID_OPEN = -1.0, LID_SHUT = 0.22; // upper lid rot.x: tucked back … rim across the lower half of the eye
const hiMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const hiGeo = new THREE.SphereGeometry(1, 8, 6);

/** How quickly each pose channel follows its target (1/seconds). */
const RATE = {
  speed: 8, turn: 6, crouch: 3.2, lookYaw: 7, lookPitch: 7, headTilt: 6, headDown: 4.5, jaw: 16,
  tailWag: 5, tailLift: 4, bodyPitch: 7, bodyRoll: 6, squash: 14, lidU: 14, lidL: 10, shake: 10,
  nod: 10, wiggle: 6, armWave: 6, sideLie: 2.5, sit: 3.5, brow: 9,
  paw: 5, // give a paw (#46, big since #83): one foot or arm up high and out towards the child (spec.paw)
  thumbs: 5, // two thumbs up (#111, the Iguanodon's own trick): the paw with both hands at once, standing tall (spec.paw)
  roll: 2.6, // roll over (#83, the Ankylosaurus' trick instead of the paw): onto its back, legs in the air (spec.roll)
  sitUp: 3.2, // the sit trick (#83): rump on the ground, front up, chest out (spec.sit); the everyday `sit` is smaller
  jump: 12, // the jump (#108): below 0 down low for the wind-up, above 0 legs tucked up in the air (spec.jump)
  rear: 7, // a heavy grown-up's jump is a stomp (#108): front up high, the front feet off the ground (spec.jump.rear)
  flop: 6, // "play dead", gently (#108): over onto its side, legs folded; a big one belly down, legs splayed (spec.flop)
  wink: 14, // one eye open while the other stays shut: the peek (#108)
  clap: 6, // clap (December 2026, the Allosaurus' own trick): both long arms up in front of the chest …
  clapIn: 30, // … and the hands together (fast: each clap is a target of 1 for a moment, tricks.js)
  glow: 4, // the Styracosaurus' crown show: the hard parts (its spikes and horn) light up in spec.glow
  swish: 7, // the Diplodocus' tail swish: −1 … 1 sweeps the whole tail to one side and the other
  shuffle: 10, // the Dilophosaurus' crest dance (the second wave): −1 … 1 leans onto one foot and lifts the other, a two-step
  scratch: 5, // the Therizinosaurus' tummy scratch: both long arms in, the claws on its own round tummy …
  rub: 25, // … rubbing up and down (−1 … 1, the two arms in turn) …
  thump: 30, // … and its camera-side hind foot thumps the ground, like a happy dog's
  hook: 6, // the Therizinosaurus at its fruit tree: one long arm up in front, a claw hooked over the branch (favourites.js)
  seat: 4, // sitting in a seat (the seesaw): the seat body (seatUp), hind legs dangling over the seat's front rim (model.seatAt)
};

/**
 * The random source of a picture's model (an icon, a card, a game's picture, a size measured once): its breath, blink and
 * sway start the same every time, and it draws none of the game's random numbers. A picture is drawn once and kept, so
 * a game that found it kept drew fewer of them than one that drew it: with a seed, another park (#210 item 11, node).
 */
export const PICTURE = () => 0.5;

export class DinoModel {
  /**
   * @param {string} speciesId
   * @param {{seed:number}} genes
   * @param {number} stage 0 baby · 1 kid · 2 adult
   * @param {() => number} rnd where its breath, blink and sway start (PICTURE for a picture: see there)
   */
  constructor(speciesId, genes, stage = 2, rnd = Math.random) {
    this.speciesId = speciesId;
    this.genes = genes;
    this.stage = stage;
    this.group = new THREE.Group();
    this.inner = new THREE.Group(); // scaled to species size
    this.group.add(this.inner);
    this.pose = {};
    this.cur = {};
    for (const k of Object.keys(RATE)) { this.pose[k] = 0; this.cur[k] = 0; }
    this.time = rnd() * 10;
    this.phase = rnd();
    this.blinkT = 1 + rnd() * 3;
    this.blink = 0;
    this.breath = rnd() * TAU;
    this.eyeLook = new THREE.Vector2();
    this._build();
  }

  _build() {
    const base = SPECIES[this.speciesId];
    const spec = applyAge(base, STAGE_AGE[this.stage]);
    this.spec = spec;
    const built = buildDino(spec);
    this.built = built;
    this.dims = built.dims;
    this.scale = spec.scale * WORLD_SCALE;

    const tex = makeSkinTexture(spec, this.genes);
    this.palette = tex.userData.palette;
    this.skinMat = new THREE.MeshStandardMaterial({
      map: tex, bumpMap: getScaleBump(), bumpScale: 1.4, roughness: 0.82, metalness: 0, vertexColors: true,
    });
    this.hardMat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0, vertexColors: true }); // (horns, crests, plates: they light up in a show)
    this.dullMat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0, vertexColors: true }); // (claws, teeth, the mouth: they never do, #166)

    this.bones = built.bones.map((b) => { const o = new THREE.Bone(); o.name = b.name; o.rotation.order = 'YXZ'; return o; });
    built.bones.forEach((b, i) => {
      const o = this.bones[i];
      if (b.parent >= 0) { o.position.copy(b.pos).sub(built.bones[b.parent].pos); this.bones[b.parent].add(o); }
      else o.position.copy(b.pos);
    });
    this.B = {};
    for (const [name, i] of Object.entries(built.B)) this.B[name] = this.bones[i];

    this.mesh = new THREE.SkinnedMesh(built.geometry, [this.skinMat, this.dullMat, this.hardMat]);
    this.mesh.add(this.bones[0]);
    this.bones[0].updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(this.bones));
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.inner.add(this.mesh);
    this.inner.scale.setScalar(this.scale);

    this._buildEyes();
    this._prepareRig();
  }

  _buildEyes() {
    const irisHex = this.spec.eyeColor ?? 0xc98a2b;
    const eyeMat = new THREE.MeshStandardMaterial({ map: getEyeTexture(irisHex), roughness: 0.12, metalness: 0 });
    const lidMat = new THREE.MeshStandardMaterial({ roughness: 0.8, vertexColors: true });
    this.eyeMats = [eyeMat, lidMat];
    // Lids are half spheres whose rim is painted dark: open it is an eyeliner / brow line over
    // the eye, shut the two rims meet in one dark curved lash line (not a skin-coloured bulge).
    const r0 = this.built.eyes[0].r;
    const lidGeo = (rad, hex) => {
      const g = new THREE.SphereGeometry(rad, 16, 8, 0, TAU, 0, Math.PI / 2);
      const skin = new THREE.Color(hex), lash = new THREE.Color(0x1d1210), c = new THREE.Color();
      const p = g.attributes.position, col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) c.copy(skin).lerp(lash, 1 - sstep(p.getY(i) / rad, 0.26, 0.42)).toArray(col, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return g;
    };
    // lids take the colour of the face, so a shut eye is a lash line on the head and not a ball stuck on it
    const upperGeo = lidGeo(r0 * 1.13, new THREE.Color(this.palette.base).lerp(new THREE.Color(this.palette.back), 0.25).getHex());
    const lowerGeo = lidGeo(r0 * 1.08, this.palette.base);
    this.lidGeos = [upperGeo, lowerGeo];
    this.eyes = this.built.eyes.map((e) => {
      const socket = new THREE.Group();
      socket.position.copy(e.pos);
      // orient socket: +Z = gaze direction out of the head, +Y ≈ up
      const m = new THREE.Matrix4().lookAt(e.dir, new V3(0, 0, 0), new V3(0, 1, 0));
      socket.quaternion.setFromRotationMatrix(m);
      const ballGeo = new THREE.SphereGeometry(e.r, 18, 14);
      ballGeo.rotateX(Math.PI / 2);
      const ball = new THREE.Mesh(ballGeo, eyeMat);
      const hi = new THREE.Mesh(hiGeo, hiMat);
      hi.scale.setScalar(e.r * 0.22);
      hi.position.set(-e.side * e.r * 0.3, e.r * 0.42, e.r * 0.82);
      const upper = new THREE.Mesh(upperGeo, lidMat);
      upper.rotation.order = 'ZYX'; // close (x) first, then tilt the lid line (z) = the "eyebrow"
      const lower = new THREE.Mesh(lowerGeo, lidMat);
      lower.scale.y = -1;
      socket.add(ball, hi, upper, lower);
      this.B.head.add(socket);
      return { socket, ball, hi, upper, lower, side: e.side, r: e.r };
    });
    this.setLids(0, 0);
  }

  /**
   * upper/lower: 0 = wide open … 1 = closed.
   * brow: tilt of the upper lid line. +1 = frown (lid low over the front of the eye: cross),
   * -1 = the opposite slant (lid low over the back of the eye: sad, sorry, ouch).
   * A shut eye is a "⌣" lash line: the upper lid stops below the middle and the lower lid
   * comes up to meet it. A raised lower lid alone gives the happy "⌒" squint.
   */
  setLids(upper, lower, brow = 0, wink = 0) {
    for (const e of this.eyes) {
      const u = e.side < 0 ? upper * (1 - wink) : upper; // wink: the right eye (the one the close-up sees, on top when it flops) opens (#108)
      const up = lerp(LID_OPEN, LID_SHUT, Math.max(u, Math.abs(brow) * 0.42));
      const meet = sstep(u, 0.35, 1);
      e.upper.rotation.x = up;
      e.upper.rotation.z = brow * e.side * BROW_TILT;
      e.lower.rotation.x = Math.min(lerp(1.25, -0.2, lower), lerp(1.25, LID_SHUT - 0.1, meet));
      e.hi.visible = u < 0.6;
      e.socket.scale.z = 1 - 0.42 * meet; // a shut eye lies flatter in its socket
    }
  }

  // ------------------------------------------------------------------ rig
  _prepareRig() {
    const { built } = this;
    const bp = (i) => built.bones[i].pos;
    const names = ['hips', ...built.chains.spine.map((_, i) => 'spine' + (i + 1)), 'chest', ...built.chains.neck.map((_, i) => 'neck' + (i + 1)), 'head'];
    this.fwd = names.map((n) => ({ name: n, bone: this.B[n], rest: bp(built.B[n]) }));
    this.iChest = names.indexOf('chest');
    this.iHead = names.length - 1;
    this.tail = built.chains.tail.map((i) => this.bones[i]);
    this.restHipY = bp(built.B.hips).y;
    this.restHipZ = bp(built.B.hips).z;
    const quad = !!this.spec.fore && this.spec.fore.ground !== false;
    this.quad = quad;
    const g = this.spec.gait ?? {};
    const legLen = this.restHipY;
    this.gait = {
      f0: (g.f0 ?? (quad ? 0.75 : 0.95)) * [1.9, 1.4, 1][this.stage],
      strideMax: (g.stride ?? (quad ? 0.75 : 0.95)) * legLen,
      lift: (g.lift ?? 0.2) * legLen,
      bob: (g.bob ?? (quad ? 0.02 : 0.045)) * legLen,
      roll: g.roll ?? (quad ? 0.03 : 0.05),
      yaw: g.yaw ?? 0.06,
      duty: g.duty ?? (quad ? 0.64 : 0.58),
      // [from, to] speed (design units / s) over which a four-legged walker rears up and runs
      // on its hind legs (Parasaurolophus), and how far the body tips up (radians)
      runUp: quad && g.runUp ? g.runUp : null,
      runPitch: g.runPitch ?? 0.34,
    };
    this.legs = built.legs.map((l) => {
      let offset;
      if (!quad) offset = l.side > 0 ? 0 : 0.5;
      else if (l.kind === 'hind') offset = l.side > 0 ? 0 : 0.5;
      else offset = l.side > 0 ? 0.75 : 0.25; // lateral-sequence walk
      return {
        ...l,
        bones: l.bones.map((i) => this.bones[i]),
        footBone: this.bones[l.foot],
        parentIsChest: l.kind === 'fore',
        jointRest: l.joint,
        offset,
        fold: (l.kind === 'fore' ? this.spec.fore.fold : null) ?? [1.0, -1.75],
      };
    });
    const n = names.length;
    this._pit = new Array(n).fill(0);
    this._fkBuf = { pos: names.map(() => ({ y: 0, z: 0 })), acc: new Array(n).fill(0), mouth: { y: 0, z: 0 } };
    this.mouthRest = this.dims.chin.clone();
    // how freely each tail bone swings (1 = supple … ~0 = a stiff rod, e.g. the back half of an Ankylosaurus tail)
    const nT = this.tail.length, stiff = this.spec.tailStiff ?? 0;
    this.tailFlex = this.tail.map((_, i) => 1 - (stiff > 0 ? 0.88 * sstep((i + 0.5) / nT, 1 - stiff - 0.12, 1 - stiff + 0.12) : 0));
    this._solveLie();
    this._solveEat();
    this._solveTricks();
  }

  /**
   * The two body tricks (#83), solved once per build from spec.sit and spec.paw: big enough to
   * read from across the room. sitUp: the body pitches up by `pitch` round the hips and drops
   * until the rump (the stations from `rump` behind the hips to the chest) touches the ground;
   * `back` of the pitch is given back along the spine (chest less tipped), `neck` down the neck,
   * the head gets the rest (it stays level); `beg` lifts the front feet off the ground and holds
   * them in front of the chest (a dog begging; unused: it looked like a paw); `tail` lifts the tail
   * base a little more; free arms are held up in front of the chest (`arms`).
   * paw: which limb (`leg`: fore = a front foot, hind = a hind foot, arm = a free arm), which side
   * (`side`: -1 is the right, the side the close-up camera sees), where the foot goes (`ang` from
   * straight down, forward is positive, `reach` of the leg's length), `out` (swung out sideways),
   * `foot` (sole turned to the child), and the body: `lean` (roll away from the lifted leg),
   * `rear` (front up), `sink` (hips down, a share of the lying drop) and `tuck` (the other front
   * foot off the ground too: standing up on its hind legs). A free arm: `arm` = [raise, elbow, out].
   */
  _solveTricks() {
    const sp = this.spec, quad = this.quad, S0 = sp.sit ?? {}, st = sp.spine;
    const bot = (r) => r[1] - (r[4] ?? r[3]), hipS = st[sp.hip];
    const solveSit = (S) => {
      const p = S.pitch ?? (quad ? 0.7 : 0.45);
      let low = 1e9;
      for (let i = Math.max(0, sp.hip - (S.rump ?? 1)); i <= sp.chest; i++) {
        const dy = bot(st[i]) - hipS[1], dz = st[i][0] - hipS[0];
        low = Math.min(low, dy * Math.cos(-p) - dz * Math.sin(-p));
      }
      const hipY = Math.min(this.restHipY, -low * (S.sink ?? 1) + (S.lift ?? 0) * this.restHipY);
      const back = (S.back ?? 0.15) * p, neck = (S.neck ?? 0.3) * (p - back);
      return {
        pitch: p, drop: this.restHipY - hipY, back, neck, head: p - back - neck + (S.head ?? 0),
        beg: S.beg ?? false, tail: S.tail ?? 0, tailDown: S.tailDown ?? 0, slide: S.slide ?? 0.12,
        arms: S.arms ?? [0.9, 1.2], hipY,
      };
    };
    this.sitUp = solveSit(S0);
    const hipY = this.sitUp.hipY;
    // the seesaw's seat (the `seat` channel): the sit-up body more upright, pitch 1.35 (the trick's 0.75–1.0 leant a
    // four-legged one out over the front rim; spec.seat.pitch: the Stegosaurus' back slopes down to its short front legs,
    // it needs 1.6), rump on the seat, never begging. Solved once here; the update mixes it in for C.seat.
    this.seatUp = solveSit({ ...S0, pitch: 1.35, beg: false, ...(sp.seat ?? {}) });
    this._suMix = { ...this.sitUp, arms: [...this.sitUp.arms] };
    const W = sp.paw ?? {}, DEG = Math.PI / 180;
    this.pawPose = {
      leg: W.leg ?? (quad ? 'fore' : 'arm'), side: W.side ?? -1,
      ang: (W.ang ?? 95) * DEG, reach: W.reach ?? 0.92, out: W.out ?? 0.25, foot: W.foot ?? -1.1,
      lean: W.lean ?? 0.12, rear: W.rear ?? 0.1, sink: W.sink ?? 0.1, meta: (W.meta ?? 60) * DEG,
      arm: W.arm ?? [2.3, 0.3, 0.5], other: W.other ?? 0.4, tuck: W.tuck ?? 0,
      twist: W.twist ?? 0, // (#111: the forearm turned round its own length, so the Iguanodon's thumb spike points at the sky)
    };
    // (a twist is a turn of the forearm round its own length: applied before the elbow bends, rotation order XYZ)
    if (this.pawPose.twist) for (const L of this.legs) if (L.kind === (this.pawPose.leg === 'arm' ? 'fore' : this.pawPose.leg) && L.bones[1]) L.bones[1].rotation.order = 'XYZ';
    // how much taller than standing each pose gets (head top, or the paw held up): the close-up steps back for it
    const n = this.fwd.length, iC = this.iChest, nNeck = n - iC - 2, hl = this.dims.headLen * 0.5;
    const headY = (p0, back, neck, head, y) => {
      const pit = new Array(n).fill(0);
      pit[0] = p0;
      for (let i = 1; i <= iC; i++) pit[i] = back / iC;
      for (let j = 1; j <= nNeck; j++) pit[iC + j] = neck / nNeck;
      pit[n - 1] = head + (nNeck ? 0 : neck);
      const fk = this._fk(pit, y, this.restHipZ);
      return { head: fk.pos[n - 1].y + hl, chest: fk.pos[iC].y };
    };
    const H = this.dims.height, su = this.sitUp, pp = this.pawPose;
    su.tall = Math.max(1, headY(-su.pitch, su.back, su.neck, su.head, hipY).head / H);
    const pr = headY(-pp.rear, 0, 0, pp.rear, this.restHipY - pp.sink * this.lieDrop), fore = this.legs.find((l) => l.kind === 'fore');
    const pawTop = fore ? pr.chest + (fore.L[0] + fore.L[1]) * Math.max(0, -Math.cos(pp.leg === 'arm' ? Math.min(Math.PI, pp.arm[0]) : pp.ang)) : 0;
    pp.tall = Math.max(1, pr.head / H, pawTop / H);
    // roll over: the body turns round its long axis by `ang` (away from the camera's side, so the
    // belly faces the child) about the middle of the hips' cross-section, which is lifted so the
    // body rests on its back; the head turns back by `head` of it (the face stays the right way up)
    const R = sp.roll ?? {}, hs = st[sp.hip], rh = (hs[3] + (hs[4] ?? hs[3])) / 2;
    this.rollPose = { ang: (R.ang ?? 150) * DEG, w: hs[2] * (R.wide ?? 1.1), h: rh * (R.wide ?? 1.1), c: hs[1] + (hs[3] - (hs[4] ?? hs[3])) / 2, head: R.head ?? 0.6, side: R.side ?? 1, lift: R.lift ?? 0 }; // (lift: the neck curls towards the belly, so the head is held up off the ground, #111)
    // the jump (#108): legs tucked by `tuck` of their length in the air; a heavy grown-up (spec.jump.stomp) does not leave the
    // ground: its front goes up by `rear` (radians, round the hips) with the front feet held up, and comes down with a BOOM
    const J = sp.jump ?? {};
    this.jumpPose = { stomp: !!J.stomp && this.stage === 2, rear: J.rear ?? 0.4, tuck: J.tuck ?? 0.4 };
    const jr = this.jumpPose.rear, hop = (0.45 * this.scale + 0.15) * 1.15 / this.scale; // (actor.hopHeight × the jump's 1.15, in design units)
    this.jumpPose.tall = this.jumpPose.stomp ? Math.max(1, headY(-jr, 0, 0, jr * 0.7, this.restHipY).head / H) : 1 + hop / H;
    // play dead, gently (#108): onto its side by `ang` (the way it rolls over, so the belly and the folded legs face the
    // child), the head turned back by `head` of it; a big four-legged one (`flat`) lies belly down instead, legs splayed by `splay`
    const F = sp.flop ?? {};
    this.flopPose = { flat: F.flat ? 1 : 0, ang: (F.ang ?? 84) * DEG, head: F.head ?? 0.35, splay: F.splay ?? 0.9, fold: F.fold ?? 0.45 };
  }

  /**
   * 2-D forward kinematics of hips → spine → chest → neck → head in the
   * sagittal plane. pitches[i] is the local rot.x of chain bone i.
   * Writes into a shared buffer (no garbage per frame): use the result before the next call.
   */
  _fk(pitches, hipY, hipZ) {
    const n = this.fwd.length, out = this._fkBuf;
    const pos = out.pos, acc = out.acc;
    let a = 0, y = hipY, z = hipZ;
    for (let i = 0; i < n; i++) {
      a += pitches[i];
      pos[i].y = y; pos[i].z = z; acc[i] = a;
      if (i < n - 1) {
        const dy = this.fwd[i + 1].rest.y - this.fwd[i].rest.y, dz = this.fwd[i + 1].rest.z - this.fwd[i].rest.z;
        const c = Math.cos(a), s = Math.sin(a);
        y += dy * c - dz * s; z += dy * s + dz * c;
      }
    }
    const h = this.fwd[n - 1].rest;
    const my = this.mouthRest.y - h.y, mz = this.mouthRest.z - h.z;
    const c = Math.cos(a), s = Math.sin(a);
    out.mouth.y = y + my * c - mz * s; out.mouth.z = z + my * s + mz * c;
    return out;
  }

  /** Lowest point of the underside of the head for an _fk result (sagittal plane). */
  _headLow(fk, out = _low) {
    const n = this.fwd.length, p = fk.pos[n - 1];
    const c = Math.cos(fk.acc[n - 1]), s = Math.sin(fk.acc[n - 1]);
    out.y = 1e9;
    for (const q of this.built.rest.headBottom) {
      const y = p.y + q.y * c - q.z * s;
      if (y < out.y) { out.y = y; out.z = p.z + q.y * s + q.z * c; }
    }
    return out;
  }

  /** The same, but through the real bones (so it also counts the sideways curl of the neck). */
  _headLow3(pit, yaw, hipY, hipZ, roll = 0) {
    const f = this.fwd;
    _m.identity();
    for (let i = 0; i < f.length; i++) {
      const b = f[i].bone;
      if (i === 0) b.position.set(0, hipY, hipZ);
      b.rotation.set(pit[i], yaw[i], i === f.length - 1 ? roll : 0, 'YXZ');
      b.updateMatrix();
      _m.multiply(b.matrix);
    }
    let low = 1e9;
    for (const q of this.built.rest.headBottom) low = Math.min(low, _v.set(0, q.y, q.z).applyMatrix4(_m).y);
    if (roll) for (const q of this.built.rest.headSide) low = Math.min(low, _v.set(q.x, q.y, q.z).applyMatrix4(_m).y, _v.set(-q.x, q.y, q.z).applyMatrix4(_m).y);
    return low;
  }

  /**
   * The lying pose (pose.crouch = 1), solved once per build: belly on the ground under hips
   * and shoulders, neck curled to one side until the chin rests on the ground, tail laid
   * down and curled the same way. Species can tune it with spec.lie = { yaw, head, tail, … }.
   */
  _solveLie() {
    const sp = this.spec, st = sp.spine, R = this.built.rest, L = sp.lie ?? {};
    const n = this.fwd.length, iC = this.iChest, nNeck = n - iC - 2;
    const bot = (r) => r[1] - (r[4] ?? r[3]);
    const hipS = st[sp.hip], chS = st[sp.chest];
    const bp = Math.atan2(bot(chS) - bot(hipS), chS[0] - hipS[0]) * (L.level ?? 1);
    let low = 1e9;
    for (let i = sp.hip; i <= sp.chest; i++) {
      const dy = bot(st[i]) - hipS[1], dz = st[i][0] - hipS[0];
      low = Math.min(low, dy * Math.cos(bp) - dz * Math.sin(bp));
    }
    const hipY = -low * (L.sink ?? 0.94); // a soft belly flattens a little
    this.lieDrop = Math.max(0, this.restHipY - hipY);

    // head: lay the underside of the jaw flat
    const hb = R.headBottom;
    let deep = hb[0];
    for (const q of hb) if (q.y < deep.y) deep = q;
    const chin = hb[hb.length - 2];
    const flat = chin.z > deep.z + 1e-3 ? Math.atan2(chin.y - deep.y, chin.z - deep.z) : 0;
    const headAbs = flat * (L.flat ?? 0.85) + (L.head ?? 0);
    const side = (this.genes.seed & 1) ? 1 : -1; // every individual has its own favourite side
    // the head laid on its cheek (spec.lie.roll, #111): the top of the head turns away from the body, so the face looks up
    // at the camera instead of the skull roof (a Pachycephalosaurus dome in front of the curled body was an egg)
    const roll = (L.roll ?? 0) * side;
    const yawTot = (L.yaw ?? (nNeck >= 2 ? 0.7 : 0.34)) * side;
    const pit = new Array(n).fill(0), yaw = new Array(n).fill(0);
    for (let j = 1; j <= nNeck; j++) yaw[iC + j] = (yawTot * 0.75) / nNeck;
    yaw[n - 1] = yawTot * 0.25;
    // neck: like a rope laid down from the shoulders. Each joint sinks towards the ground as
    // far as it can bend, the last one sets the head down flat.
    let headRest = -1e9;
    for (const q of hb) headRest = Math.max(headRest, -(q.y * Math.cos(headAbs) - q.z * Math.sin(headAbs)));
    pit[0] = bp;
    const fk0 = this._fk(pit, hipY, this.restHipZ);
    let acc = fk0.acc[iC - 1] ?? bp, y = fk0.pos[iC].y;
    for (let i = iC; i < n - 1; i++) {
      const a0 = this.fwd[i].rest, a1 = this.fwd[i + 1].rest;
      const dy = a1.y - a0.y, dz = a1.z - a0.z, len = Math.hypot(dy, dz), phi = Math.atan2(dz, dy);
      const target = i + 1 === n - 1 ? headRest + (L.ground ?? -0.005) : R.neckR[i - iC] * 0.9 + 0.012;
      const A = Math.acos(clamp((target - y) / len, -1, 1)) - phi;
      const cap = i === iC ? (L.chest ?? 0.3) : (L.joint ?? 0.65);
      pit[i] = clamp(A - acc, -cap, cap);
      acc += pit[i];
      y += dy * Math.cos(acc) - dz * Math.sin(acc);
    }
    pit[n - 1] = headAbs - acc;
    // the sideways curl lifts or lowers the head a little: settle it through the real bones
    const base = pit[iC + 1], hBase = pit[n - 1];
    const f = (d) => { pit[iC + 1] = base + d; pit[n - 1] = hBase - d; return this._headLow3(pit, yaw, hipY, this.restHipZ, roll) - (L.ground ?? -0.005); };
    let lo = -0.4, hi = 0.4;
    if (f(lo) > 0 && f(hi) < 0) for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (f(mid) > 0) lo = mid; else hi = mid; }
    else hi = f(lo) <= 0 ? lo : hi;
    f(hi);
    this.lie = { pit: pit.slice(), yaw: yaw.slice(), side, hipY, roll };

    // tail: each joint comes to rest on the ground, then it curls round the body
    const B = this.built, nT = this.tail.length;
    const tb = B.chains.tail.map((i) => B.bones[i].pos);
    const hips = this.fwd[0].rest;
    acc = bp;
    y = hipY + (tb[0].y - hips.y) * Math.cos(bp) - (tb[0].z - hips.z) * Math.sin(bp);
    const tp = [], ty = [];
    const curl = (L.tail ?? 2.3) * (sp.tailCurl ?? 1);
    // lying, a stiff tail (spec.tailStiff) is not stiff: it curls evenly like any other. Curled only near the hips, the
    // stiff rest of a Pachycephalosaurus tail stuck out (and up) like a spike (#111 review). update() blends the
    // stiffness away by how far it lies, × (1 − lie).
    const fsum = nT;
    for (let k = 0; k < nT; k++) {
      const nx = k < nT - 1 ? tb[k + 1] : R.tailTip;
      const dy = nx.y - tb[k].y, dz = nx.z - tb[k].z;
      const len = Math.hypot(dy, dz), phi = Math.atan2(dz, dy);
      const target = R.tailR[k + 1] * 0.9 + 0.012;
      const A = -Math.acos(clamp((target - y) / len, -1, 1)) - phi;
      const r = clamp(A - acc, -0.5, 0.5);
      acc += r;
      y += dy * Math.cos(acc) - dz * Math.sin(acc);
      tp.push(r);
      ty.push((-side * curl) / fsum);
    }
    this.lieTail = { pit: tp, yaw: ty };
    // back to the rest pose: update() owns these bones from here on
    for (const o of this.fwd) o.bone.rotation.set(0, 0, 0, 'YXZ');
    this.fwd[0].bone.position.set(0, this.restHipY, this.restHipZ);
  }

  /**
   * The eating pose (pose.headDown = 1), solved once per build. The mouth has to reach the
   * ground where the food lies WITHOUT the head tucking under the chest: the snout never
   * points further down than `nose`, so short-necked animals dip their shoulders (the front
   * legs bend) and long-necked ones lower the neck in an even arc. Species can tune it with
   * spec.eat = { nose, body, crouch, lean, joint }.
   */
  _solveEat() {
    const sp = this.spec, E = sp.eat ?? {};
    const n = this.fwd.length, iC = this.iChest, nNeck = n - iC - 2, quad = this.quad;
    const nose = (E.nose ?? (quad ? 46 : 50)) * DEG;
    const headAbs = nose - this.dims.headPitch;
    const capB = E.body ?? (quad ? 0.36 : 0.85);
    this.reachCrouch = E.crouch ?? (quad ? 0.1 : 0.4);
    const leanMax = (E.lean ?? (quad ? 0.2 : 0)) * this.restHipY;
    const hipY = this.restHipY - this.lieDrop * this.reachCrouch;
    const zT = (this.dims.front - 0.1) * 0.92; // where actor.js puts the food
    const ground = 0.02, jointCap = E.joint ?? 0.5, zTol = this.dims.headLen * 0.5;
    const pit = this._pit, w = new Array(n).fill(0);
    let best = null, bestCost = 1e9, lowest = null, lowestY = 1e9;
    for (const e of [0, 0.7, 1.6]) { // 0 = an even arc … larger = swing from the base of the neck
      w.fill(0);
      for (let i = 1; i < iC; i++) w[i] = 0.08;
      w[iC] = quad ? 0.3 : 0.2;
      for (let j = 1; j <= nNeck; j++) w[iC + j] = Math.pow(1 - (j - 1) / nNeck, e);
      const ws = w.reduce((x, q) => x + q, 0), wMax = Math.max(...w) / ws;
      const nMax = jointCap / wMax;
      for (let il = 0; il <= 2; il++) {
        const lean = (leanMax * il) / 2;
        for (let ib = 0; ib <= 10; ib++) {
          const Bp = (capB * ib) / 10;
          const f = (N) => {
            pit[0] = Bp;
            for (let i = 1; i < n - 1; i++) pit[i] = (N * w[i]) / ws;
            pit[n - 1] = headAbs - Bp - N;
            return this._headLow(this._fk(pit, hipY, this.restHipZ - lean));
          };
          let lo = -0.5, hi = lo, found = f(lo).y <= ground;
          while (!found && hi < nMax) { lo = hi; hi = Math.min(nMax, hi + 0.07); found = f(hi).y <= ground; }
          if (!found) { const q = f(nMax); if (q.y < lowestY) { lowestY = q.y; lowest = { pit: pit.slice(), lean }; } continue; }
          for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (f(mid).y > ground) lo = mid; else hi = mid; }
          const q = f(hi);
          const joint = (hi * wMax) / jointCap, head = Math.max(0, Math.abs(pit[n - 1]) - 0.5);
          const dz = (q.z - zT) / zTol;
          const cost = (quad ? 1.1 : 0.45) * (ib / 10) ** 2 + joint * joint + 0.5 * dz * dz + 0.35 * (il / 2) ** 2 + 6 * head * head;
          if (cost < bestCost) { bestCost = cost; best = { pit: pit.slice(), lean }; }
        }
      }
    }
    this.eat = best ?? lowest ?? { pit: new Array(n).fill(0), lean: 0 };
    pit.fill(0);
  }

  /** Advance animation. dt in seconds. */
  update(dt) {
    const P = this.pose, C = this.cur, G = this.gait;
    this.time += dt;
    const t = this.time;
    if (this.spinners) for (const o of this.spinners) o.rotation.y += dt * o.userData.spin;
    if (this.flappers) for (const o of this.flappers) o.rotation.z = o.userData.flap * Math.sin(t * 6); // fairy wings flutter
    for (const k in RATE) C[k] += (P[k] - C[k]) * (1 - Math.exp(-RATE[k] * dt));

    // ---- gait ----
    const vd = C.speed / this.scale; // design units / s
    const veff = Math.abs(vd) + Math.abs(C.turn) * this.dims.length * 0.16;
    const f = Math.max(G.f0, (veff * G.duty) / G.strideMax);
    const stride = (veff * G.duty) / f * Math.sign(vd || 1);
    const amp = sstep(Math.abs(stride), 0, G.strideMax * 0.25);
    this.phase = (this.phase + f * dt * (veff > 0.01 ? 1 : 0)) % 1;
    const ph = this.phase;
    // outfit pieces that dangle (outfits.js, userData.swing): a slow sway standing, a swing with every step walking
    // a balloon on its string (outfits.js, userData.float): straight up whatever the neck does, swaying a little, a step bobs it;
    // leaning back and out (`back`, `out`) where straight up would go through the head (a long-neck's, #159)
    if (this.floaters?.length) {
      this.group.getWorldQuaternion(_fq3);
      _fv.set(0, 0, 1).applyQuaternion(_fq3);
      _fq3.setFromAxisAngle(_fy, Math.atan2(_fv.x, _fv.z)); // (only which way it faces: the lean goes to its back)
      for (const o of this.floaters) {
        const w = o.userData.float;
        o.parent.getWorldQuaternion(_fq).invert();
        _fe.set(w.k * Math.sin(t * 1.3 + w.ph) + amp * 0.08 * Math.sin(TAU * ph * 2) - (w.back ?? 0), 0, w.k * Math.cos(t * 1.1 + w.ph) - (w.sign ?? 1) * (w.out ?? 0));
        o.quaternion.copy(_fq).multiply(_fq3).multiply(_fq2.setFromEuler(_fe));
      }
    }
    if (this.swingers) for (const o of this.swingers) { const w = o.userData.swing; o.rotation[w.axis] = w.rest + w.k * (0.25 * Math.sin(t * 2.2 + w.ph) + amp * Math.sin(TAU * ph * 2 + w.ph)); }
    const FP = this.flopPose, JP = this.jumpPose, flat = C.flop * FP.flat, fs = C.flop - flat; // (flat: belly down, a lying pose; fs: on its side)
    const lie = Math.max(C.crouch, flat);
    const stand = 1 - lie;
    const yawL = flat > C.crouch ? -this.lie.side * 0.6 * lie : lie; // (flopped belly down: the neck curls a little to its right, where the child is)

    // ---- breathing ----
    this.breath += dt * lerp(2.2, 1.1, lie) * [1.5, 1.2, 1][this.stage];
    const br = Math.sin(this.breath);

    // ---- body ----
    const reach = C.headDown;
    const LIE = this.lie, EAT = this.eat;
    const bobN = this.quad ? 2 : 2;
    const bob = -G.bob * amp * (0.5 - 0.5 * Math.cos(TAU * ph * bobN));
    const PW = this.pawPose, pw = C.paw, th = C.thumbs, pwr = Math.max(pw, th); // (two thumbs up: the paw's stance)
    // sitting up (the trick), or in a seat (the seesaw: the same body, more upright, solved as seatUp): one body, mixed
    let SU = this.sitUp, su = C.sitUp;
    if (C.seat > 0.001) {
      su = Math.max(su, C.seat);
      const k = clamp(C.seat / su, 0, 1), A = this.sitUp, B = this.seatUp, M = this._suMix;
      for (const f of ['pitch', 'drop', 'back', 'neck', 'head', 'tail', 'tailDown', 'slide']) M[f] = lerp(A[f], B[f], k);
      M.arms[0] = lerp(A.arms[0], B.arms[0], k); M.arms[1] = lerp(A.arms[1], B.arms[1], k); M.beg = A.beg && k < 0.5;
      SU = M;
    }
    const sitDrop = C.sit * this.lieDrop * (this.quad ? 0.55 : 0.5) * (1 - su) + su * SU.drop + pwr * PW.sink * this.lieDrop;
    const hipY = this.restHipY - this.lieDrop * Math.max(lie, reach * this.reachCrouch) - sitDrop - Math.max(0, -C.jump) * this.lieDrop * 0.4 + bob * stand + br * 0.004;
    const hipZ = this.restHipZ - reach * EAT.lean * stand;
    const n = this.fwd.length;
    const pit = this._pit;
    // eating and lying are whole poses that were solved when the model was built
    for (let i = 0; i < n; i++) pit[i] = reach * EAT.pit[i] * stand + lie * LIE.pit[i];
    // running on two legs: the front comes up, the neck bends back down so the head stays level
    const up = G.runUp ? sstep(Math.abs(vd), G.runUp[0], G.runUp[1]) * stand * (1 - reach) * (1 - Math.max(C.sit, su)) : 0;
    const upP = up * G.runPitch;
    const poseP = -C.bodyPitch - C.sit * (this.quad ? 0.42 : 0.3) * (1 - su) - su * SU.pitch - pwr * PW.rear - C.rear * JP.rear - upP + amp * 0.02 * Math.sin(TAU * ph * 2);
    pit[0] += poseP;
    // sitting: keep the chest and head upright by counter-rotating the spine
    const sitBack = C.sit * (this.quad ? 0.42 : 0.3) * (1 - su) + su * SU.back;
    const lookP = clamp(C.lookPitch, -0.9, 0.9) * (1 - reach * 0.8) * (1 - lie * 0.7);
    const nNeck = n - this.iChest - 2;
    for (let i = 1; i < n; i++) {
      const isNeck = i > this.iChest && i < n - 1;
      if (i <= this.iChest) pit[i] += sitBack / this.iChest;
      if (isNeck) pit[i] += (lookP * 0.55 + upP * 0.75 + su * SU.neck + C.roll * this.rollPose.lift * 0.7) / Math.max(1, nNeck);
      if (i === this.iChest) pit[i] += C.roll * this.rollPose.lift * (nNeck ? 0 : 0.7); // (no neck bones: from the chest)
      if (i === n - 1) pit[i] += lookP * (nNeck ? 0.45 : 1) + C.nod * 0.35 * Math.sin(t * 9) + br * 0.008 * stand + su * (SU.head + (nNeck ? 0 : SU.neck)) + pwr * PW.rear + C.rear * JP.rear * 0.7;
    }
    pit[this.iChest] += br * 0.006 * stand;
    const fk = this._fk(pit, hipY, hipZ);
    this._fkOut = fk;

    const hips = this.B.hips;
    hips.position.set(0, hipY, hipZ);
    const swayRoll = G.roll * amp * Math.sin(TAU * ph) * stand;
    const swayYaw = G.yaw * amp * Math.sin(TAU * ph + Math.PI / 2) * stand;
    const wig = C.wiggle * Math.sin(t * 7.5) * 0.14;
    hips.rotation.set(pit[0], swayYaw + wig, swayRoll + C.bodyRoll - C.shuffle * 0.07 + pw * PW.lean * PW.side - clamp(C.turn, -2, 2) * 0.05 * amp + C.sideLie * 0, 'YXZ');

    const lookY = clamp(C.lookYaw, -1.5, 1.5) * (1 - lie * 0.7);
    const shake = C.shake * Math.sin(t * 13) * 0.4;
    for (let i = 1; i < n; i++) {
      const b = this.fwd[i].bone;
      const isNeck = i > this.iChest && i < n - 1;
      let yaw = yawL * LIE.yaw[i], roll = 0;
      if (i <= this.iChest) yaw += -swayYaw * 0.5 / this.iChest - wig * 0.6 / this.iChest + lookY * 0.12 / this.iChest;
      if (isNeck) yaw += (lookY * 0.5 + shake * 0.4) / Math.max(1, nNeck);
      if (i === n - 1) { yaw += lookY * (nNeck ? 0.38 : 0.88) + shake * 0.6; roll = C.headTilt + wig * 0.5 + (C.roll * this.rollPose.ang * this.rollPose.head + fs * FP.ang * FP.head) * this.rollPose.side + lie * LIE.roll; }
      b.rotation.set(pit[i], yaw, roll, 'YXZ');
    }
    // breathing: deeper and slower when asleep, so a sleeping animal visibly breathes
    const cs = 1 + br * (0.012 + lie * 0.022);
    this.B.chest.scale.set(cs, cs, 1);

    // ---- glow (the crown show, the crest dance): the horns, spikes, crests light up (not the claws, teeth or mouth) ----
    if (C.glow > 0.002 || this.hardMat.emissiveIntensity) {
      if (!this._glowSet) { this.hardMat.emissive.setHex(this.spec.glow ?? 0xffa040); this._glowCol = new THREE.Color(this.spec.glow ?? 0xffa040); this._glowSet = true; }
      const g = C.glow > 0.002 ? C.glow : 0;
      // tinted AND lit: emissive alone on cream spikes only washed them out to white (not seen as a glow, December 2026)
      this.hardMat.color.setRGB(1, 1, 1).lerp(this._glowCol, 0.75 * g);
      this.hardMat.emissiveIntensity = 0.6 * g;
    }

    // ---- jaw ----
    this.B.jaw.rotation.x = C.jaw * (this.spec.head.jawOpen ?? 0.56); // ~32° at most: a yawn, not a threat

    // ---- tail ----
    const nT = this.tail.length;
    const wagF = [9, 7.5, 6][this.stage];
    const TL = this.lieTail, flex = this.tailFlex, liftK = this.spec.tailLiftK ?? 1;
    for (let i = 0; i < nT; i++) {
      const u = (i + 1) / nT, fx = lerp(flex[i], 1, lie); // (lying down a stiff tail goes soft)
      const idle = 0.05 * u * Math.sin(t * 1.3 - i * 0.7) * stand;
      const walk = -swayYaw * 0.9 * u * 1.2 + amp * 0.06 * u * Math.sin(TAU * ph - i * 0.6);
      const wag = C.tailWag * 0.3 * (0.4 + u) * Math.sin(t * wagF - i * 0.55) * (1 - lie * 0.75) * (1 - fs * (0.92 - 0.6 * u * u)); // (flopped on its side: only the tip wags, #108)
      const follow = -clamp(C.turn, -2.5, 2.5) * 0.09 * u + C.swish * (1.5 / nT) * (0.4 + u) * stand; // (the swish: the whole tail sweeps to one side)
      this.tail[i].rotation.set(
        C.tailLift * 0.12 * liftK * fx * stand * (1 - su) + (i === 0 ? -(pit[0] - lie * LIE.pit[0]) * 0.7 + su * (0.3 * SU.pitch + SU.tail) : -su * SU.tailDown * fx) + (this.seatAt ? C.seat * (i === 0 ? this.seatAt.tail ?? 0 : -(this.seatAt.tailDown ?? 0) * fx) : 0) + lie * TL.pit[i] + amp * 0.02 * Math.sin(TAU * ph * 2 - i * 0.5) * fx + br * 0.004 * stand,
        (idle + walk + wag + follow + wig * 0.8 * u) * (i === 0 ? 1 : fx) + yawL * TL.yaw[i] - fs * 0.07 * fx * this.rollPose.side, // (on its side the tail droops to the ground)
        0, 'YXZ');
    }

    // ---- legs ----
    const chestPos = fk.pos[this.iChest], chestAcc = fk.acc[this.iChest];
    const chestRest = this.fwd[this.iChest].rest, hipsRest = this.fwd[0].rest;
    for (const L of this.legs) {
      const par = L.parentIsChest ? chestPos : fk.pos[0];
      const parAcc = L.parentIsChest ? chestAcc : fk.acc[0];
      const parRest = L.parentIsChest ? chestRest : hipsRest;
      const oy = L.jointRest.y - parRest.y, oz = L.jointRest.z - parRest.z;
      const c = Math.cos(parAcc), s = Math.sin(parAcc);
      const jy = par.y + oy * c - oz * s, jz = par.z + oy * s + oz * c;
      const nSeg = L.L.length;
      if (!L.ground) {
        // free limbs (little theropod arms): gentle idle sway + wave
        const wave = C.armWave * (0.5 + 0.5 * Math.sin(t * 10 + L.side)) * 0.9;
        // lying down they fold against the chest (upper arm back, forearm forward) instead of hanging
        // the paw trick: one arm up high and out (an arm that gives the paw), the other a little
        const mine = PW.leg === 'arm' && (L.side === PW.side || th > 0.001), paw = Math.max(pw * (mine ? 1 : PW.leg === 'arm' ? PW.other : 0.25), PW.leg === 'arm' ? th : 0); // (two thumbs up: both arms)
        const beg = su * (1 - pw); // sitting up: both hands held up in front of the chest
        const fold = Math.max(lie, fs);
        L.bones[0].rotation.x = -wave * 0.8 - paw * (mine ? PW.arm[0] : 1.1) - beg * SU.arms[0] + Math.sin(t * 1.7 + L.side) * 0.05 * stand + amp * 0.12 * Math.sin(TAU * ph + (L.side > 0 ? 0 : Math.PI)) + fold * L.fold[0];
        L.bones[0].rotation.z = mine ? L.side * paw * PW.arm[2] : 0; // (out sideways: z swings the hanging limb before x does, so side × z is always outwards)
        if (L.bones[1]) L.bones[1].rotation.x = -wave * 0.5 - paw * (mine ? PW.arm[1] : 0.5) - beg * SU.arms[1] - C.jaw * 0.15 * stand + fold * L.fold[1];
        if (C.scratch > 0.001) { // the tummy scratch: both arms forward and in, the forearms bent so the claws lie on its own tummy, rubbing in turn
          const k = C.scratch * (1 - fold);
          L.bones[0].rotation.x = lerp(L.bones[0].rotation.x, -SCRATCH.raise + SCRATCH.rub * C.rub * L.side, k);
          L.bones[0].rotation.z = lerp(L.bones[0].rotation.z, -L.side * SCRATCH.in, k);
          if (L.bones[1]) L.bones[1].rotation.x = lerp(L.bones[1].rotation.x, -SCRATCH.elbow, k);
        }
        if (C.hook > 0.001) { // hooking a branch down: one arm up in front, the claw curled over it (the other a little up)
          const k = C.hook * (1 - fold) * (L.side > 0 ? 1 : HOOK.other);
          L.bones[0].rotation.x = lerp(L.bones[0].rotation.x, -HOOK.raise, k);
          L.bones[0].rotation.z = lerp(L.bones[0].rotation.z, -L.side * 0.15, k);
          if (L.bones[1]) L.bones[1].rotation.x = lerp(L.bones[1].rotation.x, HOOK.elbow, k);
        }
        if (C.clap > 0.001) { // clapping: both arms up in front of the chest, apart … and the hands together (clapIn)
          const k = C.clap * (1 - fold), ci = C.clapIn;
          L.bones[0].rotation.x = lerp(L.bones[0].rotation.x, -CLAP.raise, k);
          L.bones[0].rotation.z = lerp(L.bones[0].rotation.z, L.side * (CLAP.open - (CLAP.open + CLAP.shut) * ci), k);
          if (L.bones[1]) L.bones[1].rotation.x = lerp(L.bones[1].rotation.x, -CLAP.elbow, k);
        }
        continue;
      }
      // foot target in root space
      const lp = (ph + L.offset) % 1;
      let fz = L.restFoot.z, fy = L.restFoot.y, footPitch = 0, swingU = -1;
      if (lp < G.duty) fz += stride * (0.5 - lp / G.duty);
      else {
        swingU = (lp - G.duty) / (1 - G.duty);
        const e = swingU * swingU * (3 - 2 * swingU);
        fz += stride * (-0.5 + e);
        fy += G.lift * amp * Math.sin(Math.PI * swingU) * (1 - lie);
        footPitch = amp * 0.5 * Math.sin(TAU * swingU) * (stride >= 0 ? 1 : -1);
      }
      if (up > 0 && L.kind === 'fore') {
        // carried under the chest, swinging a little with the stride
        const len = L.L[0] + L.L[1];
        fy = lerp(fy, jy - len * 0.6, up);
        fz = lerp(fz, jz + len * (0.42 + 0.1 * Math.sin(TAU * lp)), up);
        footPitch = lerp(footPitch, 0.5, up);
      }
      if (su > 0.001 && SU.beg && L.kind === 'fore') { // sitting up and begging: the front feet off the ground, held in front of the chest
        const len = L.L[0] + L.L[1];
        fy = lerp(fy, jy - len * 0.62, su);
        fz = lerp(fz, jz + len * 0.5, su);
        footPitch = lerp(footPitch, 0.9, su);
      }
      const pawLeg = (pw > 0.001 && L.kind === PW.leg && L.side === PW.side) || (th > 0.001 && L.kind === PW.leg); // (two thumbs up: both)
      const pk = pawLeg ? Math.max(L.side === PW.side ? pw : 0, th) : 0;
      if (pw > 0.001 && PW.tuck && L.kind === 'fore' && !pawLeg) { // reared up for the paw: the other front foot off the ground too
        const len = L.L[0] + L.L[1], k = pw * PW.tuck;
        fy = lerp(fy, jy - len * 0.62, k);
        fz = lerp(fz, jz + len * 0.5, k);
        footPitch = lerp(footPitch, 0.9, k);
      }
      if (pawLeg) { // give a paw: this foot up high and forward, towards the child
        const len = L.L[0] + L.L[1] + (nSeg === 3 ? L.L[2] * 0.5 : 0), r = len * PW.reach;
        fy = lerp(fy, jy - r * Math.cos(PW.ang), pk);
        fz = lerp(fz, jz + r * Math.sin(PW.ang), pk);
        footPitch = lerp(footPitch, PW.foot, pk);
      }
      if (C.rear > 0.001 && L.kind === 'fore') { // the stomp (#108): front up, both front feet held up in front of the chest
        const len = L.L[0] + L.L[1], k = C.rear;
        fy = lerp(fy, jy - len * 0.66, k);
        fz = lerp(fz, jz + len * 0.42, k);
        footPitch = lerp(footPitch, 0.8, k);
      }
      if (C.seat > 0.001 && this.seatAt) { // in a seat (the seesaw): hind feet hang over the front rim, front feet rest on it
        const S = this.seatAt, k = C.seat, len = L.L[0] + L.L[1] + (nSeg === 3 ? L.L[2] : 0);
        if (L.kind === 'hind') {
          const z = S.rimZ + len * (S.out ?? 0.2);
          // the grass under this foot, in root space, every frame (the seat rocks: model.seatAt.gy0 = the root's height
          // over the grass and gy = the root's rotated y axis row, both from the seesaw), so a foot rests on it, never in it
          let floor = S.floorY ?? -1e9;
          if (S.gy) { const x = L.joint.x, G = S.gy; floor = Math.max(floor, (-S.gy0 - G[0] * x - G[2] * z) / Math.max(0.2, G[1]) + (S.sole ?? 1) * L.restFoot.y); }
          fy = lerp(fy, Math.max(S.rimY - len * (S.drop ?? 0.45), floor), k); fz = lerp(fz, z, k); footPitch = lerp(footPitch, S.toe ?? 0.5, k);
        } else if (S.handY != null) { fy = lerp(fy, S.handY, k); fz = lerp(fz, S.handZ, k); footPitch = lerp(footPitch, S.foreToe ?? 0.3, k); } // (holding the handle on the front rim)
        else { fy = lerp(fy, S.rimY + (S.foreUp ?? 0.04), k); fz = lerp(fz, Math.max(S.rimZ - len * 0.1, jz + len * 0.35), k); footPitch = lerp(footPitch, S.foreToe ?? 0.3, k); }
      }
      if (C.jump > 0.001 || fs > 0.001) { // in the air, legs tucked up (#108); flopped on its side, legs folded and relaxed
        const len = L.L[0] + L.L[1], k = Math.max(0, C.jump) * JP.tuck + fs * FP.fold;
        fy += k * len;
        fz += k * len * (L.kind === 'fore' ? 0.5 : 0.3);
      }
      if (C.roll > 0.001) { // on its back: the legs pedal in the air
        const len = L.L[0] + L.L[1], q = t * 9 + L.offset * TAU;
        fy += C.roll * len * (0.18 + 0.16 * Math.sin(q));
        fz += C.roll * len * 0.22 * Math.cos(q);
      }
      if (L.kind === 'hind' && (C.shuffle || C.thump)) { // the crest dance's two-step (the foot it leans away from comes up); the happy thump (the camera-side foot)
        fy += (Math.max(0, -L.side * C.shuffle) * 0.13 + (L.side < 0 ? C.thump * 0.16 : 0)) * this.restHipY;
      }
      // lying: tuck the feet under the body; sitting: hind feet slide forward
      fz += lie * (L.kind === 'hind' ? (this.spec.lieHindZ ?? 0.12) : (this.spec.lieForeZ ?? 0.25)) * this.restHipY;
      if (L.kind === 'hind') fz += (C.sit * 0.12 * (1 - su) + su * SU.slide) * this.restHipY * (1 - C.seat);
      let ay = fy, az = fz, th3 = 0;
      if (nSeg === 3) {
        th3 = L.restAng[2] + (swingU >= 0 ? amp * 0.6 * Math.sin(Math.PI * swingU) : -amp * 0.35 * (0.5 - lp / G.duty)) + Math.max(lie, C.sit * 0.9, su, Math.max(0, C.jump) * 0.8, fs * 0.8) * (1.35 - L.restAng[2]);
        if (pawLeg) th3 = lerp(th3, PW.meta, pk);
        if (C.seat > 0.001 && L.kind === 'hind') th3 = lerp(th3, this.seatAt?.meta ?? 0.25, C.seat); // (in a seat the foot hangs: the metatarsus nearly straight down)
        ay = fy + L.L[2] * Math.cos(th3); az = fz - L.L[2] * Math.sin(th3);
      }
      const l1 = L.L[0], l2 = L.L[1];
      let dy = ay - jy, dz = az - jz;
      let d = Math.hypot(dy, dz);
      const dmax = (l1 + l2) * 0.999, dmin = Math.abs(l1 - l2) + 0.02;
      const dd = clamp(d, dmin, dmax);
      const base = Math.atan2(dz, -dy);
      const cosA = clamp((l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd), -1, 1);
      const th1 = base + L.bend * Math.acos(cosA);
      const ky = jy - l1 * Math.cos(th1), kz = jz + l1 * Math.sin(th1);
      // aim the shin at the (possibly clamped) ankle
      const ty = jy + (dy / (d || 1)) * dd, tz = jz + (dz / (d || 1)) * dd;
      const th2 = Math.atan2(tz - kz, -(ty - ky));
      const a1 = -(th1 - L.restAng[0]);
      const a2 = -(th2 - L.restAng[1]);
      L.bones[0].rotation.x = a1 - parAcc;
      L.bones[0].rotation.z = L.side * pk * PW.out + L.side * flat * FP.splay + (L.kind === 'hind' && C.seat > 0.001 ? L.side * C.seat * (this.seatAt?.splay ?? 0) : 0); // (swung out sideways, beside the head where the child sees it; flopped belly down: splayed out flat; in a seat: knees apart, seatAt.splay)
      L.bones[1].rotation.x = a2 - a1;
      if (PW.twist && L.kind === PW.leg) L.bones[1].rotation.y = -L.side * pk * PW.twist; // (#111: the hand turned so the thumb spike points up)
      let last = a2;
      if (nSeg === 3) { const a3 = -(th3 - L.restAng[2]); L.bones[2].rotation.x = a3 - a2; last = a3; }
      L.footBone.rotation.x = footPitch - last;
    }

    // ---- eyes ----
    this.blinkT -= dt;
    if (this.blinkT < 0) { this.blinkT = 1.8 + Math.random() * 4; this.blink = 1; }
    this.blink = Math.max(0, this.blink - dt * 7);
    const bl = this.blink > 0.5 ? 1 : this.blink * 2;
    this.setLids(Math.max(C.lidU, bl), C.lidL, C.brow * (1 - bl), C.wink);
    for (const e of this.eyes) {
      e.ball.rotation.y = clamp(this.eyeLook.x * e.side * -1, -0.35, 0.35);
      e.ball.rotation.x = clamp(-this.eyeLook.y, -0.3, 0.3);
    }

    // ---- squash & stretch ----
    const q = C.squash;
    this.inner.scale.set(this.scale * (1 - q * 0.35), this.scale * (1 + q), this.scale * (1 - q * 0.35));
    // ---- rolled over (#83): round the long axis, resting on its back ----
    const RO = this.rollPose, a = C.roll * RO.ang + fs * FP.ang; // (flopped onto its side: the same way, less far)
    if (a > 1e-4) {
      const low = Math.hypot(RO.w * Math.sin(a), RO.h * Math.cos(a)); // (how far the cross-section reaches below its middle)
      this.inner.rotation.z = -a * RO.side;
      this.inner.position.set(-RO.c * Math.sin(a) * RO.side * this.scale, (Math.max(low, RO.c * Math.cos(a)) - RO.c * Math.cos(a)) * this.scale, 0);
    } else if (this.inner.rotation.z) { this.inner.rotation.z = 0; this.inner.position.set(0, 0, 0); }
  }

  /** Snap all smoothed channels to their targets (after teleporting / rebuilding). */
  snap() { for (const k in RATE) this.cur[k] = this.pose[k]; }

  /** World position of a named bone (after the scene graph has updated). */
  boneWorld(name, out = new V3()) { return this.B[name].getWorldPosition(out); }

  /** Approximate world-space height of the top of the head, for bubbles. */
  topY() { return this.boneWorld('head', _v).y + this.dims.headLen * 0.5 * this.scale; }

  /** Hit spheres in world space for touch picking. */
  hitSpheres() {
    const s = this.scale;
    const out = [];
    this.boneWorld('hips', _v); out.push({ x: _v.x, y: _v.y, z: _v.z, r: this.dims.bodyR * 2.1 * s });
    this.boneWorld('chest', _v); out.push({ x: _v.x, y: _v.y, z: _v.z, r: this.dims.bodyR * 2 * s });
    this.boneWorld('jaw', _v); out.push({ x: _v.x, y: _v.y, z: _v.z, r: this.dims.headLen * 0.85 * s });
    return out;
  }

  /** Lab helper: canned test poses. */
  labUpdate(pose, t, dt) {
    const P = this.pose;
    for (const k in P) P[k] = 0;
    if (pose === 'walk') P.speed = this.scale * 1.2;
    if (pose === 'run') P.speed = this.scale * 3.2;
    if (pose === 'roar') { P.jaw = 1; P.bodyPitch = 0.12; P.lookPitch = -0.35; P.tailLift = 1; }
    if (pose === 'sleep') { P.crouch = 1; P.lidU = 1; }
    if (pose === 'lie') { P.crouch = 1; }
    if (pose === 'sit') { P.sit = 1; P.tailWag = 1; }
    if (pose === 'eat') { P.headDown = 1; P.jaw = 0.5 + 0.5 * Math.sin(t * 10); }
    if (pose === 'look') { P.lookYaw = Math.sin(t) * 1.2; P.lookPitch = Math.cos(t * 0.7) * 0.4; }
    if (pose === 'happy') { P.tailWag = 1; P.lidL = 0.7; P.jaw = 0.35; P.wiggle = 1; }
    if (pose === 'turn') { P.turn = 1.5; P.speed = this.scale * 0.6; }
    if (pose === 'cross') { P.brow = 1; P.lidL = 0.25; P.jaw = 0.12; P.lookPitch = 0.16; P.bodyPitch = -0.05; P.tailLift = 0.8; }
    if (pose === 'sad') { P.brow = -1; P.lookPitch = 0.3; P.headDown = 0.12; P.tailLift = -0.6; }
    if (pose === 'ouch') { P.brow = -1; P.lidL = 0.5; P.jaw = 0.3; P.lookPitch = -0.1; P.headTilt = 0.22; P.tailLift = -0.4; }
    if (pose === 'sleepy') { P.lidU = 0.4; P.lookPitch = 0.15; P.jaw = 0.5 + 0.4 * Math.sin(t * 1.5); }
    if (pose === 'paw') { P.paw = 1; P.headTilt = 0.3; P.jaw = 0.3; P.lidL = 0.45; P.tailWag = 1; } // the tricks at their peak (#83)
    if (pose === 'bow') { P.bodyPitch = -0.55; P.tailLift = 1; P.lookPitch = -0.6; P.armWave = 0.4; P.jaw = 0.25; P.lidL = 0.5; }
    if (pose === 'roll') { P.roll = 1; P.jaw = 0.35; P.lidL = 0.6; P.tailWag = 1; }
    if (pose === 'situp') { P.sitUp = 1; P.lookPitch = -0.28; P.lidL = 0.55; P.jaw = 0.18; P.tailWag = 1; }
    if (pose === 'flop') { P.flop = 1; P.lidU = 1; P.lidL = 0.35; P.wink = 1; P.lookPitch = -0.12; P.headTilt = 0.15; P.tailWag = 1; } // (#108: the peek)
    if (pose === 'jump') { P.jump = 1; P.armWave = 1; P.tailLift = 1; P.jaw = 0.4; P.lidL = 0.5; P.lookPitch = -0.15; } // (in the air; the lab lifts it)
    if (pose === 'stomp') { P.rear = 1; P.jaw = 0.5; P.lidL = 0.3; P.lookPitch = -0.18; P.tailLift = 0.6; }
    if (pose === 'clap') { P.clap = 1; P.clapIn = 1; P.bodyPitch = 0.28; P.jaw = 0.3; P.lidL = 0.55; P.lookPitch = 0.12; P.tailWag = 1; } // (December 2026: the own tricks at their peak)
    if (pose === 'crown') { P.bodyPitch = -0.3; P.lookPitch = 0.06; P.glow = 1; P.tailLift = 1; P.lidL = 0.55; P.jaw = 0.2; }
    if (pose === 'swish') { P.swish = 1; P.lookYaw = 0.8; P.jaw = 0.3; P.lidL = 0.5; }
    if (pose === 'crests') { P.shuffle = 1; P.lookYaw = 0.42; P.headTilt = -0.3; P.glow = 1; P.jaw = 0.25; P.lidL = 0.55; P.tailWag = 1; } // (the second wave)
    if (pose === 'tummy') { P.sitUp = 1; P.scratch = 1; P.thump = 1; P.lidU = 0.8; P.lidL = 0.6; P.jaw = 0.22; P.lookPitch = -0.25; P.tailWag = 1; }
    if (pose === 'trumpet') { P.lookPitch = -0.6; P.jaw = 0.45; P.lidU = 0.4; P.tailWag = 1; }
    if (pose === 'thumbs') { P.thumbs = 1; P.jaw = 0.3; P.lidL = 0.55; P.lookPitch = -0.15; P.tailWag = 1; } // (#111: two thumbs up)
    this.update(dt);
  }

  dispose() {
    for (const o of this.attachments ?? []) o.traverse((c) => c.geometry?.dispose()); // (outfits: the cape and wings are this model's own)
    this.mesh.geometry.dispose();
    this.skinMat.map.dispose();
    this.skinMat.dispose();
    this.hardMat.dispose();
    this.dullMat.dispose();
    for (const m of this.eyeMats) m.dispose();
    for (const e of this.eyes) e.ball.geometry.dispose();
    for (const g of this.lidGeos) g.dispose();
  }
}

const _v = new V3();
const _m = new THREE.Matrix4();
const _low = { y: 0, z: 0 };
const _fq = new THREE.Quaternion(), _fq2 = new THREE.Quaternion(), _fq3 = new THREE.Quaternion(), _fv = new THREE.Vector3(), _fy = new THREE.Vector3(0, 1, 0), _fe = new THREE.Euler(); // (the balloon: model.update)
const DEG = Math.PI / 180;
