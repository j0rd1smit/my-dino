// Save game: one small JSON blob in localStorage, written after every change.
// The same blob travels between devices as a link (#s=…), QR code or file.
//
// Shape (see notes/architecture.md):
// { v, area, dinos:[{id, sp, seed, xp, area, outfit:{hat,eyes,neck}, needs:{food,fun,love}, ouch, plaster, shown?, tricks, learn, trickNew?, babyAt?}],
//   areas:{ valley:{decor:[{id, u, v}], pending:{kind, sp, id?}|null}, beach:{…}, … },
//   nextId, stars, rewards, unlocked:[ids], open:{button: true}, found:[sight ids], sights:[ids], sightAt, learn:{skill: n}, tips:{trick, photo}, night, flowers, twoBabies?, gameAt?, …,
//   settings:{lang,sound,music,voice,mic,ouch,poop,sideways}, t, w }   (w: id of the write, see storeSave)
// `area`: the place he is in. The places are areas, each with room for AREA_ROOM dinosaurs
// (notes/game-loop.md, "Areas"): a dinosaur lives in one, the decorations and a waiting present belong to one.
//
// OLD SAVES MUST KEEP WORKING. A child's park may be months old when a new
// version of the game first opens it. The rules:
//   1. Any change to the meaning of a stored value gets a new SAVE_VERSION and a
//      step in MIGRATIONS. Steps are never edited or removed afterwards.
//   2. New optional fields need no version: sanitize() fills in their default.
//   3. Before migrating, the untouched old save is copied to a backup slot.
//   4. tools/save-compat.mjs loads a saved example of every past version
//      (tools/fixtures/) and fails the build if anything gets lost.
import { SPECIES } from '../dino/species.js';
import { XP_KID } from '../dino/growth.js';
import { dropOldestPhoto } from './photos.js';
import { slotKey } from './slot.js';
import { LADDERS, TOPS, rung as ladderRung } from '../dino/ladder.js';
import { WELL_MAX } from '../prizes.js';

/** Storage slot. The "v1" is part of the name, not the format version: never change it. */
const KEY = slotKey('my-dino-save-v1'); // (a test scenario plays in a slot of its own: engine/slot.js)
const BACKUP = slotKey('my-dino-save-backup');
/** The park that was here before an import, a file or "start over" replaced it (save review, December 2026). */
const REPLACED = slotKey('my-dino-save-replaced');
/** Stored text that could not be read: kept aside, never thrown away. */
const UNREADABLE = slotKey('my-dino-save-unreadable');
/**
 * Two copies of the game on one device (two tabs; the installed app and a browser tab) share the
 * slot. Every write carries a fresh id `w`; a page only writes over the save it read or wrote
 * itself. Was it written by another copy since, `storeSave` refuses ('stale') and the game
 * reloads to pick the newer park up (the review: an old tab wrote 20 s later and the newer park was gone).
 */
let lastW = null;
/** Writing is off for this page: the save could not be read at all, or a newer game wrote it (it would be made older). */
let blocked = false;
const wOf = (txt) => { try { return JSON.parse(txt)?.w ?? null; } catch { return undefined; } };
const keepAside = (key, txt) => { try { if (txt && !localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ at: Date.now(), save: txt })); } catch { /* full: carry on */ } };
export const SAVE_VERSION = 7;
/** The places, in the order they open; every one is an area with its own dinosaurs (the same ids as world.js THEMES: checked by tools/check.mjs). */
export const AREA_IDS = ['valley', 'beach', 'snow', 'desert', 'jungle', 'island']; // (append only: links carry them by number, the scenery is seeded by it)
/** How many dinosaurs live in one area: the same on every screen, so a park moved to another device fits (owner, December 2026). */
export const AREA_ROOM = 4;
/** The areas he has: the valley, and every place a gift box (or an egg that fitted nowhere else) opened. */
export const areasOwned = (s) => AREA_IDS.filter((id) => id === 'valley' || (s.unlocked ?? []).includes(id));
/**
 * Buttons that arrive one at a time in a new game (notes/game-loop.md, "When things arrive").
 * `wash`: the sponge, which stays in the close-up's care pocket once a dinosaur has been muddy (#72).
 * `games`: the games table's button, with the first game (#191). APPEND ONLY: the transfer link carries them as bits.
 */
export const OPEN_KEYS = ['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call', 'wash', 'whistle', 'games'];
/**
 * The sights that arrive one at a time as he plays (#109; world/sights.js has their models and the clock), in the
 * order they are offered. APPEND ONLY: `save.sights` keeps the ids that have arrived, and sanitize drops any other.
 */
export const LATER_SIGHTS = ['quetzalcoatlus', 'geyser', 'gallimimus', 'butterflies', 'lava', 'compsognathus', 'mammals', 'deinosuchus', 'fireflies',
  'microraptor', 'mosasaur', 'rhamphorhynchus', 'pachyrhinosaurus', 'dimetrodon']; // (the second five, December 2026: after hour 8)

/**
 * What the pointing hand teaches (ui/coach.js SKILLS has how many times each must be done). `save.learn[skill]` counts
 * how often he did it himself; a learned skill gets no more hands (#133). APPEND ONLY: the transfer link carries the
 * counts in this order.
 */
export const SKILL_IDS = ['present', 'feed', 'pick', 'toys', 'place', 'moon', 'pet', 'door', 'scrub', 'close', 'look', 'lookPan', 'lookFind',
  'sun', 'poop', 'water', 'seesaw', 'whistle', 'callFace', 'area', 'nest', 'album', 'ptero', 'plesio', 'dig', 'song', 'spot',
  'card', 'square', 'jigsaw', // (the games table's first games: copy the song, spot the difference, memory's card, tic-tac-toe's square, the jigsaw's drag, #195, #196)
  'table', 'gamePick', // (the games released, #191: the games button opened, a game picked from the table's menu)
  'gWhois', 'gHide', 'gTtt', 'gFour', // (#191: the first-game lessons of who is it, hide and seek, tic-tac-toe's line, connect four)
  'gAgain']; // (memory's go again, from rung 2: owner, 31 Dec 2026)
/** The `tips` counters that stay (not hints: `trick` lets trick wishes come, `photo` says "Cheese!" the first times). */
const TIPS_KEPT = ['trick', 'photo'];

