// HUD: the picture buttons around the park. Nothing here needs reading:
// every control is a big picture, every press answers immediately, and
// anything a grown-up should decide sits behind a press-and-hold gate.
import { svgIcon } from './icons.js';
import { FOOD_IDS } from '../world/items.js';
import { OUTFITS } from '../dino/outfits.js';
import { CARE_ITEMS } from '../dino/care.js';
import { TRICKS } from '../scenes/visit.js';
import { newestTrick } from '../dino/tricks.js';
import { SPECIES, SPECIES_IDS } from '../dino/species.js';
import { stageForXp } from '../dino/growth.js';
import { t, dinoText, LANGS, getLang } from '../engine/i18n.js';
import { transferLink, sanitize, migrate, decodeSave, clearSave, storeSave, replacedSave, restoreReplaced, SAVE_VERSION, OPEN_KEYS, fromNewer } from '../engine/save.js';
import { qrcode } from '../../vendor/qrcode.mjs';
import { photoOf, allPhotos, setPhotos, clearPhotos } from '../engine/photos.js';
import { isPhone, canFullscreen, holdToAct, HOLD_RING, toggleFullscreen, isFullscreen } from '../engine/screen.js';
import { ARRIVE_SKILL } from './coach.js';
import { isGame } from '../ladder.js';
import { el } from './dom.js';

/** The picture of each game in the close-up's play row. */
const PLAY_ICON = { catch: 'ball', brush: 'toothbrush' }; // (tricks are drawn symbols: paw, sit, spin, speak, bow, roll)
const pop = (node) => { node.classList.remove('pop'); void node.offsetWidth; node.classList.add('pop'); };
/** How far (px) a finger moves a pocket picture before it comes out of the pocket and follows the finger (#130: 28 before). */
const DRAG_START = 20;
/**
 * A button pops in (`arrive`, from scale 0). The class comes off again when the pop is over: while it is on,
 * every `:not(.arrive)` rule (the glow of a new button, the can's pulse) is dead, and the pop would replay
 * whenever the node is shown again. (Before, it stayed on for good: a new button never glowed.)
 */
const popIn = (node) => {
  node.classList.remove('arrive'); void node.offsetWidth; node.classList.add('arrive');
  const off = (e) => { if (e && e.animationName && e.animationName !== 'arrive') return; node.classList.remove('arrive'); node.removeEventListener('animationend', off); clearTimeout(node._arriveT); };
  node.addEventListener('animationend', off);
  clearTimeout(node._arriveT); node._arriveT = setTimeout(off, 1400); // (a hidden tab never ends its animations)
};

/** Fire on finger-down (toddlers hold and smear; "click" is too fussy). */
function onPress(node, fn) {
  let last = 0;
  const go = (e) => { const now = performance.now(); if (now - last < 250) return; last = now; pop(node); fn(e); };
  node.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); go(e); });
  node.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(e); } });
}

/** A grown-up saves or shares a photo: the share sheet where there is one (phones, tablets), else a download. */
async function sharePhoto(src, name, title) {
  const bin = atob(src.slice(src.indexOf(',') + 1)), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const blob = new Blob([bytes], { type: 'image/jpeg' });
  try {
    const file = new File([blob], name, { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title }); return; }
  } catch (e) { if (e?.name === 'AbortError') return; } // (the grown-up closed the share sheet)
  const a = el('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function copyCanvas(src, cls = '') {
  const c = el('canvas', cls);
  c.width = src.width; c.height = src.height;
  c.getContext('2d').drawImage(src, 0, 0);
  return c;
}


export class Hud {
  constructor(root, game) {
    this.root = root;
    this.game = game;
    this.open = null; // which tray is open
    this.bannerT = 0;
    this.bannerActor = null;
    this.micLevel = 0;
    root.innerHTML = '';
    root.dataset.mode = 'intro';

    // ---------------------------------------------------------------- top
    this.top = el('div', 'top');
    this.meter = el('button', 'meter');
    this.meter.innerHTML = `<span class="ring"></span><span class="face">${svgIcon('star')}</span>`;
    onPress(this.meter, () => { if (game.present) game.openPresent(); else game.audio.sfx('star', { gain: 0.5 }); });

    this.banner = el('button', 'banner hidden');
    this.bannerPic = el('span', 'pic');
    this.bannerText = el('span', 'text');
    this.bannerName = el('b');
    this.bannerFact = el('i');
    this.bannerText.append(this.bannerName, this.bannerFact);
    this.banner.append(this.bannerPic, this.bannerText, el('span', 'spk', svgIcon('speaker')));
    onPress(this.banner, () => { const a = this.bannerActor; if (a && !a.removed) { game.speakFact(a); } else if (!a && this.bannerSay) game.speech.say(this.bannerSay); });

    this.albumBtn = el('button', 'round small album', svgIcon('book'));
    onPress(this.albumBtn, () => (this._rested(this.albumBtn) || this.openAlbum()));
    // binoculars: the view narrows to a pair of field glasses (scenes/lookout.js)
    this.lookBtn = el('button', 'round small look', svgIcon('binoculars'));
    onPress(this.lookBtn, () => (this._rested(this.lookBtn) || game.toggleLook()));
    // the games table (#157; #191: it arrives with the first game, Game.gamesOn): a button beside the binoculars opens it; he picks who plays there
    this.gamesBtn = el('button', 'round small games');
    this.gamesBtn.hidden = true;
    onPress(this.gamesBtn, () => (this._rested(this.gamesBtn) || game.openTable(null, 'park')));
    this.lookExit = el('button', 'round cat lookx', svgIcon('binoculars'));
    onPress(this.lookExit, () => game.closeLook()); // (a way out too; only the ✕ counts as knowing the ✕, which the hand shows)
    this.glass = el('div', 'glass');
    this.glass.innerHTML = '<svg width="100%" height="100%"><defs><mask id="glassmask"><rect width="100%" height="100%" fill="#fff"/><circle class="h1" fill="#000"/><circle class="h2" fill="#000"/></mask></defs>'
      + '<rect width="100%" height="100%" fill="#0d1018" mask="url(#glassmask)"/><circle class="aim" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="3"/></svg>';
    this.gearBtn = el('button', 'round tiny gear', `${HOLD_RING}${svgIcon('gear')}`);
    // full screen on and off, for a grown-up (owner: the switch in the panel was too hidden): a tap switches it on, a press
    // held until its ring is full switches it off (engine/screen.js holdToAct)
    this.fullBtn = el('button', 'round tiny full', `${HOLD_RING}${svgIcon('full')}`);
    this.fullBtn.hidden = !canFullscreen();
    holdToAct(this.fullBtn, () => toggleFullscreen(), { onShort: () => this._tip(t('hold_hint')), quick: () => !isFullscreen() }); // (owner: a tap goes full screen; only leaving it needs the hold)
    document.addEventListener('fullscreenchange', () => { this.fullBtn.innerHTML = `${HOLD_RING}${svgIcon(isFullscreen() ? 'unfull' : 'full')}`; });
    this._bindGear();
    // the camera (#19): only in the close-up, where the binoculars are in the park; the photo flies into the album
    this.camBtn = el('button', 'round small camera', svgIcon('camera'));
    onPress(this.camBtn, () => game.takePhoto());
    // the way out (#137, owner: "they looked for a red cross in the top right corner"): the close-up and the binoculars
    this.xBtn = el('button', 'round xbtn', svgIcon('close'));
    this._bindX();
    const right = this.topRight = el('div', 'right');
    right.append(this.camBtn, this.gamesBtn, this.lookBtn, this.albumBtn, this.fullBtn, this.gearBtn, this.xBtn);
    this.top.append(this.meter, this.banner, right);

    // ------------------------------------------------------------- edges
    // Three rooms (#52), all controls on the edges so the middle is the dinosaurs' (#92). The park:
    // the door bottom left, a rail of tiles up the right edge (food · toys · decorations) and the
    // moon under it. One dinosaur (the close-up, dress-up included): the door, the rail (eat · play
    // · clean & heal · dress), and every awake dinosaur's face down the left edge. A tile opens a
    // POCKET beside itself, left of the rail: nothing on the ledge moves; the tile (or the park, or
    // a while) folds it. A pocket never grows: a handful of things and a box that tips out the next.
    this.bar = el('div', 'bar');
    this.door = el('button', 'round door cat visit'); // to one dinosaur, and the same button back
    this.ledge = el('div', 'ledge');
    this.moon = el('button', 'round moon cat sleep');
    this.cats = { visit: this.door, sleep: this.moon };
    for (const [id, room] of [['food', 'play'], ['toys', 'play'], ['place', 'play'], ['eat', 'visit'], ['play', 'visit'], ['care', 'visit'], ['dress', 'visit']]) {
      const b = el('button', `tile cat ${id}`);
      b.dataset.room = room;
      this.cats[id] = b;
      this.ledge.append(b);
      onPress(b, () => this._cat(id));
    }
    onPress(this.door, () => this._cat('visit'));
    onPress(this.moon, () => this._cat('sleep'));
    // the whistle (owner, after the areas): right of the door. A tap: everybody here runs to the front, and the
    // faces of who lives elsewhere pop up beside it; a tap on a face calls that one here (notes/game-loop.md "Areas")
    this.whistle = el('button', 'round whistle', svgIcon('whistle'));
    this.whistle.hidden = true;
    onPress(this.whistle, () => this.pressWhistle());
    this.whistle.addEventListener('animationend', (e) => { if (e.animationName === 'want') this.whistle.classList.remove('call'); }); // (the wiggle ends: a press pops it again)
    this.callRow = el('div', 'callrow hidden');
    this.bar.append(this.door, this.whistle, this.ledge, this.moon, this.callRow);
    this.fresh = new Map(); // buttons that have just arrived and glow until pressed: the coach's hand shows them
    this.tray = this.pocket = el('div', 'pocket hidden'); // (tray: the old name, kept for the tests and the scenes)
    this.page = 0;
    this.faces = el('div', 'faces'); // in the close-up: who else can come (a tap on a face)
    // in the park: a round window for every area he has, down the left edge (notes/game-loop.md, "Areas").
    // The place painted in it and the faces of who lives there; a tap goes there (the one he is in: they hop)
    this.areasEl = el('div', 'areas');
    this.uprobe = el('div', 'uprobe'); // as wide as one tile (--u), drawn or not: see bottomInset
    // the watering can stands beside the drooping flowers, in the park itself (world/garden.js)
    this.cats.water = this.can = el('button', 'canbtn hidden');
    onPress(this.can, () => game.waterHere());

    this.layer = el('div', 'layer');
    this.flashEl = el('div', 'flash');
    this.overlay = el('div', 'overlay hidden');
    // a tap on the dimmed park around a sheet closes it (small hands miss the X)
    this.overlay.addEventListener('pointerdown', (e) => { this.albumIdle = 0; if (e.target === this.overlay) this.closeOverlay(); });
    // the grown-ups' pages close by themselves too, after a while untouched (never a dead end: a child alone with them)
    for (const ev of ['pointerdown', 'wheel', 'keydown']) this.overlay.addEventListener(ev, () => { this.sheetAt = this._now(); }, { passive: true });
    this.overlay.addEventListener('scroll', () => { this.sheetAt = this._now(); }, { capture: true, passive: true });
    this.tip = el('div', 'tip hidden');
    // the toy box: appears while a decoration is being carried; let go over it to tidy the thing away
    this.box = el('div', 'toybox', svgIcon('box'));
    this.layer.append(this.can);
    root.append(this.uprobe, this.glass, this.top, this.faces, this.areasEl, this.bar, this.pocket, this.lookExit, this.layer, this.flashEl, this.box, this.overlay, this.tip);
    this._labels();
  }

  _labels() {
    const L = { food: 'a_food', toys: 'a_toys', dress: 'a_dress', place: 'a_place', visit: 'a_visit', water: 'a_water', eat: 'a_food', play: 'a_play', care: 'a_care' };
    for (const [k, v] of Object.entries(L)) this.cats[k].setAttribute('aria-label', t(v));
    this.cats.sleep.setAttribute('aria-label', t(this.game.night ? 'a_wake' : 'a_sleep'));
    this.albumBtn.setAttribute('aria-label', t('a_album'));
    this.whistle.setAttribute('aria-label', t('a_whistle'));
    this.lookBtn.setAttribute('aria-label', t('a_look'));
    this.camBtn.setAttribute('aria-label', t('a_photo'));
    this.lookExit.setAttribute('aria-label', t('a_look'));
    this.gearBtn.setAttribute('aria-label', t('parents'));
    this.fullBtn.setAttribute('aria-label', t('fullscreen'));
    this.meter.setAttribute('aria-label', t('a_stars'));
  }

  /** Height (px) the bottom controls cover (the door, the moon in the corners), so the camera keeps the park above them. */
  get bottomInset() {
    // At night only the sun shows (and a new game's door waits for the close-up to arrive): then the height is
    // worked out from the tile size, which follows the screen – keeping the day's value parked the
    // camera behind the buttons after a turn of the phone at night (review of #52, #65).
    const h = Math.max(this.door.getBoundingClientRect().height, this.moon.getBoundingClientRect().height);
    const u = this.uprobe.getBoundingClientRect().width;
    if (h > 0 && this.root.dataset.night !== '1') { this._inset = h + 24; if (u > 0) this._insetK = h / u; } else if (u > 0) this._inset = (this._insetK ?? 1.2) * u + 24;
    return this._inset ?? 100;
  }

  /**
   * Width (px) the rail of tiles covers on the right edge, so the park is framed beside it (#92). The
   * same whether the rail is drawn or not (night, a new game before its first tile): the camera does not
   * move when a tile arrives or the sun comes up.
   */
  get rightInset() {
    const W = this.root.clientWidth || innerWidth, u = this.uprobe.getBoundingClientRect().width, r = this.ledge.getBoundingClientRect();
    if (r.width > 0 && this.root.dataset.night !== '1') { this._right = W - r.left + 8; if (u > 0) this._rightK = this._right / u; } else if (u > 0) this._right = (this._rightK ?? 1.6) * u;
    return this._right ?? 100;
  }

