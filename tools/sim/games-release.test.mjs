// The games released (#191, notes/game-loop.md "The games"): the real game, in his own park (no test slot in this file:
// the slot is read once, when its module loads, so the lab can never be on here). The first game, memory, comes in the
// first gift box that opens once the park has two dinosaurs, and the table's button arrives with it (the pointing hand);
// the table's menu has exactly the games he has, in the order they came; the next game waits 15 minutes of play and two
// other gifts; an old park gets memory in its next box; a park with everything gets one box each time a game is due and
// none between; a reload anywhere keeps it; no box at night; a transfer link keeps his games, their order, the button and
// what he learned. The rule alone (every depth of the ladder, the prices): tools/save-compat.mjs.
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
import { tapEl, reloadFrom } from './lib-story.mjs';
import { readFileSync } from 'node:fs';
hushConsole();
const { GAME_ORDER, GAME_GIFTS, GAME_EVERY, isGame, nextLadder, parkSeed, parkGames } = await import('../../src/ladder.js');
const { encodeSave, decodeSave } = await import('../../src/engine/save.js');

/** The park at rest for a gift box: no wish asking, nobody about to grow, no box or nest lying there. */
const calm = (H) => {
  const { G } = H;
  G.wishes.off = true; for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
  if (G.learning) G.learning.nextAt = 1e9;
};
/** A full meter: the next gift box flies out and lands (within `sec`); null if none came. */
const land = (H, sec = 90) => {
  const { G, until } = H;
  G.save.stars = Math.max(G.save.stars, G.starsNeeded);
  return until(() => G.present?.prop.landed && G.mode === 'play', sec) ? G.present : null;
};
/** The box lying there opened (as his tap does) and the scene played to its end: what it brought (null: no box, none). */
const open = (H) => {
  const { G, until } = H, n = G.save.unlocked.length;
  if (!G.present) return null;
  G.openPresent();
  if (!until(() => !G.rewards.active && G.mode === 'play', 60)) return '(stuck)';
  return G.save.unlocked.length > n ? G.save.unlocked[G.save.unlocked.length - 1] : '(nothing)';
};
const box = (H, sec) => (land(H, sec) ? open(H) : null);
/** The table's menu: the games on it, in order (opened by its button, as his tap does), or null if it did not open. */
const menu = async (H) => {
  const { G, untilAsync } = H;
  G.hud.closeTray?.();
  if (!G.openTable(null, 'park')) return null;
  await untilAsync(() => G.table.root?.dataset.phase === 'menu' && G.table.root.querySelector('.ggame'), 10);
  return [...G.table.root.querySelectorAll('.ggame')].map((b) => b.dataset.game + (b.classList.contains('new') ? '*' : ''));
};
const shut = (H) => { const { G, until } = H; if (G.mode === 'table') G.closeTable(); until(() => G.mode === 'play', 10); };
const scenario = (id) => JSON.parse(readFileSync(new URL('../../dev/scenarios.json', import.meta.url), 'utf8')).find((x) => x.id === id).save;

