// Actor: one living dinosaur in the park. Owns a DinoModel, moves it around
// the play area and decides what to do next (a small state machine).
//
// Design rules baked in here (see notes/design.md):
//  - needs only ever make a dino *ask* (thought bubble); nothing bad happens
//  - dinos are friends; now and then two of them squabble a little, and they
//    always make up (care.js). A small ouch only ever asks for help, never gets worse
//  - every touch gets an immediate, visible reaction
import * as THREE from '../three.js';
import { DinoModel } from './model.js';
import { SPECIES } from './species.js';
import { EMOTES, MOODS, TAP_REACTIONS } from './emotes.js';
import { applyOutfit } from './outfits.js';
import { t, dinoText } from '../engine/i18n.js';
import { CARE, PLASTER_TIME, applyCare, sorePos } from './care.js';
import { applyMud } from './mud.js';
import { XP_KID, XP_ADULT, stageForXp } from './growth.js';
import { mouthsBall } from '../world/items.js';
import { TREATS } from '../world/decor.js';
import { startBallPlay, ballPlayStep, ballMateStep, endBallPlay } from './ballplay.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
/** The cuddle meter (#131): this much (seconds of stroking) pays; a pat adds PAT (three pats are a stroke); CUDDLE_GAP seconds without a touch empty it. */
export const CUDDLE = 1.0, PAT = 0.4, CUDDLE_GAP = 3;
/** A finger on it holds it still this long after the last touch (#132); it turns three-quarters (FACE_SIDE) to him unless it already faces him within FACE_OK. */
export const HOLD_STILL = 1.5;
/** Food he put down on the grass himself (Food.putAt) that the one wishing for it eats within this many seconds: his wish done (#130). */
export const PUT_DOWN_PAYS = 25;
const FACE_SIDE = 0.5, FACE_OK = 0.65;

export { XP_KID, XP_ADULT, stageForXp };

/** Seconds between two stars from free play, for the whole park (see reward). */
export const FREE_STAR = 30;
/** Metres a close-up's audience may stand outside the fence, out of the picture (#99; capped by the trees: World.clamp). */
export const WATCH_OUT = 2.5;

export class Actor {
  /**
   * @param {object} game
   * @param {{id:number, sp:string, seed:number, xp:number, outfit:object, needs:object}} data  the save record (mutated in place)
   */
  constructor(game, data) {
    this.game = game;
    this.data = data;
    data.needs ??= { food: 0.6, fun: 0.6, love: 0.7 };
    data.outfit ??= {};
    this.spec = SPECIES[data.sp];
    this.pos = new V3();
    this.heading = Math.random() * TAU;
    this.speed = 0;
    this.turnRate = 0;
    this.hopY = 0;
    this.target = null;
    this.arriveR = 0.3;
    this.run = false;
    this.onArrive = null;
    this.faceTo = null;
    this.lookTarget = null; // world point the head should follow
    this.lookTime = 0;
    this.state = 'idle';
    this.stateT = 0;
    this.idleFor = rand(0.5, 2);
    this.emote = null;
    this.emoteT = 0;
    this.emoteQueue = [];
    this.mood = null; this.moodT = 0; // a held feeling at the games table (emotes.js MOODS)
    this.tapIndex = Math.floor(Math.random() * TAP_REACTIONS.length);
    this.cool = {}; // reward cooldown timers
    this.bubbleT = rand(6, 14);
    this.petT = 0; this.petHeartT = 0;
    this.cud = 0; this.cudAt = -1e9; // the cuddle meter: strokes and pats together (#131, Actor.cuddle)
    this.feelT = 0; // a finger has just come down on it: the happy squint that answers at once (#131)
    this.stillT = 0; // a finger is on it (and a moment after): it stands still and looks at him (#132, Actor.holdStill)
    this.zT = 0;
    this.refused = new Set();
    this.removed = false;
    this.frozen = false; // true while the hatch / dress-up scenes own this actor
    this.sayCool = 0;
    this.ring = null;
    this.script = null; // a squabble (care.js) or a game with friends (together.js, a soft script) that is directing this dinosaur
    this.paceK = 1; // how fast it goes, for a game that matches its players' speeds (together.js)
    this.lunge = 0; this.lungeDist = 0;
    this.soreT = 0; this.askT = 1.5;
    if (data.ouch && !CARE[data.ouch]) data.ouch = null;
    // (data.shown: the size he has seen; a growing-up show a reload cut off is played again, #40)
    const st = stageForXp(data.xp ?? 0);
    this._buildModel(data.shown != null ? Math.min(st, data.shown) : st);
  }

  _buildModel(stage) {
    if (this.model) { this.game.scene.remove(this.model.group); this.model.dispose(); }
    this.model = new DinoModel(this.data.sp, { seed: this.data.seed }, stage);
    this.stage = stage;
    const s = this.model.scale;
    this.radius = Math.max(0.35, this.model.dims.bodyR * s * 1.9);
    // personal space is two circles, one over the shoulders and one over the hips, so a long
    // animal keeps its whole body (not just its middle) out of its friends
    const L = this.model.dims.length * s;
    this.sepR = Math.max(this.radius, L * 0.16);
    this.sepOff = Math.max(0, L * 0.26 - this.sepR * 0.4);
    this.reach = Math.max(0.3, (this.model.dims.front - 0.1) * s * 0.92);
    this.hopHeight = 0.45 * s + 0.15;
    this.walkSpeed = (this.spec.speed ?? 1) * s * [2.3, 1.9, 1.6][stage];
    this.turnSpeed = [4.2, 3.4, 2.6][stage];
    applyOutfit(this.model, this.data.outfit);
    applyCare(this.model, this.data);
    if (this.mud) applyMud(this.model, this.mud.on); // (growing up: still muddy)
    this.game.scene.add(this.model.group);
    this._place();
  }

  get id() { return this.data.id; }
  get asleep() { return this.state === 'sleep'; }
  get busy() { return this.frozen || this.emote || ['eat', 'refuse', 'sleep', 'drowsy', 'pet', 'bounce', 'carry', 'tiff', 'fav', 'ballplay', 'ballmate', 'game', 'kite', 'rope', 'dig', 'sprinkle', 'hoop', 'bowl', 'pit'].includes(this.state); }
  /** What a sore dinosaur is asking for ('plaster' | 'medicine'), or null. */
  get needsCare() { return CARE[this.data.ouch]?.item ?? null; }

  // ----------------------------------------------------------- helpers
  _place() {
    if (this.perch && this.perch.s.placeRider(this)) return; // on the seesaw (hopping in, sitting, hopping off): world/seesaw.js
    const g = this.model.group;
    const l = this.lunge * this.lungeDist; // leaning in for a head bump
    g.position.set(this.pos.x + Math.sin(this.heading) * l, this.hopY * (this.hopK ?? 1), this.pos.z + Math.cos(this.heading) * l); // (hopK: smaller hops at the games table)
    g.rotation.y = this.heading;
  }

  /** Where thought bubbles and hearts appear (just above the head). */
  bubbleAnchor(out = new V3()) {
    this.model.boneWorld('head', out);
    out.y += this.model.dims.headLen * 0.55 * this.model.scale + 0.1;
    return out;
  }

  mouthPos(out = new V3()) {
    this.model.boneWorld('jaw', out);
    const f = this.model.dims.headLen * 0.5 * this.model.scale;
    out.x += Math.sin(this.heading) * f; out.z += Math.cos(this.heading) * f;
    return out;
  }

  centre(out = new V3()) { return this.model.boneWorld('chest', out); }
  sorePos(out = new V3()) { return sorePos(this.model, out); }

  say(kind, delay = 0) {
    if (this.sayCool > 0 && kind !== 'roar') return;
    this.sayCool = 0.25;
    this.game.audio.voice(this.spec.voice, this.stage, kind, delay, this.data.seed);
  }

  setState(s) { this.state = s; this.stateT = 0; }

  goTo(p, { run = false, arrive = 0.3, then = null, state = 'walk' } = {}) {
    this.target = this._reachable(p, state);
    this.run = run; this.arriveR = arrive; this.onArrive = then;
    this.setState(state);
  }

  stop() { this.target = null; this.onArrive = null; this.run = false; }

  /** On a walk, but moved less than 0.4 m in the last 3 s? (checked every 3 s; a new walk starts afresh) */
  _stuck() {
    const c = this._ck;
    if (!c || this.stateT < c.t || this.stateT - c.t >= 3) {
      const moved = c && this.stateT >= c.t ? Math.hypot(this.pos.x - c.x, this.pos.z - c.z) : Infinity;
      this._ck = { t: this.stateT, x: this.pos.x, z: this.pos.z };
      return moved < 0.4;
    }
    return false;
  }

  /** Watching is over: if it waited outside the fence, it walks back in (#99). */
  comeBackIn() {
    const inside = this.inside();
    if (this.state === 'idle' && !this.frozen && inside.distanceTo(this.pos) > 0.3) this.goTo(inside, { then: () => { this.setState('idle'); this.idleFor = rand(0.5, 1.5); } });
  }
  /** Where it comes back in to from outside the fence: its body's width and a step inside (comeBackIn; hide and seek's walk-in, #210). */
  inside(p = this.pos) { return this.game.world.clamp(p.clone(), this.radius + 0.6); }

  /**
   * How far outside the fence it may be: the audience of a close-up waits out of the picture, on the
   * grass beyond the fence (#99), and walks back in when the close-up is over (`outside`, comeBackIn).
   */
  get roam() { return this.watching || this.outside ? WATCH_OUT : 0; }