  /**
   * Width (px) the place windows cover on the left edge when they need a second column (five places on a phone, #114),
   * else 0: the park is framed right of them (world.js _layout). From the number of places and the column's room, not
   * from what is drawn: it does not change at night, in an empty place or while a window pops in.
   */
  get leftInset() {
    const n = this.game.areasOwned?.length ?? 0, u = this.uprobe.getBoundingClientRect().width || 56, gap = u * 0.16;
    if (n < 2 || this._winMax == null) return this._left ?? 0;
    const fits = n * 50 + (n - 1) * gap <= this._winMax + 0.5;
    this._left = fits ? 0 : Math.round((this.meter.getBoundingClientRect().left || 8) + 2 * 50 + gap + 8);
    return this._left;
  }

  /**
   * The parts of the screen the buttons cover in the park (px), for a decoration that picks its own spot (#F of the
   * UX review: on a phone the ends of the rim are under them): a strip down the left edge (the star, the place windows,
   * the door), one down the right (the rail, the moon) and the top right corner (the binoculars … the gear).
   */
  screenCover() {
    const W = this.root.clientWidth || innerWidth, R = (e) => e?.getBoundingClientRect() ?? { width: 0 };
    let left = 0;
    for (const e of [this.meter, this.areasEl, this.door]) { const r = R(e); if (r.width > 0) left = Math.max(left, r.right + 6); }
    const t = R(this.topRight);
    return { left, right: W - this.rightInset, topX: t.width > 0 ? t.left - 6 : W, topY: t.width > 0 ? t.bottom + 6 : 0 };
  }

  /**
   * The close-up's free middle (#92): from the faces and the door on the left to the open pocket
   * beside the rail on the right. Returns how far (a share of the width) the dinosaur moves left to
   * stand in its middle, so its head is not next to the pictures. A pocket is open in the close-up most
   * of the time, so it counts as open (nothing jumps when one opens or folds).
   */
  closeUpShift() {
    const W = this.root.clientWidth || innerWidth, u = this.uprobe.getBoundingClientRect().width || 56;
    const r = this.ledge.getBoundingClientRect(), rail = r.width > 0 ? r.left : W - this.rightInset + 8;
    const left = (this.meter.getBoundingClientRect().left || 8) + Math.max(52, u * 0.8) + 8;
    const right = rail - Math.max(14, u * 0.2) - u * 2.6; // (the pocket: two pictures wide)
    return Math.max(0, Math.min(0.14, (W / 2 - (left + right) / 2) / W));
  }

  setMode(mode) {
    const was = this.root.dataset.mode;
    this.root.dataset.mode = mode;
    // (it breathes while he has not used it; at the games table only on its menu: Table.showMenu, #191)
    if (mode !== was && (mode === 'visit' || mode === 'look' || mode === 'hide')) this.xBtn.classList.toggle('learn', !this.game.coach?.learned('close'));
    if (mode === 'look') this.layoutGlass();
    if (was !== mode) this.foldPocket(); // every room starts with its pockets folded
    if (mode === 'visit') this.enterVisit();
    else { this.faces.innerHTML = ''; this.refreshVisit(); } // (the door shows who it goes to again)
    this._ledge();
  }

  /** Which ledge is showing: the park's or one dinosaur's. */
  get room() { return this.game.mode === 'visit' ? 'visit' : 'play'; }

  setNight(on) {
    this.root.dataset.night = on ? '1' : '0';
    // the album sleeps at night (owner, December 2026): its button goes with the rest, and an open album closes
    if (on && this.overlay?.classList.contains('album')) this.closeOverlay();
    this.cats.sleep.innerHTML = svgIcon(on ? 'sun' : 'moon');
    this._labels();
    this.refreshVisit(); // (who the close-up goes to changes when everybody falls asleep or wakes up)
  }

  // ------------------------------------------------------------- pictures
  /** Rebuild every picture that depends on the save (after unlocks, growth, language…). */
  refresh() {
    const G = this.game, I = G.icons;
    const food = el('canvas'); food.width = food.height = 192;
    const g = food.getContext('2d');
    g.drawImage(I.item('fern'), 0, 4, 124, 124);
    g.drawImage(I.item('meat'), 62, 62, 130, 130);
    this._setPic(this.cats.food, food);
    this._setPic(this.cats.eat, food); // (food is the same picture in both rooms)
    this._setPic(this.cats.toys, I.item('ball'));
    this._setPic(this.cats.play, I.item('ball'));
    this._setPic(this.cats.place, I.decor('flowerbed'));
    const care = el('canvas'); care.width = care.height = 192;
    const c = care.getContext('2d');
    c.drawImage(I.item('plaster'), 0, 0, 124, 124);
    c.drawImage(I.item('toothbrush'), 50, 58, 142, 142);
    this._setPic(this.cats.care, care);
    this._setPic(this.cats.dress, I.outfit('party'));
    this.cats.sleep.innerHTML = svgIcon(G.night ? 'sun' : 'moon');
    this._setPic(this.can, I.item('can'));
    this.refreshAreas();
    this.refreshOpen();
    this._labels();
    if (this.open) this._fillTray(this.open);
    if (this.albumOpen) this._fillAlbum();
  }

  /** The button that belongs to a key of the release schedule (save.js OPEN_KEYS). */
  _openBtn(key) { return key === 'look' ? this.lookBtn : key === 'album' ? this.albumBtn : key === 'whistle' ? this.whistle : key === 'games' ? this.gamesBtn : key === 'call' ? null : this.cats[key === 'night' ? 'sleep' : key]; }

  /**
   * Only the buttons that have arrived are there: the ledge grows with the child. A tile that
   * has not arrived yet keeps its place as an empty socket in the wood, so a new one never
   * pushes the others around (#52).
   */
  refreshOpen() {
    const G = this.game;
    this.refreshNew();
    for (const key of OPEN_KEYS) { const b = this._openBtn(key); if (b && key !== 'visit') b.hidden = !G.opened(key); }
    this.cats.dress.hidden = !G.opened('dress') || !G.outfitsOwned.length;
    this.gamesBtn.hidden = !G.gamesOn?.(); // (the lab in a test slot, or a game he has: #191)
    if (!this.gamesBtn.hidden && !this.gamesBtn.firstChild) this.gamesBtn.append(G.table.menuPic());
    this._ledge();
    this.refreshVisit();
    this.refreshWater();
    this.refreshCamera();
  }

  /** The camera comes with the album (before that a photo would have nowhere to go), and beckons until it has been pressed once. */
  refreshCamera() {
    const G = this.game;
    this.camBtn.hidden = !G.opened('album');
    this.camBtn.classList.toggle('fresh', !(G.save.tips.photo > 0));
  }

  /**
   * A photo has just been taken (src: its data URL, null if it failed): a soft flash, and the
   * picture pops up like a print and flies into the album book.
   */
  photoTaken(src, d = null) {
    const f = this.flashEl;
    f.classList.remove('go', 'soft'); void f.offsetWidth; f.classList.add('go', 'soft');
    if (!src) return;
    if (this.albumOpen) { if (d) this._photoCard(d); return; } // (he opened the album before the click: the card gets it at once, no print under the sheet)
    const p = el('div', 'print');
    const img = new Image(); img.src = src; img.alt = '';
    p.append(img);
    this.layer.append(p);
    const done = () => { if (!p.isConnected) return; p.remove(); pop(this.albumBtn); this.game.audio.sfx('pop', { gain: 0.6 }); };
    setTimeout(done, 3000); // (safety net: a hidden tab never finishes its animations)
    if (!p.animate) return;
    const W = this.root.clientWidth || innerWidth, H = this.root.clientHeight || innerHeight;
    const r = this.albumBtn.getBoundingClientRect();
    const dx = r.width ? r.left + r.width / 2 - W / 2 : W * 0.4, dy = r.width ? r.top + r.height / 2 - H * 0.46 : -H * 0.4;
    const at = (x, y, s, deg) => `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${s}) rotate(${deg}deg)`;
    const a = p.animate([
      { transform: at(0, 0, 0.55, 0), opacity: 0 },
      { transform: at(0, 0, 1.06, -5), opacity: 1, offset: 0.1 },
      { transform: at(0, 0, 1, -4), opacity: 1, offset: 0.16 },
      { transform: at(0, 0, 1, -4), opacity: 1, offset: 0.62 },
      { transform: at(dx * 0.5, dy * 0.5 - H * 0.06, 0.55, 6), opacity: 1, offset: 0.8 },
      { transform: at(dx, dy, 0.12, 12), opacity: 0.9 },
    ], { duration: 2200, easing: 'ease-in-out' });
    a.onfinish = done; a.oncancel = done;
  }

  /** The park's ledge is not there at all until its first tile arrives (three empty sockets would only puzzle). */
  _ledge() { this.ledge.hidden = this.room === 'play' && ['food', 'toys', 'place'].every((k) => this.cats[k].hidden); }

  /** The watering can stands beside the thirsty flowers while they droop (placed every frame: update). */
  refreshWater() {
    const G = this.game, on = this._canOn();
    if (this.can.classList.contains('hidden') === !on) return;
    this.can.classList.toggle('hidden', !on);
    this.can.hidden = !on;
    if (on) { this._placeCan(); popIn(this.can); this.can.classList.add('want'); }
  }

  _canOn() { const G = this.game; return !!G.garden?.thirsty && !G.garden.pour && !G.night && G.mode === 'play' && !this.root.dataset.carry && !this.open && !this.calling; } // (not over an open pocket's pictures, nor over the whistle's faces)

  /** Beside the drooping flowers, kept on the screen, above the door and the moon and left of the rail. */
  _placeCan() {
    const G = this.game, T = G.garden?.thirsty;
    if (!T) return;
    const p = G.garden.spot(T).setY(0.35).project(G.camera);
    const W = this.root.clientWidth || innerWidth, H = this.root.clientHeight || innerHeight;
    const s = this.can.offsetWidth || 80;
    const x = Math.min(W - this.rightInset - s * 0.6, Math.max(s * 0.6, (p.x * 0.5 + 0.5) * W + s * 0.75)); // (never on the rail, #92)
    const y = Math.min(H - this.bottomInset - s * 0.6, Math.max(s * 1.2, (-p.y * 0.5 + 0.5) * H - s * 0.2));
    this.can.style.left = `${x}px`; this.can.style.top = `${y}px`;
  }

  /** A button has just been earned: it pops in with a glow and beckons until it has been pressed once. */
  arrive(key) {
    this.refreshOpen();
    const G = this.game;
    if (key === 'call') return; // (the megaphone is gone, #52: they still come to a finger, and to a shout when the microphone is on)
    // dress-up lives in the close-up now: the door beckons, and the hats' tile glows when he gets there
    const b = key === 'dress' ? this.door : this._openBtn(key);
    if (key === 'dress') this.cats.dress.classList.add('fresh');
    if (!b || b.hidden) return;
    popIn(b); b.classList.add('fresh');
    // the glow goes at his press, or after a minute of play: the coach's own clock for its hand (ui/coach.js CUES), and only
    // this arrival's (#158: a wall-clock minute ran out early when frames were slow, and the minute of an earlier arrival of
    // the same button took the glow of the next one; the coach then dropped its hand and gave the turn to the next new thing)
    const own = b._arrival = {}, calm = () => { if (b._arrival === own) b.classList.remove('fresh'); };
    b.addEventListener('pointerdown', calm, { once: true });
    G.after(60, calm);
    // the hand shows it while it glows (ui/coach.js: once the pop is over, again now and then, a minute at most)
    if (!G.quietArrivals?.delete(key)) this.fresh.set(key, { b, skill: ARRIVE_SKILL[key] ?? key });
  }

  /** The door shows the face of the dinosaur it goes to (in the park), or of the one being visited (the way back). */
  refreshVisit() {
    const G = this.game, b = this.door;
    // (everybody asleep: there is no one to visit, but the button still shows a face, never an empty circle: #42)
    // The door keeps the face it shows until somebody needs the close-up more (an ouch, a wish
    // done there) or he touches another one, and a tap goes to exactly that face: before, the
    // nearest one changed as they walked and the door opened somebody else (review of #52).
    let a = G.visit?.actor;
    if (!a) {
      const c = G.visitCandidate?.(), d = this.doorActor;
      const keep = d && !d.removed && !d.asleep && G.actors.includes(d);
      const needs = c && (c === G.selected || c.data.ouch || ['wash', 'teeth', 'trick', 'outfit'].includes(G.wishes?.of(c)?.kind));
      a = !keep || needs ? c : d;
      if (a) this.doorActor = a;
    }
    a ??= G.actors.find((x) => !x.removed);
    b.hidden = !G.actors.length || !G.opened('visit');
    // a present on its way or waiting in the park: the door steps aside until it is opened (#66; it keeps its place on the bar)
    b.classList.toggle('away', G.mode !== 'visit' && !!(G.present || G.presentFlying));
    if (!a) return;
    const wv = G.wishes?.of(a), need = G.visit?.actor ? null : a.needsCare ?? (wv?.kind === 'wash' ? 'sponge' : wv?.kind === 'teeth' ? 'toothbrush' : wv?.kind === 'trick' ? wv.item : wv?.kind === 'outfit' ? 'outfit' : null); // an ouch, a wash, a toothbrush, a trick or a hat: the door shows what helps, and beckons
    b.classList.toggle('want', !!need);
    if (G.mode === 'visit' && (this._need ?? '') !== (G.visit?.actor?.needsCare ?? '')) { this._need = G.visit?.actor?.needsCare ?? ''; this.autoPocket(); } // an ouch came (or went) during the visit
    const key = G.mode === 'visit' ? 'park' : `${a.id}:${a.stage}:${need ?? ''}`;
    if (b.dataset.who === key) return;
    b.dataset.who = key;
    // in the close-up the door shows where it goes: the park (its face is already the ringed one at the top)
    if (G.mode === 'visit') { b.querySelector('canvas')?.remove(); b.querySelector('svg')?.remove(); b.insertAdjacentHTML('afterbegin', svgIcon('meadow')); return; }
    b.querySelector('svg')?.remove();
    const src = G.icons.dino(a.data.sp, a.data.seed, a.stage);
    const cv = el('canvas'); cv.width = cv.height = 192;
    const g = cv.getContext('2d');
    g.drawImage(src, -10, -4, 212, 212);
    if (need === 'outfit') g.drawImage(G.icons.outfit(wv.item), 96, 88, 100, 100);
    else if (need) g.drawImage(G.icons.get(need), 96, 88, 100, 100);
    else g.drawImage(G.icons.symbol('heart'), 112, 104, 84, 84);
    this._setPic(b, cv);
  }