const R = { first: [], next: [], one: [], old: [], heal: [], lab: [], link: [], all: [], reload: [], night: [], away: [], back: [] };
for (const seed of seeds()) {
  // 1. two dinosaurs (a kid and a baby), the meter full: the box holds memory; its picture goes to the new button, which
  //    arrives with the hand; nothing else lands until he opens the table or a minute has gone; the table has memory alone
  {
    const H = await makeGame({ scenario: 'games-first', seed }), { G, until, step } = H;
    calm(H);
    const before = { btn: !G.hud.gamesBtn.hidden, on: G.gamesOn(), next: G._nextUnlock(), opens: G.openTable(null, 'park') };
    const playT = () => G.save.playT;
    const got = box(H);
    const at = { gameAt: G.save.gameAt, playT: playT(), fresh: [...G.save.fresh], open: !!G.save.open.games };
    until(() => G.arrivals.length === 0 && G.hud.fresh?.has('games'), 15);
    const arrive = { shown: !G.hud.gamesBtn.hidden, glow: G.hud.gamesBtn.classList.contains('fresh'), skill: G.hud.fresh?.get('games')?.skill ?? null, twinkle: G.hud.gamesBtn.classList.contains('new') };
    // (the minute after a games box: a full meter sends nothing; then the table opens and the next moment may come)
    G.save.stars = G.starsNeeded + 5;
    step(30);
    const held = { present: !!G.present, pending: !!G.here.pending, flying: !!G.presentFlying };
    const m = await menu(H);
    step(2); // (the hand on the new game's picture: the coach's cue at the menu)
    const table = { mode: G.mode, learned: G.coach.n('table'), state: G.table.state.all, hand: G.coach.keys.has('gamePick') ? G.coach.offers.get('gamePick')?.at?.dataset?.game ?? G.coach.cur?.at?.dataset?.game ?? '?' : null };
    const pic = G.table.root?.querySelector('.ggame[data-game="memory"]');
    if (pic) tapEl(H, pic);
    step(0.5);
    const picked = { kind: G.table.kind, fresh: G.save.fresh.includes('memory'), pick: G.coach.n('gamePick'), twinkle: G.hud.gamesBtn.classList.contains('new') };
    shut(H);
    const after = !!land(H, 20);
    R.first.push({ seed, before, got, at, arrive, held, m, table, picked, after });
    // 2. the next game: not before two other gifts, not before 15 minutes of play since memory came
    calm(H);
    const t0 = G.save.gameAt, seq = [after ? open(H) : null];
    G.save.playT = t0 + GAME_EVERY * 60 + 30; // (long enough since memory: only the gifts in between hold it back)
    seq.push(box(H));
    G.save.playT = t0 + GAME_EVERY * 60 - 120; // (two gifts in between, but not 15 minutes yet)
    seq.push(box(H));
    G.save.playT = t0 + GAME_EVERY * 60 + 60;
    seq.push(box(H));
    const t1 = G.save.gameAt;
    until(() => G.arrivals.length === 0, 15);
    const again = { glow: G.hud.gamesBtn.classList.contains('fresh'), skill: G.hud.fresh?.get('games')?.skill ?? null };
    const m2 = await menu(H);
    shut(H);
    R.next.push({ seed, seq, t0, t1, again, m2, second: parkGames(parkSeed(G.save.dinos))[1] }); // (his park's second game: who is it or hide and seek, #236)
    // 3. the link: his games in their order, the button, what he learned; and a park opened from it plays on with them
    const moved = await decodeSave(await encodeSave(G.save));
    const H2 = await makeGame({ save: moved, seed });
    const m3 = await menu(H2);
    R.link.push({ seed, second: parkGames(parkSeed(G.save.dinos))[1], unlocked: moved.unlocked.filter(isGame), order: moved.unlocked.join() === G.save.unlocked.join(), open: moved.open.games, learn: [moved.learn.table, moved.learn.gamePick], was: [G.save.learn.table, G.save.learn.gamePick], gameAt: moved.gameAt, btn: !H2.G.hud.gamesBtn.hidden, m3 });
  }
}

// 4. one dinosaur (the baby: no nest due): the box holds the ladder's next gift, no game, no button, no table
{
  const H = await makeGame({ scenario: 'games-first', edit: (s) => { s.dinos = s.dinos.slice(1); }, seed: 1 }), { G } = H;
  calm(H);
  const want = nextLadder(G.save.unlocked, parkSeed(G.save.dinos)); // (the park's own order: its first dinosaur's seed)
  const got = box(H);
  R.one.push({ got, want, btn: !G.hud.gamesBtn.hidden, opens: G.openTable(null, 'park'), games: G.save.unlocked.filter(isGame) });
}

