// Game: owns the renderer, the park and everything in it, and turns touches
// into things happening. See notes/architecture.md for the big picture.
import * as THREE from './three.js';
import { World, THEMES } from './world/world.js';
import { Fx } from './world/fx.js';
import { Items, FOOD_IDS, TOY_IDS, STARTER_TOYS, THROWN_FRICTION, BALL_R, FOOD_SCALE, CARRY_TOYS, TIDY_TOYS } from './world/items.js';
import { Decor, DECOR_IDS, STARTER_DECOR } from './world/decor.js';
import { Beds } from './world/beds.js';
import { Actor, WATCH_OUT } from './dino/actor.js';
import { stageForXp, XP_KID } from './dino/growth.js';
import { SPECIES_IDS } from './dino/species.js';
import { UNLOCK_ORDER, FIRST_LADDER, boxPrice, giftCount, nextGift, hasAll, isGame, parkSeed } from './ladder.js';
import { OUTFITS, STARTER_OUTFITS, applyOutfit, outfitGlow } from './dino/outfits.js';
import { Squabble } from './dino/care.js';
import { Together } from './dino/together.js';
import { Director } from './engine/director.js';
import { Wishes } from './dino/wishes.js';
import { Favourites } from './dino/favourites.js';
import { Mud } from './dino/mud.js';
import { Weather } from './world/weather.js';
import { Garden } from './world/garden.js';
import { AudioSys } from './engine/audio.js';
import { Speech } from './engine/speech.js';
import { Mic } from './engine/mic.js';
import { storeSave, saveChanged, OPEN_KEYS, AREA_IDS, AREA_ROOM, areasOwned } from './engine/save.js';
import { storePhoto, flushPhotos, PHOTO_SIZE } from './engine/photos.js';
import { setLang, detectLang, t, dinoText } from './engine/i18n.js';
import { Icons } from './ui/icons.js';
import { Hud } from './ui/hud.js';
import { Coach } from './ui/coach.js';
import { RewardScene, makeNest, makeGift, animateProp } from './scenes/reward.js';
import { holidayDue, holidayBoxed, boxOf } from './holidays.js';
import { countWell, prizeDue } from './prizes.js';
import { PrizeBox } from './ui/prize.js';
import { Visit } from './scenes/visit.js';
import { Learning } from './dino/learn.js';
import { Lookout } from './scenes/lookout.js';
import { Table, loadLab } from './scenes/table.js';
import { SLOT } from './engine/slot.js';
import { Sights } from './world/sights.js';
import { Visitors } from './world/visitors.js';
import { pageParams } from './engine/params.js';

const V3 = THREE.Vector3;
const rand = (a, b) => a + Math.random() * (b - a);
const NEW_VISIT_MS = 10 * 60e3; // hidden this long: he comes back to a new visit (the coach's per-visit caps start again)
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/**
 * Stars needed for the 1st, 2nd, … present. The first comes quickly, after that each one
 * takes a little longer: a three-year-old should have time to get to know what he has
 * before the next new thing arrives (owner feedback, December 2026: "it goes too fast").
 */
/**
 * How fast a BABY grows, by the order in which the dinosaurs hatched (owner, December 2026:
 * "the 2nd you get slightly faster, the 3rd slower, the 4th even slower – the interaction
 * between two is nice, and if he has to wait too long for it he might quit before seeing it";
 * a play session is three to five minutes). The first baby grows one and a half times as fast, so the first
 * nest of eggs arrives within the first session or two. After babyhood everybody grows alike.
 */
const BABY_RATE = [1.5, 0.8, 0.6, 0.5];
/**
 * Seconds without a touch after which time stands still (#64, owner: "if I walk away the game
 * keeps moving: I suddenly have a grown dino and a new egg while I was not there"). The clocks
 * that make progress stop (see `still`); the park keeps living. `?still=N` sets it, 0 = never (tests).
 */
const STILL_AFTER = 60;
/** A tap on a dinosaur this soon (ms) after the last touch on it is a pat, not a new hello (#131). */
const PAT_WINDOW = 1600;
const easeOutBack = (u) => { const c = 1.9, x = Math.min(1, Math.max(0, u)) - 1; return 1 + (c + 1) * x * x * x + c * x * x; };
/** From this many dinosaurs on, a nest comes only when the youngest is all grown up (not when it is a kid): #111. */
export const LATE_EGG = 8;
/** From the eleventh egg (EGG_GAP_FROM dinosaurs in the family) a nest also waits 45, 55, 65 … (at most 90) minutes of play after the last hatch (_eggDue). */
export const EGG_GAP_FROM = 10;
/**
 * Two babies (#186; the owner, 30 Dec 2026: "maybe he likes the next one more and takes more care of it? Then you get the
 * next egg if any of them grows to the next stage"). The clocks are minutes of park play (`save.playT`: not the close-up,
 * the games table, the night or time standing still), counted per baby from its hatch (`babyAt`; a baby of a park from
 * before #186 from the first load of this version). Guesses, to be checked with tools/pace.mjs (no normal child may get a
 * second baby sooner than the pace targets allow: else SECOND_BABY goes up):
 * - SECOND_BABY: the park's only baby still a baby after this long: a second nest comes (not from LATE_EGG dinosaurs on);
 *   from that nest on the park keeps two babies (`save.twoBabies`, set when it is sent: _checkMeter) and either one
 *   growing up brings the next nest. A park that just has two babies (an old one) keeps the one-baby rule;
 * - BABY_GROWS: a baby still a baby after this long grows by itself, the last resort, one point every BABY_DRIP seconds of
 *   play (not times BABY_RATE): from nothing to a kid (XP_KID 20) in an hour. No stars.
 */
export const SECOND_BABY = 45, BABY_GROWS = 90, BABY_DRIP = 180;
/** A baby in another place grows by itself only up to here: it becomes a kid where he is, so he sees it (_babyStep). */
const BABY_EDGE = XP_KID - 0.01;
const isBaby = (d) => stageForXp(d.xp ?? 0) === 0;

/**
 * Is there a place for a nest (as Game._eggArea finds one, without opening a place): here, a place he has with room and no
 * other present waiting, or a place still to open.
 */
function nestRoom(S) {
  const own = areasOwned(S), room = (id) => AREA_ROOM - S.dinos.filter((d) => d.area === id).length - (S.areas?.[id]?.pending?.kind === 'egg' ? 1 : 0);
  return own.some((id) => room(id) > 0 && (id === S.area || !S.areas?.[id]?.pending)) || AREA_IDS.some((id) => !own.includes(id));
}

/**
 * Which nest is due in this save (Game._eggDue): 'grown', the baby has grown (the usual: earned by raising it); 'second', the
 * park's only baby has been a baby for SECOND_BABY minutes of play (#186); '' none. Only the save is read, so the rule
 * holds for any park, an old one too ("written as a state").
 * - Nobody may be a baby (in a park that keeps two babies, `twoBabies`: at most one may be), never with a nest waiting
 *   anywhere. Only a second-baby nest turns `twoBabies` on, so a park that had two babies before (an old save) waits
 *   until neither is one.
 * - From the ninth egg on (LATE_EGG dinosaurs in the family) every dinosaur has to be all grown up, not just a kid (owner,
 *   #111: it spreads the last species into the hours where little else happens), and no second baby comes. From the
 *   eleventh also a while after the last hatch (EGG_GAP minutes of play): the late species spread out over the long end
 *   of the game (26 December 2026). Never needs his doing.
 * - Only while a species is left.
 */
export function eggRule(S) {
  if (!S.dinos.length || Object.values(S.areas ?? {}).some((A) => A?.pending?.kind === 'egg')) return '';
  if (!SPECIES_IDS.some((s) => !S.dinos.some((d) => d.sp === s))) return '';
  const n = S.dinos.length;
  if (n >= LATE_EGG) {
    if (S.dinos.some((d) => stageForXp(d.xp ?? 0) < 2)) return '';
    if (n >= EGG_GAP_FROM && S.eggAt != null && S.playT - S.eggAt < 60 * Math.min(90, 45 + 10 * (n - EGG_GAP_FROM))) return '';
    return 'grown';
  }
  const babies = S.dinos.filter(isBaby);
  if (babies.length < (S.twoBabies ? 2 : 1)) return 'grown';
  // (one baby, a long while: a second nest, only where there is room for it, so a park with every place full keeps its gift boxes)
  if (babies.length === 1 && (S.playT ?? 0) - (babies[0].babyAt ?? S.playT ?? 0) >= SECOND_BABY * 60 && nestRoom(S)) return 'second';
  return '';
}
/** Bedtime (`sunReady`): the sun wakes the park SUN_AFTER s after the last first z z z, and at the latest SUN_LATEST s into the night. */
const SUN_AFTER = 2.5, SUN_LATEST = 40;

export { UNLOCK_ORDER }; // (the gift ladder lives in ladder.js: the one place to add to it)


/** A gift box left unopened this long (game seconds of the park in play, director kind 'boxopens') opens by itself (#206). */
export const BOX_OPENS = 180;
export class Game {
  /**
   * @param {{canvas: HTMLCanvasElement, hudRoot: HTMLElement, save: object, params: URLSearchParams}} o
   */
  constructor({ canvas, hudRoot, save, params }) {
    this.canvas = canvas;
    this.save = save;
    this.params = params ?? new URLSearchParams();
    this.time = 0;
    this.director = new Director(this); // is the stage free? and the big moments, worked out from the save (engine/director.js, #78)
    this.mode = 'intro'; // intro → play ⇄ dress / visit / reward
    this.started = false;
    this.night = false;
    this.actors = []; // the dinosaurs of the area he is in (only they ask, squabble, get hurt, poop …; the other areas stand still)
    this.obstacles = [];
    this.pointers = new Map();
    this.timers = [];
    this.selected = null;
    this.present = null;
    this.dirty = false;
    this.saveT = 0;
    this.namesSaid = new Set(); // whose name was said this visit: a touch says it only the first time (owner, #37); the banner says it again
    this.untouched = 0; // seconds since the last touch (only real touches, a shout and a key count: see touched)
    this.stillAfter = this.params.has('still') ? Math.max(0, Number(this.params.get('still')) || 0) : STILL_AFTER;

    // --- settings
    const S = save.settings;
    if (!S.lang) S.lang = detectLang();
    setLang(S.lang);

    // --- renderer
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer = r;
    this.qualityLock = this.params.has('q');
    this.fast = Math.max(1, Math.min(20, Number(this.params.get('fast')) || 1));
    this.fixed = this.params.has('fixed'); // ?fixed=1: every step is 1/60 s, whatever the frame rate (tests only, #60)
    this.timeHeld = this.params.has('hold'); // ?hold=1 (not `hold`: that is his hand's, below): frames draw but never step the game; only the test does (advanceUntil; tests only, #184)
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    r.setPixelRatio(this.pixelRatio);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    this.frameAcc = 0; this.frameN = 0;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.5, 400);
    this.world = new World(this.scene, this.camera);
    this.fx = new Fx(this.scene, this.camera);
    this.audio = new AudioSys();
    this.audio.setEnabled(S.sound !== false);
    this.audio.setMusic(S.music !== false);
    this.speech = new Speech(this.audio); // (recorded clips play through the game's audio context: speech.js)
    this.speech.lang = S.lang;
    this.speech.enabled = S.voice !== false;
    this.items = new Items(this);
    this.icons = new Icons();
    this.rewards = new RewardScene(this);
    this.visit = new Visit(this);
    this.learning = new Learning(this); // tricks learned as it grows (dino/learn.js, #108)
    this.wishes = new Wishes(this);
    this.favourites = new Favourites(this); // each species' favourite thing: earned by growing up, used by itself (dino/favourites.js)
    this.mud = new Mud(this); // muddy dinosaurs and their wash (dino/mud.js, #9)
    this.weather = new Weather(this); // a rain shower now and then, and the puddle it leaves (world/weather.js)
    this.garden = new Garden(this); // thirsty flowers and the watering can (world/garden.js, #10)
    this.arrivals = []; this.arriveT = 0; // buttons that have just been earned and still have to pop in
    this.quietArrivals = new Set(); // … of those, the ones that pop in without the pointing hand
    if (this.params.get('open')) for (const k of OPEN_KEYS) this.save.open[k] = true; // ?open=1: every button at once (for tests and screenshots)
    this.held = null; // { id, t }: a food the child has taken from the tray and not given to anybody yet
    this.sights = new Sights(this); // far things to find with the binoculars
    this.lookout = new Lookout(this);
    this.table = new Table(this); // the games table (#157): a lab, see labOn
    this.prizeBox = new PrizeBox(this); // the box a game's prize comes in (#217: src/prizes.js, ui/prize.js)
    this.parkGame = null; // a lab game played in the park while it runs (hide and seek: scenes/games/hide.js; mode "hide")
    // squabbles and small ouches (dino/care.js): rare, never two at a time, and not in the first minutes
    this.squabble = null;
    this.careK = Math.max(1, Math.min(60, Number(this.params.get('care')) || 1)); // ?care=N: N times as often (for tests)
    this.tiffT = rand(140, 220) / this.careK; this.coldT = rand(300, 480) / this.careK; this.ouchCool = 120 / this.careK;
    this.together = new Together(this); // now and then they play a game of their own: tag, follow the leader (dino/together.js, #21)
    this.mic = new Mic(() => this.callAll(true));
    this.raycaster = new THREE.Raycaster();

    // selection ring (shared, follows the selected dinosaur)
    const ringGeo = new THREE.RingGeometry(0.42, 0.5, 40); ringGeo.rotateX(-Math.PI / 2);
    this.ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    this.ring.renderOrder = 4;
    this.ringT = 0;

    // --- park
    if (!THEMES[save.area]) save.area = 'valley';
    this.world.setTheme(save.area); // (the place is the area he is in)
    this.coach = new Coach(this); // (the one owner of the pointing hand: ui/coach.js)
    this.hud = new Hud(hudRoot, this);
    // in the close-up a name may show along the top: a bubble keeps below it (#67; the faces are down the left edge now, #92)
    this.fx.topPx = () => (this.mode === 'visit' && !this.hud.banner.classList.contains('hidden') ? this.hud.banner.getBoundingClientRect().bottom + 6 : 0);
    this.resize();
    this.night = !!save.night;
    this.nightAt = this.time; // (a reload at night: bedtime counts from here, `sunReady`)
    this.world.setNight(this.night, true);
    this.audio.setMode(this.night ? 'night' : 'day');
    this._catchUp();
    this.decor = new Decor(this);
    this.beds = new Beds(this);
    this.visitors = new Visitors(this); // a Pteranodon on the perch, a plesiosaur in the pond: they come and go (world/visitors.js, #110)
    for (const d of save.dinos) if (d.area === save.area) this._spawn(d); // (the other areas stand still: nobody there is built, notes/game-loop.md "Areas")
    this.world.onBounds = () => { this.decor.layout(); if (this.beds.on) this.beds.layout(); }; // (the park easing to a new size, #90)
    this.decor.load(this.here.decor.filter((d) => this.decorOwned.includes(d.id) || !this.decor.knows(d.id))); // (one a newer game made: kept as it is)
    if (this.night) { // everybody is already tucked up in their own bed
      this.beds.show(true, true);
      for (const a of this.actors) {
        const bed = this.beds.spot(a);
        if (bed) { a.pos.copy(bed.pos); a.heading = bed.heading; }
        a.setState('sleep'); a.zT = rand(0.5, 3);
        a.model.pose.crouch = 1; a.model.pose.lidU = 1; a.model.snap(); a._place();
      }
    }
    this.hud.setNight(this.night);
    this.hud.refresh();
    this._updateMeter();

