// "Who is it?" at the games table (the games lab; owner's play test 2, 28 Dec 2026: "the shadow game is far too easy …
// the skeleton … needs better gameplay, like guessing which of the 3 dinos it belongs to … maybe the shadow game and the
// skeleton game should merge"). It replaces "whose shadow?" and the fossil dig. Played together (turns: false).
//   A game is 3 rounds (4 at the top): one mystery clue in a frame, and 3 (later 4) colour pictures to choose from (his
//   own dinosaurs first, in the outfits he gave them). The clue is NEVER the same picture as a choice: it is the dinosaur
//   side on (a shadow, a shadow behind a bush, peeking out from behind a rock, a baby's shadow, a close-up), so he has to
//   know the dinosaur (the frill, the plates, the crest), not match two outlines. One round (at random: play test 3) is the dig: smear the
//   sand off a skeleton; the pictures pop in once enough bone shows; on the right pick the sand blows away and the living
//   dinosaur hops in.
//   The safeguard against random taps: the choices come only after looking (1.2 s for a quick clue; the dig: 35 % of the
//   bone and 40 % of the telling part). A wrong pick: that dinosaur shakes its head ("no", in its own voice), its name is
//   said, it dims; nothing can be picked for 1.2 s; the clue gets a little easier; he always finishes the round. Never a
//   buzzer. The friend at the table calls at the start of each round (the mystery answers, muffled), acts the mystery out
//   after twice a round's look of hesitation (15 s with 3 pictures, 18 s with 4: #219) (a roar, a stamp, a long neck …),
//   digs along, and says "it's me!" when the mystery is its own kind.
// Design: notes/games/pt2/who-is-it.md; what was built and why: notes/games/whois.md. The deal, the look-alike tables, the
// ladder's skill spec and the rushing sign are pure, in whois-deal.js (his level is the table's shared rule, src/dino/skill.js:
// it picks the rung, T.rung; the game reports T.right / T.wrong / T.hint / T.progress); the side views in whois-pics.js;
// the skeleton in fossil-draw.js.
import { SPECIES, SPECIES_IDS } from '../../dino/species.js';
import { dinoText } from '../../engine/i18n.js';
import { dinoSide, copyCanvas } from './whois-pics.js';
import { drawSkeleton, paintBed, paintSand, brushSprite, prof, canvas, mulberry } from './fossil-draw.js';
import { deal, charadeOf, LEVELS, MAX_LEVEL, V1_TOP, RUSH, SKILL, rushSigns, calmAfter } from './whois-deal.js';
import { el } from '../../ui/dom.js';
import { PAUSE_X } from '../../dino/skill.js';