  /** The two round windows of the binoculars (one big one on an upright phone), sized to the screen. */
  layoutGlass() {
    const w = this.root.clientWidth || window.innerWidth, h = this.root.clientHeight || window.innerHeight;
    const svg = this.glass.firstChild;
    const two = w / h > 1.15;
    const r = two ? Math.min(h * 0.44, w * 0.29) : Math.min(w * 0.47, h * 0.36);
    const cy = h * (two ? 0.46 : 0.44), off = two ? r * 0.66 : 0;
    const set = (sel, cx, rr) => { const c = svg.querySelector(sel); c.setAttribute('cx', cx); c.setAttribute('cy', cy); c.setAttribute('r', rr); };
    set('.h1', w / 2 - off, r); set('.h2', w / 2 + off, r);
    set('.aim', w / 2, Math.max(16, r * 0.16));
    // (for the binoculars' first-look comet, scenes/lookout.js: the windows, and the size of the picture under them)
    const cv = this.game.canvas;
    this.glassAt = { w: cv?.clientWidth || w, h: cv?.clientHeight || h, cx: w / 2, x1: w / 2 - off, x2: w / 2 + off, y: cy, r };
  }

  /** A later sight has arrived (#109): the binoculars pop and twinkle until he has found it. */
  sightArrived() {
    this.refreshNew();
    if (this.game.mode !== 'play' || this.lookBtn.hidden) return;
    pop(this.lookBtn);
    this.game.audio.sfx('plop', { gain: 0.5 }); // (as a new thing flying into its tile)
    this.game.coach.offer('look', { key: 'look:sight', at: this.lookBtn, prio: 45, ttl: 20 }); // (and the hand, while he has not opened them twice: #136)
  }

  /** Something was found in the middle of the glass. */
  pingGlass() { const g = this.glass; g.classList.remove('ping'); void g.offsetWidth; g.classList.add('ping'); }

  /** Name banner for a far sight (no dinosaur picture: the binoculars themselves). */
  showSight(name, say = name) {
    this.bannerActor = null;
    this.bannerSay = say; // what the speaker button says again
    this.bannerName.textContent = name;
    this.bannerFact.textContent = '';
    this.banner.classList.remove('long');
    this.bannerPic.innerHTML = svgIcon('binoculars');
    this.banner.classList.add('sight');
    this.banner.classList.remove('hidden');
    this.bannerT = 6;
  }

  _setPic(btn, canvas) {
    btn.querySelector('canvas')?.remove();
    btn.prepend(copyCanvas(canvas));
  }

  // -------------------------------------------------------------- pockets
  /** A press on a bottom button: the door, the moon, or a ledge tile (its pocket). */
  /**
   * The sun pressed before everybody is asleep (Game.sunReady): it does not wake the park, but it answers: the button
   * nods sleepily, and the dinosaurs that already sleep snore with a z z z (shh, they are sleeping).
   */
  _sunWait() {
    const G = this.game, b = this.cats.sleep;
    b.classList.remove('shh'); void b.offsetWidth; b.classList.add('shh');
    G.audio.sfx('pop', { gain: 0.25 });
    for (const a of G.actors) if (a.asleep && !a.removed) { G.fx.zzz(a.bubbleAnchor()); a.say('snore', Math.random() * 0.3); }
  }

  /** A tile or round button was pressed (via: how a close-up was asked for, Game.openVisit). */
  _cat(id, via = 'door') {
    const G = this.game;
    if (id === 'sleep') { if (G.night && !G.sunReady) this._sunWait(); else G.setNight(!G.night); return; } // (the sun waits for everybody's z z z)
    if (id === 'water') { G.waterHere(); return; }
    if (id === 'call') { G.callAll(false); return; } // (no button any more: kept for the grown-ups' tools)
    if (id === 'visit') { if (G.mode === 'visit') { G.closeVisit(); } /* (the door out is a way out too, but the hand teaches the ✕: only the ✕ counts) */ else { this.foldPocket(); G.openVisit(this.doorActor, via); } return; } // (the one whose face is on the door) // the door: in, and the same door out
    if (id === 'dress' && G.mode !== 'visit') { G.openDress(); return; }
    if (this.open === id) { this.foldPocket(); return; }
    this.openPocket(id);
  }

  /** Unfold a tile's pocket beside it (page: which handful; a wish's thing is always in the first). */
  openPocket(id, page = 0) {
    const G = this.game, b = this.cats[id];
    if (!b || b.hidden || b.dataset.room !== this.room) return false;
    this.foldPocket();
    this.open = id; this.page = page;
    this.pocketTouchAt = G.coach?.clock ?? 0; // (the coach's clock: game time)
    if (this._seq) delete this._seq[id]; // (a fresh order for this opening: new things and the last used in front)
    this.root.dataset.open = id;
    b.classList.add('on');
    b.classList.remove('fresh');
    this._W = innerWidth; this._H = innerHeight; // (a rebuild under the finger would lose the tap: only a real resize rebuilds)
    this._fillTray(id);
    // (a new thing shown in three openings and never used is not new any more: the twinkle goes the next time)
    // (the same for a trick it has just learned, per dinosaur: then the play pocket no longer opens by itself for it, #116)
    for (const b of this.pocket.querySelectorAll('.item.new')) {
      const k = b.dataset.id, a = G.visit?.actor, tr = id === 'play' && TRICKS.includes(k) && a?.data.trickNew === k, key = tr ? `trick:${a.data.id}:${k}` : k;
      if (((this._seen ??= {})[key] = (this._seen[key] ?? 0) + 1) <= 3) continue;
      if (tr) { delete a.data.trickNew; G.persistSoon(); this.refreshNew(); } else G.notNew(k);
    }
    this.pocket.classList.remove('hidden', 'still');
    this._placePocket();
    G.audio.sfx('pop', { gain: 0.6 });
    return true;
  }

  /** Fold the open pocket (the room stays). */
  foldPocket() {
    this.closeCall(); // (only one thing unfolded at a time: the whistle's faces go too)
    if (this.game.held) this.game._clearHeld();
    if (this.open) this.cats[this.open]?.classList.remove('on');
    this.open = null;
    delete this.root.dataset.open;
    this.pocket.classList.add('hidden');
  }

  _closeTrayDom() { this.foldPocket(); }

  /** Back to the park: the pocket folds, and a close-up ends. */
  closeTray() {
    const G = this.game;
    this.foldPocket();
    if (G.mode === 'visit') G.closeVisit();
  }

  /**
   * The pocket sits beside its own tile, left of the rail, its little tip pointing at it: level with the
   * tile where it can be, always below the buttons along the top and on the screen (#92).
   */
  _placePocket() {
    if (!this.open) return;
    const H = this.root.clientHeight || innerHeight, m = 8;
    const t = this.cats[this.open].getBoundingClientRect(), L = this.ledge.getBoundingClientRect(), P = this.pocket;
    const w = P.offsetWidth, h = P.offsetHeight, cy = t.top + t.height / 2;
    const top0 = Math.max(this.meter.getBoundingClientRect().bottom, this.albumBtn.getBoundingClientRect().bottom, this.gearBtn.getBoundingClientRect().bottom, this.xBtn.getBoundingClientRect().bottom) + m;
    const top = Math.max(m, Math.min(H - m - h, Math.max(top0, cy - h / 2)));
    const left = L.left - Math.max(14, t.width * 0.2) - w;
    P.style.left = `${left}px`; P.style.top = `${top}px`;
    P.style.setProperty('--tip', `${Math.min(h - 22, Math.max(22, cy - top))}px`);
    if (this.heldEl) this._placeHeld();
  }

  /** How many things a pocket shows at once (the box makes one more): two wide and as many rows as fit under the top buttons (three, so five). */
  _pocketN() {
    const H = this.root.clientHeight || innerHeight, u = this.cats.food.offsetWidth || this.cats.eat.offsetWidth || 72;
    const rows = Math.floor((H - this.meter.getBoundingClientRect().bottom - 24 - u * 0.32) / (u * 1.2));
    return Math.max(3, Math.min(isPhone() ? 5 : 7, 2 * rows - 1)); // (a tablet: four rows, seven pictures; a phone stays at five: the pocket would cover the dinosaur, #106)
  }

  /**
   * What a pocket holds, in order (UX review for milestone 4, #106): the wished-for thing first, then the things
   * that are new to him (newest first, with a twinkle), then the last few he used from this pocket (so a favourite
   * stays near the front without counting), then the rest. The order is worked out when the pocket opens and kept
   * while it is open (`_seq`): nothing moves under his finger, only a wish puts its thing in front.
   */
  _pocketItems(cat) {
    const G = this.game, I = G.icons, out = [];
    const fresh = G.save.fresh ?? [];
    const order = (ids, want) => {
      let seq = this._seq?.[cat];
      if (!seq) {
        const recent = this._recent?.[cat] ?? [];
        const front = [...fresh, ...recent].filter((x, i, f) => ids.includes(x) && f.indexOf(x) === i);
        seq = [...front, ...ids.filter((x) => !front.includes(x))];
        (this._seq ??= {})[cat] = seq;
      }
      const all = [...seq.filter((x) => ids.includes(x)), ...ids.filter((x) => !seq.includes(x))];
      return want && all.includes(want) ? [want, ...all.filter((x) => x !== want)] : all;
    };
    const add = (id, pic, o = {}) => out.push({ id, pic, fresh: fresh.includes(id), ...o });
    const a = G.visit?.actor, w = a ? G.wishes.of(a) : null;
    // (a wish in the park for a toy or a decoration: that one first, and it beckons – review of #52)
    const pw = (kind) => G.wishes.list.find((x) => x.kind === kind)?.item ?? null;
    if (cat === 'food') { // (a park wish for a food: that one first and ringed, like a wished toy; its hand glides from it to the hungry one, #134)
      const want = pw('food');
      for (const f of want ? [want, ...FOOD_IDS.filter((x) => x !== want)] : FOOD_IDS) add(f, I.item(f), { drag: true, want: f === want });
    }
    if (cat === 'toys') { const want = pw('play'); for (const id of order(G.toysOwned, want)) add(id, id === 'bubbles' || id === 'music' ? I.symbol(id) : I.item(id), { drag: id !== 'music', want: id === want, on: G.items.isOut(id) }); } // (on: out in the park, like a worn hat: #107)
    if (cat === 'place') {
      // (the places themselves are areas now: the windows down the left edge)
      const want = pw('place');
      for (const id of order(G.decorOwned, want)) add(id, I.decor(id), { drag: true, want: id === want }); // tap: one more on the rim · drag: put it right there
    }
    if (cat === 'eat') for (const f of order(FOOD_IDS, w?.kind === 'food' ? w.item : null)) add(f, I.item(f), { want: w?.kind === 'food' && w.item === f });
    if (cat === 'play') {
      const plays = G.visit.plays().filter((id) => id !== 'brush');
      const want = w?.kind === 'trick' ? w.item : w?.kind === 'play' && w.item === 'ball' ? 'catch' : null;
      // (#108: the wished-for trick first, then the trick it learned last, then the rest; a trick it has just learned twinkles until it is done once)
      const newest = a ? newestTrick(a.spec, a.data) : null;
      let ids = order(plays, null);
      if (newest && ids.includes(newest)) ids = [newest, ...ids.filter((x) => x !== newest)];
      if (want && ids.includes(want)) ids = [want, ...ids.filter((x) => x !== want)];
      // (the ball picture can be dragged well out over the close-up and let go: a throw into the park, #68; a short wobble is a tap)
      for (const id of ids) add(id, PLAY_ICON[id] ? I.item(PLAY_ICON[id]) : I.symbol(id), { want: id === want, cls: 'play', drag: id === 'catch', ...(TRICKS.includes(id) ? { fresh: id === a?.data.trickNew } : {}) });
    }
    if (cat === 'care') {
      // clean & heal: the sponge (once washing has come it stays, muddy or not: #72), the toothbrush, and the doctor's things for an ouch
      const need = a?.needsCare;
      if (need) for (const c of CARE_ITEMS) add(c, I.item(c), { want: c === need, cls: 'care' });
      if (a?.mud || G.opened('wash')) add('sponge', I.item('sponge'), { want: w?.kind === 'wash' });
      add('brush', I.item('toothbrush'), { want: w?.kind === 'teeth' });
    }
    if (cat === 'dress') {
      const o = a?.data.outfit ?? {}, want = w?.kind === 'outfit' ? w.item : null;
      const SLOT = { hat: 0, eyes: 1, neck: 2 }, mine = G.outfitsOwned.map((id, i) => [id, i]).sort((x, y) => (SLOT[OUTFITS[x[0]].slot] ?? 3) - (SLOT[OUTFITS[y[0]].slot] ?? 3) || x[1] - y[1]).map((x) => x[0]); // (by kind: one box tap shows the glasses)
      for (const id of order(mine, want)) add(id, I.outfit(id), { on: o[OUTFITS[id].slot] === id, want: id === want });
      add('none', svgIcon('none'), { cls: 'plain' });
    }
    return out;
  }

