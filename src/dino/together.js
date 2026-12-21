// They play together (#21): now and then two or more dinosaurs play a game of their own, so the
// park is lively while he only watches. Slice 1: TAG (one chases, the other runs, they swap, and
// both flop down giggling) and FOLLOW THE LEADER (a grown-up walks a little route with the
// younger ones in a line behind it; at each stop it does a move and they copy it one by one).
// Slice 2: TUG OF WAR with the tug rope (#107): two of about the same size take an end each in
// their mouths, pull to and fro with little hops and goofy growls, and both let go at once and
// tumble onto their bottoms laughing (nobody wins). He brings the rope or taps it: they come and
// play (that pays, once); lying in the park it is one of the games they pick by themselves.
// Slice 3: PASS with the big ball, and the SEESAW (December 2026): two of about the same size ride it, or one alone and
// he is the other rider (world/seesaw.js is the toy; GAMES.seesaw the ride).
//
// Something to watch, nothing to do: no bubble, no hand, no voice line, and nothing is paid for
// watching. He can join by touching a player: it looks at him with a happy bounce and the game
// folds the touch in (paid exactly as a tap). A game is the LOWEST priority in the park: it never
// holds a dinosaur. Anything else that wants a player (a stroke, food he gives, the whistle, a
// finger on the ground, bedtime, a close-up, growing up, a toy he brings) takes it, and the game
// sees that on its next frame and ends kindly. That is what `soft` says to the rest of the game.
//
// How it hangs together (notes/architecture.md, "They play together"):
//   Together   the director: one game at a time, when it may start (canStart), who plays
//   Romp       one game being played: claims its players (state 'game', actor.script = the romp),
//              times its beats on its own clock (no Game.after timers: ending it ends everything),
//              steers and poses every player each frame (Actor._behave → step)
import * as THREE from '../three.js';
import { lineUp, behind, noseAt } from './ballplay.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

/** Seconds until the first game after the park starts (or after a trip to another area), and between two games. */
export const FIRST = [60, 90], EVERY = [90, 150];
/** A wish (an ouch, a pile) younger than this holds a game back; an older one does not (owner, December 2026). */
export const FRESH = 30;
/** Five minutes without a touch: nobody is watching any more, no new game (#64's still rule covers the rest). */
export const NOBODY = 300;
/** How long a game may last at most (seconds), and with him joining in. */
const CAP = { tag: 45, follow: 50, tug: 30, pass: 40, seesaw: 45 }, JOIN_CAP = 60;
/** The moves of follow the leader (no move twice in one game). */
const MOVES = ['hop', 'spin', 'wave', 'sniff', 'giggle', 'cheer', 'roar'];
/** How often each game is picked (the kind played last counts a quarter). */
const WEIGHT = { tag: 3, follow: 4, tug: 5, pass: 5, seesaw: 5 }; // (tug only while the rope is out, pass while the big ball is, the seesaw while it stands there: then they are the likeliest, so he sees them)
/**
 * The tug: how much rope shows between the two snouts (the ends are held half a head deep in the mouths, so the mouths
 * are this plus half of each head apart), and how far a pull moves them.
 */
const TUG_GAP = 1.15, TUG_SHIFT = 0.26;

export class Together {
  constructor(G) {
    this.G = G;
    this.game = null;
    const p = G.params, k = p?.has('games') ? Number(p.get('games')) : 1;
    this.K = k > 0 ? Math.min(60, k) : 1; // ?games=N: N times as often (tests, GAMES=N node tools/monkey.mjs)
    this.off = !(k > 0); // ?games=0 (and the smoke tests, at boot): none at all, except started by hand
    this.nextT = rand(...FIRST);
    this.played = 0; this.last = null; this.why = '';
  }

  get on() { return !!this.game && !this.game.done; }

  /** May this one be asked to play? (Nothing else has it: no wish, no toy, no favourite thing, no close-up …) */
  free(a) {
    const G = this.G;
    return !a.removed && !a.asleep && !a.frozen && !a.script && !a.busy && !a.watching && !a.outside && !a.growing && !a.data.ouch && !a.mud // (mud: it may ask for a wash any moment: #112 §4)
      && !G.wishes.of(a) && !(a.food && !a.food.gone) && !a.bp && !a.mate && !a.fav && G.zone?.owner !== a && ['idle', 'walk', 'sit'].includes(a.state);
  }

  /** '' when a game may start now, else why not (one predicate, so it can become a row of a later director's rules). */
  canStart() {
    const G = this.G, W = G.wishes;
    if (!G.started || G.mode !== 'play') return 'mode'; // (a close-up, the binoculars, a present's scene: nothing hidden)
    if (G.night) return 'night';
    if (G.travelling) return 'travelling';
    if (G.rewards.active || G.growShow) return 'show';
    if (G.present || G.presentFlying) return 'present'; // (never during a gift: the present is the thing to do, #66)
    if (G.squabble) return 'squabble';
    // never during a fresh wish: games fill the quiet stretches. One he has left for half a minute no longer holds it back.
    if (W.list.some((w) => w.age < FRESH) || G.actors.some((a) => a.data.ouch && !a.removed && a.soreT < FRESH)
      || G.items.poops.some((p) => p.phase === 'sit' && p.age < FRESH)) return 'wish';
    if (!G.still && !W.off && W.asked < W.max && W.gap < 6) return 'wish due'; // (a wish is about to come: it comes first)
    if (G.held || G.hud.open || G.hud.calling || !G.hud.overlay?.classList.contains('hidden')) return 'choosing';
    if (G.weather?.shower) return 'rain';
    if (G.noTouchFor(NOBODY)) return 'nobody';
    if (G.actors.filter((a) => this.free(a)).length < 2) return 'alone';
    return '';
  }

  update(dt) {
    const G = this.G, g = this.game;
    if (g) {
      g.update(dt);
      if (g.done) { this.game = null; this.nextT = rand(...EVERY); }
      return;
    }
    if (this.off || !G.started || G.mode !== 'play' || G.night) return;
    if ((this.nextT -= dt * this.K) > 0) return;
    this.why = this.canStart();
    if (this.why) { this.nextT = 5; return; } // (blocked: look again in a moment)
    if (!this._pickAndStart()) { this.why = 'no pair'; this.nextT = 10; }
  }

  /** Which games can be played now, and with whom: [{ kind, players, w }]. */
  options() {
    const G = this.G, free = G.actors.filter((a) => this.free(a)), out = [];
    if (free.length < 2) return out;
    // tag: a random free one and its nearest free friend (nobody walks across the park), if there is room for a loop
    const a = pick(free), b = free.filter((o) => o !== a).reduce((m, o) => (a.distTo(o.pos) < a.distTo(m.pos) ? o : m));
    if (a.distTo(b.pos) < 8 && loop(G, [a, b])) out.push({ kind: 'tag', players: [a, b], w: WEIGHT.tag });
    // follow the leader: the oldest free one nearest the youngest, and everybody younger than it behind it
    const top = Math.max(...free.map((x) => x.stage));
    const young = free.filter((x) => x.stage < top);
    if (young.length) {
      const baby = young.reduce((m, x) => (x.stage < m.stage || (x.stage === m.stage && x.radius < m.radius) ? x : m));
      const lead = free.filter((x) => x.stage === top).reduce((m, x) => (x.distTo(baby.pos) < m.distTo(baby.pos) ? x : m));
      const line = young.filter((x) => x.distTo(lead.pos) < 12).sort((x, y) => y.radius - x.radius).slice(0, 3); // (big to small: the smallest at the end, like ducklings)
      if (line.length) out.push({ kind: 'follow', players: [lead, ...line], w: WEIGHT.follow });
    }
    // tug of war: the rope lies free in the park, and two of about the same size can play with it
    const pair = this.tugPair(null, free);
    if (pair) out.push({ kind: 'tug', players: pair, w: WEIGHT.tug });
    // pass: the big ball lies still in the park, and two free ones are near it (any two: a big one with a small one trots)
    const two = this.passPair(null, free);
    if (two) out.push({ kind: 'pass', players: two, w: WEIGHT.pass });
    // the seesaw: it stands free in the park, and two of about the same size can ride it (alone only with him: Items._seesawCall)
    const ride = this.seesawPair(null, free);
    if (ride) out.push({ kind: 'seesaw', players: ride, w: WEIGHT.seesaw });
    for (const o of out) if (o.kind === this.last) o.w *= 0.25; // (variety)
    return out;
  }

  _pickAndStart() {
    const opts = this.options();
    if (!opts.length) return false;
    let r = Math.random() * opts.reduce((s, o) => s + o.w, 0);
    const o = opts.find((x) => (r -= x.w) < 0) ?? opts[0];
    return !!this.start(o.kind, o.players) || opts.some((x) => x !== o && !!this.start(x.kind, x.players)); // (no room for that one: the other, #118)
  }

  /**
   * Start a game (the director, or a test by hand). players: who plays (the first one leads or
   * invites); left out, the director's choice. opts (tests): { rounds, stations, cap }.
   * Returns the game, or null when somebody is not free or there is no room.
   */
  start(kind, players = null, opts = {}) {
    if (this.on || !GAMES[kind]) return null;
    players ??= this.options().find((o) => o.kind === kind)?.players;
    if (!players || players.length < (GAMES[kind].min ?? 2) || players.some((a) => !this.free(a))) return null; // (the seesaw: one alone, he is the other rider)
    const g = new Romp(this, kind, players, opts);
    if (g.done) return null; // (no room for it after all)
    this.game = g; this.last = kind; this.played++;
    return g;
  }