/** MIGRATIONS[n] turns a version-n save (plain parsed JSON, not yet sanitized) into version n + 1. */
export const MIGRATIONS = {
  // v1 → v2 (December 2026): growing up takes longer – kid at 20 xp and grown-up at 80
  // (was 10 and 50). Rescale so nobody shrinks and everybody keeps their share of the way.
  1(s) {
    for (const d of Array.isArray(s.dinos) ? s.dinos : []) {
      const x = Math.max(0, Number(d?.xp) || 0);
      if (d) d.xp = x >= 50 ? 80 + (x - 50) : x >= 10 ? 20 + (x - 10) * 1.5 : x * 2;
    }
    return s;
  },
  // v2 → v3 (December 2026): decorations can be moved and there can be several of each.
  // Was a list of ids, each with a fixed spot on the rim; now { id, u, v } with the position
  // as a fraction of the paddock. Everything stays (about) where it stood.
  2(s) {
    const order = ['balloons', 'nest', 'flowerbed', 'mushrooms', 'pond', 'pinwheel', 'snowman', 'sandcastle'];
    const slot = [3, 4, 2, 5, 1, 6, 0, 7];
    s.decor = (Array.isArray(s.decor) ? s.decor : []).filter((x) => typeof x === 'string').map((id) => {
      if (id === 'rainbow') return { id, u: 0, v: -2 };
      const i = order.indexOf(id);
      const th = ((18 + (slot[Math.max(0, i) % 8] / 7) * 144) * Math.PI) / 180;
      return { id, u: +(Math.cos(th) * 1.19).toFixed(3), v: +(-Math.sin(th) * 1.26).toFixed(3) };
    });
    return s;
  },
  // v3 → v4 (December 2026): in a new game the buttons arrive one at a time (`open`), and the
  // binoculars are the first gift (`look` in `unlocked`). A park from before had every button
  // from the first second: it keeps them all.
  3(s) {
    s.open = Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call'].map((k) => [k, true]));
    s.unlocked = Array.isArray(s.unlocked) ? s.unlocked : [];
    if (!s.unlocked.includes('look')) s.unlocked.push('look');
    return s;
  },
  // v4 → v5 (December 2026): areas instead of the far meadow (owner: "the Pokémon PC box"). The place he
  // was in becomes his area: whoever was in the park stays there, with the decorations and the waiting
  // present (as many as an area holds: the newest baby first, then whoever came in last). Whoever was out
  // in the meadow lives in the next area with room (valley first), and an area opens if none has room.
  // A dinosaur that moves away gets its favourite thing in its new area too, if it had one in the park.
  4(s) {
    const area = AREA_IDS.includes(s.theme) ? s.theme : 'valley';
    const dinos = (Array.isArray(s.dinos) ? s.dinos : []).filter((d) => d && typeof d === 'object');
    let pin = null;
    for (const d of dinos) if (!pin || (Number(d.id) || 0) > (Number(pin.id) || 0)) pin = d;
    if (pin && (Number(pin.xp) || 0) >= 20) pin = null; // (the newest, while it is a baby: XP_KID 20)
    const ins = dinos.filter((d) => d.in !== false || d === pin).sort((a, b) => (b === pin) - (a === pin) || (Number(b.since) || 0) - (Number(a.since) || 0) || (Number(a.id) || 0) - (Number(b.id) || 0));
    const stay = new Set(ins.slice(0, AREA_ROOM));
    for (const d of dinos) { d.area = stay.has(d) ? area : null; delete d.in; delete d.since; }
    s.area = area;
    s.areas = { [area]: { decor: Array.isArray(s.decor) ? s.decor : [], pending: s.pending ?? null } };
    delete s.theme; delete s.decor; delete s.pending;
    fitAreas(s);
    const here = s.areas[area].decor;
    for (const d of dinos) {
      const fav = SPECIES[d.sp]?.favourite;
      const it = fav && d.area !== area && here.find((x) => x?.id === fav);
      if (!it) continue;
      const A = (s.areas[d.area] ??= { decor: [], pending: null });
      if (!A.decor.some((x) => x?.id === fav)) A.decor.push({ id: fav, u: it.u, v: it.v });
    }
    return s;
  },
  // v5 → v6 (December 2026, #133): the pointing hand counts what he did, not what it showed (`learn`, per skill).
  // The old `tips` counters become `learn` where they counted his own doing (one that had reached its old limit,
  // where the hand had stopped, becomes learned); a counter of hands shown gives at most one. Then a floor from
  // what the park shows he can do (links never carried the tips). A new park (no wishes yet) gets every hand.
  // v6 → v7 (26 December 2026): nothing changes in the save itself. The number goes up so that a copy of the game from
  // before the longer ladder (an old tab, a phone's offline copy) stops writing: it would drop the new species'
  // dinosaurs and the new places it does not know. From v7 on that guard is `fromNewer` below, without a new number.
  6(s) { return s; },
  5(s) {
    const T = s.tips && typeof s.tips === 'object' ? s.tips : {}, n = (k) => Math.max(0, Math.floor(Number(T[k]) || 0));
    const L = {};
    const put = (k, v) => { if (v > 0) L[k] = Math.max(L[k] ?? 0, Math.min(9, v)); };
    put('feed', Math.min(3, n('give')));
    put('toys', n('toys') >= 3 ? 2 : Math.min(1, n('toys')));
    put('door', n('visit') >= 3 ? 3 : Math.min(2, n('visit')));
    const moon = n('sleep') >= 3 ? 2 : Math.min(1, n('sleep'));
    put('moon', moon); put('sun', moon);
    put('place', Math.min(2, n('place')));
    put('pet', Math.min(3, n('cuddle')));
    put('present', Math.min(2, n('present')));
    put('poop', Math.min(2, n('poop')));
    put('water', Math.min(2, Math.floor(n('water') / 2))); // (counted twice per watering)
    put('scrub', n('brush') >= 3 ? 1 : 0);
    put('seesaw', n('seesaw') >= 3 ? 1 : 0);
    put('area', Math.min(2, n('area')));
    put('nest', Math.min(3, Math.max(n('nestGo'), n('nestAway') >= 8 ? 2 : 0)));
    put('whistle', Math.min(2, n('whistleCall'))); put('callFace', Math.min(2, n('whistleCall')));
    put('ptero', Math.min(1, n('ptero'))); put('plesio', Math.min(1, n('plesio')));
    put('lookFind', Math.min(3, n('seek'))); // (#138: sights he found himself with the binoculars, its early help stops at three)
    // the floor: what the park itself shows he can do
    const wishes = Number(s.wishes) || 0, open = s.open && typeof s.open === 'object' ? s.open : {};
    const found = (Array.isArray(s.found) ? s.found : []).filter((x) => typeof x === 'string' && !SPECIES[x]).length;
    if (wishes >= 10) { put('feed', 3); put('pet', 3); put('toys', 2); put('pick', 3); }
    if (wishes >= 20 && open.visit) put('door', 3);
    if ((Number(s.rewards) || 0) >= 2) put('present', 2);
    if ((Number(s.flowers) || 0) >= 2) put('poop', 2);
    if (found >= 2) { put('look', 2); put('lookPan', 2); put('lookFind', 2); } else if (found === 1) { put('look', 1); put('lookPan', 1); put('lookFind', 1); }
    if (open.album) put('album', 1);
    if (Array.isArray(s.sights) && s.sights.length) put('look', 2);
    s.learn = { ...L, ...(s.learn && typeof s.learn === 'object' ? s.learn : {}) };
    s.tips = Object.fromEntries(TIPS_KEPT.filter((k) => k in T).map((k) => [k, T[k]]));
    return s;
  },
};

/**
 * Every dinosaur lives in an area he has, and no area holds more than AREA_ROOM (a nest waiting in it
 * counts as one: its baby will live there). Whoever does not fit moves to the next area with room, and
 * the next place opens when no area has any: nobody is ever dropped. Works on a migrated or a sanitized save.
 */