const GATE = 1.2; // s: a quick clue is looked at before the choices come
const LOCK = 1.2; // s: after a wrong pick nothing can be picked
const SHOW_RIGHT = 2.2; // s: the found one shines before the next round
const DIG_T = 20; // s: what a dig adds to a game's active time (SKILL.T counts one)
// s after the choices came (or his last pick) with no pick: the friend acts the mystery out. Twice a round's look and pick
// (SKILL.pause): 15 s with 3 pictures, 18 s with 4. Until #219 8 s (12 s from level 3), and then it was free: the owner
// chose a later act-out that counts as help (#219 2b)
const HESITATE = (level) => PAUSE_X * SKILL.pause(level);
const DIG_BONE = 0.35, DIG_KEY = 0.4, DIG_ANY = 0.55; // the dig's gate: this much bone and of the telling part, or this much bone
const SHOWN = 0.3; // a bone sample shows when less than this much sand is left over it
const CARD_MAX = 200; // px: the pictures at most (a tablet: 200 px; a phone: about 105–120 px, the height decides)
const MAX_PX = 1.1e6; // the sand canvas's pixels at most (a slow tablet erases and composites it)
const LIVE = new WeakMap(); // rec → the game being played (endGame gets only the record)
let forced = null;
/** Tests and screenshots only: the next game deals these rounds (an array as deal() makes them, or (level, own, rnd) → rounds). */
export function forceNext(f) { forced = f; }

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const place = (e, x, y, w, h) => Object.assign(e.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
const sayName = (T, sp) => T.game.speech.say(dinoText(sp).say);

// ------------------------------------------------------------------ painted things (2-D, seeded)
function paintBush(rnd) {
  const c = canvas(256, 220), g = c.getContext('2d');
  const blobs = [];
  for (let i = 0; i < 11; i++) { const a = i / 11; blobs.push([28 + a * 200 + (rnd() - 0.5) * 20, 150 - Math.sin(a * Math.PI) * 70 + (rnd() - 0.5) * 22, 38 + rnd() * 22]); }
  for (let i = 0; i < 5; i++) blobs.push([60 + rnd() * 136, 175 + rnd() * 20, 40 + rnd() * 12]);
  for (const [col, dy, k] of [['#2f6b2c', 8, 1], ['#3f8a37', 0, 0.96], ['#58a845', -6, 0.8]]) {
    g.fillStyle = col;
    for (const [x, y, r] of blobs) { g.beginPath(); g.arc(x, y + dy, r * k, 0, Math.PI * 2); g.fill(); }
  }
  for (let i = 0; i < 40; i++) { // leaves
    const [x, y, r] = blobs[Math.floor(rnd() * blobs.length)], a = rnd() * Math.PI * 2, d = rnd() * r * 0.8;
    g.fillStyle = rnd() < 0.5 ? '#7cc95e' : '#2e6a2a'; g.beginPath(); g.ellipse(x + Math.cos(a) * d, y - 6 + Math.sin(a) * d, 7, 4, a, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 5; i++) { const [x, y] = blobs[Math.floor(rnd() * 11)]; g.fillStyle = ['#ff6f91', '#ffd53d', '#ffffff'][i % 3]; g.beginPath(); g.arc(x + (rnd() - 0.5) * 30, y - 10 + (rnd() - 0.5) * 20, 5, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#245322'; g.fillRect(0, 205, 256, 15); // (its foot on the ground)
  return c;
}
function paintRock(rnd, flip = false) {
  const c = canvas(256, 256), g = c.getContext('2d'), pts = [];
  for (let i = 0; i < 14; i++) { const a = Math.PI + (i / 13) * Math.PI, r = 118 + (rnd() - 0.5) * 22; pts.push([128 + Math.cos(a) * r * 1.02, 252 + Math.sin(a) * r * 1.9]); }
  const grad = g.createLinearGradient(0, 0, 256, 256); grad.addColorStop(0, '#a7998a'); grad.addColorStop(1, '#6d6156');
  g.fillStyle = grad; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fill();
  g.strokeStyle = '#4f453d'; g.lineWidth = 6; g.stroke();
  g.fillStyle = '#ffffff30'; g.beginPath(); g.ellipse(flip ? 160 : 96, 90, 50, 28, -0.4, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#5a4f4688'; g.lineWidth = 3; g.lineCap = 'round';
  for (let i = 0; i < 3; i++) { g.beginPath(); let x = 60 + rnd() * 140, y = 90 + rnd() * 100; g.moveTo(x, y); for (let k = 0; k < 3; k++) { x += (rnd() - 0.5) * 40; y += 12 + rnd() * 18; g.lineTo(x, y); } g.stroke(); }
  g.fillStyle = '#6f9a45'; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(40 + rnd() * 176, 236 + rnd() * 14, 14, 7, 0, 0, Math.PI * 2); g.fill(); } // (moss at its foot)
  return c;
}
// ------------------------------------------------------------------ the quick clues (side view: shadow, bush, peek, baby, close-up)
/** Where the telling part lies in a side view (fractions), and the body's middle. */
function keyPoint(at, key) {
  const mid = [(at.chest[0] + at.hips[0]) / 2, (at.chest[1] + at.hips[1]) / 2];
  const pt = key === 'head' ? at.head : key === 'neck' ? at.neck : key === 'tail' ? at.tail : key === 'feet' ? [at.hips[0] + 0.04, 0.88]
    : key === 'arms' ? [at.chest[0] + 0.04, Math.min(0.8, at.chest[1] + 0.18)] : [mid[0], Math.max(0.12, mid[1] - 0.2)];
  return { pt, mid };
}

function quickClue(T, c) {
  const G = T.game, R = c.R, [sp, seed, stage] = R.target, kind = R.kind;
  const sil = dinoSide(G.icons, sp, seed, stage, true), col = dinoSide(G.icons, sp, seed, stage, false);
  const at = col.at, peek = kind === 'peek' || kind === 'peekTail', flip = !!R.ob.flip;
  const frame = el('div', `wclue k-${kind}`), pic = el('div', 'wpic');
  frame.dataset.look = ''; // (he points at the mystery: "that's a stego!"; the table never counts it as an early tap)
  const a = copyCanvas(sil.canvas), b = copyCanvas(col.canvas);
  a.className = 'sil'; b.className = peek ? 'col dusk' : 'col';
  if (peek) pic.append(b); else pic.append(a, b);
  pic.classList.toggle('flip', flip);
  frame.append(pic);
  let cover = null;
  if (kind === 'bush') { cover = el('div', 'wbush'); cover.append(paintBush(T.rnd)); frame.append(cover); }
  if (peek) { cover = el('div', 'wrock'); cover.append(paintRock(T.rnd, kind === 'peekTail')); frame.append(cover); }
  const S = { v: 0, zoom: kind === 'close' ? 2.5 : 1, push: 0, out: false, box: null };
  const fx = (p) => (flip ? [1 - p[0], p[1]] : p);
  const self = {
    el: frame, src: peek ? b : a, kind,
    place(fw, fh) {
      S.box = [fw, fh];
      const asp = at.aspect || 2;
      let bw, bh;
      if (peek) { bh = Math.min(fh * 0.8, fw * 0.8 / asp); bw = bh * asp; } else { bw = Math.min(fw * 0.9, fh * 0.84 * asp); bh = bw / asp; }
      const bx = (fw - bw) / 2, by = Math.max(4, fh * 0.925 - bh); // (standing on the grass)
      S.pic = [bx, by, bw, bh];
      if (peek) {
        const RX = fw * 0.56, tailFirst = kind === 'peekTail', v = S.out ? 1 : S.v;
        const left = S.out ? bx : tailFirst ? fw - RX - v * bw : RX + v * bw - bw;
        place(pic, left, fh - bh - fh * 0.06, bw, bh);
        place(cover, tailFirst ? fw - RX - fw * 0.04 : -fw * 0.04, fh * 0.08, RX + fw * 0.08, fh * 0.96);
        cover.style.transform = S.out ? 'translateY(110%)' : '';
        return;
      }
      place(pic, bx, by, bw, bh);
      if (kind === 'close') {
        const { pt } = keyPoint(at, R.key), [kx, ky] = fx(pt), z = S.out ? 1 : S.zoom;
        const tx = z === 1 ? 0 : fw / 2 - bx - z * kx * bw, ty = z === 1 ? 0 : fh / 2 - by - z * ky * bh;
        pic.style.transform = `translate(${tx}px, ${ty}px) scale(${z})`;
      }
      if (kind === 'bush') {
        // light: over the part farthest from the telling one; heavy: up to the telling part, a little over it
        const { pt, mid } = keyPoint(at, R.key), heavy = R.ob.cover >= 0.5;
        const bushW = bw * (heavy ? 0.62 : 0.5);
        let cx;
        if (heavy) {
          const kx = fx(pt)[0], dir = Math.sign(fx(mid)[0] - kx) || -1;
          cx = bx + (kx + dir * 0.04) * bw + dir * bushW / 2;
        } else {
          const cands = [at.head, at.tail, at.hips, at.chest].map(fx), k = fx(pt);
          const far = cands.reduce((best, q) => (Math.hypot(q[0] - k[0], (q[1] - k[1]) * 0.6) > Math.hypot(best[0] - k[0], (best[1] - k[1]) * 0.6) ? q : best));
          cx = bx + far[0] * bw;
        }
        cx = clamp(cx, bushW * 0.3, fw - bushW * 0.3);
        // (it grows from the grass up to a little over the part it hides; the part's height read at the bush's middle)
        const u = clamp((cx - bx) / bw, 0, 1), q = flip ? 1 - u : u, ref = [at.tail, at.hips, at.chest, at.head].reduce((b, p) => (Math.abs(p[0] - q) < Math.abs(b[0] - q) ? p : b));
        const bushH = clamp(fh - (by + (ref[1] - (heavy ? 0.28 : 0.18)) * bh), fh * 0.3, fh * 0.95);
        S.bush = { cx, side: Math.sign(cx - fw / 2) || 1, w: bushW };
        place(cover, cx - bushW / 2, fh - bushH, bushW, bushH);
        const off = S.out ? S.bush.side * (fw * 0.6) : S.bush.side * S.push * bushW;
        cover.style.transform = `translateX(${off}px)`;
        cover.style.opacity = S.out ? '0' : '';
      }
    },
    /** The first look: the shadow comes out, the peeker peeks. */
    start() {
      if (peek) T.after(0.25, () => { if (!S.out) { S.v = kind === 'peekTail' ? 0.4 : 0.34; self.relayout(); } });
    },
    /** After a wrong pick: a little more to look at. */
    easier() {
      if (peek) S.v = Math.min(0.8, S.v + 0.2);
      else if (kind === 'close') S.zoom = Math.max(1.15, S.zoom * 0.72);
      else if (kind === 'bush') S.push = Math.min(0.9, S.push + 0.35);
      else if (kind === 'mirror') pic.classList.remove('flip');
      self.relayout();
    },
    reveal() { S.out = true; frame.classList.add('rev'); self.relayout(); },
    relayout() { if (S.box) self.place(...S.box); },
    /** The wrong one's own shadow, small, beside the mystery for a moment: "that one has plates, this one has none". */
    compare(sp2) {
      const s2 = dinoSide(G.icons, sp2, 1, 2, true), w = el('div', 'wcmp'); const cv = copyCanvas(s2.canvas);
      if (flip && pic.classList.contains('flip')) cv.style.transform = 'scaleX(-1)';
      w.append(cv); frame.append(w);
      const [fw, fh] = S.box ?? [200, 120], h = fh * 0.34, wd = Math.min(fw * 0.4, h * (s2.at.aspect || 2));
      place(w, 6, 6, wd, wd / (s2.at.aspect || 2));
      T.after(1.7, () => w.remove());
    },
  };
  return self;
}

// ------------------------------------------------------------------ the dig (one round, at random): moved from fossil.js, with a gate
function digClue(T, c) {
  const G = T.game, R = c.R, [sp] = R.target;
  const d = { ready: false, frac: 0, keyFrac: 0, prog: 0, downs: new Map(), soundT: 0, lookT: 0, holdT: 0, measureT: 0, pawT: 3,
    brush: brushSprite(), dirty: false, sniffAt: null, digs: 0, last: null };
  c.dig = d;
  const frame = el('div', 'wpatch');
  frame.dataset.smear = ''; // (digging is play: the table never counts its touches as taps, skill.md 2.2)
  d.bedC = el('canvas', 'fbed'); d.boneC = el('canvas', 'fbones'); d.sandC = el('canvas', 'fsand'); d.rockC = el('canvas', 'frock');
  d.sniff = el('div', 'fsniff'); for (let i = 0; i < 5; i++) d.sniff.append(el('i'));
  d.focus = el('div', 'ffocus');
  d.dino = el('div', 'fdino'); d.dino.append(T.dinoPic(...R.target.slice(0, 3)));
  frame.append(d.bedC, d.boneC, d.sandC, d.rockC, d.sniff, d.focus, d.dino);
  const pos = (e) => { const r = d.sandC.getBoundingClientRect(); return [(e.clientX - r.left) * d.W / (r.width || 1), (e.clientY - r.top) * d.H / (r.height || 1)]; };
  // (a palm or a whole hand digs too: no palm filter here, unlike the pictures. Every pointer is its own brush)
  const size = (e) => { const s = Math.min(e.width || 0, e.height || 0) * d.W / (d.lay?.w || d.W); return clamp(s * 0.6, d.R, d.R * 1.8); };
  frame.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!d.ready || c.done) return;
    try { frame.setPointerCapture(e.pointerId); } catch { /* (a synthetic pointer) */ }
    const [x, y] = pos(e);
    d.downs.set(e.pointerId, { x, y, r: size(e), still: 0 });
    dab(d, x, y, size(e), d.strength);
    T.idle = 0; G.idle = 0; T._nudged = false;
    G.coach?.hide('dig'); // (the hand that rubs goes while he digs)
  });
  frame.addEventListener('pointermove', (e) => {
    const p = d.downs.get(e.pointerId);
    if (!p || c.done) return;
    const [x, y] = pos(e), r = size(e), dist = Math.hypot(x - p.x, y - p.y), st = r * 0.3, n = Math.floor(dist / st);
    for (let i = 1; i <= n; i++) dab(d, lerp(p.x, x, (i * st) / dist), lerp(p.y, y, (i * st) / dist), r, d.strength);
    if (n) {
      p.x = lerp(p.x, x, (n * st) / dist); p.y = lerp(p.y, y, (n * st) / dist); p.still = 0; p.r = r;
      d.digs += n; T.idle = 0; G.idle = 0; T._nudged = false;
      if (T.rnd() < 0.18 * n) puff(T, d, x, y);
      if (d.soundT <= 0) { G.audio.sfx('sand', { gain: 0.35 }); d.soundT = 0.2; }
      d.last = [x, y];
    }
  });
  const up = (e) => d.downs.delete(e.pointerId);
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) frame.addEventListener(ev, up);

  const self = {
    el: frame, src: d.boneC, kind: 'dig',
    place(fw, fh) {
      d.lay = { w: fw, h: fh };
      if (!d.ready) build(T, c, d, fw, fh); // (once: a later resize only stretches the canvases, so nothing dug is lost)
      const s = Math.min(fh * 0.62, fw * 0.4);
      place(d.dino, fw - s * 1.02, fh - s * 1.02, s, s); // (by the patch's edge: the skeleton may be turned or on its back)
      if (d.sniffAt) placeSniff(d, d.sniffAt);
    },
    start() {
      // the first time: the telling part's sand sparkles once ("dig here"), and the friend looks at it; until he has dug
      // twice (the hand's 'dig'), the friend shows how first: a big pawful off the sand (play test 3: "when you see the sand
      // for the first time it is not clear you need to wipe")
      T.after(1.2, () => { if (!c.done && d.frac < 0.05) { const s = sparkle(d, true); if (s) { T.lookAt(s); T.actor?.play('peek', true); } } });
      if (!G.coach?.learned('dig')) T.after(1.6, () => { if (!c.done && !d.downs.size && d.frac < 0.05) paw(T, c, d, true); });
    },
    easier() { const s = sparkle(d, true); if (s) T.lookAt(s); paw(T, c, d, true); },
    reveal() {
      d.downs.clear(); d.sandC.classList.add('gone'); d.rockC.classList.add('gone');
      G.audio.sfx('whoosh');
      for (let i = 0; i < 18; i++) puff(T, d, T.rnd() * d.W, T.rnd() * d.H, true);
      T.after(0.8, () => { d.boneC.classList.add('glow'); G.audio.sfx('find'); });
      T.after(1.5, () => { d.dino.classList.add('in'); });
    },
    relayout() {},
    compare() {},
    tick(dt) {
      if (!d.ready || c.done) return;
      d.soundT -= dt;
      d.holdT += dt;
      if (d.holdT > 0.12) { d.holdT = 0; for (const p of d.downs.values()) if ((p.still += 0.12) > 0.2) dab(d, p.x, p.y, p.r, d.strength * 0.45); }
      if (d.downs.size && d.last && (d.lookT -= dt) <= 0) { // (the friend watches where he digs)
        d.lookT = 1.3; const [cx, cy] = toCss(d, ...d.last);
        Object.assign(d.focus.style, { left: `${cx}px`, top: `${cy}px` }); T.lookAt(d.focus);
      }
      // the hand rubs the sand while he is not digging and little shows, or he has not dug at all yet (the coach's 'dig':
      // learned after two digs). (After the friend's pawful: it shows first, 1.6 s in, then the hand; on some dinosaurs
      // that pawful alone uncovers more than 12 % of the bone, and the hand never came on a first dig, #204.)
      if (!d.downs.size && !c.on && !c.opening && (d.frac < 0.12 || !d.digs) && T.g.clock - c.t0 > 2.8) G.coach?._want('dig', { key: 'dig', at: { el: frame }, gesture: 'rub', prio: 90 });
      // it digs along: every ~5 s while he digs, a pawful near the telling part (never on its own, never past the gate)
      if (d.downs.size && !c.on && (d.pawT -= dt) <= 0) { d.pawT = 4.5 + T.rnd() * 1.5; paw(T, c, d, false); }
      if ((d.measureT -= dt) > 0 || !d.dirty) return;
      d.measureT = 0.25; d.dirty = false;
      measure(d);
      d.prog = clamp(Math.max(Math.min(d.frac / DIG_BONE, d.keyFrac / DIG_KEY), d.frac / DIG_ANY), 0, 1);
      for (const k of c.cards) k.style.setProperty('--fill', d.prog.toFixed(2));
      // (the lesson counts only when his own strokes dug: the friend's pawfuls alone do not teach him, review pt3 #9)
      if (!c.on && !c.opening && d.prog >= 1) { G.audio.sfx('find', { gain: 0.6 }); T.actor?.play('ooh', true); if (d.digs > 0) G.coach?.done('dig'); showChoices(T, c); }
    },
  };
  return self;
}