// 5. parks from before the games (the fixtures of every format with two or more dinosaurs): the next box is memory
for (const v of [1, 2, 3, 4, 5, 6]) {
  const save = JSON.parse(readFileSync(new URL(`../fixtures/save-v${v}.json`, import.meta.url), 'utf8'));
  const H = await makeGame({ save, seed: 1 }), { G } = H;
  calm(H);
  if (G.night) { G.setNight(false); H.step(2); } // (a park saved at night: the morning first)
  // (a nest or a big present waiting comes first, as before: opened; then the first gift box is the one that counts)
  const seen = [];
  let got = null;
  for (let i = 0; i < 8 && got == null; i++) {
    const P = land(H, 60);
    seen.push(P ? P.kind + (P.id ? ':' + P.id : '') : null);
    if (!P) continue;
    if (P.kind === 'gift' && !P.id) { got = open(H); break; } // (a gift box of the ladder: a favourite's big present has its id)
    G.openPresent(); H.until(() => !G.rewards.active && G.mode === 'play', 60); H.until(() => G.arrivals.length === 0, 10);
  }
  R.old.push({ v, dinos: G.save.dinos.length, seen, got, games: G.save.unlocked.filter(isGame), btn: !G.hud.gamesBtn.hidden });
}

// 6. a copy of the game from before the release wrote the save back: memory in it, the button's flag gone. It comes back
//    by itself, quietly (no hand: he knows it), and the table opens
{
  const H = await makeGame({ scenario: 'games-first', edit: (s) => { s.unlocked.push('memory'); delete s.open.games; }, seed: 1 }), { G, step } = H;
  calm(H); step(3);
  const r = { open: !!G.save.open.games, btn: !G.hud.gamesBtn.hidden, arrive: G.arrivals.includes('games') || G.hud.fresh?.has('games'), m: await menu(H) };
  R.heal.push(r);
}

// 7. the lab stays a lab: a save that asks for it (labs: games) outside a test slot gets only his own games on the menu
{
  const H = await makeGame({ scenario: 'his-park', edit: (s) => { s.labs = ['games']; }, seed: 1, params: 'calm=weather,games&still=0&labs=games' }), { G } = H;
  calm(H);
  R.lab.push({ lab: G.labOn('games'), btn: !G.hud.gamesBtn.hidden, m: await menu(H), labs: JSON.stringify(G.save.labs) });
}
{
  // (and without a game: no button at all, as before: tools/sim/table-ownpark.test.mjs)
  const H = await makeGame({ scenario: 'games-first', edit: (s) => { s.labs = ['games']; }, seed: 1, params: 'calm=weather,games&still=0&labs=games' }), { G } = H;
  R.lab.push({ none: true, btn: !G.hud.gamesBtn.hidden, opens: G.openTable(null, 'park') });
}

// 8. a park with everything of its day (the ladder whole, no game, stars piled up): one box at once, memory; nothing
//    while no game is due, however full the meter; one box when the next is due; and with every game in, nothing at all
{
  const H = await makeGame({ scenario: 'everything', edit: (s) => { s.unlocked = s.unlocked.filter((u) => !isGame(u)); s.stars = 400; }, seed: 1 }), { G, step } = H;
  calm(H);
  const cut = G.save.stars <= G.starsNeeded;
  const seq = [];
  let extra = 0, clamp = true;
  for (let k = 0; k < 3; k++) {
    seq.push(box(H));
    G.director.let('games'); // (as if he opened the table: the minute's hold gone, only the rule holds the box back)
    G.save.stars = 500; step(40); // (a full meter while no game is due: no box)
    if (G.present || G.here.pending) extra++;
    if (G.save.stars > G.starsNeeded) clamp = false; // (the meter waits full at one box's price: no pile for a later version)
    G.save.playT = G.save.gameAt + GAME_EVERY * 60 + 1;
  }
  G.save.unlocked.push(...GAME_ORDER.filter((g) => !G.save.unlocked.includes(g)));
  G.director.let('games'); G.save.playT += 1e5; G.save.stars = 500; step(20);
  R.all.push({ first3: parkGames(parkSeed(G.save.dinos)).slice(0, 3), cut, seq, extra, clamp, last: { present: !!G.present, pending: !!G.here.pending, allDone: G.save.allDone } });
}