export function fitAreas(s) {
  s.unlocked = Array.isArray(s.unlocked) ? s.unlocked : [];
  if (!AREA_IDS.includes(s.area)) s.area = 'valley';
  const own = (id) => { if (!areasOwned(s).includes(id)) s.unlocked.push(id); };
  own(s.area);
  s.areas = s.areas && typeof s.areas === 'object' ? s.areas : {};
  for (const k of Object.keys(s.areas)) if (!AREA_IDS.includes(k)) delete s.areas[k];
  const A = (id) => (s.areas[id] ??= { decor: [], pending: null });
  A(s.area);
  const dinos = Array.isArray(s.dinos) ? s.dinos : [];
  // one nest at a time (a second one comes again by itself)
  let egg = false;
  for (const id of AREA_IDS) { const P = s.areas[id]?.pending; if (P?.kind === 'egg') { if (egg) s.areas[id].pending = null; egg = true; } }
  const count = (id) => dinos.filter((d) => d.area === id).length + (s.areas[id]?.pending?.kind === 'egg' ? 1 : 0);
  for (const d of dinos) if (d.area != null && !AREA_IDS.includes(d.area)) d.area = null;
  for (const d of dinos) if (d.area) own(d.area); // (a dinosaur in a place he has not got: the place opens, the dinosaur stays)
  for (const id of AREA_IDS) if (s.areas[id]?.pending) own(id); // (and a present waiting in one: else he could never get there, and a nest nobody can reach stops the eggs for ever)
  // too many in one area: the newest baby stays, and his oldest friends; the others move
  let pin = null;
  for (const d of dinos) if (!pin || d.id > pin.id) pin = d;
  for (const id of AREA_IDS) {
    const list = dinos.filter((d) => d.area === id).sort((a, b) => (b === pin) - (a === pin) || a.id - b.id);
    for (const d of list.slice(AREA_ROOM)) d.area = null;
    if (list.length >= AREA_ROOM && s.areas[id]?.pending?.kind === 'egg') { // (the nest moves rather than a dinosaur)
      const P = s.areas[id].pending; s.areas[id].pending = null;
      const free = (x) => count(x) < AREA_ROOM && !s.areas[x]?.pending; // (never onto a gift box waiting there: one present per area)
      const to = AREA_IDS.find((x) => areasOwned(s).includes(x) && free(x)) ?? AREA_IDS.find((x) => !areasOwned(s).includes(x) && free(x));
      if (to) { own(to); A(to).pending = P; } // (nowhere: it comes again by itself)
    }
  }
  for (const d of dinos) {
    if (d.area) continue;
    const to = areasOwned(s).find((x) => count(x) < AREA_ROOM) ?? AREA_IDS.find((x) => !areasOwned(s).includes(x)) ?? AREA_IDS[AREA_IDS.length - 1];
    own(to); d.area = to;
  }
  return s;
}

/** Bring parsed save data of any older version up to SAVE_VERSION. */
export function migrate(raw) {
  if (!raw || typeof raw !== 'object') return raw;
  let v = Math.max(1, Math.floor(Number(raw.v) || 1));
  while (v < SAVE_VERSION) {
    raw = MIGRATIONS[v]?.(raw) ?? raw;
    raw.v = ++v;
  }
  return raw;
}

export function freshSave() {
  return {
    v: SAVE_VERSION,
    dinos: [],
    nextId: 1,
    stars: 0,
    rewards: 0,
    unlocked: [],
    open: {}, // which buttons have arrived (OPEN_KEYS); a new game starts with none
    intro: 0, playT: 0, dayT: 0, wishes: 0, flowers: 0,
    found: [], // what he has found with the binoculars so far (ids from world/sights.js), in the order he found them
    sights: [], sightAt: 0, // the later sights that have arrived (LATER_SIGHTS), and the playT of the last arrival (#109)
    learn: {}, // how often he did each thing the pointing hand teaches (SKILL_IDS; ui/coach.js): learned, no more hands
    tips: {}, // trick (tricks seen: trick wishes may come), photo (photos taken: "Cheese!" the first times)
    area: 'valley', // the place he is in (AREA_IDS)
    // per area: its decorations (what and where: u, v = fractions of the paddock) and a present waiting there:
    // { kind, sp:[species] }; with id = the favourite thing in it (a dinosaur grew up: dino/favourites.js)
    areas: { valley: { decor: [{ id: 'balloons', u: 0.21, v: -1.24 }], pending: null } },
    night: false,
    sleepy: null, // the dinosaur (id) whose sleepy wish the moon answered: its star comes in the morning (#62)
    settings: { lang: null, sound: true, music: true, voice: true, mic: false, ouch: true, poop: true, sideways: true }, // ouch: squabbles and small ouches happen
    t: Date.now(),
  };
}

/**
 * Fields a newer game may have written that this one does not know are kept as they are (#117): an older copy of the
 * game (cached offline on a tablet) must not delete them when it writes the save back. Only small plain values, and
 * never the names below: what older formats used and migrations took away, what the writer sets itself, and the
 * optional fields this game checks and leaves out when they are wrong.
 */
const SKIP = new Set(['v', 'w', 'theme', 'decor', 'pending', 'know', 'in', 'since', 'allDone', 'sleepy', 'shown', 'trickNew', 'photos', 'holT', 'babyAt', 'twoBabies', 'gameAt']); // (holT: the holiday day record, src/holidays.js; photos: a save file carries them beside the save, #19; babyAt, twoBabies: #186; gameAt: #191)
const keepUnknown = (to, from) => {
  let n = 0;
  for (const [k, x] of Object.entries(from)) {
    if (k in to || SKIP.has(k) || !/^[a-zA-Z]{1,24}$/.test(k) || x === undefined || typeof x === 'function' || ++n > 16) continue;
    try { if (JSON.stringify(x).length <= 4000) to[k] = JSON.parse(JSON.stringify(x)); } catch { /* not plain data: dropped */ }
  }
};

/**
 * The games' records (the games lab, notes/games/README.md): plain data, written by the games themselves and tidied by
 * them when read. Here only kept safe and small: numbers rounded to 4 decimals, any list cut to its last 12, at most 6
 * levels deep; past GAMES_MAX characters the longest lists (pictures seen, game logs) go first, then nothing is lost but
 * those. (Review 1 A, play test 2: with ~3 KB more records the whole object fell past keepUnknown's 4000 and a reload
 * lost every level, the mark and the star cap.)
 */
const GAMES_MAX = 24000;
/**
 * save.games.well, the games he played well of each kind (src/prizes.js: the tenth brings its prize): whole numbers 1 …
 * WELL_MAX by game id; a game this copy does not know is kept (a newer copy's), anything else dropped. null: none left.
 */
function cleanWell(w) {
  if (!w || typeof w !== 'object' || Array.isArray(w)) return null;
  const o = {};
  for (const [k, n] of Object.entries(w)) if (/^[a-z0-9]{1,24}$/.test(k) && typeof n === 'number' && Number.isFinite(n) && n >= 1) o[k] = Math.min(WELL_MAX, Math.floor(n));
  return Object.keys(o).length ? o : null;
}
function cleanGames(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const tidy = (x, d) => {
    if (typeof x === 'number') return Number.isFinite(x) ? Math.round(x * 1e4) / 1e4 : null;
    if (typeof x === 'string') return x.slice(0, 200);
    if (typeof x === 'boolean' || x === null) return x;
    if (d > 6 || typeof x !== 'object') return undefined;
    if (Array.isArray(x)) return x.slice(-12).map((v) => tidy(v, d + 1)).filter((v) => v !== undefined);
    const o = {};
    for (const [k, v] of Object.entries(x).slice(0, 64)) { if (!/^[\w-]{1,32}$/.test(k)) continue; const t = tidy(v, d + 1); if (t !== undefined) o[k] = t; }
    return o;
  };
  let g;
  try { g = tidy(JSON.parse(JSON.stringify(raw)), 0); } catch { return null; }
  // (the games against the dinosaur: his level on their ladder, dino/ladder.js; a record from before it starts at the floor)
  for (const k of Object.keys(LADDERS)) if (k in g) g[k] = LADDERS[k].clean(g[k]);
  if ('well' in g) { const w = cleanWell(g.well); if (w) g.well = w; else delete g.well; } // (the games played well of each kind: src/prizes.js)
  if (JSON.stringify(g).length > GAMES_MAX) for (const r of Object.values(g)) if (r && typeof r === 'object') { delete r.log; delete r.pics; }
  return JSON.stringify(g).length <= GAMES_MAX ? g : null;
}

