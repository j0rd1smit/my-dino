// Test scenarios (owner, December 2026: "example scenarios for testing … scannable with a QR code").
// The parks are in dev/scenarios.json; ?try=<id> on the game loads one into a save slot of its own
// (src/engine/slot.js, src/main.js), so the child's park is never touched. The level pickers (#228: "an option in the
// dev scenarios where I can try the different levels") add &lv=jigsaw.8,memory.3 to every link: main.js writes those
// levels into the scenario's save (src/scenes/games/levels.js applyLevels).
import { qrcode } from '../vendor/qrcode.mjs';
import { GAMES, topOf, name, about } from '../src/scenes/games/levels.js';

const base = new URL('../', location.href);
const list = await fetch('scenarios.json', { cache: 'no-cache' }).then((r) => r.json());
const grid = document.getElementById('grid'), pick = document.getElementById('pick');

/** A QR code drawn on a canvas, with a quiet zone of 4 modules. */
function qr(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(), cell = 6, cv = document.createElement('canvas');
  cv.width = cv.height = (n + 8) * cell;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect((c + 4) * cell, (r + 4) * cell, cell, cell);
  return cv;
}

// one picker a game: "as the scenario has it", or a level with what it is ("8 · 16 pieces, an empty frame …");
// the choice stays in this page's address (#lv=…), so a reload or a shared link keeps it
const kept = new URLSearchParams(location.hash.slice(1)).get('lv') ?? '';
const picks = {};
for (const id of GAMES) {
  const l = document.createElement('label'), s = document.createElement('select');
  s.append(new Option('as the scenario has it', ''));
  for (let r = 0; r <= topOf(id); r++) s.append(new Option(`${r + 1} · ${about(id, r)}`, String(r + 1)));
  const was = kept.split(',').find((x) => x.split('.')[0] === id)?.split('.')[1];
  if (was && [...s.options].some((o) => o.value === was)) s.value = was;
  s.addEventListener('change', render);
  l.append(`${name(id)} (1–${topOf(id) + 1})`, s);
  pick.append(l); picks[id] = s;
}
document.getElementById('clear').addEventListener('click', () => { for (const s of Object.values(picks)) s.value = ''; render(); });

function render() {
  const lv = GAMES.filter((id) => picks[id].value).map((id) => `${id}.${picks[id].value}`).join(',');
  for (const s of Object.values(picks)) s.classList.toggle('set', !!s.value);
  history.replaceState(null, '', lv ? `#lv=${lv}` : location.pathname);
  grid.replaceChildren();
  for (const sc of list) {
    const url = new URL(`?try=${encodeURIComponent(sc.id)}${lv ? `&lv=${lv}` : ''}`, base).href;
    const a = document.createElement('article');
    const h = document.createElement('h2'); h.textContent = sc.title;
    const id = document.createElement('div'); id.className = 'id'; id.textContent = sc.id;
    const p = document.createElement('p'); p.textContent = sc.test;
    const go = document.createElement('a'); go.className = 'go'; go.href = url; go.textContent = 'Open';
    a.append(h, id, qr(url), p, go);
    grid.append(a);
  }
}
render();
