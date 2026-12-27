// Visit: a close-up with one dinosaur. The camera comes right up to it and
// everything a finger does is for this one animal: stroke its head (it purrs),
// rub its tummy (it flops down and wriggles), tap it (tricks), or hand it
// food straight to the mouth. A dinosaur with a small ouch gets its plaster or
// its spoon of syrup here, and a muddy one its wash with the sponge. Nothing can go wrong and it
// ends by itself.
import * as THREE from '../three.js';
import { makeItemMesh, FOODS, BALL_R } from '../world/items.js';
import { CARE_ITEMS, soreQuat } from '../dino/care.js';
import { t } from '../engine/i18n.js';
import { TRICKS, TRICK_TIME, TRICK_PEAK, TRICK_BEATS, LEARN_TRY, BODY_TRICKS, tricksOf, knownTricks, trickFor, trickPose } from '../dino/tricks.js';
import { trickFx, learnFx, bonkBall } from '../dino/learn.js';
import { PAT } from '../dino/actor.js';

const V3 = THREE.Vector3;
/** Tap reactions by where the finger landed (hit sphere index: 0 hips, 1 chest, 2 head). */
const HEAD = ['nuzzle', 'giggle', 'achoo', 'roar', 'wave'];
export { TRICKS }; // (tricks on a picture in the play row: #46, speak #71; per species and big since #83, dino/tricks.js)
const BODY = ['giggle', 'hop', 'spin', 'cheer'];
/** Spots the sponge soaps on a clean dinosaur before it shakes itself and the sponge goes back (#72 review). */
const SOAPS = 4;

export class Visit {
  constructor(game) {
    this.game = game;
    this.actor = null;
    this.food = null; // { type, mesh, liked, phase, t, bites, size }
    this.cure = null; // { kind, mesh, right, phase, t, size }: a plaster or a spoon on its way
    this.rubT = 0; this.rubPart = -1; this.heartT = 0;
    this.tapI = 0;
    this.lookT = 0;
    this.ball = null; // catch (#45): { mesh, phase: 'toss' | 'back' | 'hand', t, n, idle, size, from }
    this.bumpT = 0;
    this.brush = null; // brushing teeth (#44): { mesh, foam, rubT, burst, idle, said, t }
    this.foam = null; // the foam round the mouth (a few white blobs)
    this.grinT = 0; // the sparkling grin after brushing
    this.trickNow = null; // a trick being done (#46): { kind: 'paw' | 'sit' | 'spin' | 'speak' | 'roll' | 'bow' | 'jump' | 'flop' | 'bonk' | 'thumbs' | 'clap' | 'crown' | 'swish' | 'trumpet' | 'crests' | 'tummy', t, dur, five, peak, learn, beat }
    this.wash = null; // the sponge (#9): { mesh, phase: 'hand' | 'go' | 'scrub' | 'back', t, idle, i, from, queued, size }
    this.later = null; // a picture given during a short animation, done right after it (#77): { fn, arg, t }
  }

  get active() { return !!this.actor; }

  /** Start (or move on to) a visit with this dinosaur. */
  open(actor) {
    const G = this.game;
    if (this.actor && this.actor !== actor) this._release(this.actor);
    this.actor = actor;
    this.rubT = 0; this.rubPart = -1;
    this.openAt = this.game.time; // (the coach: stroking is shown 3 s in, ui/coach.js)
    actor.stop(); actor.setState('idle'); actor.idleFor = 1.5;
    if (actor.emote) { actor.emote.end?.(actor); actor.emote = null; }
    actor.emoteQueue.length = 0;
    actor.frozen = true;
    actor.poseHook = (P, dt) => this._pose(P, dt);
    G.select(actor, true);
    G.ringT = 0;
    this.frame();
    actor.lookTarget = G.camera.position; actor.lookTime = 1e9;
    if (actor.data.ouch) { actor._ask(); this.lookT = 5; } // "look, it hurts here"
    else actor.play('wave', true); // hello!
  }

  /** Point the camera (also after the screen turned). Catch is a wider shot: the ball is the park's ball (#63). */
  frame() { if (this.actor) this.game._closeUp(this.actor, 0.55, this.ball || this._wide() ? 1.15 : 0.86, 0.2, this._tall()); } // (a step back for the ball, for a call (the head goes up) and for a big trick (#83))

  /** How much taller than standing the trick makes it (sitting up, a paw held high): the picture makes room (#83). */
  _tall() { const k = this.trickNow?.kind, m = this.actor.model; return k === 'sit' ? m.sitUp.tall : k === 'paw' || k === 'thumbs' ? m.pawPose.tall : k === 'jump' ? m.jumpPose.tall : 1; }

  /** A trick that needs room in the picture: the call (the head goes up), and the body tricks (a paw up high, sitting up, rolling over). */
  _wide() { const k = this.trickNow?.kind; return !!k && k !== 'spin'; }

  _release(a) {
    a.frozen = false; a.poseHook = null; a.lookTime = 1;
    a.setState('idle'); a.idleFor = 1.2;
    a.askT = Math.max(a.askT, 4);
    this._dropFood(false);
    this._dropCure(false);
    this._dropBall(false);
    this._dropBrush(false);
    this.grinT = 0;
    this.trickNow = null;
    bonkBall(this.game, a, null); // (#111: the bonk's ball)
    this._dropSponge(false);
    this.later = null;
  }

  close() {
    if (!this.actor) return;
    this._release(this.actor);
    this.actor = null;
  }

  // ------------------------------------------------------------ fingers
  /** A tap on the visited dinosaur. */
  tap(part) {
    const a = this.actor, G = this.game;
    if (a && this.wash) { this.scrub(); return; } // the sponge is in the hand: a touch scrubs
    if (a && this.ball?.phase === 'hand') { this.toss(); return; } // a tap on it with the ball in the hand: throw (catch, #45)
    if (!a || this.food?.phase === 'bite' || this.cure || this.ball) return;
    if (this.brush) { this.brush.burst = 0.7; return; } // a tap with the brush: a quick scrub
    const tr = this.trickNow;
    if (tr) { // a tap during a paw is the high five; during another trick it waits
      if (tr.kind === 'paw' && !tr.five && tr.t > 0.5) { tr.five = true; G.audio.sfx('pop'); G.fx.stars(this._pawAt(_v), 5); tr.t = Math.max(tr.t, tr.dur - 1.1); }
      return;
    }
    if (part === 1 && !a.data.ouch) { if (!this._busy()) this.trick(tricksOf(a.spec)[0]); return; } // a tap on the chest, near the front feet: a paw, or the trick it does instead (a tap is not remembered: only a picture is, #77)
    if (a.emote && a.emoteT < 0.3) return; // let a reaction begin before the next one
    if (a.data.ouch) { // no tricks today: a touch is a comfort
      a.play('nuzzle', true);
      a.data.needs.love = Math.min(1, a.data.needs.love + 0.06);
      return;
    }
    a.data.needs.love = Math.min(1, a.data.needs.love + 0.06);
    G.audio.sfx('pop', { gain: 0.5 });
    a.feelT = 0.7;
    // a tap is a pat too (#131): three are a stroke, for the cuddle wish as well. One that wishes for a cuddle is nuzzled
    // (no trick under the finger, no tap star: the cuddle pays, once); the others still show off, as always
    if (G.wishes.of(a)?.kind === 'cuddle') { if (!a.emote) a.play('nuzzle', true); else G.fx.hearts(a.bubbleAnchor(), 1); a.cuddle(PAT, true); return; }
    const list = part === 2 ? HEAD : BODY;
    a.play(list[this.tapI++ % list.length], true);
    G.fx.stars(a.centre(), 3);
    a.reward('tap', 1, 60);
    a.cuddle(PAT, true);
  }