/**
 * The dig's skeleton in a W × H patch (build(); the node tests count its bones from the same numbers, as node draws no
 * pixels): the box it is fitted into and drawSkeleton's options. Its middle 84 % × 80 % of the patch (74 % on its back);
 * from rung 2 (#189, whois-deal.js PLACE) a little smaller, anywhere in the patch but never out of it, and either way round;
 * a kid's or a baby's skeleton at the top rungs (ob.stage), smaller as the bodies are (STAGE_SIZE).
 */
export const STAGE_SIZE = [0.75, 0.88, 1]; // (a baby's skeleton, a kid's, a grown-up's: of the box, as the bodies are smaller)
export function digArgs(W, H, R) {
  const ob = R.ob ?? {}, up = !!ob.upside, stage = ob.stage ?? 2, sc = clamp((ob.scale ?? 1) * (STAGE_SIZE[stage] ?? 1), 0.5, 1), bw = W * 0.84 * sc, bh = H * (up ? 0.74 : 0.8) * sc;
  const dx = clamp((ob.dx ?? 0) * W, -(W - bw) / 2, (W - bw) / 2), dy = clamp((ob.dy ?? 0) * H, -(H - bh) / 2, (H - bh) / 2);
  return { box: [(W - bw) / 2 + dx, (H - bh) / 2 + dy, bw, bh],
    o: { tilt: (ob.tilt ?? 0) * Math.PI / 180, upside: up, crop: W < H * 1.3 && R.key !== 'tail', // (never crop the tail when it is the telling part: the Ankylosaurus' club, review 2)
      key: R.key, keepKey: ob.keepKey ?? 0, mirror: !!ob.mirror, stage } };
}

