// The story's areas, the album at night and the close-up's camera (#184 wave 2, job J4): the rules of tools/smoke.mjs
// `section('story')` lines ~1103–1253 and ~1388–1448 (and the grown-ups' card at ~1841), in node. Each group opens its
// own park from the story's inline save (copied here) on a phone held sideways (844 × 390), and every check line covers
// all seeds (SEEDS=10 for ten; V=1 prints what each seed saw).
// What stays in the browser: where the windows, the whistle and the hand are on the screen (rectangles), the CSS that
// hides the windows, the whistle and the album button at night or in a close-up, the camera button's CSS in the park,
// the photo's real pixels (a JPEG of a few dozen KB), a real reload (the area, the photo), and the storage quota.
// Node has no page animations (`animate` is missing): a trip's iris ends at once unless a check holds it (holdIris).
import { makeGame, hushConsole, seeds, tapEl, spy } from './lib-story.mjs';
import { check } from './t.mjs';
hushConsole();

const src = (p) => new URL(`../../src/${p}`, import.meta.url).href; // (the game's own module instances)
const P = await import(src('engine/photos.js'));
const { SPECIES_IDS } = await import(src('dino/species.js'));

const ALL = () => Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call'].map((k) => [k, true]));
/** smoke.mjs ~1106: a v4 park of seven (from before the areas), only the valley; nobody is a baby and a species is left, so a nest is due once there is room. */
const seven = () => {
  const sp = ['trex', 'triceratops', 'stegosaurus', 'brachiosaurus', 'ankylosaurus', 'parasaurolophus', 'velociraptor'], xp = [120, 90, 60, 40, 25, 85, 30];
  return { v: 4, open: ALL(), unlocked: ['look', 'roarrock', 'ferns', 'log'], intro: 9, theme: 'valley', settings: { ouch: false, poop: false },
    dinos: sp.map((x, i) => ({ id: i + 1, sp: x, seed: i + 3, xp: xp[i], in: true, since: 1000 + i })) };
};
/** smoke.mjs ~1390: three for the camera (a grown T. rex in a cowboy hat, a Triceratops kid, a Stegosaurus baby). */
const three = () => ({ v: 4, open: ALL(), unlocked: ['look', 'cowboy'], intro: 9, settings: { ouch: false, poop: false },
  dinos: [['trex', 60, 'cowboy'], ['triceratops', 30, null], ['stegosaurus', 10, null]].map(([x, xp, hat], i) => ({ id: i + 1, sp: x, seed: i + 3, xp, in: true, since: 1000 + i, outfit: { hat, eyes: null, neck: null } })) });

// ---- results: one line per check, over all seeds
const R = new Map();
let seed = 0;
const note = (name, ok, info) => { if (!R.has(name)) R.set(name, []); R.get(name).push({ seed, ok: !!ok, info }); };

/** A finger on an element of the page at (x, y) (node has no layout: the place is the test's). */
const fing = (H, el, type, x, y, id) => el.dispatchEvent(new H.win.PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: id, isPrimary: true, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1 }));

/**
 * A trip's iris held open: node has no page animations, so the trip would end inside goToArea. The iris gets an
 * animation that runs until `go()` finishes it (the page's own 3 s safety net, on the wall clock, still ends it).
 */
function holdIris(G) {
  const held = [], root = G.hud.root, app = root.append.bind(root);
  root.append = (...els) => {
    for (const e of els) if (e.classList?.contains('iris')) e.animate = () => { const a = { onfinish: null, oncancel: null, cancel() {}, finish() { a.onfinish?.(); } }; held.push(a); return a; };
    return app(...els);
  };
  return { go: () => { while (held.length) held.shift().finish(); }, off: () => { delete root.append; } };
}

/**
 * The windows down the left edge get a place on the screen (one column from the top, 58 px each), for the coach's hand,
 * which only points at what is drawn: node has no layout. The windows' real place is the browser's to check.
 */
function placeWindows(H) {
  const proto = H.win.HTMLElement.prototype, own = proto.getBoundingClientRect, areasEl = H.G.hud.areasEl, cs0 = globalThis.getComputedStyle;
  const isWin = (el) => el?.parentNode === areasEl && el.classList.contains('win');
  proto.getBoundingClientRect = function () {
    if (!isWin(this)) return own.call(this);
    const i = [...areasEl.children].indexOf(this), top = 8 + i * 66;
    return { left: 8, top, width: 58, height: 58, right: 66, bottom: top + 58, x: 8, y: top };
  };
  // (and drawn as the CSS would: node's computed style has no opacity, which reads as 0)
  globalThis.getComputedStyle = (el, ...r) => { const cs = cs0(el, ...r); return isWin(el) ? { visibility: cs.visibility, display: cs.display, opacity: cs.opacity || '1' } : cs; };
  return () => { proto.getBoundingClientRect = own; globalThis.getComputedStyle = cs0; };
}