  /** A finger is rubbing the dinosaur (every frame while it does). */
  rubbing(part, dt) {
    const a = this.actor, G = this.game;
    if (a && this.wash) { this.scrub(); return; } // rubbing with the sponge: washing
    if (!a || this.food || this.cure || this._ballBusy()) return;
    if (this.trickNow) return; // (a trick is going on: the stroking waits)
    if (this.brush) { this.brush.rubT = 0.25; return; } // rubbing anywhere with the brush: brushing (the head is the place, but anywhere counts)
    const belly = part !== 2 && !a.data.ouch; // a sore dinosaur is stroked, not tickled
    if (a.data.ouch) part = 2;
    if (this.rubT <= 0 || (this.rubPart !== 2) !== belly) {
      if (a.emote) { a.emote.end?.(a); a.emote = null; a.emoteQueue.length = 0; }
      a.say(belly ? 'giggle' : 'purr');
      this.heartT = 0.2;
    }
    this.rubT = 0.45; this.rubPart = part;
    this.heartT -= dt;
    const N = a.data.needs;
    N.love = Math.min(1, N.love + dt * 0.22);
    if (belly) N.fun = Math.min(1, N.fun + dt * 0.08);
    if (this.heartT < 0) {
      this.heartT = 0.5;
      G.fx.hearts(a.bubbleAnchor(), 1);
      if (Math.random() < 0.6) a.say(belly ? 'giggle' : 'purr');
    }
    a.cuddle(dt); // (the dinosaur's own cuddle meter, the same as in the park: a stroke there and pats here add up, #131)
  }

  /** Hand this food straight to the mouth. */
  feed(type) {
    const a = this.actor, G = this.game;
    if (!a || !FOODS[type]) return;
    if (this.cure || this._ballBusy() || (this.food && this.food.phase !== 'fly')) { this._wait('feed', type); return; } // (after the bite, the ball, the remedy: #77)
    this._dropBall(false); this._dropBrush(false); this._dropSponge(false);
    if (this.food) this._dropFood(false); // (still flying: changed its mind, this one then)
    this.rubT = 0;
    const mesh = makeItemMesh(type);
    const cam = G.camera;
    // it comes up from the child's side of the screen, as if from the hand
    mesh.position.copy(cam.position).add(_v.set(0, -1.1, -1.6).applyQuaternion(cam.quaternion));
    mesh.scale.setScalar(0.01);
    G.scene.add(mesh);
    this.food = { type, mesh, liked: a.spec.likes.includes(type), phase: 'fly', t: 0, bites: 0, size: Math.min(0.8, Math.max(0.24, a.model.dims.headLen * a.model.scale * 0.85)) };
    G.audio.sfx('whoosh');
    if (a.emote) { a.emote.end?.(a); a.emote = null; a.emoteQueue.length = 0; }
  }

  /** A plaster for a bump, a spoon of syrup for the sniffles: straight from the child's hand. */
  treat(kind) {
    const a = this.actor, G = this.game;
    if (!a || !CARE_ITEMS.includes(kind)) return;
    if (this.food || this._ballBusy() || this.cure?.phase === 'sip') { this._wait('treat', kind); return; } // (#77)
    this._dropBall(false); this._dropBrush(false); this._dropSponge(false);
    if (this.cure) this._dropCure(false); // changed its mind: the other thing, then
    this.rubT = 0;
    const mesh = makeItemMesh(kind === 'medicine' ? 'spoon' : 'plaster');
    mesh.castShadow = false;
    const cam = G.camera;
    mesh.position.copy(cam.position).add(_v.set(0, -1.1, -1.6).applyQuaternion(cam.quaternion));
    mesh.scale.setScalar(0.01);
    G.scene.add(mesh);
    const head = a.model.dims.headLen * a.model.scale;
    this.cure = { kind, mesh, right: a.needsCare === kind, phase: 'fly', t: 0, size: Math.min(0.8, Math.max(0.22, head * (kind === 'medicine' ? 0.8 : 0.6))) };
    G.audio.sfx('whoosh');
    G.fx.clearBubble(a);
    if (a.emote) { a.emote.end?.(a); a.emote = null; a.emoteQueue.length = 0; }
  }

  _dropCure(puff = true) {
    const c = this.cure;
    if (!c) return;
    if (puff) this.game.fx.puff(c.mesh.position, 4, 0xffffff, 0.5);
    this.game.scene.remove(c.mesh);
    this.cure = null;
  }

  /** The right thing arrived: all better, with a little party. */
  _healed() {
    const a = this.actor, G = this.game;
    this._dropCure(false);
    const cold = a.data.ouch === 'cold';
    a.heal(true);
    G.audio.sfx('heal');
    G.fx.hearts(a.bubbleAnchor(), 4);
    G.fx.stars(a.centre(), 5);
    if (cold) { a.play('shiver', true); a.play('cheer'); } // "brr, that tastes funny!"
    else a.play('cheer', true);
    a.play('nuzzle');
    a.data.needs.love = Math.min(1, a.data.needs.love + 0.3);
    a.reward('heal', 3, 0);
    this.lookT = 6;
    G.hud.refreshTray();
  }

  _dropFood(puff = true) {
    const f = this.food;
    if (!f) return;
    if (puff) this.game.fx.puff(f.mesh.position, 4, 0xffffff, 0.5);
    this.game.scene.remove(f.mesh);
    this.food = null;
  }

  // ------------------------------------------------------------ play row
  /** What this dinosaur can play here (the close-up's play row): only what has arrived. */
  plays() {
    const G = this.game, out = [];
    if (G.opened('toys') && G.toysOwned.includes('ball')) out.push('catch');
    out.push('brush'); // (came with the close-up)
    out.push(...knownTricks(this.actor?.spec, this.actor?.data)); // tricks on a picture: they always work (#46); each species its own (#83); and what it learned as it grew (#108)
    return out;
  }

