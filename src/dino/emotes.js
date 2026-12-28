// Emotes: short scripted performances layered on the procedural rig.
// Each emote is { dur, start?(actor), tick(actor, u, dt), end?(actor) } where
// u runs 0 → 1. They only write pose *targets*; the model's smoothing makes
// the motion organic. Keep them friendly and readable – this is how a
// three-year-old learns what the dinosaur feels.

const TAU = Math.PI * 2;
const bump = (u, a, b) => (u < a || u > b ? 0 : Math.sin(((u - a) / (b - a)) * Math.PI));
const ramp = (u, a, b) => Math.min(1, Math.max(0, (u - a) / (b - a)));

export const EMOTES = {
  hop: {
    dur: 0.9,
    start(a) { a.say('happy'); },
    tick(a, u) {
      const P = a.model.pose;
      a.hopY = Math.abs(Math.sin(u * TAU)) * a.hopHeight * (u < 0.5 ? 1 : 0.7);
      P.squash = Math.sin(u * TAU * 2) * 0.08;
      P.tailWag = 1; P.jaw = 0.35; P.lidL = 0.5; P.tailLift = 0.6;
    },
  },

  roar: {
    dur: 1.7,
    start(a) { a.say('roar', 0.22); },
    tick(a, u) {
      const P = a.model.pose;
      const on = bump(u, 0.1, 0.95);
      P.bodyPitch = 0.16 * on;
      P.lookPitch = -0.42 * on;
      P.jaw = ramp(u, 0.1, 0.22) * (1 - ramp(u, 0.82, 0.98));
      P.shake = u > 0.2 && u < 0.8 ? 0.18 : 0;
      P.tailLift = on; P.armWave = on * 0.6;
      if (u > 0.2 && u < 0.3 && a.model.stage === 2) a.game.world.shake = Math.max(a.game.world.shake, 0.5);
    },
  },

  giggle: {
    dur: 1.3,
    start(a) { a.say('giggle'); },
    tick(a, u) {
      const P = a.model.pose;
      P.wiggle = 1; P.lidL = 0.85; P.lidU = 0.25; P.tailWag = 1;
      P.jaw = 0.3 + 0.25 * Math.sin(u * 40);
      a.hopY = Math.abs(Math.sin(u * TAU * 3)) * a.hopHeight * 0.3;
    },
  },

  spin: {
    dur: 1.0,
    start(a) { a.say('happy'); a._spinFrom = a.heading; },
    tick(a, u) {
      const P = a.model.pose;
      const e = u * u * (3 - 2 * u);
      a.heading = a._spinFrom + e * TAU;
      a.hopY = Math.sin(u * Math.PI) * a.hopHeight * 0.8;
      P.tailWag = 1; P.jaw = 0.4; P.lidL = 0.6; P.tailLift = 0.5;
    },
    end(a) { a.heading = a._spinFrom; },
  },

  nuzzle: {
    dur: 1.6,
    start(a) { a.say('purr'); a.game.fx.hearts(a.bubbleAnchor(), 3); },
    tick(a, u) {
      const P = a.model.pose;
      const on = bump(u, 0, 1);
      P.lookPitch = 0.25 * on; P.headTilt = 0.35 * Math.sin(u * TAU * 1.5) * on;
      P.lidU = 0.6 * on; P.lidL = 0.7 * on; P.tailWag = 0.8;
    },
  },

  wave: {
    dur: 1.3,
    start(a) { a.say('chirp'); },
    tick(a, u) {
      const P = a.model.pose;
      P.armWave = 1; P.headTilt = 0.25 * Math.sin(u * TAU * 2); P.jaw = 0.25; P.lidL = 0.5; P.tailWag = 0.7;
      P.nod = 0.6;
    },
  },

  yawn: {
    dur: 2.0,
    start(a) { a.say('yawn', 0.25); },
    tick(a, u) {
      const P = a.model.pose;
      const on = bump(u, 0.05, 0.95);
      P.jaw = Math.pow(on, 0.7) * 0.95; P.lidU = 0.5 + 0.5 * on; P.lookPitch = -0.3 * on; P.bodyPitch = 0.05 * on;
    },
  },

  shakeNo: {
    dur: 1.3,
    start(a) { a.say('no'); },
    tick(a, u) {
      const P = a.model.pose;
      P.shake = bump(u, 0, 0.8) > 0.2 ? 0.9 : 0; P.lidU = 0.4; P.jaw = 0.15; P.lookPitch = 0.1;
    },
  },

  sniff: {
    dur: 1.4,
    start(a) { a.say('sniff'); },
    tick(a, u) {
      const P = a.model.pose;
      P.headDown = 0.75 * bump(u, 0, 1); P.nod = 0.5;
    },
  },

  burp: {
    dur: 0.9,
    start(a) { a.say('burp', 0.12); },
    tick(a, u) {
      const P = a.model.pose;
      P.jaw = bump(u, 0.1, 0.6) * 0.8; P.lookPitch = -0.15; P.squash = bump(u, 0.05, 0.4) * 0.06; P.lidU = 0.3 * bump(u, 0.1, 0.9);
      if (!a._burped && u > 0.15) { a._burped = true; a.game.fx.puff(a.mouthPos(), 3, 0xd6f5c8, 0.5); }
    },
    end(a) { a._burped = false; },
  },

  dance: {
    dur: 4.2,
    start(a) { a.say('happy'); },
    tick(a, u, dt) {
      const P = a.model.pose;
      const t = u * 4.2;
      const beat = t * (TAU * 2); // two bounces per second
      a.hopY = Math.max(0, Math.sin(beat)) * a.hopHeight * 0.35;
      P.bodyRoll = 0.14 * Math.sin(beat * 0.5);
      P.headTilt = 0.3 * Math.sin(beat * 0.5 + 0.8);
      P.wiggle = 0.6; P.tailWag = 1; P.jaw = 0.3; P.lidL = 0.6; P.armWave = 0.7;
      a._noteT = (a._noteT ?? 0) - dt;
      if (a._noteT < 0) { a._noteT = 0.7; a.game.fx.notes(a.bubbleAnchor(), 1); }
    },
  },

  bop: { // wearing the headphones: head bopping to its own music, eyes half shut, a note now and then (no sound: it is in the headphones)
    dur: 3.2,
    tick(a, u, dt) {
      const P = a.model.pose;
      const on = bump(u, 0, 1) > 0.25 ? 1 : 0;
      P.nod = 1.2 * on; P.headTilt = 0.16 * Math.sin(u * TAU * 3) * on; P.lidU = 0.45; P.jaw = 0.12; P.tailWag = 1;
      a._noteT = (a._noteT ?? 0) - dt;
      if (a._noteT < 0) { a._noteT = 1.1; a.game.fx.notes(a.bubbleAnchor(), 1); }
    },
  },

  blub: { // wearing the snorkel: a deep breath, then a stream of bubbles out of the top of the tube (a soft blub now and then)
    dur: 2.6,
    tick(a, u, dt) {
      const P = a.model.pose, top = a.model.blower;
      P.lookPitch = 0.2 * bump(u, 0, 1); P.lidU = 0.3; P.tailWag = 0.6; P.squash = u < 0.25 ? 0.05 * Math.sin(u * TAU * 2) : 0;
      if (u < 0.2 || !top) return;
      a._blubT = (a._blubT ?? 0) - dt;
      if (a._blubT < 0) {
        a._blubT = 0.22;
        const p = top.getWorldPosition(a._blubP ??= top.position.clone());
        a.game.fx.burst('bubble', p, 2, { speed: 0.25, up: 1.1, life: 1.3, size: 0.16 * Math.max(0.6, a.model.scale), sway: 0.4, grow: 0.5, spread: 0.05 });
        if (Math.random() < 0.3 && a.game.mode === 'play') a.game.audio.sfx('plop', { gain: 0.18 });
      }
    },
  },

  wake: {
    dur: 2.2,
    start(a) { a.say('yawn', 0.5); },
    tick(a, u) {
      const P = a.model.pose;
      P.crouch = 1 - ramp(u, 0, 0.35);
      const st = bump(u, 0.3, 1);
      P.bodyPitch = -0.14 * st; P.tailLift = st; P.jaw = bump(u, 0.45, 0.95) * 0.85; P.lidU = 1 - ramp(u, 0.1, 0.5) * 0.7 - ramp(u, 0.8, 1) * 0.3;
    },
  },

  grow: {
    dur: 1.6,
    start(a) { a.game.audio.sfx('grow'); },
    tick(a, u, dt) {
      const P = a.model.pose;
      P.squash = Math.sin(u * TAU * 3) * 0.14 * (1 - u);
      P.tailWag = 1; P.lidL = 0.6; P.jaw = 0.4;
      a._gT = (a._gT ?? 0) - dt;
      if (a._gT < 0) { a._gT = 0.12; const p = a.bubbleAnchor(); p.y -= Math.random() * a.model.dims.height * a.model.scale; a.game.fx.sparkle(p, 3, 0.5); }
    },
  },

  cheer: {
    dur: 1.2,
    start(a) { a.say('happy'); },
    tick(a, u) {
      const P = a.model.pose;
      a.hopY = Math.abs(Math.sin(u * TAU * 1.5)) * a.hopHeight;
      P.lookPitch = -0.3; P.jaw = 0.5; P.tailWag = 1; P.lidL = 0.7; P.armWave = 1; P.tailLift = 0.8;
    },
  },

  peek: { // curious look straight at the player
    dur: 1.8,
    start(a) { if (Math.random() < 0.5) a.say('chirp'); },
    tick(a, u) {
      const P = a.model.pose;
      P.headTilt = 0.32 * Math.sin(u * Math.PI * 2); P.tailWag = 0.5;
    },
  },

  // ---- "Who is it?" (scenes/games/whois.js): the friend acts the mystery out (play test 2, 28 Dec 2026) ----
  stretch: { // a long neck: the head goes up, a slow sway (Brachiosaurus, Diplodocus) (not higher: a long neck's head left the table's picture)
    dur: 2.0,
    start(a) { a.say('chirp', 0.5); },
    tick(a, u) {
      const P = a.model.pose;
      const on = bump(u, 0, 1);
      P.lookPitch = -0.6 * on; P.bodyPitch = 0.06 * on; P.headTilt = 0.22 * Math.sin(u * TAU * 1.5) * on;
      P.bodyRoll = 0.07 * Math.sin(u * TAU) * on; P.lidL = 0.4 * on; P.jaw = 0.12 * on; P.tailLift = 0.3 * on;
    },
  },
  swish: { // a tail swish: the tail up, the body swinging so the tail sweeps side to side (Stegosaurus, Ankylosaurus)
    dur: 1.6,
    start(a) { a.say('hmpf', 0.2); a._swishFrom = a.heading; },
    tick(a, u) {
      const P = a.model.pose;
      const on = bump(u, 0, 1);
      a.heading = a._swishFrom + 0.38 * Math.sin(u * TAU * 2) * on;
      P.tailLift = 0.9 * on; P.tailWag = 1; P.bodyRoll = -0.08 * Math.sin(u * TAU * 2) * on; P.brow = 0.4 * on; P.lookPitch = 0.08 * on;
    },
    end(a) { a.heading = a._swishFrom; },
  },
  // ---- (end of "Who is it?") ----

  pounce: { // jump up and snap at a soap bubble (actor._pounce = the bubble)
    dur: 0.75,
    tick(a, u) {
      const P = a.model.pose;
      a.hopY = Math.sin(Math.min(1, u / 0.85) * Math.PI) * a.hopHeight * 1.35;
      P.lookPitch = -0.5 * bump(u, 0, 0.8); P.bodyPitch = 0.14 * bump(u, 0, 0.7);
      P.jaw = u < 0.42 ? 0.8 * ramp(u, 0.05, 0.35) : 0.1; P.tailLift = 1; P.tailWag = 1; P.armWave = 0.8;
      P.squash = u < 0.12 ? -0.1 : u > 0.85 ? -0.08 : 0.06;
      const b = a._pounce;
      if (b && u > 0.42) {
        a._pounce = null;
        if (!b.gone) {
          b.pop();
          a.data.needs.fun = Math.min(1, a.data.needs.fun + 0.08);
          a.reward('play', 1, 14);
          a.say('giggle');
        }
      }
    },
    end(a) { a._pounce = null; },
  },

  tickle: { // belly rub: flop down, wriggle and kick
    dur: 1.2,
    start(a) { a.say('giggle'); },
    tick(a, u) {
      const P = a.model.pose;
      P.sit = 1; P.wiggle = 1; P.bodyRoll = 0.22 * Math.sin(u * TAU * 3); P.headTilt = 0.3 * Math.sin(u * TAU * 2 + 1);
      P.jaw = 0.4 + 0.25 * Math.sin(u * 44); P.lidU = 0.3; P.lidL = 0.9; P.tailWag = 1; P.armWave = 1; P.lookPitch = -0.2;
    },
  },

  // ---- playing together (together.js, #21) ----
  playbow: { // "catch me!": front down, rump and tail up, a wiggle, and a little bounce up again
    dur: 1.0,
    start(a) { a.say('giggle'); },
    tick(a, u) {
      const P = a.model.pose;
      const on = bump(u, 0, 0.85);
      P.bodyPitch = -0.45 * on; P.lookPitch = -0.35 * on; P.tailLift = 1; P.tailWag = 1; P.wiggle = 0.7 * on;
      P.jaw = 0.25; P.lidL = 0.6; P.armWave = 0.3 * on;
      a.hopY = u > 0.8 ? Math.sin(((u - 0.8) / 0.2) * Math.PI) * a.hopHeight * 0.5 : 0;
    },
  },

  boop: { // a happy nose poke: lean in, the nose touches (mouth shut), bounce back (the game plays the sound and stars)
    dur: 0.7,
    tick(a, u) {
      const P = a.model.pose;
      const lean = bump(u, 0.05, 0.75);
      P.bodyPitch = -0.1 * lean; P.lookPitch = 0.22 * lean; P.lidL = 0.6; P.tailWag = 1; P.tailLift = 0.6;
      P.squash = u > 0.45 && u < 0.6 ? -0.06 : 0;
      a.lunge = lean;
    },
    end(a) { a.lunge = 0; },
  },

  // ---- the not-so-sunny feelings: short, mild, and every one of them ends well ----
  grumble: { // cross: stamp, snort, frown
    dur: 1.5,
    start(a) { a.say('grr'); },
    tick(a, u, dt) {
      const P = a.model.pose;
      P.brow = 1; P.lidL = 0.2; P.jaw = 0.1 + 0.14 * bump(u, 0.1, 0.5);
      P.lookPitch = 0.14; P.bodyPitch = -0.04; P.tailLift = 0.9;
      a.hopY = Math.max(0, Math.sin(u * TAU * 2)) * a.hopHeight * 0.14; // stamping
      P.squash = -0.05 * Math.max(0, -Math.sin(u * TAU * 2));
      P.shake = bump(u, 0.55, 0.95) * 0.25;
      a._snT = (a._snT ?? 0) - dt;
      if (a._snT < 0) { a._snT = 0.5; a.game.fx.puff(a.mouthPos(), 2, 0xdfe6ee, 0.35); }
    },
  },

  // ---- the games table (#157): a playmate's feelings, short, and every one ends warm and facing him (owner, 28 Dec 2026:
  // "they should not always be happy for him if he wins … sad for a few seconds makes sense"). Only its head and chest are
  // in the picture there, so the feeling is in the brows, lids, head and jaw; the head dips 0.25 at most (a Triceratops'
  // frill hides its eyes further down). No tears and no buzzer: tears mean it is hurt.
  lose: { // he won: a look at his pile … a droop and a soft "aww" and a sigh … a shrug … and a nod for him, a paw up, hearts
    dur: 4.4,
    start(a) { a._ph = 0; },
    tick(a, u) {
      const P = a.model.pose;
      const droop = ramp(u, 0.08, 0.2) * (1 - ramp(u, 0.56, 0.64)), glad = ramp(u, 0.68, 0.76) * (1 - ramp(u, 0.95, 1));
      if (a._ph === 0 && u > 0.1) { a._ph = 1; a.say('aww'); }
      if (a._ph === 1 && u > 0.36) { a._ph = 2; a.game.fx.puff(a.mouthPos(), 2, 0xdfe6ee, 0.3); } // (a sigh)
      if (a._ph === 2 && u > 0.6) { a._ph = 3; a.say('giggle'); }
      if (a._ph === 3 && u > 0.74) { a._ph = 4; a.game.fx.hearts(a.bubbleAnchor(), 2); a.say('happy', 0.15); }
      P.brow = -1 * droop; P.lidU = 0.35 * droop; P.lookPitch = 0.22 * droop - 0.08 * bump(u, 0.6, 0.7); P.crouch = 0.18 * droop;
      P.jaw = 0.1 * droop + 0.3 * glad; P.tailLift = -0.5 * droop + 0.5 * glad;
      P.shake = bump(u, 0.18, 0.4) * 0.18; // (one slow shake of the head)
      P.squash = bump(u, 0.6, 0.7) * 0.06; // (the shrug: "oh well")
      // (a paw up only with a free arm: a front foot up made a four-legged one rear, and its head left the picture)
      P.lidL = 0.7 * glad; P.nod = glad; P.paw = a.model.pawPose?.leg === 'arm' ? 0.8 * glad : 0; P.tailWag = glad;
    },
  },

  huff: { // a draw: a funny cross stamp and a double shake of the head ("nobody!") (the table: then a giggle, then a cheer)
    dur: 1.1,
    start(a) { a.say('hmpf'); },
    tick(a, u) {
      const P = a.model.pose;
      P.brow = 0.7; P.lidL = 0.25; P.jaw = 0.12; P.tailLift = 0.7;
      a.hopY = Math.max(0, Math.sin(u * TAU * 2)) * a.hopHeight * 0.14; // stamping
      P.shake = bump(u, 0.3, 0.9) * 0.4;
    },
  },

  ooh: { // his pair: surprised … impressed, two nods and a chirp
    dur: 1.2,
    start(a) { a._ph = 0; },
    tick(a, u) {
      const P = a.model.pose;
      const wow = bump(u, 0, 0.35), nods = ramp(u, 0.3, 0.4);
      if (a._ph === 0 && u > 0.3) { a._ph = 1; a.say('chirp'); }
      P.lidU = 0; P.lidL = 0.7 * nods; P.jaw = 0.4 * wow + 0.15 * nods; P.squash = -0.04 * wow; P.lookPitch = -0.1 * wow;
      P.brow = -0.3 * wow; P.nod = nods * (1 - ramp(u, 0.9, 1)); P.tailWag = 0.6;
    },
  },

  envy: { // he scores again and again: a short "aww" face, before the ooh (the table plays it)
    dur: 0.6,
    tick(a, u) { const P = a.model.pose; const on = bump(u, 0, 1); P.brow = -1 * on; P.lookPitch = 0.2 * on; P.lidU = 0.3 * on; P.jaw = 0.08; },
  },

  oops: { // its own miss: "uh-oh!" … shrugged off
    dur: 1.0,
    start(a) { a.say('uhoh'); },
    tick(a, u) {
      const P = a.model.pose;
      const oh = bump(u, 0, 0.5);
      P.brow = -0.8 * (1 - ramp(u, 0.7, 1)); P.lidU = 0; P.jaw = 0.35 * oh; P.lookPitch = -0.12 * oh;
      P.shake = bump(u, 0.4, 0.85) * 0.3; P.lidL = 0.6 * ramp(u, 0.75, 0.95);
    },
  },

  bonk: { // a gentle head bump: lean in, bump, bounce back (squabble.js plays the sound and stars)
    dur: 0.9,
    tick(a, u) {
      const P = a.model.pose;
      const lean = bump(u, 0.05, 0.75);
      P.brow = 1; P.bodyPitch = -0.1 * lean; P.lookPitch = 0.32 * lean; P.squash = u > 0.42 && u < 0.58 ? -0.06 : 0;
      a.lunge = lean;
    },
    end(a) { a.lunge = 0; },
  },

  ouch: { // "ow!": flinch, shake it off, feel sorry for oneself
    dur: 1.6,
    start(a) { a.say('ow'); },
    tick(a, u) {
      const P = a.model.pose;
      P.brow = -1; P.lidL = 0.5 * bump(u, 0, 0.5); P.jaw = 0.35 * bump(u, 0, 0.45);
      P.headTilt = 0.25; P.shake = bump(u, 0.35, 0.8) * 0.35; P.squash = bump(u, 0, 0.2) * 0.07; P.tailLift = -0.5;
    },
  },

  sorry: { // head low, soft eyes
    dur: 1.8,
    start(a) { a.say('purr', 0.3); },
    tick(a, u) {
      const P = a.model.pose;
      const on = bump(u, 0, 1);
      P.brow = -0.8; P.lookPitch = 0.3 * on; P.headTilt = 0.22 * Math.sin(u * TAU) * on; P.lidU = 0.25 * on; P.tailLift = -0.3;
    },
  },

  sulk: { // nose in the air: "hmpf!"
    dur: 2.2,
    start(a) { a.say('hmpf'); },
    tick(a, u) {
      const P = a.model.pose;
      P.brow = 1; P.lidU = 0.45; P.lookPitch = -0.28; P.headTilt = 0.12; P.tailLift = 0.5; P.sit = ramp(u, 0.2, 0.6);
      P.shake = bump(u, 0, 0.25) * 0.3;
    },
  },

  achoo: { // a sneeze: head back … and forward
    dur: 1.5,
    start(a) { a.say('achoo'); },
    tick(a, u) {
      const P = a.model.pose;
      const back = bump(u, 0, 0.56), snap = bump(u, 0.54, 0.8);
      P.lookPitch = -0.45 * back + 0.5 * snap; P.jaw = 0.5 * back + 0.3 * snap; P.lidU = 0.4 + 0.6 * snap; P.brow = -0.6;
      P.squash = snap * 0.08; P.bodyPitch = 0.08 * back - 0.1 * snap;
      if (!a._sneezed && u > 0.56) {
        a._sneezed = true;
        a.game.fx.puff(a.mouthPos(), 4, 0xffffff, 0.45);
        a.game.fx.burst('crumb', a.mouthPos(), 7, { speed: 1.6, up: 0.6, gravity: -5, life: 0.5, size: 0.08, color: 0xcfeaff });
      }
    },
    end(a) { a._sneezed = false; },
  },

  shiver: { // shaking off water / snow – also used after a bath
    dur: 1.1,
    tick(a, u) {
      const P = a.model.pose;
      P.wiggle = 1; P.shake = 0.5; P.lidU = 0.7; P.squash = 0.03 * Math.sin(u * 60);
    },
  },
};

/** Reactions when the child taps a dinosaur, cycled so each tap is a surprise. */
export const TAP_REACTIONS = ['hop', 'roar', 'giggle', 'spin', 'wave', 'roar', 'nuzzle', 'cheer'];