  _fillTray(cat) {
    const all = this._pocketItems(cat), N = this._pocketN();
    if (cat === 'dress' && all.length > N + 1) { const i = all.findIndex((x) => x.id === 'none'); if (i >= 0) all.splice(N - 1, 0, ...all.splice(i, 1)); } // ("nothing": always the last of the first handful, never on the fifth page)
    this.pocket.innerHTML = '';
    this.pocket.dataset.cat = cat;
    this.tray.dataset.need = this.game.visit?.actor?.needsCare ?? '';
    // more than fit: a handful at a time, and the box tips out the next one (no arrows, no scrolling)
    const pages = all.length > N + 1 ? Math.ceil(all.length / N) : 1;
    this.page = ((this.page % pages) + pages) % pages;
    const shown = pages > 1 ? all.slice(this.page * N, this.page * N + N) : all;
    this.pocket.classList.toggle('one', shown.length + (pages > 1) < 2); // (a single picture: no empty second column)
    for (const it of shown) {
      const b = el('button', `item ${it.cls ?? ''}${it.want ? ' want' : ''}${it.on ? ' on' : ''}${it.fresh ? ' new' : ''}`);
      b.dataset.id = it.id;
      if (typeof it.pic === 'string') b.innerHTML = it.pic; else b.append(copyCanvas(it.pic));
      this._bindItem(b, it.id, !!it.drag);
      this.pocket.append(b);
    }
    if (pages > 1) {
      const box = el('button', 'item box', svgIcon('box'));
      box.dataset.id = '#box';
      onPress(box, () => { this.page++; this._fillTray(this.open); this._placePocket(); this.game.audio.sfx('pop', { gain: 0.5 }); });
      this.pocket.append(box);
    }
  }

  /** Redraw the open pocket in place (no pop-in animation). */
  refreshTray() {
    if (!this.open) return;
    this._fillTray(this.open);
    this.pocket.classList.add('still');
    this._placePocket();
  }

  refreshDress() { if (this.open === 'dress') this.refreshTray(); }

  /** A wish of the one in the close-up began or ended: its pocket opens by itself, or the picture stops beckoning. */
  wishChanged(started) { if (started) this.autoPocket(); else this.refreshTray(); }
  /** A wish ended: the ring round its picture in an open pocket goes (Wishes._end). */
  refreshWish() { if (this.open) this.refreshTray(); }

  /** The close-up has begun (or moved to another dinosaur). */
  enterVisit() {
    this.page = 0; // (the next dinosaur's wished-for thing is on the first handful)
    this._seq = null;
    this._need = this.game.visit?.actor?.needsCare ?? '';
    this._fillFaces();
    this.refreshVisit();
    this.autoPocket();
    this.refreshNew();
  }

  /** In the close-up the pocket of what it wants is open already: two taps for a wish, as in the park. */
  autoPocket() {
    const G = this.game, a = G.visit?.actor;
    if (G.mode !== 'visit' || !a) return;
    const w = G.wishes.of(a);
    const id = a.needsCare || w?.kind === 'wash' || w?.kind === 'teeth' ? 'care'
      : w?.kind === 'trick' || (w?.kind === 'play' && w.item === 'ball') ? 'play'
        : w?.kind === 'outfit' ? 'dress' : w?.kind === 'food' ? 'eat' : !w && this._trickNew(a) ? 'play' : null; // (a trick it has just learned: its picture is waiting, #108)
    if (id && !this.cats[id].hidden) { if (this.open === id) { this.page = 0; this.refreshTray(); } else this.openPocket(id); }
    else if (this.open) this.refreshTray();
  }

  /** The faces down the left edge of the close-up: a tap on another one moves the close-up there. */
  _fillFaces() {
    const G = this.game, cur = G.visit?.actor;
    this.faces.innerHTML = '';
    const awake = G.actors.filter((a) => !a.asleep && !a.removed);
    if (G.mode !== 'visit' || awake.length < 2) return;
    for (const a of awake) {
      const f = el('button', `face${a === cur ? ' cur' : ''}`);
      f.append(copyCanvas(G.icons.dino(a.data.sp, a.data.seed, a.stage)));
      f.setAttribute('aria-label', dinoText(a.data.sp).name);
      onPress(f, () => { if (a !== G.visit.actor && !a.removed && !a.asleep) { G._visitTo(a); G.audio.sfx('whoosh'); } });
      this.faces.append(f);
    }
  }

  // ---------------------------------------------------------------- areas
  /** The picture in an area's window: its place, round, with the faces of who lives there. */
  _windowPic(id) {
    const G = this.game, I = G.icons, s = 192;
    const cv = el('canvas'); cv.width = cv.height = s;
    const g = cv.getContext('2d');
    g.save(); g.beginPath(); g.arc(s / 2, s / 2, s / 2, 0, 7); g.clip();
    const T = I.theme(id), k = T.width;
    g.drawImage(T, k * 0.1, k * 0.14, k * 0.8, k * 0.72, -s * 0.1, -s * 0.02, s * 1.2, s * 1.04); // (the painting without its frame, filling the circle)
    const who = G.livesIn(id).slice(0, 4);
    const n = who.length, sz = n <= 1 ? 0.78 : n === 2 ? 0.62 : 0.5;
    who.forEach((d, i) => {
      const w = s * sz, x = n <= 2 ? s / 2 - (n * w) / 2 + i * w * 0.92 + (n === 2 ? w * 0.04 : 0) : (i % 2) * s * 0.46 + s * 0.04, y = n <= 2 ? s - w * 0.98 : s * 0.1 + Math.floor(i / 2) * s * 0.4;
      g.drawImage(I.dino(d.sp, d.seed, stageForXp(d.xp)), x, y, w, w);
    });
    g.restore();
    return cv;
  }