  // ------------------------------------------------------------ tricks (#46)
  /**
   * Give a paw, sit, spin: the picture in the play row (or a gesture) asks, and it always works.
   * learn (#108): it learns this trick now, by itself (dino/learn.js): it tries first, and at the peak it has got it.
   */
  trick(kind, { learn = false } = {}) {
    const a = this.actor, G = this.game;
    if (!a || !TRICKS.includes(kind) || a.data.ouch) return false;
    if (!learn) kind = trickFor(a.spec, kind, a.data); // (one it does not do: the one it does in its place, #83; or one it has not learned yet, #108)
    if (this._busy()) return learn ? false : this._wait('trick', kind); // (the ball in the air, a bite, a remedy: right after it, #77)
    if (this.trickNow?.kind === kind) return false; // (already doing it)
    const was = this.trickNow?.kind;
    this.trickNow = null; // another picture: that one now (a picture always works)
    this._dropBall(false); this._dropBrush(false); this._dropSponge(false);
    this.rubT = 0;
    if (a.emote) { a.emote.end?.(a); a.emote = null; a.emoteQueue.length = 0; }
    this.trickNow = { kind, t: learn ? -LEARN_TRY : 0, dur: TRICK_TIME[kind], five: false, learn, beat: 0 };
    if (!learn && a.data.trickNew === kind) { delete a.data.trickNew; G.hud.refreshNew(); G.persistSoon(); } // (done once: not new any more, #108)
    // the word goes with it, the first times ("Sit!" / "Zit!"); not while it learns it (nobody asked)
    if (!learn && (G.save.tips.trick ?? 0) < 9) { G._tip('trick'); G.speech.say(t('trick_' + kind)); }
    if (kind !== 'spin' || (was && was !== 'spin')) this.frame(); // (the camera eases back a little: the head and its sound waves, a paw up high, a dinosaur sitting up stay in the picture)
    if (kind === 'spin') a.play('spin', true);
    else if (kind !== 'speak') a.say(kind === 'sit' ? 'purr' : kind === 'roll' || kind === 'flop' ? 'giggle' : 'chirp'); // (speak: a breath first, then its call: _trickStep)
    return true;
  }

  _trickStep(dt) {
    const tr = this.trickNow, a = this.actor, G = this.game;
    if (!tr) return;
    tr.t += dt;
    if (tr.kind === 'spin' && tr.t > 1 && Math.random() < dt * 5) G.fx.sparkle(a.bubbleAnchor(_v), 1, 0.15 + 0.1 * a.model.scale); // a bit dizzy: little stars
    if (tr.kind === 'bonk' && tr.t >= 0) bonkBall(G, a, tr.t); // (#111: the ball it bonks)
    const beats = TRICK_BEATS[tr.kind] ?? [];
    while (tr.beat < beats.length && tr.t >= beats[tr.beat][0]) trickFx(G, a, tr.kind, beats[tr.beat++][1]); // (a boing, a plof, #108)
    if (!tr.peak && TRICK_PEAK[tr.kind] && tr.t > TRICK_PEAK[tr.kind]) { // the pose is there: a ring of sparkles ("look, it did it!", #83)
      tr.peak = true;
      G.fx.sparkle(tr.kind === 'paw' ? this._pawAt(_v) : tr.kind === 'bonk' && a.trickBall ? a.trickBall.mesh.position : a.centre(), 10, 0.3 + 0.2 * a.model.scale);
      G.audio.sfx('pop', { gain: 0.35 });
      trickFx(G, a, tr.kind, 'peak'); // (it lands in a dust ring, a stomp is a BOOM; flop: the peek)
      if (tr.learn) { learnFx(G, a); G.learning?.learned(a, tr.kind); } // it has got it (#108): its picture comes into the play pocket, first, with the twinkle
      if (G.mode === 'visit') this.frame(); // (framed again on the pose itself: a sitting Ankylosaurus is twice as tall, its head went off the top of a phone held sideways)
    }
    if (tr.kind === 'speak') { // a breath, then a big proud call in its own voice, sound waves rolling out of its mouth (#71)
      if (!tr.called && tr.t > SPEAK_AT) { tr.called = true; G.audio.voice(a.spec.voice, a.stage, 'call', 0, a.data.seed); } // (no screen shake: loud is enough – review)
      tr.waveT = (tr.waveT ?? 0) - dt;
      if (tr.called && tr.t < SPEAK_AT + 1.4 && tr.waveT < 0) { // (only from a mouth well inside the picture, so the waves stay in it)
        tr.waveT = 0.22;
        const m = a.mouthPos(_v), p = _v2.copy(m).project(G.camera);
        if (Math.abs(p.x) < 0.75 && Math.abs(p.y) < 0.7) G.fx.calls(m, _v2.set(Math.sin(a.heading), 0.3, Math.cos(a.heading)), 0.1 + 0.22 * a.model.dims.headLen * a.model.scale);
      }
    }
    if (tr.t < tr.dur) return;
    this.trickNow = null;
    bonkBall(G, a, null);
    if (tr.kind !== 'spin' && this.game.mode === 'visit') this.frame(); // (and close again)
    G.fx.stars(a.centre(), 3);
    a.play(tr.kind === 'spin' ? 'giggle' : 'cheer');
    a.data.needs.fun = Math.min(1, a.data.needs.fun + 0.1);
    if (!G.wishes.did(a, 'trick', tr.kind) && !tr.learn) a.reward('trick', 1, 60); // (a trick it learns by itself is watched, not asked: no pay, as in the park) // a wish for this trick: its star; else the free-play star clock
    for (const o of G.actors) if (o.watching === a && o.state === 'sit' && !o.emote && Math.random() < 0.6) G.after(0.2 + Math.random() * 0.5, () => { if (o.watching === a) o.play('cheer'); }, o);
  }

  /** Where the paw is (the foot or hand it gives), in the world. */
  _pawAt(out) {
    const m = this.actor.model, P = m.pawPose, L = m.legs.find((l) => l.kind === (P.leg === 'arm' ? 'fore' : P.leg) && l.side === P.side);
    return L ? L.footBone.getWorldPosition(out) : this.actor.centre(out);
  }

  /** Catch (#45): the ball goes from the hand to the snout, which bumps it back in a slow, high arc. */
  toss() {
    const a = this.actor, G = this.game;
    if (!a || a.data.ouch) return false;
    let b = this.ball;
    if (this.food || this.cure || (b && b.phase !== 'hand')) return this._wait('toss'); // (still in the air: once it is back in the hand, #77)
    this._dropBrush(false); this._dropSponge(false);
    if (!b) {
      const mesh = makeItemMesh('ball');
      mesh.castShadow = false;
      G.scene.add(mesh);
      b = this.ball = { mesh, phase: 'hand', t: 0, n: 0, idle: 0, size: BALL_R }; // the park's ball, the park's size (#63)
      this.frame(); // (a step back, so the ball has room)
      this._ballHand(mesh.position); mesh.scale.setScalar(0.01);
    }
    b.phase = 'toss'; b.t = 0; b.idle = 0; b.from = b.mesh.position.clone(); b.at = null;
    this.rubT = 0;
    if (a.emote) { a.emote.end?.(a); a.emote = null; a.emoteQueue.length = 0; }
    a.lookTarget = b.mesh.position; a.lookTime = 1e9;
    G.audio.sfx('whoosh');
    return true;
  }