  /**
   * Two free ones of about the same size to play tug of war with the rope lying in the park, nearest to it (with room
   * for the tug where it lies). null: the rope is not free, or nobody can.
   */
  tugPair(rope = null, free = null, fan = null) {
    const G = this.G;
    rope ??= G.items.ropes?.[0];
    if (!rope || rope.gone || rope.phase !== 'lie' || rope.user || rope.solo || rope.claimedBy) return null;
    free ??= G.actors.filter((a) => this.free(a));
    const only = fan && free.includes(fan);
    let best = null;
    for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) {
      const a = free[i], b = free[j], d = a.distTo(rope.pos) + b.distTo(rope.pos);
      if (only && a !== fan && b !== fan) continue; // (the one that wished for the rope plays: with a friend, or else by itself, Items._ropeSolo)
      if (a.distTo(rope.pos) > 10 || b.distTo(rope.pos) > 10 || !similar(a, b) || (best && d >= best.d)) continue;
      if (tugLine(G, a, b, rope)) best = { d, pair: [a, b] };
    }
    return best?.pair ?? null;
  }

  /**
   * He brought the rope or tapped it: a tug of war now, if two can play (it pays once: Items, `byChild`). Not when the stage
   * is someone else's; a fresh wish or a game's clock does not hold it back (he asked for it). Returns the game, or null.
   */
  /**
   * Could two come free for a game together within a moment (about the same size by `test`)? Only ones that are just finishing
   * a little move or a short close-up (`frozen`: a trick, a visit) count: never one asleep, sore, muddy, with a wish open,
   * eating, away or growing (a toy he taps would wait for them in vain).
   */
  couldPair(test = similar) {
    const G = this.G;
    const L = G.actors.filter((a) => !a.removed && !a.asleep && !a.data.ouch && !a.mud && !a.outside && !a.growing && !G.wishes.of(a) && !(a.food && !a.food.gone) && G.zone?.owner !== a);
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (test(L[i], L[j])) return true;
    return false;
  }

  /** Could two play tug of war together soon (Items._ropeCall waits up to 3 s for them)? */
  couldTug() { return this.couldPair(similar); }
  /** Could two ride the seesaw together soon (Items._seesawCall waits up to 3 s for them)? */
  couldSeesaw() { return this.couldPair(seesawSimilar); }

  childTug(rope, fan = null) {
    const G = this.G;
    if (this.on || !G.started || G.mode !== 'play' || G.night || G.travelling || G.rewards.active || G.growShow || G.present || G.presentFlying || G.held) return null;
    const pair = this.tugPair(rope, null, fan);
    return pair ? this.start('tug', pair, { byChild: true }) : null;
  }

  /** The two free ones nearest the big ball (the fan first), if it lies there free. null: it does not, or nobody can. */
  passPair(ball = null, free = null, fan = null) {
    const G = this.G;
    ball ??= G.items.bigballs?.[0];
    if (!ball || ball.gone || ball.user || ball.claimedBy || ball.puppet) return null;
    free ??= G.actors.filter((a) => this.free(a));
    const near = free.filter((a) => a.distTo(ball.pos) < 10).sort((p, q) => (p === fan ? -1 : q === fan ? 1 : p.distTo(ball.pos) - q.distTo(ball.pos)));
    return near.length >= 2 ? near.slice(0, 2) : null;
  }

  /** He brought or flicked the big ball: a game of pass now, if two can play (it pays once: passPay). Returns the game, or null. */
  childPass(ball, fan = null) {
    const G = this.G;
    if (this.on || !G.started || G.mode !== 'play' || G.night || G.travelling || G.rewards.active || G.growShow || G.present || G.presentFlying || G.held) return null;
    const pair = this.passPair(ball, null, fan);
    return pair ? this.start('pass', pair, { byChild: true }) : null;
  }

  /**
   * Two free ones of about the same size (`seesawSimilar`, looser than for tug of war) to ride the seesaw standing free in the park, nearest
   * to it (the fan first). null: it is not free, or nobody can.
   */
  seesawPair(s = null, free = null, fan = null) {
    const G = this.G;
    s ??= G.items.seesaws?.[0];
    if (!s || s.gone || !s.landed || s.user || s.ride?.some(Boolean)) return null;
    free ??= G.actors.filter((a) => this.free(a));
    const only = fan && free.includes(fan);
    let best = null;
    for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) {
      const a = free[i], b = free[j], d = a.distTo(s.pos) + b.distTo(s.pos);
      if (only && a !== fan && b !== fan) continue; // (the one that wished for it rides: with a friend, or else alone with him)
      if (a.distTo(s.pos) > 12 || b.distTo(s.pos) > 12 || !seesawSimilar(a, b) || (best && d >= best.d)) continue;
      best = { d, pair: [a, b] };
    }
    return best?.pair ?? null;
  }

  /** He brought the seesaw or tapped it: a pair rides now, if two can (it pays once: seesawPay). Returns the game, or null. */
  childSeesaw(s, fan = null) {
    const G = this.G;
    if (this.on || !G.started || G.mode !== 'play' || G.night || G.travelling || G.rewards.active || G.growShow || G.present || G.presentFlying || G.held) return null;
    const pair = this.seesawPair(s, null, fan);
    return pair ? this.start('seesaw', pair, { byChild: true }) : null;
  }

  /** Nobody to ride with: this one sits at the low end alone, and he is the other rider (his taps push). */
  soloSeesaw(s, a) {
    const G = this.G;
    if (this.on || !s || s.gone || !s.landed || s.user || !G.started || G.mode !== 'play' || G.night || G.travelling || G.rewards.active || G.growShow || G.present || G.presentFlying || G.held) return null;
    return this.start('seesaw', [a], { byChild: true });
  }

  /** His tap on the seesaw while it is ridden (Items.tapSeesaw): his push (alone), or the one at the bottom pushes off now. */
  seesawPush(g, big = false) { if (g && !g.done && g.kind === 'seesaw') GAMES.seesaw.push(g, big); }

  /** Stop the game now, wherever it is (the stage is taken: a close-up, the night, a trip …). */
  end(why) {
    const g = this.game;
    if (!g) return;
    if (!g.done) g.end(why);
    this.game = null; this.nextT = rand(...EVERY);
  }

  /** This one leaves the park (Game._detach): whatever game it was in ends. */
  drop(a) { if (this.game?.players.includes(a)) this.end('away'); if (a.script?.soft) a.script = null; a.paceK = 1; a.jawShut = false; }

  /** Back in an area (or into another one): the first game there comes after a minute or so, as in a new park. */
  arrived() { this.end('away'); this.nextT = rand(...FIRST); }
}

/** One game being played. */
class Romp {
  constructor(T, kind, players, opts) {
    this.T = T; this.G = T.G; this.kind = kind; this.players = [...players]; this.opts = opts;
    this.soft = true; // a soft script: anything may take its players (Game: double tap, _grow, give, gatherAudience)
    this.log = []; this.t = 0; this.bt = 0; this.n = 0; this.beat = ''; this.done = false; this.why = null;
    this.cap = opts.cap ?? CAP[kind]; this.joins = 0;
    this.lookAt = new Map(); // per player: a point its head follows (kept, not allocated each frame)
    this.extra = new Map(); // per player: { burstT, jumpT, camT, joinT, waitT }
    for (const a of this.players) { this.extra.set(a, { burstT: 0, jumpT: 0, camT: 0, joinT: -1, waitT: 0 }); this.lookAt.set(a, new V3()); }
    if (!GAMES[kind].begin(this)) { this.done = true; return; }
    for (const a of this.players) this.claim(a);
    GAMES[kind].after?.(this);
  }

  claim(a) {
    a.stop();
    if (a.emote) { a.emote.end?.(a); a.emote = null; }
    a.emoteQueue.length = 0;
    a.script = this; a.paceK = 1;
    a.setState('game');
  }

  /** Give it back. Only one still in the game is set idle: the state that took it (a call, pet, eat, bed) is never undone. */
  release(a, idleFor = rand(1, 2)) {
    if (this.kind === 'tug') bakeLean(a); // (where its body is drawn is where it stays: no jump back)
    if (this.kind === 'seesaw') this.ss?.unboard(a); // (off it hops, onto the grass in front of its tub)
    if (a.script === this) a.script = null;
    a.paceK = 1; a.lunge = 0; a.jawShut = false; a.trot = false;
    a.lookTime = Math.min(a.lookTime, 1);
    if (a.state === 'game' && !a.removed) { a.stop(); a.setState('idle'); a.idleFor = idleFor; }
  }

  /** Taken by something else (or gone)? */
  out(a) { return a.removed || a.frozen || a.asleep || a.script !== this || a.state !== 'game'; }

  go(beat) { this.beat = beat; this.bt = 0; this.n = 0; this.log.push(beat); }

  update(dt) {
    if (this.done) return;
    const G = this.G;
    // 1. the stage is taken: stop now (setMode / setNight / a trip end it themselves; this is the belt and braces)
    if (G.mode !== 'play' || G.night || G.travelling || G.rewards.active || G.growShow) { this.end('stage'); return; }
    // 2. a player was taken (a stroke, food, the whistle, a finger, a close-up …): the others end happily
    const gone = this.players.filter((a) => this.out(a));
    if (gone.length) {
      if (this.kind === 'follow' && !gone.includes(this.players[0]) && this.players.length - gone.length >= 2) {
        for (const a of gone) { this.release(a); this.players.splice(this.players.indexOf(a), 1); if (this.line) this.line = this.line.filter((f) => f !== a); } // (a follower just leaves the line: and the row, the copying and the last nuzzle)
      } else { this.end('taken'); return; }
    }
    // 3. a soft finish: a present comes in, or the game has gone on long enough
    if (this.beat !== 'end') {
      if (G.present || G.presentFlying) this.finish('present');
      else if (G.held) this.finish('held'); // (food in his hand: play stops, so whoever it is for stands still: #112 §4)
      else if (this.t > (this.joins ? Math.max(this.cap, JOIN_CAP) : this.cap)) this.finish('cap');
    } else if (this.bt > 6) { this.end(this.why ?? 'done'); return; } // (the end beat has its own cap)
    this.t += dt; this.bt += dt;
    for (const x of this.extra.values()) { x.burstT -= dt; x.jumpT -= dt; x.camT -= dt; x.waitT -= dt; }
    GAMES[this.kind].beat(this, dt);
  }

  /** He flicked the ball of this game (pass): it goes on with it. */
  flicked() { if (!this.done) GAMES[this.kind].flicked?.(this); }

  /** Wrap up with the end beat (everybody friends), wherever it is. */
  finish(why) { if (this.beat === 'end' || this.done) return; this.why ??= why; GAMES[this.kind].finish(this); }

  /** Per player per frame, from Actor._behave (state 'game'): where to go and how to look. */
  step(a, dt, P) {
    const x = this.extra.get(a);
    if (!x || this.done) { a.stop(); a.setState('idle'); a.idleFor = 0.5; return; }
    GAMES[this.kind].drive(this, a, dt, P);
    if (x.jumpT > 0) a.hopY = Math.max(a.hopY, Math.sin((x.jumpT / 0.5) * Math.PI) * a.hopHeight * 0.9); // (a happy bounce while it runs: no emote, which would stop it dead)
    if (x.camT > 0) { a.lookTarget = this.G.camera.position; a.lookTime = 0.2; } // (it looks at him)
  }

  /**
   * A finger touched a player. 'tap': every tap does the same first beat (it looks at him, a happy
   * bounce, stars, paid as a tap) and the game folds it in; returns true. 'pet' (a stroke): the
   * game ends for both, and the stroke goes on as always (returns false).
   */
  touched(a, how = 'tap') {
    const G = this.G;
    if (this.done) return false;
    if (how === 'pet') {
      // tug of war: a slow press on a player is how a toddler "helps" (UX review): for a second and a half it joins
      // like a tap (a heave its way); only a stroke that goes on ends the game, and then it is a stroke as always
      const y = (this.kind === 'tug' || this.kind === 'seesaw') && this.extra.get(a); // (on the seesaw: a big push)
      if (y) {
        if (this.t - (y.petLast ?? -9) > 0.4) y.petFrom = this.t;
        y.petLast = this.t;
        if (this.t - y.petFrom < 1.5) { this.touched(a, 'tap'); return true; }
      }
      this.end('pet'); return false;
    }
    const x = this.extra.get(a);
    if (!x) return false;
    G.fx.stars(a.centre(), 3);
    if (x.joinT > this.t - 0.8) return true; // (a palm or a mashing finger: one join per 0.8 s; the stars still come)
    x.joinT = this.t;
    x.camT = 1;
    a.data.needs.love = Math.min(1, a.data.needs.love + 0.06);
    if (this.kind === 'seesaw' && a.perch) { /* (in its tub: the push is the answer, no hop) */ } else if (a.speed > 0.4) x.jumpT = 0.5; else if (!a.emote) a.play('hop', true);
    a.reward('tap', 1, 60); // (joining pays exactly a tap: never more than touching an idle one, never less)
    this.joins++; this.log.push('join');
    GAMES[this.kind].touched(this, a);
    return true;
  }

  /** It is over: everybody let go, no matter where it was. */
  end(why) {
    if (this.done) return;
    this.done = true;
    this.log.push('end:' + why);
    const G = this.G, happy = why === 'done' || why === 'cap' || why === 'present' || why === 'held';
    for (const a of this.players) {
      const stay = a.state === 'game' && !a.removed;
      this.release(a);
      if (happy) a.data.needs.fun = Math.min(1, a.data.needs.fun + 0.1);
      else if (stay && (why === 'taken' || why === 'pet') && !G.night) { a.faceCamera(); a.play(pick(['cheer', 'hop'])); } // (the one left over: happy, and off it trots)
    }
  }
}