  /** Build the windows again (who lives where changed, a place opened: `fresh` pops in and the hand shows it). */
  refreshAreas(fresh = null, hand = true) {
    const G = this.game, own = G.areasOwned, cur = G.save.area;
    this.areasEl.innerHTML = '';
    this.areasEl.hidden = own.length < 2; // (one place: nothing to choose)
    const onPark = () => [...G.pointers.values()].some((P) => performance.now() - P.down < 8000); // (a finger on the park too, now: a palm; a lost pointer of long ago does not count)
    for (const id of own) {
      const w = el('button', `win${id === cur ? ' cur' : ''}${G.save.areas[id]?.pending?.kind === 'egg' && id !== cur ? ' nest' : ''}`);
      if (id === fresh) popIn(w);
      w.dataset.area = id;
      w.setAttribute('aria-label', t('a_area'));
      w.append(this._windowPic(id), el('span', 'egg', svgIcon('nest')));
      // a clean tap only: one finger, pressed and let go on the same window (a hand smearing down the edge, or a palm
      // with several fingers on the windows or on the park meanwhile, goes nowhere)
      w.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        const now = performance.now(), D = this._winDown;
        if (D && now - D.t < 900) { D.dirty = true; return; }
        this._winDown = { id, p: e.pointerId, x: e.clientX, y: e.clientY, t: now, dirty: onPark() };
      });
      w.addEventListener('pointercancel', () => { this._winDown = null; });
      w.addEventListener('pointerup', (e) => {
        const D = this._winDown;
        if (D && D.p !== e.pointerId) { D.dirty = true; return; } // (another finger of the same hand)
        this._winDown = null;
        if (!D || D.dirty || onPark() || D.id !== id || Math.hypot(e.clientX - D.x, e.clientY - D.y) > 24 || performance.now() - D.t > 900) return;
        pop(w);
        const nest = G.save.areas[id]?.pending?.kind === 'egg';
        if (id === G.save.area) G.hopHere(); else if (G.goToArea(id, w.getBoundingClientRect())) { G.coach.done('area'); if (nest) G.coach.done('nest'); } // (he found a waiting nest: the hand that shows it stops after three)
      });
      w.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (id === G.save.area) G.hopHere(); else G.goToArea(id, w.getBoundingClientRect()); } });
      this.areasEl.append(w);
    }
    if (fresh && hand) this._pointWin(fresh, 'area', { key: 'area:' + fresh, ttl: 5, gaps: [0] });
  }

  /** The pointing hand on an area's window (the first times: a new place, a nest waiting there). The windows are built anew often: found by their place each frame. */
  _pointWin(id, skill, cue = {}) {
    const G = this.game;
    return G.coach.offer(skill, { at: { sel: `.areas .win[data-area="${id}"]`, dy: 0.6 }, when: () => G.mode === 'play' && !G.night, ...cue });
  }

  /**
   * Now and then a window beckons (a wiggle): a nest waits there, or the baby lives there and none
   * lives here (its growing makes the next egg, notes/game-loop.md "Areas": it must not be forgotten), or a baby there
   * waits at the edge of a kid to grow up in front of him (Game.atKidEdge; with two babies, #186).
   */
  _beckon() {
    const G = this.game;
    if (G.mode !== 'play' || G.night) return;
    this._beckT = (this._beckT ?? 0) + 1;
    if (this._beckT < 14) return;
    this._beckT = 0;
    const baby = (d) => stageForXp(d.xp) === 0;
    const here = G.livesIn(G.save.area).some(baby);
    for (const w of this.areasEl.children) {
      const id = w.dataset.area;
      if (id === G.save.area) continue;
      if (G.save.areas[id]?.pending?.kind === 'egg' || (!here && G.livesIn(id).some(baby)) || G.livesIn(id).some((d) => G.atKidEdge(d))) { w.classList.remove('call'); void w.offsetWidth; w.classList.add('call'); }
    }
    // (the hand that shows a waiting nest comes from the coach, until he has gone to one three times: ui/coach.js)
  }

  /** The nest of an area that was full flies from the meter to the window of the area with room, and waits there. */
  sendNest(id) {
    const G = this.game;
    if (!this.areasEl.querySelector(`.win[data-area="${id}"]`)) this.refreshAreas(); // (a place that just opened has its window already, popping in)
    const w = this.areasEl.querySelector(`.win[data-area="${id}"]`), r = this.meter.getBoundingClientRect(), to = w?.getBoundingClientRect();
    const done = () => this.refreshAreas(); // (then the coach's hand shows the window: ui/coach.js)
    if (!to?.width) { done(); return; }
    w.classList.remove('nest');
    const s = el('div', 'fly present', svgIcon('nest'));
    this.layer.append(s);
    const sx = r.left + r.width / 2, sy = r.top + r.height / 2, x = to.left + to.width / 2, y = to.top + to.height / 2;
    const finish = () => { s.remove(); done(); };
    if (!s.animate) { finish(); return; }
    const a = s.animate([
      { transform: `translate(${sx}px, ${sy}px) scale(0.2)`, opacity: 0 },
      { transform: `translate(${sx}px, ${sy}px) scale(1.3) rotate(-8deg)`, opacity: 1, offset: 0.3 },
      { transform: `translate(${x + 60}px, ${(sy + y) / 2}px) scale(1.5) rotate(8deg)`, opacity: 1, offset: 0.65 },
      { transform: `translate(${x}px, ${y}px) scale(0.7)`, opacity: 1 },
    ], { duration: 1500, easing: 'ease-in-out' });
    a.onfinish = finish; a.oncancel = finish;
  }

  /**
   * Going to another area: its window opens over the whole screen (a growing circle with that place in
   * it), the swap happens behind it, and then it clears to show the place with its dinosaurs.
   */
  iris(id, from, swap, done) {
    const W = innerWidth, H = innerHeight, r = from ?? { left: 20, top: H / 2, width: 60, height: 60 };
    const x = r.left + r.width / 2, y = r.top + r.height / 2, R = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) + 10;
    const T = this.game.icons.theme(id), k = T.width;
    const cv = el('canvas'); cv.width = 256; cv.height = 160;
    cv.getContext('2d').drawImage(T, k * 0.1, k * 0.14, k * 0.8, k * 0.72, 0, 0, 256, 160);
    const o = el('div', 'iris'), shield = el('div', 'iris-shield'); // (the circle only takes touches where it is drawn: the shield takes every other one until the trip is over)
    o.style.backgroundImage = `url(${cv.toDataURL()})`;
    shield.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); });
    this.root.append(shield, o);
    let swapped = false, ended = false;
    const doSwap = () => { if (swapped) return; swapped = true; swap(); };
    const end = () => { if (ended) return; ended = true; doSwap(); o.remove(); shield.remove(); done(); };
    if (this.game.fixed) { // ?fixed=1 (tests, #184 step 5): the trip on the game's clock, its swap and its end as the page's
      // animations would have them (the circle grown at 0.48 s, cleared at 1.12 s); the animations are only drawn
      const G = this.game;
      o.animate?.([{ clipPath: `circle(${r.width / 2}px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }], { duration: 480, easing: 'ease-in', fill: 'forwards' });
      G.after(0.48, () => { doSwap(); o.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 520, delay: 120, easing: 'ease-out', fill: 'forwards' }); });
      G.after(1.12, end);
      return;
    }
    if (!o.animate) { end(); return; }
    const grow = o.animate([{ clipPath: `circle(${r.width / 2}px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }], { duration: 480, easing: 'ease-in', fill: 'forwards' });
    const clear = () => {
      doSwap();
      const f = o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, delay: 120, easing: 'ease-out', fill: 'forwards' });
      f.onfinish = end; f.oncancel = end;
    };
    grow.onfinish = clear; grow.oncancel = clear;
    setTimeout(end, 3000); // (a hidden tab does not animate: it is there anyway)
  }

  /** A food is in the child's hand: it hovers big beside the pocket until it is given to somebody (null: gone). */
  setHeld(id) {
    this.heldEl?.remove(); this.heldEl = null;
    if (id) { // it lies on an open hand, with a soft light behind it: "in my hand", not "a plant in the park" (#134)
      this.heldEl = el('div', 'heldfood', '<i class="glow"></i>' + svgIcon('palm'));
      this.heldEl.append(copyCanvas(this.game.icons.item(id)));
      this.layer.append(this.heldEl); this._placeHeld();
    }
    for (const b of this.pocket.querySelectorAll('.item')) b.classList.toggle('on', !!id && b.dataset.id === id && this.open === 'food');
  }

  /** The food in the hand hovers just left of the open pocket, level with its middle (over the park, never over a picture). */
  _placeHeld() {
    const P = this.pocket.getBoundingClientRect(), s = this.heldEl.offsetWidth || 90;
    if (!P.width) return;
    this.heldEl.style.setProperty('--hx', `${Math.max(s * 0.6, P.left - s * 0.7)}px`);
    this.heldEl.style.setProperty('--hy', `${P.top + P.height / 2}px`);
  }

  /** He used this one: no longer new, and one of the last used of its pocket. */
  _used(id) {
    if (this.open && id !== 'none') { const r = ((this._recent ??= {})[this.open] ??= []); r.splice(0, r.length, id, ...r.filter((x) => x !== id).slice(0, 2)); }
    this.game.notNew(id);
  }

  _use(id) {
    const G = this.game, V = G.visit;
    this._used(id);
    switch (this.open) {
      case 'food': G.hold(id); break; // food is taken in the hand first: who gets it?
      case 'toys': G.useItem(id); break;
      case 'place': G.usePlace(id); break;
      case 'eat': V.feed(id); break;
      case 'play': if (id === 'catch') V.toss(); else if (TRICKS.includes(id)) V.trick(id); break;
      case 'care': if (id === 'sponge') V.sponge(); else if (id === 'brush') V.takeBrush(); else if (CARE_ITEMS.includes(id)) V.treat(id); break;
      case 'dress': G.wear(id); break;
      default: break;
    }
  }

  /** Tap = use it; drag onto the park = put it exactly there. */
  /**
   * A picture in a pocket: a tap uses it (food: it goes in the hand), and a picture that may be dragged follows the
   * finger out over the park and is put down where it is let go (#130). The drag is followed on the window, not on the
   * button: a pocket that redraws under the finger (a wish begins, the screen turns) or a lost pointer capture on an
   * older tablet never drops it. A drag the browser cancels once the picture is out over the park is put down where
   * the finger last was (nothing he did is lost). The pocket itself never pans or scrolls the page (touchmove).
   */
  _bindItem(btn, id, canDrag) {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      try { btn.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      this._endDrag(null, true); // (a drag left over from a finger the browser forgot)
      this._drag = { id, canDrag, btn, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, ghost: null, pid: e.pointerId, hist: [] };
      pop(btn);
    });
    btn.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this._use(id); } });
    if (this._dragBound) return;
    this._dragBound = true;
    const move = (e) => {
      const st = this._drag;
      if (!st || e.pointerId !== st.pid) return;
      st.lx = e.clientX; st.ly = e.clientY;
      if (st.canDrag && !st.ghost && Math.hypot(e.clientX - st.x, e.clientY - st.y) > DRAG_START) {
        const src = st.btn.querySelector('canvas');
        st.ghost = src ? copyCanvas(src, 'ghost') : el('div', 'ghost', st.btn.innerHTML);
        this.layer.append(st.ghost);
      }
      if (st.ghost) st.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -70%)`;
      st.hist.push({ x: e.clientX, y: e.clientY, t: performance.now() }); if (st.hist.length > 12) st.hist.shift();
    };
    window.addEventListener('pointermove', move, { capture: true, passive: true });
    window.addEventListener('pointerup', (e) => { if (this._drag?.pid === e.pointerId) this._endDrag(e, false); }, { capture: true });
    window.addEventListener('pointercancel', (e) => { if (this._drag?.pid === e.pointerId) this._endDrag(e, true); }, { capture: true });
    // (an old touch browser may start a pan on the pocket however touch-action is set: a touchmove that is not passive stops it)
    this.pocket.addEventListener('touchmove', (e) => { if (this._drag) e.preventDefault(); }, { passive: false });
    this.pocket.addEventListener('pointerdown', () => { this.pocketTouchAt = this.game.coach?.clock ?? 0; }, { capture: true }); // (he is using it: a hint for another tile waits, ui/coach.js)
  }

  /** The finger of a pocket picture lifted (or the browser took it away: cancelled). */
  _endDrag(e, cancelled) {
    const s = this._drag;
    if (!s) return;
    this._drag = null;
    s.ghost?.remove();
    if (!e) return;
    const id = s.id;
    if (!cancelled && s.btn?.classList.contains('want') && this.open !== 'food') this.game.coach.done('pick'); // (the ringed picture: the food's is done when it is given)
    // cancelled while the picture was out over the park: put down where the finger was last seen
    if (cancelled && !(s.ghost && document.elementFromPoint(s.lx, s.ly) === this.game.canvas)) return;
    const x = cancelled ? s.lx : e.clientX, y = cancelled ? s.ly : e.clientY;
    const overPark = s.ghost && document.elementFromPoint(x, y) === this.game.canvas;
    // the ball picture dragged out over the close-up, a real way (not a wobble on the tray), and let go: thrown (#68)
    const H = window.innerHeight || 1, sx = (x - s.x) / H, sy = (y - s.y) / H;
    if (overPark && id === 'catch' && this.open === 'play' && Math.hypot(sx, sy) > 0.12) {
      const now = performance.now(), h = s.hist.find((q) => now - q.t <= 140) ?? s.hist[0] ?? { x: s.x, y: s.y, t: now };
      const v = Math.hypot(x - h.x, y - h.y) / Math.max(0.03, (now - h.t) / 1000) / H;
      if (this.game.throwFromCloseUp(sx, sy, Math.max(v, Math.hypot(sx, sy) * 3.5))) return;
    }
    if (id === 'catch' && this.open === 'play') { this._use(id); return; } // (else: a toss, as a tap – or nothing, for a sore one)
    if (overPark) this._used(id); // (dragged out: used, as a tap is)
    if (overPark && this.open === 'place') this.game.usePlace(id, x, y);
    else if (overPark) this.game.useItem(id, x, y); else if (!cancelled) this._use(id);
  }

  /** A decoration or a big toy is in the child's hand (over = it hovers over the toy box, #127). */
  setCarrying(on, over = false) {
    if (on) this.root.dataset.carry = over ? 'over' : '1'; else delete this.root.dataset.carry;
  }

  nudge(cat) {
    const b = this.cats[cat];
    if (!b || this.open === cat) return;
    b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge');
  }

  /** The games button wiggles: a dinosaur wishes to play a game (#217), the button is the way to the table. */
  nudgeGames() {
    const b = this.gamesBtn;
    if (!b || b.hidden || this.game.mode !== 'play') return;
    b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge');
  }

  // ---------------------------------------------------------------- the hand
  // The pointing hand is drawn here and owned by the coach (ui/coach.js): it decides what it shows,
  // when and where; these only draw it. It never takes a touch (`.hand` has pointer-events: none).

  /** The hand appears (gesture: tap · side · rub · glide · swipe); over: drawn on top of a sheet. */
  handShow(gesture = 'tap', over = false) {
    if (!this.hand) this.hand = el('div', 'hand', svgIcon('hand'));
    const h = this.hand, host = over ? this.overlay : this.layer;
    if (h.parentNode !== host) host.append(h);
    h.classList.remove('show', 'rub', 'side', 'glide', 'up', 'press'); void h.offsetWidth;
    h.classList.add('show');
    if (gesture === 'rub' || gesture === 'side') h.classList.add(gesture);
    if (gesture === 'glide' || gesture === 'swipe') h.classList.add('glide'); // (moved by the coach each frame; no bob of its own)
  }

  /** The hand's tip goes to x, y (press: pressed in, for a glide; up: from below, near the top edge). */
  handMove(x, y, press = false, up = false) {
    const h = this.hand;
    if (!h) return;
    h.style.left = `${x}px`; h.style.top = `${y}px`;
    h.classList.toggle('press', !!press);
    h.classList.toggle('up', !!up && !h.classList.contains('side') && !h.classList.contains('rub'));
  }

  handHide() { this.hand?.classList.remove('show'); }

  /** Hide the hand now (what it showed has been done). */
  hidePoint() { this.game.coach?.hide(); }

  /** Is the hand showing something now? */
  get pointing() { return !!this.game.coach?.showing; }

  /** The hand at a button: a tile of the rail is shown from the left (from above, the hand would cover the tile over it), anything else from above. */
  btnCue(b) { return { at: b, gesture: b.classList.contains('tile') ? 'side' : 'tap' }; }

  // ---------------------------------------------------------------- meter
  /** frac 0…1 of the way to the next present; waiting = one stands in the park, ready to be opened. */
  setMeter(frac, waiting = false) {
    this.meter.style.setProperty('--p', String(frac));
    this.meter.classList.toggle('waiting', !!waiting);
  }

  /**
   * The full meter turns into a present that flies into the park. onLeave runs when it lets
   * go of the meter (time to show the meter empty again), onLand when it has arrived at x, y.
   */
  flyPresent(kind, x, y, onLeave, onLand) {
    const r = this.meter.getBoundingClientRect();
    const sx = r.left + r.width / 2, sy = r.top + r.height / 2;
    this.meter.classList.remove('burst'); void this.meter.offsetWidth; this.meter.classList.add('burst');
    const s = el('div', 'fly present', svgIcon(kind === 'egg' ? 'nest' : 'gift'));
    this.layer.append(s);
    let left = false, landed = false;
    const leave = () => { if (left) return; left = true; onLeave?.(); };
    // no onLand: the game lands the box on its own clock and calls the function returned here to take the picture away;
    // till then it waits at its end point (a slow tablet's game clock runs behind the wall clock: no gap with no box, #78)
    const done = () => { leave(); s.remove(); };
    const land = () => { if (landed) return; landed = true; leave(); if (onLand) { s.remove(); onLand(); } };
    if (!s.animate) { land(); return done; }
    const mx = (sx + x) / 2, my = Math.min(sy, y) - Math.max(50, window.innerHeight * 0.1);
    const a = s.animate([
      { transform: `translate(${sx}px, ${sy}px) scale(0.2)`, opacity: 0 },
      { transform: `translate(${sx}px, ${sy}px) scale(1.25) rotate(-8deg)`, opacity: 1, offset: 0.22 },
      { transform: `translate(${sx}px, ${sy}px) scale(1.45) rotate(8deg)`, opacity: 1, offset: 0.4 },
      { transform: `translate(${mx}px, ${my}px) scale(1.6) rotate(-10deg)`, opacity: 1, offset: 0.72 },
      { transform: `translate(${x}px, ${y}px) scale(1) rotate(0deg)`, opacity: 1 },
    ], { duration: 1700, easing: 'ease-in-out', fill: 'forwards' });
    setTimeout(leave, 700);
    setTimeout(land, 2600); // safety net if the animation never reports back (hidden tab)
    if (!onLand) setTimeout(() => s.remove(), 8000); // (and if the game never takes it away)
    a.onfinish = land; a.oncancel = land;
    return done;
  }

  /**
   * A decoration that made room goes home: its picture flies from where it stood (x, y on screen) in an arc into
   * the decorations tile, which gives a little pop. Off screen or with the tile hidden it just goes (#115).
   * cat 'toys': a toy goes home into the toys tile the same way (the toy cap, #107).
   */
  flyHome(id, x, y, cat = 'place') {
    const tile = this.cats[cat], r = tile?.getBoundingClientRect();
    if (!r?.width) return;
    const s = el('div', 'fly');
    s.append(copyCanvas(cat === 'toys' ? this.game.icons.item(id) : this.game.icons.decor(id)));
    this.layer.append(s);
    const tx = r.left + r.width / 2, ty = r.top + r.height / 2, mx = (x + tx) / 2, my = Math.min(y, ty) - Math.max(60, window.innerHeight * 0.12);
    const finish = () => { s.remove(); pop(tile); this.game.audio.sfx('plop', { gain: 0.5 }); };
    if (!s.animate) { finish(); return; }
    const a = s.animate([
      { transform: `translate(${x}px, ${y}px) scale(1.3)`, opacity: 1 },
      { transform: `translate(${x}px, ${y - 30}px) scale(1.5) rotate(-10deg)`, opacity: 1, offset: 0.2 },
      { transform: `translate(${mx}px, ${my}px) scale(1.2) rotate(8deg)`, opacity: 1, offset: 0.6 },
      { transform: `translate(${tx}px, ${ty}px) scale(0.6) rotate(0deg)`, opacity: 1 },
    ], { duration: 1100, easing: 'ease-in-out' });
    a.onfinish = finish; a.oncancel = finish;
  }

  /** The trick this dinosaur has just learned, if its play pocket shows it (a hand-edited save may name one it cannot do, #116). */
  _trickNew(a) {
    const k = a?.data.trickNew;
    return k && this.game.visit?.actor === a && this.game.visit.plays().includes(k) ? k : null;
  }

  /** A tile has a twinkle in its corner while its pocket holds something new (#106). */
  refreshNew() {
    const G = this.game, F = G.save.fresh ?? [];
    const has = { toys: G.toysOwned, place: G.decorOwned, dress: G.outfitsOwned };
    for (const [cat, ids] of Object.entries(has)) this.cats[cat]?.classList.toggle('new', F.some((x) => ids.includes(x)));
    const nw = G.mode === 'visit' ? this._trickNew(G.visit?.actor) : null; // (a trick it has just learned: until it has been done once, #108)
    this.cats.play?.classList.toggle('new', !!nw);
    this.lookBtn.classList.toggle('new', !!G.sights?.unseen().length); // (a later sight has arrived and is not found yet, #109)
    this.gamesBtn.classList.toggle('new', F.some(isGame)); // (a game came and he has not picked it at the table yet, #191)
    if (this.open) for (const b of this.pocket.querySelectorAll('.item')) b.classList.toggle('new', this.open === 'play' && TRICKS.includes(b.dataset.id) ? b.dataset.id === nw : F.includes(b.dataset.id));
  }

  /**
   * A dinosaur has learned a trick (#108). In its close-up the play pocket opens with the new picture first, twinkling;
   * in the park the picture pops out of it and flies to the door (the close-up is where tricks are done).
   */
  trickLearned(a, kind) {
    const G = this.game;
    if (G.mode === 'visit' && G.visit?.actor === a) {
      if (this._seq) delete this._seq.play;
      this.page = 0;
      if (this.open === 'play') { this._fillTray('play'); this._placePocket(); } else this.openPocket('play');
      this.refreshNew();
      return;
    }
    if (G.mode !== 'play' || a.removed) return;
    const p = a.bubbleAnchor().project(G.camera);
    this.flyNew(kind, G.icon(kind), { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight });
  }

  /**
   * Something new came out of a gift box: a small copy of its picture flies from the middle of the screen into the
   * tile it lives in (outfits: the door, the close-up is where dress-up is), which pops: "the new thing lives in there".
   */
  flyNew(id, pic, from = null) {
    const G = this.game, tile = TRICKS.includes(id) ? this.door : isGame(id) ? this.gamesBtn : G.decorOwned.includes(id) ? this.cats.place : G.toysOwned.includes(id) ? this.cats.toys : this.door; // (a trick: from the dinosaur to the door, #108; a game: to the table's button, #191)
    const r = tile?.getBoundingClientRect();
    this.refreshNew();
    if (!r?.width || !pic) return;
    const s = el('div', 'fly');
    s.append(copyCanvas(pic));
    this.layer.append(s);
    const x = from?.x ?? innerWidth / 2, y = from?.y ?? innerHeight * 0.45, tx = r.left + r.width / 2, ty = r.top + r.height / 2;
    const finish = () => { s.remove(); pop(tile); G.audio.sfx('plop', { gain: 0.5 }); };
    if (!s.animate) { finish(); return; }
    const a = s.animate([
      { transform: `translate(${x}px, ${y}px) scale(0.3)`, opacity: 0 },
      { transform: `translate(${x}px, ${y}px) scale(1.6)`, opacity: 1, offset: 0.25 },
      { transform: `translate(${(x + tx) / 2}px, ${Math.min(y, ty) - 60}px) scale(1.3) rotate(-8deg)`, opacity: 1, offset: 0.65 },
      { transform: `translate(${tx}px, ${ty}px) scale(0.6)`, opacity: 1 },
    ], { duration: 1300, easing: 'ease-in-out' });
    a.onfinish = finish; a.oncancel = finish;
  }

  /** A star flies from a point on screen into the meter. */
  flyStar(x, y, done) {
    const s = el('div', 'fly', svgIcon('star'));
    this.layer.append(s);
    const r = this.meter.getBoundingClientRect();
    const tx = r.left + r.width / 2, ty = r.top + r.height / 2;
    const mx = (x + tx) / 2 + (Math.random() - 0.5) * 120, my = Math.min(y, ty) - 60;
    const finish = () => { s.remove(); pop(this.meter); done?.(); };
    if (!s.animate) { finish(); return; }
    const a = s.animate([
      { transform: `translate(${x}px, ${y}px) scale(0.2) rotate(0deg)`, opacity: 0.6 },
      { transform: `translate(${mx}px, ${my}px) scale(1.25) rotate(140deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${tx}px, ${ty}px) scale(0.55) rotate(360deg)`, opacity: 1 },
    ], { duration: 850, easing: 'ease-in-out' });
    a.onfinish = finish; a.oncancel = finish;
  }

  flash() { this.flashEl.classList.remove('go'); void this.flashEl.offsetWidth; this.flashEl.classList.add('go'); }
  /** Everybody was called (a finger held on the ground, or a voice): the door gives a little ring. */
  pulseCall(fromMic = false) { const b = !fromMic && this.whistle.offsetWidth ? this.whistle : this.door; b.classList.remove('ping'); void b.offsetWidth; b.classList.add('ping'); }

  // ------------------------------------------------------------- the whistle
  /**
   * The whistle (owner, after the areas: "a wistle button for calling them … the dinos in the current place will
   * come to the front and dino not yet there will arrive"). Every tap: the whistle, and everybody here runs to
   * the front. When somebody lives in another place, their faces pop up in a row beside it, each on the picture
   * of its place; one tap on a face calls that one (notes/game-loop.md "Areas").
   */
  pressWhistle() {
    const G = this.game, now = performance.now();
    if (G.mode !== 'play' || G.night || G.travelling || !G.started) return;
    if (this.calling) { if (now - this._callT > 1000) { this.closeCall(); G.audio.sfx('pop', { gain: 0.4 }); } return; } // (a second tap folds it, like every tile; not a mashing finger's second tap)
    if (G.rewards.active || G.growShow) { G.audio.sfx('pop', { gain: 0.3 }); return; } // (a big moment: everybody watches; the other bottom buttons wait too)
    this.foldPocket();
    G.coach.hide();
    G.callAll(false);
    const away = G.save.dinos.filter((d) => d.area !== G.save.area && G.areasOwned.includes(d.area));
    if (!away.length || G.rewards.active || G.growShow || G.presentFlying) return;
    G.coach.done('whistle');
    this.openCall(away);
  }

  /** One face of the row: the place it lives in, painted round, and its face big in front (a baby glows: it must not be forgotten). */
  _callPic(d) {
    const G = this.game, I = G.icons, s = 192;
    const cv = el('canvas'); cv.width = cv.height = s;
    const g = cv.getContext('2d');
    g.save(); g.beginPath(); g.arc(s / 2, s / 2, s / 2, 0, 7); g.clip();
    const T = I.theme(d.area), k = T.width;
    g.drawImage(T, k * 0.1, k * 0.14, k * 0.8, k * 0.72, -s * 0.1, -s * 0.02, s * 1.2, s * 1.04);
    g.drawImage(I.dino(d.sp, d.seed, stageForXp(d.xp)), -s * 0.04, s * 0.06, s * 1.08, s * 1.08);
    g.restore();
    return cv;
  }

  /** The row of faces beside the whistle: who lives elsewhere, grouped by place (in the windows' order), popping in one by one. */
  openCall(away) {
    const G = this.game, row = this.callRow;
    row.innerHTML = '';
    const onPark = () => [...G.pointers.values()].some((P) => performance.now() - P.down < 8000);
    let i = 0, last = null;
    for (const id of G.areasOwned) for (const d of away.filter((x) => x.area === id)) {
      if (last && last !== id) row.append(el('span', 'sep'));
      last = id;
      const f = el('button', `face${stageForXp(d.xp) === 0 ? ' baby' : ''}`);
      f.dataset.sp = d.sp; f.dataset.area = d.area;
      f.setAttribute('aria-label', dinoText(d.sp).name);
      f.style.animationDelay = `${i * 90}ms`;
      f.append(this._callPic(d));
      // a clean tap only, as on the windows: one finger, pressed and let go on the same face (a smear along the row,
      // or a palm with fingers on the park too, calls nobody); holding still is fine
      f.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        const D = this._callDown;
        if (D && performance.now() - D.t < 900) { D.dirty = true; return; }
        this._callDown = { f, p: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), dirty: onPark() };
      });
      f.addEventListener('pointercancel', () => { this._callDown = null; });
      f.addEventListener('pointerup', (e) => {
        e.preventDefault(); e.stopPropagation();
        const D = this._callDown;
        if (D && D.p !== e.pointerId) { D.dirty = true; return; }
        this._callDown = null;
        if (!D || D.f !== f) return;
        // a palm, a second finger or a slide: nobody comes, but the face still answers (a pop and its far-away chirp: never nothing)
        if (D.dirty || onPark() || Math.hypot(e.clientX - D.x, e.clientY - D.y) > 30) { pop(f); G.audio.voice(SPECIES[d.sp].voice, stageForXp(d.xp), 'chirp', 0.12, d.seed); return; }
        this.callFace(d, f);
      });
      f.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.callFace(d, f); } });
      row.append(f);
      const n = i++;
      setTimeout(() => { if (this.calling && f.isConnected && n < 6) G.audio.voice(SPECIES[d.sp].voice, stageForXp(d.xp), 'chirp', 0.12, d.seed); }, 250 + n * 160); // (each from far away)
    }
    this.calling = true; this._callT = performance.now(); this._callDown = null;
    this.whistle.classList.add('on');
    row.classList.remove('hidden');
    // the faces shrink to stay in one row (down to 48 px) rather than cover the front of the park with a second row
    const u = this.uprobe.getBoundingClientRect().width || 56, gap = u * 0.14, seps = row.querySelectorAll('.sep').length;
    const size = Math.floor(Math.max(48, Math.min(Math.max(56, u), (row.clientWidth - (i - 1) * gap - seps * (u * 0.3 + gap)) / Math.max(1, i))));
    row.style.setProperty('--face', `${size}px`);
    // (the hand on the first face comes from the coach while the row is open, until he has called two: ui/coach.js)
  }

  /** Fold the row of faces (a face was tapped, the park, another button, a trip, the night, a while). */
  closeCall() {
    if (!this.calling) return;
    this.calling = false; this._callDown = null;
    this.game.coach?.hide('callFace'); // (its hand goes with the faces: never a hand at nothing)
    this.callRow.classList.add('hidden');
    this.callRow.innerHTML = '';
    this.whistle.classList.remove('on');
  }

  /**
   * A face was tapped: "Rex, come here!" There is room here: it comes running in from the left, under the
   * windows. No room here: he goes to it (its place opens out of the face), and there it runs to the front.
   */
  callFace(d, f) {
    const G = this.game, r = f.getBoundingClientRect(), from = d.area, txt = dinoText(d.sp);
    this.closeCall();
    G.coach.hide();
    const chirp = () => G.audio.voice(SPECIES[d.sp].voice, stageForXp(d.xp), 'chirp', 0.2, d.seed);
    const hopWin = (id) => { const w = this.areasEl.querySelector(`.win[data-area="${id}"]`); if (w) { w.classList.remove('call'); void w.offsetWidth; w.classList.add('call'); } };
    if (G.callHere(d, { side: -1 })) {
      G.coach.done('callFace');
      G.speech.say(t('come_here', { name: txt.say }));
      chirp(); hopWin(from);
    } else if (G.goToArea(from, r, () => G.comeForward(d))) {
      G.coach.done('callFace');
      chirp();
    } else { chirp(); hopWin(from); } // (neither, just now: it answers from far away)
  }

  /** The hand on the whistle (the first times he is in a place with room while somebody lives elsewhere). */
  pointWhistle(onShow) {
    const G = this.game;
    if (G.mode !== 'play' || G.night || G.travelling || G.present || G.presentFlying || this.open || this.calling || this.pointing) return false;
    return G.coach.offer('whistle', { key: 'whistle', at: { el: this.whistle, dy: 0.55 }, ttl: 1, onShow });
  }
  /**
   * The red ✕ (#137): back to the park from the close-up or the binoculars. A clean tap only, like the windows: one
   * finger pressed and let go on it (within 0.9 s and 24 px), no other finger on the screen meanwhile (a palm resting
   * in the corner does not leave). The old ways out stay: the door back, the binoculars' own button, the timeouts.
   */
  _bindX() {
    const b = this.xBtn, G = this.game;
    b.setAttribute('aria-label', t('a_back'));
    const others = (e) => { if (this._xDown && e.pointerId !== this._xDown.p) this._xDown.dirty = true; };
    window.addEventListener('pointerdown', others, true);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      const now = performance.now(), D = this._xDown;
      if (D && D.p !== e.pointerId && now - D.t < 900) { D.dirty = true; return; }
      const park = [...(G.pointers?.values() ?? [])].some((P) => now - P.down < 8000); // (a finger on the park too: a palm)
      this._xDown = { p: e.pointerId, x: e.clientX, y: e.clientY, t: now, dirty: park };
    });
    b.addEventListener('pointercancel', () => { this._xDown = null; });
    b.addEventListener('pointerup', (e) => {
      const D = this._xDown;
      if (D && D.p !== e.pointerId) { D.dirty = true; return; }
      this._xDown = null;
      if (!D || D.dirty || Math.hypot(e.clientX - D.x, e.clientY - D.y) > 24 || performance.now() - D.t > 900) return;
      this.xPress();
    });
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.xPress(); } });
  }

  /** The ✕ was pressed: back to the park. */
  xPress() {
    const G = this.game;
    if (G.mode !== 'visit' && G.mode !== 'look' && G.mode !== 'table' && !G.parkGame) return; // (a game played in the park: hide and seek, mode 'hide')
    pop(this.xBtn);
    G.audio.sfx('pop', { gain: 0.6 });
    G.coach.done('close');
    if (G.mode === 'visit') G.closeVisit(); else if (G.mode === 'table') G.closeTable(); else if (G.parkGame) G.parkGame.leave(); else G.closeLook();
  }

  // the microphone's level ring sits round the door now that the megaphone is gone (#52)
  setMic(on) { this.door.classList.toggle('mic', !!on); }
  setMicLevel(v) { if (Math.abs(v - this.micLevel) > 0.02) { this.micLevel = v; this.door.style.setProperty('--lvl', v.toFixed(2)); } }

  // --------------------------------------------------------------- banner
  showBanner(actor, name, fact = '') {
    this.bannerActor = actor;
    this.bannerName.textContent = name;
    this.bannerFact.textContent = fact;
    this.banner.classList.toggle('long', !!fact);
    this.banner.classList.remove('sight');
    this.bannerPic.innerHTML = '';
    this.bannerPic.append(copyCanvas(this.game.icons.dino(actor.data.sp, actor.data.seed, actor.stage)));
    this.banner.classList.remove('hidden');
    this.bannerT = fact ? 10 : 6;
  }

  /**
   * A button that cannot open now rests: dimmed, not hidden (#187, owner's play test 3: "I could not open the game menu
   * while there were eggs, but it was not greyed out"). The games table and a close-up wait while a present or a nest
   * stands in the park (#66), the binoculars during a big moment, the album at night. (The door goes away instead, and
   * the sun has its own sleepy look.)
   */
  refreshRest() {
    const G = this.game, set = (b, on) => { if (b && b.classList.contains('rest') !== on) { b.classList.toggle('rest', on); if (!on) b.classList.remove('shh'); } }; // (its wobble ends with its rest)
    const look = G.mode === 'look' ? '' : G.director.why('look');
    set(this.gamesBtn, !this.gamesBtn.hidden && G.mode !== 'table' && !G.director.free('table'));
    set(this.lookBtn, !!look && !(look === 'mode' && G.mode === 'visit')); // (from a close-up the binoculars close it first)
    set(this.albumBtn, !!(G.night || G.travelling));
  }

  /** A tap on a resting button: a little "not now" wobble, and the hand on the present if one waits (what comes first). True if it rests. */
  _rested(b) {
    this.refreshRest(); // (from the stage as it is now: it is only refreshed 4 times a second, and a tap just after it freed was eaten)
    if (!b.classList.contains('rest')) return false;
    b.classList.remove('shh'); void b.offsetWidth; b.classList.add('shh');
    b._shhEnd ??= (e) => { if (e.animationName === 'shh') b.classList.remove('shh'); }; // (or it wobbles again, untapped, the next time it rests)
    b.addEventListener('animationend', b._shhEnd); b.addEventListener('animationcancel', b._shhEnd); // (cancelled, too: it stopped resting or hid mid-wobble)
    this.game.audio.sfx('pop', { gain: 0.3 });
    if (this.game.present) this.game.coach?.poke('present');
    return true;
  }

  /**
   * The clock of the grown-ups' pages closing by themselves: the page's (ms). With ?fixed=1 (tests) the game's own, so
   * a test steps it like the rest of the game (#184 step 5); a child's game never has the flag.
   */
  _now() { return this.game.fixed ? this.game.time * 1000 : performance.now(); }

  update(dt) {
    if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) this.banner.classList.add('hidden'); }
    if ((this._restT = (this._restT ?? 0) + dt) > 0.25) { this._restT = 0; this.refreshRest(); }
    // at night the sun is sleepy (dim) until everybody sleeps (Game.sunReady); then it wakes with a bounce
    const sleepy = this.game.night && !this.game.sunReady, S = this.cats.sleep.classList;
    if (sleepy !== S.contains('sleepy')) { S.toggle('sleepy', sleepy); if (!sleepy && this.game.night) { S.remove('sunup'); void this.cats.sleep.offsetWidth; S.add('sunup'); } }
    // the watering can follows its flowers on the screen (the camera glides)
    if (this._canOn() === this.can.classList.contains('hidden')) this.refreshWater();
    if (!this.can.hidden) this._placeCan();
    if ((this._doorT = (this._doorT ?? 0) + dt) > 1) { this._doorT = 0; if (this.game.mode === 'play') this.refreshVisit(); } // (a need can come without an event)
    const away = this.game.mode !== 'visit' && !!(this.game.present || this.game.presentFlying);
    if (away !== this.door.classList.contains('away')) this.refreshVisit(); // (a present flies in, or has been opened: #66)
    if (this.faces.firstChild) { // the faces go down the left edge, from under the star meter to above the door (#92)
      const H = this.root.clientHeight || innerHeight, top = Math.round(this.meter.getBoundingClientRect().bottom + 10);
      const d = this.door.getBoundingClientRect(), max = Math.round((d.height ? d.top : H - 8) - 10 - top);
      if (this._facesTop !== top || this._facesMax !== max) { this._facesTop = top; this._facesMax = max; this.faces.style.top = `${top}px`; this.faces.style.maxHeight = `${max}px`; }
    }
    if (this.areasEl.firstChild) { // the windows go down the left edge like the close-up's faces: under the star meter, above the door
      const H = this.root.clientHeight || innerHeight, top = Math.round(this.meter.getBoundingClientRect().bottom + 10);
      // (room for the door is kept also while it is away, an empty place: the column, and the camera's leftInset, stay put)
      const d = this.door.getBoundingClientRect(), u0 = this.uprobe.getBoundingClientRect().width || 56;
      if (d.height) this._doorUp = H - d.top;
      const max = Math.round(H - (this._doorUp ?? u0 * 1.3 + 12) - 10 - top);
      if (this._winTop !== top || this._winMax !== max) { this._winTop = top; this._winMax = max; this.areasEl.style.top = `${top}px`; this.areasEl.style.maxHeight = `${max}px`; }
      // one column while it fits (owner: "how this menu scale in case we end-up with more than 4 locations"): the windows
      // shrink down to 50 px to stay in one column; past that they go on in a second column beside it
      const n = this.areasEl.children.length, u = this.uprobe.getBoundingClientRect().width || 56, gap = u * 0.16;
      const size = Math.floor(Math.max(50, Math.min(Math.max(56, u * 0.92), (max - (n - 1) * gap) / Math.max(1, n)))); // (floor: rounded up, four windows on a 667×375 phone wrapped 3 + 1)
      if (this._winSize !== size) { this._winSize = size; this.areasEl.style.setProperty('--win', `${size}px`); }
      if ((this._winT = (this._winT ?? 0) + dt) > 1) { this._winT = 0; this._beckon(); }
    }
    if (this.open && (this._W !== innerWidth || this._H !== innerHeight)) { this._W = innerWidth; this._H = innerHeight; this._fillTray(this.open); this._placePocket(); }
    // the whistle's faces fold by themselves: after a while without a touch, or when the park is not his to call into
    const G = this.game;
    if (this.calling && (G.idle > 12 || G.mode !== 'play' || G.night || G.travelling || G.rewards.active || G.growShow || G.presentFlying)) this.closeCall();
    // a place with nobody in it: the whistle wiggles now and then (somebody lives elsewhere; it calls them)
    if (!this.whistle.hidden && !G.actors.length && G.mode === 'play' && !G.night && !this.calling && !G.present && !G.presentFlying && !G.travelling && (this._whT = (this._whT ?? 0) + dt) > 10) {
      this._whT = 0;
      if (G.save.dinos.some((d) => d.area !== G.save.area)) { this.whistle.classList.remove('call'); void this.whistle.offsetWidth; this.whistle.classList.add('call'); }
    }
    // nobody touched the album for a while: back to the dinosaurs (never a dead end)
    if (this.albumOpen && (this.albumIdle += dt) > 20) this.closeOverlay();
    // the grown-ups' panel after a minute untouched, the parents' page after a minute and a half (it is read: scrolling counts)
    const O = this.overlay.classList;
    if (O.contains('parents') && !O.contains('hidden') && this._now() - (this.sheetAt ?? 0) > (O.contains('guide') ? 90000 : 60000)) this.closeOverlay();
  }

  // ---------------------------------------------------------------- album
  openAlbum() {
    if (this.game.night || this.game.travelling) return; // (the album sleeps at night, with everybody)
    const G = this.game;
    if (G.mode !== 'visit') this.closeTray(); // (in the close-up it opens over it: he may want to see the photo he just took, and come back)
    this.albumOpen = true;
    this.albumIdle = 0;
    G.coach.done('album');
    G.audio.sfx('pop');
    this.overlay.innerHTML = '';
    this.overlay.className = 'overlay album';
    const sheet = el('div', 'sheet');
    const head = el('div', 'head');
    this.albumTitle = el('div', 'title');
    this.albumTitle.append(el('b', '', ''), el('i', '', ''));
    const x = el('button', 'round close', svgIcon('close'));
    onPress(x, () => { this.game.coach.done('close'); this.closeOverlay(); });
    head.append(this.albumTitle, x); // (the album only looks: calling one over is the whistle's, notes/game-loop.md "Areas")
    this.albumGrid = el('div', 'cards');
    sheet.append(head, this.albumGrid);
    this.overlay.append(sheet);
    this._fillAlbum();
  }

  _fillAlbum() {
    const G = this.game, I = G.icons;
    this.albumGrid.innerHTML = '';
    const jobs = [];
    for (const sp of SPECIES_IDS) {
      const d = G.save.dinos.find((x) => x.sp === sp);
      // living in another area: the card shows that place, with its picture in the corner (notes/game-loop.md, "Areas")
      const away = d && d.area !== G.save.area;
      const card = el('button', `card ${d ? 'have' : 'unknown'}${away ? ' out' : ''}`);
      if (away) card.dataset.area = d.area;
      card.dataset.sp = sp;
      const pic = el('span', 'pic');
      card.append(pic);
      if (d && photoOf(d)) this._photoCard(d, card); // (#19: the photo he took in the close-up fills the card; one each)
      else jobs.push(() => pic.append(copyCanvas(d ? I.dino(sp, d.seed, stageForXp(d.xp)) : I.dino(sp, 7, 2, true))));
      if (d) {
        const row = el('span', 'likes');
        for (const f of SPECIES[sp].likes) row.append(copyCanvas(I.item(f)));
        const st = stageForXp(d.xp);
        const pips = el('span', 'pips', [0, 1, 2].map((i) => `<i class="${i <= st ? 'on' : ''}"></i>`).join(''));
        const badge = el('span', 'away');
        if (away) badge.append(copyCanvas(I.theme(d.area)));
        card.append(row, pips, badge);
      } else card.append(el('span', 'egg', svgIcon('egg')));
      onPress(card, () => {
        this.albumIdle = 0;
        if (!d) { // not met yet (#146): its egg wiggles and the voice says its name ("who is in there?"); its picture stays a shadow
          const egg = card.querySelector('.egg');
          egg.classList.remove('wiggle'); void egg.offsetWidth; egg.classList.add('wiggle');
          G.audio.sfx('wobble', { gain: 0.4 });
          const txt = dinoText(sp);
          this.albumTitle.children[0].textContent = txt.name;
          this.albumTitle.children[1].textContent = '';
          G.speech.say(txt.say); // (the name line: recorded already, tools/voice-lines.mjs name.<sp>)
          for (const c of this.albumGrid.children) c.classList.toggle('cur', c === card);
          return;
        }
        // a tap is always a looking tap (#76): the name and a fact, for the ones in another area too
        const txt = dinoText(sp);
        d._fact = ((d._fact ?? -1) + 1) % Math.max(1, txt.facts.length);
        const fact = txt.facts[d._fact] ?? '';
        this.albumTitle.children[0].textContent = txt.name;
        this.albumTitle.children[1].textContent = fact;
        G.speech.say(`${txt.say}. ${fact}`);
        for (const c of this.albumGrid.children) c.classList.toggle('cur', c === card);
        const a = G.actors.find((o) => o.data === d);
        if (a) G.audio.voice(a.spec.voice, a.stage, 'roar', 0, d.seed);
        else { G.audio.voice(SPECIES[sp].voice, stageForXp(d.xp), 'chirp', 0.15, d.seed); pop(card.querySelector('.away')); } // (a call from far away, and its place hops: "there it lives")
      });
      this.albumGrid.append(card);
    }
    // portraits are built one per frame so the album opens instantly
    const step = () => { const j = jobs.shift(); if (!j || !this.albumOpen) return; j(); requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  /** Put this dinosaur's photo on its album card (the card: found by species when not given). */
  _photoCard(d, card = this.albumGrid?.querySelector(`.card[data-sp="${d.sp}"]`)) {
    const src = photoOf(d), pic = card?.querySelector('.pic');
    if (!src || !pic) return;
    card.classList.add('photo');
    const img = new Image(); img.src = src; img.alt = ''; img.draggable = false;
    pic.replaceChildren(img);
  }

  closeOverlay() {
    const then = this.onOverlayClose; this.onOverlayClose = null;
    then?.();
    this.albumOpen = false;
    this.overlay.className = 'overlay hidden';
    this.overlay.innerHTML = '';
    this.game.audio.sfx('pop', { gain: 0.5 });
  }

  // -------------------------------------------------------- grown-ups gate
  _bindGear() { // (the same hold as the full-screen button: the ring fills round it, and when it is full the page opens)
    holdToAct(this.gearBtn, () => this.openParents(), { onShort: () => this._tip(t('hold_hint')) });
  }


  /**
   * The page for parents (start screen and grown-ups panel). Made to be skimmed in half a
   * minute: pictures first, a few words each; the long notes are folded away at the bottom.
   */
  openGuide(onClose = null) {
    const G = this.game, I = G.icons;
    this.onOverlayClose = onClose; // (from the start screen: go back there, not to the settings)
    this.overlay.innerHTML = '';
    this.overlay.className = 'overlay parents guide';
    this.sheetAt = this._now(); // (its 90 s start now: it was opened from outside it)
    const sheet = el('div', 'sheet text pg');
    const head = el('div', 'head');
    const back = el('button', 'round small close', svgIcon('close'));
    onPress(back, () => { if (onClose) this.closeOverlay(); else this.openParents(); });
    head.append(el('div', 'title', `<b>${t('about_title')}</b>`), back);
    const body = el('div', 'body');
    const list = (key) => t(key).split('|');
    const pairs = (key) => { const a = list(key), out = []; for (let i = 0; i + 1 < a.length; i += 2) out.push([a[i], a[i + 1]]); return out; };
    const box = (cls, ...kids) => { const d = el('div', cls); d.append(...kids); return d; };
    const svg = (name, cls = '') => el('i', cls, svgIcon(name));
    const baby = () => this._babyPic();

    // 1. what is it, and is it safe?
    body.append(box('pg-hero', box('pg-face', baby()), box('pg-lead', el('b', '', t('about_lead')), el('span', '', t('about_sub')))));
    const badges = el('div', 'pg-badges');
    pairs('about_badges').forEach(([a, b], i) => badges.append(box(`pg-badge b${i}`, svg(['picture', 'shield', 'lock', 'clock'][i]), el('b', '', a), el('span', '', b))));
    body.append(badges);

    // 2. the whole game in three steps
    body.append(el('h3', '', t('guide')));
    const stepPics = [
      box('pg-pic bubble', copyCanvas(I.item('meat'))),
      box('pg-pic button', copyCanvas(I.item('meat')), svg('hand', 'pg-hand')),
      box('pg-pic', box('pg-face', baby()), svg('star', 'pg-star')),
    ];
    const steps = el('div', 'pg-steps');
    pairs('guide_steps').forEach(([a, b], i) => steps.append(box('pg-step', el('em', '', String(i + 1)), stepPics[i], box('pg-st', el('b', '', a), el('span', '', b)))));
    const out = el('p', 'pg-wrong pg-out', `<span class="pg-x">${svgIcon('close')}</span>`);
    out.append(t('guide_out'));
    body.append(steps, el('p', 'pg-wrong', t('guide_wrong')), out);

    // 3. the pictures a dinosaur can show
    body.append(el('h3', '', t('guide_pics')));
    const tilePics = [I.item('meat'), I.symbol('pet'), I.item('ball'), I.symbol('moon'), I.symbol('cloud'), I.item('plaster'), I.item('poop'), I.item('sponge'), this.game.table?.giftPic?.('memory') ?? 'gift', I.item('can'), 'gift']; // (a game wish: the picture its bubble shows, wishes.js)
    const tiles = el('div', 'pg-tiles');
    pairs('guide_tiles').forEach(([a, b], i) => {
      const pic = el('div', 'pg-tp');
      if (typeof tilePics[i] === 'string') pic.innerHTML = svgIcon(tilePics[i]); else pic.append(copyCanvas(tilePics[i]));
      tiles.append(box('pg-tile', pic, el('b', '', a), el('span', '', b)));
    });
    body.append(tiles);

    // 4. what it adds up to
    body.append(el('h3', '', t('guide_earn')));
    const chains = [
      box('pg-chain', svg('star'), el('u', '', '›'), svg('gift')),
      box('pg-chain', baby(), el('u', '', '›'), svg('nest')),
      box('pg-chain', svg('gift'), el('u', '', '›'), Object.assign(this.game.table?.menuPic?.() ?? el('i'), { className: 'flat' })), // (the games, #191: in a gift box, the games button's picture)
      box('pg-chain', copyCanvas(I.outfit('orangecrown')), copyCanvas(I.decor('lampion')), copyCanvas(I.outfit('santahat'))), // (holiday gifts, src/holidays.js)
    ];
    const earn = el('div', 'pg-earn');
    pairs('guide_earns').forEach(([a, b], i) => earn.append(box(`pg-card e${i}`, chains[i], el('b', '', a), el('span', '', b))));
    body.append(earn);

    // 5. things to say while playing
    body.append(el('h3', '', t('guide_ask')));
    const chips = el('div', 'pg-chips');
    for (const q of list('guide_qs')) chips.append(el('span', '', q));
    body.append(chips);

    // 6. the rest, for who wants it
    const more = el('details', 'pg-more');
    more.append(el('summary', '', t('guide_more')));
    const ul = el('ul', '');
    for (const q of list('guide_notes')) ul.append(el('li', '', q));
    more.append(ul);
    body.append(more);

    sheet.append(head, body);
    this.overlay.append(sheet);
  }

  /** A baby portrait for the parents' pages: the child's own first dinosaur if there is one. */
  _babyPic() {
    const d = this.game.save.dinos?.[0];
    return copyCanvas(this.game.icons.dino(d?.sp ?? 'triceratops', d?.seed ?? 7932, 0));
  }

  _tip(text) {
    this.tip.textContent = text;
    this.tip.classList.remove('hidden');
    clearTimeout(this._tipT);
    this._tipT = setTimeout(() => this.tip.classList.add('hidden'), 2200);
  }

  /** The grown-ups page's games (#229): each game he has, his level of its ladder as a bar, what that level is, his games. */
  _levels(box, L) {
    const list = L.forParents(this.game.save, !!this.game.labOn?.('games')); // (the lab: every game is on the table)
    if (!list.length || !box.isConnected) return; // (no games yet; or the page closed or opened again meanwhile)
    box.append(el('h3', '', t('levels')), el('p', 'note', t('levels_hint')));
    for (const g of list) {
      const row = el('div', 'lvrow'), head = el('div', 'lvhead');
      row.dataset.game = g.id;
      head.append(el('b', '', g.name), el('span', 'lvof', g.lv ? t('lv_of', { n: g.lv.rung + 1, m: g.lv.top + 1 }) : t('lv_none')));
      row.append(head);
      if (g.lv) {
        const bar = el('div', 'lvbar'), fill = el('i');
        fill.style.width = `${(100 * (g.lv.rung + 1)) / (g.lv.top + 1)}%`;
        bar.append(fill);
        // (his games; the turn games: won, lost, drawn and stopped early, no total: a game stopped while behind is a loss too)
        const v = g.lv, n = v.played;
        const count = 'won' in v ? (v.won + v.lost + v.tied + v.left ? t('lv_score', { w: v.won, l: v.lost, d: v.tied }) + (v.left ? ', ' + t('lv_left', { n: v.left }) : '') : '')
          : n ? t(n === 1 ? 'lv_n1' : 'lv_n', { n }) : '';
        row.append(bar, el('p', 'note', count ? `${g.about}. ${count}.` : `${g.about}.`));
      }
      box.append(row);
    }
  }

  openParents() {
    const G = this.game, S = G.save.settings;
    this.onOverlayClose = null;
    this.closeTray();
    this.albumOpen = false;
    this.overlay.innerHTML = '';
    this.overlay.className = 'overlay parents';
    this.sheetAt = this._now(); // (its 60 s untouched start now: the gear it was opened from is outside it, so no touch in it had set this yet, and a page open for over a minute closed the panel the moment it opened)
    const sheet = el('div', 'sheet text');
    const head = el('div', 'head');
    head.append(el('div', 'title', `<b>${t('parents')}</b>`));
    const x = el('button', 'round small close', svgIcon('close'));
    onPress(x, () => this.closeOverlay());
    head.append(x);
    sheet.append(head);
    const body = el('div', 'body');
    sheet.append(body);

    const row = (label, ...controls) => { const r = el('div', 'row'); r.append(el('span', 'label', label)); const c = el('span', 'ctl'); c.append(...controls); r.append(c); body.append(r); return r; };
    const btn = (label, fn, cls = '') => { const b = el('button', `btn ${cls}`); b.textContent = label; b.addEventListener('click', fn); return b; };
    const toggle = (key, after) => {
      const b = btn(S[key] !== false && S[key] ? t('on') : t('off'), async () => {
        S[key] = !(S[key] !== false && S[key]);
        if (after) await after(S[key]);
        else G.applySettings();
        const on = S[key] !== false && !!S[key];
        b.textContent = on ? t('on') : t('off'); b.classList.toggle('on', on);
      }, 'toggle');
      b.classList.toggle('on', S[key] !== false && !!S[key]);
      return b;
    };

    // how to play together (the game itself has no words: this is where a parent finds them)
    const guideB = el('button', 'pg-enter');
    const gface = el('div', 'pg-face'); gface.append(this._babyPic());
    const gtxt = el('div', 'pg-lead'); gtxt.append(el('b', '', t('guide')), el('span', '', t('guide_sub')));
    guideB.append(gface, gtxt);
    guideB.addEventListener('click', () => this.openGuide());
    body.append(guideB);

    // language
    const langs = LANGS.map((l) => {
      const b = btn({ en: 'English', nl: 'Nederlands' }[l] ?? l, () => { S.lang = l; G.applySettings(); this.refresh(); this.openParents(); }, 'toggle');
      b.classList.toggle('on', S.lang === l);
      return b;
    });
    row(t('language'), ...langs);
    row(t('sound'), toggle('sound'));
    row(t('music'), toggle('music'));
    row(t('voice'), toggle('voice'));
    const micNote = el('p', 'note', t('mic_hint'));
    row(t('mic'), toggle('mic', async (on) => { const ok = await G.setMic(on); S.mic = ok; if (on && !ok) micNote.textContent = t('mic_denied'); })).append(micNote);
    row(t('ouch'), toggle('ouch', () => { G.applySettings(); if (S.ouch === false) G.calmDown(); })).append(el('p', 'note', t('ouch_hint')));
    row(t('poop'), toggle('poop', () => { G.applySettings(); if (S.poop === false) G.items.clearPoops(); }));
    if (canFullscreen() && isPhone()) { // (#70: only where it does something)
      row(t('sideways'), toggle('sideways', () => G.applySettings())).append(el('p', 'note', t('sideways_hint')));
    }
    if (document.documentElement.requestFullscreen) {
      row(t('fullscreen'), btn(t('fullscreen'), () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }));
    }

    // how far he is in each game (#229): the games load with the list (the first time the page opens, a moment later);
    // a park without games never loads them (table.js: the games load when they come)
    const lvBox = el('div', 'levels');
    body.append(lvBox);
    const g = G.save.games;
    if (G.labOn?.('games') || G.save.unlocked?.some(isGame) || (g && typeof g === 'object' && Object.keys(g).length)) {
      import('../scenes/games/levels.js').then((L) => this._levels(lvBox, L), (e) => console.warn('levels: not loaded', e));
    }

    // the photos he took (#19): a tap saves or shares one (the share sheet on a phone or tablet, a download elsewhere)
    const shots = G.save.dinos.map((d) => [d, photoOf(d)]).filter(([, src]) => src);
    if (shots.length) {
      body.append(el('h3', '', t('photos')), el('p', 'note', t('photos_hint')));
      const row = el('div', 'photos');
      for (const [d, src] of shots) {
        const b = el('button', 'shot');
        const img = new Image(); img.src = src; img.alt = dinoText(d.sp).name;
        b.append(img, el('span', '', dinoText(d.sp).name));
        b.addEventListener('click', () => sharePhoto(src, `my-dino-${d.sp}.jpg`, dinoText(d.sp).name));
        row.append(b);
      }
      body.append(row);
    }

    // transfer
    const xfer = el('div', 'xfer'); // (the code, what it is for and its buttons: one block, side by side where there is room)
    const qrBox = el('div', 'qr');
    const actions = el('div', 'actions');
    xfer.append(el('p', 'note', t('transfer_hint') + (shots.length ? ' ' + t('transfer_photos') : '')), qrBox, actions);
    body.append(el('h3', '', t('transfer')), xfer);
    let link = '';
    G.persist();
    transferLink(G.save).then((url) => {
      link = url;
      try {
        const qr = qrcode(0, 'L'); qr.addData(url); qr.make();
        const n = qr.getModuleCount(), cell = Math.max(2, Math.floor(260 / (n + 8)));
        const c = el('canvas'); c.width = c.height = (n + 8) * cell;
        const g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.fillStyle = '#1d2a44';
        for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) if (qr.isDark(r, q)) g.fillRect((q + 4) * cell, (r + 4) * cell, cell, cell);
        qrBox.append(c);
      } catch (e) { console.warn('QR failed', e); }
    });
    const copyB = btn(t('copy_link'), async () => {
      try { await navigator.clipboard.writeText(link); copyB.textContent = t('copied'); } catch { window.prompt(t('copy_link'), link); }
    });
    const saveB = btn(t('save_file'), () => {
      const blob = new Blob([JSON.stringify({ ...G.save, photos: allPhotos() })], { type: 'application/json' }); // (the file carries the photos, #19; the link cannot)
      const a = el('a'); a.href = URL.createObjectURL(blob); a.download = 'my-dino.json';
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
    const file = el('input'); file.type = 'file'; file.accept = '.json,application/json,text/plain'; file.hidden = true;
    const loadB = btn(t('load_file'), () => file.click());
    file.addEventListener('change', async () => {
      const f = file.files?.[0];
      if (!f) return;
      try {
        const txt = (await f.text()).trim();
        const m = /[#&]s=([A-Za-z0-9_-]+)/.exec(txt);
        const raw = m ? null : JSON.parse(txt);
        if (!m && (Number(raw?.v) > SAVE_VERSION || fromNewer(raw))) throw new Error('made by a newer game'); // (it would be made older, or lose what this copy does not know)
        const data = m ? await decodeSave(m[1]) : sanitize(migrate(raw));
        if (!data.dinos.length) throw new Error('empty');
        G.persist = () => {}; // do not let the old park overwrite the loaded one on the way out
        storeSave(data, { replace: true }); // (the park here is kept: "bring back the previous park")
        setPhotos(raw?.photos); // (its own photos, or none: the ones here belonged to the park it replaces)
        loadB.textContent = t('loaded');
        setTimeout(() => location.reload(), 500);
      } catch { loadB.textContent = t('bad_file'); }
    });
    actions.append(copyB, saveB, loadB, file);
    // the park an import, a file or "start over" replaced: one tap brings it back (save review: one wrong grown-up tap lost it)
    const prev = replacedSave();
    if (prev?.save.dinos.length) {
      const when = new Date(prev.at).toLocaleString(getLang() === 'nl' ? 'nl-NL' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
      body.append(el('p', 'note', t('undo_replace_note', { n: prev.save.dinos.length, when })));
      const row = el('div', 'actions');
      row.append(btn(t('undo_replace'), () => { G.persist = () => {}; if (restoreReplaced()) { clearPhotos(); location.reload(); } }));
      body.append(row);
    }

    // the pointing hand: everything he learned forgotten, so a new child (or a play test) gets every hint again (#133)
    body.append(el('h3', '', t('hints_again')), el('p', 'note', t('hints_again_note')));
    const hintsRow = el('div', 'actions');
    const hintsB = btn(t('hints_again'), () => { G.coach.forget(); hintsB.textContent = t('hints_again_done'); hintsB.disabled = true; });
    hintsRow.append(hintsB);
    body.append(hintsRow);

    // start over
    body.append(el('h3', '', t('reset')));
    const resetRow = el('div', 'actions');
    const resetB = btn(t('reset'), () => {
      resetRow.innerHTML = '';
      resetRow.append(el('p', 'note warn', t('reset_q')), btn(t('reset_yes'), () => { clearSave(); clearPhotos(); G.persist = () => {}; location.reload(); }, 'danger'), btn(t('cancel'), () => this.openParents()));
    }, 'danger');
    resetRow.append(resetB);
    // which build is this? (version.json is written by the deploy workflow)
    const ver = el('p', 'note about version', '');
    body.append(resetRow, el('p', 'note about', t('about')), ver);
    fetch('version.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((v) => {
      if (!v?.sha) return;
      const when = v.date ? new Date(v.date) : null;
      ver.textContent = `${t('version')} ${v.sha}${when && !isNaN(when) ? ' · ' + when.toLocaleString(G.save.settings.lang, { dateStyle: 'medium', timeStyle: 'short' }) : ''}`;
    }).catch(() => {});
    this.overlay.append(sheet);
  }
}