  // ------------------------------------------------------------ brushing teeth (#44)
  /** The toothbrush from the play row: it is in the child's hand; rubbing the dinosaur brushes. */
  takeBrush() {
    const a = this.actor, G = this.game;
    if (!a || a.data.ouch) return false;
    if (this._busy()) return this._wait('takeBrush'); // (#77)
    this._dropBall(false); this._dropSponge(false); this.trickNow = null;
    if (this.brush) { this.brush.burst = 0.9; return true; } // tapped again: a quick scrub
    const mesh = makeItemMesh('toothbrush');
    mesh.castShadow = false;
    G.scene.add(mesh);
    const size = Math.min(0.75, Math.max(0.3, a.model.dims.headLen * a.model.scale * 1.1));
    this.brush = { mesh, size, foam: 0, rubT: 0, burst: 0, idle: 0, said: false, t: 0, pointed: false };
    this._hand(mesh.position); mesh.scale.setScalar(0.01);
    G.audio.sfx('pop', { gain: 0.6 });
    this.rubT = 0;
    if (a.emote) { a.emote.end?.(a); a.emote = null; a.emoteQueue.length = 0; }
    return true;
  }

  _dropBrush(puff = true) {
    const b = this.brush;
    if (!b) return;
    if (puff) this.game.fx.puff(b.mesh.position, 4, 0xffffff, 0.4);
    this.game.scene.remove(b.mesh);
    this.brush = null;
    this._foam(0);
  }