function build(T, c, d, w, h) {
  const R = c.R, [sp] = R.target, ob = R.ob;
  const dpr = Math.min(devicePixelRatio || 1, 2), k = Math.min(dpr, Math.sqrt(MAX_PX / Math.max(1, w * h)));
  const W = Math.round(w * k), H = Math.round(h * k), rnd = T.rnd;
  d.W = W; d.H = H;
  for (const cv of [d.bedC, d.boneC, d.sandC, d.rockC]) { cv.width = W; cv.height = H; }
  d.bedC.getContext('2d').drawImage(paintBed(W, H, rnd), 0, 0);
  d.sandC.getContext('2d').drawImage(paintSand(W, H, 0, rnd), 0, 0);
  // the skeleton: tilted (more at higher levels), on its back or a bone or two gone at the top; the size stays (25–40 s)
  const A = digArgs(W, H, R), sk = drawSkeleton(sp, W, H, A.box, { ...A.o, drop: ob.missing ?? 0, rnd });
  d.boneC.getContext('2d').drawImage(sk.canvas, 0, 0);
  d.head = sk.head; d.parts = sk.parts;
  // the bone samples: a coarse grid over the bone pixels (read once), which of them are the telling part, bucketed
  const step = Math.max(4, Math.round(Math.min(W, H) / 90)), data = sk.canvas.getContext('2d').getImageData(0, 0, W, H).data;
  const kd = sk.keyMask?.getContext('2d').getImageData(0, 0, W, H).data;
  const px = [], py = [], key = [];
  for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) {
    const i = (Math.floor(y) * W + Math.floor(x)) * 4;
    if (data[i + 3] > 140) { px.push(x); py.push(y); key.push(kd && kd[i + 3] > 140 ? 1 : 0); }
  }
  // a boulder over a part that does not tell (it cannot be dug: its bones are not counted)
  if (ob.boulder) {
    const kc = sk.parts[R.key] ?? sk.head, r = Math.min(W, H) * 0.15;
    const cands = Object.entries(sk.parts).filter(([p]) => p !== R.key && !(R.key === 'legs' && p === 'feet')).map(([, q]) => q)
      .sort((a, b) => Math.hypot(b[0] - kc[0], b[1] - kc[1]) - Math.hypot(a[0] - kc[0], a[1] - kc[1]));
    const spot = cands.find((q) => !px.some((x, i) => key[i] && Math.hypot(x - q[0], py[i] - q[1]) < r * 1.1));
    if (spot) {
      d.rockC.getContext('2d').drawImage(paintRock(rnd), spot[0] - r * 1.1, spot[1] - r * 1.05, r * 2.2, r * 2.2);
      d.boulder = [spot[0], spot[1], r];
      for (let i = px.length - 1; i >= 0; i--) if (Math.hypot(px[i] - spot[0], py[i] - spot[1]) < r * 0.95) { px.splice(i, 1); py.splice(i, 1); key.splice(i, 1); }
    }
  }
  d.px = Float32Array.from(px); d.py = Float32Array.from(py); d.key = Uint8Array.from(key); d.keyN = key.reduce((a, b) => a + b, 0);
  d.sand = new Float32Array(px.length).fill(1);
  d.R = clamp(Math.min(W, H) * 0.1, 26 * k, 95 * k); // (a big brush: a finger digs a palm's width)
  d.strength = 0.21; // (three or four rubs a spot: the dig to the pictures takes about 13–19 strokes, the round 25–35 s)
  d.cell = d.R; d.cols = Math.ceil(W / d.cell); d.rows = Math.ceil(H / d.cell);
  d.buckets = Array.from({ length: d.cols * d.rows }, () => []);
  for (let i = 0; i < px.length; i++) d.buckets[Math.min(d.rows - 1, Math.floor(py[i] / d.cell)) * d.cols + Math.min(d.cols - 1, Math.floor(px[i] / d.cell))].push(i);
  d.ready = true;
}

/** A soft round hole in the sand at (x, y) (bitmap px), radius r, and the same off the bone samples under it. */
function dab(d, x, y, r, s) {
  const q = d.sandC.getContext('2d');
  q.globalCompositeOperation = 'destination-out'; q.globalAlpha = s;
  q.drawImage(d.brush, x - r, y - r, r * 2, r * 2);
  q.globalAlpha = 1; q.globalCompositeOperation = 'source-over';
  const c0 = Math.max(0, Math.floor((x - r) / d.cell)), c1 = Math.min(d.cols - 1, Math.floor((x + r) / d.cell));
  const r0 = Math.max(0, Math.floor((y - r) / d.cell)), r1 = Math.min(d.rows - 1, Math.floor((y + r) / d.cell));
  for (let row = r0; row <= r1; row++) for (let col = c0; col <= c1; col++) for (const i of d.buckets[row * d.cols + col]) {
    const dd = Math.hypot(d.px[i] - x, d.py[i] - y);
    if (dd < r) d.sand[i] *= 1 - s * prof(dd / r);
  }
  d.dirty = true;
}

function measure(d) {
  let n = 0, nk = 0;
  for (let i = 0; i < d.sand.length; i++) if (d.sand[i] < SHOWN) { n++; if (d.key[i]) nk++; }
  d.frac = d.sand.length ? n / d.sand.length : 1;
  d.keyFrac = d.keyN ? nk / d.keyN : d.frac;
}

/** Where the most bone is still under sand (bitmap px), of the telling part when it has some buried. */
function buriedSpot(d, keyOnly) {
  const C = 5, R = 4, cnt = new Array(C * R).fill(0), sx = new Array(C * R).fill(0), sy = new Array(C * R).fill(0);
  for (let pass = keyOnly ? 0 : 1; pass < 2; pass++) {
    for (let i = 0; i < d.sand.length; i++) {
      if (d.sand[i] < SHOWN || (pass === 0 && !d.key[i])) continue;
      const k = Math.min(R - 1, Math.floor(d.py[i] / d.H * R)) * C + Math.min(C - 1, Math.floor(d.px[i] / d.W * C));
      cnt[k]++; sx[k] += d.px[i]; sy[k] += d.py[i];
    }
    if (cnt.some((n) => n)) break;
  }
  let best = 0; for (let k = 1; k < cnt.length; k++) if (cnt[k] > cnt[best]) best = k;
  return cnt[best] ? [sx[best] / cnt[best], sy[best] / cnt[best]] : d.head;
}

const toCss = (d, x, y) => [x * d.lay.w / d.W, y * d.lay.h / d.H];

function puff(T, d, x, y, big = false) {
  const [cx, cy] = toCss(d, x, y), p = el('i', 'fpuff');
  const s = (big ? 26 : 12) + T.rnd() * (big ? 24 : 12);
  place(p, cx - s / 2, cy - s / 2, s, s);
  p.style.setProperty('--dx', `${(T.rnd() - 0.5) * (big ? 180 : 70)}px`); p.style.setProperty('--dy', `${-20 - T.rnd() * (big ? 120 : 50)}px`);
  d.bedC.parentNode?.append(p);
  setTimeout(() => p.remove(), 900);
}

function placeSniff(d, at) {
  if (!d.ready || !d.lay) return null;
  const [cx, cy] = toCss(d, ...at), s = Math.max(100, (d.R * 3.2) * d.lay.w / d.W);
  place(d.sniff, cx - s / 2, cy - s / 2, s, s);
  d.sniffAt = at;
  return d.sniff;
}
/** The sand over the (telling part's) buried bone sparkles and wiggles. */
function sparkle(d, keyOnly) {
  const s = placeSniff(d, buriedSpot(d, keyOnly)); if (!s) return null;
  s.classList.remove('wiggle'); void s.offsetWidth; s.classList.add('wiggle');
  return s;
}
/** The friend's paw scoops away a patch near the telling part (big: right on it). */
function paw(T, c, d, big) {
  if (!d.ready || c.done) return;
  const [x, y] = buriedSpot(d, true), r = d.R * (big ? 1.6 : 1.15);
  for (let i = 0; i < (big ? 3 : 2); i++) dab(d, x + (T.rnd() - 0.5) * r * 0.5, y + (T.rnd() - 0.5) * r * 0.5, r, 0.55);
  for (let i = 0; i < 4; i++) puff(T, d, x, y, big);
  T.game.audio.sfx('sand', { gain: 0.5 });
  Object.assign(d.focus.style, { left: `${toCss(d, x, y)[0]}px`, top: `${toCss(d, x, y)[1]}px` }); T.lookAt(d.focus);
  T.actor?.play('sniff', true);
}