// ------------------------------------------------------------------ helpers
/** A small and a big one (a baby and a grown-up, or very different sizes): the big one only trots, mouth shut. */
const unequal = (a, b) => Math.abs(a.stage - b.stage) >= 2 || Math.max(a.radius, b.radius) / Math.min(a.radius, b.radius) > 1.7;
/** Its top speed in this game: a run, or a trot for the big one of an unequal pair. */
const topSpeed = (a) => a.walkSpeed * (a.trot ? 1 : 2);
/** Between the two of them, nose to tail, when they touch (personal space keeps the bodies this far apart). */
const touchDist = (a, b) => (a.sepR + a.sepOff + b.sepR + b.sepOff) * 1.05 + 0.3;
/** How high its head is, standing (whatever it does right now): the squabble's rule (care.js). */
const headY = (a) => a.model.built.bones[a.model.built.B.head].pos.y * a.model.scale;
/**
 * About the same size, for tug of war (#112 §4: never a giant and a little one, never one that looks like a hunt): at most
 * one stage apart, bodies at most 1.6× as long, heads at most 2.2× as high (a rope between two mouths at very different
 * heights would hang like a slide), and both plant-eaters or both hunters. A grown-up and a baby never do.
 */
export function similar(a, b) {
  const len = (x) => x.model.dims.length * x.model.scale, r = (p, q) => Math.max(p, q) / Math.max(0.05, Math.min(p, q));
  // (and both plant-eaters, or both hunters: a T. rex nose to nose with a Triceratops is the famous fight, not a game; UX review)
  const hunter = (x) => x.spec.diet !== 'plants';
  return hunter(a) === hunter(b) && Math.abs(a.stage - b.stage) <= 1 && r(len(a), len(b)) <= 1.6 && r(headY(a), headY(b)) <= 2.2;
}
/**
 * May a plant-eater and a hunter ride the seesaw together? Yes (owner, 21 December 2026: "it is not scary at all"); the other
 * games still pair the same kind of eater only.
 */
export const SEESAW_MIXED_EATERS = true;
/**
 * About the same size, for the seesaw: looser than `similar` (the tubs grow to fit, and the two sit 3–4 m apart): at most one
 * stage apart, bodies at most 2.2× as long, no rule for the heads; the same kind of eater unless SEESAW_MIXED_EATERS.
 */
export function seesawSimilar(a, b) {
  const len = (x) => x.model.dims.length * x.model.scale, r = (p, q) => Math.max(p, q) / Math.max(0.05, Math.min(p, q));
  const hunter = (x) => x.spec.diet !== 'plants';
  return (SEESAW_MIXED_EATERS || hunter(a) === hunter(b)) && Math.abs(a.stage - b.stage) <= 1 && r(len(a), len(b)) <= 2.2;
}
/** How far in front of its feet its mouth is (standing, along the way it faces). */
function mouthFwd(a) {
  const m = a.mouthPos(_u);
  return Math.max(0.15, (m.x - a.pos.x) * Math.sin(a.heading) + (m.z - a.pos.z) * Math.cos(a.heading));
}
/** Where a tug leans it (`lunge`) becomes where it stands, so nothing jumps back when the game lets go. */
function bakeLean(a) {
  if (!a.lunge || a.removed) { a.lunge = 0; return; }
  const l = a.lunge * a.lungeDist;
  a.pos.x += Math.sin(a.heading) * l; a.pos.z += Math.cos(a.heading) * l;
  a.game.world.clamp(a.pos, a.radius * 0.5);
  a.lunge = 0;
}

/**
 * Where a tug of war is played: the middle c (the rope's middle, or nearby), the line u it is pulled along (the way the
 * rope lies, else across the picture, so both are seen side by side) and where each stands, its mouth at its end. Both
 * spots inside the park and clear of solid things, and nothing solid between them. null: no room for a tug here.
 */
function tugLine(G, a, b, rope) {
  const W = G.world.bounds, fa = mouthFwd(a), fb = mouthFwd(b), cs = [rope.pos.clone()];
  const gap = TUG_GAP + 0.5 * (a.model.dims.headLen * a.model.scale + b.model.dims.headLen * b.model.scale);
  const home = new V3(0, 0, W.rz * 0.15);
  for (const k of [0.25, 0.5, 0.75, 1]) cs.push(rope.pos.clone().lerp(home, k));
  for (const c of cs) for (const u of [rope.dir.clone(), new V3(1, 0, 0), new V3(Math.cos(0.35), 0, Math.sin(0.35)), new V3(Math.cos(-0.35), 0, Math.sin(-0.35))]) {
    // (each takes the end on its own side: nobody walks round the other)
    const side = (x) => (x.pos.x - c.x) * u.x + (x.pos.z - c.z) * u.z, [A, Bb] = side(a) <= side(b) ? [a, b] : [b, a];
    const sa = c.clone().addScaledVector(u, -(gap / 2 + (A === a ? fa : fb))), sb = c.clone().addScaledVector(u, gap / 2 + (A === a ? fb : fa));
    let ok = true;
    for (const [s, x, k] of [[sa, A, -1], [sb, Bb, 1]]) {
      const back = s.clone().addScaledVector(u, k * x.sepOff); // (its hips, behind it: inside too)
      if (G.world.clamp(s.clone(), x.radius * 0.6).distanceTo(s) > 0.05 || G.world.clamp(back.clone(), x.radius * 0.5).distanceTo(back) > 0.3 || clearance(G, s, x.radius * 0.6) < 0) { ok = false; break; }
    }
    for (let i = 1; ok && i < 6; i++) if (clearance(G, sa.clone().lerp(sb, i / 6), 0.15) < 0) ok = false;
    if (ok) return { c, u, sa, sb, A, B: Bb };
  }
  return null;
}

/** Is p free of decorations, presents and the trampoline, with room r? */
function clearance(G, p, r) {
  let d = 1e9;
  for (const o of G.obstacles ?? []) d = Math.min(d, Math.hypot(p.x - o.pos.x, p.z - o.pos.z) - o.radius - r);
  for (const o of G.decor?.list ?? []) if (o.solid) d = Math.min(d, Math.hypot(p.x - o.pos.x, p.z - o.pos.z) - o.solid - r);
  for (const o of G.items.tramps) if (!o.gone) d = Math.min(d, Math.hypot(p.x - o.pos.x, p.z - o.pos.z) - o.radius - r);
  return d;
}

/**
 * The loop tag is run round: an ellipse in the front two thirds of the park (where they are seen
 * biggest), as big as fits and clear of solid things. null: no room for tag here.
 */
function loop(G, players) {
  const B = G.world.bounds, r = Math.max(...players.map((a) => a.radius)), m = r * 0.6 + 0.25;
  // a grid of centres, each shrunk until its ring fits (a small park with a nest in it has room only for a smaller
  // loop, a little to one side); the score likes a big loop, at the front, in the middle (~2 ms)
  const centres = [];
  for (let cz = 0.3; cz >= -0.05; cz -= 0.07) for (const cx of [0, -0.12, 0.12, -0.25, 0.25]) centres.push([cx, cz]);
  // (or round a nest, a rock, a tree standing in the middle: a chase round the tree)
  for (const d of G.decor?.list ?? []) if (d.solid && Math.abs(d.pos.x / B.rx) < 0.4 && Math.abs(d.pos.z / B.rz) < 0.5) centres.push([d.pos.x / B.rx, d.pos.z / B.rz]);
  let best = null;
  for (const [cx, cz] of centres) {
    const c = new V3(cx * B.rx, 0, cz * B.rz);
    for (let k = 1; k >= 0.4; k -= 0.1) {
      const ex = B.rx * 0.62 * k, ez = B.rz * 0.55 * k;
      if (Math.min(ex, ez) < 0.9) break;
      // (a nest or a rock on a few of the ring's points is all right: they swerve round it as they always do)
      let blocked = 0, inside = true;
      for (let i = 0; i < 16; i++) {
        const th = (i / 16) * TAU, p = new V3(c.x + Math.cos(th) * ex, 0, c.z + Math.sin(th) * ez);
        if (G.world.clamp(p.clone(), m).distanceTo(p) > 0.05) { inside = false; break; }
        if (clearance(G, p, r * 0.5) < 0.1) blocked++;
      }
      if (!inside || blocked > 3) continue;
      const s = Math.min(ex, 2.5) + Math.min(ez, 1.6) + cz - Math.abs(cx) * 0.5 - 0.4 * blocked;
      if (!best || s > best.s) best = { c, ex, ez, s };
      if (!blocked) break; // (smaller is never better than clear)
    }
  }
  return best;
}

/** Where on the loop (as an angle) a point is. */
const loopAng = (L, p) => Math.atan2((p.z - L.c.z) / L.ez, (p.x - L.c.x) / L.ex);
const loopAt = (L, th, out = new V3()) => out.set(L.c.x + Math.cos(th) * L.ex, 0, L.c.z + Math.sin(th) * L.ez);

/** The others step off the field (as in a squabble) and watch. g.inField(p): is p where they play? */
function clearField(g) {
  const G = g.G;
  for (const o of G.actors) {
    if (g.players.includes(o) || o.removed || o.asleep || o.busy || o.script || o.frozen || o.watching || o.food || G.wishes?.of(o) || !['idle', 'sit', 'walk'].includes(o.state)) continue; // (never one on its way to its food or with a wish)
    if (!g.inField(o.pos, o.radius) && !(o.target && g.inField(o.target, o.radius))) continue;
    let p = null;
    for (let i = 0; i < 8 && !p; i++) { const q = o._freeSpot(); if (!g.inField(q, o.radius)) p = q; }
    if (!p) continue; // (nowhere else to stand: personal space keeps them apart)
    o.goTo(p, { run: true, then: () => { o.setState('idle'); o.idleFor = rand(3, 5); } });
  }
}

/** Now and then: whoever wandered onto the field steps off, and the idle ones look at the game ("everybody is watching"). */
function watchers(g, at, dt) {
  if ((g.watchT = (g.watchT ?? 0) - dt) > 0) return;
  g.watchT = 1.5;
  clearField(g);
  for (const o of g.G.actors) if (!g.players.includes(o) && !o.removed && !o.asleep && !o.busy && (o.state === 'idle' || o.state === 'sit')) { o.lookTarget = at; o.lookTime = 2.5; }
}