/**
 * Does this save hold a dinosaur, an egg or a place this copy of the game does not know? Then a newer game wrote it
 * (new species and places are only ever added), and writing it back from here would lose them: loadSave plays it but
 * does not write (26 December 2026; before that only the version number guarded, and adding species needed a new one).
 */
export function fromNewer(raw) {
  if (!raw || typeof raw !== 'object') return false;
  const sp = (x) => typeof x === 'string' && !SPECIES[x];
  if (Array.isArray(raw.dinos) && raw.dinos.some((d) => d && sp(d.sp))) return true;
  if (raw.areas && typeof raw.areas === 'object') for (const [id, A] of Object.entries(raw.areas)) {
    if (!AREA_IDS.includes(id)) return true;
    if (Array.isArray(A?.pending?.sp) && A.pending.sp.some(sp)) return true;
  }
  if (Array.isArray(raw.sights) && raw.sights.some((x) => typeof x === 'string' && !LATER_SIGHTS.includes(x))) return true; // (a later sight this copy does not know: it would drop it)
  return typeof raw.area === 'string' && !AREA_IDS.includes(raw.area);
}

/** Make any object safe to use as a save: drop unknown species, fill defaults. */
export function sanitize(raw) {
  const s = freshSave();
  if (!raw || typeof raw !== 'object') return s;
  s.stars = Math.max(0, Number(raw.stars) || 0);
  s.rewards = Math.max(0, Number(raw.rewards) || 0);
  s.unlocked = Array.isArray(raw.unlocked) ? raw.unlocked.filter((x) => typeof x === 'string').slice(0, 500) : [];
  if (raw.open && typeof raw.open === 'object') for (const k of OPEN_KEYS) if (raw.open[k]) s.open[k] = true;
  const num = (x, lo, hi) => (Number.isFinite(+x) ? Math.min(hi, Math.max(lo, +x)) : 0);
  const decor = (list) => (Array.isArray(list) ? list : []).filter((d) => d && typeof d === 'object' && typeof d.id === 'string').slice(0, 40)
    .map((d) => ({ id: d.id, u: num(d.u, -3, 3), v: num(d.v, -3, 3) }));
  const pending = (pd) => {
    if (!pd || !['egg', 'gift', 'party', 'holiday'].includes(pd.kind)) return null;
    const p = { kind: pd.kind, sp: (Array.isArray(pd.sp) ? pd.sp : []).filter((x) => SPECIES[x]).slice(0, 3) };
    // (a present for growing up holds that species' favourite thing; anything else in `id` is dropped and the box is an ordinary one)
    if (p.kind === 'gift' && typeof pd.id === 'string' && Object.values(SPECIES).some((sp) => sp.favourite === pd.id)) p.id = pd.id;
    // (a holiday box, src/holidays.js, keeps any plain id: one this copy does not know is emptied by Game._landPresent, no stars involved)
    if (p.kind === 'holiday') { if (typeof pd.id !== 'string' || !/^[a-z]{1,24}$/.test(pd.id)) return null; p.id = pd.id; }
    return p;
  };
  s.area = AREA_IDS.includes(raw.area) ? raw.area : 'valley';
  s.areas = {};
  if (raw.areas && typeof raw.areas === 'object') for (const id of AREA_IDS) if (raw.areas[id] && typeof raw.areas[id] === 'object') s.areas[id] = { decor: decor(raw.areas[id].decor), pending: pending(raw.areas[id].pending) };
  if (typeof raw.allDone === 'boolean') s.allDone = raw.allDone; // (everything was unlocked: Game.start, #112)
  s.fresh = [...new Set((Array.isArray(raw.fresh) ? raw.fresh : []).filter((x) => typeof x === 'string' && /^[a-z]{1,24}$/.test(x)))].slice(0, 12); // (new things he has not used yet: a twinkle, #106)
  s.found = [...new Set((Array.isArray(raw.found) ? raw.found : []).filter((x) => typeof x === 'string' && /^[a-z]{1,24}$/.test(x)))].slice(0, 60);
  if (raw.tips && typeof raw.tips === 'object') for (const k of TIPS_KEPT) if (k in raw.tips) s.tips[k] = Math.max(0, Number(raw.tips[k]) || 0);
  if (raw.learn && typeof raw.learn === 'object') for (const k of SKILL_IDS) { const n = Math.min(9, Math.max(0, Math.floor(Number(raw.learn[k]) || 0))); if (n) s.learn[k] = n; }
  s.night = !!raw.night;
  // whose sleepy wish was answered with the moon: its star is paid when it wakes up (#62; optional, no version)
  if (s.night && typeof raw.sleepy === 'number' && Number.isFinite(raw.sleepy)) s.sleepy = raw.sleepy;
  s.t = Number(raw.t) || Date.now();
  s.playT = Number.isFinite(+raw.playT) && +raw.playT > 0 && typeof raw.playT !== 'boolean' ? +raw.playT : 0; // seconds played (buttons also arrive by the clock; a finite number only: an Infinity would stop every baby's clock, review of #186)
  // the day a holiday box was last looked for (src/holidays.js; optional, no version): the local date, the play clock then,
  // and whether that day's box has come. A save from before has none: today starts now
  if (raw.holT && typeof raw.holT === 'object' && typeof raw.holT.d === 'string' && /^\d{4}-\d\d-\d\d$/.test(raw.holT.d)) {
    s.holT = { d: raw.holT.d, at: Math.min(s.playT, Math.max(0, Number(raw.holT.at) || 0)), got: raw.holT.got === true };
  }
  // the later sights that have arrived (#109; optional, no version): known ids only, in the order they came. A park from
  // before has none, and its clock starts now (sightAt = playT): the first comes a while into this visit, not at once
  s.sights = [...new Set((Array.isArray(raw.sights) ? raw.sights : []).filter((x) => LATER_SIGHTS.includes(x)))];
  s.sightAt = raw.sightAt != null && Number.isFinite(+raw.sightAt) ? Math.min(s.playT, Math.max(0, +raw.sightAt)) : s.playT;
  // the playT when the last dinosaur hatched (optional, no version): from the eleventh egg on a nest also waits a while
  // after it (Game._eggDue, EGG_GAP). A save without it waits for nothing: its first new egg comes as before.
  if (raw.eggAt != null && Number.isFinite(+raw.eggAt)) s.eggAt = Math.min(s.playT, Math.max(0, +raw.eggAt));
  // the park keeps two babies (#186, Game's eggRule; optional, no version): set when a second baby's nest was sent (Game._checkMeter). Only `true` is kept
  if (raw.twoBabies === true) s.twoBabies = true;
  // the playT the last game came at (#191, ladder.js gameDue; optional, no version): the next waits GAME_EVERY minutes of
  // play after it. Only a real number, put within 0 … playT (past playT: it just came). A save without it (from before the
  // games, or from a link, which does not carry it) waits for nothing: its next game comes with the next box that may bring one
  if (typeof raw.gameAt === 'number' && Number.isFinite(raw.gameAt)) s.gameAt = Math.min(s.playT, Math.max(0, raw.gameAt));
  // how many of the first wishes have been asked; a park that already has its first buttons is past them
  s.intro = Number.isFinite(+raw.intro) ? Math.max(0, Math.min(9, +raw.intro)) : (s.open.food && s.open.toys && s.open.visit ? 9 : 0);
  s.dayT = Math.max(0, Math.min(1e5, Number(raw.dayT) || 0)); // how long the day has lasted (it goes on across visits)
  s.wishes = Math.max(0, Number(raw.wishes) || 0);
  s.flowers = Math.max(0, Math.min(14, Math.floor(Number(raw.flowers) || 0))); // the flower row: one for every pile he cleaned up
  // (raw.know, right meals per species for the empty-bowl wish, is no longer kept: the bowl is gone, owner #81)
  Object.assign(s.settings, raw.settings && typeof raw.settings === 'object' ? raw.settings : {});
  let maxId = 0;
  for (const d of Array.isArray(raw.dinos) ? raw.dinos.slice(0, 40) : []) {
    if (!d || !SPECIES[d.sp]) continue;
    const n = d.needs ?? {};
    const o = d.outfit ?? {};
    const clamp01 = (x, def) => (Number.isFinite(+x) ? Math.min(1, Math.max(0, +x)) : def);
    const id = Number(d.id) || maxId + 1;
    maxId = Math.max(maxId, id);
    // the tricks it learned as it grew (#108; optional, no version): ids in the order it learned them. A kid and a grown-up
    // know the jump (it comes with becoming a kid), also in a park from before. Unknown ids are kept (a newer game's trick).
    const xp = Math.max(0, Number(d.xp) || 0);
    const tricks = [...new Set((Array.isArray(d.tricks) ? d.tricks : []).filter((x) => typeof x === 'string' && /^[a-z]{1,16}$/.test(x)))].slice(0, 12);
    if (xp >= XP_KID && !tricks.includes('jump')) tricks.unshift('jump');
    s.dinos.push({
      id, sp: d.sp, seed: (Number(d.seed) >>> 0) || 1, xp,
      area: AREA_IDS.includes(d.area) ? d.area : null, // the area it lives in (none: fitAreas finds it one)
      outfit: { hat: o.hat ?? null, eyes: o.eyes ?? null, neck: o.neck ?? null },
      needs: { food: clamp01(n.food, 0.6), fun: clamp01(n.fun, 0.6), love: clamp01(n.love, 0.7) },
      // a small ouch that waits for the child's help, and the seconds a plaster still stays on (both optional)
      ouch: d.ouch === 'bump' || d.ouch === 'cold' ? d.ouch : null, plaster: num(d.plaster, 0, 600),
      // the stage he has seen it at: lower than its xp says when a growing-up show was cut off by a reload (optional, #40)
      ...(d.shown != null && Number.isFinite(+d.shown) ? { shown: Math.min(2, Math.max(0, Math.round(+d.shown))) } : {}),
      // care points earned since it grew up (#108: a new trick every LEARN_AT of them; not its whole xp, so an old grown-up
      // does not learn everything at once), and a trick it learned and has not done yet (the twinkle on its picture)
      tricks, learn: Math.round(num(d.learn, 0, 1e5) * 100) / 100,
      ...(typeof d.trickNew === 'string' && tricks.includes(d.trickNew) ? { trickNew: d.trickNew } : {}),
      // a baby's clock (#186; optional, no version): the play time (playT) it hatched at, from which its second nest and its
      // growing by itself count (Game.eggRule, _babyStep). A baby without one (a park from before, or from a link, which does
      // not carry it) starts it now: never from an old hatch (eggAt), so nothing comes at once. A kid needs none
      // (only a real number within 0 … playT: '', false, [], '1e3' or -1 would start it long ago and bring a nest at once)
      ...(xp < XP_KID ? { babyAt: typeof d.babyAt === 'number' && d.babyAt >= 0 && d.babyAt <= s.playT ? d.babyAt : s.playT } : {}),
    });
    keepUnknown(s.dinos.at(-1), d); // (#117: what a newer game wrote about it)
  }
  s.nextId = Math.max(maxId + 1, Number(raw.nextId) || 1);
  const games = cleanGames(raw.games); if (games) s.games = games; // (its own cleaner: keepUnknown drops anything over 4000 characters, review 1 A)
  keepUnknown(s, raw); // (#117: what a newer game wrote)
  return fitAreas(s);
}

