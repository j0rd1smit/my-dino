// Whose shadow? at the games table (#172, the games lab; owner, 28 Dec 2026). Played together (turns: false): one
// dinosaur stands big in colour; below it 3 or 4 dark shadows (the album's mystery-card silhouette, icons.js dino(…, true)).
// He taps the one that is its shadow: it fills in with colour, a chime, the name is said, the dinosaur at the table cheers,
// and a little picture of it goes into the row of rings above (how many rounds are left, without numbers). A wrong shadow
// is never a failure: it turns round and shows who it really is, says that one's name, and turns back. A game is a short
// run of rounds; his own dinosaurs' kinds come first. As his level grows: one look-alike among the shadows (two long
// necks, two horned ones), then 4 shadows, then 4 rounds. When he is stuck, the table's nudge wiggles the right shadow.
import { dinoText } from '../../engine/i18n.js';
import { SPECIES_IDS } from '../../dino/species.js';

const copy = (src) => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return c; };
const el = (tag, cls = '') => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };

/** Kinds that look alike in a shadow (one of these next to its look-alike is the harder version). */
const LOOK = [['brachiosaurus', 'diplodocus'], ['triceratops', 'styracosaurus'], ['parasaurolophus', 'corythosaurus', 'iguanodon'],
  ['trex', 'allosaurus', 'dilophosaurus'], ['velociraptor', 'dilophosaurus', 'therizinosaurus'], ['ankylosaurus', 'stegosaurus'],
  ['spinosaurus', 'allosaurus'], ['pachycephalosaurus', 'iguanodon']];
export const alike = (a, b) => a !== b && LOOK.some((g) => g.includes(a) && g.includes(b));

/** The steps of difficulty: [shadows, look-alikes among them, rounds]. */
export const LEVELS = [[3, 0, 3], [3, 1, 3], [4, 1, 3], [4, 3, 4]];
const MAX_LEVEL = LEVELS.length - 1;
const SHOW_RIGHT = 2.0, SHOW_WRONG = 1.5; // seconds: the found one shines before the next round; a wrong one shows who it is

const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/**
 * A game's rounds (pure): own = his kinds [[sp, seed, stage]…] (the one at the table first), then a target per round with
 * its shadows (the target among them). Level 0 keeps look-alikes apart; higher levels put some in on purpose.
 */
export function deal(level, own, rnd) {
  const [n, look, rounds] = LEVELS[Math.max(0, Math.min(MAX_LEVEL, level | 0))];
  const mine = new Map(own.map((p) => [p[0], p]));
  const pic = (sp) => mine.get(sp) ?? [sp, 1, 2];
  // the targets: his own kinds first (shuffled), then other kinds
  const ownSp = shuffle([...mine.keys()], rnd), rest = shuffle(SPECIES_IDS.filter((s) => !mine.has(s)), rnd);
  const targets = [...ownSp, ...rest].slice(0, rounds);
  return targets.map((sp) => {
    const others = shuffle(SPECIES_IDS.filter((s) => s !== sp), rnd);
    const twins = others.filter((s) => alike(s, sp)), far = others.filter((s) => !alike(s, sp));
    const pick = [];
    for (const s of twins) if (pick.length < Math.min(look, n - 1)) pick.push(s);
    for (const s of far) if (pick.length < n - 1 && (look > 0 || !pick.some((p) => alike(p, s)))) pick.push(s);
    for (const s of far) if (pick.length < n - 1 && !pick.includes(s)) pick.push(s); // (never short)
    return { target: pic(sp), shadows: shuffle([sp, ...pick], rnd).map(pic) };
  });
}

/** One round on the board: the dinosaur in colour, its shadows below. */
function round(T) {
  const g = T.g, R = g.rounds[g.at];
  g.done = false; g.tries = 0;
  for (const c of g.choices) c.remove();
  g.target.innerHTML = '';
  g.target.append(T.dinoPic(...R.target));
  g.target.classList.remove('pop'); void g.target.offsetWidth; g.target.classList.add('pop');
  g.choices = R.shadows.map(([sp, seed, stage], i) => {
    const b = el('div', 'shc'); b.dataset.i = i; b.dataset.sp = sp;
    const inner = el('div', 'in'), sil = el('div', 'sil'), col = el('div', 'col');
    sil.append(copy(T.game.icons.dino(sp, seed, stage, true)));
    col.append(T.dinoPic(sp, seed, stage));
    inner.append(sil, col); b.append(inner);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (T.touched()) tap(T, i); });
    b.addEventListener('animationend', (e) => { if (e.animationName === 'gnope') b.classList.remove('wiggle'); }); // (then it breathes again)
    T.board.append(b);
    return b;
  });
  T.busy = false;
  T.lookAt(g.target);
  T.after(1.2, () => { if (T.g === g && !g.done) T.lookAtHim(); });
  layout(T);
}