// ---- the areas (smoke.mjs ~1103–1237)
async function areas() {
  const H = await makeGame({ save: seven(), seed, w: 844, h: 390 }), { G, step, until, untilAsync } = H;
  G.wishes.off = true; G._checkMeter = () => {}; // (the nest comes later, when the step wants it)
  const win = (id) => G.hud.areasEl.querySelector(`.win[data-area="${id}"]`), wins = () => [...G.hud.areasEl.querySelectorAll('.win')];
  const where = () => ({ area: G.save.area, park: G.actors.map((a) => a.data.sp), lives: G.save.dinos.map((d) => `${d.sp}:${d.area}`), wins: wins().map((w) => w.dataset.area + (w.classList.contains('cur') ? '*' : '')), travelling: !!G.travelling });
  const faces = () => [...document.querySelectorAll('.callrow .face')];

  note('a park of seven from before the areas: four in the valley, three in the beach that opened for them, nobody lost',
    G.save.dinos.length === 7 && G.actors.length === 4 && G.livesIn('valley').length === 4 && G.livesIn('beach').length === 3 && G.areasOwned.join() === 'valley,beach', where());
  { const w = wins(); note('…a window for each area down the left edge, the one he is in marked (in their order; their size and place: the browser)', w.length === 2 && w[0].dataset.area === 'valley' && w[0].classList.contains('cur') && !w[1].classList.contains('cur'), where()); }

  // the album: the three in the beach show it; this area is full, so a look at one brings no come-here button
  G.hud.openAlbum(); step(0.5);
  const outs = [...document.querySelectorAll('.overlay .card.out')];
  note('…the album shows who lives in another place', outs.map((c) => c.dataset.area).join() === 'beach,beach,beach', { outs: outs.map((c) => c.dataset.sp + ':' + c.dataset.area) });
  if (outs[0]) tapEl(H, outs[0]);
  step(0.4);
  const title = document.querySelector('.overlay .title b')?.textContent;
  note('…a look at one: its name, and nobody moves (the album only looks; calling is the whistle\'s)',
    !!outs[0] && G.hud.albumOpen && !document.querySelector('.overlay .round.home') && !!title && G.livesIn('beach').length === 3 && G.actors.length === 4 && G.save.area === 'valley' && !G.travelling, { title, ...where() });
  G.hud.closeOverlay(); step(0.3);

  // a smear down the edge (pressed on one window, let go on the other: both ways) goes nowhere; a clean tap on the window he is in: they hop
  const at = { valley: [40, 37], beach: [40, 103] }; // (where the windows would be: one column from the top)
  const smear = (from, to, id) => {
    fing(H, win(from), 'pointerdown', ...at[from], id); step(0.05);
    fing(H, win(from), 'pointermove', at[from][0], (at[from][1] + at[to][1]) / 2, id); step(0.05);
    fing(H, win(to), 'pointerup', ...at[to], id); step(0.3);
  };
  smear('beach', 'valley', 41); smear('valley', 'beach', 42);
  const hop = spy(G, 'hopHere');
  fing(H, win('valley'), 'pointerdown', ...at.valley, 43); step(0.08); fing(H, win('valley'), 'pointerup', ...at.valley, 43);
  step(0.6);
  hop.off();
  note('…a smear over the windows and a tap on his own window go nowhere (the tap: they hop)', G.save.area === 'valley' && !G.travelling && G.actors.length === 4 && hop.calls.length === 1, { hops: hop.calls.length, ...where() });

  // a clean tap on the beach window: there he goes; the valley stands still meanwhile
  tapEl(H, win('beach'));
  await untilAsync(() => G.save.area === 'beach' && !G.travelling, 20);
  const valley = () => JSON.stringify(G.livesIn('valley').map((d) => [d.xp, d.needs.food]));
  const before = valley();
  note('a tap on another window goes there: its place, its three dinosaurs, its window marked',
    G.save.area === 'beach' && G.world.themeId === 'beach' && G.actors.length === 3 && G.actors.every((a) => a.data.area === 'beach') && G.hud.areasEl.querySelector('.win.cur')?.dataset.area === 'beach', where());
  for (const a of G.actors) G.reward(a, 'pet', 3, 0); // (growth here, no stars: Actor.reward's third argument is a cool-down)
  step(10);
  note('…the valley stood still while he was away (nobody grew, nobody got hungrier)', valley() === before, { before, after: valley() });

  // the whistle: it has arrived (somebody lives elsewhere); a tap calls everybody here to the front and shows the faces
  // of who lives elsewhere, never of this place
  note('the whistle has arrived beside the door (two places, somebody elsewhere; where it sits: the browser)', G.save.open.whistle === true && !G.hud.whistle.hidden, { open: G.save.open.whistle, hidden: G.hud.whistle.hidden });
  const ca = spy(G, 'callAll');
  tapEl(H, G.hud.whistle); step(0.5);
  note('…a tap: everybody here is called to the front, and the faces of the four in the valley pop up beside it', ca.calls.length === 1 && G.hud.calling && faces().map((f) => f.dataset.area).join() === 'valley,valley,valley,valley', { called: ca.calls.length, calling: G.hud.calling, faces: faces().map((f) => f.dataset.area) });
  // (a mashing finger: a tap 0.12 s after (the press's own 250 ms), and another 0.5 s after (the whistle's 1 s))
  step(0.04); tapEl(H, G.hud.whistle); step(0.3); tapEl(H, G.hud.whistle); step(0.1);
  note('…a second tap straight after (a mashing finger) leaves it open', G.hud.calling && ca.calls.length === 1, { calling: G.hud.calling, called: ca.calls.length });
  step(1.1); tapEl(H, G.hud.whistle); step(0.3);
  note('…a tap a moment later folds it, like every button', !G.hud.calling && !faces().length, { calling: G.hud.calling });
  // two fingers on a face (a palm): nobody comes
  step(0.4); tapEl(H, G.hud.whistle); step(0.6);
  let f = faces()[0];
  const calledSp = f?.dataset.sp;
  if (f) { fing(H, f, 'pointerdown', 300, 330, 31); fing(H, f, 'pointerdown', 300, 330, 32); step(0.1); fing(H, f, 'pointerup', 300, 330, 31); fing(H, f, 'pointerup', 300, 330, 32); }
  step(0.3);
  note('…two fingers on a face call nobody', !!f && G.livesIn('beach').length === 3 && G.hud.calling, where());
  // here is room for one: a clean tap on a face, and that one comes running in from the left
  if (f) tapEl(H, f);
  step(0.4);
  {
    const d = G.save.dinos.find((x) => x.sp === calledSp), a = G.actors.find((o) => o.data === d);
    note('…a tap on a face: the row folds, it lives here now and runs in from the left, its face moves to this window',
      !!f && !G.hud.calling && d?.area === 'beach' && !!a && a.pos.x < 0 && G.livesIn('valley').length === 3 && G.roomIn('beach') === 0, { sp: calledSp, x: a && +a.pos.x.toFixed(2), ...where() });
  }
  ca.off();
  // the beach is full now: a face takes him to it instead, and there it comes to the front
  step(0.5); tapEl(H, G.hud.whistle);
  until(() => G.hud.calling && faces().length === 3, 5); step(0.5);
  G.idle = 0;
  f = faces()[0];
  const goSp = f?.dataset.sp, cf = spy(G, 'comeForward');
  if (f) tapEl(H, f);
  await untilAsync(() => G.save.area === 'valley' && !G.travelling, 20);
  cf.off();
  note('…a face in a full place goes to its place', !!f && G.save.area === 'valley' && !G.travelling, where());
  note('…in a full place a face takes him to it instead, and there it is called to the front', !!goSp && cf.calls.some(([d]) => d.sp === goSp) && G.actors.some((a) => a.data.sp === goSp), { goSp, forward: cf.calls.map(([d]) => d.sp) });
  tapEl(H, win('beach'));
  await untilAsync(() => G.save.area === 'beach' && !G.travelling, 20);

  // the nest: the beach is full now, the valley has room: the nest waits in the valley's window, which beckons
  G.save.stars = 0; G._updateMeter(); delete G._checkMeter; G._checkMeter(); // (an empty meter: this is about the nest, not a gift box)
  until(() => G.save.areas.valley?.pending?.kind === 'egg', 10); step(0.3);
  note('a nest that does not fit here waits in the window of the area with room (it beckons)', !G.present && !!win('valley')?.classList.contains('nest') && !G.here.pending && G.save.areas.valley?.pending?.kind === 'egg', { areas: G.save.areas, ...where() });
  // the hand keeps reminding while it waits, until he has found a waiting nest three times (the coach, #133)
  {
    const unplace = placeWindows(H), C = G.coach;
    C.hide(); C.ready(); delete G.save.learn.nest; C.log.length = 0;
    until(() => C.log.some((e) => e.skill === 'nest'), 20); // (another hand that ranks higher may come first, then the gap between hands)
    const L = C.log.find((e) => e.skill === 'nest'), r = win('valley').getBoundingClientRect();
    unplace();
    note('…while it waits, the hand points at that window (with the windows placed by the test: their real place is the browser\'s)',
      !!L && L.key === 'nest:valley' && L.x > r.left && L.x < r.right && L.y > r.top && L.y < r.bottom, { hand: L, win: [r.left, r.top, r.width], before: C.log.filter((e) => e.skill !== 'nest').map((e) => e.skill) });
  }
  tapEl(H, win('valley'));
  await untilAsync(() => G.save.area === 'valley' && !G.travelling, 20);
  until(() => G.present?.kind === 'egg' && G.present.prop.landed, 20);
  note('…there it lands in the park, and the window stops beckoning (a waiting nest found: counted, the reminders end after three)',
    G.present?.kind === 'egg' && !G.hud.areasEl.querySelector('.win.nest') && G.save.learn.nest === 1, { present: G.present?.kind, learn: G.save.learn.nest, ...where() });

  // a gift box that holds a place: a new area, its window pops in
  G.applyUnlock('snow'); step(1);
  note('a gift box with a new place in it: a third window pops in (an empty area, ready for dinosaurs)', wins().length === 3 && !!win('snow') && G.areasOwned.includes('snow') && G.livesIn('snow').length === 0, where());
  // one present per area: a nest never goes where a gift box waits (review: it replaced a paid-for box)
  { const A = G.save.areas.snow; A.pending = { kind: 'gift', sp: [] }; const no = !G._nestFits('snow'); A.pending = null; note('…a nest never goes to an area where a gift box waits', no && G._nestFits('snow')); }
  // the trip takes no touch meanwhile: a shield over the screen, and the album (and every big moment) waits
  {
    G._checkMeter = () => {}; // (the meter held: a gift box flying in from a full meter would rightly hold the trip back)
    const I = holdIris(G), went = G.goToArea('beach');
    const shield = !!document.querySelector('.iris-shield'), travelling = !!G.travelling;
    G.hud.openAlbum(); const album = G.hud.albumOpen; const visit = G.openVisit();
    note('…during a trip the screen takes no touch, and nothing else starts', went && travelling && shield && !album && visit === false, { went, travelling, shield, album, visit });
    I.go(); I.off();
    await untilAsync(() => G.save.area === 'beach' && !G.travelling && !document.querySelector('.iris-shield'), 20);
    G.goToArea('valley');
    await untilAsync(() => G.save.area === 'valley' && !G.travelling, 20);
    delete G._checkMeter;
  }
  // night: nobody travels in the dark (the windows' going is CSS: the browser)
  G.wishes.off = true; G.setNight(true); step(1);
  { const go = G.goToArea('beach'); note('at night nobody travels (the windows are gone: the browser\'s CSS)', G.night && go === false && G.save.area === 'valley' && !G.travelling, { night: G.night, go, ...where() }); }
  G.setNight(false); step(1);

  // the album sleeps at night (smoke.mjs ~1240): an open album closes, and it does not open until the morning
  G.hud.openAlbum(); step(0.6);
  const opened = G.hud.albumOpen;
  G.setNight(true); step(1);
  note('at night the album closes (its button going is CSS: the browser)', opened && G.night && !G.hud.albumOpen, { opened, night: G.night, open: G.hud.albumOpen });
  until(() => G.actors.every((a) => a.asleep), 60);
  G.hud.openAlbum(); step(0.4);
  note('…and it does not open at night, so nobody is called over in the dark', G.night && G.actors.every((a) => a.asleep) && !G.hud.albumOpen, { asleep: G.actors.map((a) => a.asleep), open: G.hud.albumOpen });
  G.setNight(false); step(1);
}