    this._bindInput();
    window.addEventListener('resize', () => this.resize());
    window.visualViewport?.addEventListener('resize', () => this.resize()); // address bar sliding in or out
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { this.persist(); flushPhotos(); this.audio.suspend(); this.speech.stop(); this.hiddenAt = Date.now(); } else {
        if (this.stale || saveChanged()) { this.stale = true; location.reload(); return; } // (played on somewhere else meanwhile: that park, not this older one)
        if (this.started) this.audio.resume(); this.last = performance.now();
        if (Date.now() - (this.hiddenAt ?? Date.now()) > NEW_VISIT_MS) this.newVisit(); // (back after a long time: a new visit)
      }
    });
    window.addEventListener('pagehide', () => { this.persist(); flushPhotos(); }); // (the save first: it always wins the storage, #19)

    this.last = performance.now();
    r.setAnimationLoop((now) => this.frame(now));
  }

  /**
   * A phone held upright (#84, owner: phones are played sideways): the "turn me" picture covers the
   * park (main.js) and the game waits as in a hidden tab: saved, quiet, no steps (time stands still,
   * nothing is lost). Turned back, it goes on from the same moment.
   */
  setTurned(on) {
    if (!!this.turned === on) return;
    this.turned = on;
    if (on) { this.persist(); flushPhotos(); this.audio.suspend(); this.speech.stop(); }
    else { if (this.started && !document.hidden) this.audio.resume(); this.last = performance.now(); this.resize(); }
  }

  // ------------------------------------------------------------- basics
  /** Picture for thought bubbles and buttons, by name. */
  icon(name) { return this.icons.get(name); }

  /**
   * Run fn after `sec` seconds of game time. `owner` (a dinosaur, or a name such as 'night'): `cancel(owner)` takes
   * back every timer it still has, so a dinosaur that leaves the park or a night that ends leaves nothing behind (#80).
   * Each fn still checks its own reason when it runs; the owner is tidiness, not the guard.
   */
  after(sec, fn, owner = null) { this.timers.push({ t: sec, fn, owner }); }

  /** Take back every timer of this owner that has not run yet (also one due in this very step). */
  cancel(owner) {
    if (owner == null) return;
    for (const tm of [...this.timers, ...(this._due ?? [])]) if (tm.owner === owner) tm.dead = true; // (_due: the ones running in this step)
    this.timers = this.timers.filter((tm) => !tm.dead);
  }

  persistSoon() { this.dirty = true; }

  /**
   * Time stands still: nobody has touched the screen for a minute (#64). Then nothing is earned
   * (growth, stars), nothing new comes (wishes, piles, squabbles, ouches, thirsty flowers, rain,
   * change-overs, presents, nests, buttons by the clock) and nobody gets hungrier. The park
   * keeps living: they wander, sit, nap, a wish runs out, a shower that started finishes.
   */
  get still() { return this.noTouchFor(this.stillAfter); }

  /** Has nobody touched the screen for this many seconds (game time)? Never with `?still=0` (the tests). */
  noTouchFor(sec) { return this.stillAfter > 0 && this.untouched > sec; }

  /** A real touch (or a shout, or a key): time runs again, and what waited (a full meter) comes. */
  touched() {
    const was = this.still;
    this.untouched = 0;
    if (was) this.director.hold(1.5); // (the director lands it: engine/director.js)
  }
  persist() {
    this.dirty = false; this.saveT = 0;
    if (this.stale) return;
    // another copy of the game (a second tab, the installed app) wrote a newer park: never write over it, pick it up
    if (storeSave(this.save) === 'stale') { this.stale = true; if (!document.hidden) location.reload(); }
  }

  /** Dinos get a bit hungry and lonely while the game was closed – never more than that. */
  _catchUp() {
    const away = Math.max(0, Date.now() - (this.save.t || Date.now())) / 3600000; // hours
    const k = Math.min(0.45, away * 0.08);
    // (only in the area he comes back to: the others stood still, notes/game-loop.md "Areas")
    for (const d of this.save.dinos) if (d.area === this.save.area) for (const n of ['food', 'fun', 'love']) d.needs[n] = Math.max(0.25, d.needs[n] - k);
    // a small ouch from last time is long forgotten
    if (away > 0.25) for (const d of this.save.dinos) { d.ouch = null; d.plaster = 0; }
  }

  setMode(mode) {
    this.idle = 0; // every close-up starts its "nobody is here any more" clock afresh
    // leaving a close-up or dress-up by any other way than its own close (a reward scene, the binoculars …): close it
    // properly, or its dinosaur stays frozen and the camera zone stays (seen in the merged smoke test, December 2026)
    if (this.mode === 'visit' && mode !== 'visit' && this.visit.actor) { this.visit.close(); this.ringT = 3; this._endCloseUp('visit'); }
    this.mode = mode;
    if (mode !== 'play') this.together?.end('mode'); // (a close-up, the binoculars, a present's scene: before the audience is gathered)
    this.hud.setMode(mode);
    if (mode !== 'play' && mode !== 'visit') this._dropPointers();
  }

  /** Forget all fingers (a scene takes over); a decoration or a toy that was being carried is put down. */
  _dropPointers() {
    for (const P of this.pointers.values()) if (P.kind === 'decor' && P.dragging) { P.decor.away = false; this.decor.release(P.decor); this.hud.setCarrying(false); this.here.decor = this.decor.toSave(); }
    for (const P of this.pointers.values()) if (P.kind === 'toy' && P.dragging) { P.toy.away = false; this.items.releaseToy(P.toy); this.hud.setCarrying(false); }
    this.pointers.clear();
  }

  /** Called once from the first tap on the start screen (unlocks sound). */
  start() {
    if (this.started) return;
    this.started = true;
    this.audio.unlock();
    this.speech.prime();
    this.speech.warm(); // (the language's voice clips, fetched quietly in the background: offline play)
    // browsers differ in which event may start sound: keep nudging the audio context awake
    for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, () => { this.audio.unlock(); this.speech.prime(); }, { passive: true });
    window.addEventListener('pointerdown', () => { this.idle = 0; this.touched(); }, { passive: true, capture: true });
    window.addEventListener('keydown', () => this.touched(), { passive: true, capture: true }); // (a grown-up at a keyboard)
    // a finger that does not lift (a long stroke, rubbing, a drag) is playing too (review of #64)
    window.addEventListener('pointermove', (e) => { if (e.buttons || e.pressure > 0) this.touched(); }, { passive: true, capture: true });
    // ask the browser not to throw the save away when storage gets tight (the origin is shared with a whole website)
    try { navigator.storage?.persist?.().catch(() => {}); } catch { /* not supported */ }
    this.setMode('play');
    this.items.growFlower(true); // the flower row he has grown so far
    this.openUp('food'); // the one button a new game starts with (the others arrive one at a time)
    if (this.save.settings.mic) this.mic.start(this.audio.ctx).then((ok) => { if (!ok) { this.save.settings.mic = false; } this.hud.setMic(ok); });
    if (!this.save.dinos.length) { this.here.pending = null; this.after(0.5, () => this.rewards.startEgg(this._eggChoices())); }
    else {
      this._gather();
      this._sweepEmptyBoxes(); // (an old save: a dance-party box, or a box waiting elsewhere with nothing left to put in it)
      // (stars kept while everything was unlocked: a newer version with new gifts pays one box at once, then the usual
      // pace; without this a meter of 1,000 stars would hand out fifty boxes in a row, #112. Only then: stars earned
      // while a box waited unopened, or in a close-up, are his (review). allDone is new: a save from before it counts
      // as "everything" when it had the first ladder's 24 things: FIRST_LADDER, frozen, since the ladder was reordered, #143.)
      // (the games, #191: a park with everything gets one box when the first game is due, then one each time the next is
      // due; allDone says that every game is in too: ladder.js hasAll)
      const done = this.save.allDone ?? FIRST_LADDER.every((u) => this.save.unlocked.includes(u));
      if (done && this._nextUnlock() && this.save.stars > this.starsNeeded) this.save.stars = this.starsNeeded;
      this.save.allDone = hasAll(this.save.unlocked);
      this._gamesUp();
      this.persist();
      this.director.hold(2.5); // (what waits in the save lands a moment after the start: engine/director.js)
      this.after(1, () => this._whistleDue()); // (an older park: the whistle comes once there is somebody elsewhere)
    }
  }

  /**
   * The screen changed (a rotation, a window, the address bar, the buttons' height). The park's
   * own view is worked out again for the new shape, and whatever has the camera right now (a
   * close-up, a reward) frames itself again; a turn between upright and sideways also ends a
   * zoom, so the way back is always the whole park (#65; the list of ways in and out: architecture.md, "Camera").
   */
  resize() {
    const w = window.innerWidth, h = window.innerHeight, V = this.world.view, turned = V && (V.width > V.height) !== (w > h);
    if (turned) this.world.resetZoom();
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h, false);
    this.world.resize(w, h, this.hud?.bottomInset ?? 0, this.hud?.rightInset ?? 0, this.hud?.leftInset ?? 0);
    if (turned && this.world.binoc) this.lookout.aimAhead(); // (binoculars up: aimed again from the new standpoint, for the new shape, #82)
    this.decor?.layout();
    if (this.beds?.on) this.beds.layout();
    if (this.world.camFocus) this.world.reframe?.();
    this.hud?.layoutGlass();
  }

  /**
   * A resize the browser did not tell us about (iOS reports a rotation late, the ledge comes back
   * after the night or the binoculars with a new height): checked a few times a second.
   */
  _watchView(raw) {
    this.viewT = (this.viewT ?? 0) - raw;
    if (this.viewT > 0) return;
    this.viewT = 0.3;
    const V = this.world.view;
    if (!V || V.width !== window.innerWidth || V.height !== window.innerHeight || Math.abs(V.inset - (this.hud?.bottomInset ?? 0)) > 1 || Math.abs(V.right - (this.hud?.rightInset ?? 0)) > 1 || Math.abs((V.left ?? 0) - (this.hud?.leftInset ?? 0)) > 1) this.resize();
  }

  /**
   * Who has the camera: the close-up (mode visit), the growing-up show, the reward scene. When none
   * of them does, the camera is on the park (a close-up whose owner ended some other way is undone).
   */
  _cameraOwner() {
    const F = this.world.camFocus;
    if (!F) return;
    const live = F.owner === 'visit' ? this.mode === 'visit' : F.owner === 'table' ? this.mode === 'table' : F.owner === 'grow' ? !!this.growShow : F.owner === 'reward' ? !!this.rewards.active
      : this.mode === 'visit' || !!this.growShow || !!this.rewards.active; // (no owner named: any of them)
    if (!live) this._endCloseUp();
  }

  // ------------------------------------------------------------ dinosaurs
  _spawn(data, pos = null) {
    const a = new Actor(this, data);
    this.actors.push(a);
    this._herdChanged();
    a.pos.copy(pos ?? this.world.randomPoint(Math.random, 1.2));
    a._place();
    return a;
  }

  /** Tell the world how much room the family needs (the paddock grows with it; `ease`: slowly, #90). */
  _herdChanged(ease = !!this.started) {
    let area = 6, tall = 1, long = 1, small = Infinity;
    const sizes = [];
    for (const a of this.actors) {
      const s = a.model.scale, L = a.model.dims.length * s;
      sizes.push(2.0 * L * L);
      tall = Math.max(tall, a.model.dims.height * s);
      long = Math.max(long, L);
      small = Math.min(small, a.model.dims.height * s);
    }
    for (const x of sizes.sort((p, q) => q - p).slice(0, AREA_ROOM)) area += x;
    this.world.setHerd(area, tall, long, Number.isFinite(small) ? small : tall, ease); // (eases once the game runs, #90)
    this.decor?.layout();
    if (this.beds?.on) this.beds.layout();
  }

  /** A brand-new baby: creates the save record and the actor. */
  addDino(sp, seed, pos) {
    const data = { id: this.save.nextId++, sp, seed, xp: 0, area: this.save.area, outfit: { hat: null, eyes: null, neck: null }, needs: { food: 0.3, fun: 0.6, love: 0.8 }, babyAt: this.save.playT };
    this.save.dinos.push(data);
    this.save.eggAt = this.save.playT; // (the late eggs wait a while after this: _eggDue; babyAt: its baby clocks, #186)
    if (this.save.dinos.length >= 2) this.openUp('album'); // things that need two (the megaphone is gone: #52)
    const a = this._spawn(data, pos);
    a.bubbleT = 5;
    this.hud.refreshAreas(); // (its face is in its window now)
    this.persist();
    return a;
  }

  _eggChoices() {
    const left = SPECIES_IDS.filter((s) => !this.save.dinos.some((d) => d.sp === s));
    const out = [];
    while (out.length < 3 && left.length) out.push(left.splice(Math.floor(Math.random() * left.length), 1)[0]);
    return out;
  }

  /** Show (and say) who this is. */
  announce(actor, isNew = false) {
    const d = dinoText(actor.data.sp);
    this.hud.showBanner(actor, d.name, '');
    this.namesSaid.add(actor.id);
    this.speech.say(isNew ? t('new_dino', { name: d.say }) : d.say);
  }

  /** Say the name and a fact; the banner shows the same text for whoever reads along. */
  speakFact(actor) {
    const d = dinoText(actor.data.sp);
    actor.factI = (actor.factI ?? -1) + 1;
    const fact = d.facts[actor.factI % Math.max(1, d.facts.length)] ?? '';
    this.hud.showBanner(actor, d.name, fact);
    this.speech.say(`${d.say}. ${fact}`);
    if (!actor.busy) actor.play('roar');
  }

  select(actor, speak = true) {
    if (this.selected && this.selected !== actor) this.selected.ring = null;
    this.selected = actor;
    this.zoomFollow = actor; // a zoomed-in camera goes along with whoever was touched last
    this.hud.refreshVisit?.();
    if (!actor) { this.ring.material.opacity = 0; this.scene.remove(this.ring); return; }
    actor.ring = this.ring;
    this.scene.add(this.ring);
    this.ringT = 6;
    const d = dinoText(actor.data.sp);
    this.hud.showBanner(actor, d.name, '');
    if (speak && !this.namesSaid.has(actor.id)) {
      this.namesSaid.add(actor.id);
      this.speech.say(d.say);
    }
  }

  actorById(id) { return this.actors.find((a) => a.id === id) ?? null; }

  // ------------------------------------------------------- areas (notes/game-loop.md, "Areas")
  // Every place is an area with its own dinosaurs (AREA_ROOM each, on every screen), its own
  // decorations and its own waiting present. Only the area he is in lives: the others stand still
  // until he comes back (owner, December 2026: "the Pokémon PC box"). The windows down the left
  // edge show them and take him there (ui/hud.js); the album calls one over when there is room.

  /** The area he is in: its decorations and the present waiting there. */
  get here() { const S = this.save; return (S.areas[S.area] ??= { decor: [], pending: null }); }

  /** The areas he has, in their fixed order. */
  get areasOwned() { return areasOwned(this.save); }

  /** Who lives in an area. */
  livesIn(id) { return this.save.dinos.filter((d) => d.area === id); }

  /** A baby at the edge of a kid (grown by itself in another place, or fed during a trip): it grows up where he is, so it waits for him (its window beckons: ui/hud.js _beckon). */
  atKidEdge(d) { return stageForXp(d.xp ?? 0) === 0 && (d.xp ?? 0) >= BABY_EDGE - 1e-6; }

  /** Can a nest go to this area? A place left, and no other present waiting there (one per area; here a gift box is opened first). */
  _nestFits(id) { return this.roomIn(id) > 0 && (id === this.save.area || !this.save.areas[id]?.pending); }

  /** Places left in an area (a nest waiting there keeps one for its baby). */
  roomIn(id) { return AREA_ROOM - this.livesIn(id).length - (this.save.areas[id]?.pending?.kind === 'egg' ? 1 : 0); }

  /** A phone: the shorter side under 560 px. */
  get smallScreen() { return Math.min(window.innerWidth, window.innerHeight) < 560; }

  /**
   * Where the next nest goes: here when there is room, else the first area with room, else the next
   * place opens for it (owner: "once an area is full … the new eggs wait there for him to open them").
   */
  _eggArea() {
    const S = this.save;
    if (this._nestFits(S.area)) return S.area;
    const own = this.areasOwned.find((id) => this._nestFits(id));
    if (own) return own;
    const next = AREA_IDS.find((id) => !this.areasOwned.includes(id));
    if (next) this._openArea(next, false); // (the nest flies there and the hand shows it: no second hand)
    return next ?? null; // (null: every place is full or has a box waiting; the nest comes once one is opened)
  }

  /** A new place opens (a gift box, or a nest that fitted nowhere): its window pops in on the left. */
  _openArea(id, hand = true) {
    const S = this.save;
    if (!AREA_IDS.includes(id)) return;
    if (!S.unlocked.includes(id)) S.unlocked.push(id);
    S.areas[id] ??= { decor: [], pending: null };
    this.hud.refreshAreas(id, hand);
    this.persistSoon();
  }

  /** Can he go to that area now? Only from the park, by day, and not in the middle of a big moment. */
  canTravel(id) {
    return this.director.free('travel')
      && id !== this.save.area && this.areasOwned.includes(id);
  }

  /** Go to another area: its window opens over the screen, and behind it the place and its dinosaurs come (ui/hud.js iris). */
  goToArea(id, from = null, then = null) {
    if (!this.canTravel(id)) return false;
    this.travelling = true;
    this.hud.closeTray();
    this._clearHeld();
    this._dropPointers();
    this.audio.sfx('whoosh');
    this.hud.iris(id, from, () => this._swapArea(id), () => {
      this.travelling = false; this._greet(); this.director.hold(1.5);
      then?.();
      this._whistleDue(true);
    });
    return true;
  }

  /**
   * The whistle arrives the first time he has two places and somebody lives where he is not (right after a
   * trip, or on opening an older park). Later, the first times he is in a place with room while somebody
   * lives elsewhere, the hand shows it (counted only when it showed; it stops once he has called two).
   */
  _whistleDue(trip = false) {
    const S = this.save, elsewhere = S.dinos.some((d) => d.area !== S.area);
    if (this.areasOwned.length < 2 || !elsewhere) return;
    // a nest or a gift waiting here comes first (he was just shown the way to it): the whistle arrives once it is opened
    if (!this.opened('whistle') && (this.here.pending || this.present || this.presentFlying || this.rewards.active)) { this._whistleWait = true; return; }
    if (this.openUp('whistle')) return;
    if (trip && this.roomIn(S.area) > 0) this.after(2, () => this.hud.pointWhistle()); // (until he has called the others twice: ui/coach.js)
  }

  /** Called with the whistle into a place without room: there it runs to the front with everybody, hops, and its name is said. */
  comeForward(d) {
    const a = this.actors.find((x) => x.data === d);
    if (!a || this.mode !== 'play' || this.night) return;
    this.audio.sfx('whistle');
    this._gather();
    this.speech.say(t('come_here', { name: dinoText(d.sp).say }));
    this.after(1.6, () => { if (!a.removed && !a.asleep) { a.faceCamera(); a.play('hop', true); this.fx.hearts(a.bubbleAnchor(), 2); } }, a);
  }

  /** Let go of a dinosaur that leaves the park: whatever was going on with it ends (a wish, a squabble, its bubble, the ring …). */
  _detach(a) {
    this.wishes.quiet(a); this.fx.clearBubble(a);
    if (this.squabble && (this.squabble.a === a || this.squabble.b === a)) this.squabble.cancel();
    this.together.drop(a);
    if (a.data.ouch) a.heal(false);
    a.data.ouch = null; a.data.plaster = 0; // (healed while he was away: nothing waits sad for him)
    if (this.selected === a) this.select(null);
    if (this.zoomFollow === a) this.zoomFollow = null;
    if (a.emote) { a.emote.end?.(a); a.emote = null; }
    a.emoteQueue.length = 0;
    a.food = null; a.toy = null; a.watching = a.watchSpot = null; a.poseHook = null; a.ring = null;
    a.stop(); a.frozen = true;
    this.cancel(a); // (its timers: a cheer, a hop, its growing-up show waiting for a free stage, #80)
  }

  /** The swap itself, behind the closed window: this area away, that one in. */
  _swapArea(id) {
    const S = this.save;
    this.here.decor = this.decor.toSave();
    this.select(null);
    this.together.arrived(); // (the game ends here; in the other place the first one comes after a minute or so)
    for (const a of [...this.actors]) { this._detach(a); a.dispose(); }
    this.actors.length = 0;
    this.squabble?.cancel?.(); this.squabble = null;
    this.items.clear();
    this.weather.clear();
    this.visitors.clear();
    this.garden.clear();
    this._presentAway(); // (it waits in that area's save: it lands again when he is back)
    S.area = id;
    this.world.setTheme(id);
    for (const d of this.livesIn(id)) this._spawn(d);
    this._herdChanged(false);
    this.decor.load(this.here.decor.filter((d) => this.decorOwned.includes(d.id) || !this.decor.knows(d.id))); // (one a newer game made: kept as it is)
    this.world.resetZoom();
    this.hud.refresh();
    this.hud.refreshAreas();
    this._updateMeter();
    this.persist();
  }

  /** Back in an area: everybody turns to him, hops and shows a heart ("you're back!"). */
  _greet() {
    for (const a of this.actors) {
      if (a.asleep || a.busy) continue;
      a.stop(); a.setState('idle'); a.idleFor = rand(1.5, 2.5); a.faceCamera();
      this.after(rand(0.1, 0.6), () => { if (!a.removed) { a.play('hop', true); this.fx.hearts(a.bubbleAnchor(), 1); } }, a);
    }
    this.audio.sfx('heal', { gain: 0.5 });
  }

  /** A tap on the window of the area he is in: its dinosaurs hop (it never does nothing). */
  hopHere() {
    if (this.mode !== 'play' || this.night) return;
    for (const a of this.actors) if (!a.asleep && !a.busy && !a.script) { a.faceCamera(); a.play('hop', true); }
    this.audio.sfx('pop', { gain: 0.5 });
  }

  /** Can this one, living in another area, be called over here? Only when there is room (no room: the whistle's face takes him there instead). */
  canCallHere(d) {
    return !!d && d.area !== this.save.area && this.started && ['play', 'visit'].includes(this.mode) && !this.night && !this.travelling && this.roomIn(this.save.area) > 0;
  }

  /** Called with the whistle (a face of its row): it moves to this area and runs in from the side (the whistle's: the left, under the windows), to a cheer. */
  callHere(d, { side = Math.random() < 0.5 ? -1 : 1 } = {}) {
    if (!this.canCallHere(d)) return false;
    if (this.mode === 'visit') this.closeVisit();
    d.area = this.save.area; d.ouch = null; d.plaster = 0;
    const b = this.world.bounds;
    const a = this._spawn(d, new V3(side * (b.rx + 2.5), 0, rand(-0.3, 0.4) * b.rz));
    a.heading = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    a._place(); a.model.snap();
    a.goTo(a._freeSpot(true), { run: true, then: () => {
      a.setState('idle'); a.idleFor = 2.5; a.faceCamera(); a.play('cheer', true); a.play('hop');
      this.fx.hearts(a.bubbleAnchor(), 3);
    } });
    this.hud.refreshAreas();
    this.hud.refreshVisit();
    this.persist();
    return true;
  }

  // --------------------------------------------------------------- rewards
  /** The next box's price (ladder.js `boxPrice`: the usual steps, then slowly more after the 60th gift). */
  get starsNeeded() { return boxPrice(this.save.rewards, giftCount(this.save.unlocked)); }

  /** Has this button arrived yet? (The bar grows with the child: notes/game-loop.md.) */
  opened(key) { return !!this.save.open[key]; }

  /** A button arrives. It pops in with a sparkle as soon as the park is on screen (see step). */
  openUp(key) {
    if (!OPEN_KEYS.includes(key) || this.save.open[key]) return false;
    this.save.open[key] = true;
    this.arrivals.push(key);
    this.persistSoon();
    return true;
  }

  openAll() { for (const k of OPEN_KEYS) this.save.open[k] = true; this.arrivals.length = 0; this.hud?.refreshOpen(); }

  /** Called by actors when the child did something kind for them: growth for that dinosaur, and (stars) a star. */
  reward(actor, kind, xp = 1, stars = 1) {
    if (this.still && kind !== 'wish') return; // nobody is playing: nobody grows, no star (#64; a wish he did is paid in full: Wishes._pay)
    const D = actor.data;
    if (stageForXp(D.xp ?? 0) === 0) xp *= BABY_RATE[Math.min(BABY_RATE.length - 1, this.save.dinos.filter((d) => d.id < D.id).length)];
    this._addXp(actor, xp);
    if (stars > 0) {
      this.save.stars += stars;
      const p = actor.bubbleAnchor().project(this.camera);
      this.hud.flyStar((p.x * 0.5 + 0.5) * window.innerWidth, (-p.y * 0.5 + 0.5) * window.innerHeight, () => { this.audio.sfx('star'); this._updateMeter(); });
      this.director.hold(1); // (the flight is a picture; a full meter turns into a present once the star is in: engine/director.js)
    }
    // the audience of a close-up is happy for its friend (gatherAudience)
    for (const o of this.actors) if (o.watching === actor && o.state === 'sit' && !o.emote && Math.random() < 0.7) this.after(rand(0.2, 0.8), () => { if (o.watching === actor) o.play(Math.random() < 0.5 ? 'cheer' : 'hop'); }, o);
    this.persistSoon();
    void kind;
  }

  /** Growth for this dinosaur, the points as given (reward: its care; _babyStep: a baby growing by itself). A new stage: its show. */
  _addXp(actor, xp) {
    const D = actor.data, before = D.xp ?? 0;
    // (during a trip a baby stops just short of a kid, as one in another place does: the old place's dinosaurs are still there
    // until the swap, and a last bite then would have its show nowhere and its nest in the new place, #220; he feeds it again later)
    D.xp = this.travelling && stageForXp(before) === 0 ? Math.max(before, Math.min(BABY_EDGE, before + xp)) : before + xp;
    this.learning.earned(D, before); // (care after growing up teaches it tricks, one at a time: #108)
    const st = stageForXp(D.xp);
    if (st > actor.stage) D.shown = Math.min(D.shown ?? actor.stage, actor.stage); // (saved before the show: closed in the middle of it, the show comes again, #40)
    if (st > actor.stage && !actor.growing) {
      actor.growing = true;
      this.after(1.4, () => this._grow(actor), actor);
    }
  }

  /**
   * Growing up is a little show, so nobody can miss it: everybody looks, the camera comes
   * close, a voice says what is happening, the dinosaur swells … and pops out bigger.
   */
  _grow(actor) {
    if (actor.removed) return;
    if (actor.script?.soft) this.together.end('grow'); // (a game gives a player up at once: the show is never held up by it)
    // (not at night: a growing-up show wakes the park, it waits for the morning – #62)
    if (actor.frozen || actor.script || !this.director.free('grow') || actor.asleep || actor.state === 'eat') { this.after(1, () => this._grow(actor), actor); return; }
    const st = stageForXp(actor.data.xp);
    if (st <= actor.stage) { actor.growing = false; return; }
    actor.stop(); actor.setState('idle'); actor.idleFor = 9;
    if (actor.emote) { actor.emote.end?.(actor); actor.emote = null; }
    actor.emoteQueue.length = 0;
    actor.frozen = true;
    actor.faceCamera();
    this.hud.closeTray();
    this.select(actor, false);
    this._closeUp(actor, undefined, undefined, undefined, undefined, 'grow');
    this.growShow = { actor, st, t: 0, t2: 0, swapped: false, said: false, sparkT: 0 };
    this.audio.sfx('grow');
    const d = dinoText(actor.data.sp);
    this.hud.showBanner(actor, d.name, t('growing', { name: d.name }));
    this.speech.say(t('growing', { name: d.say }));
    this.together.end('show'); // (the players are free again: they step back and watch too)
    this.makeRoom(actor, 8);
  }

  /** The others step back and watch, so the star of a close-up is not hidden behind a big friend. */
  makeRoom(actor, seconds = 8) {
    for (const o of this.actors) {
      if (o === actor || o.busy || o.asleep) continue;
      o.stop(); o.setState('idle'); o.idleFor = seconds; o.lookTarget = actor.pos; o.lookTime = seconds;
      const room = actor.sepR + actor.sepOff + o.sepR + o.sepOff + 1.2;
      const dx = o.pos.x - actor.pos.x, dz = o.pos.z - actor.pos.z, d = Math.hypot(dx, dz) || 1;
      if (d < room || dz > -0.2) {
        const side = dx >= 0 ? 1 : -1;
        const p = new V3(actor.pos.x + side * room * (0.75 + Math.random() * 0.4), 0, actor.pos.z - room * (0.5 + Math.random() * 0.4));
        o.goTo(p, { run: true, then: () => { o.facePoint(actor.pos); o.setState('idle'); o.idleFor = seconds * 0.75; } });
      } else o.facePoint(actor.pos);
    }
  }

  _growStep(dt) {
    const S = this.growShow;
    if (!S) return;
    const a = S.actor;
    if (a.removed) { this.growShow = null; return; }
    S.t += dt;
    S.sparkT -= dt;
    if (S.sparkT < 0) { S.sparkT = 0.14; const p = a.centre(); p.x += rand(-0.5, 0.5) * a.radius * 2; p.y += rand(-0.3, 0.6) * a.radius * 2; this.fx.sparkle(p, 2, 0.45); }
    if (!S.swapped) {
      // three swelling pulses, each a bit bigger than the last
      const u = Math.min(1, S.t / 1.9);
      const k = 1 + 0.2 * u + 0.1 * Math.sin(u * Math.PI * 6) * u;
      a.model.group.scale.setScalar(k);
      a.model.pose.squash = 0.05 * Math.sin(u * Math.PI * 6);
      if (u >= 1) {
        const oldH = a.model.dims.height * a.model.scale * k;
        a.growTo(S.st, false);
        this._herdChanged();
        S.from = Math.min(0.92, oldH / (a.model.dims.height * a.model.scale));
        a.model.group.scale.setScalar(S.from);
        S.swapped = true;
        this.world.shake = 0.7;
        this.audio.sfx('hatch');
        this.fx.confetti(a.bubbleAnchor(), 36);
        this.fx.puff(a.centre(), 10, 0xffffff, 1);
        this.fx.stars(a.bubbleAnchor(), 8);
        this._closeUp(a, undefined, undefined, undefined, undefined, 'grow');
        this.icons.forget(`dino:${a.data.sp}:`);
        this.hud.refresh();
        this.persist();
      }
      return;
    }
    S.t2 += dt;
    a.model.group.scale.setScalar(S.from + (1 - S.from) * easeOutBack(S.t2 / 0.9));
    if (!S.said && S.t2 > 0.8) {
      S.said = true;
      const d = dinoText(a.data.sp), key = S.st >= 2 ? 'grew_big' : 'grew_kid';
      this.hud.showBanner(a, d.name, t(key, { name: d.name }));
      this.speech.say(t(key, { name: d.say }));
      a.play('cheer', true); a.play('roar');
      for (const o of this.actors) if (o !== a && !o.busy && !o.asleep) o.play('cheer');
    }
    if (S.trick == null && S.t2 > 3.4) S.trick = this.learning.stageTrick(a, S.st); // (a kid has learned to jump: it shows it, #108)
    if (S.t2 > Math.max(4.6, 3.4 + (S.trick ?? 0))) {
      a.model.group.scale.setScalar(1);
      a.frozen = false; a.growing = false;
      a.setState('idle'); a.idleFor = 1.5;
      this.growShow = null;
      this.growProud = a;
      this.hud.refreshAreas(); // (bigger in its window too)
      this.director.hold(1.6); // (if that was the baby, a nest of eggs is due now: the director lands it)
      if (this.mode === 'play' && !this.rewards.active) this._endCloseUp('grow');
      // more than one step at once (a long cuddle while it waited)? then the next show follows
      if (stageForXp(a.data.xp) > a.stage) { a.growing = true; this.after(2, () => this._grow(a), a); }
    }
  }

  _updateMeter() {
    this.hud.setMeter(Math.min(1, this.save.stars / this.starsNeeded), !!this.present);
  }

  /**
   * What the next gift box holds (null: nothing to give now. Then a full meter sends nothing, owner: no box with nothing in it).
   * A game when one is due (#191: the first once the park has two dinosaurs, every next one after 15 minutes of play and
   * two other gifts), else the first gift of the park's own order he has not got (its steps, shuffled inside by its
   * first dinosaur's seed, owner 1 Jan 2027), never a third toy in a row (#143). The rule itself: ladder.js `nextGift`
   * (pure; a test may call this with only `{ save: { unlocked } }`: no dinosaur, the written ladder alone).
   */
  _nextUnlock() {
    const S = this.save;
    return nextGift(S.unlocked, { dinos: S.dinos?.length ?? 0, playT: S.playT ?? 0, gameAt: S.gameAt ?? null, seed: parkSeed(S.dinos) });
  }

  /**
   * The games he has (#191): the table's button is there once any game is (a save an older copy of the game wrote back
   * keeps the game ids but drops the button's flag: it comes back here, quietly, no hand), and the games' own modules
   * load (src/scenes/games/; memory and tic-tac-toe come with the table).
   */
  _gamesUp() {
    if (!this.save.unlocked.some(isGame)) return;
    if (!this.save.open.games) { this.save.open.games = true; this.hud.refreshOpen(); this.persistSoon(); }
    loadLab();
  }

  /**
   * A new egg is earned by raising the baby: as soon as nobody in the family is a baby any more (and there are species
   * left), a nest with eggs is due. One baby at a time, unless that baby stayed a baby for SECOND_BABY minutes of play:
   * then a second nest comes, and from then on the park keeps two babies, either one growing up bringing the next (#186).
   * From the ninth egg on (LATE_EGG) every dinosaur has to be all grown up. The rule itself: `eggRule` (only the save).
   * (Written as a state, not as an event, so old saves and odd cases sort themselves out.)
   */
  _eggDue() { return !!eggRule(this.save); }

  /**
   * The babies' clocks (#186), every step: they run with the park's play clock (`save.playT`), so not in the close-up, at the
   * games table, at night or while time stands still. A baby without a clock starts it now (a park from before #186 gets
   * it on loading: engine/save.js). A baby that has been one for BABY_GROWS minutes grows by itself, one point every
   * BABY_DRIP seconds of play (the last resort: no stars, not times BABY_RATE), wherever it lives: the play clock is the
   * park's. But in another place it stops just short of a kid (BABY_EDGE): it becomes one where he is, so the growing-up
   * show plays in front of him (the usual path, `_addXp`) and the nest that follows lands beside it, in that order. A show nobody saw would be no show, and a nest here for a
   * baby that grew up out of sight would break "my baby is big, now there is room for a new one". During a trip as well
   * (`travelling`): the old place's dinosaurs are still there until the swap, and one crossing then would have its show
   * nowhere and its nest in the new place (review of #186).
   */
  _babyStep() {
    // (a step moves the clock by at most 3 s, 0.05 s times ?care=60: a clock set by hand, a test's, grows nobody up at once)
    const S = this.save, now = S.playT ?? 0, dP = Math.min(5, now - (this._babyPlayT ?? now));
    this._babyPlayT = now;
    for (const d of S.dinos) {
      if (!isBaby(d)) continue;
      d.babyAt ??= now;
      if (!(dP > 0) || !(now - d.babyAt >= BABY_GROWS * 60)) continue; // (written so that a NaN grows nobody)
      const add = dP / BABY_DRIP, a = !this.travelling && this.actors.find((x) => x.data === d && !x.removed);
      if (a) this._addXp(a, add);
      else d.xp = Math.max(d.xp ?? 0, Math.min(BABY_EDGE, (d.xp ?? 0) + add));
    }
  }

  _presentSpot() {
    return this.world.clamp(new V3(rand(-0.3, 0.3) * this.world.bounds.rx, 0, this.world.bounds.rz * 0.5), 1);
  }

  /**
   * Meter full? The stars turn into a present, which flies out of the meter into the park
   * (so it is plain to see where presents come from). The stars are paid at that moment and
   * the present is remembered in the save until it has been opened.
   */
  _checkMeter() {
    // (never at night: a gift box, a nest or a big present wakes the park; a full meter waits for the morning, #62)
    if (!this.director.free('moment')) return; // (still: it waits for his next touch, #64; growing up comes first, then the nest or present; not under the album: engine/director.js)
    if (this.here.pending) { this._landPresent(this.here.pending, false); return; }
    if (this.favourites.pay()) return; // somebody is grown up and has not got its favourite thing yet: a big present (no stars involved)
    if (this._eggDue()) { // the baby has grown: a nest arrives next to the proud one (no stars involved)
      // (a second baby's nest, #186: nobody has just grown up for it, so it lands where a present does)
      const second = eggRule(this.save) === 'second', proud = !second && this.growProud && !this.growProud.removed ? this.growProud : null;
      this.growProud = null;
      const where = this._eggArea(), egg = { kind: 'egg', sp: this._eggChoices() };
      if (!where) return;
      if (second) this.save.twoBabies = true; // (from this nest on the park keeps two babies, #186: saved with it, just below)
      if (where !== this.save.area) { // this area is full: the nest waits in the next one with room, and its window shows it (ui/hud.js)
        this.save.areas[where] ??= { decor: [], pending: null };
        this.save.areas[where].pending = egg;
        this.persist();
        this.audio.sfx('egg');
        this.hud.sendNest(where);
        return;
      }
      const pending = this.here.pending = egg;
      this.persist();
      this.world.resetZoom();
      const pos = proud ? this.items.clearSpot(this._inFrontOf(proud, 1.3), 0.9, 0.9) : this._presentSpot();
      this.audio.sfx('egg');
      for (const a of this.actors) if (!a.busy && !a.asleep) { a.lookTarget = pos; a.lookTime = 5; if (a === proud) a.facePoint(pos); }
      this._landPresent(pending, false, pos);
      return;
    }
    if (this._holidayGift()) return; // the week round a holiday: a box in its colours, outside the ladder (no stars involved, src/holidays.js)
    // (nothing to give now: no gift box. The stars stay in the meter, so a later version with new things pays one box: Game.start.
    // With only games left (#191), the meter waits full until the next is due: one box then. Its stars stop at one box's
    // price meanwhile: allDone is not set yet, so a later version's start would not cut a pile of them, and pay a row of boxes)
    if (!this._nextUnlock()) {
      if (hasAll(this.save.unlocked)) this.save.allDone = true;
      else if (this.save.stars > this.starsNeeded) this.save.stars = this.starsNeeded;
      return;
    }
    if (this.save.stars < this.starsNeeded) return;
    const kind = 'gift'; // (a new dinosaur is not bought with stars: see _eggDue)
    const pending = { kind, sp: [] };
    this.save.stars = Math.max(0, this.save.stars - this.starsNeeded);
    this.save.rewards++;
    this.here.pending = pending;
    this.persist();
    this.presentFlying = true;
    this.world.resetZoom(); // a present is a big moment: everybody should see where it lands
    const pos = this._presentSpot();
    this.audio.sfx(kind === 'egg' ? 'egg' : 'gift');
    for (const a of this.actors) if (!a.busy) { a.lookTarget = pos; a.lookTime = 5; }
    const p = _v.copy(pos).setY(0.5).project(this.camera), area = this.save.area;
    // (the flight is a picture on the wall clock; the landing is on game time, so a slow frame or a hidden tab cannot reorder it, #78)
    const pic = this.hud.flyPresent(kind, (p.x * 0.5 + 0.5) * window.innerWidth, (-p.y * 0.5 + 0.5) * window.innerHeight, () => this._updateMeter(), null);
    this.after(1.7, () => { pic?.(); this._presentArrived(pending, pos, area); }); // (the picture waits at its end point until the box is in the park: a slow tablet's game clock runs behind the wall clock)
  }

  /**
   * A holiday box (src/holidays.js): around one of the holidays of the year (Dutch ones, Christmas, Easter, Halloween, the Sugar Feast, Divali), after a few minutes of the day's
   * play, a box in the holiday's colours drops in from the sky, the way a favourite thing does. It costs no stars and takes
   * no rung of the ladder; what is in it comes back the next year if he was not playing then. True: one came.
   */
  _holidayGift() {
    const S = this.save, id = holidayDue(S, (x) => (OUTFITS[x] ? S.open.dress : S.open.place));
    if (!id) return false;
    S.holT.got = true;
    const pending = this.here.pending = { kind: 'holiday', sp: [], id };
    this.persist();
    this.world.resetZoom(); // a present is a big moment: everybody should see where it lands
    const pos = this._presentSpot();
    this.audio.sfx('gift');
    for (const a of this.actors) if (!a.busy && !a.asleep) { a.lookTarget = pos; a.lookTime = 5; }
    this._landPresent(pending, false, pos);
    return true;
  }

  /**
   * The present has flown into the park. It only lands in the park itself: a close-up (or anything
   * else) in the meantime and it waits in the save, and lands from the sky on the way back (#66). Not at night either: it
   * lands in the morning, from the area's pending (#62).
   */
  _presentArrived(pending, pos, area = this.save.area) {
    this.presentFlying = false;
    if (area !== this.save.area) return; // (he went elsewhere meanwhile: it waits in its own area)
    if (this.director.free('land')) this._landPresent(pending, true, pos); // (not under the album either: it waits in the save and comes when it closes)
  }

  /** Put the waiting present into the park (fresh = it just flew in; otherwise it was saved from last time). */
  _landPresent(pending, fresh, pos = this._presentSpot()) {
    if (this.present) return;
    let kind = pending.kind;
    let sp = (pending.sp ?? []).filter((x) => !this.save.dinos.some((d) => d.sp === x));
    if (kind === 'egg' && !sp.length) { sp = this._eggChoices(); if (!sp.length) kind = 'gift'; }
    const fav = kind === 'egg' ? null : this.favourites.boxed(pending); // a favourite thing is in it: a big present
    const hol = kind === 'egg' || fav ? null : holidayBoxed(pending, this.save); // a holiday thing: a box in the holiday's colours
    // (nothing left to put in it; a holiday box whose thing he has by now is empty too: it was never a ladder gift)
    if (kind !== 'egg' && !fav && !hol && (pending.kind === 'holiday' || !this._nextUnlock())) { this._emptyBox(pending); return; }
    const prop = kind === 'egg' ? makeNest(sp) : makeGift(!!fav, hol ? boxOf(hol) : null);
    prop.y = fresh ? 1.2 : 7; prop.landed = false;
    prop.group.position.copy(pos);
    this.scene.add(prop.group);
    this.present = { kind, prop, pos, t: 0, sparkT: 1, id: fav ?? hol };
    this.obstacles.push({ pos, radius: kind === 'egg' || fav ? 0.8 : hol ? 0.65 : 0.55, present: true });
    this._updateMeter();
  }

  /**
   * The present standing in the park goes (its prop leaves the scene), but not from the save: the area's `pending`
   * keeps it, and the director (`_checkMeter`) lands it again from the sky (another area: when he is back; the night: in the
   * morning, #128). A nest's obstacle goes too: the nest will land somewhere else.
   */
  _presentAway(puff = false) {
    const P = this.present;
    if (P) {
      this.scene.remove(P.prop.group); P.prop.dispose?.();
      if (puff) this.fx.puff(P.pos.clone().setY(0.2), 5);
      this.present = null;
      this._updateMeter();
    }
    this.obstacles = this.obstacles.filter((o) => !o.present);
  }

  /**
   * A gift box that would be empty (everything was unlocked meanwhile, e.g. a box waiting in another area, or an
   * old save's dance-party box): it never lands. Its stars go back into the meter.
   */
  _emptyBox(pending) {
    for (const A of Object.values(this.save.areas)) if (A?.pending === pending) A.pending = null;
    if (this.here.pending === pending) this.here.pending = null;
    if (pending.kind !== 'egg' && pending.kind !== 'holiday' && !pending.id) { this.save.rewards = Math.max(0, this.save.rewards - 1); this.save.stars += this.starsNeeded; }
    this.persist();
    this._updateMeter();
  }

  /** Everything unlocked: boxes that would be empty, waiting in any area, go (their stars back into the meter). */
  _sweepEmptyBoxes() {
    if (this._nextUnlock()) return;
    for (const A of Object.values(this.save.areas)) if (A?.pending && A.pending.kind !== 'egg' && !this.favourites.boxed(A.pending) && !holidayBoxed(A.pending, this.save) && !(A === this.here && this.present)) this._emptyBox(A.pending);
    this.hud.refreshAreas();
  }

  /** The child tapped the present (or the star meter while one is waiting); auto: it waited long enough (#206). */
  openPresent(auto = false) {
    const P = this.present;
    if (P && this.mode === 'visit') this.hud.closeTray(); // the star in a close-up: back to the park, then the gift (it did nothing before)
    if (!P || !P.prop.landed || this.travelling || this.rewards.active || this.growShow || this.mode !== 'play') return;
    if (this.night) return; // (never: it is not in the park at night, setNight puts it away until the morning, #128)
    this.hud.closeTray();
    if (!auto) this.coach.done('present'); // (a box that opened by itself taught him nothing: the hand still shows the next one)
    this.present = null;
    if (P.kind !== 'egg') this.obstacles = this.obstacles.filter((o) => !o.present); // the nest stays where it is: keep walking around it
    // a gift box stays in the save until what is inside has been handed out (rewardDone):
    // a reload in the middle of the scene brings the same box back instead of losing it
    if (P.kind === 'egg') this.here.pending = null;
    this.persist();
    this._updateMeter();
    if (P.kind === 'egg') this.rewards.startEgg(P.prop);
    else this.rewards.startGift(P.id ?? this._nextUnlock(), P.prop, { alone: auto });
  }

  rewardDone() {
    if (this.here.pending && !this.present) this.here.pending = null; // (the gift is handed out: see openPresent)
    this._sweepEmptyBoxes(); // (that was the last thing: a box waiting elsewhere would be empty)
    this.obstacles = this.obstacles.filter((o) => !o.present);
    this.setMode('play');
    this.hud.refresh();
    this.persist();
    this._updateMeter();
    this.director.hold(3); // (the next moment after a pause: engine/director.js)
  }

  /** Something he has not used yet is no longer new (he used it, or it was shown three times): its twinkle goes. */
  notNew(id) {
    const F = this.save.fresh;
    if (!F?.includes(id)) return;
    F.splice(F.indexOf(id), 1);
    this.persistSoon();
    this.hud.refreshNew();
  }

  /** A gift box was opened: hand out what was inside. */
  applyUnlock(id) {
    if (!id) { this.party(); return; }
    if (!this.save.unlocked.includes(id)) this.save.unlocked.push(id);
    if (isGame(id)) { this._gameArrived(id); return; }
    if (OUTFITS[id] || TOY_IDS.includes(id) || DECOR_IDS.includes(id)) { // new to him: in front of its pocket with a twinkle, until he has used it (#106)
      this.save.fresh = [id, ...(this.save.fresh ?? []).filter((x) => x !== id)].slice(0, 12);
      this.after(2.4, () => this.hud.flyNew(id, OUTFITS[id] ? this.icons.outfit(id) : DECOR_IDS.includes(id) ? this.icons.decor(id) : id === 'bubbles' || id === 'music' ? null : this.icons.item(id)));
    }
    if (id === 'look') { // his own binoculars: the button arrives, and the dinosaurs are curious
      this.openUp('look');
      for (const a of this.actors) if (!a.asleep && !a.busy) { a.faceCamera(); a.play('peek'); }
      this.persist();
      return;
    }
    // a new piece goes straight onto a dinosaur, so the dress-up button arrives without the
    // pointing hand: following the hand used to mean tapping that piece again (#49)
    if (OUTFITS[id] && this.openUp('dress')) this.quietArrivals.add('dress');
    else this.openUp(OUTFITS[id] ? 'dress' : TOY_IDS.includes(id) ? 'toys' : 'place');
    if (OUTFITS[id]) {
      const awake = this.actors.filter((a) => !a.asleep);
      const a = this.selected && !this.selected.asleep && !this.selected.removed ? this.selected : pick(awake.length ? awake : this.actors);
      if (a) {
        a.data.outfit[OUTFITS[id].slot] = id;
        applyOutfit(a.model, a.data.outfit);
        this.fx.sparkle(a.bubbleAnchor(), 10, 0.6);
        this.audio.sfx('dress');
        a.stop(); a.setState('idle'); a.idleFor = 3; a.faceCamera(); a.play('cheer', true); a.play('spin');
        this.select(a, false);
      }
    } else if (AREA_IDS.includes(id)) { // a new place: a new area, its window pops in on the left (the hand shows it, ui/hud.js)
      this._openArea(id);
      for (const a of this.actors) if (!a.asleep) { a.faceCamera(); a.play('cheer'); }
    } else if (DECOR_IDS.includes(id)) {
      if (!this.decor.has(id)) { this.decor.add(id); this.here.decor = this.decor.toSave(); }
      for (const a of this.actors) if (!a.asleep && !a.busy) a.play('cheer');
    } else if (TOY_IDS.includes(id)) { // a new toy: straight into the park, so it is clear what it does
      for (const a of this.actors) if (!a.asleep && !a.busy) a.play('cheer');
      this.after(0.8, () => this.useItem(id, null, null, true));
    }
    this.persist();
  }

  /**
   * A game came out of the box (#191): its picture flies to the games button (the first one: the button arrives with the
   * pointing hand, as the binoculars did; a later one: the button pops and glows again, the hand only until he has opened
   * the table twice, coach skill `table`), the picture twinkles at the table until he has picked it (`save.fresh`), and the
   * play clock of the next game starts (`save.gameAt`). Then the next moment waits a minute, or until he opens the table:
   * a nest or a box landing now would put the table to sleep under the hand (#187; release.md "Guard the first moment").
   */
  _gameArrived(id) {
    const S = this.save;
    S.gameAt = S.playT ?? 0;
    S.fresh = [id, ...(S.fresh ?? []).filter((x) => x !== id)].slice(0, 12);
    if (!this.openUp('games') && !this.arrivals.includes('games')) this.arrivals.push('games'); // (already there: it pops in again, the glow)
    loadLab();
    for (const a of this.actors) if (!a.asleep && !a.busy) { a.faceCamera(); a.play('cheer'); }
    this.after(2.4, () => this.hud.flyNew(id, this.table.giftPic(id)));
    this.director.holdFor('games', 60, this.save.area); // (the table's minute in this place: elsewhere a nest waiting may land)
    this.persist();
  }

  /**
   * A game of kind k played well (#217 decision 3, src/prizes.js): counted (save.games.well). The tenth, and any after it
   * while the prize is owed, brings that game's prize: once ever, at most one in a visit to the table (Table.prized,
   * cleared when it opens; a hide-and-seek game started from it is part of that visit), only into a pocket he has. It is
   * his at once (unlocked, its pocket's twinkle, persisted now: a reload in the next second loses nothing); the box that
   * shows it is the caller's (ui/prize.js). No stars, no growth: it is outside the ladder. Returns its id, or null.
   */
  wonGame(k) {
    const S = this.save, T = this.table;
    countWell(S, k);
    const id = T?.prized ? null : prizeDue(S, k, (x) => (OUTFITS[x] ? S.open.dress : S.open.place));
    if (id) {
      if (T) T.prized = id;
      if (!S.unlocked.includes(id)) S.unlocked.push(id);
      S.fresh = [id, ...(S.fresh ?? []).filter((x) => x !== id)].slice(0, 12);
    }
    this.persist();
    return id;
  }

  party(fan = null) {
    this.audio.dance(4.2);
    this.fx.confetti(new V3(0, 3, 0), 60);
    for (const a of this.actors) {
      if (a.asleep || a.frozen || a.state === 'eat') continue;
      a.stop(); a.setState('idle'); a.idleFor = 4.8; a.faceCamera();
      a.play('dance', true);
      a.data.needs.fun = Math.min(1, a.data.needs.fun + 0.3);
      if (a !== fan || !this.wishes.did(a, 'play', 'music')) a.reward('play', 1, 36); // (the one that wished for it: the wish pays instead)
    }
  }

  // ----------------------------------------------------------- HUD actions
  // (the dinosaurs' binoculars come with his own: one thing, not two gifts that look alike, #48)
  get outfitsOwned() { const U = this.save.unlocked; return Object.keys(OUTFITS).filter((id) => STARTER_OUTFITS.includes(id) || U.includes(id) || (id === 'binocs' && U.includes('look'))); }
  get toysOwned() { return TOY_IDS.filter((id) => STARTER_TOYS.includes(id) || this.save.unlocked.includes(id)); }
  get decorOwned() { return DECOR_IDS.filter((id) => STARTER_DECOR.includes(id) || this.save.unlocked.includes(id)); }

  /**
   * Place tray: a decoration picture puts one more of it in the park (at the spot where it was
   * dropped, or a free place on the rim). The places themselves are areas now: the windows on the left.
   */
  usePlace(id, clientX = null, clientY = null) {
    if (!DECOR_IDS.includes(id) || this.mode !== 'play') return;
    this.coach.done('place');
    const pos = clientX == null ? null : this._ground(this._ray(clientX, clientY), false);
    this.decor.add(id, pos);
    this._decorChanged();
  }

  _decorChanged() {
    this.here.decor = this.decor.toSave();
    this.hud.refreshTray();
    this.persistSoon();
  }

  /** Tray item tapped (pos = null) or dropped at a screen position. */
  useItem(id, clientX = null, clientY = null, auto = false) {
    if (this.mode !== 'play') return;
    let pos = null;
    if (clientX != null) pos = this._ground(this._ray(clientX, clientY));
    // let go over the park by hand: it appears under the finger, not out of the sky (#237: Items.byHand); a tap drops it in
    const put = pos && !auto ? pos.clone() : null, hand = (o) => (put ? this.items.byHand(o, put) : o); // (decided now: food from a tap gets a spot near a dinosaur below, and still drops in)
    // a toy somebody is wishing for lands with the one who asked
    const fan = TOY_IDS.includes(id) ? this.wishes.brought(id) : null;
    if (FOOD_IDS.includes(id)) {
      if (clientX != null) { // put down by hand: on a dinosaur, or beside it, means "this is for you" (#130)
        const a = this._feedTarget(id, clientX, clientY, pos);
        if (a) { this.give(id, a); return; }
      }
      // put down by the game (food in the hand a while, or its picture again): exactly what one is wishing for lands under
      // that one's nose, for it (he chose the right food: that is his wish done, a critic saw it paid nothing; #130)
      const asker = !pos && this.actors.find((a) => !a.removed && !a.asleep && !a.frozen && this.wishes.of(a)?.kind === 'food' && this.wishes.of(a).item === id);
      if (asker) {
        this.together.end('food');
        this.items.spawnFood(id, this._inFrontOf(asker, 0.3), asker);
        this.audio.sfx('whoosh');
        this._tip('food');
        return;
      }
      // by default drop it near a dinosaur that likes it, so something happens right away
      if (!pos) {
        const fans = this.actors.filter((a) => !a.asleep && a.spec.likes.includes(id));
        const near = fans.length ? pick(fans) : pick(this.actors.filter((a) => !a.asleep));
        if (near) pos = new V3(near.pos.x + rand(-1.6, 1.6), 0, near.pos.z + rand(0.6, 1.8));
      }
      this.together.end('food'); // (food beats a game of their own: the hungry one may go to it, #21 review)
      const f = hand(this.items.spawnFood(id, pos));
      if (clientX != null) f.putAt = this.time; // he put it there himself: the one wishing for it that comes and eats it is his wish done (#130)
      this.audio.sfx('whoosh');
    } else if (id === 'ball') {
      this.together.end('toy'); // (a toy he brings beats a game of their own: they are free to play with it)
      const ball = hand(this.items.spawnBall(pos ?? this._inFrontOf(fan, 1.2)));
      if (fan && !fan.busy && !fan.frozen) fan._goPlay(ball);
      this.audio.sfx('whoosh');
    } else if (id === 'bubbles') {
      this.together.end('toy');
      this.items.spawnBubbles(pos ?? this._inFrontOf(fan, 0.6), 9);
      this.audio.sfx('pop', { gain: 0.6 });
    } else if (id === 'trampoline') {
      this.together.end('toy');
      hand(this.items.spawnTrampoline(pos));
      this.audio.sfx('whoosh');
    } else if (id === 'stick') {
      this.together.end('toy');
      this.items.spawnStick(pos);
      this.audio.sfx('whoosh');
    } else if (id === 'frisbee') { // thrown at once, and caught (#107)
      this.together.end('toy');
      this.items.spawnFrisbee(pos, fan && !fan.busy && !fan.frozen ? fan : null);
      this.audio.sfx('whoosh');
    } else if (id === 'drum') { // it drops in with a beat, next to the one that wished for it (#107)
      this.together.end('toy');
      hand(this.items.spawnDrum(pos ?? (fan ? this._inFrontOf(fan, 1.6) : null)));
      this.audio.sfx('whoosh');
    } else if (id === 'kite') { // it floats down onto the grass, and a dinosaur runs with it (the one that wished for it first; #107)
      this.together.end('toy');
      hand(this.items.spawnKite(pos, fan && !fan.busy && !fan.frozen ? fan : null));
      this.audio.sfx('whoosh');
    } else if (id === 'tugrope') { // it drops in, and two of about the same size play tug of war with it (or one shakes it; #107, #21)
      this.together.end('toy');
      hand(this.items.spawnRope(pos, fan)); // (the one that wished for it plays: its wish pays, Items._granted)
      this.audio.sfx('whoosh');
    } else if (id === 'bigball') { // it drops in with a boing (beside the one that wished for it), and two pass it to and fro (or one plays with it)
      this.together.end('toy');
      hand(this.items.spawnBigBall(pos ?? (fan ? this._inFrontOf(fan, 1.6) : null), fan)); // (the wisher plays first if it is free then; its wish pays either way)
      this.audio.sfx('whoosh');
    } else if (id === 'sandpit') { // it drops in, and somebody comes for a dig (the one that wished for it first)
      hand(this.items.spawnSand(pos ?? (fan ? this._inFrontOf(fan, 1.8) : null), fan));
      this.audio.sfx('whoosh');
    } else if (id === 'seesaw') { // it drops in (beside the one that wished for it), and two ride it (or one, and he is the other rider)
      this.together.end('toy');
      hand(this.items.spawnSeesaw(pos ?? (fan ? this._inFrontOf(fan, 2.5) : null), fan)); // (the wisher rides; its wish pays, Items._granted)
      this.audio.sfx('whoosh');
    } else if (id === 'sprinkler') { // it drops in (beside the one that wished for it) and sprays round; the dinosaurs near it run through the water
      this.together.end('toy');
      hand(this.items.spawnSprinkler(pos ?? (fan ? this._inFrontOf(fan, 1.8) : null), fan && !fan.busy && !fan.frozen ? fan : null));
      this.audio.sfx('whoosh');
    } else if (id === 'hulahoop') { // it drops onto the grass, and somebody comes to spin it (the one that wished for it first)
      this.together.end('toy');
      hand(this.items.spawnHoop(pos ?? (fan ? this._inFrontOf(fan, 1.4) : null), fan && !fan.busy && !fan.frozen ? fan : null));
      this.audio.sfx('whoosh');
    } else if (id === 'bowling') { // the pins drop in (beside the one that wished for them), and somebody charges over and knocks them flying
      this.together.end('toy');
      hand(this.items.spawnPins(pos ?? (fan ? this._inFrontOf(fan, 1.8) : null), fan && !fan.busy && !fan.frozen ? fan : null));
      this.audio.sfx('whoosh');
    } else if (id === 'ballpit') { // it drops in with a shower of balls, and a little one comes to dive in (the one that wished for it first)
      this.together.end('toy');
      hand(this.items.spawnPit(pos ?? (fan ? this._inFrontOf(fan, 2.0) : null), fan && !fan.busy && !fan.frozen ? fan : null));
      this.audio.sfx('whoosh');
    } else if (id === 'music') {
      this.together.end('toy');
      this.party(fan);
    }
    if (!FOOD_IDS.includes(id) && !auto) this.coach.done('toys'); // (he took a toy out; a gift's own toy is not his doing)
  }

  /** May this dinosaur leave a little pile now? (Never early in a new game, never more than two, grown-ups can switch it off.) */
  canPoop(a) {
    const S = this.save;
    return S.settings.poop !== false && this.director.free('care')
      && this.items.poops.length < 2 && (S.wishes ?? 0) >= 4
      && (this.wishes.off || this.wishes.asked < this.wishes.max) // a pile is one of the things asked: never more at once
      && !a.busy && !a.frozen && !a.script && !a.data.ouch && ['idle', 'sit'].includes(a.state);
  }

  /**
   * Who food let go at this screen point is for (#130): the dinosaur under the finger; else one beside it. "Beside" is
   * measured on the screen, from the finger to the line from its feet through its chest to its head, and grows with how
   * big it looks (a baby far away and a Brachiosaurus up close are both easy to reach; a finger is wide). Within that
   * reach the one wishing for this food comes first, then one that eats it; one that does not eat it only when the food
   * lands right under its nose (it says "no thank you", as before). Nobody near: null, the food lies on the grass.
   */
  _feedTarget(id, x, y, pos = null) {
    const on = this._pickActor(this._ray(x, y));
    if (on) return on;
    const H = window.innerHeight || 1, W = window.innerWidth || 1, scr = (p) => { const c = _v.copy(p).project(this.camera); return [(c.x * 0.5 + 0.5) * W, (-c.y * 0.5 + 0.5) * H]; };
    const seg = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1, u = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / l, 0, 1); return Math.hypot(x - a[0] - u * dx, y - a[1] - u * dy); };
    const tight = pos && this._nearActor(pos);
    let best = null, bs = 1e9;
    for (const a of this.actors) {
      if (a.removed || a.asleep || a.frozen) continue;
      const feet = scr(a.pos), mid = scr(a.centre(_w)), head = scr(a.bubbleAnchor(_w));
      const size = Math.hypot(head[0] - feet[0], head[1] - feet[1]);
      const reach = 0.09 * H + 0.4 * size, d = Math.min(seg(feet, mid), seg(mid, head));
      if (d > reach && a !== tight) continue;
      const likes = a.spec.likes.includes(id), wish = this.wishes.of(a)?.kind === 'food';
      if (!likes && a !== tight) continue;
      const score = d / reach - (likes && wish ? 10 : 0) - (likes ? 1 : 0) - (a === tight ? 0.5 : 0);
      if (score < bs) { bs = score; best = a; }
    }
    return best;
  }

  /** The nearest dinosaur that is awake and close enough for "I put it right under your nose". */
  _nearActor(pos) {
    let best = null, bd = 1e9;
    for (const a of this.actors) {
      if (a.removed || a.asleep || a.frozen) continue;
      const d = a.distTo(pos) - a.radius;
      if (d < 0.9 && d < bd) { bd = d; best = a; }
    }
    return best;
  }

  /** A spot on the child's side of this dinosaur (null without one). */
  _inFrontOf(a, dist = 0.3) {
    if (!a) return null;
    const cam = this.camera.position, dx = cam.x - a.pos.x, dz = cam.z - a.pos.z, n = Math.hypot(dx, dz) || 1;
    return this.world.clamp(new V3(a.pos.x + (dx / n) * (a.reach + dist), 0, a.pos.z + (dz / n) * (a.reach + dist)), 0.3);
  }

  /**
   * A food picture was tapped: the food is in the child's hand (it hovers over the tray) until
   * he touches the dinosaur that gets it. A touch on the ground puts it there; the same picture
   * again, or a few seconds of nothing, puts it down where somebody will find it.
   */
  hold(id) {
    if (this.mode !== 'play' || !FOOD_IDS.includes(id)) return;
    if (this.held?.id === id) { // the same picture again: put it down (a quick second tap is one tap by a small finger: it stays in the hand)
      if (performance.now() - (this.held.at ?? 0) > 600) this.dropHeld(); else this.audio.sfx('pop', { gain: 0.4 });
      return;
    }
    this.held = { id, t: 0, at: performance.now() };
    this.hud.setHeld(id);
    this.audio.sfx('pop', { gain: 0.7 });
    let asker = null;
    for (const a of this.actors) { // "is that for me?"
      if (a.removed || a.asleep || a.busy || a.frozen) continue;
      a.lookTarget = this.camera.position; a.lookTime = 4;
      if (this.wishes.of(a)?.kind === 'food') {
        asker ??= a;
        if (a.spec.likes.includes(id)) { asker = a; a.stop(); a.setState('idle'); a.idleFor = 3.5; a.faceCamera(); a.play('hop'); }
      }
    }
    // (the hand on the asker comes from the coach while its food wish is open: ui/coach.js)
    if (!this.coach.learned('feed')) this.speech.say(t('who_gets')); // the second tap, said out loud the first times
  }

  _clearHeld() { if (!this.held) return; this.held = null; this.hud.setHeld(null); }

  dropHeld() {
    const id = this.held?.id;
    this._clearHeld();
    if (id) this.useItem(id);
  }

  /** The can beside the drooping flowers (#52): one tap, and it flies over and waters them. */
  waterHere() {
    if (this.mode !== 'play' || !this.garden.thirsty || this.garden.pour) return false;
    return this.garden.pourHere();
  }

  /** This food is for that dinosaur: it lands right under its nose and nobody else takes it. */
  give(id, a) {
    this._clearHeld();
    if (this.mode !== 'play' || !a || a.removed) return;
    // food it does not eat lands beside its mouth, away from the camera's line to its head, sized to it (#148): in front
    // of it, a big drumstick hid a baby's whole head shake, and the shake is the message ("not this one")
    const no = !a.spec.likes.includes(id), size = no ? clamp(a.model.dims.headLen * a.model.scale, 0.3, FOOD_SCALE) : FOOD_SCALE;
    const p = no ? this._besideMouth(a, size) : this._inFrontOf(a, 0.3);
    const f = this.items.byHand(this.items.spawnFood(id, p, a)); // (by his hand: in front of it at once, not out of the sky, #237)
    f.putAt = this.time; // (said no to by this one, and eaten by the one wishing for it a moment later: still his doing, #130)
    if (no) { f.size = size / FOOD_SCALE; f.beside = a; }
    this.audio.sfx('whoosh');
    this.coach.done('feed'); // (a tap on it with food in his hand, or the food dragged onto it)
    if (!a.asleep && !a.frozen && (!a.script || a.script.soft) && !['eat', 'bounce', 'tiff', 'pet'].includes(a.state)) { // (food he gives takes a player out of a game: together.js)
      if (a.emote) { a.emote.end?.(a); a.emote = null; a.emoteQueue.length = 0; }
      a.stop(); a.setState('idle');
      if (no) { a.idleFor = 1.3; a.faceCamera(); a.lookTarget = f.pos; a.lookTime = 1.3; } // (it sniffs where it stands once the food is down, then says no to him: Actor._goSniff)
      else { a.idleFor = 0.75; a.facePoint(f.pos); a.lookTarget = f.pos; a.lookTime = 3; }
    }
  }

  /**
   * A spot on the grass beside this dinosaur's mouth (once it faces the camera), on the side towards the middle of the
   * picture and a little back from its snout, for food as big as `size` (#148): nothing between the camera and its head.
   */
  _besideMouth(a, size) {
    const cam = this.camera.position, dx = cam.x - a.pos.x, dz = cam.z - a.pos.z, n = Math.hypot(dx, dz) || 1, cx = dx / n, cz = dz / n;
    const side = _v.copy(a.pos).project(this.camera).x > 0 ? -1 : 1; // (the camera's right is (cz, 0, -cx))
    const lat = a.model.dims.headLen * a.model.scale * 0.5 + size * 0.6 + 0.15, back = Math.max(0, a.reach - size * 0.3);
    return this.world.clamp(new V3(a.pos.x + cx * back + cz * side * lat, 0, a.pos.z + cz * back - cx * side * lat), 0.3);
  }

  /**
   * May the sun wake the park yet? Only once every dinosaur here lies in its bed and has shown its first z z z, and a
   * moment after (his mother, 26 December 2026: "he rushes the sleep part"; the sun button stays sleepy till then,
   * ui/hud.js). Never later than SUN_LATEST seconds into the night, whatever happens (a dinosaur that cannot get to bed).
   */
  get sunReady() {
    if (!this.night) return true;
    const t = this.time - (this.nightAt ?? -1e9);
    if (t >= SUN_LATEST) return true;
    const here = this.actors.filter((a) => !a.removed);
    if (!here.every((a) => a.zzzAt >= this.nightAt)) return false;
    return this.time - Math.max(this.nightAt, ...here.map((a) => a.zzzAt)) >= SUN_AFTER;
  }

  setNight(on) {
    if (on === this.night) return;
    // (not in the middle of a growing-up show, a gift flying in or a present's scene: the moon only yawns, #62 review)
    if (on ? !this.director.free('moon') : this.travelling) { this.audio.sfx('pop', { gain: 0.3 }); return; }
    this.night = on;
    this.save.night = on;
    if (on) this.nightAt = this.time;
    this.coach.done(on ? 'moon' : 'sun'); // (only the moon and sun button change it)
    this.world.setNight(on);
    this.audio.setMode(on ? 'night' : 'day');
    this.audio.sfx(on ? 'night' : 'morning');
    this.hud.setNight(on);
    this.hud.closeTray();
    if (this.mode === 'visit') this.closeVisit();
    if (this.mode === 'look') this.closeLook();
    if (this.mode === 'table') this.closeTable();
    this.parkGame?.leave(true);
    this.prizeBox.finish(); // (a game's prize still in its box over the park, after hide and seek: given now)
    this.world.resetZoom();
    // a gift box, a nest or a big present in the park (standing, or still dropping in) sleeps out of sight: a box that
    // stood there all night and did nothing at a tap looked broken (#128, owner). It stays in the save and lands from
    // the sky again in the morning (the director lands it, engine/director.js), where it opens as always. (Before the beds: room for them.)
    if (on) this._presentAway(true);
    this.beds.show(on);
    this.wishes.dayT = 0;
    if (!on) { // a new day
      this.cancel('night'); // (the bedtime timers of a night that ended at once: #80)
      this.after(2.5, () => this.wishes.morning(), 'morning'); // the sleepy one's star, if it never lay down (it is paid as it wakes: Actor.wakeUp)
      this.director.hold(3.5); // what waited for the morning (a full meter, a nest, a present) comes then (#62; engine/director.js)
    }
    if (on) {
      this.wishes.nightfall();
      this._clearHeld();
      this.items.clear(true); // (the sandpit stays: a tap on it at night is a soft puff)
      this.squabble?.cancel();
      this.together.end('night');
      this.cancel('morning'); // (a morning's star that had not come yet: it comes with the next morning)
      for (const a of this.actors) this.after(rand(0.6, 2.8), () => { if (this.night && !a.removed) a.sleep(); }, 'night');
    }
    this.persistSoon();
  }

  /** Whistle (button) or a shout into the microphone: everybody comes running. */
  callAll(fromMic = false) {
    if (fromMic) this.touched(); // (a shout is playing too)
    if (this.mode !== 'play' || !this.started) return;
    if (!fromMic) this.audio.sfx('whistle');
    this.hud.pulseCall(fromMic);
    this._gather();
  }

  /** Everybody to the front, side by side with room between them (no heap of dinosaurs). */
  _gather() {
    const b = this.world.bounds;
    const list = this.actors.filter((a) => !a.frozen && !a.asleep && a.state !== 'eat').sort((p, q) => p.pos.x - q.pos.x);
    const wOf = (a) => 2 * (a.sepR + a.sepOff * 0.4) + 0.3;
    const room = b.rx * 1.56;
    const total = list.reduce((w, a) => w + wOf(a), 0);
    // one row while it fits (squeezing up a little is fine), else two rows that stand in each other's gaps
    const rows = total * 0.75 > room ? [list.filter((_, i) => i % 2 === 0), list.filter((_, i) => i % 2 === 1)] : [list];
    rows.forEach((row, r) => {
      const W = row.reduce((w, a) => w + wOf(a), 0), k = Math.min(1.5, room / Math.max(W, 1e-3));
      let x = (-W * k) / 2 + (r ? (W * k) / row.length / 2 : 0);
      const z = b.rz * (rows.length === 2 ? (r ? 0.05 : 0.62) : 0.45);
      for (const a of row) {
        const w = wOf(a) * k;
        a.call(this.world.clamp(new V3(x + w / 2, 0, z + rand(-0.15, 0.15)), a.radius * 0.6));
        x += w;
      }
    });
    for (const a of this.actors) if (a.asleep) a.call(); // sleepers only yawn
  }

  async setMic(on) {
    this.save.settings.mic = false;
    if (on) {
      this.audio.unlock();
      const ok = await this.mic.start(this.audio.ctx);
      this.save.settings.mic = ok;
    } else this.mic.stop();
    this.hud.setMic(this.save.settings.mic);
    this.persist();
    return this.save.settings.mic;
  }

  applySettings() {
    const S = this.save.settings;
    setLang(S.lang);
    this.speech.lang = S.lang;
    this.speech.enabled = S.voice !== false;
    this.audio.setEnabled(S.sound !== false);
    this.audio.setMusic(S.music !== false);
    if (S.voice === false || S.sound === false) this.speech.stop(); // (a recorded line still playing stops at once)
    this.persist();
  }

  /** A star for something that is not a dinosaur (a far sight found with the binoculars). */
  giveStar(worldPos) {
    if (this.still) return;
    this.save.stars++;
    const p = _v.copy(worldPos).project(this.camera);
    this.hud.flyStar((p.x * 0.5 + 0.5) * window.innerWidth, (-p.y * 0.5 + 0.5) * window.innerHeight, () => { this.audio.sfx('star'); this._updateMeter(); });
    this.director.hold(1); // (the flight is a picture; a full meter turns into a present once the star is in: engine/director.js)
    this.persistSoon();
  }

  /**
   * A wish acts out (or he tapped a sore one): wiggle the button that helps. The pointing hand is the coach's
   * (ui/coach.js): it looks at the open wishes itself, until he has learned each thing.
   */
  hint(need) {
    if (this.mode !== 'play' || need === 'cuddle') return;
    // (an ouch, a hat: both live in the close-up now, so the door wiggles)
    const cat = need === 'food' ? 'food' : need === 'fun' ? 'toys' : need === 'care' || need === 'dress' ? 'visit' : need === 'sleep' ? 'sleep' : need === 'place' ? 'place' : null;
    if (!cat) return;
    // a present waiting shuts the close-up (#66): what helps first is opening it, so the hand shows the present now
    if (cat === 'visit' && (this.present || this.presentFlying)) { this.coach.poke('present', 'present', false); return; }
    // (an open pocket stays open: the tiles never hide, so the one that helps can wiggle beside it – review of #52)
    this.hud.nudge(cat);
  }

  /** The two counters that are not hints: tricks seen (trick wishes may come), photos taken ("Cheese!" the first times). */
  _tip(key) { this.save.tips[key] = (this.save.tips[key] ?? 0) + 1; }

  // -------------------------------------------------------------- dress-up
  /** Dress-up is a pocket of the close-up (#52): to the one who wishes for a hat (else as the door would), hats open. */
  openDress() {
    if (this.mode !== 'visit') {
      const awake = this.actors.filter((a) => !a.asleep && !a.removed);
      if (!this.openVisit(awake.find((x) => this.wishes.of(x)?.kind === 'outfit'))) return false;
    }
    return this.hud.openPocket('dress');
  }


  /** Move the camera in on one dinosaur (dress-up, growing up). turn = how far it turns its side to us. */
  _closeUp(a, turn = 0.7, tight = 1, lookK = 0.28, tall = 1, owner = 'visit') {
    const s = a.model.scale, h = a.model.dims.height * s * tall, L = a.model.dims.length * s; // (tall: a trick makes it taller than it stands, #83)
    // (the park's own lens and the screen's shape: the camera itself may still be easing back from the binoculars)
    const W = this.world, aspect = W.view ? W.view.width / W.view.height : this.camera.aspect;
    const vf = Math.tan((W.baseFov * Math.PI) / 360), hf = vf * aspect;
    // A long neck does not count in full: fitted to its whole height a Brachiosaurus stood far
    // away, a thin pole in an empty picture. The camera comes closer and the look point goes up,
    // so the head stays where it was on the screen; for everybody else nothing changes.
    const fit = (hh) => Math.max((L * 0.62) / hf, (hh * 1.25) / vf, 2.6) * tight;
    const d = fit(Math.min(h, L * 0.6));
    const look = new V3(a.pos.x, h - h * (1 - lookK) * (d / fit(h)), a.pos.z);
    const pos = new V3(a.pos.x + d * 0.12, look.y + d * 0.26, a.pos.z + d);
    // the buttons are on the edges, and an open pocket stands left of the rail: the dinosaur stands in the middle
    // of what is left, a little left of the screen's middle, so its head is not next to the pictures (#92)
    const f = this.hud?.closeUpShift?.() ?? 0;
    if (f > 0) { const back = pos.clone().sub(look), s = f * 2 * hf * back.length(); _v.set(back.z, 0, -back.x).normalize().multiplyScalar(s); pos.add(_v); look.add(_v); }
    this._closeUpBand(a, h, pos, look, aspect);
    this.world.focus(pos, look, () => { if (!a.removed) this._closeUp(a, turn, tight, lookK, tall, owner); }, owner); // (a turned screen frames it again; owner: World.focus)
    a.faceTo = Math.atan2(pos.x - a.pos.x, pos.z - a.pos.z) + turn;
    // nobody may stroll through the picture: the strip between the camera and its star is kept free
    this.zone = { owner: a, a: a.pos, b: new V3(pos.x, 0, pos.z), r: 0.9 + a.sepR };
    this._presentAside();
  }

  /**
   * A present waiting in the park may stand in the close-up's strip (a growing-up show does not
   * wait for it: he may leave it for ever). It hops aside, out of the picture's way, and waits
   * there (#82). The nest too: it is moved with its obstacle (they share the position).
   */
  _presentAside() {
    const P = this.present, Z = this.zone;
    if (!P || !Z) return;
    const p = P.pos, ex = Z.b.x - Z.a.x, ez = Z.b.z - Z.a.z, el = ex * ex + ez * ez || 1;
    const u = THREE.MathUtils.clamp(((p.x - Z.a.x) * ex + (p.z - Z.a.z) * ez) / el, 0, 1);
    let dx = p.x - (Z.a.x + ex * u), dz = p.z - (Z.a.z + ez * u), d = Math.hypot(dx, dz);
    const need = Z.r + (P.kind === 'egg' || P.id ? 0.8 : 0.55) + 0.3;
    if (d >= need) return;
    if (d < 1e-3) { dx = -ez; dz = ex; d = Math.hypot(dx, dz) || 1; }
    const side = (s) => this.world.clamp(new V3(Z.a.x + ex * u + (dx / d) * need * s, 0, Z.a.z + ez * u + (dz / d) * need * s), 1);
    const off = (q) => { const v = THREE.MathUtils.clamp(((q.x - Z.a.x) * ex + (q.z - Z.a.z) * ez) / el, 0, 1); return Math.hypot(q.x - Z.a.x - ex * v, q.z - Z.a.z - ez * v); };
    let q = side(1);
    if (off(q) < need - 0.05) { const o = side(-1); if (off(o) > off(q)) q = o; } // (the fence on that side: the other side)
    this.fx.puff(p.clone().setY(0.2), 5, 0xffffff, 0.6);
    p.set(q.x, 0, q.z);
    P.prop.group.position.x = q.x; P.prop.group.position.z = q.z;
    P.prop.landed = false; P.prop.vy = 4; P.prop.y = Math.max(P.prop.y, 0.05); // (a little hop: it moved by itself, not by magic)
  }

  /**
   * A short screen (a phone held sideways): the name along the top (and, before #92, the faces) hid the head of a
   * tall one. What counts is its face (the head bone): a crest or a horn tip may go behind them. Where they would, the picture moves down under them (the feet may go behind the
   * buttons, as in any close-up, but stay on the screen), and steps back if that is not enough.
   * Where the head is clear, as on a tablet or a laptop, nothing changes (#65, #67).
   */
  _closeUpBand(a, h, pos, look, aspect) {
    const W = this.world, H = W.view?.height || window.innerHeight, banner = this.hud?.banner;
    const px = Math.max(this.fx.topPx?.() ?? 0, banner && !banner.classList.contains('hidden') ? banner.getBoundingClientRect().bottom + 6 : 0);
    if (!px) return;
    const top = px / H + 0.02, c = (this._bandCam ??= new THREE.PerspectiveCamera());
    c.fov = W.baseFov; c.aspect = aspect; c.updateProjectionMatrix();
    const head = a.model.boneWorld('head', new V3()), feet = new V3(a.pos.x, 0, a.pos.z), back = pos.clone().sub(look);
    const y = (p) => { c.position.copy(pos); c.lookAt(look); c.updateMatrixWorld(); return (1 - _v.copy(p).project(c).y) / 2; }; // (fraction of the height, from the top)
    for (let i = 1; i <= 12; i++) {
      const hy = y(head), fy = y(feet);
      if (hy >= top) return;
      const span = 2 * pos.distanceTo(look) * Math.tan((W.baseFov * Math.PI) / 360); // (metres across the height, at the look point)
      const dy = Math.min(top - hy, 0.98 - fy) * span;
      if (dy > 1e-3) { look.y += dy; pos.y += dy; } // (the camera goes up a little: the picture moves down)
      if (y(head) < top) pos.copy(look).add(back.clone().multiplyScalar(1 + 0.08 * i)); // (still under the faces: a step back)
    }
  }

  /** Back from a close-up to the park view. */
  _endCloseUp(owner = null) { if (!this.world.release(owner)) return; this.zone = null; this.world.resetZoom(); this.dismissAudience(); } // (back to the whole park, never to an old zoom: #65)

  /**
   * One-on-one time (#43): the others walk out of the close-up's picture, sit down and watch
   * (a look, a cheer when the star of the show gets one). Nobody walks through the scene, and
   * they are still part of the family. Call after _closeUp (it uses where the camera goes).
   */
  gatherAudience(star, far = 0, seen = null) { // (far: metres further out; seen: the part of the picture not covered, in NDC: the games table)
    const F = this.world.camFocus;
    if (!F) return;
    const cam = this.camera.clone();
    cam.position.copy(F.pos); cam.lookAt(F.look); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    const v = new V3();
    const taken = [];
    for (const o of this.actors) {
      if (o === star || o.removed || o.asleep || (o.script && !o.script.soft)) continue; // (a game has ended in setMode already)
      // spots round the star: off the picture is best, else as far back in it as possible
      let best = null, bs = -Infinity;
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2, R = star.sepR + o.sepR + 1.4 + far + (i % 3) * (0.9 + far * 0.4);
        const p = this.world.clamp(new V3(star.pos.x + Math.sin(ang) * R, 0, star.pos.z + Math.cos(ang) * R), o.radius * 0.6, WATCH_OUT); // (outside the fence is fine: #99)
        // (the edge of its body nearest the star must be out of the picture, not just its middle)
        v.set(star.pos.x - p.x, 0, star.pos.z - p.z).normalize().multiplyScalar(o.model.dims.length * o.model.scale * 0.55).add(p).setY(o.model.dims.height * o.model.scale * 0.5).project(cam);
        const off = Math.max(-1 - v.x, v.x - (seen?.xMax ?? 1), v.y - 1, (seen?.yMin ?? -1) - v.y, v.z > 1 ? 1 : 0);
        const crowd = taken.reduce((m, q) => Math.min(m, q.distanceTo(p)), 9);
        // (and never across the strip between the camera and the star: that strip is kept clear, so it would get stuck on the way, #99)
        const score = (off > 0.08 ? 10 + Math.min(off, 1) : (star.pos.z - p.z) * 0.3) + Math.min(crowd, 2) - o.distTo(p) * 0.05 - (crosses(o.pos, p, star.pos, F.pos) ? 4 : 0);
        if (score > bs) { bs = score; best = p; }
      }
      taken.push(best);
      o.watching = star; o.watchSpot = best; // a busy one (eating, a hug) comes over when done: Actor.think
      if (!o.busy) { o.stop(); o.setState('idle'); o.idleFor = rand(0.1, 0.6); }
    }
  }

  /** The close-up is over: everybody gets up and goes about their day. */
  dismissAudience() {
    for (const o of this.actors) {
      if (!o.watching) continue;
      o.watching = o.watchSpot = null;
      if (o.state === 'sit' || o.state === 'walk') { o.stop(); o.setState('idle'); o.idleFor = rand(0.3, 1.2); } // (still on its way to a spot: it must not sit down there after all)
      o.comeBackIn(); // (it waited outside the fence: back in, #99)
    }
  }

  dressNext(dir) { this.visitNext(dir); }

  /** Put on / take off an outfit piece ('none' clears everything). */
  wear(id) {
    const a = this.visit.actor;
    if (!a) return;
    const o = a.data.outfit;
    if (id === 'none') { o.hat = o.eyes = o.neck = null; } else {
      const slot = OUTFITS[id]?.slot;
      if (!slot) return;
      if (o[slot] === id) { // already on: a tap shows it off, it never takes it off (only "nothing" does: #49)
        this.fx.sparkle(a.bubbleAnchor(), 6, 0.5);
        a.play(pick(['spin', 'cheer', 'hop']), true);
        return;
      }
      o[slot] = id;
    }
    applyOutfit(a.model, o);
    const p = a.bubbleAnchor();
    this.fx.sparkle(p, 8, 0.5); this.fx.puff(p, 4, 0xffffff, 0.5);
    this.audio.sfx('dress');
    a.play(pick(['giggle', 'cheer', 'hop', 'spin']), true);
    const on = id !== 'none' && o[OUTFITS[id].slot] === id;
    if (!(on && this.wishes.did(a, 'outfit', id)) && id !== 'none') a.reward('dress', 1, 40); // (the very hat it wished for: a star from the wish)
    this.hud.refreshDress();
    this.persistSoon();
  }

  closeDress() { this.closeVisit(); }

  // ------------------------------------------------------- close-up visit
  /** Who the visit button would go to: somebody with an ouch first, then the one touched last, else whoever stands nearest the child. */
  visitCandidate() {
    const awake = this.actors.filter((a) => !a.asleep && !a.removed);
    if (!awake.length) return null;
    // the one he just touched, if it needs the close-up (review: with two muddy ones, a tap on the second opened the first)
    const S = this.selected, needs = (a) => a.data.ouch || ['wash', 'teeth', 'trick', 'outfit'].includes(this.wishes.of(a)?.kind);
    if (S && awake.includes(S) && needs(S)) return S;
    const sore = awake.find((a) => a.data.ouch);
    if (sore) return sore;
    const muddy = awake.find((a) => this.wishes.of(a)?.kind === 'wash'); // "wash me!": the sponge is in the close-up
    if (muddy) return muddy;
    const teeth = awake.find((a) => ['teeth', 'trick', 'outfit'].includes(this.wishes.of(a)?.kind)); // a toothbrush, trick or hat wish is done in the close-up
    if (teeth) return teeth;
    return this.selected && awake.includes(this.selected) ? this.selected : awake.reduce((b, c) => (c.pos.z > b.pos.z ? c : b));
  }

  /** via: 'door' or 'double' (a double tap) are his own way in and count for the door's hand; 'tap' (a sore one tapped) does not. */
  openVisit(a = null, via = 'door') {
    a = a && !a.asleep && !a.removed ? a : this.visitCandidate();
    // a present on its way or waiting in the park is the thing to do now: no close-up until it is opened (#66)
    if (!a || this.mode === 'visit' || !this.director.free('visit')) return false;
    this.setMode('visit');
    if (via !== 'tap' && via !== 'bubble') this.coach.done('door'); // (the door itself: not a tap on a sore one, nor on a bubble)
    this.visit.open(a);
    this.hud.enterVisit(); // (its face on the door, the others' faces, the pocket of its wish)
    this.visit.frame(); // (again, now that the faces along the top are there: the head goes below them)
    this.gatherAudience(a); // (after the last framing: it places them out of the picture the camera goes to, #82)
    return true;
  }

  visitNext(dir) {
    const awake = this.actors.filter((a) => !a.asleep);
    if (awake.length < 2) return;
    const i = awake.indexOf(this.visit.actor);
    this._visitTo(awake[(i + dir + awake.length) % awake.length]);
    this.audio.sfx('whoosh');
  }

  /** The close-up moves to another dinosaur (the arrows, or a tap on it): the audience, the button and the play row follow. */
  _visitTo(a) {
    this.dismissAudience();
    this.visit.open(a);
    this.hud.enterVisit(); // (the faces, the door, and the pocket of this one's wish)
    this.visit.frame(); // (with the faces there, below them)
    this.gatherAudience(a); // (after the last framing, #82)
  }

  closeVisit() {
    this.visit.close();
    this.ringT = 3;
    this._endCloseUp('visit');
    if (this.mode === 'visit') this.setMode('play'); // (what waited lands now: engine/director.js)
  }

  /**
   * The camera in the close-up (#19): "Cheese!", it looks into the lens, click, a soft flash, and
   * the photo flies into the album, where it is on this dinosaur's card from now on (one each: a
   * new one replaces it). One at a time, and never more than one flash in 1.6 s. No star: a
   * button that pays would be pressed for ever.
   */
  takePhoto() {
    const a = this.visit.actor, now = performance.now();
    if (this.mode !== 'visit' || !a || a.removed || now - (this.photoAt ?? -1e9) < 1600) return false;
    this.photoAt = now;
    this._tip('photo');
    this.hud.refreshCamera();
    if ((this.save.tips.photo ?? 0) <= 6) this.speech.say(t('cheese'));
    if (!this.visit.ball && !this.visit.brush) { a.lookTarget = this.camera.position; a.lookTime = 1e9; } // (into the lens, as the close-up does anyway; a ball or a brush keeps its eyes)
    this.after(0.45, () => {
      if (this.mode !== 'visit' || this.visit.actor !== a) return; // (the close-up ended or moved on: no photo of somebody else)
      const src = this._snap(a);
      this.audio.sfx('shutter');
      if (src) storePhoto(a.data, src, JSON.stringify(this.save).length); // (shown at once; written a moment later, and only while the save keeps room to grow)
      this.hud.photoTaken(src, a.data);
      if (src) a.play('giggle', true);
    });
    return true;
  }

  /** What is on the screen right now, as a square JPEG around this dinosaur (no thought bubbles: they are not in the picture). */
  _snap(a) {
    try {
      const hide = this.fx.bubbles.filter((b) => b.s.visible);
      for (const b of hide) b.s.visible = false;
      this.renderer.render(this.scene, this.camera); // (read straight after drawing: the canvas keeps no copy of its own)
      for (const b of hide) b.s.visible = true;
      const src = this.renderer.domElement, W = src.width, H = src.height;
      if (!W || !H) return null;
      // a square round the dinosaur, from a bit above its head to a bit below its feet (the close-up leaves lawn under it for the ledge)
      const px = (v) => { v.project(this.camera); return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H]; };
      const h = a.model.dims.height * a.model.scale;
      const [, top] = px(a.pos.clone().setY(h * 1.08)), [, foot] = px(a.pos.clone()), [cx] = px(a.centre());
      const S = Math.round(clamp(Math.abs(foot - top) * 1.4, Math.min(W, H) * 0.5, Math.min(W, H)));
      const x = clamp(cx - S / 2, 0, W - S), y = clamp((top + foot) / 2 - S / 2, 0, H - S);
      const n = Math.min(PHOTO_SIZE, S);
      const c = document.createElement('canvas'); c.width = c.height = n;
      c.getContext('2d').drawImage(src, x, y, S, S, 0, 0, n, n);
      const url = c.toDataURL('image/jpeg', 0.8);
      return url.startsWith('data:image/jpeg') ? url : null;
    } catch (e) { console.warn('photo failed', e); return null; }
  }

  // ------------------------------------------------------------ binoculars
  /** Pick up the binoculars: the view narrows, a finger looks around (scenes/lookout.js). */
  openLook() {
    if (this.mode === 'visit') this.hud.closeTray(); // from a close-up: back to the park first (the button did nothing there)
    if (!this.director.free('look')) return false;
    this.hud.closeTray();
    this.world.resetZoom();
    this.select(null);
    this.setMode('look');
    this.lookout.open();
    this.coach.done('look');
    this.audio.sfx('whoosh');
    return true;
  }

  closeLook() {
    this.lookout.close();
    if (this.mode === 'look') { this.setMode('play'); this.audio.sfx('pop', { gain: 0.5 }); }
  }

  toggleLook() { if (this.mode === 'look') this.closeLook(); else this.openLook(); }

  // ------------------------------------------------------------ labs
  /**
   * A lab (something being tried, not released): only in a test slot (engine/slot.js: ?try=<id> or ?slot=<name>), and
   * only when the slot's save lists it (a scenario's "labs") or the address asks for it (?labs=games, with a slot). The
   * child's own park has no slot, so a lab can never show there, whatever a save carries (#157, notes/games/).
   */
  labOn(name) {
    if (!SLOT) return false;
    const url = pageParams().get('labs')?.split(',') ?? [];
    return url.includes(name) || (Array.isArray(this.save.labs) && this.save.labs.includes(name));
  }

  // ------------------------------------------------------------ the games table (#157; released #191)
  /**
   * Back after a long time away (the page hidden over NEW_VISIT_MS): a new visit. The coach's per-visit caps start again,
   * and the visit's clock (`wishes.sessT`: no game wish in a visit's first 2 minutes, #217; nobody sleepy in its first minute).
   */
  newVisit() { this.coach?.newVisit(); if (this.wishes) this.wishes.sessT = 0; }

  /** Is the table his? In a test slot that asks for the lab (every game), or once a gift box brought him a game (#191). */
  gamesOn() { return this.labOn('games') || (this.opened('games') && this.save.unlocked.some(isGame)); }

  /** a: who plays (from the close-up: that one); null: he picks at the table (the park's button). via 'wish': a game wish's
   *  bubble tapped (#217): that one sits down, its game glows; the table is the park's (the faces to swap), the button's
   *  lesson not counted (he did not press it). */
  openTable(a = null, via = 'park') {
    if (!this.gamesOn() || this.mode === 'table' || !this.director.free('table') || this.night) return false;
    this.director.let('games'); // (the hold after a games box: he found the table, the next moment may come)
    this.prizeBox.finish(true); // (hide and seek's prize still in its box over the park: given now, not shown over the table; a decoration's picture flies to its tile when the park shows again)
    if (via === 'park') this.coach.done('table');
    if (a && (a.asleep || a.removed)) a = null;
    if (this.mode === 'visit') this.closeVisit();
    if (this.mode === 'look') this.closeLook();
    this.hud.closeTray();
    this.world.resetZoom();
    // (the one he just tapped sits down: Table._partner reads it, so it is kept past select(null); review pt3 #6)
    const tapped = this.selected && this.ringT > 0 ? this.selected : null;
    this.select(null);
    this.setMode('table');
    this.table.open(a, via === 'wish' ? 'park' : via, tapped);
    this.audio.sfx('whoosh');
    return true;
  }

  closeTable() {
    if (this.mode !== 'table') return;
    const back = this.table.via === 'visit' ? this.table.actor : null;
    this.table.close();
    this._endCloseUp('table');
    this.setMode('play');
    this.prizeBox.parkAgain(); // (a game's prize still in its box: on the friend now, or its picture to the places tile)
    this.audio.sfx('pop', { gain: 0.5 });
    if (back && !back.removed && !back.asleep && !this.night && this.openVisit(back, 'tap')) this.hud.openPocket('play'); // (from the close-up: back to it, its play pocket open: again, or something else, is one tap away)
  }

  /** Fingers while the binoculars are up: one slides the view, two zoom. */
  _lookPointers() {
    const ps = [...this.pointers.values()].filter((P) => P.kind === 'look');
    this.lookout.hold(ps.length); // a finger that rests on the glass holds the view still (and catches a glide)
    if (ps.length === 1) this.lookout.drag(ps[0].x - ps[0].lx, ps[0].y - ps[0].ly);
    else if (ps.length >= 2) {
      const [a, b] = ps;
      a.multi = b.multi = true; // (a pinch ends without a glide or a tap)
      const d = Math.hypot(a.x - b.x, a.y - b.y), d0 = Math.hypot(a.lx - b.lx, a.ly - b.ly);
      if (d0 > 12 && d > 12) this.lookout.zoom(d / d0);
      this.lookout.drag((a.x + b.x - a.lx - b.lx) / 2, (a.y + b.y - a.ly - b.ly) / 2);
    }
    for (const P of ps) { P.lx = P.x; P.ly = P.y; }
  }

  /**
   * A finger left the glass (#138). Hardly moved and soon up: a tap, the view turns there. Otherwise the
   * view glides on at the speed of the last moment of the slide (a finger that rested before it let go: no glide).
   */
  _lookUp(P, e) {
    if (this.mode !== 'look') return;
    if (P.multi || [...this.pointers.values()].some((Q) => Q.kind === 'look')) return; // (another finger goes on)
    this.lookout.drag(P.x - P.lx, P.y - P.ly); // (what it slid since the last frame)
    const now = e.timeStamp, L = P.look ?? [];
    if (P.moved < 16 && now - P.t0 < 700) { this.lookout.release(0, 0); this.lookout.tap(P.x, P.y); return; }
    const end = L[L.length - 1];
    let vx = 0, vy = 0;
    if (end && now - end.t < 100) {
      let s = L.find((h) => end.t - h.t <= 120) ?? end;
      if (s === end && L.length > 1) s = L[L.length - 2];
      const dt = Math.max(16, end.t - s.t);
      if (s !== end) { vx = ((end.x - s.x) / dt) * 1000; vy = ((end.y - s.y) / dt) * 1000; }
    }
    this.lookout.release(vx, vy);
  }

  // ------------------------------------------- squabbles and small ouches
  /** Two dinosaurs have a little tiff (it always ends with friends). ouch: the bump leaves a sore spot. */
  startSquabble(a, b, { ouch = false, about = null } = {}) {
    if (this.squabble || !a || !b || a === b || a.asleep || b.asleep || a.frozen || b.frozen) return null;
    this.squabble = new Squabble(this, a, b, { ouch, about });
    return this.squabble;
  }

  /** The grown-ups switched squabbles and ouches off: everybody is fine at once. */
  calmDown() {
    this.squabble?.cancel();
    for (const a of this.actors) { if (a.data.ouch) a.heal(false); }
    this.hud.refreshVisit();
  }

  _careStep(dt) {
    if (this.squabble && !this.squabble.update(dt)) this.squabble = null;
    if (this.save.settings.ouch === false || !this.director.free('care')) return; // (#64: not while nobody plays)
    this.tiffT -= dt; this.coldT -= dt; this.ouchCool -= dt;
    if (this.tiffT > 0 && this.coldT > 0) return;
    const sore = this.actors.some((a) => a.data.ouch);
    const free = this.actors.filter((a) => !a.busy && !a.removed && !a.growing && !a.data.ouch && ['idle', 'walk', 'sit'].includes(a.state));
    if (this.tiffT <= 0) {
      this.tiffT = 20 / this.careK; // nobody free just now: try again soon
      if (!this.squabble && !this.together.on && free.length >= 2 && this.wishes.asked < this.wishes.max) {
        const a = pick(free);
        const b = free.filter((o) => o !== a).reduce((m, o) => (a.distTo(o.pos) < a.distTo(m.pos) ? o : m));
        // mostly about something: two that eat the same thing, and one snack drops between them
        const both = a.spec.likes.filter((f) => b.spec.likes.includes(f));
        const about = both.length && this.opened('food') && Math.random() < 0.65 ? pick(both) : null;
        if (this.startSquabble(a, b, { ouch: !about && !sore && this.ouchCool <= 0 && Math.random() < 0.5, about })) this.tiffT = rand(210, 330) / this.careK;
      }
    }
    if (this.coldT <= 0) {
      this.coldT = 30 / this.careK;
      // the sniffles: also for a park with one dinosaur (but not in a child's very first minutes)
      if (!sore && !this.squabble && !this.together.on && this.ouchCool <= 0 && this.save.rewards >= 1 && free.length && this.wishes.asked < this.wishes.max && pick(free).hurt('cold')) this.coldT = rand(540, 840) / this.careK;
    }
  }

  // ----------------------------------------------------------------- input
  _ray(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    _ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(_ndc, this.camera);
    return this.raycaster.ray;
  }

  _ground(ray, inside = true) {
    if (ray.direction.y > -0.02) return null;
    const tt = -ray.origin.y / ray.direction.y;
    const p = ray.origin.clone().addScaledVector(ray.direction, tt);
    return inside ? this.world.clamp(p, 0.4) : p;
  }

  /** The dinosaur under a ray (and in this.pickPart which part of it: 0 hips, 1 chest, 2 head). */
  _pickActor(ray, list = this.actors) {
    let best = null, bt = Infinity;
    // (a ball is at least 22 px across the screen's height each way: on a phone the dinosaurs are drawn small, the finger is not, #70)
    const perPx = (2 * Math.tan((this.camera.fov * Math.PI) / 360)) / (window.innerHeight || 1);
    for (const a of list) {
      const spheres = a.model.hitSpheres();
      for (let i = 0; i < spheres.length; i++) {
        const s = spheres[i];
        _v.set(s.x, s.y, s.z).sub(ray.origin);
        const tt = _v.dot(ray.direction);
        if (tt < 0) continue;
        const d2 = _v.lengthSq() - tt * tt, r = Math.max(s.r * 1.15 + 0.12, 22 * perPx * tt);
        if (d2 < r * r && tt < bt) { bt = tt; best = a; this.pickPart = i; }
      }
    }
    this.pickDist = bt;
    return best;
  }

  /** The public names of the two above, for a game played in the park (hide and seek): the ground under a ray, the dinosaur under it. */
  groundAt(ray, inside = true) { return this._ground(ray, inside); }
  pickActor(ray, list = this.actors) { return this._pickActor(ray, list); }

  _bindInput() {
    const el = this.canvas;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      // keep getting this finger's (or the mouse's) moves when it slides over the buttons
      try { el.setPointerCapture(e.pointerId); } catch { /* not supported: fine */ }
      this._down(e);
    });
    el.addEventListener('pointermove', (e) => {
      const P = this.pointers.get(e.pointerId);
      if (!P) return;
      P.moved += Math.hypot(e.clientX - P.x, e.clientY - P.y);
      P.x = e.clientX; P.y = e.clientY;
      if (P.hist) { P.hist.push({ x: P.x, y: P.y, t: performance.now() }); if (P.hist.length > 12) P.hist.shift(); } // a flick (#50)
      if (P.look) { P.look.push({ x: P.x, y: P.y, t: e.timeStamp }); if (P.look.length > 10) P.look.shift(); } // the binoculars' flick (#138; the input's own time, not the frame's)
      if (P.path && P.path.length < 120) P.path.push({ x: P.x, y: P.y });
    });
    const up = (e) => this._up(e);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    // mouse wheel / trackpad pinch: zoom towards the pointer
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.mode === 'look') { this.lookout.zoom(Math.exp(-THREE.MathUtils.clamp(e.deltaY, -120, 120) * (e.ctrlKey ? 0.012 : 0.0025))); return; }
      if (!this._canZoom()) return;
      const f = Math.exp(-THREE.MathUtils.clamp(e.deltaY, -120, 120) * (e.ctrlKey ? 0.012 : 0.0022));
      this.world.zoomBy(f, this._ground(this._ray(e.clientX, e.clientY)));
      this._zoomTouched();
    }, { passive: false });
  }

  _canZoom() { return this.started && this.mode === 'play' && !this.rewards.active && !this.growShow && !this.world.camFocus; }
  _zoomTouched() { this.zoomFollow = null; this.zoomIdle = 0; }

  /**
   * Two fingers: pinch to zoom, drag to slide the view. It only starts once the fingers
   * really move apart / together (two hands patting dinosaurs are not a pinch).
   */
  _pinch() {
    if (this.pointers.size !== 2 || !this._canZoom()) { this.pinch = null; return; }
    const [a, b] = [...this.pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    let S = this.pinch;
    if (!S || S.a !== a || S.b !== b) { this.pinch = { a, b, d0: d, mx0: mx, my0: my, d, mx, my, on: false }; return; }
    if (!S.on) {
      const spread = Math.abs(d - S.d0), slide = Math.hypot(mx - S.mx0, my - S.my0);
      if (spread > 26 || (slide > 40 && spread < 16 && this.world.zoom > 1.05)) {
        S.on = true; S.d = d; S.mx = mx; S.my = my;
        a.kind = b.kind = 'pinch'; // these two fingers no longer pet, tap or lead anybody
        for (const o of this.actors) if (o.state === 'follow') o.followT = 0;
      }
      return;
    }
    const before = this._ground(this._ray(S.mx, S.my), false), now = this._ground(this._ray(mx, my), false);
    if (before && now) this.world.panBy(before.x - now.x, before.z - now.z);
    if (S.d > 1 && d > 1) this.world.zoomBy(d / S.d, now);
    S.d = d; S.mx = mx; S.my = my;
    this._zoomTouched();
  }

  /** While zoomed in, keep somebody in the picture: the one touched last, else whoever is nearest. */
  _zoomFollowStep(dt) {
    const W = this.world;
    if (W.zoom <= 1.1 || W.camFocus || this.mode !== 'play') { W.zoomLookY = null; return; }
    this.zoomIdle = (this.zoomIdle ?? 99) + dt;
    let a = this.zoomFollow;
    if (a?.removed) a = this.zoomFollow = null;
    if (!a) {
      if (this.zoomIdle < 4) return; // the fingers chose this view: leave it alone for a moment
      let near = null, nd = 1e9;
      for (const o of this.actors) {
        const p = o.centre(_v).project(this.camera);
        if (Math.abs(p.x) < 0.85 && Math.abs(p.y) < 0.8) return; // somebody is in view: fine
        const d = Math.hypot(o.pos.x - W.camLook.x - W.pan.x, o.pos.z - W.camLook.z - W.pan.z);
        if (d < nd) { nd = d; near = o; }
      }
      if (!near) return;
      a = this.zoomFollow = near;
    }
    W.zoomLookY = a.model.dims.height * a.model.scale * 0.5;
    W.panToward(a.pos, dt);
  }

  _down(e) {
    this._visitDue = null; // (a finger going down after a double tap: a third tap, or a hand drumming on: no close-up, #100)
    if (!this.started) return;
    this.audio.unlock();
    const ray = this._ray(e.clientX, e.clientY);
    if (this.rewards.active) { this.rewards.pointer(ray); return; }
    if (this.mode === 'intro') return;
    if (this.mode === 'table') { this.table.tapScene(this._pickActor(ray)); return; } // (the games table takes its own fingers: scenes/table.js; a tap on its dinosaur is a hello)
    if (this.parkGame) { this.parkGame.tap(ray, e.clientX, e.clientY); return; } // (a lab game in the park takes the fingers: scenes/games/hide.js; it is set exactly while its mode, 'hide', is)
    // a thought bubble is drawn in front of everything: a tap on it is "show me" (#134): the pocket that helps opens with
    // the thing ringed (Wishes.showMe). With food in his hand, a tap on a hungry one's bubble gives it to that one.
    const bub = this.mode === 'play' && !(this.present && this._onPresent(ray)) ? this.fx.bubbleAt(e.clientX, e.clientY) : null;
    if (bub && this.wishes.of(bub.actor)) {
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, t: 0, moved: 0, kind: 'bubble', down: performance.now() });
      if (this.held && this.wishes.of(bub.actor).kind === 'food') this.give(this.held.id, bub.actor); else this.wishes.showMe(bub.actor);
      return;
    }
    if (this.mode === 'play' && (this.hud.open || this.hud.calling) && !this.held) this.hud.foldPocket(); // a touch on the park folds the open pocket (#52), and the whistle's faces
    // a gift box waiting is the thing to do: a touch on it opens it, whatever lies or floats in front of it (a soap bubble, #150)
    if (this.mode === 'play' && this.present && !this.held && this._onPresent(ray)) { this.openPresent(); return; }
    const P = { x: e.clientX, y: e.clientY, t: 0, moved: 0, kind: null, actor: null, petted: false, rippleT: 0, down: performance.now() };
    this.pointers.set(e.pointerId, P);
    if (this.mode === 'visit') { P.path = [{ x: P.x, y: P.y }]; P.t0 = performance.now(); } // a loop or a stroke down can ask for a trick (#46)
    if (this.mode === 'look') { P.kind = 'look'; P.lx = P.x; P.ly = P.y; P.t0 = e.timeStamp; P.look = [{ x: P.x, y: P.y, t: e.timeStamp }]; return; }

    // something is in the child's hand: this touch says who (or where) it is for
    // a touch on the drooping flowers themselves waters them too (nothing to get wrong: #52)
    if (this.mode === 'play' && !this.held && this.garden.hits(ray) && !this._pickActor(ray) && !this.items.pick(ray)) { P.kind = 'gave'; this.waterHere(); return; }
    if (this.mode === 'play' && this.held) {
      const id = this.held.id, a = this._pickActor(ray);
      if (a) { P.kind = 'gave'; this.give(id, a); return; }
      if (this._ground(ray)) { P.kind = 'gave'; this._clearHeld(); this.useItem(id, e.clientX, e.clientY); return; }
    }
    if (this.mode === 'play') {
      let it = this.items.pick(ray);
      const bather = this._pickActor(ray); // (the Ankylosaurus in its sand bath is part of the sandpit: a tap on it throws sand, and it wiggles)
      if (bather?.dig?.bath && bather.state === 'dig' && bather.toy?.type === 'sandpit' && !bather.toy.gone) it = { kind: 'sandpit', item: bather.toy, t: this.pickDist };
      if (bather?.state === 'pit' && bather.toy?.type === 'ballpit' && !bather.toy.gone) it = { kind: 'ballpit', item: bather.toy, t: this.pickDist }; // (the one in the ball pit is part of it: a tap tickles it, balls fly)
      // (a big toy is no shield: a dinosaur in front of the drum, or standing on the flat kite or rope, takes the touch, review of #110)
      const flat = { kite: 0.5, tugrope: 0.5, hulahoop: 0.5, sprinkler: 0, drum: 0, bigball: 0, sandpit: 0.5, seesaw: 0, trampoline: 0, bowling: 0, ballpit: 0.5 }[it?.kind]; // (the seesaw: a tap on a rider is the rider's, a big push) // (how far behind a flat toy a dinosaur may stand and still take the touch)
      if (flat != null && !((bather?.dig?.bath || bather?.state === 'pit') && it.item === bather.toy) && this._pickActor(ray) && this.pickDist < it.t + flat) it = null;
      // a small thing lying at a dinosaur's feet (the ball, food, a pile …) is picked generously, but a finger on the dinosaur's
      // body is for the dinosaur: the thing takes it only when the finger is on the thing itself (a critic saw a "stroke me"
      // baby that could not be stroked: every touch threw the ball at its feet; #130 review)
      const own = { ball: BALL_R * 1.6, frisbee: 0.36, stick: 0.36, food: 0.3, poop: 0.32 }[it?.kind];
      if (own && this._pickActor(ray) && ray.distanceToPoint(_w.copy(it.item.pos).setY(Math.max(it.item.pos.y, 0.12))) > own) it = null;
      if (it) {
        P.kind = 'item';
        if (CARRY_TOYS.includes(it.kind)) { P.kind = 'toy'; P.toy = it.item; } // (a finger that moves on carries it, like a decoration: #127)
        else if (TIDY_TOYS.includes(it.kind) && !this.items.playing(it.item)) { P.kind = 'toy'; P.toy = it.item; } // (the kite, the rope lying unused: carried to the toy box to tidy up)
        if (it.kind === 'bubble') it.item.pop();
        else if (it.kind === 'poop') this.items.scoopPoop(it.item); // cleaned up: the shovel takes it to the flower row (Items.scoopPoop counts it for the hand)
        else if (it.kind === 'food' && !it.item.wanted()) { it.item.takeAway(); this.audio.sfx('pop', { gain: 0.5 }); } // nobody here (awake) eats it: a touch tidies it away, a bird takes it (#155; during a "no" it comes once the "no" is over)
        else if (it.kind === 'food') { // picked up again: back in the hand, for somebody else
          const id = it.item.type;
          this.fx.puff(it.item.pos.clone().setY(0.2), 3, 0xffffff, 0.4);
          it.item.consume();
          this.held = { id, t: 0 }; this.hud.setHeld(id);
          this.audio.sfx('pop', { gain: 0.7 });
        }
        else if (it.kind === 'stick') { this.together.end('toy'); this.items.spawnStick(); this.audio.sfx('whoosh'); } // throw it again (a game makes way: somebody runs for it)
        else if (it.kind === 'ball' || it.kind === 'frisbee') this._startFlick(P, it.kind); // thrown when the finger lets go (#50, #107)
        else if (it.kind === 'bigball') this._startFlick(P, 'bigball'); // pushed when the finger lets go: the way it went (a tap: a short push)
        else if (it.kind === 'sandpit') { this.wishes.brought('sandpit'); this.items.tapSand(it.item, this._ground(ray)); } // sand flies, something turns up, somebody comes to dig
        else if (it.kind === 'drum') { this.wishes.brought('drum'); this.items.drumBeat(it.item); } // a beat, and they dance (#107)
        else if (it.kind === 'trampoline') this.items.tapTramp(it.item); // the mat dips with a boing (#127)
        else if (it.kind === 'sprinkler') { this.together.end('toy'); this.wishes.brought('sprinkler'); this.items.tapSprinkler(it.item); } // it sprays round, and they run through (world/gifttoys.js)
        else if (it.kind === 'hulahoop') { this.together.end('toy'); this.wishes.brought('hulahoop'); this.items.tapHoop(it.item); } // somebody comes to spin it; nobody free: it spins by itself
        else if (it.kind === 'bowling') { this.together.end('toy'); this.wishes.brought('bowling'); this.items.tapPins(it.item, this._ground(ray)); } // somebody knocks them flying; nobody free: the pin falls by itself (world/gifttoys2.js)
        else if (it.kind === 'ballpit') { this.together.end('toy'); this.wishes.brought('ballpit'); this.items.tapPit(it.item, this._ground(ray)); } // balls fly up, and a little one dives in
        else if (it.kind === 'seesaw') { // ridden: his push; else they come to ride it (a game of their own makes way)
          const tg = this.together.game;
          if (!(tg && !tg.done && tg.ss === it.item)) this.together.end('toy');
          this.wishes.brought('seesaw'); this.items.tapSeesaw(it.item, this._ground(ray));
        }
        else if (it.kind === 'kite') { this.together.end('toy'); this.wishes.brought('kite'); this.items.tapKite(it.item); } // somebody runs with it; in the air a roll (#107)
        else if (it.kind === 'tugrope') { // in a tug of war a tap on the middle knot joins it (a heave for the one being pulled); lying, they come and play
          const tg = this.together.game, g = it.item.user ?? (tg && !tg.done && tg.rope === it.item ? tg : null); // (in the happy ending the rope is already let go)
          if (g && !g.done && g === tg) g.touched(g.beat === 'end' ? g.A : g.s > 0 ? g.A : g.B, 'tap'); // (the ending: hearts, never cut off)
          else if (!g) { this.together.end('toy'); this.items.tapRope(it.item); }
        }
        return;
      }
      if (this.present && this._onPresent(ray)) { this.openPresent(); return; }
    }
    // catch: a touch beside the dinosaur throws (#45); a swipe that starts on the ball throws it into the park (#50, #68);
    // a touch on the dinosaur is always a stroke, also where it and the ball overlap (a tap on it throws, Visit.tap)
    // (… except on the ball itself: it is drawn in front, and in a tight close-up there may be no spot beside the dinosaur for it)
    if (this.mode === 'visit' && this.visit.ball?.phase === 'hand' && (this._onBallDisc(P) || this._pickActor(ray) !== this.visit.actor)) { this._startFlick(P, 'vball'); P.onBall = this._nearBall(P); return; }
    if (this.mode === 'visit' && this.visit.wash && !this._pickActor(ray)) { this.visit.scrub(); return; } // the sponge: a touch anywhere scrubs (#9)
    const a = this._pickActor(ray);
    if (a) {
      P.kind = 'dino'; P.actor = a; P.part = this.pickPart;
      // it answers the finger at once (#131): the happy squint; in the park it also stops and turns to him (#132)
      if (this.mode === 'play') a.touchDown(); else if (a === this.visit.actor && !a.emote) a.feelT = 0.5;
      return;
    }
    if (this.mode === 'visit' && this.visit.actor && !this.visit.actor.emote) this.visit.actor.play('peek'); // "what is over there?"
    if (this.mode !== 'play') return;
    const vis = this.visitors.pick(ray); // a visitor on the perch or in the pond: a flap, a peekaboo (it pays nothing, like any scenery)
    if (vis) { P.kind = 'visitor'; this.visitors.tap(vis); return; }
    const dc = this.decor.pick(ray);
    if (dc) { P.kind = 'decor'; P.decor = dc; this.decor.poke(dc, ray); return; } // (the ray: the stepping stones sing the stone under the finger)
    const g = this._ground(ray);
    if (g) {
      P.kind = 'ground'; P.point = g;
      this.fx.ripple(g);
      this.audio.sfx('tap');
      // the closest dinosaur that has nothing better to do comes to look
      let best = null, bd = 1e9;
      for (const o of this.actors) { if (o.busy || o.asleep || o.underFinger) continue; const d = o.distTo(g); if (d < bd) { bd = d; best = o; } } // (one under another finger stays: #132)
      if (best) {
        best.lookTarget = g; best.lookTime = 2;
        best.goTo(g, { arrive: best.reach + 0.3, then: () => { best.faceCamera(); best.play('peek'); best.setState('idle'); best.idleFor = 1.8; } });
      }
    }
  }

  /** Does this ray touch the gift box waiting in the park? */
  _onPresent(ray) { return !!this.present && ray.distanceSqToPoint(_v.copy(this.present.pos).setY(0.5)) < 0.9 * 0.9; }

  _up(e) {
    const P = this.pointers.get(e.pointerId);
    if (!P) return;
    this.pointers.delete(e.pointerId);
    if (P.kind === 'decor' && P.dragging) { // a decoration was carried: put it down (or tidy it away)
      this.decor.release(P.decor);
      this.hud.setCarrying(false);
      this._decorChanged();
      return;
    }
    if (P.kind === 'toy' && P.dragging) { this.items.releaseToy(P.toy); this.hud.setCarrying(false); return; } // a toy was carried: the same (#127)
    if (P.kind === 'look') { this._lookUp(P, e); return; }
    if (P.kind === 'ball' || P.kind === 'vball' || P.kind === 'frisbee' || P.kind === 'bigball') { this._flick(P); return; }
    if (this.mode === 'visit' && this._trickGesture(P)) return;
    if (P.kind !== 'dino' || !P.actor || P.actor.removed) return;
    const a = P.actor;
    if (this.mode === 'visit') {
      if (a === this.visit.actor) { if (!P.petted) this.visit.tap(P.part); }
      else if (!a.asleep && !P.petted) { // another one: a little wave back (only the faces switch who is in the close-up, #99)
        this.audio.sfx('pop', { gain: 0.4 });
        a.lookTarget = this.camera.position; a.lookTime = 1.5;
        if (!a.emote && a.state !== 'walk' && a.state !== 'called') a.play('wave'); // (not on its way out of the picture: an emote stops the walk, and taps would keep it in the picture)
      }
      return;
    }
    if ((a.data.ouch || ['wash', 'teeth', 'trick', 'outfit'].includes(this.wishes.of(a)?.kind)) && !a.asleep && !a.script && !P.petted) { // "it hurts!" (or "wash me!", "brush my teeth", a trick, a hat: #135) → straight to the close-up, where that is
      this.select(a, true);
      this.audio.sfx('pop', { gain: 0.5 });
      if (this.mode !== 'visit') this.hud._cat('visit', 'tap');
      if (this.mode === 'visit') return;
    }
    // a second tap on the same dinosaur soon after: its close-up (#93; an extra way in, the door stays; once the door has come)
    // A double tap opens its close-up, but only a deliberate one (#100): the first tap comes after a calm moment (no tap
    // on it in the 600 ms before) and no third tap follows within 300 ms. So tap-tap-tap, which a toddler does a lot,
    // stays a row of hellos. (Only a finger that went down after the first one lifted: two fingers or a flat hand
    // on it are one pat, not a double tap, #98.)
    const now = performance.now(), last = this._dinoTap;
    const calm = !(last?.a === a && now - last.t < 600);
    this._dinoTap = P.petted ? null : { a, t: now, calm };
    if (!this._visitDue && !P.petted && last?.a === a && last.calm && now - last.t < 450 && P.down > last.t && this.save.open.visit && !a.asleep && (!a.script || a.script.soft)) { // (a game is soft: a double tap on a player opens its close-up too)
      this._visitDue = { a, at: now + 400 }; // (opened in step(), on the clock: game time crawls on a slow device. Any finger that goes down meanwhile calls it off: _down)
      this._dinoTap.calm = false;
    }
    // a tap right after another touch on it (or on one that wishes for a cuddle) is a pat: petting, not a new hello (#131)
    if (!P.petted) { if (this.wishes.of(a)?.kind === 'cuddle' || now - (a.touchedAt ?? -1e9) < PAT_WINDOW) a.pat(); else a.tap(); this.audio.sfx('pop', { gain: 0.5 }); }
    a.touchedAt = now;
    this.select(a, true);
  }

  /** Tricks by gesture, for a child who discovers them (#46): a circle drawn anywhere is a spin,
   *  a quick stroke down over the dinosaur is a sit. The pictures in the play row always work
   *  (speak has no gesture: a stroke up from the chest to the head is petting – review of #71). */
  _trickGesture(P) {
    const v = this.visit, path = P.path;
    if (!v.actor || !path || path.length < 4 || v.ball || v.brush || v.wash || v.food || v.cure || v.trickNow) return false;
    const secs = (performance.now() - P.t0) / 1000; // (wall-clock: a slow frame rate must not stretch the gesture)
    const H = window.innerHeight || 1, step = 0.025 * H;
    const pts = [path[0]]; // evenly spaced points: a shaky finger does not add turning
    for (const p of path) { const q = pts[pts.length - 1]; if (Math.hypot(p.x - q.x, p.y - q.y) > step) pts.push(p); }
    let turn = 0, len = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, prev = null;
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i].x - pts[i - 1].x, dy = pts[i].y - pts[i - 1].y, ang = Math.atan2(dy, dx);
      len += Math.hypot(dx, dy);
      if (prev !== null) { let d = ang - prev; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; turn += d; }
      prev = ang;
    }
    for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    // a loop: turned most of the way round, big enough not to be a small rub in circles
    // (not from the dinosaur itself: stroking it in circles is petting – review, December 2026)
    const onIt = P.kind === 'dino' && P.actor === v.actor;
    if (!onIt && Math.abs(turn) > 5 && len > 0.3 * H && x1 - x0 > 0.1 * H && y1 - y0 > 0.1 * H) return v.trick('spin');
    const a = path[0], b = path[path.length - 1], dy = b.y - a.y;
    if (P.kind === 'dino' && P.actor === v.actor && dy > 0.18 * H && Math.abs(b.x - a.x) < 0.6 * dy && len < 1.4 * dy && secs < 1.2) return v.trick('sit');
    return false;
  }

  // ------------------------------------------------------------ throwing the ball (#50)
  /** Is this touch on (or near) the catch ball in the hand? (It may be drawn over the dinosaur.) */
  _nearBall(P) {
    const m = this.visit.ball?.mesh;
    if (!m) return false;
    const p = _v.copy(m.position).project(this.camera), H = window.innerHeight || 1;
    return Math.hypot((p.x * 0.5 + 0.5) * window.innerWidth - P.x, (-p.y * 0.5 + 0.5) * H - P.y) < 0.14 * H;
  }

  /** Is this touch on the ball in the hand as it is drawn (its own disc, at least 24 px across each way)? */
  _onBallDisc(P) {
    const m = this.visit.ball?.mesh;
    if (!m) return false;
    const cam = this.camera, H = window.innerHeight || 1, p = _v.copy(m.position).project(cam);
    const r = Math.max(24, (BALL_R / (2 * Math.tan((cam.fov * Math.PI) / 360) * cam.position.distanceTo(m.position))) * H * 1.1);
    return Math.hypot((p.x * 0.5 + 0.5) * window.innerWidth - P.x, (-p.y * 0.5 + 0.5) * H - P.y) < r;
  }

  _startFlick(P, kind) { P.kind = kind; P.x0 = P.x; P.y0 = P.y; P.hist = [{ x: P.x, y: P.y, t: performance.now() }]; }

  /**
   * The finger that held the ball let go. The ball goes the way the finger went, further for a
   * faster flick; a tap (no flick at all) is a short throw away into the park. Every throw is
   * fetched, so there is nothing to get right. In a close-up a tap or a wobble is catch; a swipe,
   * any way and any length, throws it into the park: the close-up ends and that dinosaur runs after it (#68).
   */
  _flick(P) {
    const H = window.innerHeight || 1, now = performance.now(), hist = P.hist ?? [];
    const s = hist.find((h) => now - h.t <= 140) ?? hist[hist.length - 1] ?? { x: P.x, y: P.y, t: now };
    const dt = Math.max(0.03, (now - s.t) / 1000);
    const v = Math.hypot(P.x - s.x, P.y - s.y) / dt / H; // screens a second, at the end of the flick
    let sx = (P.x - P.x0) / H, sy = (P.y - P.y0) / H; // the whole flick
    const len = Math.hypot(sx, sy);
    // (a long swipe counts as much as a fast one: a small child drags slowly, and that is a big throw too)
    const power = Math.max(v, len * 3.5);
    if (P.kind === 'vball') {
      // (#68: any way, from the ball itself, a real swipe: 0.15 of the shorter side of the screen, or half that and fast;
      // before, only a quarter-screen flick up the screen threw, which a small child hardly ever made)
      const m = Math.min(window.innerWidth || H, H) / H;
      if (P.onBall && (len > 0.15 * m || (len > 0.08 * m && v > 1.5)) && this.throwFromCloseUp(sx, sy, power)) return;
      this.visit.toss();
      return;
    }
    if (len < 0.03) { sx = rand(-0.3, 0.3); sy = -1; } // a tap: away into the park
    const [dx, dz] = this._screenToGround(sx, sy);
    if (P.kind === 'bigball') { this.items.flickBigBall(dx, dz, clamp(0.3 + 0.3 * power, 0.3, 1.05)); return; } // (its own boing)
    if (P.kind === 'frisbee') { if (this.items.flickFrisbee(dx, dz, clamp(0.3 + 0.3 * power, 0.3, 1.05))) this.audio.sfx('whoosh'); return; } // (#107)
    const [speed, up] = this._throwSpeed(clamp(0.3 + 0.3 * power, 0.3, 1.05));
    if (this.items.throwBall(dx, dz, speed, up)) this.audio.sfx('whoosh');
  }

  /**
   * How hard to throw for the ball to fly and roll this share of the park's depth (a small park
   * gets a gentle throw that can be watched rolling, a big one a long throw): about 0.45 s in the
   * air and the rest rolled.
   */
  _throwSpeed(share) {
    // it flies and then rolls: about v · (air time + 1 / friction) with up = 2.6 + 0.2 v (gravity 13), so the distance is
    // (0.4 + 1 / THROWN_FRICTION) v + 0.031 v²: solved for v (review: with a fixed minimum speed even a tap reached the back edge)
    const dist = 2 * this.world.bounds.rz * share, a = 0.2 * 2 / 13, b = 2.6 * 2 / 13 + 1 / THROWN_FRICTION;
    const speed = clamp((-b + Math.sqrt(b * b + 4 * a * dist)) / (2 * a), 1, 15);
    return [speed, 2.6 + speed * 0.2];
  }

  /** A flick on the screen as a way across the ground: right is right, up the screen is away. */
  _screenToGround(sx, sy) {
    const f = this.camera.getWorldDirection(_v); f.y = 0; f.normalize();
    const dx = -f.z * sx + f.x * -sy, dz = f.x * sx + f.z * -sy, n = Math.hypot(dx, dz) || 1;
    return [dx / n, dz / n];
  }

  /**
   * A swipe with the ball in the close-up (from the hand, or the ball picture dragged out of the
   * play row): the close-up ends and its dinosaur runs after the ball in the park (#68). Whichever
   * way the swipe went, the ball goes away from the child, into the park (a swipe down is still
   * a throw, not nothing); it flies high, so it is still in the air when the camera has pulled back.
   */
  throwFromCloseUp(sx, sy, v) {
    // (not for a sore one: its plaster is here, and catch is refused too; not while it eats or takes its medicine)
    const V = this.visit;
    if (this.mode !== 'visit' || !V.actor || V.actor.data.ouch || V.food || V.cure || V._ballBusy()) return false;
    this._throwFromCloseUp(sx, sy, v);
    return true;
  }

  _throwFromCloseUp(sx, sy, v) {
    const a = this.visit.actor;
    sy = -Math.max(Math.abs(sy), 0.5 * Math.abs(sx), 0.02);
    this.visit._dropBall(false);
    this.hud.closeTray();
    if (this.mode !== 'play' || a.removed) return;
    // the park's ball starts where the close-up ball was: between the dinosaur and the camera
    const t = _v.copy(this.camera.position).sub(a.pos).setY(0).normalize();
    const p = this.world.clamp(a.pos.clone().addScaledVector(t, a.reach + 1), 0.8);
    const b = this.items.spawnBall(p);
    b.pos.set(p.x, 1.2, p.z); b.vel.set(0, 0, 0);
    const [dx, dz] = this._screenToGround(sx, sy);
    const [speed, up] = this._throwSpeed(clamp(0.6 + 0.2 * v, 0.6, 1.05));
    this.items.throwBall(dx, dz, speed * 0.85, up * 1.35, a); // (higher and a little slower: it lands about as far, and can be seen flying)
    this.audio.sfx('whoosh');
  }

  /**
   * Is this finger on a dinosaur stroking it (not a tap)? It moved a little, or stayed a moment: game time or the
   * wall clock, whichever is first (a slow tablet runs the game clock slow, and the stroke began late there, #131).
   */
  _stroking(P) { return P.moved > 16 || P.t > 0.3 || performance.now() - P.down > 250; }

  _pointers(dt) {
    if (this.mode === 'look') { this._lookPointers(); return; }
    this._pinch();
    for (const P of this.pointers.values()) {
      P.t += dt;
      if (P.kind === 'dino' && this.mode === 'visit') {
        if (this._stroking(P)) {
          const a = this._pickActor(this._ray(P.x, P.y));
          if (a && a === this.visit.actor) { this.visit.rubbing(this.pickPart, dt); P.petted = true; }
        }
      } else if (P.kind === 'dino' && this.mode === 'play') {
        if (!P.actor.removed) P.actor.holdStill(); // a finger on it: it stays put (#132)
        if (this._stroking(P)) {
          const a = this._pickActor(this._ray(P.x, P.y));
          if (a && a !== P.actor) { P.actor = a; a.touchDown(); } // slid over to a friend
          if (a) { a.pet(dt); P.petted = true; }
        }
      } else if (P.kind === 'decor' && this.mode === 'play') {
        // a finger that moves with a decoration under it carries it along; over the toy box it is put away
        if (!P.dragging && P.moved > 20 && this.decor.list.includes(P.decor) && this.decor.grab(P.decor)) { P.dragging = true; this.hud.setCarrying(true); }
        if (P.dragging) {
          const g = this._ground(this._ray(P.x, P.y), false);
          const away = P.y > window.innerHeight - this.hud.bottomInset;
          if (g) this.decor.carry(P.decor, g, away); else P.decor.away = away;
          this.hud.setCarrying(true, away);
        }
      } else if (P.kind === 'toy') {
        // a big toy that stands in the park is carried the same way, and put away over the toy box (#127)
        if (P.toy.gone) { if (P.dragging) { P.dragging = false; this.hud.setCarrying(false); } continue; } // (the night or a trip took it)
        if (this.mode !== 'play') continue;
        if (!P.dragging && P.moved > 20 && this.items.grabToy(P.toy)) { P.dragging = true; this.hud.setCarrying(true); }
        if (P.dragging) {
          const away = P.y > window.innerHeight - this.hud.bottomInset;
          this.items.carryToy(P.toy, this._ground(this._ray(P.x, P.y), false), away);
          this.hud.setCarrying(true, away);
        }
      } else if (P.kind === 'ground' && P.t > 0.25) {
        const g = this._ground(this._ray(P.x, P.y));
        if (!g) continue;
        P.point = g;
        P.rippleT -= dt;
        if (P.rippleT < 0) { P.rippleT = 0.45; this.fx.ripple(g, 0xffffff, 1.2); }
        for (const a of this.actors) a.follow(g);
      }
    }
  }

  // ------------------------------------------------------------------ loop
  frame(now) {
    // (never below 0: the frame's time can be from before `last` – set at start-up or on coming back
    // to the tab, after a long task – and one step backwards in time blew the camera up to 1e147,
    // then NaN for a few seconds; seen in the smoke test, review of #74)
    const raw = Math.max(0, Math.min(0.25, (now - this.last) / 1000));
    this.last = now;
    if (this.turned) return; // (a phone held upright: the park waits behind the "turn me" picture, #84)
    let dt = Math.min(0.05, raw), n = this.fast;
    // ?fixed=1 (tests, #60): the same game time as above, but in steps of exactly 1/60 s (as many as the frame's time holds)
    if (this.fixed) { this._acc = (this._acc ?? 0) + dt; const k = Math.max(1, Math.floor(this._acc * 60 + 1e-6)); this._acc = Math.max(-1 / 60, this._acc - k / 60); dt = 1 / 60; n = k * this.fast; } // (at least one step a frame: a test that waits a frame for the game to read a touch)
    // ?fast=N runs N simulation steps per drawn frame (for slow headless test machines)
    if (!this._advancing && !this.timeHeld && n > 0) { // (a test's advanceUntil steps the game itself meanwhile; ?hold=1: only it does)
      for (let i = 0; i < n; i++) this.step(dt);
      this.hud.update(dt * n); // (once per drawn frame, not per step: it writes the page, #79)
    }
    this._watchView(raw);
    this.renderer.render(this.scene, this.camera);

    // adaptive quality: keep it smooth on older tablets (not measured in a rain shower: a quarter of a
    // minute of rain must not make the rest of the day less sharp, review of #74)
    if (this.weather.shower) { this.frameAcc = 0; this.frameN = 0; }
    else if (!this.qualityLock && this.started && !document.hidden) {
      this.frameAcc += raw; this.frameN++;
      if (this.frameN >= 120) {
        const avg = this.frameAcc / this.frameN;
        this.frameAcc = 0; this.frameN = 0;
        if (avg > 1 / 40) this._lowerQuality();
      }
    }
  }

  /**
   * Tests only (#60): step the game until cond() is true or maxSeconds of game time have passed,
   * without waiting for drawn frames (as tools/pace.mjs does), then draw once. The HUD is updated
   * as by a frame of 8 steps. Frames are still drawn now and then (every 8 steps at first, then
   * twice as many each time, up to 256): the page's animations and timers run on the wall clock.
   * While one of those holds up the game (a star or a present in flight, a trip's iris, a double tap's wait) it
   * goes at a frame's pace. With ?fixed=1 every step is 1/60 s. Resolves to true or false.
   */
  async advanceUntil(cond, maxSeconds) {
    if (this._advancing) throw new Error('advanceUntil: already advancing');
    const dt = this.fixed ? 1 / 60 : 0.05, HUD = 8;
    const frame = () => new Promise((r) => { requestAnimationFrame(() => r()); setTimeout(r, 100); }); // (a hidden tab draws no frames)
    const wall = () => this.presentFlying || (this.travelling && !this.fixed) || !!this._visitDue || !!this.hud.layer?.querySelector('.fly'); // (the iris of a trip is a page animation too; with ?fixed=1 it is on the game's clock, hud.iris)
    this._advancing = true;
    try {
      let n = 0, t = 0, chunk = 8, next = 8, ok = false;
      for (;;) {
        if ((ok = !!cond()) || t >= maxSeconds) break;
        this.step(dt); t += dt; n++;
        if (n % HUD === 0) this.hud.update(dt * HUD);
        if (n >= next) { await frame(); chunk = wall() ? 8 : Math.min(256, chunk * 2); next = n + chunk; }
      }
      if (n % HUD) this.hud.update(dt * (n % HUD));
      this.renderer.render(this.scene, this.camera); // (and the camera's matrices are those of this moment)
      return ok;
    } finally { this._advancing = false; }
  }

  /** Advance the simulation by dt seconds. */
  step(dt) {
    this.time += dt;
    if (this.started) this.untouched += dt; // (game time: a hidden tab, which does not step, counts nothing)
    this.freeStarT = (this.freeStarT ?? 0) - dt * (this.careK ?? 1);

    // a dinosaur bigger in the save than he has seen it (a reload cut its growing-up show off, #40): the show comes now
    if ((this._growLookT = (this._growLookT ?? 0) - dt) <= 0) {
      this._growLookT = 1;
      for (const a of this.actors) if (!a.removed && !a.growing && stageForXp(a.data.xp) > a.stage) { a.growing = true; this.after(1.4, () => this._grow(a), a); }
    }
    // timers due in the same step fire in the order they were set (first in, first out, #79); one set
    // by a timer's own fn waits for the next step
    if (this.timers.length) {
      const due = [];
      this.timers = this.timers.filter((tm) => { tm.t -= dt; if (tm.t > 0) return true; due.push(tm); return false; });
      this._due = due;
      for (const tm of due) if (!tm.dead) tm.fn(); // (cancelled by a timer that ran before it in this step: Game.cancel)
      this._due = null;
    }

    this._pointers(dt);
    this.mic.update(dt, performance.now() < (this.audio.loudUntil ?? 0));
    this.hud.setMicLevel(this.mic.active ? this.mic.level : 0);
    this.items.early(dt); // (the seesaw rocks first: its riders are drawn in their tubs)
    for (const a of this.actors) a.update(dt);
    this._growStep(dt);
    this.learning.step(dt);
    this.items.update(dt);
    this.decor.update(dt, this.time);
    outfitGlow(this.world.night, this.time); // (the fairy lights twinkle at night)
    this.visitors.update(dt);
    this.beds.update(dt);
    this._zoomFollowStep(dt);
    this.rewards.update(dt);
    this.visit.update(dt);
    this.sights.update(dt);
    this.lookout.update(dt);
    this.table.update(dt);
    this.parkGame?.update(dt); // (a game of the games lab played in the park: hide and seek, scenes/games/hide.js)
    this._careStep(dt);
    this.together.update(dt);
    this.wishes.update(dt);
    this._babyStep(); // (after the play clock moved: wishes.update)
    this.favourites.update(dt);
    this.mud.update(dt);
    this.weather.update(dt);
    this.garden.update(dt);
    this.director.update(dt);
    if (this._visitDue && performance.now() >= this._visitDue.at) { // a double tap with no third tap after it (#100; _bindInput)
      const a = this._visitDue.a, late = performance.now() - this._visitDue.at > 3000; this._visitDue = null; // (late: the page was hidden or the phone turned upright meanwhile: not minutes later. Not tighter: a slow frame can take 0.7 s)
      if (!late && this.mode === 'play' && !this.night && !this.held && !a.removed && !a.asleep && (!a.script || a.script.soft) && this.openVisit(a)) { this._dinoTap = null; this.audio.sfx('pop'); }
    }
    if (this._whistleWait && !this.here.pending && this.director.free('whistle')) { this._whistleWait = false; this._whistleDue(); }
    if (this.arrivals.length && this.director.free('arrive')) { // one new button at a time
      this.arriveT -= dt;
      if (this.arriveT <= 0) { this.arriveT = 1.6; this.hud.arrive(this.arrivals.shift()); this.audio.sfx('heal', { gain: 0.6 }); }
    }
    if (this.held) { // food in the hand never gets stuck there
      this.held.t += dt;
      // (15 s while he is learning who gets it: a critic waited, it dropped after 6 s and he concluded "tap the food and it eats", #134)
      if (this.mode !== 'play' || this.night) this._clearHeld(); else if (this.held.t > (this.coach.learned('feed') ? 8 : 15)) this.dropHeld();
      else if (this.held && (this.held.bumpT = (this.held.bumpT ?? 1) - dt) < 0) { // the one that wants it: "me! me!", its bubble bounces
        this.held.bumpT = 1.5;
        for (const w of this.wishes.list) if (w.kind === 'food' && !w.actor.asleep) this.fx.bump(w.actor);
      }
    }
    if (this.present) {
      const P = this.present;
      P.t += dt;
      // a gift box left unopened for BOX_OPENS seconds of the park in play opens by itself (#206, the owner: "auto open if
      // unopened for 3m+"): a box that lands just before he puts the tablet down kept the dinosaurs' games back for as
      // long as he watched. Not a nest (its scene waits for him to choose an egg); never under his finger, at night, in
      // a close-up, under a page, with a pocket open, nobody watching for five minutes: the minutes count only while the
      // stage is free for it. (Not in the save: a reload, a trip or the night starts the 3 minutes again: "3m+".)
      if (P.kind !== 'egg' && P.prop.landed && this.director.free('boxopens') && (P.wait = (P.wait ?? 0) + dt) > BOX_OPENS) this.openPresent(true);
    }
    if (this.present) { // (again: a box that just opened is the scene's now, its landing and sparkle are not this block's, review of #206)
      const P = this.present;
      const was = P.prop.landed;
      animateProp(P.prop, dt, this.time);
      if (!was && P.prop.landed) { this.audio.sfx('plop'); this.fx.puff(P.pos.clone().setY(0.1), 6); this.fx.stars(P.pos.clone().setY(1), 6); P.prop.wob = 1; }
      P.sparkT -= dt;
      if (P.sparkT < 0 && P.prop.landed && !this.night) { // (there is none at night, #128: no sparkle, no hand in any case)
        P.sparkT = 2.2; P.prop.wob = 0.9;
        this.fx.sparkle(P.pos.clone().setY(0.8), 4, 0.45); this.fx.ripple(P.pos, 0xfff2a8, 2.4); // (its "tap me!" hand: ui/coach.js)
      }
    }
    this._cameraOwner();
    this.world.update(dt);
    this.fx.update(dt);

    // selection ring fades out after a while
    this.ringT -= dt;
    const ro = this.selected && !this.selected.removed ? Math.min(0.85, Math.max(0, this.ringT)) : 0;
    this.ring.material.opacity += (ro - this.ring.material.opacity) * Math.min(1, dt * 8);
    this.coach.update(dt);
    this.ring.visible = this.ring.material.opacity > 0.01;
    // a forgotten close-up goes back to the park by itself, and a forgotten pocket folds (no dead ends)
    this.idle = (this.idle ?? 0) + dt;
    if (this.mode === 'look' && this.idle > 40) this.closeLook();
    if (this.mode === 'play' && this.hud.open && this.idle > 25 && !this.held) this.hud.foldPocket();
    if (this.mode === 'visit' && this.idle > 45) this.closeVisit();

    // autosave
    this.saveT += dt;
    if ((this.dirty && this.saveT > 2) || this.saveT > 20) this.persist();
  }

  _lowerQuality() {
    if (this.pixelRatio > 1.01) {
      this.pixelRatio = Math.max(1, this.pixelRatio - 0.5);
      this.renderer.setPixelRatio(this.pixelRatio);
      this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    } else if (this.world.sun.castShadow) {
      this.world.sun.castShadow = false;
    } else if (this.pixelRatio > 0.76) {
      this.pixelRatio = 0.75;
      this.renderer.setPixelRatio(this.pixelRatio);
      this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    }
  }
}

const _v = new V3(), _w = new V3(), _side = new V3();
/** Does the walk a→b (on the ground) cross the line c→d? */
const crosses = (a, b, c, d) => {
  const side = (p, q, r) => Math.sign((q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x));
  return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
};
const _ndc = new THREE.Vector2();
