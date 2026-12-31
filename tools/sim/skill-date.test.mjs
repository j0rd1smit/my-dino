// The day on a test's clock (#184 step 5, a game seam): `SK.today()` honours the page's ?date=YYYY-MM-DD, as the holidays
// do, so "days away" (the shared level rule: a little easier to start, less sure) can be played without the machine's
// clock. Without ?date= it is the real day. Hide and seek reads it when a game starts (src/scenes/games/hide.js).
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import * as SK from '../../src/dino/skill.js';
hushConsole();

const dayOf = (y, m, d) => SK.today(new Date(y, m - 1, d, 12).getTime());
const D0 = dayOf(2027, 6, 10);

/** A park on ?date=… (or none), his hide-and-seek record from day `last` at level 3, a game of it started: the record then. */
async function play(date, last = D0) {
  const edit = (s) => { s.games = { ...(s.games ?? {}), lv: { hide: { lv: 3, sd: 0.3, last: 3, ys: [0.2, 0.2], n: 6, day: last, v: 2 } } }; }; // (v: a rung of the ladder as it is, #189)
  const H = await makeGame({ scenario: 'games', seed: 1, edit, params: 'try=games&calm=weather,games&still=0' + (date ? '&date=' + date : '') });
  const { G, step, untilAsync } = H;
  G._checkMeter = () => {}; G.wishes.off = true; for (const x of [...G.wishes.list]) G.wishes._end(x, false, true);
  if (G.together) G.together.off = true;
  if (G.learning) G.learning.nextAt = 1e9;
  H.settle(); step(0.5);
  const now = SK.today();
  const a = G.actors.find((x) => !x.removed && !x.asleep && x.data.area === G.save.area);
  const opened = !!G.openTable(a, 'park') && (await untilAsync(() => G.table.state?.all?.includes('hide') && G.table.state.phase === 'menu', 20));
  if (opened) { G.table.palmUntil = 0; G.table.start('hide'); }
  step(0.2);
  const r = G.save.games?.lv?.hide ?? {};
  return { opened, started: !!G.parkGame, now, day: r.day, lv: r.lv, sd: r.sd, rung: G.parkGame?.rung ?? null };
}

const real = SK.today();
const same = await play('2027-06-10'), away = await play('2027-06-13'), none = await play(null), off = await play('0');
check('the day on a test\'s clock: ?date= names the day a game reads (the shared level rule\'s days away), and without it the day is the real one',
  same.started && same.now === D0 && same.day === D0 && away.now === D0 + 3 && away.day === D0 + 3 && none.now === real && none.day === real && off.now === real,
  { D0, real, same, away, none, off });
check('three days away on the test\'s clock: his record is a little easier to start and less sure, as on the real clock; the same day leaves it as it was',
  same.lv === 3 && away.lv < same.lv && away.sd > same.sd && away.rung <= same.rung, // (sd: SK.clean keeps it at 0.5 at least)
  { same: { lv: same.lv, sd: same.sd, rung: same.rung }, away: { lv: away.lv, sd: away.sd, rung: away.rung } });