/** Turn a shadow round (on: it shows its colours) with a half-turn. */
function turn(b, on) {
  const inner = b.firstChild;
  inner.classList.remove('turning'); void inner.offsetWidth; inner.classList.add('turning');
  b.classList.toggle('show', on);
}

function tap(T, i) {
  const g = T.g, b = g.choices[i], R = g.rounds[g.at], G = T.game;
  if (!b || !R || g.done || T.busy || b.classList.contains('show')) { if (b) T.nope(b); return; } // (!R: the last round is over, the party is on)
  const sp = R.shadows[i][0];
  if (sp === R.target[0]) { // his: it fills in, a chime, its name, a cheer; a little picture goes into the rings
    g.done = true; T.busy = true; g.found++;
    b.classList.add('found', 'show'); // (it fills in with colour: no turn. Not 'right': the hud hides the children of any .right in table mode)
    for (const c of g.choices) if (c !== b) c.classList.add('fade');
    G.audio.sfx('chime');
    G.speech.say(dinoText(sp).say);
    T.lookAt(b);
    T.after(0.35, () => { T.lookAtHim(); T.actor?.play('cheer', true); });
    const ring = g.rings[g.at]; ring.innerHTML = ''; ring.append(T.dinoPic(...R.target)); ring.classList.add('got');
    T.after(SHOW_RIGHT, () => {
      if (T.g !== g) return;
      if (++g.at < g.rounds.length) { G.audio.sfx('whoosh', { gain: 0.6 }); round(T); return; }
      g.over = true;
      // his level moves by how it went: few wrong shadows, a step up; many, a step down (the record is saved at the end)
      const rec = g.rec;
      if (g.wrong <= 1) rec.level = Math.min(MAX_LEVEL, rec.level + 1);
      else if (g.wrong > g.rounds.length) rec.level = Math.max(0, rec.level - 1);
      T.finish();
    });
    return;
  }
  // another one: it turns round and shows who it is, says its own name, and turns back (learning, never failing)
  g.wrong++; g.tries++;
  turn(b, true);
  G.audio.sfx('pop', { gain: 0.5 });
  G.speech.say(dinoText(sp).say);
  T.lookAt(b);
  if (g.tries === 2) T.after(0.5, () => T.actor?.play('peek', true)); // ("hmm, which one?")
  T.after(SHOW_WRONG, () => { if (T.g === g && b.isConnected && !b.classList.contains('found')) turn(b, false); });
}

function layout(T) {
  const g = T.g, L = g?.lay; if (!L) return;
  const { w, h } = L, n = g.choices.length, gap = Math.max(8, Math.min(w, h) * 0.03);
  const ringH = Math.min(46, Math.max(28, h * 0.09));
  // the shadows in one row, or 2 × 2 when that gives them more room (a tall board)
  let best = null;
  for (const cols of n === 4 ? [4, 2] : [n]) {
    const rows = Math.ceil(n / cols);
    const c = Math.min((w - gap * (cols - 1)) / cols, ((h - ringH - gap * (rows + 2)) * 0.55) / rows, 220);
    if (!best || c > best.c) best = { cols, rows, c };
  }
  const { cols, rows, c } = best;
  const tS = Math.min(w * 0.7, h - ringH - rows * c - gap * (rows + 2), 340);
  const used = ringH + gap + tS + gap + rows * c + (rows - 1) * gap, y0 = Math.max(0, (h - used) / 2);
  // the rings: one per round, small, in a row at the top
  const rs = ringH * 0.92, rw = g.rings.length * rs + (g.rings.length - 1) * rs * 0.3;
  g.rings.forEach((r, i) => Object.assign(r.style, { left: `${(w - rw) / 2 + i * rs * 1.3}px`, top: `${y0}px`, width: `${rs}px`, height: `${rs}px` }));
  Object.assign(g.target.style, { left: `${(w - tS) / 2}px`, top: `${y0 + ringH + gap}px`, width: `${tS}px`, height: `${tS}px` });
  const top = y0 + ringH + gap + tS + gap;
  g.choices.forEach((b, i) => {
    const r = Math.floor(i / cols), k = i % cols, inRow = Math.min(cols, n - r * cols), x0 = (w - inRow * c - (inRow - 1) * gap) / 2;
    Object.assign(b.style, { left: `${x0 + k * (c + gap)}px`, top: `${top + r * (c + gap)}px`, width: `${c}px`, height: `${c}px` });
  });
}

