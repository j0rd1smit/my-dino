// Holiday gifts (owner, 24 December 2026: "decoration and costumes for specific holidays that you unlock by playing the
// week before or after the holiday, e.g. a santa hat for Christmas … like RuneScape does it. It should fit in with the
// normal reward loops and should not miss anything if you don't play around those times, but if you do you get a nice
// extra"; and the same day: "something for every Dutch holiday through the year as well … common or uncommon").
//
// HOW IT FITS THE LOOP (notes/game-loop.md, "Holiday gifts"):
// - an extra, outside the gift ladder: a holiday box costs no stars and takes no rung, so the ladder, the star prices and
//   "everything unlocked" stay as they are; nothing in the game ever needs a holiday thing;
// - earned by playing: around the day (its window: a couple of days before and a few after; a week before Christmas and
//   Easter, two weeks before Sinterklaas), a few minutes of play (the play clock, save.playT: it runs only while he
//   plays) bring a box in the holiday's colours, the way a big blue present comes for growing up;
// - one holiday at a time and at most one box a day: every day belongs to one holiday only (holidaysAt: its own day and
//   the day after first, then the nearer day, the coming one before the one that is over), so two holidays never mix;
// - nothing is lost by not playing then: the things come back every year until he has them;
// - only into a pocket he already has (an outfit needs dress-up, a decoration the place tray): a holiday never opens a
//   button before its time; a park too young for it simply gets it next year;
// - the director decides when (Game._checkMeter): never at night, in a close-up, under the album, while he carries food…
//   and after a nest that is due, before an ordinary gift box;
// - 4 May, Remembrance Day (Dodenherdenking), is a quiet day: no box that day (the windows around it stop short of it).
//
// Adding a holiday: a row in HOLIDAYS (its things must be outfits or decorations; append their ids at the end of LINK_IDS
// in engine/save.js; `npm run check` checks both). Tests set the day with ?date=YYYY-MM-DD, or switch holidays off with
// ?date=0; a page driven by a test (?seed, ?fixed, or a browser under automation: the smoke tests, the pace tool, the
// monkey) has none unless it names a day.

/** Days before and after the day itself that count, unless a holiday says otherwise (win: [before, after]); where windows
 * meet, each day still belongs to one holiday only (holidaysAt). */
export const WINDOW = 7;
/** Minutes of play (the play clock) on a day inside a window before its box comes. */
export const PLAY_MIN = 2.5;
/** Days with no holiday box at all (month, day): Remembrance Day. */
export const QUIET = [[5, 4]];

const DAY = 86400000;
const date = (y, m, d) => new Date(y, m - 1, d);
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** The n-th weekday (0 Sunday … 6 Saturday) of a month: Mother's Day is the 2nd Sunday of May. */
const nth = (y, m, wd, n) => { const first = date(y, m, 1); return addDays(first, ((wd - first.getDay() + 7) % 7) + 7 * (n - 1)); };

/** Easter Sunday of year y (the Gregorian computus, "anonymous" algorithm). */
export function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day);
}

/**
 * The Sugar Feast (Eid al-Fitr) days in year y: a lunar year is 354.367 days, so it moves about 11 days earlier every year
 * (twice in some years, 2033). Counted from 9 March 2027 (the expected date; the Umm al-Qura dates up to 2035 come out
 * within a day: 1 Dec 2035). A day either way does not matter here: its window is several days wide.
 */
export function eidFitr(y) {
  const ref = date(2027, 3, 9).getTime(), P = 354.36707 * DAY, out = [];
  for (let n = Math.floor((date(y, 1, 1) - ref) / P) - 1; ; n++) {
    const d = new Date(ref + n * P), day = date(d.getFullYear(), d.getMonth() + 1, d.getDate() + (d.getHours() >= 12 ? 1 : 0));
    if (day.getFullYear() > y) break;
    if (day.getFullYear() === y) out.push(day);
  }
  return out;
}
/** The Feast of the Sacrifice (Eid al-Adha): ten weeks after the Sugar Feast (16 May 2027, 5 May 2028). */
export const eidAdha = (y) => [...eidFitr(y - 1), ...eidFitr(y)].map((d) => addDays(d, 69)).filter((d) => d.getFullYear() === y);