// ---- the camera in the close-up (smoke.mjs ~1388–1448): a tap takes a photo of the dinosaur there; it flies into the
// album, where it fills that dinosaur's card; one at a time; grown-ups find it in their panel. Node draws nothing, so the
// picture itself is a stand-in JPEG (Game._snap); the real one (its pixels, its size) is the browser's.
const SHOT = 'data:image/jpeg;base64,/9j/' + 'QUJD'.repeat(1500);
async function camera() {
  P.clearPhotos(); // (the photos module is shared by every game this file makes)
  const H = await makeGame({ save: three(), seed, w: 844, h: 390 }), { G, step, until } = H;
  G.wishes.off = true;
  const rex = G.actors.find((a) => a.data.sp === 'trex');
  G.openVisit(rex); until(() => G.mode === 'visit', 5); step(0.5);
  const cam = G.hud.camBtn;
  note('…in the close-up the camera is there (beckoning: never pressed yet), and the album book too (their CSS: the browser)', G.mode === 'visit' && G.visit.actor === rex && !cam.hidden && cam.classList.contains('fresh') && !G.hud.albumBtn.hidden, { mode: G.mode, hidden: cam.hidden, cls: cam.className });
  G._snap = () => SHOT;
  const prints = spy(G.hud, 'photoTaken');
  tapEl(H, cam); step(0.1); tapEl(H, cam); step(0.5); // (a second press within the button's 250 ms is no press)
  P.flushPhotos(); // (written a moment after the click: here at once)
  {
    const s = JSON.parse(localStorage.getItem('my-dino-photos') || 'null'), p = s?.p?.['1'];
    const got = { prints: prints.calls.length, src: prints.calls[0]?.[0] === SHOT, kept: Object.keys(s?.p ?? {}), sp: p?.sp, print: !!document.querySelector('.print'), soft: G.hud.flashEl.classList.contains('soft') };
    note('…a tap takes a photo of that dinosaur: a soft flash, the print flies to the album, and the photo is kept (a stand-in picture: the JPEG itself is the browser\'s)',
      got.prints === 1 && got.src && got.kept.join() === '1' && got.sp === 'trex' && got.print && got.soft, got);
  }
  step(0.3); tapEl(H, cam); step(0.6); // (0.9 s after the first: past the press's 250 ms, within the camera's 1.6 s)
  note('…a second tap straight after does not take another (one at a time: no flicker of flashes)', prints.calls.length === 1 && !cam.classList.contains('fresh'), { prints: prints.calls.length, cls: cam.className });
  prints.off();
  tapEl(H, G.hud.albumBtn);
  until(() => document.querySelectorAll('.overlay .card').length === SPECIES_IDS.length, 5);
  {
    const ph = [...document.querySelectorAll('.overlay .card.photo')];
    note('…the album opens over the close-up, and the photo fills the T. rex card', G.mode === 'visit' && G.hud.albumOpen && ph.length === 1 && ph[0].dataset.sp === 'trex' && ph[0].querySelector('img')?.src === SHOT, { mode: G.mode, open: G.hud.albumOpen, photos: ph.map((c) => c.dataset.sp) });
  }
  G.hud.closeOverlay(); G.closeVisit(); step(0.5);
  G.hud.openParents(); step(0.2);
  note('…grown-ups find it in their panel (a tap saves or shares it)', document.querySelectorAll('.photos .shot img').length === 1, { shots: document.querySelectorAll('.photos .shot img').length });
  // the grown-ups' panel: the card at the top opens the parents' page (smoke.mjs ~1841)
  const card = document.querySelector('.pg-enter');
  if (card) tapEl(H, card);
  step(0.3);
  note('grown-ups panel: the card at the top opens the same page', !!card && !!document.querySelector('.sheet.pg .pg-earn'));
  G.hud.closeOverlay();
  const d0 = G.save.dinos[0];
  note('…a photo of a dinosaur that is not this one (another species, or another seed: a new game whose ids start at 1 again) is never shown',
    P.photoOf({ ...d0, sp: 'triceratops' }) === null && P.photoOf({ ...d0, seed: d0.seed + 1 }) === null && P.photoOf(d0)?.startsWith('data:image/jpeg') === true);
  P.clearPhotos();
}

for (seed of seeds()) {
  for (const [name, part] of [['the areas', areas], ['the camera', camera]]) {
    try { await part(); } catch (e) { note(`${name} ran to its end`, false, String(e?.stack ?? e).split('\n').slice(0, 3).join(' | ')); }
  }
}
const n = seeds().length;
for (const [name, rs] of R) check(name, rs.length === n && rs.every((r) => r.ok), rs.filter((r) => !r.ok || process.env.V).map((r) => ({ seed: r.seed, ok: r.ok, ...(typeof r.info === 'object' ? r.info : { info: r.info }) })));
process.exit(process.exitCode ?? 0);
