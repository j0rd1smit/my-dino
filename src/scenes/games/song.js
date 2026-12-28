// Copy the song at the games table (#173, the games lab; owner, 28 Dec 2026). Played together (turns: false): four big
// round stones in the colours of the park's singing stepping stones (decor.js 'stones': red, yellow, green, blue, each
// with its own note of the same scale) sing a short tune, each lighting up as it sings, and the dinosaur at the table
// looks at each one. Then it is his turn: each tap lights and sings that stone. Right all the way: the dinosaur cheers and
// the next tune is the same one with one note more. A wrong note: no buzzer, the stones just play the tune again, a
// little slower, and he tries again (nothing lost). A game is TUNES tunes; when the same tune has been played again
// REPLAYS times and he misses once more, it ends kindly anyway (a party, never a fail). While the tune plays, a tap on a
// stone only boops softly. His level (the first tune's length, 2 … 5) grows with him in the record.
const el = (tag, cls = '') => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };

// [colour, its note in the park's scale (audio.js 'note' n)]: the stepping stones' red, yellow, green and blue
const STONES = [['#ff5a4e', 0], ['#ffd84a', 2], ['#6fd06a', 3], ['#5ab0ff', 4]];
const TUNES = 3; // tunes in a game
const REPLAYS = 2; // a tune played again this often, and a miss once more: the game ends kindly
const MIN = 2, MAX = 5; // the first tune's length (his level)
const GAP = 0.62; // s between two notes the first time; each replay 35 % slower
const MAX_D = 210; // px: a stone on a desktop

/** A tidy record (kept in place: the table keeps the same object for the whole game). */
function clean(raw) {
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  r.level = Number.isFinite(r.level) ? Math.max(MIN, Math.min(MAX, Math.round(r.level))) : MIN;
  r.played = Number.isFinite(r.played) ? Math.max(0, r.played | 0) : 0;
  return r;
}

/** A note that is not the one before it (a tune that hops about is easier to follow than one stone twice). */
function nextNote(T, tune) {
  const last = tune[tune.length - 1];
  let n = Math.floor(T.rnd() * STONES.length);
  if (n === last) n = (n + 1 + Math.floor(T.rnd() * (STONES.length - 1))) % STONES.length;
  return n;
}

/** Stone i lights up and sings (hold: seconds it stays lit). */
function sing(T, i, hold = 0.42) {
  const g = T.g, s = g.stones[i];
  s.classList.remove('lit'); void s.offsetWidth; s.classList.add('lit');
  T.game.audio.sfx('note', { n: STONES[i][1] });
  const k = (g.litN[i] = (g.litN[i] ?? 0) + 1);
  T.after(hold, () => { if (g.litN[i] === k) s.classList.remove('lit'); });
  const n = el('i', 'snote'); n.textContent = '\u266a'; s.append(n); setTimeout(() => n.remove(), 1000); // (a note floats up)
}

/** The stones play the tune (slower on a replay); then it is his turn. */
function play(T) {
  const g = T.g, gap = GAP * (1 + 0.35 * g.replays);
  g.phase = 'tune'; g.pos = 0; T.busy = true;
  g.tune.forEach((n, k) => T.after(0.55 + k * gap, () => {
    sing(T, n, gap * 0.7);
    T.lookAt(g.stones[n]);
    if (k === 0 && T.actor?.bubbleAnchor) T.game.fx.notes(T.actor.bubbleAnchor(), 1); // (it listens along)
  }));
  T.after(0.55 + g.tune.length * gap + 0.15, () => {
    if (g.phase !== 'tune') return;
    g.phase = 'his'; T.busy = false; T.idle = 0;
    T.lookAtHim();
  });
}

function right(T) {
  const g = T.g, A = T.actor;
  g.phase = 'party'; T.busy = true; g.tunesDone++;
  g.dots[g.tunesDone - 1]?.classList.add('on');
  T.after(0.45, () => { T.game.audio.sfx('twinkle'); T.lookAtHim(); A?.play(['cheer', 'hop', 'cheer'][(g.tunesDone - 1) % 3], true); });
  if (g.tunesDone >= TUNES) { T.after(1.7, () => done(T, 'all')); return; }
  T.after(2.3, () => { g.tune.push(nextNote(T, g.tune)); g.replays = 0; play(T); });
}