// --------------------------------------------------------------------------- the games
const GAMES = {
  /**
   * Tag ("tikkertje"). invite (the one who runs first bows and boops the other: "you're it!") →
   * ready (it stamps, the other runs) → chase (round the loop; after 3–4.5 s the runner lets itself
   * be caught) → caught (a boop, stars, a giggle and a spin) → ready with the roles swapped … →
   * end (both flop down, pant, giggle, nuzzle, hearts). A baby and a grown-up: the baby is "it"
   * first, and the big one never runs and never opens its mouth (friends, never prey).
   */
  tag: {
    begin(g) {
      let [a, b] = g.players;
      g.loop = loop(g.G, g.players);
      if (!g.loop) return false;
      a.trot = b.trot = false;
      if (unequal(a, b)) { // the big one invites and runs first; the small one is "it" first
        if (a.radius < b.radius) [a, b] = [b, a];
        a.trot = true;
      }
      g.runner = a; g.it = b; g.its = [];
      g.rounds = g.opts.rounds ?? 3; g.round = 0;
      g.base = Math.min(topSpeed(a), topSpeed(b));
      return true;
    },
    after(g) {
      for (const a of g.players) a.jawShut = a.trot;
      const L = g.loop;
      g.inField = (p) => { const k = ((p.x - L.c.x) / L.ex) ** 2 + ((p.z - L.c.z) / L.ez) ** 2; return k > 0.3 && k < 1.9; };
      clearField(g);
      g.go('invite');
      // they meet halfway: both trot towards each other
      const { runner: a, it: b } = g, mid = a.pos.clone().lerp(b.pos, 0.5), dir = new V3(a.pos.x - b.pos.x, 0, a.pos.z - b.pos.z);
      if (dir.lengthSq() < 0.01) dir.set(1, 0, 0);
      dir.normalize();
      const d = touchDist(a, b) - 0.2;
      g.meetA = mid.clone().addScaledVector(dir, d / 2); g.meetB = mid.clone().addScaledVector(dir, -d / 2);
    },
    beat(g, dt) {
      const { runner: R, it: C } = g, G = g.G;
      watchers(g, R.pos, dt);
      switch (g.beat) {
        case 'invite': // "catch me!": the one who will run bows to the other, which hops ("yes!")
          if (g.n === 0 && ((R.distTo(g.meetA) < 0.5 && C.distTo(g.meetB) < 0.5) || g.bt > 6)) {
            g.n = 1; g.t0 = g.bt;
            R.facePoint(C.pos); C.facePoint(R.pos);
            R.play('playbow', true);
            C.play('hop', true); C.say('giggle', 0.2);
          } else if (g.n === 1 && g.bt - g.t0 > 1.4) g.go('boop');
          break;
        case 'boop': // a nose poke: "you're it!"
          if (g.n === 0) { g.n = 1; lungeAt(R, C); R.play('boop', true); }
          else if (g.n === 1 && g.bt > 0.35) { g.n = 2; contact(g, R, C); }
          else if (g.n === 2 && g.bt > 0.8) { g.its.push(C.id); startRound(g); }
          break;
        case 'ready': // it stamps on the spot ("ready … steady …"), the other is off
          if (g.bt > 1) { g.go('chase'); g.letT = rand(3, 4.5); g.dirSet = false; }
          break;
        case 'chase': {
          const d = R.distTo(C.pos);
          if (g.bt > Math.min(2.5, g.letT) && d < touchDist(R, C)) { g.go('caught'); break; } // (not at once: a chase is something to see)
          if (g.bt > 7 && !g.back) { g.back = true; } // (stuck somewhere: the runner turns round and trots back to it, so they meet)
          break;
        }
        case 'caught':
          if (g.n === 0) { g.n = 1; R.target = C.target = null; lungeAt(C, R); C.play('boop', true); }
          else if (g.n === 1 && g.bt > 0.35) { g.n = 2; contact(g, C, R); R.play('spin', true); }
          else if (g.n === 2 && g.bt > 1.1) {
            g.round++;
            [g.runner, g.it] = [C, R]; // (the one caught is "it" now)
            if (!g.its.includes(R.id)) g.its.push(R.id);
            if (g.round >= g.rounds) GAMES.tag.finish(g); else startRound(g);
          }
          break;
        case 'end': endBeat(g, G); break;
        default: break;
      }
    },
    drive(g, a, dt, P) {
      const { runner: R, it: C } = g, other = a === R ? C : R, x = g.extra.get(a), G = g.G, L = g.loop;
      const look = g.lookAt.get(a);
      a.run = !a.trot;
      P.tailWag = 1;
      switch (g.beat) {
        case 'invite':
          a.target = (a.target ?? new V3()).copy(a === R ? g.meetA : g.meetB); a.arriveR = 0.3; a.run = !a.trot && a.distTo(a.target) > 3;
          a.paceK = 1;
          a.lookTarget = other.bubbleAnchor(look); a.lookTime = 0.3;
          if (g.n >= 1) a.target = null;
          break;
        case 'boop': case 'caught':
          a.target = null; a.facePoint(other.pos);
          a.lookTarget = other.bubbleAnchor(look); a.lookTime = 0.3;
          P.lidL = 0.5;
          break;
        case 'ready': case 'chase':
          if (a === C) {
            if (g.beat === 'ready') { // the ballplay crouch-wiggle: "ready …"
              a.target = null; a.facePoint(R.pos);
              P.crouch = 0.6; P.wiggle = 0.6; P.tailLift = 0.8; P.lidL = 0.5;
            } else { // after it: at the runner's rump, arms up, eyes smiling, mouth shut
              const h = R.heading;
              a.target = (a.target ?? new V3()).set(R.pos.x - Math.sin(h) * R.sepOff, 0, R.pos.z - Math.cos(h) * R.sepOff);
              a.arriveR = 0; a.paceK = (g.base / topSpeed(a)) * (x.burstT > 0 ? 1.25 : 1);
              P.armWave = 0.6; P.lidL = 0.5; P.tailLift = 0.6;
              if ((x.dustT = (x.dustT ?? 0) - dt) < 0 && a.speed > 0.5) { // (little clouds of dust behind it: running fast)
                x.dustT = 0.35; const h = a.heading, back = a.sepR + a.sepOff;
                G.fx.puff(new V3(a.pos.x - Math.sin(h) * back, 0.08, a.pos.z - Math.cos(h) * back), 1, 0xe9dfc4, 0.2 + a.radius * 0.2);
              }
            }
            a.lookTarget = R.bubbleAnchor(look); a.lookTime = 0.3;
          } else { // round the loop, away from it, looking back over its shoulder, giggling
            const th = loopAng(L, a.pos), tc = loopAng(L, C.pos);
            if (!g.dirSet) { g.dir = angDiff(th, tc) >= 0 ? 1 : -1; g.dirSet = true; }
            if (g.back) a.target = (a.target ?? new V3()).copy(C.pos);
            else a.target = a._reachable(loopAt(L, th + g.dir * 0.87, a.target ?? new V3()), 'game');
            a.arriveR = 0.2;
            const let_ = g.beat === 'chase' && g.bt > g.letT;
            a.paceK = (g.base / topSpeed(a)) * (let_ ? 0.55 : 0.85) * (x.burstT > 0 ? 1.25 : 1);
            a.hopY = Math.abs(Math.sin(g.t * 9)) * a.hopHeight * 0.22; // (a bouncy run)
            P.tailLift = 0.8; P.lidL = 0.6;
            if (!a.jawShut) P.jaw = 0.3 + 0.2 * Math.sin(g.t * 20); // (giggling)
            a.lookTarget = C.bubbleAnchor(look); a.lookTime = 0.3;
            if (let_ && (x.giggleT = (x.giggleT ?? 0) - dt) < 0) { x.giggleT = 1.2; a.say('giggle'); }
          }
          break;
        case 'end': endPose(g, a, other, P); break;
        default: break;
      }
    },
    touched(g, a) {
      const { runner: R } = g;
      if (g.beat === 'end') { g.G.fx.hearts(a.bubbleAnchor(), 1); return; }
      g.rounds = Math.min(g.rounds + 1, 8); // (joining makes more game, not more stars)
      if (a === R && (g.beat === 'chase' || g.beat === 'ready')) { // he tagged it: it is "it" now, the other turns and runs
        g.extra.get(a).jumpT = 0; a.play('spin', true); a.say('giggle');
        [g.runner, g.it] = [g.it, a];
        if (!g.its.includes(a.id)) g.its.push(a.id);
        startRound(g);
      } else if (a !== R) { g.extra.get(a).burstT = 2; a.say('happy'); } // the chaser: a burst, "whee!"
    },
    finish(g) { g.go('end'); for (const a of g.players) a.target = null; },
  },

  /**
   * Follow the leader. call (the leader waves, the young ones hop and line up behind it) → walk
   * (one leg of a little route across the front of the park; each follower steps in its
   * footprints) → station (it stops, turns to him and does a move) → copy (each in turn does the
   * same move) … three times → end (a cheer all together, a nuzzle, hearts).
   */
  follow: {
    begin(g) {
      const G = g.G, B = G.world.bounds, [L] = g.players;
      g.lead = L; g.line = g.players.slice(1);
      g.stations = g.opts.stations ?? 3; g.done_ = 0; g.moves = [];
      // the route: three corners of a triangle across the front two thirds, each leg at least 2 m, the first
      // corner a good walk away from where the leader stands (turned round until it is)
      // (a small park, two small dinosaurs early on: 3.6 × 2.4 m, asks for less, so the first family plays too)
      // (the first turn that is far enough; else the turn whose first corner is farthest, if that is a walk at all:
      // a leader standing in the middle of a small park is never 2.5 m from the ring)
      // A big grown-up in a small park (an Ankylosaurus, 1.2 m round, in 4 × 2.7 m) never fitted that triangle: its
      // corners keep its own size plus 0.6 m from the fence, which squashed them together, and follow the leader never
      // started there (#118). Then a flatter, wider triangle closer to the fence, with shorter legs.
      g.route = null;
      for (const [kx, kz, edge, minLeg] of [[0.45, 0.36, 0.6, 2], [0.62, 0.3, 0.25, 1.3]]) {
        const c = new V3(0, 0, B.rz * 0.22), ex = B.rx * kx, ez = B.rz * kz, at = Math.atan2((L.pos.z - c.z) / ez, (L.pos.x - c.x) / ex);
        const corners = (th0) => [0, 1, 2].map((i) => L._reachable(G.world.clamp(loopAt({ c, ex, ez }, th0 + (i * TAU) / 3), L.radius + edge), 'game'));
        const leg = Math.min(minLeg, ex), first = Math.min(2.5, ex * 1.4);
        let far = null;
        for (let k = 4; k < 28 && !g.route; k++) {
          const r = corners(at + (k * Math.PI) / 12), d = L.distTo(r[0]);
          if (!r.every((p, i) => p.distanceTo(r[(i + 1) % 3]) >= leg)) continue;
          if (d >= first) g.route = r;
          else if (d >= 1.2 && (!far || d > far.d)) far = { r, d };
        }
        g.route ??= far?.r ?? null;
        if (g.route) break;
      }
      if (!g.route) return false; // (no room for a parade here)
      g.leg = 0;
      g.pace = Math.min(1, (Math.min(...g.line.map((f) => f.walkSpeed)) * 0.9) / L.walkSpeed);
      return true;
    },
    after(g) {
      const L = g.lead, G = g.G;
      // the line forms behind the leader, on the far side from the first corner
      const dir = new V3(g.route[0].x - L.pos.x, 0, g.route[0].z - L.pos.z);
      if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
      dir.normalize();
      g.crumbs = [];
      const back = g.line.reduce((s, f, i) => s + spacing(g, i), 0) + 1;
      for (let d = back; d > 0; d -= 0.25) g.crumbs.push(G.world.clamp(new V3(L.pos.x - dir.x * d, 0, L.pos.z - dir.z * d), L.radius * 0.6));
      g.crumbs.push(L.pos.clone());
      sumCrumbs(g);
      g.inField = (p) => g.route.some((q, i) => segDist(p, q, g.route[(i + 1) % 3]) < 1.5);
      clearField(g);
      L.facePoint(g.line[0].pos);
      g.go('call');
    },
    beat(g, dt) {
      const L = g.lead, G = g.G;
      watchers(g, L.pos, dt);
      // the breadcrumbs: where the leader has been, every quarter metre
      const last = g.crumbs[g.crumbs.length - 1];
      if (L.distTo(last) > 0.25) { g.crumbs.push(L.pos.clone()); sumCrumbs(g, true); if (g.crumbs.length > 400) { g.crumbs.splice(0, 100); sumCrumbs(g); } }
      switch (g.beat) {
        case 'call':
          if (g.n === 0) { g.n = 1; L.play('wave', true); g.line.forEach((f, i) => { f.facePoint(L.pos); f.play('hop', true); f.say('chirp', 0.2 + i * 0.15); }); }
          else if (g.n === 1 && (g.bt > 2.2 && g.line.every((f, i) => f.distTo(spot(g, i)) < 0.8) || g.bt > 6)) startLeg(g);
          break;
        case 'walk': {
          const d = L.distTo(g.route[g.leg % 3]);
          if (g.extra.get(L).waitT > 0) g.bestT = g.bt; // (waiting for one that hopped for him is not being stuck)
          if (d < g.best - 0.05) { g.best = d; g.bestT = g.bt; }
          if (d < 0.45 || g.bt - g.bestT > 1.5 || g.bt > 9) station(g); // (there, or stuck: the stop is here)
          break;
        }
        case 'station': // its move, while the young ones come up beside it, in a row facing him
          if (g.n === 0 && !L.emote && g.bt > 0.3) { g.n = 1; L.play(g.move, true); g.log.push('station:' + g.move); }
          else if (g.n === 1 && !L.emote && (g.line.every((f, i) => f.distTo(g.row[i]) < 0.5) || g.bt > 4)) g.go('copy');
          break;
        case 'copy': { // one after the other, the same move
          const n = g.line.length;
          if (g.n < n && g.bt > 0.35 + 0.5 * g.n) { const f = g.line[g.n]; f.faceCamera(); f.play(g.move, true); g.n++; }
          if (g.n >= n && g.bt > 0.5 * n + 1.4 && g.line.every((f) => !f.emote)) {
            g.done_++;
            if (g.done_ >= g.stations) GAMES.follow.finish(g); else startLeg(g);
          }
          break;
        }
        case 'end': endBeat(g, G); break;
        default: break;
      }
    },
    drive(g, a, dt, P) {
      const L = g.lead, x = g.extra.get(a), look = g.lookAt.get(a);
      P.tailWag = 0.9;
      if (a === L) {
        a.run = false;
        if (g.beat === 'walk' && x.waitT <= 0) { a.target = g.route[g.leg % 3]; a.arriveR = 0.3; a.paceK = g.pace; }
        else a.target = null;
        if (g.beat === 'walk' && x.waitT > 0) { a.lookTarget = g.waitFor?.pos ?? null; a.lookTime = 0.3; } // ("come on!")
        if (g.beat === 'end') endPose(g, a, g.line[0], P);
        return;
      }
      const i = g.line.indexOf(a), ahead = i > 0 ? g.line[i - 1] : L;
      if (g.beat === 'end') { endPose(g, a, L, P); return; }
      if (x.waitT > 0) { a.target = null; return; } // (it hopped for him: then it runs to catch up)
      const row = g.beat === 'station' || g.beat === 'copy', s = row ? g.row[i] : spot(g, i);
      a.target = (a.target ?? new V3()).copy(s); a.arriveR = 0.25;
      a.run = a.distTo(s) > 1.5; a.paceK = 1;
      a.lookTarget = (row ? L : ahead).bubbleAnchor(look); a.lookTime = 0.3;
      if (row && a.distTo(s) < 0.35) { a.target = null; if (!a.emote && g.beat === 'station') a.faceCamera(); } // (in its place in the row: watching the leader)
    },
    touched(g, a) {
      const L = g.lead;
      if (g.beat === 'end') { g.G.fx.hearts(a.bubbleAnchor(), 1); return; }
      if (a === L) { // he leads the parade: its next move now, and the line copies it
        if (g.beat === 'walk') { g.stations = Math.min(g.stations + 1, 6); station(g); }
      } else { // a follower: it hopped for him, then it runs to catch up; the leader looks back and waits
        g.stations = Math.min(g.stations + 1, 6);
        g.extra.get(a).waitT = 0.9;
        g.extra.get(L).waitT = 1.8; g.waitFor = a;
      }
    },
    finish(g) { g.go('end'); for (const a of g.players) a.target = null; },
  },

  /**
   * Tug of war (slice 2, with the tug rope of #107). grab (each comes to its end of the rope and takes it in its mouth) →
   * pull (to and fro: they lean back in turn, sliding a little, with little hops, dust and goofy growls; the red knot in
   * the middle wobbles between them) → last (one playful last tug, the other lurches with a hop) → end (both let go at the
   * same moment and tumble back onto their bottoms, giggle, then both stand up and cheer: nobody wins). Only two of about
   * the same size (`similar`). A tap on one: a big heave its way with a cheer, then the other heaves back (fair).
   */
  tug: {
    begin(g) {
      const G = g.G, rope = G.items.ropes?.[0], [a, b] = g.players;
      if (!rope || rope.gone || rope.phase !== 'lie' || rope.user || rope.solo || rope.claimedBy || !similar(a, b)) return false;
      const L = tugLine(G, a, b, rope);
      if (!L) return false;
      g.A = L.A; g.B = L.B; g.tl = L; g.rope = rope;
      g.s = 0; g.vs = 0; g.heaveAt = -9; g.heaveBy = null; g.lastBy = null; g.ph = rand(0, 6); g.grrT = 0.6;
      g.pullFor = g.opts.pull ?? rand(7, 9.5);
      return true;
    },
    after(g) {
      const { tl: L, rope } = g;
      // played a little way off (room by a fence): the rope hops there first, so it never stretches across the grass
      if (Math.hypot(rope.pos.x - L.c.x, rope.pos.z - L.c.z) > 0.3) { rope.drop(L.c, 0.01, L.u); g.G.audio.sfx('pop', { gain: 0.4 }); }
      rope.user = g; rope.idle = 0;
      // the field: the rope and both of them, nose to tail
      const p0 = L.sa.clone().addScaledVector(L.u, -2 * g.A.sepOff - g.A.sepR), p1 = L.sb.clone().addScaledVector(L.u, 2 * g.B.sepOff + g.B.sepR);
      g.inField = (p, r = 0) => segDist(p, p0, p1) < 1.1 + r; // (r: a big watcher stands its own size further off, UX review)
      clearField(g);
      for (const a of g.players) { a.trot = false; a.lungeDist = TUG_SHIFT; a.lunge = 0; }
      g.A.say('chirp'); g.B.say('chirp', 0.2);
      g.go('grab');
    },
    beat(g, dt) {
      const { A, B, rope } = g, G = g.G;
      if (!rope || rope.gone) { g.end('toy'); return; } // (tidied away: the night, another place)
      watchers(g, g.tl.c, dt);
      switch (g.beat) {
        case 'grab': // each comes to its end and takes it in its mouth
          for (const [i, a] of [[0, A], [1, B]]) {
            if (rope.hold[i]) continue;
            if ((a.distTo(i ? g.tl.sb : g.tl.sa) < 0.3 && a.speed < 0.4) || (g.bt > 6 && a.distTo(i ? g.tl.sb : g.tl.sa) < 1)) { rope.hold[i] = a; a.say('chirp'); g.log.push('grab'); }
          }
          if (g.n === 0 && rope.hold[0] && rope.hold[1]) { g.n = 1; g.t0 = g.bt; }
          else if (g.n === 1 && g.bt - g.t0 > 0.5) { g.go('pull'); tugPay(g); }
          else if (g.n === 0 && g.bt > 7) GAMES.tug.finish(g); // (one cannot get to its end: they sit down together instead, never stuck)
          break;
        case 'pull': { // to and fro; a tap is a heave that way, and then the other heaves back the same (fair)
          const t = g.bt + g.ph, ht = g.t - g.heaveAt, side = g.heaveBy === A ? -1 : 1;
          const heave = ht < 1.1 ? side * bump01(ht / 1.1) * 1.4 : ht < 2.2 ? -side * bump01((ht - 1.1) / 1.1) * 1.1 : 0;
          const want = Math.max(-1.5, Math.min(1.5, (0.6 * Math.sin(t * 1.7) + 0.35 * Math.sin(t * 2.9 + 1.3)) * (ht < 2.2 ? 0.3 : 1) + heave));
          const ds = (want - g.s) * Math.min(1, dt * 5);
          g.s += ds; g.vs = dt > 0 ? ds / dt : 0;
          rope.jig = Math.min(1, 0.45 + Math.abs(g.vs) * 0.35);
          if ((g.grrT -= dt) < 0) { g.grrT = rand(0.9, 1.4); (g.s < 0 ? A : B).say(Math.random() < 0.25 ? 'grr' : 'giggle'); } // (the one pulling: mostly giggles, now and then a goofy growl; never a fight)
          if (g.bt > g.pullFor && ht > 2.2) { g.lastBy = pick([A, B]); g.s0 = g.s; g.go('last'); }
          break;
        }
        case 'last': { // one playful last tug: the other lurches with a hop …
          const side = g.lastBy === A ? -1 : 1, u = Math.min(1, g.bt / 0.45);
          g.s = g.s0 + (side * 1.6 - g.s0) * u * u; rope.jig = 1;
          if (g.n === 0) { g.n = 1; g.lastBy.say('happy'); (g.lastBy === A ? B : A).play('hop', true); G.audio.sfx('boing'); }
          if (g.bt > 0.55) GAMES.tug.finish(g);
          break;
        }
        case 'end': // … both let go at the same moment and tumble back onto their bottoms, giggle, then both cheer: nobody wins
          if (g.n === 0) {
            g.n = 1;
            rope.letGo();
            for (const a of g.players) G.fx.puff(new V3(a.pos.x, 0.1, a.pos.z), 4, 0xe9dfc4, 0.5 + a.radius * 0.3);
            G.audio.sfx('plop'); G.audio.sfx('plop', { delay: 0.12 });
            A.say('happy'); B.say('happy', 0.15);
            g.log.push('tumble');
          } else if (g.n === 1 && g.bt > 1.0) {
            g.n = 2;
            for (const a of g.players) a.play('giggle', true);
          } else if (g.n === 2 && g.bt > 2.4) {
            g.n = 3;
            for (const a of g.players) { a.faceCamera(); a.play('cheer', true); }
            G.fx.hearts(A.centre(_v).lerp(B.centre(_w), 0.5).setY(Math.min(A.bubbleAnchor(_u).y, B.bubbleAnchor(_w).y)), 4);
          } else if (g.n === 3 && g.bt > 3.9) g.end(g.why ?? 'done');
          break;
        default: break;
      }
    },
    drive(g, a, dt, P) {
      const { A, B, tl: L, rope } = g, i = a === A ? 0 : 1, k = i ? -1 : 1, other = i ? A : B, x = g.extra.get(a), look = g.lookAt.get(a);
      const face = Math.atan2(L.u.x * k, L.u.z * k); // (A faces along the line, B back along it: towards each other)
      a.run = false; P.tailWag = 1;
      switch (g.beat) {
        case 'grab': {
          const s = i ? L.sb : L.sa;
          if (!rope.hold[i]) { // to its end, looking at it
            const d = a.distTo(s);
            if (d > 0.25) { a.target = (a.target ?? new V3()).copy(s); a.arriveR = 0.1; a.run = d > 2.5; } else { a.target = null; a.faceTo = face; }
            a.paceK = 1;
            a.lookTarget = look.copy(rope.E[i]); a.lookTime = 0.3;
          } else { // got it: "come on, take the other end!"
            a.target = null; a.faceTo = face;
            P.jaw = 0.12; P.lidL = 0.1; P.crouch = 0.2; P.tailLift = 0.6; P.tailWag = 0.8; // (wide happy eyes, a wagging tail: a game, not a fight)
            a.lookTarget = other.bubbleAnchor(look); a.lookTime = 0.3;
          }
          break;
        }
        case 'pull': case 'last': {
          a.target = null; a.faceTo = face;
          a.lungeDist = TUG_SHIFT; a.lunge = k * g.s; // (both slide the same way along the line: one leans back, the other is pulled)
          const mine = Math.max(0, -k * g.s); // (its side is winning right now: it leans back and digs in)
          P.jaw = 0.12; P.lidL = 0.1; P.tailLift = 0.8; P.tailWag = 0.8;
          P.crouch = 0.2 + 0.3 * mine; P.bodyPitch = 0.04 + 0.12 * mine;
          P.shake = 0.18 * Math.max(0, Math.sin(g.t * 3.1 + i * 2)); // (a puppy's head shake on the rope)
          a.hopY = Math.abs(Math.sin(g.t * 9 + i * 1.3)) * a.hopHeight * (0.05 + 0.12 * mine); // (little hops)
          a.lookTarget = other.mouthPos(look); a.lookTime = 0.3; // (eyes on the other end: the taller one looks down)
          if (mine > 0.45 && (x.dustT = (x.dustT ?? 0) - dt) < 0) { // dust from its back feet as it digs in
            x.dustT = 0.45; const h = a.heading, back = a.sepR + a.sepOff;
            g.G.fx.puff(new V3(a.pos.x - Math.sin(h) * back, 0.08, a.pos.z - Math.cos(h) * back), 1, 0xe9dfc4, 0.2 + a.radius * 0.2);
          }
          break;
        }
        case 'end':
          a.target = null; a.lunge = 0;
          if (g.n >= 1 && g.bt < 0.35) { const v = (1 - g.bt / 0.35) * 1.6 * dt; a.pos.x -= Math.sin(a.heading) * v; a.pos.z -= Math.cos(a.heading) * v; } // (it slides back onto its bottom)
          P.sit = g.n < 3 ? 1 : 0; P.lidL = 0.7;
          if (g.n >= 1 && g.bt < 0.3) P.squash = -0.1; // (bump!)
          if (g.n < 3 && !a.emote) P.jaw = 0.3 + 0.2 * Math.sin(g.t * 9 + i); // (laughing)
          a.lookTarget = other.bubbleAnchor(look); a.lookTime = 0.3;
          break;
        default: break;
      }
    },
    touched(g, a) {
      const G = g.G;
      if (g.beat === 'end') { G.fx.hearts(a.bubbleAnchor(), 1); return; }
      g.pullFor = Math.min(g.pullFor + 4, 45); // (joining makes more game, not more stars)
      if (g.beat !== 'pull') return;
      g.heaveBy = a; g.heaveAt = g.t; // a big heave its way, with a cheer
      a.say('happy'); G.audio.sfx('boing');
      const h = a.heading, back = a.sepR + a.sepOff;
      G.fx.puff(new V3(a.pos.x - Math.sin(h) * back, 0.08, a.pos.z - Math.cos(h) * back), 3, 0xe9dfc4, 0.3 + a.radius * 0.2);
      g.log.push('heave');
    },
    finish(g) { for (const a of g.players) { bakeLean(a); a.target = null; } g.go('end'); },
  },
  /**
   * Pass, with the big bouncy ball. come (both trot to the ball; once it lies still the one nearer takes it) → line (it
   * gets behind the ball facing the other, which waits on its spot, ready) → bump (a nose bump, a head butt, the dome's
   * bonk, the long neck reaching down: off it bounces) → roll (the other stops it with its nose, a little hop: now it is its
   * turn) … → end (both cheer, hearts). A grown-up and a baby may play together: the big one only trots, mouth shut. His
   * flick keeps it going (back to come: whoever is nearer gets it); a tap on a player joins (paid as a tap: more passes).
   */
  pass: {
    begin(g) {
      const b = g.G.items.bigballs?.[0], [a, c] = g.players;
      if (!b || b.gone || b.user || b.claimedBy) return false;
      g.ball = b;
      a.trot = c.trot = false;
      if (unequal(a, c)) (a.radius >= c.radius ? a : c).trot = true;
      g.want = g.opts.passes ?? 4 + Math.floor(Math.random() * 3);
      g.passes = 0; g.kicker = null; g.recv = null; g.spot = new V3(); g.meet = new V3(); g.to = new V3(1, 0, 0); g.ready = false;
      return true;
    },
    after(g) {
      const b = g.ball;
      b.user = g; b.idle = 0; b.wantPlay = null;
      for (const a of g.players) { a.jawShut = a.trot; a.lungeDist = 0.25; a.lunge = 0; }
      g.inField = (p, r = 0) => Math.hypot(p.x - g.ball.pos.x, p.z - g.ball.pos.z) < 2.4 + r; // (round the ball, wherever it rolls)
      clearField(g);
      g.players[0].say('chirp'); g.players[1].say('chirp', 0.2);
      g.go('come');
    },
    beat(g, dt) {
      const b = g.ball, G = g.G;
      if (!b || b.gone) { g.end('toy'); return; } // (tidied away: the night, another place)
      watchers(g, b.pos, dt);
      const [A, B] = g.players;
      switch (g.beat) {
        case 'come': // both to the ball; once it lies still the one nearer has it
          if ((b.still && g.bt > 0.5) || g.bt > 8) passTurn(g, A.distTo(b.pos) <= B.distTo(b.pos) ? A : B);
          break;
        case 'line': { // the kicker gets to the ball and turns to the other one (drive); then the bump. At the ball it never takes
          // more than 0.8 s (no walking round it: UX review); one that cannot get to the ball at all ends the game kindly
          const K = g.kicker;
          if (g.atBall) g.nearT += dt; // (time at the ball, added up: turning can swing its nose off and on the ball)
          if ((g.ready || g.nearT > 0.8) && (g.there || g.bt > 3)) { g.go('bump'); K.target = null; } // (the other one at its spot first: the ball goes a good way)
          else if (g.bt > 9) GAMES.pass.finish(g);
          break;
        }
        case 'bump': {
          const K = g.kicker, R = g.recv;
          if (g.n === 0 && g.bt > BUMP_HIT) { // off it bounces, to the other one
            g.n = 1;
            const to = _u.set(R.pos.x - b.pos.x, 0, R.pos.z - b.pos.z), D = to.length() || 1;
            to.divideScalar(D);
            // a lofted bump (up to ~0.7 m, one big bounce), and it rolls on to where the other one steps forward to meet it
            b.roll(to.x, to.z, G.items.bigSpeed(Math.max(0.8, D - R.reach - b.radius * 0.5 - PASS_STEP * 0.8), PASS_UP), PASS_UP);
            g.meet.set(R.pos.x - to.x * PASS_STEP, 0, R.pos.z - to.z * PASS_STEP); G.world.clamp(g.meet, R.radius * 0.6);
            const style = bumpStyle(K);
            G.audio.sfx(style === 'head' || style === 'dome' ? 'bonk' : 'boop', { gain: 0.7 });
            G.audio.sfx('bigboing', { gain: 0.6, delay: 0.05 });
            G.fx.stars(_v.copy(b.pos).addScaledVector(to, -b.radius * 0.8), 3);
            K.say(Math.random() < 0.5 ? 'giggle' : 'happy');
            g.passes++; g.log.push('pass');
            if (g.passes === 1) passPay(g);
          } else if (g.n === 1 && g.bt > BUMP_HIT + 0.4) g.go('roll');
          break;
        }
        case 'roll': { // the other stops it with its nose (or it stops by itself): its turn now
          const R = g.recv, x = g.extra.get(R);
          const at = g.bt > 0.3 && (noseAt(R, b, 0.3) || Math.hypot(R.pos.x - b.pos.x, R.pos.z - b.pos.z) < R.sepR + b.radius + 0.1);
          if (at || g.bt > 7) {
            if (at) { b.vel.x *= 0.15; b.vel.z *= 0.15; x.jumpT = 0.5; G.fx.hearts(R.bubbleAnchor(_w), 1); R.say('happy'); g.log.push('catch'); }
            if (g.passes >= g.want) GAMES.pass.finish(g);
            else passTurn(g, at ? R : (A.distTo(b.pos) <= B.distTo(b.pos) ? A : B));
          }
          break;
        }
        case 'end': // both cheer, hearts between them
          if (g.n === 0) {
            g.n = 1;
            for (const a of g.players) { a.target = null; a.faceCamera(); a.play('cheer', true); }
            G.fx.hearts(A.centre(_v).lerp(B.centre(_w), 0.5).setY(Math.min(A.bubbleAnchor(_u).y, B.bubbleAnchor(_w).y)), 4);
          } else if (g.n === 1 && g.bt > 2.6) g.end(g.why ?? 'done');
          break;
        default: break;
      }
    },
    drive(g, a, dt, P) {
      const b = g.ball, look = g.lookAt.get(a);
      P.tailWag = 1;
      a.lookTarget = look.copy(b.pos); a.lookTime = 0.3;
      if (g.beat !== 'bump' || a !== g.kicker) a.lunge = (a.lunge ?? 0) * Math.exp(-dt * 8);
      const walk = (p, near) => { const d = a.distTo(p); if (d > near) { a.target = (a.target ?? new V3()).copy(p); a.arriveR = near * 0.6; a.run = !a.trot && d > 1.8; return false; } a.target = null; return true; };
      switch (g.beat) {
        case 'come': // to the ball (it may still be bouncing)
          if (walk(b.pos, a.reach + b.radius + 0.7)) a.facePoint(b.pos);
          break;
        case 'line': case 'bump':
          if (a === g.kicker) {
            if (g.beat === 'line') {
              const to = g.to.set(g.recv.pos.x - b.pos.x, 0, g.recv.pos.z - b.pos.z);
              if (to.lengthSq() < 1e-4) to.set(1, 0, 0);
              to.normalize();
              g.atBall = noseAt(a, b, g.atBall ? 1.4 : 0.9); // (once there it stays there while it turns: no flapping between walking and turning)
              if (g.atBall) { // at the ball: it only turns to the other one (never walks round the ball)
                a.target = null;
                const face = Math.atan2(g.recv.pos.x - a.pos.x, g.recv.pos.z - a.pos.z);
                a.faceTo = face;
                if (Math.abs(Math.atan2(Math.sin(face - a.heading), Math.cos(face - a.heading))) < 0.45) g.ready = true;
              } else if (g.bt < 2.5) { if (lineUp(a, behind(a, b, to, _v), to, 0.4, true, b) && noseAt(a, b, 0.75)) g.ready = true; }
              else if (walk(b.pos, a.reach * 0.6 + b.radius * 0.6)) a.facePoint(b.pos); // (its spot behind the ball cannot be got to, by the fence or somebody in the way: straight to the ball, and it turns there)
              if (a.trot) a.run = false;
            } else { a.target = null; bumpPose(a, g.bt, P); }
          } else if (walk(g.spot, 0.35)) { g.there = true; a.facePoint(b.pos); P.crouch = 0.25; P.tailLift = 0.7; P.wiggle = 0.3; } // ready for it
          break;
        case 'roll':
          if (a === g.recv) { // it steps forward to meet the ball (and goes to one that stops short)
            const sp = Math.hypot(b.vel.x, b.vel.z);
            if (sp < 0.6 || a.distTo(b.pos) < a.reach + b.radius + 0.5) walk(b.pos, a.reach * 0.6 + b.radius * 0.6);
            else { if (walk(g.meet, 0.25)) a.facePoint(b.pos); else a.run = false; P.crouch = 0.2; }
          } else { a.target = null; a.facePoint(b.pos); }
          break;
        case 'end':
          a.target = null; P.lidL = 0.6; P.jaw = a.jawShut ? 0 : 0.3;
          break;
        default: break;
      }
    },
    touched(g, a) {
      if (g.beat === 'end') { g.G.fx.hearts(a.bubbleAnchor(), 1); return; }
      g.want = Math.min(g.want + 1, 10); // (joining makes more game, not more stars)
    },
    flicked(g) { // his flick: the ball bounces off, and whoever is nearer gets it when it comes down (the game goes on)
      if (g.beat === 'end') return;
      for (const a of g.players) a.target = null;
      g.kicker = g.recv = null; g.ready = false;
      g.log.push('flick'); g.go('come');
    },
    finish(g) { for (const a of g.players) a.target = null; g.go('end'); },
  },

  /**
   * The seesaw (world/seesaw.js). come (each to the front of its tub; the one at the low end hops in first, then the other,
   * and its weight brings its end down: the first ride) → ride (the one at the bottom waits a moment, squashes and pushes
   * off: up goes the other with a giggle, down it comes with a thump; four to six rides) → level (balanced in the middle,
   * both up, giggling) → end (both hop off forward, cheer, hearts). One alone (min 1): it sits at the low end and waits for
   * him (wait): his tap on the seesaw pushes the empty end down and up it goes, "wheee", and back (push). A tap on a rider
   * is a big push (paid as a tap); a ride he caused pays once (seesawPay), one they start by themselves nothing.
   */
  seesaw: {
    min: 1,
    begin(g) {
      const G = g.G, s = G.items.seesaws?.[0], P = g.players;
      if (!s || s.gone || !s.landed || s.user || P.length > 2 || s.ride.some(Boolean)) return false;
      if (P.length === 2 && !seesawSimilar(P[0], P[1])) return false;
      const sides = s.ready(P); // (the tubs grow to fit them, and it hops to where there is room)
      if (!sides) return false;
      g.ss = s; g.sides = new Map(P.map((a, k) => [a, sides[k]]));
      g.solo = P.length === 1; g.rides = 0; g.pushes = 0; g.want = g.opts.rides ?? 4 + Math.floor(Math.random() * 3);
      g.dwell = rand(0.45, 0.75); g.upAt = null; g.upFor = 0.7;
      return true;
    },
    after(g) {
      const s = g.ss;
      s.user = g; s.idle = 0; s.wantPlay = null; s.waitT = 0;
      s.onLand = (i) => GAMES.seesaw.landed(g, i);
      g.inField = (p, r = 0) => s.near(p, 1 + r) || s.inView(p, r); // (and nobody stands between him and it)
      clearField(g);
      for (const a of g.players) { a.trot = false; a.lunge = 0; }
      g.players[0].say('chirp'); g.players[1]?.say('chirp', 0.2);
      g.go('come');
    },
    /** End i came down (Seesaw._landed): a ride. Alone, a ride is the rider coming back down. */
    landed(g, i) {
      if (g.done || (g.beat !== 'ride' && g.beat !== 'wait' && g.beat !== 'come')) return;
      if (g.solo && i !== g.sides.get(g.players[0])) return;
      g.rides++; g.log.push('ride');
      if (!g.solo && g.rides === 1) seesawPay(g); // (a pair he brought: the first ride pays)
    },
    beat(g, dt) {
      const s = g.ss, G = g.G, P = g.players;
      if (!s || s.gone) { g.end('toy'); return; } // (tidied away: the night, another place, home)
      watchers(g, s.pos, dt);
      switch (g.beat) {
        case 'come': { // each to the front of its tub; the one at the low end gets in first
          for (const a of P) {
            const i = g.sides.get(a);
            if (s.ride[i]?.a === a) continue;
            const other = P.find((o) => o !== a);
            const turn = g.solo || i === s.lowSide() || (other && s.seated(other));
            const d = a.distTo(s.spotFor(i, a)); // (or right by its tub, on its outer side: in it hops, never across the plank)
            if (turn && s.landed && !s.moving && (d < 0.35 || s.byTub(i, a) || (g.bt > 6 && d < 1.6))) { s.board(a, i); g.log.push('on'); }
          }
          if (P.every((a) => s.seated(a))) {
            if (g.solo) { g.go('wait'); if (g.queued) { g.queued = false; GAMES.seesaw.push(g, false); } }
            else { s.swingTo(1 - s.lowSide()); G.audio.sfx('whee', { gain: 0.5 }); g.go('ride'); } // (the second one is in: down comes its end, up goes the first)
          } else if (g.bt > 10) GAMES.seesaw.finish(g); // (one cannot get to its tub: never stuck)
          break;
        }
        case 'ride': // the one at the bottom waits a moment, squashes and pushes off
          if (s.moving) break;
          if (g.rides >= g.want) { s.level(1); G.audio.sfx('wobble'); g.go('level'); break; }
          if (s.restT > g.dwell) { g.dwell = rand(0.45, 0.8); s.pushOff(); }
          break;
        case 'level': // balanced in the middle, both up in the air: a giggle each
          if (g.n === 0 && g.bt > 0.5) { g.n = 1; for (const a of P) a.say('giggle', rand(0, 0.3)); }
          if (g.bt > 1.9) GAMES.seesaw.finish(g);
          break;
        case 'wait': { // one alone: he is the other rider. Up there a moment ("wheee"), then back down it comes
          const i = g.sides.get(P[0]), a = P[0];
          if (!s.moving && s.lowSide() !== i) { // up: it stays up a moment, then its weight brings it down
            if (g.upAt == null) { g.upAt = g.t; a.say('giggle'); G.fx.stars(a.bubbleAnchor(_v), 2); }
            if (g.t - g.upAt > g.upFor) { s.swingTo(i); g.upAt = null; }
          }
          // nothing from him for a while: the hand shows where (the first few times), then it hops off happy
          if (!g.pushes && !g.hinted && g.bt > 3 && (G.save.tips.seesaw ?? 0) < 3) { g.hinted = true; g.hintAt = g.t; G._tip?.('seesaw'); G.coach?.offer('seesaw', { key: 'seesaw', at: { world: () => (G.together.game === g ? s.tubAt(1 - i, new THREE.Vector3()) : null) }, secs: 2.4, prio: 50, ttl: 1.5 }); }
          // while it waits at the bottom the empty end gives a little bob now and then: "push me" (a hint that never runs out)
          if (!s.moving && s.lowSide() === i && g.t - (g.bobAt ?? g.t - 1.5) > 2.5) { g.bobAt = g.t; s.wob = Math.max(s.wob, 0.6); }
          if (!s.moving && s.lowSide() === i && (g.pushes ? g.t - g.lastPush > 7 : g.bt > 10)) GAMES.seesaw.finish(g);
          break;
        }
        case 'end':
          if (g.n === 0) {
            g.n = 1;
            for (const a of P) s.unboard(a); // (off they hop, forward onto the grass)
            if (!s.moving && Math.abs(s.e) < 0.99) s.swingTo(s.e >= 0 ? 0 : 1, 0.9); // (empty, it tips onto one end again)
          } else if (g.n === 1 && g.bt > 0.7) {
            g.n = 2;
            for (const a of P) { a.faceCamera(); a.play('cheer', true); }
            if (P.length === 2) G.fx.hearts(P[0].centre(_v).lerp(P[1].centre(_w), 0.5).setY(Math.min(P[0].bubbleAnchor(_u).y, P[1].bubbleAnchor(_w).y)), 4);
            else G.fx.hearts(P[0].bubbleAnchor(_v), 2);
          } else if (g.n === 2 && g.bt > 2.8) g.end(g.why ?? 'done');
          break;
        default: break;
      }
    },
    drive(g, a, dt, P) {
      const s = g.ss, i = g.sides.get(a), look = g.lookAt.get(a);
      a.run = false; P.tailWag = 1;
      if (s.ride[i]?.a === a) { // in its tub (or hopping in)
        a.target = null; a.faceTo = null;
        s.riderPose(a, i, P);
        if (g.solo && g.beat === 'wait' && !s.moving && s.lowSide() === i && Math.sin(g.t * 1.4) > 0.3) { a.lookTarget = look.copy(s.tubAt(1 - i, _x)); a.lookTime = 0.3; P.wiggle = 0.35; } // (waiting for him: a look at the empty end, and back at him)
        return;
      }
      switch (g.beat) {
        case 'come': {
          const spot = s.approach(i, a, g.spotV ??= new V3()), d = a.distTo(spot); // (the front of its tub; from behind or between the tubs, round its far end first)
          if (d > 0.3) { a.target = (a.target ?? new V3()).copy(spot); a.arriveR = 0.15; a.run = d > 2.5; }
          else { a.target = null; a.facePoint(s.tubAt(i, _x)); P.crouch = 0.25; P.wiggle = 0.4; P.tailLift = 0.7; } // (ready to hop in)
          a.paceK = 1;
          a.lookTarget = look.copy(s.tubAt(i, _x)); a.lookTime = 0.3;
          break;
        }
        case 'end': a.target = null; P.lidL = 0.6; P.jaw = a.jawShut ? 0 : 0.3; break;
        default: a.target = null; break;
      }
    },
    /** His push (a tap on the seesaw; big: a tap on the rider). */
    push(g, big) {
      const s = g.ss, G = g.G;
      if (g.done || g.beat === 'end' || g.beat === 'level') return;
      if (!g.solo) { if (g.beat === 'ride' && !s.moving) s.pushOff(big); return; } // (a pair: the one at the bottom pushes off now)
      if (g.beat === 'come') { g.queued = true; return; } // (not in yet: it goes up as soon as it sits)
      const a = g.players[0], i = g.sides.get(a);
      g.pushes++; g.lastPush = g.t; g.log.push('push');
      if (g.hintAt != null && g.t - g.hintAt < 2.4) { G.coach?.hide('seesaw'); g.hintAt = null; } // (he got it: the hand goes, it would point at empty grass)
      G.items._byChild(s);
      if (s.lowSide() === i && !s.moving) { // the empty end goes down: up goes the rider
        s.pushAt[1 - i] = G.time; s.bigPop = big;
        s.swingTo(1 - i, 0.65); g.upAt = null; g.upFor = big ? 1.3 : 0.8;
        G.audio.sfx('whee', { gain: big ? 0.8 : 0.6 }); a.say('happy');
        seesawPay(g);
      } else g.upFor = Math.min((g.upFor ?? 0.8) + 0.35, 2.5); // (on its way up, or up there: more taps keep it up a little longer)
    },
    touched(g, a) {
      if (g.beat === 'end') { g.G.fx.hearts(a.bubbleAnchor(), 1); return; }
      g.want = Math.min(g.want + 1, 10); // (joining makes more game, not more stars)
      GAMES.seesaw.push(g, true);
    },
    finish(g) { for (const a of g.players) a.target = null; g.go('end'); },
  },
};