export function loadSave() {
  let txt;
  try { txt = localStorage.getItem(KEY); } catch (e) {
    console.warn('save could not be read', e);
    blocked = true; // (the storage did not answer: there may be a park in it, so this page plays on without writing over it)
    return null;
  }
  if (!txt) return null;
  try {
    const raw = JSON.parse(txt);
    lastW = raw?.w ?? null;
    const from = Math.max(1, Math.floor(Number(raw?.v) || 1));
    if (from !== SAVE_VERSION) {
      // keep the untouched original in case a migration (or an older game opening a newer save) goes wrong
      try { localStorage.setItem(BACKUP, JSON.stringify({ at: Date.now(), from, to: SAVE_VERSION, save: txt })); } catch { /* storage full: carry on */ }
    }
    // a newer game wrote it (an old copy still cached offline, or one file of this page still the old one): play it, but
    // never write it back as an older one, which would drop what this copy does not know
    if (from > SAVE_VERSION || fromNewer(raw)) blocked = true;
    return sanitize(migrate(raw));
  } catch (e) {
    console.warn('save could not be read', e);
    keepAside(UNREADABLE, txt); // (a new park may be saved now: this text stays where a grown-up can find it)
    lastW = wOf(txt) ?? null;
    return null;
  }
}

/** Has another copy of the game written the save since this page read or wrote it? */
export function saveChanged() {
  try { const txt = localStorage.getItem(KEY); return !!txt && (wOf(txt) ?? null) !== lastW; } catch { return false; }
}

/**
 * Write the save. `replace`: a different park takes this one's place (a link, a file, start over):
 * the one here is kept in REPLACED first, and whoever wrote it last does not matter.
 * Returns true, false (not written) or 'stale' (another copy of the game wrote a newer one: reload).
 */
export function storeSave(save, { replace = false } = {}) {
  if (blocked) return false;
  let cur = null;
  try { cur = localStorage.getItem(KEY); } catch { return false; }
  if (cur && replace) { try { localStorage.setItem(REPLACED, JSON.stringify({ at: Date.now(), save: cur })); } catch { /* full: carry on */ } }
  else if (cur && (wOf(cur) ?? null) !== lastW) return 'stale';
  save.t = Date.now();
  save.w = Math.random().toString(36).slice(2, 10);
  const txt = JSON.stringify(save);
  for (;;) {
    try {
      localStorage.setItem(KEY, txt);
      lastW = save.w;
      return true;
    } catch (e) {
      // the storage is full: the save always wins, photos make way (oldest first; still shown this visit, #19)
      if (dropOldestPhoto()) continue;
      console.warn('save could not be written', e);
      return false;
    }
  }
}