function wrong(T) {
  const g = T.g;
  g.phase = 'again'; T.busy = true; g.misses++;
  T.after(0.5, () => { T.actor?.play('peek', true); }); // (a curious tilt of the head: listen again)
  if (g.replays >= REPLAYS) { T.after(1.2, () => done(T, 'kind')); return; }
  g.replays++;
  T.after(1.3, () => play(T));
}

/** The game is over (all its tunes, or kindly): his level moves, then the table's party. */
function done(T, how) {
  const g = T.g, m = T.rec;
  g.done = true; g.how = how;
  if (how === 'all') m.level = Math.min(MAX, g.level + 1);
  else if (g.tunesDone === 0) m.level = Math.max(MIN, g.level - 1); // (not even the first tune: a shorter one next time)
  T.finish();
}

function tap(T, i) {
  const g = T.g, s = g.stones[i];
  if (!T.touched()) return;
  if (g.phase !== 'his' || T.busy) { T.game.audio.sfx('boop', { gain: 0.12 }); return; } // (the tune is playing: it waits)
  for (const x of g.stones) x.classList.remove('hint', 'wiggle');
  sing(T, i);
  T.lookAt(s);
  g.taps++;
  if (i === g.tune[g.pos]) { g.pos++; if (g.pos === g.tune.length) right(T); }
  else wrong(T);
}