// tag ----------------------------------------------------------------------
/** A new round: "it" stamps on the spot, the runner is off. */
function startRound(g) {
  const { runner: R, it: C } = g;
  g.back = false; g.dirSet = false;
  R.say('giggle'); C.facePoint(R.pos);
  g.go('ready');
}

/** How far it leans in for a boop, so the noses really meet. */
function lungeAt(a, b) {
  const gap = a.distTo(b.pos) - a.model.dims.front * a.model.scale - b.model.dims.front * b.model.scale * 0.5;
  a.lungeDist = Math.min(a.reach * 0.8, Math.max(0.1, gap * 0.6 + 0.05));
}

/** The moment a boop lands: stars between them, the boop sound, both giggle. */
function contact(g, a, b) {
  const G = g.G, p = a.mouthPos(_v).lerp(b.centre(_w), 0.5);
  G.fx.stars(p, 4);
  G.audio.sfx('boop');
  a.say('giggle'); b.say('giggle', 0.15);
  g.log.push('tag');
}

// follow -------------------------------------------------------------------
/** The room each one needs in the line behind the one ahead of it. */
function spacing(g, i) {
  const a = i > 0 ? g.line[i - 1] : g.lead, b = g.line[i];
  return (a.sepR + a.sepOff + b.sepR + b.sepOff) * 1.1;
}