/**
 * Divali (Diwali, Lakshmi Puja): a new moon in October or November. Which one depends on the Hindu calendar's leap month,
 * so the published dates come from a table (Drik Panchang and others, December 2026); after that, the day before the first
 * new moon from 17 October (right for most years, a month early in some: the box still comes, in autumn).
 */
const DIVALI = { 2026: [11, 8], 2027: [10, 29], 2028: [10, 17], 2029: [11, 5], 2030: [10, 26], 2031: [11, 14], 2032: [11, 2], 2033: [10, 22], 2034: [11, 10], 2035: [10, 30] };
export function divali(y) {
  if (DIVALI[y]) return date(y, ...DIVALI[y]);
  const ref = Date.UTC(2000, 0, 6, 18, 14), L = 29.530588853 * DAY, from = Date.UTC(y, 9, 17);
  const d = new Date(ref + Math.ceil((from - ref) / L) * L);
  return date(y, d.getUTCMonth() + 1, d.getUTCDate() - 1);
}

/**
 * The holidays: id, its day(s) in a year, the window (days before, after; default a week each), the things it brings in
 * order (at most one a day), and its box (box, lid and ribbon colours). Dutch holidays through the year, common and less
 * common, and the feasts of the big communities that live in the Netherlands. Nothing scary, no Zwarte Piet; Sinterklaas
 * brings his mitre and a shoe with a carrot for his horse.
 */