// ------------------------------------------------------------------ a round
function round(T) {
  const g = T.g, R = g.rounds[g.at], G = T.game;
  for (const e of g.roundEls ?? []) e.remove();
  const c = g.cur = { R, t0: g.clock, cards: [], on: false, opening: false, shownAt: 0, lockUntil: 0, done: false, lastAct: 0, charaded: false,
    sig: { kind: R.kind, target: R.target[0], wrong: 0, fast: false, rushed: false, charade: false, nudged: false, t: 0, first: false, done: false } };
  g.log.push(c.sig);
  c.clue = R.kind === 'dig' ? digClue(T, c) : quickClue(T, c);
  c.cards = R.choices.map((p, i) => {
    const [sp, seed, stage, wear] = p;
    const b = el('div', R.kind === 'dig' ? 'wcard slot' : 'wcard'); b.dataset.i = i; b.dataset.sp = sp;
    const glow = el('div', 'wfill'), inner = el('div', 'in');
    inner.append(copyCanvas(G.icons.dino(sp, seed, stage, false, wear))); // (his own in what he dressed them in)
    b.append(glow, inner);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); T.tap(e, () => g.cur === c && tap(T, i)); }); // (a palm picks none: table.js tap(), #193)
    b.addEventListener('animationend', (e) => { if (e.animationName === 'gnope') b.classList.remove('wiggle'); if (e.animationName === 'wno') b.classList.remove('no'); });
    return b;
  });
  g.roundEls = [c.clue.el, ...c.cards];
  T.board.append(c.clue.el, ...c.cards);
  T.busy = R.kind !== 'dig'; // (the look is not his turn yet: the table counts neither its time nor a tap in it as a pick; the dig is digging)
  layout(T);
  c.clue.start();
  // the friend calls; the mystery answers from behind the clue, muffled (a light hint: look-alikes share a voice)
  const A = T.actor, [sp, seed, stage] = R.target;
  T.lookAt(c.clue.el);
  T.after(0.3, () => { if (g.cur === c) A?.say('call'); });
  T.after(1.3, () => { if (g.cur === c) G.audio.voiceVia(SPECIES[sp]?.voice ?? 'grunt', stage, { seed, lowpass: 650, gain: 0.32 }); });
  if (R.kind !== 'dig') T.after(GATE + g.extra, () => { if (g.cur === c) showChoices(T, c); });
}

/** The choices pop in one by one (after rushing: slower, each with its name said, so his eyes go over each one). */
function showChoices(T, c) {
  const g = T.g; if (c.on || c.opening) return;
  if (c.dig) T.game.coach?.hide('dig'); // (the pictures come: the rub hand, and one still waiting to come, go: review of #204)
  c.opening = true; T.busy = true; // (his turn starts when the pictures are all there: the table's reaction time counts from then)
  if (c.dig) T.stepped?.(); // (the dig's gate opened: a step, the hint ladder starts again)
  const slow = g.extra > 0, step = slow ? 0.9 : 0.25;
  c.sig.gate = +(g.clock - c.t0).toFixed(2); // (how long he looked before the choices came; the dig: how much showed)
  if (c.dig) { c.sig.gateFrac = +c.dig.frac.toFixed(3); c.sig.gateKey = +c.dig.keyFrac.toFixed(3); }
  c.cards.forEach((b, i) => T.after(i * step, () => {
    if (g.cur !== c) return;
    b.classList.add('in'); b.classList.remove('slot');
    T.game.audio.sfx('pop', { gain: 0.35 });
    if (slow) sayName(T, c.R.choices[i][0]);
    if (!i) c.lastAct = g.clock;
    if (i === c.cards.length - 1) { c.on = true; c.shownAt = c.lastAct = g.clock; T.busy = false; T.lookAtHim(); }
  }));
}

function tap(T, i) {
  const g = T.g, c = g?.cur, G = T.game; if (!c) return;
  const b = c.cards[i];
  // (a picture can be picked as soon as it is there; "fast" is counted from the last one coming)
  if (!b.classList.contains('in') || c.done || b.classList.contains('fade') || g.clock < c.lockUntil) { T.nope(b); return; }
  const [sp, seed, stage] = c.R.choices[i], dt = c.on ? g.clock - c.shownAt : 0, firstPick = c.sig.wrong === 0;
  c.lastAct = g.clock;
  if (!c.tapped) { c.tapped = true; G.coach?.hide('gWhois'); } // (he tapped a picture: what the first round's hand teaches, #191)
  if (firstPick && dt < RUSH) c.sig.fast = true;
  if (sp === c.R.target[0]) { if (c.taught) T.shown?.(); found(T, c, i); return; } // (after the first round's lesson showed it: his level holds, Table.shown)
  // another one: it shakes its head ("not me!", its own voice), its name is said, it steps back dimmed (out of this round)
  c.sig.wrong++; T.wrong();
  if (firstPick && dt < RUSH) { c.sig.rushed = true; g.extra = Math.min(1.8, g.extra + 0.5); } // (rushing: the next look is longer)
  b.classList.add('no', 'fade');
  G.audio.voice(SPECIES[sp]?.voice ?? 'grunt', stage, 'no', 0, seed);
  T.after(0.55, () => sayName(T, sp));
  c.lockUntil = g.clock + LOCK;
  for (const k of c.cards) k.classList.add('hold');
  T.after(LOCK, () => { for (const k of c.cards) k.classList.remove('hold'); });
  // the friend looks at it, back at the clue, tilts its head ("look again"); never a head shake at him
  T.lookAt(b);
  T.after(0.8, () => { if (g.cur === c && !c.done) T.lookAt(c.clue.el); });
  T.after(1.3, () => { if (g.cur === c && !c.done) T.actor?.play('peek', true); });
  // a little more to look at: the bush slides aside, the peeker comes further out, the close-up zooms out, a sparkle
  c.clue.easier();
  if (c.R.kind !== 'dig') c.clue.compare(sp);
}

function found(T, c, i, friend = false) {
  const g = T.g, G = T.game, A = T.actor, b = c.cards[i], [sp] = c.R.target;
  c.done = true; T.busy = true;
  Object.assign(c.sig, { done: true, first: c.sig.wrong === 0, t: c.on ? +Math.max(0, g.clock - c.shownAt).toFixed(2) : 0 });
  if (!c.sig.rushed) g.extra = Math.max(0, g.extra - 0.25); // (a calm round: the look gets back towards its length)
  b.classList.add('found');
  for (const k of c.cards) if (k !== b) k.classList.add('fade');
  c.clue.reveal();
  G.audio.sfx('chime');
  T.after(c.R.kind === 'dig' ? 1.9 : 0.3, () => sayName(T, sp));
  T.lookAt(b);
  if (sp === A?.data.sp) { // "it's me!": it spins and hops, and calls its own call
    T.after(0.5, () => { T.lookAtHim(); A?.play('spin', true); });
    T.after(1.5, () => { A?.play('hop', true); A?.say('call', 0.3); });
  } else T.after(c.R.kind === 'dig' ? 2.1 : 0.45, () => { T.lookAtHim(); A?.play('cheer', true); });
  if (friend) T.stepped(); else T.right(b); // (the friend's pick is not his right answer: it would raise the hit rate the random-tapping sign reads, #210; b: a hint that showed it counts, #216)
  T.progress(g.at + 1, g.rounds.length); // (the table's one row of rings: one a round)
  // (the next round's pictures are drawn now, while this one shines: a snapshot costs 50–100 ms on a slow tablet)
  const next = g.rounds[g.at + 1];
  if (next) T.after(0.7, () => { try { if (next.kind !== 'dig') { dinoSide(G.icons, ...next.target.slice(0, 3), true); dinoSide(G.icons, ...next.target.slice(0, 3), false); } for (const p of next.choices) G.icons.dino(p[0], p[1], p[2], false, p[3]); } catch { /* (drawn when needed) */ } });
  T.after(c.R.kind === 'dig' ? 4.2 : SHOW_RIGHT, () => {
    if (T.g !== g) return;
    if (++g.at < g.rounds.length) { G.audio.sfx('whoosh', { gain: 0.6 }); round(T); return; }
    g.over = true;
    T.finish();
  });
}

