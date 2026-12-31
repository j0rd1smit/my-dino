// Boot: load (or import) the save, build the game, wait for the first tap.
// The first tap matters: browsers only allow sound after a touch.
import { applyTestFlags } from './engine/testflags.js'; // (first: ?seed=N seeds Math.random before any other module runs)
import { Game } from './game.js';
import { expandLadder } from './ladder.js';
import { loadSave, freshSave, saveFromUrl, storeSave } from './engine/save.js';
import { SLOT } from './engine/slot.js';
import { clearPhotos } from './engine/photos.js';
import { t, setLang, detectLang, getLang, onLang, LANGS } from './engine/i18n.js';
import { svgIcon } from './ui/icons.js';
import { isPhone, goSideways, canFullscreen, toggleFullscreen, isFullscreen } from './engine/screen.js';
import { pageParams } from './engine/params.js';

const $ = (id) => document.getElementById(id);
const params = pageParams(); // (the live site: only a test slot's and the owner's tools, engine/params.js #218)
// (the long English title that search engines show; other languages get the short translated name)
const LONG_TITLE = document.title;

/** Little flags for the grown-up's language switch on the start screen (#53). Inline SVG: Windows has no flag emoji. */
const FLAGS = {
  en: { name: 'English', svg: '<svg viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><clipPath id="flag-en-x"><path d="M30,15h30v15zv15h-30zh-30v-15zv-15h30z"/></clipPath><path d="M0,0v30h60v-30z" fill="#012169"/><path d="M0,0L60,30M60,0L0,30" stroke="#fff" stroke-width="6"/><path d="M0,0L60,30M60,0L0,30" clip-path="url(#flag-en-x)" stroke="#c8102e" stroke-width="4"/><path d="M30,0v30M0,15h60" stroke="#fff" stroke-width="10"/><path d="M30,0v30M0,15h60" stroke="#c8102e" stroke-width="6"/></svg>' },
  nl: { name: 'Nederlands', svg: '<svg viewBox="0 0 9 6" preserveAspectRatio="none" aria-hidden="true"><path d="M0,0h9v2H0z" fill="#ae1c28"/><path d="M0,2h9v2H0z" fill="#fff"/><path d="M0,4h9v2H0z" fill="#21468b"/></svg>' },
};

/** Everything on the start screen that has words in it, in the current language. */
function renderStart() {
  $('title').textContent = t('title');
  document.title = getLang() === 'en' ? LONG_TITLE : t('title');
  $('tagline').textContent = t('tagline');
  $('about').textContent = `${t('about_open')}  ›`;
  $('play').setAttribute('aria-label', t('a_play'));
  for (const b of $('langs').children) b.setAttribute('aria-pressed', String(b.dataset.lang === getLang()));
}

/**
 * Tell the stylesheet how big the visible part of the page really is. On phones the address
 * bar comes and goes, and CSS's own 100vh / vmin describe the screen without it.
 */
export function fitViewport() {
  const w = window.innerWidth, h = window.innerHeight;
  const st = document.documentElement.style;
  st.setProperty('--app-h', `${h}px`);
  st.setProperty('--vmin', `${Math.min(w, h) / 100}px`);
}
fitViewport();
window.addEventListener('resize', fitViewport);
window.visualViewport?.addEventListener('resize', fitViewport);

/** A transfer link was opened on a device that already has a park: ask a grown-up. */
function askImport() {
  return new Promise((resolve) => {
    const box = $('ask');
    box.hidden = false; $('loader').hidden = true;
    const p = document.createElement('div'); p.textContent = t('import_q');
    const row = document.createElement('div'); row.className = 'actions';
    const mk = (label, val, cls) => { const b = document.createElement('button'); b.className = `btn ${cls}`; b.textContent = label; b.addEventListener('click', () => { box.hidden = true; box.innerHTML = ''; $('loader').hidden = false; resolve(val); }); return b; };
    row.append(mk(t('import_yes'), true, 'on'), mk(t('import_no'), false, ''));
    box.append(p, row);
  });
}