export default {
  id: 'shadow',
  turns: false,
  clean: (raw) => ({ level: Number.isFinite(raw?.level) ? Math.max(0, Math.min(MAX_LEVEL, Math.round(raw.level))) : 0, played: Number.isFinite(raw?.played) ? raw.played : 0 }),
  endGame(rec, r, o = {}) { if (!o.left) rec.played = (rec.played ?? 0) + 1; },

  pic(T) {
    const c = document.createElement('canvas'); c.width = c.height = 192;
    const g = c.getContext('2d'), I = T.game.icons, a = T.actor;
    g.fillStyle = '#fff4d6'; g.beginPath(); g.arc(66, 66, 56, 0, Math.PI * 2); g.fill();
    g.drawImage(I.dino(a.data.sp, a.data.seed, a.stage), 14, 14, 104, 104);
    const sp2 = SPECIES_IDS.find((s) => s !== a.data.sp && !alike(s, a.data.sp)) ?? 'stegosaurus';
    for (const [x, sp] of [[100, a.data.sp], [36, sp2]]) {
      g.fillStyle = '#ffffffaa'; g.beginPath(); g.roundRect(x, 116, 64, 64, 12); g.fill();
      g.drawImage(I.dino(sp, sp === a.data.sp ? a.data.seed : 1, sp === a.data.sp ? a.stage : 2, true), x + 2, 118, 60, 60);
    }
    return c;
  },

  start(T, rec) {
    const own = T.pics(SPECIES_IDS.length).filter(([sp]) => T.game.save.dinos.some((d) => d.sp === sp));
    const g = { rec, level: rec.level, rounds: deal(rec.level, own, T.rnd), at: 0, found: 0, wrong: 0, tries: 0, done: false, over: false, choices: [], lay: null };
    g.target = el('div', 'shtarget');
    g.rings = g.rounds.map(() => el('div', 'shring'));
    T.board.append(g.target, ...g.rings);
    T.g = g; // (round() reads it: the table sets it again from what start returns)
    round(T);
    return g;
  },

  layout(T, w, h) { if (!T.g) return; T.g.lay = { w, h }; layout(T); },
  result: (T) => (T.g?.over ? 1 : null),
  nudge: (T) => (T.g.done ? null : T.g.choices.find((b) => b.dataset.sp === T.g.rounds[T.g.at].target[0]) ?? null),
  state: (T) => { const g = T.g, R = g.rounds[g.at]; return { level: g.level, at: g.at, rounds: g.rounds.length, n: R?.shadows.length, target: R?.target[0], shadows: R?.shadows.map((p) => p[0]), found: g.found, wrong: g.wrong, done: g.done, over: g.over, targets: g.rounds.map((x) => x.target[0]) }; },

  css: `
.gtable .g-shadow .shtarget { position: absolute; border-radius: 50%; background: radial-gradient(circle, #fffbe9 0 55%, #ffe9a8 72%, #ffe9a800 73%); display: grid; place-items: center; pointer-events: none; }
.gtable .g-shadow .shtarget > canvas { width: 86%; height: 86%; }
.gtable .g-shadow .shtarget.pop { animation: shpop .45s ease-out; }
@keyframes shpop { 0% { transform: scale(.4); opacity: 0; } 70% { transform: scale(1.08); opacity: 1; } 100% { transform: none; } }
.gtable .g-shadow .shc { position: absolute; border-radius: 18%; background: #fff6e4; box-shadow: 0 0 0 4px #fff, 0 6px 14px #0003; cursor: pointer; touch-action: none; transition: opacity .4s, box-shadow .3s; }
.gtable .g-shadow .shc .in { position: absolute; inset: 6%; }
.gtable .g-shadow .shc .in.turning { animation: shturn .5s ease-in-out; }
@keyframes shturn { 0%, 100% { transform: scaleX(1); } 50% { transform: scaleX(0); } }
.gtable .g-shadow .shc .sil, .gtable .g-shadow .shc .col { position: absolute; inset: 0; display: grid; place-items: center; transition: opacity 0s .25s; }
.gtable .g-shadow .shc .sil > canvas, .gtable .g-shadow .shc .col > canvas { width: 100%; height: 100%; }
.gtable .g-shadow .shc .col { opacity: 0; }
.gtable .g-shadow .shc.show .col { opacity: 1; }
.gtable .g-shadow .shc.show .sil { opacity: 0; }
.gtable .g-shadow .shc.found .col, .gtable .g-shadow .shc.found .sil { transition: opacity .35s; }
.gtable .g-shadow .shc.found .in { animation: shfill .5s ease-out; }
@keyframes shfill { 0% { transform: scale(.8); } 60% { transform: scale(1.1); } 100% { transform: none; } }
.gtable .g-shadow .shc.found { box-shadow: 0 0 0 6px #ffd53d, 0 0 26px 8px #ffe27a; z-index: 1; }
.gtable .g-shadow .shc.fade { opacity: .35; }
.gtable .g-shadow .shc.wiggle { animation: gnope .45s ease-in-out; }
.gtable .g-shadow .shring { position: absolute; border-radius: 50%; box-shadow: inset 0 0 0 3px #fff9; background: #0000001a; display: grid; place-items: center; overflow: hidden; pointer-events: none; }
.gtable .g-shadow .shring.got { background: #fff6e4; box-shadow: 0 0 0 3px #ffd53d; animation: shpop .4s ease-out; }
.gtable .g-shadow .shring > canvas { width: 92%; height: 92%; }
.gtable[data-turn="0"] .g-shadow .shc:not(.show):not(.fade):not(.wiggle) { animation: gbreathe 2.2s ease-in-out infinite; }
`,
};