/**
 * The first round of his first games in his park (#191, notes/games/pt3/release.md 3: it teaches "tap a picture"): 5 s
 * after the pictures are in, if he has tapped none, the friend looks at the right one, it wiggles, and the coach's hand
 * taps it (again after 6, 10 … s while he waits). Not a hint (#211): the table never hears of it (no T.hint, his pick after
 * it is his own). Learned after two finished games (the table counts `lesson`); out of the way of the hint ladder.
 */
const TEACH_AT = 5;
function teach(T, c) {
  const g = T.g, C = T.game.coach;
  if (T.lad?.on && C?.cur?.skill === 'gWhois') C.hide('gWhois'); // (the hint ladder on: its hints alone)
  if (!g.teach || g.at !== 0 || !c.on || c.done || c.tapped || !C || C.learned('gWhois') || g.clock - c.shownAt < TEACH_AT) return;
  const b = c.cards.find((x) => x.dataset.sp === c.R.target[0] && !x.classList.contains('fade'));
  if (!b) return;
  if (!c.taught) {
    c.taught = true;
    T.lookAt(b);
    b.classList.remove('wiggle'); void b.offsetWidth; b.classList.add('wiggle');
    T.after(2.5, () => { if (g.cur === c && !c.done) T.lookAtHim(); });
  }
  C._want('gWhois', { key: 'gWhois#' + C.idOf(c), at: { el: b, dy: 0.45 }, gesture: 'tap', prio: 90, when: () => g.cur === c && !c.done && !c.tapped && !T.lad?.on });
}

/** The friend acts the mystery out: a roar, a stamp and a charge, a long neck, a tail swish, a honk, a bonk, little hops. */
function charade(T, c) {
  const g = T.g, A = T.actor; if (!A || c.done) return;
  c.sig.charade = true; c.charaded = true;
  T.hint('nudge', c.cards.find((b) => b.dataset.sp === c.R.target[0]) ?? null); // (a hint for a pause that shows the answer: his right pick after it, or a pause past twice a round's, counts it: #216, #219)
  const act = charadeOf(c.R.target[0]);
  T.waveT = Math.max(T.waveT ?? 0, T.game.time + 2.3); // (a pat meanwhile does not cut the clue short with a giggle: the table's tapScene waits, review of #181)
  T.lookAtHim();
  if (act === 'honk') { A.play('ooh', true); A.say('call', 0.35); }
  else if (act === 'hops') { A.play('hop', true); T.after(0.95, () => A.play('hop', true)); }
  else A.play(act, true);
  g.charades = (g.charades ?? 0) + 1;
  T.after(2.2, () => { if (g.cur === c && !c.done) T.lookAt(c.clue.el); });
}

// ------------------------------------------------------------------ the layout: the clue big, the choices in a row under it or a column beside it
export function arrange(w, h, n, aspect, dig) {
  const gap = Math.max(8, Math.min(w, h) * 0.03), top = 0; // (the rounds' rings are the table's shared row, above the board)
  const fit = (rw, rh) => { // (the clue's frame in a region: its aspect kept between bounds)
    const lo = dig ? 1.15 : 1.05, hi = dig ? 2.3 : 2.4, a = clamp(rw / rh, lo, hi);
    const fw = Math.min(rw, rh * a), fh = fw / a; return [fw, fh];
  };
  const opts = [];
  for (const rows of n >= 5 ? [1, 2] : [1]) { // a row under the clue (or two: 5 and 6 pictures on a narrow screen, #189)
    const per = Math.ceil(n / rows), band = rows * Math.min((w - gap * (per - 1)) / per, (h - top) * 0.36 / rows, CARD_MAX) + (rows - 1) * gap;
    const c = (band - (rows - 1) * gap) / rows, [fw, fh] = fit(w, h - top - band - gap), y0 = h - band - Math.max(0, (h - top - band - gap - fh) / 2 - gap);
    const inRow = (i) => Math.min(per, n - Math.floor(i / per) * per); // (the last row centred when it is short)
    opts.push({ c, fw, fh, fx: (w - fw) / 2, fy: top + (h - top - band - gap - fh) / 2,
      cards: (i) => [(w - inRow(i) * c - (inRow(i) - 1) * gap) / 2 + (i % per) * (c + gap), y0 + Math.floor(i / per) * (c + gap)] });
  }
  for (const cols of n >= 5 ? [2, 3] : n === 4 ? [1, 2] : [1]) { // a column (or two, or three) beside it
    const rows = Math.ceil(n / cols), c = Math.min((h - top - gap * (rows - 1)) / rows, (w * 0.34 - gap * (cols - 1)) / cols, CARD_MAX);
    const rw = w - cols * c - gap * cols - gap, [fw, fh] = fit(rw, h - top);
    const used = fw + gap * 2 + cols * c + (cols - 1) * gap, x0 = (w - used) / 2, cy = top + (h - top - (rows * c + (rows - 1) * gap)) / 2;
    opts.push({ c, fw, fh, fx: x0, fy: top + (h - top - fh) / 2, cards: (i) => [x0 + fw + gap * 2 + (i % cols) * (c + gap), cy + Math.floor(i / cols) * (c + gap)] });
  }
  const score = (o) => Math.sqrt(o.fw * o.fh * (dig ? 1.4 : 1)) + 1.6 * Math.min(o.c, 160);
  const best = opts.reduce((a, b) => (score(b) > score(a) ? b : a));
  return { ...best, gap };
}

function layout(T) {
  const g = T.g, L = g?.lay, c = g?.cur; if (!L || !c) return;
  const { w, h } = L, A = arrange(w, h, c.cards.length, 2, c.R.kind === 'dig');
  place(c.clue.el, A.fx, A.fy, A.fw, A.fh);
  c.clue.place(A.fw, A.fh);
  c.cards.forEach((b, i) => { const [x, y] = A.cards(i); place(b, x, y, A.c, A.c); });
}

// ------------------------------------------------------------------ the menu picture: a shadow half behind a bush, three pictures under it
function menuPic(T) {
  const cv = canvas(192, 192), q = cv.getContext('2d'), I = T.game.icons, a = T.actor, sp = a?.data.sp ?? 'trex';
  q.fillStyle = '#fff4d6'; q.beginPath(); q.roundRect(8, 8, 176, 108, 22); q.fill();
  try {
    const s = dinoSide(I, sp, 1, 2, true), asp = s.at.aspect || 2, bw = Math.min(160, 92 * asp), bh = bw / asp;
    q.drawImage(s.canvas, 96 - bw / 2, 108 - bh, bw, bh);
  } catch { /* (no picture: the frame alone) */ }
  q.drawImage(paintBush(mulberry(4)), 12, 64, 76, 56);
  const other = SPECIES_IDS.filter((x) => x !== sp && x !== 'stegosaurus').slice(0, 1)[0];
  [[other, 1, 2, null], [sp, a?.data.seed ?? 1, a?.stage ?? 2, a?.data.outfit ?? null], ['stegosaurus', 1, 2, null]].forEach(([s2, seed, st, wear], i) => {
    const x = 10 + i * 60;
    q.fillStyle = '#ffffffdd'; q.beginPath(); q.roundRect(x, 124, 54, 54, 10); q.fill();
    q.drawImage(I.dino(s2, seed, st, false, wear), x + 2, 126, 50, 50);
  });
  return cv;
}