/** The park an import, a file or "start over" replaced, if there is one (for the grown-ups' "bring it back"). */
export function replacedSave() {
  try { const r = JSON.parse(localStorage.getItem(REPLACED) || 'null'); return r?.save ? { at: r.at, save: sanitize(migrate(JSON.parse(r.save))), txt: r.save } : null; } catch { return null; }
}

/** Bring the replaced park back (the one here goes into its place, so this can be undone too). */
export function restoreReplaced() {
  const r = replacedSave();
  if (!r) return false;
  return storeSave(r.save, { replace: true }) === true;
}

export function clearSave() {
  try {
    const cur = localStorage.getItem(KEY);
    if (cur) localStorage.setItem(REPLACED, JSON.stringify({ at: Date.now(), save: cur })); // ("start over" can be undone by a grown-up)
    localStorage.removeItem(KEY);
    lastW = null;
  } catch { /* ignore */ }
}

// ---------------------------------------------------------------- transfer
const b64u = {
  enc(bytes) { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  dec(str) { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; },
};

async function pipe(bytes, stream) {
  const res = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

/**
 * The names a transfer link writes as numbers (owner, December 2026: "only store the most essential
 * info"). APPEND ONLY: a link made today must open in every later game, so a name keeps its number
 * for ever (tools/save-compat.mjs pins the list). A name that is not in here travels as itself.
 */
export const LINK_IDS = [
  null, 'en', 'nl', 'egg', 'gift', 'party',
  'valley', 'beach', 'snow', 'desert',
  'trex', 'triceratops', 'stegosaurus', 'brachiosaurus', 'ankylosaurus', 'parasaurolophus', 'velociraptor', 'spinosaurus',
  'look', 'cowboy', 'flowerbed', 'trampoline', 'shades', 'pinwheel', 'scarf', 'crown', 'stick', 'mushrooms', 'flower',
  'medal', 'tophat', 'sandcastle', 'stars', 'snowman', 'cap', 'flowers', 'rainbow', 'propeller', 'pirate',
  'glasses', 'bow', 'binocs', 'balloons', 'nest', 'pond', 'tree', 'ferns', 'sunrock', 'mud', 'roarrock', 'grass', 'log',
  'ball', 'bubbles', 'music',
  'pteranodon', 'dragonfly', 'volcano', 'moon', 'turtle', 'longnecks', 'archaeopteryx', 'lizard', 'plesiosaur', 'snail', 'ammonite', 'mammal', 'shootingstar',
  'cape', 'lanterns', 'chef', 'fossil', 'hearts', 'swing', 'viking', 'waterfall', 'wings', 'hedge',
  'frisbee', 'drum',
  'jump', 'flop', 'roll', // (tricks learned as it grows, #108)
  'wizard', 'birdbath', 'bellcollar', 'kite', 'windmill', 'bunnyears', 'tent', 'headphones', 'bowtie', // (#106 second block)
  'quetzalcoatlus', 'geyser', 'gallimimus', 'butterflies', 'lava', 'compsognathus', 'mammals', 'deinosuchus', 'fireflies', // (later sights, #109)
  'perch', // (#110)
  'beanie', 'sunflowers', 'snorkel', 'tugrope', 'fountain', 'firehelmet', 'sombrero', 'train', 'swimring', 'minivolcano', 'unicorn', // (#106 third block, #107)
  'pachycephalosaurus', 'iguanodon', 'bonkstone', 'cones', // (#111: two species and their favourite things)
  'bigball', 'sandpit', // (the last two toys, December 2026)
  'seesaw', // (December 2026)
  'santahat', 'xmastree', 'chickhat', 'pumpkin', 'holiday', // (holiday gifts and their box's kind, src/holidays.js)
  'oliebollen', 'newyearhat', 'kingstar', 'jesterhat', 'heartboppers', 'palmstick', 'orangecrown', 'dutchflag', 'tulips', 'picnic', 'panhat', // (Dutch holidays)
  'pentecostcrown', 'tie', 'bunting', 'fancyhat', 'petcake', 'lampion', 'mitre', 'shoe', 'crescentlantern', 'sweets', 'diyas',
  'jungle', // (the fifth place, 26 December 2026)
  'duckhat', 'sprinkler', 'rocket', 'mask', 'slide', 'balloon', 'crystals', 'hulahoop', 'umbrellahat', 'cactus', 'clownnose', // (the longer ladder, rungs 61–72 without the jungle, December 2026)
  'allosaurus', 'styracosaurus', 'diplodocus', 'corythosaurus', 'bone', 'stump', 'leafpile', 'blossom', // (December 2026: four species and their favourite things)
  'microraptor', 'mosasaur', 'rhamphorhynchus', 'pachyrhinosaurus', 'dimetrodon', // (the second five later sights, December 2026)
  'hotairballoon', 'backpack', 'conch', 'bowling', 'toadstool', 'carousel', 'moustache', 'lighthouse', 'fairylights', 'hardhat', 'ballpit', 'digger', // (the longer ladder's second wave, rungs 73–84, December 2026)
  'dilophosaurus', 'therizinosaurus', 'stones', 'fruittree', // (December 2026, the second wave of species and their favourite things)
  'skigoggles', 'island', 'tutu', 'treasure', 'knight', 'snowglobe', // (the third wave, rungs 85–90, December 2026: the sixth place among them)
  'memory', 'whois', 'hideseek', 'tictactoe', 'jigsaw', 'spotdiff', 'song', 'fourrow', // (the games, ladder.js GAME_ORDER, #191)
  'starmedal', 'magnifier', 'peekbush', 'xocrown', 'puzzlerug', 'spectacles', 'belltree', 'fourtower', // (the games' prizes, src/prizes.js, #217)
];
const toNum = (id) => { const i = LINK_IDS.indexOf(id ?? null); return i >= 0 ? i : String(id); };
const fromNum = (x) => (typeof x === 'number' ? LINK_IDS[x] ?? null : typeof x === 'string' ? x : null);
/**
 * The games whose level travels (#189, #191 answer 7), in the link's order. APPEND ONLY, like LINK_IDS. The three against
 * the dinosaur carry his rung (save.games[id], dino/ladder.js), the others his level of the shared rule (save.games.lv[id],
 * dino/skill.js), each rounded to a whole rung.
 */
export const LEVEL_IDS = ['memory', 'ttt', 'connect4', 'whois', 'jigsaw', 'song', 'spotdiff', 'hide'];
const LEVEL_MAX = 99;
/** The most games played well of a kind a link carries (more than enough: the tenth brings its prize, src/prizes.js). */
const WELL_LINK = 999;
/**
 * His mark in tic-tac-toe and connect four (save.games.mark; a tap on his badge goes round them, binoculars first: table.js).
 * APPEND ONLY: the link sends its index (#224).
 */
export const MARK_IDS = ['binoc', 'apple', 'heart', 'star', 'flower'];
/**
 * The link's last element: [two babies (1, else 0), his levels in LEVEL_IDS order (null: none), his mark (MARK_IDS index),
 * his games played well of each kind in LEVEL_IDS order (0: none), the ladder versions of the games alone's levels in
 * LEVEL_IDS order (#189: a game whose ladder grew maps an older version's level onto it, dino/skill.js clean; null for a
 * level of the first ladder)]; null when none of them. Each part is sent only when it or a part after it has something
 * (the first mark 0, no counts [], no versions left out). A game against the dinosaur whose level never moved (no
 * record, or one as new: a game he left, held endings, draws) sends null, so it arrives as new too (a 2-rung step; a rung
 * sent arrives with a 1-rung step), and such a park makes the shorter link. The counts travel as well as the prizes (in
 * unlocked): a park that moves keeps how near each game's prize is (#217). (An older copy reads the parts it knows and
 * drops the rest: he taps his badge again there, its counts start at 0, and a level without its version is taken for
 * the first ladder's.)
 */
function linkExtra(save) {
  const G = save.games && typeof save.games === 'object' ? save.games : {};
  const lv = LEVEL_IDS.map((k) => {
    if (k in TOPS) {
      if (!G[k] || typeof G[k] !== 'object') return null;
      const m = LADDERS[k].clean(G[k]);
      return JSON.stringify(m.lo) === JSON.stringify(LADDERS[k].fresh().lo) ? null : ladderRung(m, TOPS[k]); // (never moved)
    }
    const x = G.lv?.[k]?.lv;
    return typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(LEVEL_MAX, Math.round(x))) : null;
  });
  while (lv.length && lv.at(-1) == null) lv.pop();
  const well = LEVEL_IDS.map((k) => { const n = G.well?.[k]; return typeof n === 'number' && Number.isFinite(n) && n >= 1 ? Math.min(WELL_LINK, Math.floor(n)) : 0; });
  while (well.length && !well.at(-1)) well.pop();
  const vs = lv.map((x, i) => { const v = G.lv?.[LEVEL_IDS[i]]?.v; return x != null && !(LEVEL_IDS[i] in TOPS) && Number.isInteger(v) && v > 1 && v < 100 ? v : null; }); // (as fromExtra takes them)
  while (vs.length && vs.at(-1) == null) vs.pop();
  const babies = save.twoBabies === true ? 1 : 0, mark = MARK_IDS.indexOf(G.mark);
  const out = [babies, lv, Math.max(0, mark), well, vs];
  while (out.length > 2 && (out.at(-1) === 0 || (Array.isArray(out.at(-1)) && !out.at(-1).length))) out.pop(); // (the parts with nothing at the end)
  return out.length > 2 || babies || lv.length ? out : null;
}
/** The link's last element back into the save's fields: twoBabies and the games' records (a level known, a step of one rung). */
function fromExtra(e) {
  if (!Array.isArray(e)) return {};
  const out = {}, lv = Array.isArray(e[1]) ? e[1] : [], vs = Array.isArray(e[4]) ? e[4] : [], games = {}; // (vs: the levels' ladder versions, #189)
  if (e[0] === 1) out.twoBabies = true;
  LEVEL_IDS.forEach((k, i) => {
    const x = lv[i];
    if (typeof x !== 'number' || !Number.isFinite(x)) return;
    if (k in TOPS) games[k] = { ...LADDERS[k].fresh(), lo: { lv: Math.max(0, Math.min(TOPS[k], Math.round(x))), step: 1, dir: 0, wins: 0 } };
    else (games.lv ??= {})[k] = { lv: Math.max(0, Math.min(LEVEL_MAX, Math.round(x))), sd: 0.8, ...(Number.isInteger(vs[i]) && vs[i] > 1 && vs[i] < 100 ? { v: vs[i] } : {}) }; // (v: its ladder's version, #189; none: the first)
  });
  if (Number.isInteger(e[2]) && e[2] > 0 && MARK_IDS[e[2]]) games.mark = MARK_IDS[e[2]]; // (the first, or a newer copy's mark this one lacks: the default)
  const well = Array.isArray(e[3]) ? e[3] : []; // (an older link has none)
  LEVEL_IDS.forEach((k, i) => { const n = well[i]; if (typeof n === 'number' && Number.isFinite(n) && n >= 1) (games.well ??= {})[k] = Math.min(WELL_LINK, Math.floor(n)); });
  if (Object.keys(games).length) out.games = games;
  return out;
}

/** The settings that travel, as bits (the microphone stays with the device: it needs that device's permission). */
const FLAGS = ['sound', 'music', 'voice', 'ouch', 'poop', 'sideways'];
/** Decoration places travel to 1/50 of the paddock (plenty: a finger is bigger). */
const UV = 50;
/** A short checksum of the list's text (FNV-1a, 24 bits): deflate has none, and a damaged code must not open as a slightly different park (#97). */
const linkSum = (text) => { let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193); return ((h >>> 0) & 0xffffff).toString(36); };