/** Path lengths along the breadcrumbs (only the newest one when add). */
function sumCrumbs(g, add = false) {
  const C = g.crumbs;
  for (let i = add ? C.length - 1 : 0; i < C.length; i++) C[i].d = i ? C[i - 1].d + C[i].distanceTo(C[i - 1]) : 0;
}

/** Follower i's spot: on the leader's path, as far back along it as everybody ahead of it needs. */
function spot(g, i) {
  const C = g.crumbs, L = g.lead, last = C[C.length - 1];
  let want = last.d + L.distTo(last);
  for (let k = 0; k <= i; k++) want -= spacing(g, k);
  if (want <= 0) return C[0];
  if (want >= last.d) return last;
  let lo = 0, hi = C.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (C[m].d < want) lo = m; else hi = m; }
  const u = (want - C[lo].d) / Math.max(1e-6, C[hi].d - C[lo].d);
  return (g._spot ??= new V3()).copy(C[lo]).lerp(C[hi], u);
}

function startLeg(g) {
  if (g.beat === 'station' || g.beat === 'copy') g.leg++;
  g.best = 1e9; g.bestT = 0;
  g.go('walk');
}

/** The leader stops, turns three-quarters to him and does a move (never the same one twice in a game). */
function station(g) {
  const L = g.lead, cam = g.G.camera.position;
  const left = MOVES.filter((m) => !g.moves.includes(m));
  g.move = pick(left.length ? left : MOVES); g.moves.push(g.move);
  L.target = null;
  // it turns three-quarters to him, its head towards where it goes next; the young ones come up in a row beside it
  const dx = L.pos.x - cam.x, dz = L.pos.z - cam.z, dl = Math.hypot(dx, dz) || 1, rx = -dz / dl, rz = dx / dl;
  const next = g.route[(g.leg + 1) % 3], head = (next.x - L.pos.x) * rx + (next.z - L.pos.z) * rz >= 0 ? 1 : -1;
  L.faceTo = Math.atan2(cam.x - L.pos.x, cam.z - L.pos.z) + head * 0.5;
  // where the row goes: behind it on the next leg, and not past it on the way it came (they walked in behind it, so
  // they never walk round it). Across the picture if that is so (nobody hides behind anybody), else bent into the
  // corner, between the two legs (also when the fence pushes the row in)
  let ux = next.x - L.pos.x, uz = next.z - L.pos.z; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
  const vx = Math.sin(L.heading), vz = Math.cos(L.heading); // (the way it came)
  const sides = [[-rx * head, -rz * head], [-rx * head - ux - vx, -rz * head - uz - vz], [-ux - vx, -uz - vz], [-ux, -uz]]
    .map(([x, z]) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
  const rowAt = ([sx, sz]) => {
    let off = L.sepR + L.sepOff + 0.3;
    return g.line.map((f) => {
      off += f.radius;
      const p = new V3(L.pos.x + sx * off - (dx / dl) * 0.3, 0, L.pos.z + sz * off - (dz / dl) * 0.3);
      off += f.radius + 0.35;
      return f._reachable(g.G.world.clamp(p, f.radius + 0.3), 'game');
    });
  };
  const worst = (row, ax, az) => Math.max(...row.map((p) => (p.x - L.pos.x) * ax + (p.z - L.pos.z) * az));
  g.row = null;
  let bestS = Infinity;
  for (const side of sides) {
    const row = rowAt(side), a = worst(row, ux, uz), b = worst(row, vx, vz);
    if (a < -0.3 && b < 0.3) { g.row = row; break; }
    const sc = Math.max(a + 0.3, 0) + Math.max(b - 0.3, 0);
    if (sc < bestS) { bestS = sc; g.row = row; }
  }
  g.go('station');
}

/** Distance from p to the segment q–r (on the ground). */
function segDist(p, q, r) {
  const ex = r.x - q.x, ez = r.z - q.z, l = ex * ex + ez * ez || 1;
  const u = Math.max(0, Math.min(1, ((p.x - q.x) * ex + (p.z - q.z) * ez) / l));
  return Math.hypot(p.x - q.x - ex * u, p.z - q.z - ez * u);
}

// tug ----------------------------------------------------------------------
const bump01 = (u) => Math.sin(Math.PI * Math.min(1, Math.max(0, u)));

/**
 * A tug he started (he brought the rope or tapped it, in the last 30 s) pays once, as the kite does, the moment both have
 * the rope: one play star through the free-play clock, to the first of the two not on its cool-down. One they started
 * by themselves pays nothing (watching is not progress).
 */
function tugPay(g) {
  const G = g.G, r = g.rope;
  if (!r.byChild || G.time - r.byAt > 30) return;
  r.byChild = false;
  for (const a of [g.A, g.B]) if (!G.wishes.did(a, 'play', 'tugrope') && a.reward('play', 1, 36)) { g.log.push('paid'); break; }
}

// pass ---------------------------------------------------------------------
/** When in the bump the ball goes (seconds): a little wind-up first, so it reads as a push. */
const BUMP_HIT = 0.42;
/** How this one bumps the big ball: the dome's bonk (Pachycephalosaurus), the long neck reaching down (Brachiosaurus), a head butt (on two legs), a nose bump (on four). */
function bumpStyle(a) { return a.spec.ballBonk ? 'dome' : a.data.sp === 'brachiosaurus' ? 'reach' : a.model.quad ? 'nose' : 'head'; }
/** The bump, t seconds into it: a wind-up (leaning back a little), the push at BUMP_HIT, then back. */
function bumpPose(a, t, P) {
  const w = Math.min(1, t / BUMP_HIT), hit = bump01((t - BUMP_HIT * 0.75) / 0.45), s = bumpStyle(a);
  P.tailLift = 0.8; P.lidL = 0.5;
  a.lunge = t < BUMP_HIT ? -0.35 * w : hit;
  if (s === 'nose') { P.headDown = 0.55 * w; P.lookPitch = t < BUMP_HIT ? -0.1 * w : 0.25 * hit; }
  else if (s === 'head') { P.headDown = 0.35 * w; P.lookPitch = t < BUMP_HIT ? -0.25 * w : 0.5 * hit; P.bodyPitch = -0.12 * hit; }
  else if (s === 'dome') { P.lookPitch = 0.75 * w; P.bodyPitch = -0.2 * w; P.wiggle = t < BUMP_HIT * 0.8 ? 0.8 : 0; }
  else { P.headDown = w; P.lookPitch = 0.18 * hit; } // (reach: as it eats from the ground)
}

/** The pass: the bump's lift (m/s: up to ~0.7 m), and how far the one it goes to steps forward to meet it (m). */
const PASS_UP = 3.6, PASS_STEP = 1;

/**
 * Whose turn it is: K bumps it to the other, which waits on a spot 3–4 m from the ball, on the far side of the ball from
 * K (so K is behind it already, and only turns: UX review), inside the park, clear of things, and with both of them well
 * inside the part of the screen no button covers (across the picture, near its middle, is best).
 */
function passTurn(g, K) {
  const G = g.G, b = g.ball, R = g.players[0] === K ? g.players[1] : g.players[0];
  g.kicker = K; g.recv = R; g.ready = g.there = g.atBall = false; g.nearT = 0;
  let ux = b.pos.x - K.pos.x, uz = b.pos.z - K.pos.z;
  const l = Math.hypot(ux, uz);
  if (l < 1e-3) { ux = R.pos.x - b.pos.x; uz = R.pos.z - b.pos.z; } // (on top of it: towards the other one)
  const n = Math.hypot(ux, uz) || 1; ux /= n; uz /= n;
  const L = 3.6 + R.reach + b.radius, view = screenView(G);
  let best = null, bs = -1e9;
  for (const da of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 2, -2, Math.PI]) {
    const c = Math.cos(da), s = Math.sin(da), dx = ux * c + uz * s, dz = uz * c - ux * s;
    for (const k of [1, 0.85, 0.7]) {
      const p = new V3(b.pos.x + dx * L * k, 0, b.pos.z + dz * L * k), back = new V3(b.pos.x - dx * (K.reach + b.radius), 0, b.pos.z - dz * (K.reach + b.radius));
      const off = G.world.clamp(p.clone(), R.radius * 0.6).distanceTo(p) + G.world.clamp(back.clone(), K.radius * 0.5).distanceTo(back);
      let sc = -off * 5 - Math.abs(da) * 1.2 - (1 - k) * 1.5 + Math.min(0, clearance(G, p, R.radius * 0.6)) * 3;
      if (view) sc += onScreen(view, p, R.radius) + onScreen(view, back, K.radius) + view.across(dx, dz) * 0.5 - view.middle(b.pos, p) * 0.8;
      else sc += Math.abs(dx) > 0.6 ? 0.4 : 0; // (across the picture is best: both are seen)
      if (sc > bs) { bs = sc; best = G.world.clamp(p, R.radius * 0.6); }
    }
  }
  g.spot.copy(best);
  g.go('line');
}