  /**
   * p as a spot it can get to: inside the fence, and not on a trampoline unless it is its turn
   * (#69). Pushed off the mat, then back inside the fence – and if that puts it on the mat again
   * (a trampoline by the fence), the nearest spot round the mat that is inside.
   */
  _reachable(p, state = this.state) {
    const W = this.game.world, m = this.radius * 0.6, out = this.roam, t = W.clamp(new V3(p.x, 0, p.z), m, out);
    for (const o of this.game.items?.tramps ?? []) {
      if (o.gone || this._myTurn(o, state)) continue;
      let dx = t.x - o.pos.x, dz = t.z - o.pos.z, d = Math.hypot(dx, dz);
      const min = o.radius + this.radius * 0.7 + 0.1;
      if (d >= min) continue;
      if (d < 1e-3) { dx = this.pos.x - o.pos.x; dz = this.pos.z - o.pos.z; d = Math.hypot(dx, dz) || 1; }
      const a0 = Math.atan2(dx, dz);
      let best = null, bd = Infinity;
      for (let i = 0; i < 24; i++) { // round the mat, nearest to where it was asked first
        const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 12);
        const q = new V3(o.pos.x + Math.sin(a) * min, 0, o.pos.z + Math.cos(a) * min);
        const off = W.clamp(q.clone(), m, out).distanceTo(q);
        if (off < 0.02) { best = q; break; }
        if (off < bd) { bd = off; best = q; }
      }
      t.copy(W.clamp(best, m, out));
    }
    return t;
  }

  play(name, force = false) {
    if (!EMOTES[name]) return;
    if (this.emote && !force) { if (this.emoteQueue.length < 2) this.emoteQueue.push(name); return; }
    if (this.emote?.end) this.emote.end(this);
    this.emote = EMOTES[name]; this.emoteName = name; this.emoteT = 0;
    this.emoteHush = !!this.hush; this.hush = false; // (a one-shot: the games table's caps play this one without its sound, emotes.js voice())
    this.emote.start?.(this);
  }

  /** A held feeling (emotes.js MOODS: 'nervous', 'eager'), or null for none. */
  setMood(name) {
    const m = name && MOODS[name] ? name : null;
    if (m === this.mood) return;
    this.mood = m; this.moodT = 0;
    if (m) MOODS[m].start?.(this);
  }

  faceCamera() { this.faceTo = Math.atan2(this.game.camera.position.x - this.pos.x, this.game.camera.position.z - this.pos.z); }
  facePoint(p) { this.faceTo = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }
  distTo(p) { return Math.hypot(p.x - this.pos.x, p.z - this.pos.z); }

  reward(kind, xp = 1, coolTime = 0) {
    if ((this.cool[kind] ?? 0) > 0 || this.game.still) return false; // (still: nobody is playing, nothing is earned: Game.still, #64)
    this.cool[kind] = coolTime;
    // Free play (everything with a cool-down) pays a star at most once per FREE_STAR seconds
    // for the whole park; the dinosaur still grows from it. Wishes pay every time, so working
    // out what a dinosaur wants stays the quick way to presents (notes/game-loop.md).
    const G = this.game;
    let stars = 1;
    if (coolTime > 0) { if (G.freeStarT > 0) stars = 0; else G.freeStarT = FREE_STAR; }
    G.reward(this, kind, xp, stars);
    return true;
  }

  // ------------------------------------------------ player interactions
  /** A finger tapped this dino. */
  tap() {
    if (this.frozen) return;
    if (this.script?.touched(this, 'tap')) return; // stepping into a squabble makes peace; joining a game (together.js)
    const D = this.data;
    D.needs.love = Math.min(1, D.needs.love + 0.06);
    if (this.asleep) { // sleepy peek, then back to sleep
      this.play('yawn', true);
      this.game.fx.zzz(this.bubbleAnchor());
      return;
    }
    if (this.state === 'eat' || this.state === 'fav') { this.game.fx.hearts(this.bubbleAnchor(), 1); return; } // (fav: busy with its favourite thing, favourites.js)
    this.stop();
    this.setState('idle'); this.idleFor = 2.2;
    this.faceCamera();
    if (D.ouch && (this.game.present || this.game.presentFlying)) { if (this.game.present) this.facePoint(this.game.present.pos); this.play('sniff'); this.game.hint('care', this); return; } // (the present first: the hand shows it, #66)
    if (D.ouch) { this._ask(); return; } // not in the mood for tricks: "it hurts, look!"
    // it wishes for something a tap cannot give: instead of a trick it shows what it wants (a critic, December 2026:
    // "rewarded for the wrong thing" when a tap on a ball-wisher paid a star). The tap's star stays: free play pays once
    // per 30 s on the shared clock whatever is wished for (notes/game-loop.md); without it the casual and the ignoring
    // child of tools/pace.mjs got their second dinosaur 3–6 minutes later. A design question for the owner.
    const w = this.game.wishes.of(this);
    if (w && w.kind !== 'cuddle') this.game.wishes.mime(w);
    else this.play(TAP_REACTIONS[this.tapIndex++ % TAP_REACTIONS.length], true);
    this.game.fx.stars(this.centre(), 3);
    this.reward('tap', 1, 60);
    this.cuddle(PAT, true); // (the hello counts as the first pat: tap-tap-tap is a cuddle, #131)
  }

  /**
   * A pat: a tap that comes soon after another touch on it, or any tap on one that wishes for a cuddle (#131).
   * A toddler pats more than it strokes, so a pat is petting: hearts, a purr, the happy squint, and it counts
   * for the cuddle meter (three pats are a stroke). It pays no tap star (the cuddle meter pays, once).
   */
  pat() {
    if (this.frozen) return;
    if (this.script?.touched(this, 'tap')) return; // (a game, a squabble: a pat is a tap there, as always)
    const D = this.data;
    D.needs.love = Math.min(1, D.needs.love + 0.06);
    if (this.asleep) { this.play('yawn', true); this.game.fx.zzz(this.bubbleAnchor()); return; }
    if (this.state === 'eat' || this.state === 'fav') { this.game.fx.hearts(this.bubbleAnchor(), 1); return; }
    if (D.ouch) { this.tap(); return; } // (sore: "it hurts, look!" as a tap, never a cuddle star for it)
    this.stop();
    if (this.state !== 'pet') { this.setState('idle'); this.idleFor = Math.max(this.idleFor, 2.2); }
    if (this.emote && this.emoteName !== 'nuzzle') { this.emote.end?.(this); this.emote = null; this.emoteQueue.length = 0; }
    if (!this.emote) this.play('nuzzle', true); // (a purr and hearts: emotes.js)
    else { this.game.fx.hearts(this.bubbleAnchor(), 1); this.say('purr'); } // (still nuzzling from the last pat: one more heart)
    this.feelT = 0.7;
    this.cuddle(PAT, true);
  }

  /**
   * The cuddle meter (#131): a stroke adds its seconds, a pat PAT. Full (CUDDLE) it pays once: the cuddle wish if it
   * has one, else a free-play star for petting (on its own 50 s clock and the shared free-play clock). After paying it
   * starts below zero, so the next one needs a good while more; a few seconds without a touch empty it.
   */
  cuddle(amount, pat = false) {
    const G = this.game, w = G.wishes.of(this);
    if (pat && w && w.kind !== 'cuddle') return false; // (it wants something else: a pat is lovely, but taps pay no star then; a real stroke still does, as always)
    if (G.time - this.cudAt > CUDDLE_GAP) this.cud = 0;
    this.cudAt = G.time;
    this.cud += amount;
    if (this.cud < CUDDLE) return false;
    this.cud = -1.5;
    G.coach?.done('pet'); // (stroked or patted to the purr: the stroking hand has done its job)
    if (!G.wishes.did(this, 'cuddle')) this.reward('pet', 1, 50);
    return true;
  }

  /**
   * A finger has just come down on it (#131, #132): it answers at once (the happy squint, a little lean into the
   * hand), and if it was only standing or strolling about it stops, turns three-quarters to him and stays put while
   * the finger is on it and a moment after (holdStill). Busy ones (eating, a game, a toy, the whistle, bed) carry on:
   * their own touch rules decide.
   */
  touchDown() {
    if (this.frozen || this.asleep || this.removed) return;
    if (this.state === 'eat' || this.state === 'fav' || this.script || this.perch) { this.feelT = 0.5; return; }
    this.feelT = 0.5;
    if (this.game.night || !['idle', 'sit', 'walk', 'pet', 'refuse'].includes(this.state) || this.watching) return;
    this.holdStill();
    this.stop();
    if (this.state === 'walk') { this.setState('idle'); this.idleFor = 1.5; }
    // three-quarters to the camera, turned the shorter way: the whole head is a big target, beside the body, not in front of it
    const cam = this.game.camera.position, yaw = Math.atan2(cam.x - this.pos.x, cam.z - this.pos.z);
    if (Math.abs(angDiff(yaw, this.heading)) > FACE_OK) {
      const a = yaw + FACE_SIDE, b = yaw - FACE_SIDE;
      this.faceTo = Math.abs(angDiff(a, this.heading)) < Math.abs(angDiff(b, this.heading)) ? a : b;
    }
    this.lookTarget = cam; this.lookTime = 2;
  }

  /** A finger is on it: no wandering off, no wish walk, no game of their own for a moment (#132). */
  holdStill() { if (!this.game.night) this.stillT = HOLD_STILL; }
  get underFinger() { return this.stillT > 0; }

  /** A finger is rubbing this dino (called every frame while it does). */
  pet(dt) {
    if (this.frozen) return;
    if (this.script?.touched(this, 'pet')) return; // (a game lets go of it: the stroke goes on as always)
    if (this.asleep) { this.petHeartT -= dt; if (this.petHeartT < 0) { this.petHeartT = 0.9; this.game.fx.hearts(this.bubbleAnchor(), 1); } return; }
    if (this.state !== 'pet') {
      if (this.state === 'eat' || this.state === 'fav') return;
      this.stop(); this.setState('pet'); this.petHeartT = 0;
      if (this.emote) { this.emote.end?.(this); this.emote = null; }
      this.say('purr');
    }
    this.petT = 0.45;
    this.petHeartT -= dt;
    this.holdStill();
    this.data.needs.love = Math.min(1, this.data.needs.love + dt * 0.22);
    if (this.petHeartT < 0) { this.petHeartT = 0.55; this.game.fx.hearts(this.bubbleAnchor(), 1); if (Math.random() < 0.5) this.say('purr'); }
    this.cuddle(dt);
  }

  /** The finger is on the ground: come here! */
  follow(p) {
    if (this.frozen || this.asleep || this.state === 'eat' || this.state === 'pet' || this.state === 'fav' || this.underFinger) return; // (a finger on it holds it: #132)
    this.lookTarget = p; this.lookTime = 0.6;
    if (this.emote && this.state !== 'follow') return;
    const d = this.distTo(p);
    this.target = this.game.world.clamp(new V3(p.x, 0, p.z), this.radius * 0.6);
    this.arriveR = this.reach + 0.45; this.run = d > this.arriveR + 1.8; this.onArrive = null; // noses round the finger, not bodies on top of it
    if (this.state !== 'follow') { this.setState('follow'); if (Math.random() < 0.5) this.say('chirp'); }
    this.followT = 0.5;
  }

  /** Everyone, come to the front! (microphone / call button) */
  call(spot = null) {
    if (this.frozen) return;
    if (this.asleep) { this.play('yawn', true); return; }
    if (this.state === 'eat') return;
    const b = this.game.world.bounds;
    const p = spot ?? new V3(rand(-b.rx * 0.55, b.rx * 0.55), 0, rand(b.rz * 0.35, b.rz * 0.8));
    this.goTo(p, { run: true, state: 'called', then: () => { this.faceCamera(); this.play(pick(['roar', 'cheer', 'hop'])); this.setState('idle'); this.idleFor = 2.5; } });
    this.say('chirp', rand(0, 0.4));
  }

  /** Bedtime: yawn, walk to the own bed, lie down there. */
  sleep() {
    if (this.frozen || this.asleep || this.state === 'drowsy' || this.state === 'tobed') return;
    this.stop();
    if (this.emote) { this.emote.end?.(this); this.emote = null; this.emoteQueue.length = 0; }
    const bed = this.game.beds?.spot(this);
    this.play('yawn');
    if (!bed) { this.setState('drowsy'); return; }
    this.goTo(bed.pos, { arrive: 0.12, state: 'tobed', then: () => this._lieDown() });
  }

  _lieDown() {
    const bed = this.game.beds?.spot(this);
    this.stop();
    if (bed) this.faceTo = bed.heading;
    this.setState('drowsy');
    this.play('yawn');
  }

  wakeUp() {
    if (!this.asleep && this.state !== 'drowsy') return;
    this.setState('idle'); this.idleFor = rand(2.4, 3.4);
    this.play('wake', true);
    this.game.wishes.woke(this); // the one that asked for the moon: its star comes now, in the morning (#62)
    if (this.reward('sleep', 3, 150)) this.data.needs.fun = Math.max(this.data.needs.fun, 0.5);
    if (this.data.ouch) this.heal(false); // a good night's sleep makes everything better
  }

  // ------------------------------------------------------- small ouches
  /** A small ouch: 'bump' (wants a plaster) or 'cold' (wants medicine). One at a time, and it never gets worse. */
  hurt(kind) {
    const G = this.game;
    if (!CARE[kind] || this.data.ouch || this.asleep) return false;
    this.data.ouch = kind; this.data.plaster = 0;
    this.soreT = 0; this.askT = 2.2;
    applyCare(this.model, this.data);
    G.ouchCool = 300 / (G.careK ?? 1);
    G.hud?.refreshVisit();
    G.persistSoon?.();
    return true;
  }

  /** All better. byChild: the child did it (a plaster stays on for a while as a medal). */
  heal(byChild = true) {
    const G = this.game, kind = this.data.ouch;
    if (!kind) return false;
    this.data.ouch = null;
    this.data.plaster = byChild && kind === 'bump' ? PLASTER_TIME : 0;
    applyCare(this.model, this.data);
    G.fx.clearBubble(this);
    G.fx.sparkle(this.sorePos(), byChild ? 9 : 6, 0.26);
    G.hud?.refreshVisit();
    G.persistSoon?.();
    return true;
  }

  /** "It hurts!" – show what would help, and point the child to it. */
  _ask() {
    const G = this.game, item = this.needsCare;
    if (!item) return;
    G.fx.bubble(this, G.icon(item), 4.5);
    if (this.data.ouch === 'cold') this.play('achoo', true);
    else { this.play('ouch', true); G.fx.tears(this.model.boneWorld('head', _v), 2); }
    G.hint?.('care');
  }

  /** Squat, "pfft", walk off looking pleased. */
  _poop() {
    const G = this.game;
    this.stop(); this.setState('sit'); this.idleFor = 1.5;
    const spot = new V3(this.pos.x - Math.sin(this.heading) * this.radius * 0.9, 0, this.pos.z - Math.cos(this.heading) * this.radius * 0.9);
    G.after(0.8, () => {
      if (this.removed || this.asleep || G.mode === 'reward') return;
      if (!G.items.spawnPoop(spot)) return;
      G.audio.sfx('pfft');
      G.after(0.8, () => { if (!this.removed && !this.busy) { this.setState('idle'); this.idleFor = 2; this.faceCamera(); this.play('giggle'); } }, this);
    }, this);
  }

  // ------------------------------------------------------------ thinking
  think() {
    const G = this.game, D = this.data;
    if (G.night) { this.sleep(); return; }
    const star = this.watching; // somebody else has a close-up: sit and watch (Game.gatherAudience)
    if (star) {
      if (!star.removed && (G.visit.actor === star || (G.mode === 'table' && G.table?.actor === star))) { // (the games table too: its watchers forgot their spots at once, screens review 28 Dec 2026)
        const spot = this.watchSpot;
        if (spot && this.distTo(spot) > 0.7) {
          this.lookTarget = star.pos; this.lookTime = 3;
          this.goTo(spot, { then: () => { this.facePoint(star.pos); this.setState('sit'); this.idleFor = rand(6, 10); } });
          return;
        }
        this.facePoint(star.pos); this.setState('sit'); this.idleFor = rand(5, 9);
        this.lookTarget = Math.random() < 0.8 ? star.pos : G.camera.position; this.lookTime = rand(2, 4);
        return;
      }
      this.watching = this.watchSpot = null;
      if (this.outside) { this.setState('idle'); this.comeBackIn(); if (this.target) return; }
    }
    const pile = G.items.poops.find((p) => p.phase === 'sit' && this.distTo(p.pos) < 2.4);
    if (pile && Math.random() < 0.22) { // "pee-yew!"
      this.facePoint(pile.pos); this.setState('idle'); this.idleFor = 2.4;
      this.lookTarget = pile.pos; this.lookTime = 2;
      this.play('sniff'); this.play('shakeNo');
      return;
    }
    // food he gave it, still dropping in beside its mouth: it waits for it where it stands (#148: then the sniff and the "no"
    // right there, its head to him; wandering off first, it came back round and said no behind the food)
    if (G.items.foods.some((f) => f.beside === this && f.forActor === this && !f.gone && !f.landed)) { this.setState('idle'); this.idleFor = 0.3; return; }
    // food on the ground?
    const food = G.items.findFood(this);
    if (food) {
      if (food.likedBy(this)) { this._goEat(food); return; }
      // not its food: a sniff and a "no" (always when the child gave it to this very dinosaur)
      if (food.forActor === this || (!this.refused.has(food.uid) && this.distTo(food.pos) < 5 && Math.random() < 0.7)) { this._goSniff(food); return; }
    }
    if (D.ouch) { // not up to playing: mope a little, or come and show the child
      const r = Math.random();
      if (r < 0.45) this.goTo(this._freeSpot(true), { then: () => { this.faceCamera(); this.setState('idle'); this.idleFor = rand(2.5, 4); this.askT = Math.min(this.askT, 0.3); } });
      else if (r < 0.8) { this.setState('sit'); this.idleFor = rand(3, 5); }
      else { this.setState('idle'); this.idleFor = rand(1.5, 3); this.lookTarget = G.camera.position; this.lookTime = 2.5; }
      return;
    }
    const bub = G.items.findBubble(this);
    if (bub) { this._goChase(bub); return; }
    const stick = G.items.findStick(this);
    if (stick) { this._goFetch(stick); return; }
    const thrown = G.items.findThrownBall(this);
    if (thrown) { this._goFetchBall(thrown); return; }
    const tramp = G.items.findTrampoline(this);
    if (tramp && (this.cool.tramp ?? 0) <= 0 && (D.needs.fun < 0.95 || Math.random() < 0.6)) { this._goBounce(tramp); return; }
    const ball = G.items.findToy(this);
    if (ball && (D.needs.fun < 0.9 || Math.random() < 0.5)) { this._goPlay(ball); return; }
    if (G.items.goDrum?.(this)) return; // off to play the drum (now and then: #107, items.js)
    if (G.items.goKite?.(this)) return; // off for a run with the kite (now and then, by itself: no pay; #107, items.js)
    if (G.items.goBigBall?.(this)) return; // off to bump the big ball about (now and then, by itself: no pay; items.js)
    if (G.items.goSand?.(this)) return; // off for a dig in the sandpit (now and then, by itself: no pay; items.js)
    if (G.items.goHoop?.(this)) return; // off for a spin with the hula hoop (now and then, by itself: no pay; world/gifttoys.js)
    if (G.favourites?.go(this)) return; // off to its favourite thing (now and then: favourites.js)
    const treat = G.decor?.treatFor?.(this); // something that looks like food close by (#156): now and then, a sniff
    if (treat && Math.random() < 0.5) { this._goDecor(treat); return; }

    if (D.outfit?.hat === 'headphones' && Math.random() < 0.2) { this.play('bop'); this.setState('idle'); this.idleFor = rand(3.4, 4.5); return; } // listening to its music (emotes.js)
    if (D.outfit?.eyes === 'snorkel' && Math.random() < 0.15) { this.play('blub'); this.setState('idle'); this.idleFor = rand(2.8, 3.6); return; } // bubbles out of its snorkel (emotes.js)
    const r = Math.random();
    const others = G.actors.filter((o) => o !== this && !o.busy && !o.asleep);
    if (r < 0.28 || this._crowded()) {
      this.goTo(this._freeSpot(), { then: () => { this.setState('idle'); this.idleFor = rand(1, 3); } });
    } else if (r < 0.44 && others.length) {
      this._goMeet(pick(others));
    } else if (r < 0.58) {
      const mood = (D.needs.food + D.needs.fun + D.needs.love) / 3;
      this.play(mood > 0.5 ? pick(['hop', 'roar', 'giggle', 'sniff', 'spin', 'peek']) : pick(['sniff', 'peek', 'yawn']));
      this.setState('idle'); this.idleFor = rand(1.5, 3);
    } else if (r < 0.66 && this._goDecor()) {
      // off to look at a decoration (handled in _goDecor)
    } else if (r < 0.72) {
      this.setState('sit'); this.idleFor = rand(3, 6);
    } else if (r < 0.82) {
      // come and look at the player
      this.goTo(this._freeSpot(true), { then: () => { this.faceCamera(); this.play('peek'); this.setState('idle'); this.idleFor = rand(2, 3.5); } });
    } else {
      this.setState('idle'); this.idleFor = rand(1.2, 3);
      this.lookTarget = Math.random() < 0.5 ? G.camera.position : null; this.lookTime = 2;
    }
  }

  /** Is it this one's turn on the trampoline (on its way to it, bouncing, hopping off)? Then it is no obstacle to it (#69). */
  _myTurn(o, state = this.state) { return this.toy === o && (state === 'tobounce' || state === 'bounce' || state === 'hopoff'); }

  /**
   * How high it is while it hops on or off the trampoline (#69): d = how far from the middle it is;
   * on the mat (d ≤ inner) it stands on top, beyond the rim on the grass, and in between it jumps.
   */
  _onTramp(tr, d, inner) {
    const out = tr.radius + this.radius * 0.8 + 0.15, k = clamp((out - d) / Math.max(0.1, out - inner), 0, 1);
    return tr.top * k + Math.sin(Math.PI * k) * this.hopHeight * 0.8;
  }

  /**
   * The way to walk to (dx, dz) (dist away), round the trampoline if it stands in the way and it
   * is not this one's turn (#69): aim past its edge on the side the walker is already on.
   */
  _steer(dx, dz, dist) {
    let best = null, ba = Infinity;
    const ux = dx / dist, uz = dz / dist, B = this.game.world.bounds;
    const brx = Math.max(0.5, B.rx - this.radius * 0.5), brz = Math.max(0.5, B.rz - this.radius * 0.5);
    const inPark = (x, z) => ((this.pos.x + x) ** 2) / (brx * brx) + ((this.pos.z + z) ** 2) / (brz * brz) <= 1;
    // (and not into something else standing there: a gift box, a seesaw, a rock, another mat. Between a
    // mat and a gift box there may be no gap at all, and the walker stood pushing into the corner, #104)
    const G = this.game; let solid = null;
    const clear = (x, z, o) => inPark(x, z) && (solid ??= [...(G.obstacles ?? []).map((q) => [q.pos, q.radius]), ...(G.decor?.list ?? []).filter((q) => q.solid && !q.held && q.user !== this).map((q) => [q.pos, q.solid])]).every(([q, r]) => Math.hypot(this.pos.x + x - q.x, this.pos.z + z - q.z) >= r + this.radius * 0.6)
      && this.game.items.tramps.every((k) => k === o || k.gone || this._myTurn(k) || Math.hypot(this.pos.x + x - k.pos.x, this.pos.z + z - k.pos.z) >= k.radius + this.radius * 0.6);
    for (const o of this.game.items.tramps) {
      if (o.gone || this._myTurn(o) || this.crossing === o) continue;
      const R = o.radius + this.radius * 0.7 + 0.25;
      const cx = o.pos.x - this.pos.x, cz = o.pos.z - this.pos.z;
      const along = cx * ux + cz * uz;
      if (along <= 0 || along >= dist) continue; // behind it, or its middle is beyond where it is going
      let px = cx - ux * along, pz = cz - uz * along; // from the straight way to its middle
      const off = Math.hypot(px, pz);
      if (off >= R) continue;
      if (off < 1e-3) { px = uz; pz = -ux; } else { px /= off; pz /= off; }
      if (along >= ba) continue;
      // round it on the side it is on; if the park's edge is in the way there, the other side;
      // a small park may have no way round at all: then it hops across the mat (boing!)
      const a1 = [cx - px * R * 1.1, cz - pz * R * 1.1], a2 = [cx + px * R * 1.1, cz + pz * R * 1.1];
      const w = R * 1.1 + this.radius * 0.6; // (room for its whole body between the trampoline and the fence)
      // (and the way there must be open too: a gift box or a decoration between it and that side of the mat left a
      // crack too narrow for its body, and it stood pressed into the corner until the walk gave up, #164)
      const open = (ax, az) => { const n = Math.ceil(Math.hypot(ax, az) / 0.2); for (let k = 1; k < n; k++) if (!clear((ax * k) / n, (az * k) / n, o)) return false; return true; };
      const s1 = clear(cx - px * w, cz - pz * w, o) && clear(a1[0], a1[1], o), s2 = clear(cx + px * w, cz + pz * w, o) && clear(a2[0], a2[1], o);
      const aim = s1 && open(a1[0], a1[1]) ? a1 : s2 && open(a2[0], a2[1]) ? a2 : null;
      if (aim) { ba = along; best = aim; } else if (!o.user && along < R + 0.6) { this.crossing = o; this.crossBoing = false; }
      else if (o.user && (s1 || s2)) { ba = along; best = s1 ? a1 : a2; } // (somebody bounces on it: no hop across, so the side with room, as before)
    }
    return best;
  }

  /** Hopping across the trampoline because there is no way round it (a small park): up, over the mat, down. */
  _cross() {
    const X = this.crossing, G = this.game;
    if (!X) return;
    const d = this.distTo(X.pos), out = X.radius + this.radius * 0.8 + 0.15;
    const away = (this.pos.x - X.pos.x) * Math.sin(this.heading) + (this.pos.z - X.pos.z) * Math.cos(this.heading) > 0;
    if (X.gone || !this.target || this.frozen || this.asleep || d > out + 1.2 || (d > out && away)) { this.crossing = null; return; }
    this.hopY = Math.max(this.hopY, this._onTramp(X, d, X.radius * 0.5));
    if (!this.crossBoing && d < X.radius * 0.45) { this.crossBoing = true; X.bounce(0.5); G.audio.sfx('boing', { gain: 0.6 }); }
  }

  /** Standing in somebody's way? (Friends should not idle on top of each other.) */
  _crowded() {
    for (const o of this.game.actors) {
      if (o === this || o.removed || o.asleep) continue;
      if (this.distTo(o.pos) < (this.sepR + this.sepOff + o.sepR + o.sepOff) * 0.8) return true;
    }
    return false;
  }

  /** A place to wander to with room around it. front = somewhere near the child's side of the park. */
  _freeSpot(front = false) {
    const G = this.game, b = G.world.bounds;
    let best = null, bd = -Infinity; // (in a packed little paddock every spot may be "too close": still take the roomiest)
    for (let i = 0; i < 7; i++) {
      const p = front
        ? G.world.clamp(new V3(rand(-b.rx * 0.7, b.rx * 0.7), 0, rand(b.rz * 0.15, b.rz * 0.8)), this.radius + 0.3)
        : G.world.randomPoint(Math.random, this.radius + 0.4);
      let d = 1e9;
      for (const o of G.actors) {
        if (o === this || o.removed) continue;
        const q = o.target ?? o.pos;
        d = Math.min(d, Math.hypot(p.x - q.x, p.z - q.z) - o.sepR - o.sepOff);
      }
      for (const o of G.obstacles ?? []) d = Math.min(d, Math.hypot(p.x - o.pos.x, p.z - o.pos.z) - o.radius);
      for (const o of G.decor?.list ?? []) if (o.solid) d = Math.min(d, Math.hypot(p.x - o.pos.x, p.z - o.pos.z) - o.solid);
      for (const o of G.items.tramps) if (!o.gone) d = Math.min(d, Math.hypot(p.x - o.pos.x, p.z - o.pos.z) - o.radius - this.radius * 0.7);
      const Z = G.zone;
      if (Z) { // not into the camera's view of a close-up
        const ex = Z.b.x - Z.a.x, ez = Z.b.z - Z.a.z, el = ex * ex + ez * ez || 1;
        const u = clamp(((p.x - Z.a.x) * ex + (p.z - Z.a.z) * ez) / el, 0, 1);
        d = Math.min(d, Math.hypot(p.x - Z.a.x - ex * u, p.z - Z.a.z - ez * u) - Z.r - this.sepR);
      }
      if (d > bd) { bd = d; best = p; }
      if (d > this.sepR + this.sepOff + 0.6) break; // roomy enough: no need to look further
    }
    return best;
  }

  _goEat(food) {
    food.claim(this);
    this.food = food;
    const dir = new V3(this.pos.x - food.pos.x, 0, this.pos.z - food.pos.z);
    if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
    dir.normalize();
    const p = food.pos.clone().addScaledVector(dir, this.reach);
    this.goTo(p, { run: true, arrive: 0.18, then: () => { this.facePoint(food.pos); this.setState('eat'); this.bites = 0; this.biteT = 0.55; } });
    this.say('chirp');
    this.lookTarget = food.pos; this.lookTime = 5;
  }

  _goSniff(food) {
    this.refused.add(food.uid);
    this.sniffed = food;
    if (food.beside === this && this.distTo(food.pos) < this.reach + 1.5) { // given to it, beside its mouth (#148): a sniff where it stands, then the "no" to him, its head in full view
      food.refusedAt = this.game.time; // (#155: food nobody here eats is taken away a little after the "no")
      this.stop(); this.faceCamera(); this.setState('refuse');
      this.lookTarget = food.pos; this.lookTime = 1.3; // (the sniff's length: the shake looks at him)
      this.play('sniff'); this.play('shakeNo');
      return;
    }
    const dir = new V3(this.pos.x - food.pos.x, 0, this.pos.z - food.pos.z).normalize();
    const p = food.pos.clone().addScaledVector(dir, this.reach + 0.15);
    this.lookTarget = food.pos; this.lookTime = 4;
    this.goTo(p, { arrive: 0.25, then: () => {
      this.facePoint(food.pos); this.setState('refuse'); food.refusedAt = this.game.time;
      this.play('sniff'); this.play('shakeNo');
    } });
  }

  _goPlay(ball) {
    this.toy = ball;
    this.setState('play');
    this.run = true; this.arriveR = this.radius + ball.radius + 0.05; this.onArrive = null;
    this.target = ball.pos.clone();
    this.playKicks = this.playKicks ?? 0;
  }

  /** Run after a soap bubble and pop it with a jump. */
  _goChase(bubble) {
    bubble.claimedBy = this;
    this.toy = bubble;
    this.setState('chase');
    this.run = true; this.arriveR = 0.08; this.onArrive = null;
    this.target = new V3(bubble.pos.x, 0, bubble.pos.z);
    if (Math.random() < 0.5) this.say('chirp');
  }

  /** Climb onto the trampoline and bounce. */
  _goBounce(tramp) {
    tramp.user = this;
    this.toy = tramp;
    this.lookTarget = tramp.pos; this.lookTime = 3;
    this.goTo(tramp.pos, { run: true, arrive: 0.45, state: 'tobounce', then: () => {
      if (tramp.gone || tramp.user !== this) { this.setState('idle'); this.idleFor = 0.5; return; }
      this.setState('bounce'); this.bounces = 0; this.bounceT = 0;
      this.say('happy');
    } });
  }

  /** Run for the stick, carry it back to the child and drop it there. */
  _goFetch(stick) {
    stick.claimedBy = this;
    this.toy = stick;
    this.lookTarget = stick.pos; this.lookTime = 6;
    this.say('chirp');
    this.goTo(stick.pos, { run: true, arrive: this.reach * 0.75, state: 'fetch', then: () => {
      if (stick.gone || stick.carrier || stick.claimedBy !== this) { this.toy = null; this.setState('idle'); this.idleFor = 0.5; return; }
      stick.carrier = this;
      this._carryHome(stick, 'stick');
    } });
  }

  /** Run after the ball the child threw (#50): it may still be rolling, so the target moves along. */
  _goFetchBall(ball) {
    ball.claimedBy = this;
    this.toy = ball;
    if (this.emote) { this.emote.end?.(this); this.emote = null; this.emoteQueue.length = 0; }
    this.setState('fetchball');
    this.run = true; this.arriveR = this.reach * 0.5; this.onArrive = null;
    this.target = new V3(ball.pos.x, 0, ball.pos.z);
    this.lookTarget = ball.pos; this.lookTime = 6;
    this.say('chirp');
  }

  /** Got it (the stick or the ball): carry it to the child's side of the park and put it down there. */
  _carryHome(toy, kind) {
    this.game.audio.sfx('pop', { gain: 0.5 });
    const b = this.game.world.bounds;
    // (but not into a present that stands there)
    const home = this.game.items.clearSpot(new V3(clamp(this.pos.x * 0.35, -b.rx * 0.5, b.rx * 0.5), 0, b.rz * 0.82), this.radius, this.radius * 0.6);
    this.goTo(home, { run: true, arrive: 0.25, state: 'carry', then: () => {
      // "here you are!"
      this.faceCamera();
      this.setState('idle'); this.idleFor = 3.2;
      this.toy = null;
      if (toy.carrier === this) toy.drop(this);
      this.play('cheer', true); this.play('hop');
      this.data.needs.fun = Math.min(1, this.data.needs.fun + 0.3);
      if (!this.game.wishes.did(this, 'play', kind)) this.reward('play', 2, 36);
    } });
  }

  /**
   * Wander over to one of the decorations (or this one), sniff it and set it off. Returns false if there is none. One that
   * looks like food (TREATS, #156) gets a long, happy sniff and a heart: it smells lovely, but it is not for eating.
   */
  _goDecor(given = null) {
    const D = this.game.decor;
    const it = given ?? D?.random();
    if (!it) return false;
    const treat = TREATS.includes(it.id);
    if (treat) it.sniffAt = this.game.time; // (one at a time comes over)
    this.lookTarget = it.pos; this.lookTime = 6;
    // stop with the nose at it, not the tummy in it
    const dir = new V3(this.pos.x - it.pos.x, 0, this.pos.z - it.pos.z);
    if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
    dir.normalize();
    const p = it.pos.clone().addScaledVector(dir, it.solid + this.reach * 0.8 + 0.1);
    this.goTo(p, { arrive: 0.3, then: () => {
      this.facePoint(it.pos);
      if (treat) { // mmm: a long sniff, a heart, a happy little hop; nothing is eaten
        if (!D.list.includes(it) || it.held) { this.setState('idle'); this.idleFor = 1; return; }
        it.sniffAt = this.game.time;
        this.setState('idle'); this.idleFor = 3.6;
        this.play('sniff'); this.play('sniff'); this.play(pick(['giggle', 'hop', 'cheer']));
        this.game.after(0.9, () => { if (!this.removed) this.game.fx.hearts(this.bubbleAnchor(), 2); }, this);
        this.say('chirp');
        it.wob = 0.6;
        this.data.needs.fun = Math.min(1, this.data.needs.fun + 0.1);
        return;
      }
      this.setState('idle'); this.idleFor = 2.8;
      this.play('sniff'); this.play(pick(['hop', 'giggle', 'cheer']));
      D.poke(it);
      this.data.needs.fun = Math.min(1, this.data.needs.fun + 0.1);
    } });
    return true;
  }

  _goMeet(other) {
    const dir = new V3(this.pos.x - other.pos.x, 0, this.pos.z - other.pos.z);
    if (dir.lengthSq() < 0.01) dir.set(1, 0, 0);
    dir.normalize();
    const p = other.pos.clone().addScaledVector(dir, Math.max(this.reach + other.reach + 0.15, this.sepR + this.sepOff + other.sepR + other.sepOff + 0.1));
    this.lookTarget = other.pos; this.lookTime = 4;
    this.goTo(p, { then: () => {
      this.facePoint(other.pos);
      this.setState('idle'); this.idleFor = 2.6;
      // (only one standing or sitting about is stopped for a hello: not one on its way somewhere, after the ball he threw, #86)
      if (other.busy || other.asleep || (other.state !== 'idle' && other.state !== 'sit')) { this.play('peek'); return; }
      const act = pick(['nuzzle', 'dance', 'roar', 'hop', 'giggle']);
      other.stop(); other.setState('idle'); other.idleFor = act === 'dance' ? 4.6 : 2.6; other.facePoint(this.pos);
      this.play(act); other.play(act === 'roar' ? 'roar' : act);
      this.game.fx.hearts(this.centre().lerp(other.centre(), 0.5).setY(this.bubbleAnchor().y), 2);
      this.data.needs.fun = Math.min(1, this.data.needs.fun + 0.12);
      other.data.needs.fun = Math.min(1, other.data.needs.fun + 0.12);
    } });
  }

  // -------------------------------------------------------------- update
  update(dt) {
    const G = this.game, D = this.data, P = this.model.pose;
    this.stateT += dt;
    this.sayCool -= dt;
    if (this.stillT > 0) this.stillT -= dt;
    for (const k in this.cool) this.cool[k] -= dt;

    // reset pose targets; states and emotes fill them in below
    for (const k in P) P[k] = 0;
    this.hopY = 0;

    if (!this.frozen) this._needs(dt);
    const mood = (D.needs.food + D.needs.fun + D.needs.love) / 3;
    P.tailWag = mood > 0.75 ? 0.25 : 0;

    if (this.bp && this.state !== 'ballplay') endBallPlay(this); // (petted, called, put to bed … in the middle of a game with the ball: #68)
    if (this.mate && this.state !== 'ballmate') { this.mate = null; this.mateSpot = null; }
    if (!this.frozen) this._behave(dt);
    this.poseHook?.(P, dt); // a scene that holds this dinosaur (close-up visit) poses it here
    if (D.ouch && !this.asleep) { // feeling sorry for itself (emotes still play on top)
      P.brow = -1; P.lidU = Math.max(P.lidU, 0.22); P.tailLift = -0.5; P.tailWag = 0; P.lookPitch += 0.1;
      if (this.speed > 0.05) P.bodyRoll += 0.05 * Math.sin(G.time * 7); // a small limp
    }
    if (this.mood && !this.asleep && MOODS[this.mood]) { this.moodT += dt; MOODS[this.mood].tick(this, P, G.time, dt); } // a held feeling (the games table: nervous, eager)
    if (this.feelT > 0) { // a finger came down on it: the happy squint and a little lean into the hand, at once (#131)
      this.feelT -= dt;
      const k = Math.min(1, this.feelT / 0.2);
      P.lidU = Math.max(P.lidU, 0.55 * k); P.lidL = Math.max(P.lidL, 0.7 * k); P.squash += 0.06 * k; P.tailWag = Math.max(P.tailWag, 0.8 * k);
    }
    const co = this.model.careObj;
    if (co?.userData.pulse) co.scale.setScalar(co.userData.base * (1 + 0.14 * Math.sin(G.time * 6)));

    // emotes play on top of whatever state we are in
    if (this.emote) {
      this.emoteT += dt;
      const u = this.emoteT / this.emote.dur;
      if (u >= 1) {
        this.emote.end?.(this); this.emote = null;
        if (this.emoteQueue.length) this.play(this.emoteQueue.shift());
      } else this.emote.tick(this, u, dt);
    }
    if (this.jawShut) P.jaw = Math.min(P.jaw, 0.06); // (a big one playing with a small one: never an open mouth near it, together.js)

    this._move(dt);
    this._look(dt);
    this._place();
    this.model.update(dt);
    if (this.model.jingle) this._jingle();
    if (this.ring) { this.ring.position.set(this.pos.x, 0.03, this.pos.z); this.ring.scale.setScalar(this.radius * 2.6 * (1 + 0.05 * Math.sin(G.time * 5))); }
  }

  /** The bell collar (outfits.js) rings softly once a step while it walks or runs in the park; audio.js keeps it rare. */
  _jingle() {
    const k = Math.floor(this.model.phase * 2);
    if (k === this._stepK) return;
    this._stepK = k;
    if (this.speed > this.walkSpeed * 0.3 && this.game.mode === 'play' && !this.asleep) this.game.audio.sfx('jingle', { gain: this.stage === 0 ? 1.1 : 1 });
  }

  _needs(dt) {
    const N = this.data.needs;
    if (!this.asleep && !this.game.still) { // (nobody playing: nobody gets hungrier either, #64)
      N.food = Math.max(0, N.food - dt / 300);
      N.fun = Math.max(0, N.fun - dt / 260);
      N.love = Math.max(0, N.love - dt / 380);
    }
    const D = this.data, G = this.game;
    if (D.plaster > 0 && !this.asleep) { // the plaster has done its work: off it pops
      D.plaster -= dt;
      if (D.plaster <= 0) { D.plaster = 0; const p = this.sorePos(); applyCare(this.model, D); G.fx.sparkle(p, 8, 0.45); G.fx.puff(p, 3, 0xffffff, 0.4); G.audio.sfx('pop', { gain: 0.5 }); }
    }
    if (D.ouch && !this.asleep) {
      this.soreT += dt;
      if (this.soreT > 200) { this.heal(false); this.play('hop'); } // nobody helped: it got better by itself
      else if (!this.busy && !G.night && !G.present && !G.presentFlying) { // (not while a present shuts the close-up: it would ask for what he cannot give, #66)
        this.askT -= dt;
        if (this.askT < 0) { this.askT = rand(7, 11); this._ask(); }
      }
      return; // one bubble at a time: the ouch comes first
    }
    // … must come out: some time after a meal, a little pile for the child to clean up
    if (this.poopT > 0 && !this.asleep && !G.still) {
      this.poopT -= dt * (G.careK ?? 1);
      if (this.poopT <= 0) {
        if (G.canPoop(this)) this._poop();
        else if (++this.poopTries < 8) this.poopT = 5; // not now: later (and after a while, never mind)
      }
    }
    // (who asks for what, and when, is decided by the wish director: wishes.js)
  }

  _behave(dt) {
    const G = this.game, D = this.data, P = this.model.pose;
    switch (this.state) {
      case 'idle':
        if (this.stateT > this.idleFor && !this.emote && !(this.underFinger && !G.night)) this.think(); // (a finger on it: it stays, #132)
        break;
      case 'tiff': // a squabble is directing this dinosaur (care.js)
        if (!this.script) { this.stop(); this.setState('idle'); this.idleFor = 0.5; } else this.script.pose(this, P, dt);
        break;
      case 'game': // playing a game with friends (together.js): the game steers and poses it
        if (!this.script?.step) { this.stop(); this.setState('idle'); this.idleFor = 0.5; } else this.script.step(this, dt, P);
        break;
      case 'sit':
        P.sit = 1; P.tailWag = 0.3;
        if (this.stateT > this.idleFor) { this.setState('idle'); this.idleFor = 0.6; }
        break;
      case 'walk': case 'called':
        // (a watcher's spot may be far, outside the fence: it walks on while it gets closer, and gives up when it stops getting anywhere, #99, #103)
        if (this.watching ? this.stateT > 40 || (this._stuck() && this.stateT > 6) : this.stateT > 14) {
          this.stop(); this.setState('idle'); this.idleFor = 1;
          if (this.watching) this.watchSpot = null; // (its spot to watch from cannot be reached: it watches from here, not walk there again and again, #103)
          // on its way to a meal and its spot is taken (a friend, a decoration): close enough, it eats from here; else it lets go
          const f = this.food;
          if (f && !f.gone) { if (this.distTo(f.pos) < this.reach + 1.2) { this.facePoint(f.pos); this.setState('eat'); this.bites = 0; this.biteT = 0.55; } else this.food = null; }
        }
        if (this.state === 'walk' && G.night) { this.stop(); this.sleep(); }
        break;
      case 'tobed': { // sleepy walk to the own bed (the bed may still shift a little while the family settles)
        const bed = G.beds?.spot(this);
        P.lidU = 0.35; P.lookPitch = 0.12;
        if (!G.night || !bed) { this.stop(); this.setState('idle'); this.idleFor = 0.5; break; }
        if (this.target) this.target.copy(bed.pos);
        if (this.stateT > 16) this._lieDown();
        break;
      }
      case 'follow':
        this.followT -= dt;
        P.tailWag = 0.8;
        if (this.followT < 0) { this.stop(); this.setState('idle'); this.idleFor = rand(1.5, 2.5); if (Math.random() < 0.6) this.play(pick(['hop', 'giggle', 'peek'])); }
        break;
      case 'pet':
        this.petT -= dt;
        P.lidU = 0.55; P.lidL = 0.85; P.tailWag = 1; P.headTilt = 0.2 * Math.sin(G.time * 3); P.lookPitch = 0.12; P.wiggle = 0.25;
        if (this.petT < 0) { this.setState('idle'); this.idleFor = 2; this.play('giggle'); }
        break;
      case 'eat': {
        const f = this.food;
        if (!f || f.gone) { this.setState('idle'); this.idleFor = 1; break; }
        P.headDown = 1;
        const chew = this.stateT > 0.5;
        if (chew) P.jaw = 0.5 + 0.5 * Math.sin(this.stateT * 14);
        this.biteT -= dt;
        if (this.biteT < 0 && chew) {
          this.biteT = 0.55; this.bites++;
          G.audio.sfx('munch');
          G.fx.crumbs(f.pos.clone().setY(0.25), f.def.crumb, 5);
          f.bite();
          if (this.bites >= 3) {
            const wasFull = D.needs.food > 0.9;
            const given = f.forActor === this && !f.squabbled; // the child gave it to this very dinosaur
            if (!(this.poopT > 0)) { this.poopT = rand(22, 45); this.poopTries = 0; } // what goes in …
            D.needs.food = Math.min(1, D.needs.food + 0.45);
            if (given) this.ateAt = G.time; // (a toothbrush wish may follow, only after a meal he gave: wishes.js)
            f.consume();
            this.food = null;
            this.setState('idle'); this.idleFor = 2.8;
            this.faceCamera();
            G.fx.hearts(this.bubbleAnchor(), 3);
            this.play(wasFull || Math.random() < 0.3 ? 'burp' : 'hop', true);
            if (!wasFull) this.play('giggle');
            // the star is for working out who gets what: food found on the ground fills the tummy, no more – unless he put it
            // down himself a moment ago and the one wishing for it came for it (#130: a parent drops it beside the dinosaur)
            const put = !f.squabbled && G.time - (f.putAt ?? -1e9) < PUT_DOWN_PAYS;
            if (G.wishes.of(this)?.kind === 'food') { if (given || put) { G.wishes.did(this, 'food'); if (put && !given) G.coach?.done('feed'); } else G.wishes.quiet(this); } // (he put it down for it: that counts as feeding, ui/coach.js)
            else if (!wasFull) { if (given) this.reward('feed', 1, 45); else G.reward(this, 'feed', 1, 0); }
          }
        }
        break;
      }
      case 'refuse':
        if (!this.emote) { // "no thank you – I eat this"
          const w = G.wishes.of(this);
          G.fx.bubble(this, w?.kind === 'food' ? w.icon : G.icon(this.spec.likes[0]), 3.2);
          if (this.sniffed?.forActor === this) { this.sniffed.forActor = null; this.sniffed.waitT = 9; G.speech.say(t('not_eat', { name: dinoText(this.data.sp).say })); } // somebody else may have it – in a moment
          this.sniffed = null;
          this.setState('idle'); this.idleFor = 2.4;
        }
        break;
      case 'play': {
        const b = this.toy;
        if (!b || b.gone || G.night || (b.claimedBy && b.claimedBy !== this)) { this.stop(); this.setState('idle'); this.idleFor = 0.5; this.playKicks = 0; break; } // (somebody's game with it: #68)
        this.target = b.pos.clone(); this.target.y = 0;
        this.lookTarget = b.pos; this.lookTime = 0.5;
        P.tailWag = 1;
        if (this.distTo(b.pos) < this.radius + b.radius + 0.25 && b.pos.y < this.model.dims.height * this.model.scale) {
          const a = this.heading + rand(-0.7, 0.7);
          b.kick(Math.sin(a), Math.cos(a), rand(3.2, 5), rand(2.5, 4.5));
          G.audio.sfx('boing');
          D.needs.fun = Math.min(1, D.needs.fun + 0.22);
          this.playKicks++;
          if (!G.wishes.did(this, 'play', 'ball')) this.reward('play', 1, 36);
          this.stop(); this.setState('idle'); this.idleFor = this.playKicks >= 3 ? 3 : 0.7;
          this.play(pick(['hop', 'cheer', 'giggle']));
          if (this.playKicks >= 3) this.playKicks = 0;
        } else if (this.stateT > 9) { this.stop(); this.setState('idle'); this.idleFor = 1; }
        break;
      }
      case 'fetchball': {
        const b = this.toy;
        if (!b || b.gone || G.night || b.carrier || b.claimedBy !== this || this.stateT > 20) { this.stop(); this.toy = null; this.setState('idle'); this.idleFor = 0.5; break; }
        this.target = new V3(b.pos.x, 0, b.pos.z);
        this.lookTarget = b.pos; this.lookTime = 0.5;
        P.tailWag = 1;
        // (not out of the air the moment it leaves the hand: it has to fly first)
        if (b.age > 0.8 && this.distTo(b.pos) < this.reach + b.radius + 0.3 && b.pos.y < Math.max(this.model.dims.height * this.model.scale * 0.8, b.radius + 0.25)) { // (lying or rolling: a baby gets it too)
          // straight back with it, or first a game of its own (#68: ballplay.js); the frisbee (#107) is caught, with a jump if it is still in the air
          if (b.type === 'frisbee' && b.pos.y > 0.35) this.play('hop', true);
          if (b.type !== 'ball' || !startBallPlay(this, b)) { b.carrier = this; b.claimedBy = null; this._carryHome(b, b.type); }
        }
        break;
      }
      case 'ballplay': ballPlayStep(this, dt, P); break;
      case 'tokite': case 'kite': G.items.kiteStep(this, dt, P); break; // the kite (#107): on its way to the spool, running a loop with it
      case 'torope': case 'rope': G.items.ropeStep(this, dt, P); break; // the tug rope with nobody to tug with (#107): on its way to it, shaking it
      case 'tosand': case 'dig': G.items.sandStep(this, dt, P); break; // the sandpit: on its way to it, digging (or a sand bath)
      case 'sprinkle': G.items.sprinklerStep(this, dt, P); break; // running through the lawn sprinkler's water (world/gifttoys.js)
      case 'tohoop': case 'hoop': G.items.hoopStep(this, dt, P); break; // the hula hoop: on its way into it, spinning it (world/gifttoys.js)
      case 'tobowl': case 'bowl': G.items.bowlStep(this, dt, P); break; // the bowling pins: charging over, knocking them flying (world/gifttoys2.js)
      case 'topit': case 'pit': G.items.pitStep(this, dt, P); break; // the ball pit: on its way, diving in and popping up (world/gifttoys2.js)
      case 'ballmate': ballMateStep(this, dt, P); break;
      case 'tobounce': case 'fetch': case 'carry': {
        const t = this.toy;
        P.tailWag = 1;
        if (this.state === 'tobounce' && t && !t.gone) this.hopY = this._onTramp(t, this.distTo(t.pos), 0.45); // (it hops up onto the mat, not through the rim: #69)
        if (this.state === 'carry') {
          if (t?.type === 'ball' && !mouthsBall(this)) { P.headDown = 0.55; P.lookPitch = 0.12; P.tailLift = 0.8; } // a small head noses the ball home (#63)
          else { P.lookPitch = -0.16; P.jaw = t?.type === 'ball' ? 0.55 : 0.3; P.tailLift = 0.7; }
        }
        if (!t || t.gone || G.night) { this.stop(); this.toy = null; this.setState('idle'); this.idleFor = 0.5; break; }
        if (this.state === 'carry' && this.target) { // can't get home (somebody stands there, the fence, a trampoline): "here you are" from here
          const d = this.distTo(this.target), S = this.carryS ??= { best: 1e9, at: 0 };
          if (this.stateT < 0.1) { S.best = 1e9; S.at = this.stateT; }
          if (d < S.best - 0.05 || this.emote) { S.best = Math.min(S.best, d); S.at = this.stateT; } // (not while a cheer holds it still)
          if (this.stateT - S.at > 1.2 || this.stateT > 16) { const cb = this.onArrive; this.stop(); if (cb) cb(); else { this.toy = null; this.setState('idle'); } break; }
        } else if (this.stateT > 16) { this.stop(); this.toy = null; this.setState('idle'); this.idleFor = 0.5; }
        break;
      }
      case 'bounce': {
        const tr = this.toy;
        if (!tr || tr.gone || tr.user !== this || G.night) { this.toy = null; this.setState('idle'); this.idleFor = 0.5; break; }
        this.pos.x += (tr.pos.x - this.pos.x) * Math.min(1, dt * 6); this.pos.z += (tr.pos.z - this.pos.z) * Math.min(1, dt * 6);
        const T = 0.74;
        this.bounceT += dt;
        const n = Math.floor(this.bounceT / T), u = (this.bounceT % T) / T;
        this.hopY = tr.top + Math.sin(u * Math.PI) * Math.max(0.75, this.hopHeight * 2.3);
        P.squash = u < 0.12 || u > 0.9 ? -0.14 : 0.07;
        P.tailWag = 1; P.jaw = 0.45; P.lidL = 0.6; P.armWave = 1; P.tailLift = 0.6;
        this.heading += dt * 1.5; // turn a little with every bounce: show all sides
        if (n > this.bounces) {
          this.bounces = n;
          tr.bounce(0.7 + this.stage * 0.3);
          G.audio.sfx('boing', { gain: 0.8 });
          if (this.stage === 2) G.world.shake = Math.max(G.world.shake, 0.3);
          if (Math.random() < 0.45) this.say('giggle');
          if (n >= 5) { // that was fun: make room for the next one
            D.needs.fun = Math.min(1, D.needs.fun + 0.3);
            if (!G.wishes.did(this, 'play', 'trampoline')) this.reward('play', 1, 36);
            this.cool.tramp = 14;
            tr.user = null;
            // hop off over the rim (walking off would be walking through it: #69), towards a free spot
            const spot = this._freeSpot(), dx = spot.x - tr.pos.x, dz = spot.z - tr.pos.z, l = Math.hypot(dx, dz) || 1;
            const R = tr.radius + this.radius * 0.8 + 0.15;
            this.hopFrom = tr.pos.clone();
            this.goTo(new V3(tr.pos.x + (dx / l) * R, 0, tr.pos.z + (dz / l) * R), { run: true, arrive: 0.12, state: 'hopoff', then: () => {
              this.toy = null; this.hopFrom = null;
              this.goTo(spot, { run: true, then: () => { this.faceCamera(); this.play('cheer'); this.setState('idle'); this.idleFor = 2; } });
            } });
          }
        }
        break;
      }
      case 'hopoff': { // jumping off the trampoline over its rim (#69)
        const tr = this.toy;
        if (!tr || tr.gone || !this.hopFrom || this.stateT > 3) { this.stop(); this.toy = null; this.hopFrom = null; this.setState('idle'); this.idleFor = 0.5; break; }
        this.hopY = this._onTramp(tr, Math.hypot(this.pos.x - this.hopFrom.x, this.pos.z - this.hopFrom.z), 0);
        P.tailLift = 0.8; P.armWave = 0.6; P.tailWag = 1;
        break;
      }
      case 'chase': {
        const b = this.toy;
        if (!b || b.gone || b.claimedBy !== this || G.night) { this.stop(); this.toy = null; this.setState('idle'); this.idleFor = 0.3; break; }
        // aim so that the nose (not the tummy) ends up under the bubble
        const dx = b.pos.x - this.pos.x, dz = b.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 1;
        const back = Math.min(d, this.reach * 0.75);
        this.target.set(b.pos.x - (dx / d) * back, 0, b.pos.z - (dz / d) * back);
        this.lookTarget = b.pos; this.lookTime = 0.5;
        P.tailWag = 1; P.jaw = 0.2;
        if (d < this.reach + b.radius + 0.3) {
          this.stop(); this.toy = null;
          this.facePoint(b.pos);
          this.setState('idle'); this.idleFor = 0.85;
          this._pounce = b;
          this.play('pounce', true);
        } else if (this.stateT > 7) { b.claimedBy = null; this.stop(); this.toy = null; this.setState('idle'); this.idleFor = 0.6; }
        break;
      }
      case 'tofav': case 'fav': // walking to its favourite thing / doing its act there (favourites.js)
        G.favourites.behave(this, dt, P);
        break;
      case 'drowsy':
        if (!this.emote && (this.faceTo == null || this.stateT > 3)) { this.setState('sleep'); this.zT = rand(0.5, 2); }
        break;
      case 'sleep': {
        P.crouch = 1; P.lidU = 1;
        const bed = G.beds?.spot(this);
        if (bed) { // stay on the bed, also when it is moved (new baby, screen turned)
          this.pos.lerp(_v.set(bed.pos.x, 0, bed.pos.z), Math.min(1, dt * 2.5));
          this.heading += angDiff(bed.heading, this.heading) * Math.min(1, dt * 2.5);
        }
        this.zT -= dt;
        if (this.zT < 0) { this.zT = rand(2.2, 3.6); G.fx.zzz(this.bubbleAnchor()); if (Math.random() < 0.35) this.say('snore'); if (!(this.zzzAt >= G.nightAt)) this.zzzAt = G.time; } // (its first z z z tonight: Game.sunReady)
        if (!G.night && this.stateT > 1) this.wakeUp();
        break;
      }
      default: break;
    }
  }

  _move(dt) {
    const G = this.game;
    if (this.perch && !this.perch.off) { this.speed = 0; this.turnRate = 0; this.model.pose.speed = 0; this.model.pose.turn = 0; return; } // (in a seesaw's tub: it goes where the tub goes)
    let want = 0, turnTo = null;
    if (this.crossing) this._cross();
    const moving = this.target && !this.emote && !['eat', 'pet', 'sleep', 'drowsy', 'sit', 'refuse'].includes(this.state);
    const slow = (this.state === 'tobed' ? 0.7 : 1) * (this.data.ouch ? 0.62 : 1);
    if (moving) {
      const dx = this.target.x - this.pos.x, dz = this.target.z - this.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > this.arriveR) {
        const round = this._steer(dx, dz, dist);
        turnTo = round ? Math.atan2(round[0], round[1]) : Math.atan2(dx, dz);
        const align = Math.max(0, Math.cos(angDiff(turnTo, this.heading)));
        want = Math.min(this.walkSpeed * (this.run && !this.data.ouch ? 2 : 1) * slow * this.paceK, (dist - this.arriveR) * 3 + this.walkSpeed * 0.35) * (0.15 + 0.85 * align * align);
      } else if (this.state !== 'follow' && this.state !== 'play' && this.state !== 'chase' && this.state !== 'fetchball' && this.state !== 'ballplay' && this.state !== 'ballmate' && this.state !== 'game' && this.state !== 'kite') {
        const cb = this.onArrive; this.target = null; this.onArrive = null;
        if (cb) cb(); else { this.setState('idle'); this.idleFor = rand(1, 2.5); }
      }
    }
    if (turnTo == null && this.faceTo != null && !this.asleep) {
      turnTo = this.faceTo;
      if (Math.abs(angDiff(turnTo, this.heading)) < 0.04) this.faceTo = null;
    }
    if (moving && this.target) this.faceTo = null; // (not on the step of arriving: "then" may have said where to look)
    let step = 0;
    if (turnTo != null && !(this.emoteName === 'spin' && this.emote)) {
      const d = angDiff(turnTo, this.heading);
      const ts = this.turnSpeed * (this.underFinger ? 1.7 : 1); // (turning to him under a finger: quickly, #132)
      step = clamp(d, -ts * dt, ts * dt);
      this.heading += step;
    }
    this.turnRate = dt > 0 ? step / dt : 0;
    const acc = this.walkSpeed * 5;
    this.speed += clamp(want - this.speed, -acc * dt, acc * dt);
    this.pos.x += Math.sin(this.heading) * this.speed * dt;
    this.pos.z += Math.cos(this.heading) * this.speed * dt;

    // keep some personal space (shoulder and hip circles); whoever sleeps or is held still stays put
    if (!this.asleep && !this.frozen && this.state !== 'bounce') {
      const sx = Math.sin(this.heading) * this.sepOff, sz = Math.cos(this.heading) * this.sepOff;
      const k = Math.min(1, dt * 6) * 0.5;
      for (const o of G.actors) {
        if (o === this || o.removed) continue;
        const cx = this.pos.x - o.pos.x, cz = this.pos.z - o.pos.z;
        const far = this.sepR + this.sepOff + o.sepR + o.sepOff;
        if (cx * cx + cz * cz > far * far) continue;
        const ox = Math.sin(o.heading) * o.sepOff, oz = Math.cos(o.heading) * o.sepOff;
        const min = (this.sepR + o.sepR) * (o.asleep ? 0.8 : 1);
        for (let i = -1; i <= 1; i += 2) for (let j = -1; j <= 1; j += 2) {
          const dx = cx + sx * i - ox * j, dz = cz + sz * i - oz * j;
          const d = Math.hypot(dx, dz);
          if (d < min && d > 1e-4) { const push = (min - d) * k; this.pos.x += (dx / d) * push; this.pos.z += (dz / d) * push; }
        }
      }
    }
    for (const o of G.obstacles ?? []) { // presents waiting in the park: walk around them
      const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z;
      const d = Math.hypot(dx, dz), min = this.radius * 0.7 + o.radius;
      if (d < min && d > 1e-4) { const push = (min - d) * Math.min(1, dt * 6); this.pos.x += (dx / d) * push; this.pos.z += (dz / d) * push; }
    }
    for (const o of G.decor?.list ?? []) { // decorations stand where they were put: walk round them
      if (!o.solid || o.held || o.user === this) continue; // (user: it is standing on its favourite rock)
      const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z;
      const d = Math.hypot(dx, dz), min = this.radius * 0.6 + o.solid;
      if (d < min && d > 1e-4) { const push = (min - d) * Math.min(1, dt * 6); this.pos.x += (dx / d) * push; this.pos.z += (dz / d) * push; }
    }
    // a close-up is going on: keep out of the strip between the camera and its star
    const Z = G.zone;
    if (Z && Z.owner !== this && !this.asleep && !this.frozen) {
      const ex = Z.b.x - Z.a.x, ez = Z.b.z - Z.a.z, el = ex * ex + ez * ez || 1;
      const u = clamp(((this.pos.x - Z.a.x) * ex + (this.pos.z - Z.a.z) * ez) / el, 0, 1);
      let dx = this.pos.x - (Z.a.x + ex * u), dz = this.pos.z - (Z.a.z + ez * u), d = Math.hypot(dx, dz);
      const min = Z.r + this.sepR;
      if (d < min) {
        if (d < 1e-3) { dx = -ez; dz = ex; d = Math.hypot(dx, dz) || 1; }
        const push = (min - d) * Math.min(1, dt * 5);
        this.pos.x += (dx / d) * push; this.pos.z += (dz / d) * push;
      }
    }
    // stay inside the paddock; glide (not jump) back in if we start outside it
    // (a watcher may be outside the fence: afterwards it walks back in (Game.dismissAudience); once inside, or after 12 s, the fence holds again)
    if (this.watching) this.outside = 12;
    else if (this.outside && ((this.outside -= dt) <= 0 || G.world.clamp(_v.copy(this.pos), this.radius * 0.5).distanceTo(this.pos) < 0.05)) this.outside = 0;
    if (!this.frozen) { const c = G.world.clamp(_v.copy(this.pos), this.radius * 0.5, this.roam); this.pos.lerp(c, Math.min(1, dt * 5)); }
    for (const o of G.items.tramps) { // the trampoline is in the way, unless it is your turn on it (#69; after the fence: the trampoline wins)
      if (o.gone || o.held || this._myTurn(o) || this.crossing === o || this.asleep) continue; // (held: in his hand, it floats over them, #127)
      let dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, d = Math.hypot(dx, dz);
      const min = this.radius * 0.7 + o.radius;
      if (d >= min) continue;
      if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
      // (firmly: a soft push let a running dinosaur sink half a metre into it before it was pushed out)
      const push = Math.min(min - d, Math.max(dt * 4, (min - d) * Math.min(1, dt * 14)));
      this.pos.x += (dx / d) * push; this.pos.z += (dz / d) * push;
    }
    this.model.pose.speed = this.speed;
    this.model.pose.turn = this.turnRate;
  }

  _look(dt) {
    const P = this.model.pose;
    this.lookTime -= dt;
    if (this.lookTime < 0) this.lookTarget = null;
    if (!this.lookTarget || this.asleep || this.state === 'eat') return;
    const head = this.model.boneWorld('head', _v);
    const dx = this.lookTarget.x - head.x, dy = this.lookTarget.y - head.y, dz = this.lookTarget.z - head.z;
    const yaw = angDiff(Math.atan2(dx, dz), this.heading);
    const pitch = -Math.atan2(dy, Math.hypot(dx, dz));
    P.lookYaw += clamp(yaw, -1.25, 1.25);
    P.lookPitch += clamp(pitch, -0.6, 0.7);
    this.model.eyeLook.set(clamp(yaw, -1, 1) * 0.3, clamp(-pitch, -1, 1) * 0.3);
    // if the thing is behind us, turn the body too
    if (Math.abs(yaw) > 1.1 && !this.target && this.faceTo == null && this.state === 'idle' && !this.frozen) this.faceTo = this.heading + yaw; // (frozen: seated at the games table, it keeps facing him)
  }

  /** Grow up to the next stage with a little celebration. */
  growTo(stage, fanfare = true) {
    if (stage === this.stage) return;
    this.data.shown = stage; // (the show has got as far as the new size: saved, a reload does not play it again, #40)
    const pose = { ...this.model.pose };
    this._buildModel(stage);
    Object.assign(this.model.pose, pose);
    this.model.snap();
    if (!fanfare) return; // the game runs its own growing-up show
    this.play('grow', true);
    this.game.fx.sparkle(this.centre(), 14, 0.7);
    this.game.fx.stars(this.bubbleAnchor(), 6);
  }

  dispose() {
    this.removed = true;
    this.game.cancel?.(this); // (its timers go with it, #80)
    this.game.scene.remove(this.model.group);
    this.model.dispose();
    if (this.ring) this.game.scene.remove(this.ring);
  }
}

const _v = new V3();