/**
 * Compact, URL-safe text for a save: "c…" = a deflate-compressed list of numbers (format 5 on),
 * "z…"/"j…" = the object form of older games (still read, never written). Only what makes his park
 * travels: who lives where, how big, dressed how, what he has unlocked and found, what stands where,
 * the waiting presents, the stars, the buttons, what he has learned to do (no hands again on a new tablet), his level in
 * each game and whether the park keeps two babies (#189, #191); not the moods, the night (it opens by day), the games'
 * other records.
 */
export async function encodeSave(save) {
  const list = [
    SAVE_VERSION, save.nextId, save.stars, save.rewards, save.unlocked.map(toNum),
    OPEN_KEYS.reduce((m, k, i) => (save.open?.[k] ? m | (1 << i) : m), 0), AREA_IDS.indexOf(save.area),
    toNum(save.settings?.lang ?? null), FLAGS.reduce((m, k, i) => (save.settings?.[k] !== false ? m | (1 << i) : m), 0),
    save.found.map(toNum), [save.intro ?? 0, Math.round(save.playT ?? 0), save.wishes ?? 0, save.flowers ?? 0],
    AREA_IDS.map((id) => {
      const A = save.areas?.[id];
      if (!A) return 0;
      const P = A.pending;
      return [A.decor.flatMap((d) => [toNum(d.id), Math.round(d.u * UV), Math.round(d.v * UV)]), P ? [toNum(P.kind), P.sp.map(toNum), toNum(P.id ?? null)] : 0];
    }),
    save.dinos.flatMap((d) => [d.id, toNum(d.sp), d.seed, Math.floor(d.xp * 10), AREA_IDS.indexOf(d.area), toNum(d.outfit.hat), toNum(d.outfit.eyes), toNum(d.outfit.neck)]),
    // (#108: what each learned, in the same order as the dinosaurs; an older game reads the list without it)
    save.dinos.map((d) => [(d.tricks ?? []).map(toNum), Math.floor((d.learn ?? 0) * 10)]),
    // (#109: the later sights that have arrived, and when the last came; an older game reads the list without it)
    [(save.sights ?? []).map(toNum), Math.round(save.sightAt ?? 0)],
    // (#117: everything was unlocked once, so the start does not take the ladder to be shorter; null: not known)
    save.allDone == null ? null : save.allDone ? 1 : 0,
    // (#133: what he has learned to do, so the hands do not come back on a new tablet; SKILL_IDS order)
    SKILL_IDS.map((k) => save.learn?.[k] ?? 0),
  ];
  // (#189, #191: whether the park keeps two babies, and his level in each game; only when there is one, so a park
  // without either makes the same link as before; an older game reads the list without it)
  const extra = linkExtra(save);
  if (extra) list.push(extra);
  const text = JSON.stringify(list), bytes = new TextEncoder().encode(linkSum(text) + '|' + text); // ("sum|list")
  if (typeof CompressionStream !== 'undefined') {
    try { return 'c' + b64u.enc(await pipe(bytes, new CompressionStream('deflate-raw'))); } catch { /* fall through */ }
  }
  return 'k' + b64u.enc(bytes);
}