export const HOLIDAYS = [
  // winter
  { id: 'newyear', day: (y) => date(y, 1, 1), win: [2, 2], items: ['oliebollen', 'newyearhat'], box: { box: 0x2b3a8f, lid: 0x3d50b8, rib: 0xffd23f } }, // Oud & Nieuw: oliebollen, and the orange hat of the New Year's dive
  { id: 'threekings', day: (y) => date(y, 1, 6), win: [2, 4], items: ['kingstar'], box: { box: 0x6a3fb8, lid: 0x8559d6, rib: 0xffd23f } }, // Driekoningen: children go round singing with a star on a pole
  { id: 'carnival', day: (y) => addDays(easter(y), -49), win: [2, 3], items: ['jesterhat'], box: { box: 0xe8303c, lid: 0xffd23f, rib: 0x2fa84f } }, // Carnaval (the south): red, yellow, green, a fool's cap with bells
  { id: 'valentine', day: (y) => date(y, 2, 14), win: [2, 4], items: ['heartboppers'], box: { box: 0xff5c8a, lid: 0xff86a8, rib: 0xffffff } },
  // spring
  { id: 'easter', day: easter, win: [7, 4], items: ['chickhat', 'palmstick'], box: { box: 0xb68cff, lid: 0xcbaaff, rib: 0xffe14a } }, // Pasen, with Palm Sunday's stick and its bread rooster (Palmpasen, the east)
  { id: 'kingsday', day: (y) => (date(y, 4, 27).getDay() === 0 ? date(y, 4, 26) : date(y, 4, 27)), win: [3, 4], items: ['orangecrown'], box: { box: 0xff7a00, lid: 0xff9a33, rib: 0xffffff } }, // Koningsdag (the 26th when the 27th is a Sunday)
  { id: 'liberation', day: (y) => date(y, 5, 5), win: [0, 4], items: ['dutchflag'], box: { box: 0x1f4fb8, lid: 0xffffff, rib: 0xe8303c } }, // Bevrijdingsdag (from the 5th: the 4th is Remembrance Day)
  { id: 'mothersday', day: (y) => nth(y, 5, 0, 2), win: [2, 3], items: ['tulips'], box: { box: 0xff6fae, lid: 0xff94c4, rib: 0xffe14a } }, // Moederdag: a bucket of tulips
  { id: 'ascension', day: (y) => addDays(easter(y), 39), win: [1, 3], items: ['picnic'], box: { box: 0x7fd0ff, lid: 0xa6deff, rib: 0xffffff } }, // Hemelvaartsdag: out early, dauwtrappen, a picnic
  { id: 'pentecost', day: (y) => addDays(easter(y), 49), win: [1, 3], items: ['pentecostcrown', 'panhat'], box: { box: 0x3fbf6a, lid: 0x66d68a, rib: 0xffe14a } }, // Pinksteren: the Pinksterkroon of green and flowers; and Luilak the Saturday before (North Holland: waking the lie-abeds with pots and pans), a saucepan helmet
  // summer
  { id: 'fathersday', day: (y) => nth(y, 6, 0, 3), win: [2, 4], items: ['tie'], box: { box: 0x2f7fd8, lid: 0x55a0ee, rib: 0xffd23f } }, // Vaderdag
  { id: 'ketikoti', day: (y) => date(y, 7, 1), win: [0, 5], items: ['bunting'], box: { box: 0xffc21f, lid: 0xffd65a, rib: 0x2fa84f } }, // Keti Koti, the festival of freedom (from the 1st: the evening before is remembrance)
  // autumn
  { id: 'prinsjesdag', day: (y) => nth(y, 9, 2, 3), win: [2, 4], items: ['fancyhat'], box: { box: 0x8a4fd8, lid: 0xa877ea, rib: 0xffd23f } }, // Prinsjesdag (3rd Tuesday of September): the day of the hats
  { id: 'animalday', day: (y) => date(y, 10, 4), win: [2, 4], items: ['petcake'], box: { box: 0x5fbf4a, lid: 0x84d670, rib: 0xff6f91 } }, // Dierendag: a treat for the animals, the dinosaurs too
  { id: 'halloween', day: (y) => date(y, 10, 31), win: [3, 4], items: ['pumpkin'], box: { box: 0xff8a1f, lid: 0xffa64d, rib: 0x8a4fd8 } },
  { id: 'stmartin', day: (y) => date(y, 11, 11), win: [2, 4], items: ['lampion'], box: { box: 0xff9a1f, lid: 0xffbb55, rib: 0xe8303c } }, // Sint-Maarten: lanterns and singing door to door
  { id: 'sinterklaas', day: (y) => date(y, 12, 5), win: [14, 1], items: ['mitre', 'shoe'], box: { box: 0xd2242f, lid: 0xe8434d, rib: 0xffd23f } }, // from his arrival by steamboat to pakjesavond
  { id: 'christmas', day: (y) => date(y, 12, 25), win: [7, 4], items: ['santahat', 'xmastree'], box: { box: 0x2fa84f, lid: 0x45c063, rib: 0xe8303c } },
  // the feasts of the Muslim and the Hindustani families (they move through the year)
  { id: 'eid', day: (y) => [...eidFitr(y), ...eidAdha(y)], win: [2, 4], items: ['crescentlantern', 'sweets'], box: { box: 0x1f8f8a, lid: 0x2fb3ad, rib: 0xffd23f } }, // Suikerfeest and Offerfeest
  { id: 'divali', day: divali, win: [2, 4], items: ['diyas'], box: { box: 0xff6a1f, lid: 0xff8f4d, rib: 0xffd23f } }, // the festival of lights
];
export const HOLIDAY_ITEMS = HOLIDAYS.flatMap((h) => h.items);

const params = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);

/** Today (local time), or the test's ?date=YYYY-MM-DD; null: no holidays (?date=0, or a test page that names no day). */
export function today() {
  const v = params.get('date');
  if (v === '0' || v === 'off') return null;
  if (v) { const [y, m, d] = v.split('-').map(Number); if (y && m && d) return new Date(y, m - 1, d); }
  if (params.has('seed') || params.has('fixed') || (typeof navigator !== 'undefined' && navigator.webdriver)) return null; // (a test, the pace tool, the monkey: no surprise box)
  return new Date();
}