// 9. a reload anywhere: a box waiting unopened, the scene half way, after memory came (before he opened the table)
{
  const H = await makeGame({ scenario: 'games-first', seed: 2 }), { G } = H;
  calm(H);
  const landed = !!land(H);
  const H2 = await reloadFrom(H, { seed: 2 }), G2 = H2.G;
  calm(H2);
  const back = H2.until(() => G2.present?.prop.landed, 20);
  G2.openPresent(); H2.step(1.5);
  const mid = { pending: G2.here.pending?.kind ?? null, active: G2.rewards.active, games: G2.save.unlocked.filter(isGame) };
  const H3 = await reloadFrom(H2, { seed: 2 }), G3 = H3.G;
  calm(H3);
  const again = H3.until(() => G3.present?.prop.landed, 20);
  const got = again ? open(H3) : null;
  const H4 = await reloadFrom(H3, { seed: 2 }), G4 = H4.G;
  H4.step(3);
  R.reload.push({ landed, back, mid, again, got, after: { games: G4.save.unlocked.filter(isGame), btn: !G4.hud.gamesBtn.hidden, twinkle: G4.hud.gamesBtn.classList.contains('new'), gameAt: G4.save.gameAt === G3.save.gameAt, m: await menu(H4) } });
}

// 10. night: a full meter sends no box (memory waits for the morning), and the table does not open
{
  const H = await makeGame({ scenario: 'his-park', seed: 3 }), { G, step, until } = H;
  calm(H);
  G.setNight(true); step(3);
  G.save.stars = G.starsNeeded + 1; step(20);
  const dark = { present: !!G.present, pending: !!G.here.pending, opens: G.openTable(null, 'park') };
  G.setNight(false);
  const day = until(() => G.present?.prop.landed, 40);
  R.night.push({ dark, day });
}
// 11. the minute after a games box is for the table here: a nest waiting in another place, he goes there at once, and it
//     lands there as any nest does (the hold let go on the way)
for (const seed of seeds().slice(0, 2)) {
  const H = await makeGame({ scenario: 'games-first', seed }), { G, step } = H;
  calm(H);
  const got = box(H);
  G.save.areas.beach ??= { decor: [], pending: null };
  G.save.areas.beach.pending = { kind: 'egg', sp: ['stegosaurus'] };
  step(1);
  const held = G.director.held(), went = G.goToArea('beach');
  let landed = null;
  for (let i = 0; i < 300 && landed == null; i++) { step(0.1); if (G.save.area === 'beach' && G.present?.kind === 'egg') landed = +((i + 1) / 10).toFixed(1); }
  R.away.push({ seed, got, held, went, landed });
}
// 11b. …but it is the table's place's minute, not his first trip's: there and straight back, the hold is off there and on
//      again here (its clock ran on while he was away), and a nest due here waits for its end (#187's case, #191's review)
for (const seed of seeds().slice(0, 2)) {
  const H = await makeGame({ scenario: 'games-first', seed }), { G, step, until } = H;
  calm(H);
  const got = box(H), A = G.save.area, other = G.areasOwned.find((x) => x !== A), end = G.director.holds.games?.t;
  step(4);
  const went = G.goToArea(other); until(() => !G.travelling && G.save.area === other, 20); step(1);
  const there = G.director.held(), back = G.goToArea(A);
  until(() => !G.travelling && G.save.area === A, 20);
  const here = G.director.held();
  G._eggDue = () => true; G._eggArea = () => A; // (a nest is due, for this place)
  let landed = null;
  for (let i = 0; i < 900 && landed == null; i++) { step(0.1); if (G.save.area === A && G.present?.kind === 'egg') landed = G.time; }
  R.back.push({ seed, got, other, went, back, there, here, end: end != null, after: landed == null ? null : +(landed - end).toFixed(1) });
}

const ok1 = (r) => !r.before.btn && !r.before.on && r.before.next === 'memory' && !r.before.opens && r.got === 'memory' && r.at.open && r.at.gameAt != null && Math.abs(r.at.gameAt - r.at.playT) < 5 && r.at.fresh.includes('memory')
  && r.arrive.shown && r.arrive.glow && r.arrive.skill === 'table' && r.arrive.twinkle;