/** The list form ("c"/"k") back into a save object (before migrate and sanitize). */
function fromList(L) {
  if (!Array.isArray(L)) throw new Error('not a save code');
  // A number past the end of LINK_IDS, or a place past AREA_IDS, was written by a newer game (a species, a place, a gift
  // this copy does not know yet): refused like a newer version, never opened without it (review 26 Dec 2026: a park
  // carried to a tablet still on an older copy lost its new dinosaurs, places and gifts and was saved over).
  const known = (x) => typeof x !== 'number' || (Number.isInteger(x) && x >= 0 && x < LINK_IDS.length);
  const place = (i) => i == null || (Number.isInteger(i) && i >= 0 && i < AREA_IDS.length);
  const nums = (a) => (Array.isArray(a) ? a.flat(3) : [a]);
  const [v, nextId, stars, rewards, unlocked, open, area, lang, flags, found, x, areas, dinos, learned, later, done, skills, extra] = L;
  const D0 = Array.isArray(dinos) ? dinos : [];
  const ids = [...nums(unlocked), lang, ...nums(found), ...nums(Array.isArray(later) ? later[0] : []), ...nums((Array.isArray(learned) ? learned : []).map((T) => (Array.isArray(T) ? T[0] : [])))];
  (Array.isArray(areas) ? areas : []).forEach((A) => { if (!Array.isArray(A)) return; const dc = Array.isArray(A[0]) ? A[0] : []; for (let j = 0; j + 2 < dc.length; j += 3) ids.push(dc[j]); if (Array.isArray(A[1])) ids.push(A[1][0], ...nums(A[1][1]), A[1][2]); });
  for (let j = 0; j + 7 < D0.length; j += 8) ids.push(D0[j + 1], D0[j + 5], D0[j + 6], D0[j + 7]);
  const placesOk = place(area) && (!Array.isArray(areas) || areas.every((A, i) => i < AREA_IDS.length || A == null)) && D0.every((_, j) => j % 8 !== 4 || place(D0[j]));
  if (!ids.every(known) || !placesOk) throw new Error('made by a newer game');
  const s = {
    v, nextId, stars, rewards, unlocked: (unlocked ?? []).map(fromNum).filter(Boolean),
    open: Object.fromEntries(OPEN_KEYS.filter((k, i) => open & (1 << i)).map((k) => [k, true])), area: AREA_IDS[area] ?? 'valley',
    settings: { lang: fromNum(lang), ...Object.fromEntries(FLAGS.map((k, i) => [k, !!(flags & (1 << i))])) },
    found: (found ?? []).map(fromNum).filter(Boolean),
    ...(Array.isArray(x) ? { intro: x[0], playT: x[1], wishes: x[2], flowers: x[3] } : {}),
    ...(Array.isArray(later) ? { sights: (Array.isArray(later[0]) ? later[0] : []).map(fromNum).filter(Boolean), sightAt: later[1] } : {}),
    ...(done === 0 || done === 1 ? { allDone: !!done } : {}),
    ...(Array.isArray(skills) ? { learn: Object.fromEntries(SKILL_IDS.map((k, i) => [k, Number(skills[i]) || 0]).filter(([, n]) => n > 0)) } : {}),
    ...fromExtra(extra),
    areas: {}, dinos: [],
  };
  (Array.isArray(areas) ? areas : []).forEach((A, i) => {
    if (!Array.isArray(A) || !AREA_IDS[i]) return;
    const decor = [], dc = Array.isArray(A[0]) ? A[0] : [];
    for (let j = 0; j + 2 < dc.length; j += 3) decor.push({ id: fromNum(dc[j]), u: dc[j + 1] / UV, v: dc[j + 2] / UV });
    const P = Array.isArray(A[1]) ? { kind: fromNum(A[1][0]), sp: (A[1][1] ?? []).map(fromNum), ...(fromNum(A[1][2]) ? { id: fromNum(A[1][2]) } : {}) } : null;
    s.areas[AREA_IDS[i]] = { decor, pending: P };
  });
  const D = Array.isArray(dinos) ? dinos : [];
  for (let j = 0; j + 7 < D.length; j += 8) {
    s.dinos.push({ id: D[j], sp: fromNum(D[j + 1]), seed: D[j + 2], xp: D[j + 3] / 10, area: AREA_IDS[D[j + 4]] ?? null, outfit: { hat: fromNum(D[j + 5]), eyes: fromNum(D[j + 6]), neck: fromNum(D[j + 7]) } });
  }
  if (Array.isArray(learned)) learned.forEach((T, i) => { const d = s.dinos[i]; if (d && Array.isArray(T)) { d.tricks = (Array.isArray(T[0]) ? T[0] : []).map(fromNum).filter(Boolean); d.learn = (Number(T[1]) || 0) / 10; } });
  return s;
}

export async function decodeSave(code) {
  const kind = code[0];
  let bytes = b64u.dec(code.slice(1));
  if (kind === 'z' || kind === 'c') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
  else if (kind !== 'j' && kind !== 'k') throw new Error('unknown save code');
  const raw = new TextDecoder().decode(bytes);
  if (kind === 'c' || kind === 'k') {
    const bar = raw.indexOf('|'), text = raw.slice(bar + 1);
    if (bar < 1 || raw.slice(0, bar) !== linkSum(text)) throw new Error('damaged save code');
    const data = JSON.parse(text);
    if (Number(data?.[0]) > SAVE_VERSION) throw new Error('made by a newer game');
    const s = fromList(data);
    if (fromNewer(s)) throw new Error('made by a newer game');
    return sanitize(migrate(s));
  }
  const data = JSON.parse(raw);
  // the object form of format 4 and older (links made before the areas: still in chats and on paper)
  const slim = data;
  if (Number(slim.v) > SAVE_VERSION) throw new Error('made by a newer game'); // (it would be made older: this page updates first)
  return sanitize(migrate({
    v: slim.v, nextId: slim.n, stars: slim.s, rewards: slim.r, unlocked: slim.u, open: Object.fromEntries((slim.op ?? []).map((k) => [k, true])), theme: slim.th, settings: slim.g, tips: slim.tp, found: slim.f,
    ...(Array.isArray(slim.x) ? { intro: slim.x[0], playT: slim.x[1], wishes: slim.x[2], flowers: slim.x[3] } : {}), pending: slim.p ?? null,
    decor: (slim.dc ?? []).map((d) => (Array.isArray(d) ? { id: d[0], u: d[1], v: d[2] } : d)), // links made before v3 carry plain ids
    dinos: (slim.d ?? []).map((a) => ({ id: a[0], sp: a[1], seed: a[2], xp: a[3], in: !!a[4], since: a[8], outfit: { hat: a[5] || null, eyes: a[6] || null, neck: a[7] || null } })),
  }));
}

/** Link that opens the game with this save on another device. */
export async function transferLink(save) {
  const base = location.origin + location.pathname;
  return `${base}#s=${await encodeSave(save)}`;
}

/** If the page was opened through a transfer link, return the save it carries. */
export async function saveFromUrl() {
  const m = /[#&]s=([A-Za-z0-9_-]+)/.exec(location.hash);
  if (!m) return null;
  try { return await decodeSave(m[1]); } catch (e) { console.warn('bad transfer link', e); return null; }
}