// a transfer link opened in a page that already runs the game (Android sends links to the open app): only the
// address changed, so read it as a fresh start would (save review, December 2026)
window.addEventListener('hashchange', () => { if (/[#&]s=/.test(location.hash)) { window.game?.persist(); location.reload(); } });

/**
 * A test scenario (dev/scenarios.html, ?try=<id>): its park from dev/scenarios.json goes into the
 * "try" slot (engine/slot.js), never the child's own, and the address becomes ?slot=try so that a
 * reload plays on from where it was. A small "test" label in a corner says so (for the grown-up).
 */
async function tryScenario() {
  const id = params.get('try');
  if (id == null) return;
  // (only ever into the try slot: engine/slot.js makes every page with ?try= play there, whatever its ?slot= says; an empty
  // or odd slot was the real park, and the scenario replaced his park and his photos: the review of #228)
  if (SLOT !== 'try') { console.warn('a scenario plays in the try slot only', SLOT); return; }
  try {
    const list = await fetch(new URL('dev/scenarios.json', location.href), { cache: 'no-cache' }).then((r) => r.json());
    const sc = list.find((x) => x.id === id);
    if (sc) {
      const s = JSON.parse(JSON.stringify(sc.save)); s.unlocked = expandLadder(s.unlocked);
      // (&lv=jigsaw.8,memory.3: his level in those games, picked on dev/scenarios.html (#228); in this test slot only)
      if (params.get('lv')) await import('./scenes/games/levels.js').then((L) => L.applyLevels(s, params.get('lv'))).catch((e) => console.warn('levels not set', e)); // (never in the way of the scenario)
      storeSave(s, { replace: true }); clearPhotos(); // (the slot's own photos)
    } else console.warn('no scenario', id);
  } catch (e) { console.warn('scenario could not be loaded', e); }
  params.delete('try'); params.delete('lv'); params.set('slot', 'try');
  history.replaceState(null, '', location.pathname + '?' + params + location.hash);
}

async function boot() {
  await tryScenario();
  if (SLOT) { const m = document.createElement('div'); m.className = 'slotmark'; m.textContent = `test · ${SLOT}`; document.body.append(m); }
  let save = loadSave();
  setLang(save?.settings.lang ?? detectLang());
  $('title').textContent = t('title');
  if (getLang() !== 'en') document.title = t('title');

  const incoming = await saveFromUrl();
  if (incoming) {
    history.replaceState(null, '', location.pathname + location.search);
    if (incoming.dinos.length && (!save || !save.dinos.length || await askImport())) { save = incoming; storeSave(save, { replace: true }); clearPhotos(); } // (a link carries no photos: the ones here belonged to the park it replaced, #19)
  }
  save ??= freshSave();

  const game = new Game({ canvas: $('stage'), hudRoot: $('hud'), save, params });
  window.game = game; // handy for debugging and for the smoke test
  applyTestFlags(game); // (?calm=1, ?fixed=1: tests only, engine/testflags.js)

  const start = $('start'), play = $('play');
  const go = () => {
    if (start.classList.contains('gone') || start.classList.contains('reading')) return;
    start.classList.add('gone');
    game.start(); // (first: the sound and the voice start in this tap; a full-screen request uses the tap up, camera review)
    // a phone goes full screen and sideways, where the browser lets it (#70; a grown-up can switch it off)
    if (isPhone() && game.save.settings.sideways !== false) goSideways();
    setTimeout(() => { start.hidden = true; }, 600);
  };
  play.innerHTML = svgIcon('play');
  $('loader').hidden = true;
  play.hidden = false;
  start.classList.remove('loading');
  // start on release: iOS only counts pointerup / click as the gesture that may start sound
  for (const ev of ['pointerup', 'click']) start.addEventListener(ev, (e) => { if (!$('ask').hidden) return; e.preventDefault(); go(); });
  start.addEventListener('pointerdown', () => play.classList.add('pressed'));
  play.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') go(); });
  // a phone is played sideways (owner, #84): held upright, a picture of a phone turning sideways covers
  // everything (no words) and the park waits, time standing still; a tap on it asks for full screen
  // sideways where the browser can (Android), else he turns it himself (an iPhone cannot be locked)
  const turn = $('turn');
  turn.innerHTML = svgIcon('turn');
  const checkTurn = () => {
    const on = isPhone() && window.innerHeight > window.innerWidth * 1.05;
    if (on === !turn.hidden) return;
    turn.hidden = !on;
    game.setTurned(on);
  };
  turn.addEventListener('pointerup', (e) => { e.preventDefault(); if (game.save.settings.sideways !== false) goSideways(); });
  window.addEventListener('resize', checkTurn);
  window.addEventListener('orientationchange', () => setTimeout(checkTurn, 250));
  setInterval(checkTurn, 600); // (iOS can report a turn late, without an event: camera review of #70)
  checkTurn();
  // for a parent who wants to know what this is before the child starts: one line, and a page behind a small button
  const about = $('about');
  about.hidden = false;
  // full screen on or off before playing: a plain tap (owner, #91: the start screen is a grown-up's anyway); it never starts the game
  if (canFullscreen()) {
    const fb = document.createElement('button');
    fb.className = 'round tiny full'; fb.setAttribute('aria-label', t('fullscreen'));
    const draw = () => { fb.innerHTML = svgIcon(isFullscreen() ? 'unfull' : 'full'); };
    draw(); document.addEventListener('fullscreenchange', draw);
    fb.addEventListener('pointerdown', (e) => e.stopPropagation());
    fb.addEventListener('pointerup', (e) => { e.preventDefault(); e.stopPropagation(); toggleFullscreen(); }); // (on the release: the browser's user activation)
    fb.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
    fb.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); toggleFullscreen(); } });
    start.append(fb);
  }
  // two little flags in the corner: a grown-up switches the language here, saved like the grown-ups panel does (#53)
  const langs = $('langs');
  for (const l of LANGS) {
    const b = document.createElement('button');
    b.className = 'flag'; b.dataset.lang = l;
    b.title = FLAGS[l].name; b.setAttribute('aria-label', FLAGS[l].name);
    b.innerHTML = FLAGS[l].svg;
    for (const ev of ['pointerdown', 'pointerup']) b.addEventListener(ev, (e) => e.stopPropagation()); // (never a tap on "play")
    b.addEventListener('click', (e) => {
      e.stopPropagation(); e.preventDefault();
      if (l === getLang()) return;
      game.save.settings.lang = l;
      game.applySettings(); // (sets the language, the voice's language, and saves)
      game.hud.refresh();
    });
    langs.append(b);
  }
  langs.hidden = false;
  onLang(renderStart);
  renderStart();
  for (const ev of ['pointerdown', 'pointerup']) about.addEventListener(ev, (e) => e.stopPropagation()); // (not a tap on "play")
  about.addEventListener('click', (e) => {
    e.stopPropagation(); e.preventDefault();
    start.classList.add('reading');
    // (back a moment later: the tap that closes the page must not land on the start screen and begin the game)
    game.hud.openGuide(() => setTimeout(() => start.classList.remove('reading'), 400));
  });
  if (params.has('autostart')) go();

  if ('serviceWorker' in navigator && location.protocol === 'https:' && !params.has('nosw')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

boot().catch((e) => {
  console.error(e);
  $('loader').hidden = true; $('play').hidden = true;
  const box = $('err');
  box.hidden = false;
  box.textContent = 'My Dino could not start on this device (it needs WebGL). ' + (e?.message ?? '');
});

// stop the page from scrolling / zooming under little hands
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());