/** The park's overview camera and the part of the screen no button covers (null: not laid out, or no buttons): for passTurn. */
export function screenView(G) {
  const cam = G.world.overviewCam ?? G.camera, V = G.world.view, cover = G.hud?.screenCover?.();
  if (!cam || !V?.width || !cover) return null;
  cam.updateMatrixWorld();
  const right = new V3().setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize();
  const px = (p) => { _v.set(p.x, 0.5, p.z).project(cam); return (_v.x * 0.5 + 0.5) * V.width; };
  return {
    cam, W: V.width, cover, px,
    across: (dx, dz) => Math.abs(dx * right.x + dz * right.z), // (1: straight across the picture)
    middle: (a, c) => Math.abs((px(a) + px(c)) / 2 - (cover.left + cover.right) / 2) / V.width, // (0: the pass is in the middle)
  };
}

/** Penalty (≤ 0) for a player standing at p (body radius r) less than 1 m inside the button-free strip of the screen. */
export function onScreen(view, p, r) {
  const x = view.px(p), ppm = Math.abs(view.px(_w.set(p.x, 0, p.z).addScaledVector(_x.setFromMatrixColumn(view.cam.matrixWorld, 0).setY(0).normalize(), 1)) - x) || 1; // (pixels a metre, there)
  const room = Math.min(x - view.cover.left, view.cover.right - x) / ppm - r - 1;
  return Math.min(0, room) * 2;
}