const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const daysOf = (h, y) => [h.day(y)].flat();

/**
 * Every holiday whose window holds date d, the day's own holiday first (see the order below): [{ h, day, off, key }] (off: days after the day, negative
 * before; key names that occurrence, e.g. christmas2026). A window may cross New Year (Christmas, New Year). None on a
 * quiet day.
 */
export function holidaysAt(d = today()) {
  if (!d || QUIET.some(([m, dd]) => d.getMonth() + 1 === m && d.getDate() === dd)) return [];
  const t = midnight(d), out = [];
  HOLIDAYS.forEach((h, i) => {
    const [before, after] = h.win ?? [WINDOW, WINDOW];
    for (const y of [d.getFullYear() - 1, d.getFullYear(), d.getFullYear() + 1]) {
      for (const day of daysOf(h, y)) {
        const off = Math.round((t - midnight(day)) / DAY);
        if (off >= -before && off <= after) out.push({ h, day, off, key: h.id + y, i });
      }
    }
  });
  // one holiday a day (owner, 24 Dec 2026: no conflicting events at the same time): a holiday's own day, then the day
  // after it, belong to it first; then the nearer day; then one still coming beats one that is over (the next one's
  // run-up takes over from the last one's tail); two on the very same day take turns, day by day (Pentecost on Mother's Day)
  const core = (x) => (x.off === 0 ? 0 : x.off === 1 ? 1 : 2), turn = Math.round(t / DAY) % 2 ? 1 : -1;
  return out.sort((a, b) => core(a) - core(b) || Math.abs(a.off) - Math.abs(b.off) || (a.off > 0) - (b.off > 0) || (a.i - b.i) * turn);
}

/** The holiday date d belongs to, or null: one at a time. */
export const holidayAt = (d = today()) => holidaysAt(d)[0] ?? null;

/** The colours of the box a holiday thing comes in (null: not a holiday thing). */
export const boxOf = (id) => HOLIDAYS.find((h) => h.items.includes(id))?.box ?? null;

/** A local date as YYYY-MM-DD. */
export const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * The holiday thing in a waiting box (null: not a holiday box, a thing this copy of the game does not know, or he has it by
 * now). A holiday box is `{ kind: 'holiday', sp: [], id }`: its own kind, so a copy of the game from before holidays drops
 * it from the save (it knows only egg, gift and party) instead of opening it as an ordinary gift box; the thing comes again.
 */
export const holidayBoxed = (pending, save) =>
  (pending?.kind === 'holiday' && HOLIDAY_ITEMS.includes(pending.id) && !(save.unlocked ?? []).includes(pending.id) ? pending.id : null);

/**
 * Is a holiday box due now? save.holT is the day's record ({ d, at, got }: the local date, the play clock when this day
 * began, whether its box has come): at most one holiday box a day, after PLAY_MIN minutes of that day's play, while a
 * day's holiday (one at a time: holidayAt) has a thing he has not got and whose pocket (pocket(id): its button) is open.
 * Returns the thing's id or null. (It updates save.holT for a new day; the caller marks `got` when the box comes.)
 */
export function holidayDue(save, pocket, d = today()) {
  if (!d) return null;
  const day = ymd(d);
  if (save.holT?.d !== day) save.holT = { d: day, at: save.playT ?? 0, got: false };
  if (save.holT.got || (save.playT ?? 0) - save.holT.at < PLAY_MIN * 60) return null;
  const waiting = new Set(Object.values(save.areas ?? {}).map((A) => A?.pending?.id).filter(Boolean)); // (a box already waits for it in another place)
  const H = holidayAt(d); // (only the day's own holiday: never another one's things on its day)
  return H?.h.items.find((x) => !(save.unlocked ?? []).includes(x) && !waiting.has(x) && pocket(x)) ?? null;
}