export default {
  id: 'song',
  turns: false,
  clean,
  endGame(m) { m.played = (m.played | 0) + 1; }, // (the level moves in done(): it knows how the game went)

  pic() {
    const c = document.createElement('canvas'); c.width = c.height = 192;
    const g = c.getContext('2d');
    [[58, 66], [134, 66], [58, 136], [134, 136]].forEach(([x, y], i) => {
      g.fillStyle = STONES[i][0]; g.strokeStyle = '#fff'; g.lineWidth = 6;
      g.beginPath(); g.arc(x, y, i === 1 ? 36 : 31, 0, Math.PI * 2); g.fill(); g.stroke();
    });
    // a note over the lit one
    g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.ellipse(128, 76, 11, 8, -0.4, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(138, 74); g.lineTo(138, 40); g.quadraticCurveTo(146, 50, 156, 52); g.stroke();
    return c;
  },

  start(T, rec) {
    const g = { level: rec.level, tune: [], pos: 0, phase: 'tune', tunesDone: 0, replays: 0, misses: 0, taps: 0, done: false, litN: [] };
    for (let k = 0; k < rec.level; k++) g.tune.push(nextNote(T, g.tune));
    g.dotRow = el('div', 'sdots'); T.board.append(g.dotRow);
    g.dots = Array.from({ length: TUNES }, () => { const d = el('div', 'sdot'); g.dotRow.append(d); return d; });
    g.stones = STONES.map(([c], i) => {
      const s = el('div', 'sstone'); s.dataset.i = i; s.style.setProperty('--c', c);
      s.addEventListener('pointerdown', (e) => { e.preventDefault(); tap(T, i); });
      T.board.append(s);
      return s;
    });
    T.after(0.6, () => play(T)); // (after the table's whoosh)
    return g;
  },

  layout(T, w, h) {
    const g = T.g; if (!g) return;
    const top = Math.max(26, Math.min(44, h * 0.09)); // the row of dots: a tune done each
    const H = h - top;
    let best = null;
    for (const cols of [4, 2]) {
      const rows = STONES.length / cols, d = Math.min((w / cols) * 0.84, (H / rows) * 0.84, MAX_D);
      if (!best || d > best.d) best = { cols, rows, d };
    }
    const { cols, rows, d } = best, cw = Math.min(w / cols, d * 1.25), ch = Math.min(H / rows, d * 1.25);
    const x0 = (w - cw * cols) / 2, y0 = top + (H - ch * rows) / 2;
    g.stones.forEach((s, i) => {
      const cx = x0 + (i % cols + 0.5) * cw, cy = y0 + (Math.floor(i / cols) + 0.5) * ch + (cols === 4 ? (i % 2 ? 1 : -1) * Math.min(d * 0.12, (H - d) / 2 * 0.8) : 0);
      Object.assign(s.style, { left: `${cx - d / 2}px`, top: `${cy - d / 2}px`, width: `${d}px`, height: `${d}px`, fontSize: `${d * 0.4}px` });
    });
    const ds = top * 0.62;
    Object.assign(g.dotRow.style, { left: '0px', top: `${(top - ds) / 2}px`, width: `${w}px`, height: `${ds}px`, gap: `${ds * 0.6}px` });
    for (const x of g.dots) Object.assign(x.style, { width: `${ds}px`, height: `${ds}px` });
  },

  result: (T) => (T.g?.done ? 1 : null),

  /** Idle: the stone he should tap next glows (and the table wiggles it, the dinosaur peeks at it). */
  nudge(T) {
    const g = T.g; if (g.phase !== 'his') return null;
    const s = g.stones[g.tune[g.pos]]; s.classList.add('hint');
    return s;
  },

  /** The end: a happy run up all four stones. */
  end(T) {
    const g = T.g;
    g.stones.forEach((_, i) => T.after(0.3 + i * 0.14, () => sing(T, i, 0.5)));
    return 1;
  },

  state: (T) => ({ tune: [...T.g.tune], pos: T.g.pos, phase: T.g.phase, tunesDone: T.g.tunesDone, replays: T.g.replays, misses: T.g.misses, level: T.g.level, done: T.g.done, how: T.g.how ?? null }),

  css: `
.gtable .g-song .sstone { position: absolute; border-radius: 50%; touch-action: none; cursor: pointer; z-index: 2;
  background: radial-gradient(circle at 36% 30%, color-mix(in srgb, var(--c), #fff 45%) 0 12%, var(--c) 45%, color-mix(in srgb, var(--c), #000 22%) 100%);
  box-shadow: 0 7px 0 color-mix(in srgb, var(--c), #000 40%), 0 12px 18px #0005; transition: transform .12s ease-out, filter .12s, box-shadow .12s; }
.gtable .g-song .sstone.lit { transform: translateY(-4px) scale(1.12); filter: brightness(1.3) saturate(1.15);
  box-shadow: 0 0 0 6px #fff, 0 0 38px 16px var(--c), 0 0 70px 24px #fff8; }
.gtable .g-song .sstone.hint { animation: shint 1s ease-in-out infinite alternate; }
@keyframes shint { from { box-shadow: 0 7px 0 color-mix(in srgb, var(--c), #000 40%), 0 0 0 0 #fff0; } to { box-shadow: 0 7px 0 color-mix(in srgb, var(--c), #000 40%), 0 0 0 10px #fffc, 0 0 40px 18px var(--c); } }
.gtable .g-song .sstone.wiggle { animation: gnope .45s ease-in-out; }
.gtable .g-song .sstone.hint.wiggle { animation: gnope .45s ease-in-out, shint 1s ease-in-out infinite alternate; }
.gtable .g-song .snote { position: absolute; left: 50%; top: 18%; color: #fff; font-style: normal; font-weight: 900; text-shadow: 0 2px 4px #0006; pointer-events: none; animation: snote 1s ease-out forwards; }
@keyframes snote { from { transform: translate(-50%, 0) scale(.6); opacity: 1; } to { transform: translate(-30%, -120%) scale(1); opacity: 0; } }
.gtable .g-song .sdots { position: absolute; display: flex; justify-content: center; pointer-events: none; }
.gtable .g-song .sdot { border-radius: 50%; background: #0002; box-shadow: inset 0 2px 4px #0003; transition: background .3s, transform .3s; }
.gtable .g-song .sdot.on { background: #ffd53d; box-shadow: 0 0 0 3px #fff, 0 0 14px 4px #ffe27a; transform: scale(1.15); }
`,
};