  /** The foam round the mouth: a few white blobs that grow with the brushing (0 = none). */
  _foam(k) {
    const a = this.actor, G = this.game;
    if (k <= 0 || !a) { if (this.foam) { G.scene.remove(this.foam); const m = this.foam.children[0]; m?.geometry.dispose(); m?.material.dispose(); this.foam = null; } return; }
    if (!this.foam) {
      this.foam = new THREE.Group();
      const geo = new THREE.IcosahedronGeometry(1, 1), mat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x9fb8c8 });
      for (let i = 0; i < 9; i++) {
        const m = new THREE.Mesh(geo, mat);
        const ang = (i / 9) * Math.PI * 2;
        m.userData.o = new V3(Math.cos(ang) * 0.9, Math.sin(ang) * 0.5 - 0.2, Math.sin(ang * 2) * 0.4);
        m.userData.s = 0.45 + (i % 3) * 0.18;
        this.foam.add(m);
      }
      G.scene.add(this.foam);
    }
    const r = a.model.dims.headLen * a.model.scale * 0.22, t = G.time;
    a.mouthPos(this.foam.position);
    this.foam.quaternion.copy(G.camera.quaternion);
    this.foam.children.forEach((m, i) => {
      m.position.copy(m.userData.o).multiplyScalar(r);
      m.scale.setScalar(r * m.userData.s * Math.min(1, k * 1.4) * (1 + 0.12 * Math.sin(t * 9 + i)));
    });
  }

  _brushStep(dt) {
    const b = this.brush, a = this.actor, G = this.game;
    if (!b) { if (this.grinT > 0) this._grin(dt); return; }
    b.t += dt;
    b.rubT -= dt; b.burst -= dt;
    const active = b.rubT > 0 || b.burst > 0;
    const m = b.mesh, mouth = a.mouthPos(_w);
    // held from the right, across the picture: the head points left and a little into the scene, bristles up
    const cq = G.camera.quaternion, right = _v3.set(1, 0, 0).applyQuaternion(cq), up = _v4.set(0, 1, 0).applyQuaternion(cq);
    _v2.set(0, 0, -1).applyQuaternion(cq).multiplyScalar(0.45).addScaledVector(right, -0.9).normalize();
    _m4.makeBasis(_v2, up, _v5.crossVectors(_v2, up).normalize());
    _m4.makeBasis(_v2, _v6.crossVectors(_v5, _v2), _v5);
    m.quaternion.setFromRotationMatrix(_m4);
    m.scale.setScalar(b.size * Math.min(1, 0.2 + b.t * 4) * Math.min(1, 0.35 + 0.65 * G.camera.position.distanceTo(m.position) / (G.camera.position.distanceTo(mouth) || 1))); // (smaller near the camera)
    if (active) {
      b.idle = 0;
      if (!b.said) { b.said = true; G.speech.say(t('brush')); }
      // at the teeth, scrubbing to and fro
      const to = _v.copy(mouth).addScaledVector(_v2, -b.size * 0.25).addScaledVector(right, Math.sin(b.t * 22) * b.size * 0.12);
      m.position.lerp(to, Math.min(1, dt * 14));
      b.foam = Math.min(1, b.foam + dt / 2.6);
      if (Math.random() < dt * 6) G.fx.puff(mouth, 1, 0xffffff, 0.18 * a.model.scale + 0.08);
      if (Math.random() < dt * 4) G.audio.sfx('tap', { gain: 0.25 });
      if (b.foam >= 1) { this._brushed(); return; }
    } else {
      m.position.lerp(this._hand(_v), Math.min(1, dt * 8));
      b.idle += dt;
      // a little foam that is left: it licks it off itself (nothing went wrong)
      if (b.foam > 0 && b.idle > 3) { b.foam = Math.max(0, b.foam - dt * 0.5); if (!a.emote && Math.random() < dt) a.play('giggle'); }
      // brush in the hand, nothing happens: a hand shows where to rub (until he has brushed or washed twice: ui/coach.js)
      if (b.idle > 2.5) G.coach._want('scrub', { key: 'scrub', at: () => { const p = a.bubbleAnchor().project(G.camera); return this.brush === b && p.z < 1 ? { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight + 40 } : null; }, gesture: 'rub', secs: 2.4, prio: 70, ttl: 0.2 });
      if (b.idle > 14) { this._dropBrush(true); return; }
    }
    this._foam(b.foam);
  }

  /** All clean: the foam pops into sparkles and it shows a sparkling grin. */
  _brushed() {
    const a = this.actor, G = this.game;
    const mouth = a.mouthPos(_v).clone();
    this._dropBrush(false);
    G.fx.sparkle(mouth, 12, 0.35 * a.model.scale + 0.15);
    G.audio.sfx('heal');
    this.grinT = 3;
    G.coach?.done('scrub');
    G.hud.refreshTray(); // (the brush stops beckoning)
    a.data.needs.love = Math.min(1, a.data.needs.love + 0.15);
    if (!G.wishes.did(a, 'teeth')) a.reward('teeth', 1, 60); // a wish: its star; otherwise the free-play star clock
    for (const o of G.actors) if (o.watching === a && o.state === 'sit' && !o.emote) G.after(0.3 + Math.random() * 0.5, () => { if (o.watching === a) o.play('cheer'); }, o);
  }

  _grin(dt) {
    this.grinT -= dt;
    if (Math.random() < dt * 5) this.game.fx.sparkle(this.actor.mouthPos(_v), 1, 0.12 + 0.12 * this.actor.model.scale);
  }

  /** The ball is flying (a tap waits for it). */
  _ballBusy() { return !!this.ball && this.ball.phase !== 'hand'; }

  /** A short animation is running: the catch ball in the air, food flying or being eaten, a remedy on its way. */
  _busy() { return !!this.food || !!this.cure || this._ballBusy(); }

  /**
   * A picture given during a short animation is not lost and does not cut it off (owner, #57 →
   * #77): it is remembered (the last one counts) and done the moment the animation is over.
   * A little nod says "yes, in a moment".
   */
  _wait(fn, arg = null) {
    this.later = { fn, arg, t: 0, actor: this.actor };
    this.game.audio.sfx('tap', { gain: 0.35 });
    return false;
  }

  _dropBall(puff = true) {
    const b = this.ball;
    if (!b) return;
    if (puff) this.game.fx.puff(b.mesh.position, 4, 0xffffff, 0.5);
    this.game.scene.remove(b.mesh);
    this.ball = null;
    if (this.actor) { this.actor.lookTarget = this.game.camera.position; this.actor.lookTime = 1e9; if (this.game.mode === 'visit' && !this.actor.removed) this.frame(); }
  }

  /** Where the child's hand is: low in the picture, between the camera and the snout (k: how far along; x: across the screen, -1…1). */
  _hand(out, k = 0.6, x = 0.42) {
    const cam = this.game.camera;
    const d = cam.position.distanceTo(this._snout(_v3));
    const W = window.innerWidth || 1, H = window.innerHeight || 1, hud = this.game.hud;
    // just above the door and the moon: what is in the hand must be seen (and the ball flicked: #68). The tiles and
    // their open pocket stand on the right edge (#92): the hand stays left of them, so nothing in it hides a picture.
    const y = Math.min(-0.2, 1 - (2 * (H - (hud.bottomInset ?? 0) - H * 0.13)) / H);
    const pr = hud.open ? hud.pocket?.getBoundingClientRect() : null, rr = hud.ledge?.getBoundingClientRect();
    const edge = Math.min(pr?.width ? pr.left : W, rr?.width ? rr.left : W) - Math.min(W, H) * 0.12; // (about the ball's half-width, and a little air)
    x = Math.min(x, (2 * edge) / W - 1);
    out.set(x, y, 0.5).unproject(cam).sub(cam.position).normalize(); // the way to that spot of the screen
    return out.multiplyScalar(d * k).add(cam.position);
  }

  /**
   * Where the catch ball waits in the hand. It is the park's ball at the park's size (#63), so
   * instead of shrinking it near the camera (it grew and shrank as it flew) the hand holds it far
   * enough away that it is at most about a fifth of the screen high (a baby's close-up is tight).
   */
  _ballHand(out) {
    const cam = this.game.camera, d = cam.position.distanceTo(this._snout(_v3)) || 1;
    const far = (2 * BALL_R) / (2 * Math.tan((cam.fov * Math.PI) / 360) * 0.2); // the distance where it is a fifth of the screen high
    const k = Math.min(0.85, Math.max(0.6, far / d)), b = this.ball;
    // (beside the dinosaur on the screen, not over its head: a touch on the dinosaur strokes it, a swipe from the ball
    // throws it away – they must not be the same spot. Looked at again now and then: the pocket and the shot move.
    // It stays on its side unless the dinosaur is really under it (it looks at the ball, so its head follows it:
    // a side that is checked as strictly as it was chosen makes the ball hop from side to side), and then it moves
    // further out on the same side first.)
    if (b && (b.hx == null || (++b.hc % 30 === 0 && this._overActor(this._hand(out, k, b.hx), 0.5)))) {
      b.hc = 0;
      const s = Math.sign(b.hx ?? 1), xs = b.hx == null ? [0.42, 0.62, -0.42, -0.62, 0.8, -0.8] : [0.62 * s, 0.8 * s, -0.62 * s, -0.8 * s];
      b.hx = xs.find((x) => !this._overActor(this._hand(out, k, x))) ?? b.hx ?? 0.62;
    }
    return this._hand(out, k, b?.hx ?? 0.42);
  }

  /** Would the ball at p be drawn over (or right beside) the visited dinosaur? (s < 1: only well over it) */
  _overActor(p, s = 1) {
    const G = this.game, cam = G.camera, W = window.innerWidth || 1, H = window.innerHeight || 1;
    const c = _v3.copy(p).project(cam), cx = (c.x * 0.5 + 0.5) * W, cy = (-c.y * 0.5 + 0.5) * H;
    const r = (BALL_R / (2 * Math.tan((cam.fov * Math.PI) / 360) * cam.position.distanceTo(p))) * H * (s < 1 ? s : 1.2) + (s < 1 ? 0 : 0.02 * H);
    if (cx - r < 0 || cx + r > W) return true; // (off the screen is no good either)
    for (let i = 0; i <= 8; i++) {
      const ang = (i / 8) * Math.PI * 2, rr = i === 8 ? 0 : r;
      if (G._pickActor(G._ray(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr)) === this.actor) return true;
    }
    return false;
  }

  /** The snout bumped the ball: count it out loud, and every fifth is a little party. */
  _bump() {
    const a = this.actor, b = this.ball, G = this.game;
    b.n++;
    this.bumpT = 0.45;
    G.audio.sfx('boing');
    G.fx.stars(b.mesh.position, 2);
    G.speech.say(t('n' + (((b.n - 1) % 10) + 1)), { rate: 1 });
    const N = a.data.needs;
    N.fun = Math.min(1, N.fun + 0.08);
    if (b.n % 5) return;
    G.fx.hearts(a.bubbleAnchor(), 3);
    a.play('cheer');
    // five in a row: a play wish for the ball is done (the child brought it), otherwise the free-play star clock
    const w = G.wishes.of(a);
    if (w?.kind === 'play' && w.item === 'ball') w.given = true;
    if (!G.wishes.did(a, 'play', 'ball')) a.reward('catch', 1, 60);
    for (const o of G.actors) if (o.watching === a && o.state === 'sit' && !o.emote) G.after(0.3 + Math.random() * 0.5, () => { if (o.watching === a) o.play(Math.random() < 0.5 ? 'cheer' : 'hop'); }, o);
  }

  _ballStep(dt) {
    const b = this.ball, a = this.actor;
    if (!b) return;
    b.t += dt;
    const m = b.mesh;
    if (b.phase === 'toss' || b.phase === 'back') {
      const T = b.phase === 'toss' ? 0.85 : 1.6;
      const to = b.phase === 'toss' ? this._snout(_w) : this._ballHand(_w);
      const k = Math.min(1, b.t / T), h = b.from.distanceTo(to) * (b.phase === 'toss' ? 0.25 : 0.6); // the way back: slow and high
      m.position.lerpVectors(b.from, to, k);
      m.position.y += 4 * h * k * (1 - k);
      m.scale.setScalar(b.size * (b.n || b.phase === 'back' ? 1 : Math.min(1, 0.2 + b.t * 3))); // (it pops out of the box the first time, then it is just the ball)
      m.rotation.x += dt * (b.phase === 'toss' ? 6 : -4); m.rotation.z += dt * 2;
      if (k >= 1) {
        b.from = m.position.clone(); b.t = 0;
        if (b.phase === 'toss') { b.phase = 'back'; this._bump(); }
        else { b.phase = 'hand'; a.lookTarget = m.position; a.lookTime = 1e9; }
      }
    } else { // in the hand: it bobs, waiting for the next tap; left alone, it goes back in the box
      b.at ??= m.position.clone();
      b.at.lerp(this._ballHand(_w), Math.min(1, dt * 10)); // (a pocket that opens or folds moves the hand: it glides along)
      m.position.copy(b.at); m.position.y += Math.sin(b.t * 3) * 0.03;
      m.rotation.y += dt;
      m.scale.setScalar(b.size);
      b.idle += dt;
      if (b.idle > 12) this._dropBall(true);
    }
  }

  /** Just above the end of the snout: where a nose bumps a ball (the ball's middle, so it sits on the nose, not in it). */
  _snout(out) {
    const a = this.actor;
    a.mouthPos(out);
    out.y += a.model.dims.headLen * a.model.scale * 0.15 + BALL_R;
    return out;
  }

  // ------------------------------------------------------------ washing (#9)
  /**
   * The sponge from the tray (there once washing has come, muddy or not: #72). It waits in the
   * hand; then every touch, anywhere, or a rub on the dinosaur scrubs one patch of mud off. On a
   * clean dinosaur it soaps a spot: bubbles, a giggle and a happy wiggle, and no star (like the
   * toothbrush, it is something to do, not a task); after a few spots it shakes the foam off and
   * the sponge goes back, so his touches are strokes again (review of #72: else a cuddle wish could
   * not be done while he kept touching). A second tap on the sponge puts it away again.
   */
  sponge() {
    const a = this.actor, G = this.game;
    if (!a || !(a.mud || G.opened('wash'))) return false;
    if (this._busy()) return this._wait('sponge'); // (#77)
    if (this.wash) { this._dropSponge(true); return false; }
    this._dropBall(false); this._dropBrush(false); this.trickNow = null;
    const mesh = makeItemMesh('sponge');
    mesh.castShadow = false;
    G.scene.add(mesh);
    this.wash = { mesh, phase: 'hand', t: 0, idle: 0, i: -1, queued: false, soaps: 0, size: Math.min(0.42, Math.max(0.16, a.model.dims.headLen * a.model.scale * 0.6)) };
    this._hand(mesh.position); mesh.scale.setScalar(0.01);
    this.rubT = 0;
    G.audio.sfx('pop', { gain: 0.6 });
    return true;
  }

  /** Scrub the next patch (the one the child sees best); while one is being scrubbed, the next waits its turn. */
  scrub() {
    const W = this.wash, a = this.actor;
    if (!W || !a) return;
    W.idle = 0;
    if (W.phase !== 'hand') { W.queued = true; return; }
    this._goScrub();
  }

  _goScrub() {
    const W = this.wash, a = this.actor;
    W.i = a.mud?.on.length ? this.game.mud.nextPatch(a) : this.game.mud.cleanSpot(a, W.i); // (clean: a spot to soap, #72)
    W.phase = 'go'; W.t = 0; W.queued = false; W.from = W.mesh.position.clone();
    if (a.emote) { a.emote.end?.(a); a.emote = null; a.emoteQueue.length = 0; }
  }

  /** Where the sponge rubs patch i: on it, a little out of the skin. */
  _patchSpot(i, out) {
    const a = this.actor, M = this.game.mud;
    M.patchPos(a, i, out, _v2);
    return out.addScaledVector(_v2, this.wash.size * 0.35);
  }

  _spongeStep(dt) {
    const W = this.wash, a = this.actor, G = this.game;
    if (!W) return;
    W.t += dt;
    const m = W.mesh;
    if (W.phase === 'hand') {
      this._hand(m.position);
      m.position.y += Math.sin(W.t * 3) * 0.03;
      m.rotation.set(0.3, Math.sin(W.t * 1.5) * 0.4, 0);
      m.scale.setScalar(W.size * Math.min(1, 0.2 + W.t * 3));
      W.idle += dt;
      // sponge in the hand, nothing happens: a hand shows where to rub, like the brush's (until he has brushed or washed twice)
      if (W.idle > 2.5) G.coach._want('scrub', { key: 'scrub', at: () => { const p = a.centre(_w).project(G.camera); return this.wash === W && W.phase === 'hand' && p.z < 1 ? { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight } : null; }, gesture: 'rub', secs: 2.4, prio: 70, ttl: 0.2 });
      if (W.idle > 12) this._dropSponge(true); // (left alone: back in the tray)
    } else if (W.phase === 'go' || W.phase === 'back') {
      const to = W.phase === 'go' ? this._patchSpot(W.i, _w) : this._hand(_w);
      const k = Math.min(1, W.t / 0.32);
      m.position.lerpVectors(W.from, to, k * k * (3 - 2 * k));
      m.scale.setScalar(W.size);
      if (k >= 1) {
        if (W.phase === 'back') { W.phase = 'hand'; W.t = 1; if (W.queued) this._goScrub(); }
        else { W.phase = 'scrub'; W.t = 0; W.foamT = 0; G.audio.sfx('scrub'); a.say('giggle'); }
      }
    } else if (W.phase === 'scrub') { // round and round, foam
      this._patchSpot(W.i, m.position);
      m.position.x += Math.cos(W.t * 18) * W.size * 0.35; m.position.y += Math.sin(W.t * 18) * W.size * 0.25;
      m.rotation.z = Math.sin(W.t * 18) * 0.3;
      W.foamT -= dt;
      if (W.foamT < 0) { W.foamT = 0.14; G.fx.foam(m.position, 2, W.size * 0.5); }
      if (W.t > 0.55) {
        G.audio.sfx('pop', { gain: 0.4 });
        if (a.mud?.on.includes(W.i)) { // a patch of mud: off it comes
          if (!G.mud.scrub(a, W.i)) { this._washed(); return; }
        } else if (this._soaped(m.position)) return; // clean already: bubbles and a wiggle (#72); enough: the sponge goes
        W.from = m.position.clone(); W.t = 0;
        if (W.queued) this._goScrub(); else W.phase = 'back';
      }
    }
  }

  /** The last patch is off: all clean! A sparkle, a shake, and a star. */
  _washed() {
    const a = this.actor, G = this.game;
    this._dropSponge(false);
    G.coach?.done('scrub');
    G.audio.sfx('heal');
    G.fx.sparkle(a.centre(), 12, 0.5);
    G.fx.hearts(a.bubbleAnchor(), 3);
    a.play('shiver', true); a.play('cheer');
    G.speech.say(t('clean'));
    a.data.needs.love = Math.min(1, a.data.needs.love + 0.2);
    if (!G.wishes.did(a, 'wash')) a.reward('wash', 2, 60);
    this.lookT = 5;
    G.hud.refreshTray();
  }

  /**
   * The sponge on a clean dinosaur (#72): a cloud of soap bubbles, a giggle, a happy wiggle. No star
   * (nothing was asked). After SOAPS spots it shakes itself dry and the sponge goes back (returns true).
   */
  _soaped(at) {
    const a = this.actor, G = this.game, W = this.wash;
    G.fx.burst('bubble', at, 6, { speed: 0.6, up: 1.1, life: 1.8, size: 0.16 + 0.08 * a.model.scale, sway: 0.5, spread: 0.2, stagger: 0.06 });
    this.soaps = (this.soaps ?? 0) + 1; // (tests)
    this.lookT = 3;
    if (++W.soaps >= SOAPS) {
      this._dropSponge(true);
      G.fx.burst('bubble', a.centre(), 10, { speed: 0.9, up: 1.2, life: 2, size: 0.18 + 0.1 * a.model.scale, sway: 0.5, spread: 0.5, stagger: 0.05 });
      a.play('shiver', true); a.play('giggle');
      G.hud.refreshTray();
      return true;
    }
    if (!a.emote && Math.random() < 0.6) a.play(Math.random() < 0.5 ? 'giggle' : 'shiver');
    return false;
  }

  _dropSponge(puff = true) {
    const W = this.wash;
    if (!W) return;
    if (puff) this.game.fx.puff(W.mesh.position, 4, 0xffffff, 0.5);
    this.game.scene.remove(W.mesh);
    this.wash = null;
  }

  // -------------------------------------------------------------- per frame
  /** Called from inside the actor's update: the pose of a dinosaur that is being visited. */
  _pose(P, dt) {
    const a = this.actor, t = this.game.time;
    if (!a) return;
    P.tailWag = 0.45;
    if (this.rubT > 0) {
      if (this.rubPart === 2) { // stroking the head: eyes close, leans into the hand
        P.lidU = 0.6; P.lidL = 0.85; P.tailWag = 1; P.headTilt = 0.24 * Math.sin(t * 3); P.lookPitch = 0.12; P.wiggle = 0.2;
      } else { // tummy rub: flop down and wriggle
        P.sit = 1; P.wiggle = 1; P.bodyRoll = 0.2 * Math.sin(t * 5.5); P.headTilt = 0.28 * Math.sin(t * 4 + 1);
        P.jaw = 0.38 + 0.2 * Math.sin(t * 30); P.lidU = 0.3; P.lidL = 0.9; P.tailWag = 1; P.armWave = 1; P.lookPitch = -0.18;
      }
    }
    const f = this.food;
    if (f) {
      if (f.phase === 'fly') { if (f.liked) P.jaw = 0.45; P.tailWag = 1; }
      else if (f.phase === 'bite') { P.jaw = 0.5 + 0.5 * Math.sin(f.t * 14); P.lookPitch = 0.1; P.tailWag = 1; P.lidL = 0.5; }
    }
    const c = this.cure;
    if (c) { // holding still for the doctor
      if (c.kind === 'medicine' && c.right) { P.jaw = c.phase === 'sip' ? 0.25 : 0.6; if (c.phase === 'sip') { P.lidU = 0.8; P.lookPitch = -0.12; } }
      else if (c.right) { P.lidU = 0.5; P.lookPitch = 0.14; }
    }
    const tr = this.trickNow;
    if (tr) {
      const on = Math.min(1, tr.t * 3, (tr.dur - tr.t) * 2.5);
      if (BODY_TRICKS.includes(tr.kind)) { // give a paw ("high five?"), sit up proud, roll over, bow: per species, dino/tricks.js (#83); jump, flop (#108)
        const look = P.lookPitch, hop = trickPose(P, tr.kind, tr.t, { five: tr.five, dur: tr.dur, bow: a.spec.bow, stomp: a.model.jumpPose.stomp });
        P.lookPitch += look;
        a.hopY = Math.max(a.hopY, hop * a.hopHeight);
      }
      else if (tr.kind === 'speak') { // a breath in (head down a little, chest out), the call (head up, mouth wide), then proud
        const breath = Math.min(1, tr.t / SPEAK_AT), call = tr.t > SPEAK_AT ? Math.min(1, (tr.t - SPEAK_AT) * 6, (SPEAK_AT + 1.45 - tr.t) * 4) : 0, proud = tr.t > SPEAK_AT + 1.2 ? on : 0;
        if (call > 0) { P.lookPitch -= (a.stage === 2 ? 0.12 : 0.2) * call; P.bodyPitch = 0.06 * call; P.jaw = (a.stage === 2 ? 0.6 : 0.9) * call; P.tailLift = call; P.lidU = 0.25 * call; P.armWave = 0.5 * call; P.shake = 0.03 * call; }
        else if (!proud) { P.lookPitch += 0.12 * breath * on; P.squash = 0.06 * breath; P.jaw = 0.1; }
        if (proud > 0 && call < 0.5) { P.lookPitch -= 0.22 * proud; P.lidL = 0.55 * proud; P.jaw = 0.12; P.bodyPitch = 0.05 * proud; }
        P.tailWag = 1;
      }
      else if (tr.t > 1) { const d = on * Math.min(1, (tr.t - 1) * 3); P.headTilt = 0.32 * d * Math.sin(tr.t * 7); P.bodyRoll = 0.12 * d * Math.sin(tr.t * 7 + 1); P.lidU = 0.45 * d; } // dizzy
    }
    const br = this.brush;
    if (br && (br.rubT > 0 || br.burst > 0)) { P.jaw = 0.8; P.lidU = 0.45; P.lookPitch -= 0.08; P.tailWag = 0.8; } // "aaah"
    else if (this.grinT > 0) { P.jaw = 0.28; P.lidL = 0.6; P.tailWag = 1; } // the sparkling grin
    if (this.wash?.phase === 'scrub') { P.lidU = 0.5; P.lidL = 0.7; P.wiggle = 0.7; P.tailWag = 1; P.jaw = 0.3; P.headTilt = 0.2 * Math.sin(t * 6); } // (it tickles)
    if (this.ball) { // eyes on the ball, the tail going; a nod up when the snout bumps it
      P.tailWag = 1;
      if (this.bumpT > 0) { const k = this.bumpT / 0.45; P.lookPitch -= 0.35 * Math.sin(k * Math.PI); P.jaw = 0.25; }
    }
    void dt;
  }

  /** The plaster / spoon on its way from the hand. */
  _cure(dt) {
    const c = this.cure, a = this.actor, G = this.game;
    if (!c) return;
    c.t += dt;
    const plaster = c.kind === 'plaster';
    const to = plaster ? a.sorePos(_w) : a.mouthPos(_w);
    if (!plaster) to.y -= 0.03 * a.model.scale;
    if (c.phase === 'fly') {
      c.mesh.position.lerp(to, Math.min(1, dt * 6));
      c.mesh.scale.setScalar(c.size * Math.min(1, c.t * 4));
      if (plaster) { // turn to lie flat on the snout as it lands
        c.mesh.quaternion.slerp(soreQuat(a.model, _q), Math.min(1, dt * 5));
      } else c.mesh.rotation.y = Math.atan2(to.x - c.mesh.position.x, to.z - c.mesh.position.z) - Math.PI / 2; // bowl first
      if (c.t > 0.6) {
        c.t = 0;
        if (!c.right) { c.phase = 'no'; a.play('shakeNo', true); const need = a.needsCare; if (need) G.fx.bubble(a, G.icon(need), 3); }
        else if (plaster) this._healed();
        else { c.phase = 'sip'; G.audio.sfx('munch', { gain: 0.6 }); }
      }
    } else if (c.phase === 'sip') {
      c.mesh.position.lerp(to, Math.min(1, dt * 12));
      c.mesh.rotation.z = -0.5 * Math.min(1, c.t * 3); // tip it in
      if (c.t > 0.85) this._healed();
    } else if (c.phase === 'no') { // not what it needs: it stays in the hand for a moment, then goes away
      c.mesh.position.lerp(_v2.copy(to).add(_v.set(0, -0.3, 0.1)), Math.min(1, dt * 4));
      if (c.t > 1.5) this._dropCure(true);
    }
  }

  update(dt) {
    const a = this.actor, G = this.game;
    if (!a) return;
    if (a.removed) { this._dropBall(false); this._dropBrush(false); this._dropSponge(false); this.later = null; this.actor = null; this._dropFood(false); this._dropCure(false); return; }
    if (this.rubT > 0) {
      this.rubT -= dt;
      if (this.rubT <= 0) a.play('giggle');
    }
    // now and then a curious look, so the dinosaur never stands like a statue
    this.lookT -= dt;
    if (this.lookT < 0) {
      this.lookT = 4 + Math.random() * 4;
      if (!a.emote && this.rubT <= 0 && !this.food && !this.cure && !this.ball && !this.brush && this.grinT <= 0 && !this.trickNow) { if (a.data.ouch) a._ask(); else a.play(Math.random() < 0.5 ? 'peek' : 'sniff'); }
    }
    this._cure(dt);
    if (this.bumpT > 0) this.bumpT -= dt;
    this._ballStep(dt);
    this._brushStep(dt);
    this._trickStep(dt);
    if (a.trickBall && this.trickNow?.kind !== 'bonk') bonkBall(G, a, null); // (another picture, the brush, the ball: the bonk's ball goes)
    this._spongeStep(dt);
    const L = this.later;
    if (L && (L.t += dt) > 8) this.later = null; // (something kept it busy a long while: never mind)
    else if (L && L.actor !== this.actor) this.later = null; // (never for another dinosaur)
    else if (L && !this._busy()) { this.later = null; this[L.fn](L.arg); }

    const f = this.food;
    if (!f) return;
    f.t += dt;
    const mouth = a.mouthPos(_v);
    mouth.y -= 0.06 * a.model.scale;
    if (f.phase === 'fly') {
      f.mesh.position.lerp(mouth, Math.min(1, dt * 7));
      f.mesh.scale.setScalar(f.size * Math.min(1, f.t * 4));
      f.mesh.rotation.y += dt * 2;
      if (f.t > 0.55) {
        f.t = 0;
        if (f.liked) { f.phase = 'bite'; f.biteT = 0.25; }
        else { f.phase = 'no'; f.noAt = this._besideMouth(a, mouth, f.size); a.play('sniff', true); a.play('shakeNo'); const w = G.wishes.of(a); G.fx.bubble(a, w?.kind === 'food' ? w.icon : G.icon(a.spec.likes[0]), 3); }
      }
    } else if (f.phase === 'bite') {
      f.mesh.position.lerp(mouth, Math.min(1, dt * 12));
      f.biteT -= dt;
      if (f.biteT < 0) {
        f.biteT = 0.5; f.bites++;
        G.audio.sfx('munch');
        G.fx.crumbs(f.mesh.position, FOODS[f.type].crumb, 5);
        f.size *= 0.7;
        if (f.bites >= 3) {
          const N = a.data.needs, wasFull = N.food > 0.9;
          N.food = Math.min(1, N.food + 0.45);
          a.ateAt = G.time; // (a toothbrush wish may follow)
          this._dropFood(false);
          G.fx.hearts(a.bubbleAnchor(), 3);
          a.play(wasFull || Math.random() < 0.3 ? 'burp' : 'giggle', true);
          if (!G.wishes.did(a, 'food') && !wasFull) a.reward('feed', 1, 45); // by hand is always "for you"
          return;
        }
      }
      f.mesh.scale.setScalar(f.size);
    } else if (f.phase === 'no') { // not its food: it stays in the hand for a moment, beside its mouth (its head shake in full view, #148), then goes away
      f.mesh.position.lerp(f.noAt, Math.min(1, dt * 4));
      if (f.t > 1.6) this._dropFood(true);
    }
  }

  /**
   * Where food it does not eat waits in the hand while it shakes its head (#148): beside its mouth, on the side
   * towards the middle of the picture, a little lower and a touch further from the camera. In front of the mouth
   * (where it used to wait) it covered the shake, the whole message.
   */
  _besideMouth(a, mouth, size) {
    const cam = this.game.camera, right = _v3.set(1, 0, 0).applyQuaternion(cam.quaternion).setY(0).normalize(), away = _v4.set(0, 0, -1).applyQuaternion(cam.quaternion).setY(0).normalize();
    const side = _v5.copy(mouth).project(cam).x > 0 ? -1 : 1;
    const lat = a.model.dims.headLen * a.model.scale * 0.35 + size * 0.6;
    return mouth.clone().addScaledVector(right, side * lat).addScaledVector(away, size * 0.2).add(_v6.set(0, -size * 0.35, 0));
  }
}

/** Seconds into the speak trick when the call comes (after the breath). */
const SPEAK_AT = 0.5;
const _v = new V3(), _w = new V3(), _v2 = new V3(), _v3 = new V3(), _q = new THREE.Quaternion(), _v4 = new V3(), _v5 = new V3(), _v6 = new V3(), _m4 = new THREE.Matrix4();