/**
 * A game he started (he brought the ball or flicked it, in the last 30 s) pays once, at the first pass: one play star
 * through the free-play clock (a ball wish pays instead). Within 30 s of that, a flick pays nothing more (Items._byChild).
 */
function passPay(g) {
  const G = g.G, b = g.ball;
  if (!g.opts.byChild || !b.byChild || G.time - b.byAt > 30) return; // (a game they started by themselves never pays, even after a flick that found nobody)
  b.byChild = false; b.paidAt = G.time;
  for (const a of [g.kicker, g.recv]) if (G.wishes.did(a, 'play', 'bigball')) { g.log.push('paid'); return; }
  for (const a of [g.kicker, g.recv]) if (a.reward('play', 1, 36)) { g.log.push('paid'); return; }
}

// seesaw --------------------------------------------------------------------
/**
 * A ride he caused (he brought the seesaw, tapped it or pushed, in the last 30 s) pays once: a pair at its first ride, one
 * alone at his first push. One play star through the free-play clock (a seesaw wish pays instead: Items._granted); a ride
 * they start by themselves never pays, and within 30 s of a pay nothing more does (Items._byChild).
 */
function seesawPay(g) {
  const G = g.G, s = g.ss;
  if (!g.opts.byChild || !s.byChild || G.time - s.byAt > 30) return;
  s.byChild = false; s.paidAt = G.time;
  for (const a of g.players) if (G.wishes.did(a, 'play', 'seesaw')) { g.log.push('paid'); return; }
  for (const a of g.players) if (a.reward('play', 1, 36)) { g.log.push('paid'); return; }
}

// the end, the same beat for everybody: nobody loses -------------------------------------
/** Tag: both flop down, pant, giggle, then a nuzzle and hearts. Follow: a cheer all together, then the leader nuzzles the first in line. */
function endBeat(g, G) {
  const P = g.players, [a, b] = g.kind === 'tag' ? [g.runner, g.it] : [g.lead, g.line[0]];
  if (g.n === 0) {
    g.n = 1;
    if (g.kind === 'tag') for (const x of P) { G.fx.puff(new V3(x.pos.x, 0.1, x.pos.z), 4, 0xe9dfc4, 0.5 + x.radius * 0.3); x.say('happy'); }
    else for (const x of P) x.play('cheer', true);
    G.audio.sfx('plop');
  } else if (g.n === 1 && g.bt > 1.2) {
    g.n = 2;
    if (g.kind === 'tag') for (const x of P) x.play('giggle', true);
  } else if (g.n === 2 && g.bt > 2.3) {
    g.n = 3;
    a.facePoint(b.pos); b.facePoint(a.pos);
    a.play('nuzzle', true); b.play('nuzzle', true);
    G.fx.hearts(a.centre(_v).lerp(b.centre(_w), 0.5).setY(Math.min(a.bubbleAnchor(_u).y, b.bubbleAnchor(_w).y)), 4);
  } else if (g.n === 3 && g.bt > 4) g.end(g.why ?? 'done');
}

/** How each one sits (tag) or stands (follow) at the end: still, panting after tag, looking at its friend. */
function endPose(g, a, other, P) {
  a.target = null;
  if (g.kind === 'tag') {
    P.sit = 1; P.lidL = 0.6;
    if (!a.jawShut) P.jaw = 0.3 + 0.2 * Math.sin(g.t * 8); // (panting)
    if (g.bt < 0.3) P.squash = -0.1; // (flop!)
  }
  if (other && other !== a) { a.lookTarget = other.bubbleAnchor(g.lookAt.get(a)); a.lookTime = 0.3; }
}

const _v = new V3(), _w = new V3(), _u = new V3(), _x = new V3();
