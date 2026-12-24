// Holiday gifts (owner, 24 December 2026: "decoration and costumes for specific holidays that you unlock by playing the
// week before or after the holiday, e.g. a santa hat for Christmas … like RuneScape does it. It should fit in with the
// normal reward loops and should not miss anything if you don't play around those times, but if you do you get a nice
// extra").
//
// HOW IT FITS THE LOOP (notes/game-loop.md, "Holiday gifts"):
// - an extra, outside the gift ladder: a holiday box costs no stars and takes no rung, so the ladder, the star prices and
//   "everything unlocked" stay as they are; nothing in the game ever needs a holiday thing;
// - earned by playing: from a week before the day to a week after it, a few minutes of play (the play clock, save.playT:
//   it runs only while he plays) bring a box in the holiday's colours, the way a big blue present comes for growing up;
// - nothing is lost by not playing then: the things come back every year until he has them, one box per holiday a year
//   (at most one box a day: Christmas brings the hat one day and the tree another), so a child who misses a Christmas
//   gets the hat the next one;
// - only into a pocket he already has (an outfit needs dress-up, a decoration the place tray): a holiday never opens a
//   button before its time; a park too young for it simply gets it next year;
// - the director decides when (Game._checkMeter): never at night, in a close-up, under the album, while he carries food…
//   and after a nest that is due, before an ordinary gift box.
//
// Adding a holiday: a row below (its things must be outfits or decorations; append their ids at the end of LINK_IDS in
// engine/save.js). Tests set the day with ?date=YYYY-MM-DD, or switch holidays off with ?date=0; a page driven by a
// test (?seed, ?fixed, or a browser under automation: the smoke tests, the pace tool, the monkey) has none unless it names a day.

/** Days before and after the day itself that count. */
export const WINDOW = 7;
/** Minutes of play (the play clock) inside the window before its box comes. */
export const PLAY_MIN = 2.5;

/** Easter Sunday of year y (the Gregorian computus, "anonymous" algorithm). */
export function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day);
}

/**
 * id, the day in a year, the things it brings in order (one a day), and its box: box, lid and ribbon colours.
 * Halloween is a friendly one: a smiling pumpkin lantern, nothing spooky.
 */
export const HOLIDAYS = [
  { id: 'christmas', day: (y) => new Date(y, 11, 25), items: ['santahat', 'xmastree'], box: { box: 0x2fa84f, lid: 0x45c063, rib: 0xe8303c } },
  { id: 'easter', day: easter, items: ['chickhat'], box: { box: 0xb68cff, lid: 0xcbaaff, rib: 0xffe14a } },
  { id: 'halloween', day: (y) => new Date(y, 9, 31), items: ['pumpkin'], box: { box: 0xff8a1f, lid: 0xffa64d, rib: 0x8a4fd8 } },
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

const DAY = 86400000;
const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** The holiday whose window holds date d ({ h, year, key, off }: key names that occurrence, e.g. christmas2026), or null. A window may cross New Year (Christmas). */
export function holidayAt(d = today()) {
  if (!d) return null;
  const t = midnight(d);
  for (const h of HOLIDAYS) {
    for (const y of [d.getFullYear() - 1, d.getFullYear(), d.getFullYear() + 1]) {
      const off = Math.round((t - midnight(h.day(y))) / DAY);
      if (Math.abs(off) <= WINDOW) return { h, year: y, key: h.id + y, off };
    }
  }
  return null;
}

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
 * began, whether its box has come): at most one holiday box a day, after PLAY_MIN minutes of that day's play, while the
 * holiday has a thing he has not got and whose pocket (pocket(id): its button) is open. Returns the thing's id or null.
 * (It updates save.holT for a new day; the caller marks `got` when the box comes.)
 */
export function holidayDue(save, pocket, d = today()) {
  if (!d) return null;
  const day = ymd(d);
  if (save.holT?.d !== day) save.holT = { d: day, at: save.playT ?? 0, got: false };
  const H = holidayAt(d);
  if (!H || save.holT.got || (save.playT ?? 0) - save.holT.at < PLAY_MIN * 60) return null;
  const waiting = new Set(Object.values(save.areas ?? {}).map((A) => A?.pending?.id).filter(Boolean)); // (a box already waits for it in another place)
  return H.h.items.find((id) => !(save.unlocked ?? []).includes(id) && !waiting.has(id) && pocket(id)) ?? null;
}