check('the first game: two dinosaurs and a full meter, the box holds memory; the games button arrives with the hand, twinkling', R.first.every(ok1), R.first.map((r) => ({ seed: r.seed, before: r.before, got: r.got, at: r.at, arrive: r.arrive })));
check('…then nothing lands for the minute after it (a full meter waits) until he opens the table', R.first.every((r) => !r.held.present && !r.held.pending && !r.held.flying && r.after), R.first.map((r) => ({ seed: r.seed, held: r.held, after: r.after })));
check('…the table opens from his own park with exactly one picture, memory, twinkling, a hand on it; picking it starts memory, and the twinkles go',
  R.first.every((r) => r.m?.join() === 'memory*' && r.table.mode === 'table' && r.table.learned === 1 && r.table.hand === 'memory' && r.table.state.join() === 'memory' && r.picked.kind === 'memory' && !r.picked.fresh && r.picked.pick === 1 && !r.picked.twinkle),
  R.first.map((r) => ({ seed: r.seed, m: r.m, table: r.table, picked: r.picked })));
check('the next game: never before two other gifts, never before 15 minutes of play after the last; then his park\'s second game (who is it or hide and seek), the button glows again',
  R.next.every((r) => r.seq.slice(0, 3).every((x) => x && !isGame(x) && x !== '(nothing)' && x !== '(stuck)') && r.seq[3] === r.second && ['whois', 'hideseek'].includes(r.second) && r.t1 - r.t0 >= GAME_EVERY * 60 && r.again.glow && r.again.skill === 'table' && r.m2?.join() === `memory,${GAME_GIFTS[r.second]}*`),
  R.next);
check('one dinosaur: the box holds the ladder\'s next gift; no game, no button, no table', R.one.every((r) => r.got === r.want && r.got && !isGame(r.got) && !r.btn && !r.opens && !r.games.length), R.one);
check('a park from before the games (the old formats): its next gift box is memory, the button with it', R.old.every((r) => r.dinos < 2 || (r.got === 'memory' && r.games.join() === 'memory' && r.btn)), R.old);
check('a save written back by an older copy (memory in it, the button\'s flag gone): the button is back, quietly, and the table opens with memory', R.heal.every((r) => r.open && r.btn && !r.arrive && r.m?.join() === 'memory'), R.heal);
check('the lab stays a lab: a save and an address asking for it outside a test slot get his own games only (no button without one)',
  !R.lab[0].lab && R.lab[0].btn && R.lab[0].m?.map((x) => x.replace('*', '')).join() === 'memory,whois,hide' && R.lab[0].labs === '["games"]' && !R.lab[1].btn && !R.lab[1].opens, R.lab);
check('a transfer link keeps his games in their order, the button and what he learned (not the play clock of the last game); the park it opens has them on the table',
  R.link.every((r) => r.unlocked.join() === `memory,${r.second}` && r.order && r.open && r.learn.join() === r.was.join() && r.gameAt === undefined && r.btn && r.m3?.map((x) => x.replace('*', '')).join() === `memory,${GAME_GIFTS[r.second]}`), R.link);
check('a park with everything of its day: its stars cut to one box, memory at once; one box each time a game is due and none between; with every game in, nothing',
  R.all.every((r) => r.cut && r.seq.join() === r.first3.join() && r.first3[0] === 'memory' && r.extra === 0 && r.clamp && !r.last.present && !r.last.pending && r.last.allDone === true), R.all);
check('a reload with the box waiting, half way through its scene and after memory came: the same box, memory, the button, the twinkle, the play clock',
  R.reload.every((r) => r.landed && r.back && r.mid.pending === 'gift' && !r.mid.games.length && r.again && r.got === 'memory' && r.after.games.join() === 'memory' && r.after.btn && r.after.twinkle && r.after.gameAt && r.after.m?.join() === 'memory*'), R.reload);
check('at night a full meter sends no box and the table stays shut; in the morning the box comes', R.night.every((r) => !r.dark.present && !r.dark.pending && !r.dark.opens && r.day), R.night);
check('…the minute after a games box holds nothing back in another place: a nest waiting there lands within seconds of his going there',
  R.away.every((r) => r.got === 'memory' && r.held && r.went && r.landed != null && r.landed <= 10), R.away);
check('…and in its own place it holds on after a trip there and back: off there, on again here, a nest due here lands only once its minute is over',
  R.back.every((r) => r.got === 'memory' && r.other && r.went && r.back && !r.there && r.here && r.end && r.after != null && r.after >= 0 && r.after <= 15), R.back);