export default {
  id: 'whois',
  turns: false,
  // his level is the shared rule's (src/dino/skill.js): the table picks the rung (T.rung) and moves save.games.lv.whois
  skill: {
    ...SKILL, signs: (T) => (T.g?.log ? rushSigns(T.g.log, T.g.calm0) : []),
    // (a game with more than one dig took longer for that alone: its time is scaled to a one-dig game's, play test 3)
    adjust: (T, sig) => {
      const k = T.g?.rounds?.filter((x) => x.kind === 'dig').length ?? 1;
      if (k > 1 && Number.isFinite(sig.t)) { const one = SKILL.T(sig.rung); sig.active ??= sig.t; sig.t = +(sig.t * one / (one + DIG_T * (k - 1))).toFixed(1); } // (active: his real seconds, for "left early": skill.js score)
      // (a game with a wrong pick never moves him up: a slow random picker among 3 pictures gets one or none wrong in a
      // third of games, and moved up in 6 of 24; down still as before. The coordinator's decision after the review of #216, P5)
      if ((sig.err ?? 0) > 0) sig.noUp = true;
    },
  },
  /** Its own record: the last game's mysteries (not dealt first again), games played, rounds since he last rushed one
   * (the rushing sign); `level` is wave 1's own level, kept only for the first rung of the shared record (SKILL.start). */
  clean(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const out = { played: Math.max(0, r.played | 0), calm: Number.isFinite(r.calm) ? clamp(r.calm | 0, 0, 99) : 6, last: Array.isArray(r.last) ? r.last.filter((s) => typeof s === 'string').slice(0, 4) : [] };
    if (Number.isFinite(r.level)) out.level = clamp(Math.round(r.level), 0, V1_TOP); // (on the first ladder: SKILL.start maps it)
    return out;
  },
  endGame(rec, r, o = {}) {
    const g = LIVE.get(rec); if (!g) return;
    rec.calm = calmAfter(g.log, g.calm0);
    if (!o.left) rec.played = (rec.played | 0) + 1;
    rec.last = g.rounds.map((x) => x.target[0]);
    LIVE.delete(rec);
  },

  pic: (T) => menuPic(T),

  start(T, rec) {
    const G = T.game, level = clamp(T.rung ?? 0, 0, MAX_LEVEL);
    const own = T.pics(SPECIES_IDS.length).filter(([sp]) => G.save.dinos.some((d) => d.sp === sp));
    const g = { rec, level, explore: !!T.explore, calm0: rec.calm ?? 6, rounds: forced ? (typeof forced === 'function' ? forced(level, own, T.rnd) : forced) : deal(level, own, T.rnd, rec.last),
      at: 0, log: [], clock: 0, extra: 0, over: false, lay: null, cur: null, charades: 0, teach: !!T.teach };
    forced = null;
    LIVE.set(rec, g);
    T.g = g; // (round() reads it: the table sets it again from what start returns)
    T.progress(0, g.rounds.length); // (the table's shared row of rings at the top of the board: one a round)
    round(T);
    return g;
  },

  // (a tap on the friend is a pat, as in every game: the table's giggle, never a hint. It used to mean "help me" and act
  // the mystery out; the owner, 30 Dec 2026, #215: "a 3 year old will not understand it … we will want to pet the dino
  // during the game". His help comes unasked: the act-out when he hesitates, then the table's hint ladder.)

  layout(T, w, h) { if (!T.g) return; T.g.lay = { w, h }; layout(T); },
  dinoTurn() {},
  result: (T) => (T.g?.over ? 1 : null),

  /** The table's hint ladder, rungs 1 to 3 (#192): the right picture (the table makes it glow and wiggle, the friend looks,
   * then peeks, then walks there); in the dig before the pictures, the telling part's sand sparkles and the friend digs
   * one big pawful there. */
  nudge(T) {
    const c = T.g?.cur; if (!c || c.done) return null;
    if (!c.on) { if (c.dig) { paw(T, c, c.dig, true); return sparkle(c.dig, true); } return null; }
    c.sig.nudged = true;
    return c.cards.find((b) => b.dataset.sp === c.R.target[0]) ?? null;
  },

  /** The ladder's last rung: the friend does it with him. Its footprint comes onto the right picture and picks it (a helped
   * round: a hint, so the game never moves him up); in the dig, it digs the telling part open and the pictures come. */
  help(T) {
    const g = T.g, c = g?.cur; if (!c || c.done || T.busy) return false;
    if (!c.on) {
      const d = c.dig; if (!d?.ready || c.opening) return false; // (opening: the pictures are coming)
      paw(T, c, d, true); T.after(0.5, () => g.cur === c && paw(T, c, d, true));
      T.after(1.1, () => { if (g.cur === c && !c.on && !c.opening && !c.done) { T.game.audio.sfx('find', { gain: 0.6 }); T.actor?.play('ooh', true); showChoices(T, c); } });
      c.sig.helped = true;
      return true;
    }
    if (g.clock < c.lockUntil) return false;
    const i = c.cards.findIndex((b) => b.dataset.sp === c.R.target[0]); if (i < 0) return false;
    c.sig.nudged = c.sig.helped = true;
    T.lookAt(c.cards[i]);
    T.point(c.cards[i], () => { if (g.cur === c && !c.done) found(T, c, i, true); });
    return true;
  },

  tick(T, dt) {
    const g = T.g, c = g?.cur; if (!c) return;
    g.clock += dt;
    c.clue.tick?.(dt);
    // hesitation: the friend acts the mystery out once on its own (twice a round's look: 15 s, 18 s with 4 pictures, #219)
    if (c.on && !c.done && !c.charaded && g.clock - c.lastAct > HESITATE(g.level)) charade(T, c);
    teach(T, c);
  },
  lesson: 'gWhois',

  end() { return 1.0; },

  state(T) {
    const g = T.g, c = g.cur, R = c?.R, d = c?.dig;
    return { level: g.level, at: g.at, rounds: g.rounds.length, kinds: g.rounds.map((x) => x.kind), kind: R?.kind, target: R?.target[0], targetStage: R?.target[2],
      choices: R?.choices.map((p) => p[0]), on: !!c?.on, done: !!c?.done, locked: c && c.lockUntil > g.clock ? Math.max(0.01, +(c.lockUntil - g.clock).toFixed(2)) : 0, // (never 0 while it still holds: a test tapping at 0 must not hit the lock)
      over: g.over,
      faded: c ? c.cards.filter((b) => b.classList.contains('fade')).map((b) => b.dataset.sp) : [], clock: +g.clock.toFixed(2), extra: g.extra,
      log: g.log.map((s) => ({ ...s })), charades: g.charades, rec: { ...g.rec }, explore: g.explore, signs: rushSigns(g.log, g.calm0),
      dig: d ? { ready: d.ready, frac: +d.frac.toFixed(3), keyFrac: +d.keyFrac.toFixed(3), prog: +d.prog.toFixed(2), pts: d.sand?.length ?? 0, keyN: d.keyN ?? 0, boulder: !!d.boulder, digs: d.digs, sniffAt: d.sniffAt } : null,
      levels: LEVELS.length };
  },

  css: `
@keyframes wpop { 0% { transform: scale(.4); opacity: 0; } 70% { transform: scale(1.08); opacity: 1; } 100% { transform: none; } }
.gtable .g-whois .wclue { position: absolute; border-radius: 22px; overflow: hidden; pointer-events: none;
  background: radial-gradient(ellipse at 50% 30%, #fffbe9 0 35%, #ffe9a8 75%, #f6d98a 100%); box-shadow: 0 0 0 5px #fff, 0 8px 18px #0003; animation: wpop .45s ease-out; }
.gtable .g-whois .wclue::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 9%; background: #b9d77a; box-shadow: 0 -3px 0 #a3c765; }
.gtable .g-whois .wpic { position: absolute; transform-origin: 0 0; transition: left .8s cubic-bezier(.3,.7,.4,1), transform .7s ease-out; z-index: 1; }
.gtable .g-whois .wpic > canvas { position: absolute; inset: 0; width: 100%; height: 100%; transition: opacity .5s; }
.gtable .g-whois .wpic.flip > canvas { transform: scaleX(-1); }
.gtable .g-whois .wpic .col { opacity: 0; }
.gtable .g-whois .wpic .col.dusk { opacity: 1; filter: grayscale(1) brightness(.42) contrast(1.15); transition: filter .6s; }
.gtable .g-whois .wclue.rev .col { opacity: 1; filter: none; }
.gtable .g-whois .wclue.rev .sil { opacity: 0; }
.gtable .g-whois .wclue.rev .wpic > canvas { animation: whop .5s ease-in-out .35s 3 alternate; }
@keyframes whop { from { translate: 0 0; } to { translate: 0 -7%; } }
.gtable .g-whois .wbush, .gtable .g-whois .wrock { position: absolute; z-index: 2; transition: transform .7s ease-in-out, opacity .7s; }
.gtable .g-whois .wbush > canvas, .gtable .g-whois .wrock > canvas { width: 100%; height: 100%; display: block; }
.gtable .g-whois .wcmp { position: absolute; z-index: 3; border-radius: 10px; background: #ffffffcc; box-shadow: 0 0 0 2px #fff; animation: wpop .35s ease-out; }
.gtable .g-whois .wcmp > canvas { width: 100%; height: 100%; display: block; }
.gtable .g-whois .wcard { position: absolute; border-radius: 18%; background: #fff6e4; box-shadow: 0 0 0 4px #fff, 0 6px 14px #0003; cursor: pointer; touch-action: none;
  opacity: 0; transform: scale(.3); pointer-events: auto; transition: opacity .3s, transform .3s cubic-bezier(.3,1.6,.5,1), box-shadow .3s; }
.gtable .g-whois .wcard .in { position: absolute; inset: 6%; display: grid; place-items: center; }
.gtable .g-whois .wcard .in > canvas { width: 100%; height: 100%; }
.gtable .g-whois .wcard .wfill { position: absolute; inset: 0; border-radius: inherit; opacity: 0; pointer-events: none; }
.gtable .g-whois .wcard.slot { opacity: 1; transform: none; background: #ffffff33; box-shadow: inset 0 0 0 3px #ffffff88; }
.gtable .g-whois .wcard.slot .in { opacity: 0; }
.gtable .g-whois .wcard.slot .wfill { opacity: var(--fill, 0); background: radial-gradient(circle, #fffbe0 0%, #ffe27acc 50%, #ffd53d44 75%, #ffd53d00 100%); transition: opacity .3s; }
.gtable .g-whois .wcard:not(.in):not(.slot) { pointer-events: none; }
.gtable .g-whois .wcard.in { opacity: 1; transform: none; }
.gtable .g-whois .wcard.found { box-shadow: 0 0 0 6px #ffd53d, 0 0 26px 8px #ffe27a; z-index: 1; animation: wfound .6s ease-out; }
@keyframes wfound { 0% { transform: scale(.85); } 60% { transform: scale(1.12) translateY(-6%); } 100% { transform: none; } }
.gtable .g-whois .wcard.fade { opacity: .35; }
.gtable .g-whois .wcard.no { animation: wno .9s ease-in-out; }
@keyframes wno { 0%, 100% { transform: none; } 12% { transform: translateX(-12%) rotate(-9deg); } 26% { transform: translateX(11%) rotate(8deg); } 40% { transform: translateX(-10%) rotate(-7deg); }
  54% { transform: translateX(8%) rotate(6deg); } 68% { transform: translateX(-5%) rotate(-3deg); } 82% { transform: translateX(3%); } }
.gtable .g-whois .wcard.wiggle { animation: gnope .45s ease-in-out; }
.gtable[data-turn="0"] .g-whois .wcard.in:not(.fade):not(.found):not(.wiggle):not(.hold):not(.no) { animation: gbreathe 2.2s ease-in-out infinite; }
.gtable .g-whois .wpatch { position: absolute; border-radius: 24px; overflow: hidden; touch-action: none; cursor: pointer; background: #8e6339;
  box-shadow: 0 0 0 7px #7a4f28, 0 0 0 11px #d9a066aa, 0 10px 24px #0005; }
.gtable .g-whois .wpatch canvas { position: absolute; left: 0; top: 0; width: 100%; height: 100%; display: block; pointer-events: none; }
.gtable .g-whois .fsand, .gtable .g-whois .frock { transition: opacity 1.1s ease-out, transform 1.1s ease-out; }
.gtable .g-whois .fsand.gone { opacity: 0; transform: translate(6%, -3%) scale(1.05); }
.gtable .g-whois .frock.gone { opacity: 0; transform: translateY(8%); }
.gtable .g-whois .fbones.glow { animation: fglow 0.9s ease-in-out infinite alternate; }
@keyframes fglow { from { filter: drop-shadow(0 0 3px #fff6c0) brightness(1); } to { filter: drop-shadow(0 0 16px #ffe066) drop-shadow(0 0 6px #fff) brightness(1.12); } }
.gtable .g-whois .fpuff { position: absolute; border-radius: 50%; background: radial-gradient(circle, #f7e2a8 0%, #e8c477cc 55%, #e8c47700 72%); pointer-events: none; animation: fpuff .85s ease-out forwards; }
@keyframes fpuff { from { transform: translate(0, 0) scale(.6); opacity: .95; } to { transform: translate(var(--dx), var(--dy)) scale(1.6); opacity: 0; } }
.gtable .g-whois .ffocus { position: absolute; width: 2px; height: 2px; pointer-events: none; }
.gtable .g-whois .fsniff { position: absolute; pointer-events: none; opacity: 0; border-radius: 50%; background: radial-gradient(circle, #fffbe8 0%, #f3d488 22%, #d9a54fbb 46%, #b8823b66 58%, #b8823b00 70%); }
.gtable .g-whois .fsniff.wiggle { animation: fsniff 2.8s ease-in-out; }
@keyframes fsniff { 0% { opacity: 0; transform: scale(.6); } 10% { opacity: 1; transform: scale(1.05) rotate(-8deg); } 20% { transform: scale(.95) rotate(7deg); }
  30% { transform: scale(1.06) rotate(-6deg); } 40% { transform: scale(.97) rotate(5deg); } 50% { transform: scale(1.04) rotate(-3deg); } 60% { transform: scale(1) rotate(0); } 85% { opacity: 1; } 100% { opacity: 0; } }
.gtable .g-whois .fsniff i { position: absolute; width: 32%; height: 32%; background: #fff; clip-path: polygon(50% 0, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0 50%, 39% 39%);
  filter: drop-shadow(0 0 2px #e07b00) drop-shadow(0 0 7px #ffd23f); opacity: 0; }
.gtable .g-whois .fsniff.wiggle i { animation: ftwinkle .9s ease-in-out 3; }
.gtable .g-whois .fsniff i:nth-child(1) { left: 10%; top: 14%; } .gtable .g-whois .fsniff i:nth-child(2) { left: 62%; top: 6%; animation-delay: .2s; }
.gtable .g-whois .fsniff i:nth-child(3) { left: 40%; top: 40%; animation-delay: .4s; } .gtable .g-whois .fsniff i:nth-child(4) { left: 70%; top: 62%; animation-delay: .1s; }
.gtable .g-whois .fsniff i:nth-child(5) { left: 16%; top: 66%; animation-delay: .3s; }
@keyframes ftwinkle { 0%, 100% { opacity: 0; transform: scale(.3) rotate(0); } 50% { opacity: 1; transform: scale(1.1) rotate(45deg); } }
.gtable .g-whois .fdino { position: absolute; pointer-events: none; opacity: 0; transform: translateX(60%) scale(.4); transform-origin: 50% 100%; z-index: 2; }
.gtable .g-whois .fdino canvas { width: 100%; height: 100%; display: block; filter: drop-shadow(0 6px 8px #0006); }
.gtable .g-whois .fdino.in { opacity: 1; transform: none; animation: fdinoin 1.1s cubic-bezier(.3,.7,.4,1) forwards, fhop .5s ease-in-out 1.1s 4 alternate; }
@keyframes fdinoin { 0% { opacity: 0; transform: translateX(60%) translateY(0) scale(.4); } 30% { opacity: 1; transform: translateX(35%) translateY(-18%) scale(.7); }
  55% { transform: translateX(15%) translateY(0) scale(.85, .78); } 75% { transform: translateX(5%) translateY(-12%) scale(.95); } 100% { opacity: 1; transform: none; } }
@keyframes fhop { from { transform: none; } to { transform: translateY(-9%) scale(1.03, .98); } }
`,
};
