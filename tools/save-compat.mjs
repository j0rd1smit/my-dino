// Old parks must open in the new game. This loads an example save of every past format
// version (tools/fixtures/save-v<N>.json), runs it through the same code the game uses
// (migrate + sanitize) and fails if anything a child would notice got lost: a dinosaur, its
// size, its clothes, an unlocked thing, the park's decorations, the settings.
//   node tools/save-compat.mjs        (also part of `npm run check` and of every deploy)
//
// When the save format changes: bump SAVE_VERSION, add a MIGRATIONS step, save a real
// example of the *previous* version as a new fixture, and describe below what must survive.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { migrate, sanitize, SAVE_VERSION, MIGRATIONS, OPEN_KEYS, encodeSave, decodeSave, AREA_IDS, AREA_ROOM, areasOwned, LINK_IDS, LATER_SIGHTS, SKILL_IDS, LEVEL_IDS, MARK_IDS, fromNewer } = await import(resolve(root, 'src/engine/save.js'));
const { SKILLS } = await import(resolve(root, 'src/ui/coach.js'));
const { stageForXp } = await import(resolve(root, 'src/dino/growth.js'));
const { knownTricks, tricksOf } = await import(resolve(root, 'src/dino/tricks.js'));
const { SPECIES } = await import(resolve(root, 'src/dino/species.js'));
const { PLACES, UNLOCK_ORDER, STEPS, parkOrder, parkSteps, parkGames, GAME_STEPS, TOY_SWAPS, FIRST_HAT, parkSeed, giftKind, FIRST_LADDER, expandLadder, boxPrice, RAMP_TOP, GAME_ORDER, GAME_GIFTS, GAME_DINOS, GAME_EVERY, GAME_GAP, isGame, nextGift, nextLadder, hasAll, giftCount } = await import(resolve(root, 'src/ladder.js'));
const { TOY_IDS } = await import(resolve(root, 'src/world/items.js'));
const { OUTFITS } = await import(resolve(root, 'src/dino/outfits.js'));
const { DECOR_IDS } = await import(resolve(root, 'src/world/decor.js'));

const problems = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** Every decoration of every area (format 5 keeps them per area). */
const allDecor = (s) => Object.values(s.areas ?? {}).flatMap((A) => A?.decor ?? []);
/** The present waiting somewhere (format 5: per area). */
const anyPending = (s) => Object.values(s.areas ?? {}).map((A) => A?.pending).find(Boolean) ?? null;
/** Is every area within its room, and does everybody live in an area he has? */
const areasOk = (s) => s.dinos.every((d) => areasOwned(s).includes(d.area)) && AREA_IDS.every((id) => s.dinos.filter((d) => d.area === id).length + (s.areas[id]?.pending?.kind === 'egg' ? 1 : 0) <= AREA_ROOM)
  && areasOwned(s).includes(s.area);
/** Decorations after a transfer link: the same things, each within a finger of where it stood (positions travel rounded). */
const sameDecor = (a, b) => a.length === b.length && a.every((d, i) => d.id === b[i].id && Math.abs(d.u - b[i].u) < 0.011 && Math.abs(d.v - b[i].v) < 0.011);

/** How big each dinosaur was in each past version (0 baby, 1 kid, 2 grown-up). */
const STAGE_IN = {
  1: (xp) => (xp >= 50 ? 2 : xp >= 10 ? 1 : 0),
};

for (let v = 1; v < SAVE_VERSION; v++) check(typeof MIGRATIONS[v] === 'function', `no migration step from version ${v} to ${v + 1}`);

const files = readdirSync(resolve(root, 'tools/fixtures')).filter((f) => /^save-v\d+.*\.json$/.test(f));
check(files.length > 0, 'no fixtures found');
for (let v = 1; v < SAVE_VERSION; v++) check(files.some((f) => f.startsWith(`save-v${v}`)), `no fixture for version ${v} (tools/fixtures/save-v${v}.json)`);

for (const file of files) {
  const old = JSON.parse(readFileSync(resolve(root, 'tools/fixtures', file), 'utf8'));
  const v = old.v ?? 1;
  const now = sanitize(migrate(JSON.parse(JSON.stringify(old))));
  const at = (what) => `${file}: ${what}`;
  check(now.v === SAVE_VERSION, at(`ends up as version ${now.v}, want ${SAVE_VERSION}`));
  check(now.dinos.length === old.dinos.length, at(`has ${now.dinos.length} dinosaurs, had ${old.dinos.length}`));
  for (const d of old.dinos) {
    const n = now.dinos.find((x) => x.id === d.id);
    if (!n) { problems.push(at(`dinosaur ${d.id} (${d.sp}) is gone`)); continue; }
    check(n.sp === d.sp && n.seed === d.seed, at(`dinosaur ${d.id} changed species or looks`));
    check(same(n.outfit, d.outfit), at(`${d.sp} lost its clothes`));
    const was = (STAGE_IN[v] ?? stageForXp)(d.xp), is = stageForXp(n.xp);
    check(is === was, at(`${d.sp} was stage ${was} and is now stage ${is} (xp ${d.xp} → ${n.xp})`));
    check(n.xp >= 0 && Number.isFinite(n.xp), at(`${d.sp} has a broken xp value`));
    // tricks (#108): a baby keeps the four it knows, a kid and a grown-up from before also know the jump
    const k = knownTricks(SPECIES[n.sp], n);
    check(tricksOf(SPECIES[n.sp]).every((x) => k.includes(x)) && (is === 0 || k.includes('jump')) && n.learn === 0, at(`${d.sp} (stage ${is}) does not know its tricks: ${k}`));
  }
  for (const u of old.unlocked ?? []) check(now.unlocked.includes(u), at(`unlocked "${u}" is gone`));
  // a park from before version 4 had every button from the start: it keeps them, and never gets an empty first gift
  // (the buttons there were then; `wash`, the sponge kept in the close-up, came later, #72, and arrives with the first mud;
  // `whistle` came with the areas' calling and arrives once somebody lives in another place; `games`, the table's, comes
  // with the first game, #191)
  if (v < 4) check(OPEN_KEYS.filter((k) => !['wash', 'whistle', 'games'].includes(k)).every((k) => now.open[k] === true) && now.unlocked.includes('look'), at('lost a button it used to have'));
  const decorIds = (list) => (list ?? []).map((x) => (typeof x === 'string' ? x : x.id)).sort();
  // (format 5: the park's decorations are in the area he was in; a dinosaur that moved to another area may get a copy of its favourite thing there)
  const kept = (v < 5 ? now.areas[now.area]?.decor : allDecor(now)) ?? [];
  check(same(decorIds(old.decor ?? allDecor(old)), decorIds(kept)), at(`decorations changed: had ${decorIds(old.decor ?? allDecor(old))}, has ${decorIds(kept)}`));
  check(allDecor(now).every((d) => Number.isFinite(d.u) && Number.isFinite(d.v) && Math.hypot(d.u, d.v) <= 3), at('a decoration has no proper place'));
  const wasP = old.pending ?? anyPending(old), isP = anyPending(now);
  if (wasP) check(isP?.kind === wasP.kind && same(isP.sp, wasP.sp), at('the unopened present is gone'));
  check(now.night === !!old.night, at('day / night changed'));
  check(now.area === (old.area ?? old.theme ?? 'valley'), at(`the place changed: was ${old.area ?? old.theme}, is ${now.area}`));
  check(areasOk(now), at(`an area is too full, or somebody lives in a place he has not got: ${JSON.stringify(now.dinos.map((d) => d.area))}`));
  check(now.stars === old.stars && now.rewards === old.rewards, at('stars or presents count changed'));
  for (const [k, val] of Object.entries(old.settings ?? {})) check(now.settings[k] === val, at(`setting "${k}" changed`));
  // loading twice must not change anything any more
  check(same(sanitize(migrate(JSON.parse(JSON.stringify(now)))), now), at('is not stable: loading it a second time changes it'));
  // and it must survive the trip to another device
  const moved = await decodeSave(await encodeSave(now));
  check(moved.dinos.length === now.dinos.length && moved.dinos.every((d, i) => d.sp === now.dinos[i].sp && d.seed === now.dinos[i].seed && stageForXp(d.xp) === stageForXp(now.dinos[i].xp) && d.area === now.dinos[i].area && same(d.outfit, now.dinos[i].outfit)), at('does not survive a transfer link'));
  check(AREA_IDS.every((id) => sameDecor(moved.areas[id]?.decor ?? [], now.areas[id]?.decor ?? [])), at('decorations do not survive a transfer link'));
  check(same(anyPending(moved), anyPending(now)), at('the waiting present does not survive a transfer link'));
  check(moved.area === now.area && same(moved.unlocked, now.unlocked) && moved.stars === now.stars && moved.rewards === now.rewards && moved.nextId === now.nextId, at('the place, the unlocks or the stars do not survive a transfer link'));
  check(same(moved.open, now.open), at('buttons do not survive a transfer link'));
  check(Array.isArray(now.found) && same(moved.found, now.found), at('the things found with the binoculars do not survive a transfer link'));
  check(same(moved.sights, now.sights) && Math.abs(moved.sightAt - now.sightAt) <= 0.5, at('the later sights that arrived do not survive a transfer link'));
  check(moved.dinos.every((d, i) => same(d.tricks, now.dinos[i].tricks)), at('the tricks they know do not survive a transfer link'));
}

// tricks learned as it grows (#108): a learned trick is never lost – kept in the save, cleaned up, carried by a link; a
// kid and a grown-up know the jump; the care counted since growing up (learn) travels too; old links without them open
{
  const s = sanitize({ v: SAVE_VERSION, dinos: [{ id: 1, sp: 'trex', xp: 5 }, { id: 2, sp: 'triceratops', xp: 30 },
    { id: 3, sp: 'parasaurolophus', xp: 200, tricks: ['jump', 'flop', 'roll'], learn: 75.5, trickNew: 'roll' },
    { id: 4, sp: 'stegosaurus', xp: 90, tricks: ['flop', 7, 'Not!', 'flop'], learn: 'x', trickNew: 'roll' }] });
  check(same(s.dinos.map((d) => d.tricks), [[], ['jump'], ['jump', 'flop', 'roll'], ['jump', 'flop']]), `learned tricks are not kept or cleaned up: ${JSON.stringify(s.dinos.map((d) => d.tricks))}`);
  check(s.dinos[2].learn === 75.5 && s.dinos[2].trickNew === 'roll' && s.dinos[3].learn === 0 && !('trickNew' in s.dinos[3]), `learn / trickNew are not kept or cleaned up: ${JSON.stringify(s.dinos.map((d) => [d.learn, d.trickNew]))}`);
  check(knownTricks(SPECIES.trex, s.dinos[0]).join() === 'bow,sit,spin,speak' && knownTricks(SPECIES.parasaurolophus, s.dinos[2]).join() === 'paw,sit,spin,speak,jump,flop,roll', `known tricks: ${knownTricks(SPECIES.parasaurolophus, s.dinos[2])}`);
  check(same(sanitize(migrate(JSON.parse(JSON.stringify(s)))), s), 'a save with learned tricks is not stable: loading it a second time changes it');
  const moved = await decodeSave(await encodeSave(s));
  check(moved.dinos.every((d, i) => same(d.tricks, s.dinos[i].tricks) && Math.abs(d.learn - s.dinos[i].learn) < 0.11), `learned tricks do not survive a transfer link: ${JSON.stringify(moved.dinos.map((d) => [d.tricks, d.learn]))}`);
}

// the test scenarios (dev/scenarios.json, dev/scenarios.html) all open, keep every dinosaur and keep the areas' rules
{
  const list = JSON.parse(readFileSync(new URL('../dev/scenarios.json', import.meta.url), 'utf8'));
  const ids = new Set();
  for (const sc of list) {
    check(typeof sc.id === 'string' && /^[a-z0-9-]+$/.test(sc.id) && !ids.has(sc.id) && sc.title && sc.test, `scenario ${sc.id}: needs a unique id (a-z, 0-9, -), a title and what to test`);
    ids.add(sc.id);
    const raw = JSON.parse(JSON.stringify(sc.save)); raw.unlocked = expandLadder(raw.unlocked); // ("*": the whole gift ladder, as src/main.js reads it)
    const s = sanitize(migrate(raw));
    check(s.dinos.length === (sc.save.dinos ?? []).length && areasOk(s), `scenario ${sc.id}: does not open as written (${s.dinos.length} of ${(sc.save.dinos ?? []).length} dinosaurs)`);
    // "everything" is the late game: every species there and grown up (else a nest arrives and the tests that use it wait on it)
    if (sc.id === 'everything') {
      const miss = Object.keys(SPECIES).filter((sp) => !s.dinos.some((d) => d.sp === sp && stageForXp(d.xp ?? 0) === 2));
      check(!miss.length, `scenario everything: add ${miss.join(', ')} as a grown-up (and its favourite thing to unlocked), so no nest comes`);
    }
  }
}

// a nest that must move never lands on a gift box waiting in another area (review of the areas), and a present waiting in a
// place he has not got opens that place (else he could never reach it, and a nest there would stop the eggs for ever)
{
  const sp = ['trex', 'triceratops', 'stegosaurus', 'brachiosaurus'];
  const s = sanitize({ v: SAVE_VERSION, area: 'valley', unlocked: ['beach'], areas: { valley: { decor: [], pending: { kind: 'egg', sp: ['spinosaurus'] } }, beach: { decor: [], pending: { kind: 'gift', sp: [] } } }, dinos: sp.map((x, i) => ({ id: i + 1, sp: x, xp: 30, area: 'valley' })) });
  check(s.areas.beach.pending?.kind === 'gift' && Object.entries(s.areas).filter(([, A]) => A?.pending?.kind === 'egg').map(([k]) => k).join() === 'snow' && s.unlocked.includes('snow'), `a moving nest took the place of a waiting gift box: ${JSON.stringify(s.areas)}`);
  const t = sanitize({ v: SAVE_VERSION, area: 'valley', unlocked: [], areas: { snow: { decor: [], pending: { kind: 'egg', sp: ['trex'] } } }, dinos: [{ id: 1, sp: 'stegosaurus', xp: 30, area: 'valley' }] });
  check(t.unlocked.includes('snow'), 'a nest waiting in a place he has not got: that place does not open');
}

// a transfer link carries a checksum (#97): a damaged code is refused rather than opened as a slightly different park;
// and xp travels to a tenth, rounded down, so a link never pushes a dinosaur over a stage it has not grown to
{
  const s = sanitize({ v: SAVE_VERSION, stars: 7, dinos: [{ id: 1, sp: 'trex', seed: 5, xp: 19.96 }, { id: 2, sp: 'stegosaurus', seed: 9, xp: 50 }] });
  const code = await encodeSave(s), back = await decodeSave(code);
  check(back.dinos.map((d) => stageForXp(d.xp)).join() === s.dinos.map((d) => stageForXp(d.xp)).join() && Math.abs(back.dinos[0].xp - 19.96) < 0.1, `xp does not travel to a tenth without changing its stage: ${back.dinos.map((d) => d.xp)}`);
  let opened = 0, tried = 0;
  for (let i = 1; i < code.length; i += 3) for (const c of ['A', '_', 'z']) {
    if (code[i] === c) continue;
    tried++;
    // (t is when it was opened, not part of the park: a change in the last letter's spare bits opens the same park a few ms later)
    try { const d = await decodeSave(code.slice(0, i) + c + code.slice(i + 1)); if (JSON.stringify({ ...d, t: 0 }) !== JSON.stringify({ ...back, t: 0 })) opened++; } catch { /* refused: good */ }
  }
  check(opened === 0, `${opened} of ${tried} damaged codes opened as a different park`);
}

// what was found with the binoculars is kept (a list of ids; junk in it is dropped), and travels with the save
{
  const s = sanitize({ v: SAVE_VERSION, dinos: [], found: ['turtle', 'moon', 'turtle', 7, null, 'Not An Id', 'x'.repeat(99)] });
  check(same(s.found, ['turtle', 'moon']), `found list is not cleaned up: ${JSON.stringify(s.found)}`);
  check(same((await decodeSave(await encodeSave(s))).found, ['turtle', 'moon']), 'found list does not survive a transfer link');
  check(same(sanitize({ v: SAVE_VERSION, dinos: [] }).found, []), 'a save without a found list does not get an empty one');
}

// two babies (#186): a baby's clock (babyAt, the play time it hatched at) is kept when it is a real number within
// 0 … playT; any other (none: a park from before, a link; a string, a boolean, a list, below 0, past playT) starts it at
// the park's own play time, never at an old hatch (eggAt) or near 0, so nothing comes at once; a kid keeps none.
// twoBabies (the park keeps two babies) only as true. Both stable on a second load; a link carries twoBabies (true only,
// #189/#191: in the link's last element) but no clocks (they start again where it opens, as eggAt's). An older copy keeps
// both: they are not in its SKIP. (Whether a park from
// before stays on the one-baby rule once the game runs, its two babies too: tools/sim/babies.test.mjs, "old saves".)
{
  const odd = ['x', '', false, true, [], [5], '1e3', '100', -1, -5, null, NaN, Infinity, 9000.01, { v: 3 }];
  const s = sanitize({ v: SAVE_VERSION, playT: 9000, eggAt: 100, twoBabies: true, dinos: [{ id: 1, sp: 'trex', xp: 90, babyAt: 50 }, { id: 2, sp: 'triceratops', xp: 3, babyAt: 8000.5 },
    { id: 3, sp: 'stegosaurus', xp: 0 }, { id: 4, sp: 'velociraptor', xp: 1, babyAt: 0 }, { id: 5, sp: 'brachiosaurus', xp: 2, babyAt: 9000 },
    ...odd.map((babyAt, i) => ({ id: 6 + i, sp: 'ankylosaurus', xp: 19.99, babyAt }))] });
  check(same(s.dinos.map((d) => d.babyAt), [undefined, 8000.5, 9000, 0, 9000, ...odd.map(() => 9000)]) && s.twoBabies === true, `the babies' clocks are not kept, started or cleaned up: ${JSON.stringify([s.dinos.map((d) => d.babyAt), s.twoBabies])}`);
  check(['yes', 'true', 1, false, [true], {}, null].every((twoBabies) => sanitize({ v: SAVE_VERSION, dinos: [], twoBabies }).twoBabies === undefined), 'a wrong twoBabies is kept');
  // (the play clock itself: a finite number only, or every baby's clock would be Infinity and its growth NaN: review of #186)
  const oddT = [Infinity, -Infinity, NaN, '1e400', 'Infinity', true, [], {}, -3, null, 'x'];
  const T = oddT.map((playT) => sanitize({ v: SAVE_VERSION, playT, dinos: [{ id: 1, sp: 'trex', xp: 1 }] }));
  check(T.every((x) => x.playT === 0 && x.dinos[0].babyAt === 0) && sanitize({ v: SAVE_VERSION, playT: '4500', dinos: [] }).playT === 4500 && JSON.parse(JSON.stringify(T)).every((x) => x.playT === 0),
    `an odd play clock is kept: ${JSON.stringify(T.map((x) => [x.playT, x.dinos[0].babyAt]))}`);
  check(same(sanitize(migrate(JSON.parse(JSON.stringify(s)))), s), 'a save with the babies\' clocks changes when it is loaded again');
  for (const file of files) {
    const now = sanitize(migrate(JSON.parse(readFileSync(resolve(root, 'tools/fixtures', file), 'utf8'))));
    check(now.dinos.every((d) => (stageForXp(d.xp) === 0 ? d.babyAt === now.playT : d.babyAt === undefined)) && now.twoBabies === undefined, `${file}: its babies' clocks do not start at its play time (${now.playT}): ${JSON.stringify(now.dinos.map((d) => d.babyAt))}`);
  }
  const m = await decodeSave(await encodeSave(s));
  check(m.dinos.every((d) => (stageForXp(d.xp) === 0 ? d.babyAt === m.playT : d.babyAt === undefined)) && m.twoBabies === true, `a link's babies' clocks do not start at its play time, or it loses the two babies: ${JSON.stringify([m.playT, m.dinos.map((d) => d.babyAt), m.twoBabies])}`);
  const one = await decodeSave(await encodeSave({ ...s, twoBabies: undefined }));
  check(one.twoBabies === undefined, 'a link of a park with one baby opens with two');
}

// the games against the dinosaur (#189): his level on their ladder (dino/ladder.js), { v: 2, lo: { lv, step, dir, wins },
// t, last, streak, won, lost, tied, left, childFirst }. A record from before it ({ s, step, pairs, … }: an old lab save)
// starts at the floor with a 2-rung step, its counts and who starts kept; odd values are cleaned (NaN, a string, out of
// range); stable on a second load.
{
  const old = { memory: { s: 0.6, step: 0.1, dir: 1, wins: 2, pairs: 7, last: [1, 0], streak: 0, won: 9, lost: 4, tied: 1, left: 2, childFirst: false }, ttt: { s: 0.3, won: 3 }, connect4: { s: 0.05 } };
  const g = sanitize(migrate({ ...JSON.parse(readFileSync(resolve(root, 'tools/fixtures/save-v6.json'), 'utf8')), games: old })).games;
  const floor = (m) => m?.v === 2 && m.lo.lv === 0 && m.lo.step === 2 && m.lo.dir === 0 && m.lo.wins === 0 && m.streak === 0 && !('s' in m) && !('pairs' in m);
  check(floor(g.memory) && floor(g.ttt) && floor(g.connect4) && g.memory.won === 9 && g.memory.lost === 4 && g.memory.tied === 1 && g.memory.left === 2 && g.memory.childFirst === false && g.ttt.won === 3 && g.connect4.childFirst === true,
    `an old lab save's games against the dinosaur do not start at the floor with their counts: ${JSON.stringify(g)}`);
  const odd = { memory: { v: 2, lo: { lv: 'x', step: NaN, dir: 5, wins: -3 }, t: 'soon', last: 77, streak: 'many', won: -1, lost: 2.6, tied: null, left: [], childFirst: 'no' },
    ttt: { v: 2, lo: { lv: 40, step: 0.1, dir: -1, wins: 9 }, last: -4 }, connect4: { v: 2, lo: null }, mark: 'egg' };
  const h = sanitize(migrate({ v: SAVE_VERSION, dinos: [], games: odd })).games, M = h.memory, T = h.ttt;
  check(M.lo.lv === 0 && M.lo.step === 2 && M.lo.dir === 0 && M.lo.wins === 0 && M.t === null && M.last === 13 && M.streak === 0 && M.won === 0 && M.lost === 3 && M.tied === 0 && M.left === 0 && M.childFirst === true
    && T.lo.lv === 9 && T.lo.step === 0.5 && T.lo.dir === -1 && T.lo.wins === 2 && T.last === 0 && h.connect4.lo.lv === 0 && h.connect4.lo.step === 2 && h.mark === 'egg',
    `odd values in the games' levels are kept: ${JSON.stringify(h)}`);
  const v2 = { memory: { v: 2, lo: { lv: 4.75, step: 0.72, dir: -1, wins: 0 }, t: 1767100000000, last: 5, streak: 1, won: 12, lost: 7, tied: 2, left: 1, childFirst: false } };
  const k = sanitize(migrate({ v: SAVE_VERSION, dinos: [], games: v2 }));
  check(same(k.games.memory, v2.memory) && same(sanitize(migrate(JSON.parse(JSON.stringify(k)))), k), `a level on the ladder changes when the save is loaded (again): ${JSON.stringify(k.games)}`);
}

// his levels travel with a link (#189, #191 answer 7): each game's rounded to a whole rung, the three against the dinosaur
// as a level with a step of one rung, the others as the shared rule's record; nothing else of the games' records. A park
// with no level and one baby makes the list as before (17 elements; an old link has no 18th and opens as before)
{
  const games = { memory: { v: 2, lo: { lv: 4.6, step: 0.5, dir: 1, wins: 1 }, won: 8, childFirst: false }, connect4: { v: 2, lo: { lv: 11.2, step: 1, dir: -1, wins: 0 } }, mark: 'egg',
    lv: { song: { lv: 3.4, sd: 0.6, n: 9 }, hide: { lv: 1.5, sd: 0.9 }, jigsaw: { lv: 'x' } } };
  const s = sanitize({ v: SAVE_VERSION, twoBabies: true, dinos: [{ id: 1, sp: 'trex', xp: 90 }], games });
  const list = async (save) => { const c = await encodeSave(save), b = Buffer.from(c.slice(1), 'base64url'); const t = c[0] === 'c' ? (await import('node:zlib')).inflateRawSync(b).toString() : b.toString(); return JSON.parse(t.slice(t.indexOf('|') + 1)); };
  const L = await list(s), m = await decodeSave(await encodeSave(s)), G = m.games ?? {};
  check(L.length === 18 && same(L[17], [1, [5, null, 11, null, null, 3, null, 2]]), `a link does not carry his levels and the two babies as its last element: ${JSON.stringify(L.at(-1))}`);
  check(G.memory?.v === 2 && G.memory.lo.lv === 5 && G.memory.lo.step === 1 && G.connect4.lo.lv === 11 && !G.ttt && G.lv?.song?.lv === 3 && G.lv.hide.lv === 2 && !G.lv.jigsaw && !('mark' in G) && G.memory.won === 0 && m.twoBabies === true,
    `his levels do not survive a transfer link: ${JSON.stringify([G, m.twoBabies])}`);
  check(same(sanitize(migrate(JSON.parse(JSON.stringify(m)))), m), 'a park opened from a link with levels changes when it is loaded again');
  const plain = sanitize({ v: SAVE_VERSION, dinos: [{ id: 1, sp: 'trex', xp: 90 }], games: { mark: 'egg', with: 1 } }), P = await list(plain), pm = await decodeSave(await encodeSave(plain));
  check(P.length === 17 && pm.games === undefined && pm.twoBabies === undefined, `a park without levels or two babies does not make the link it made before: ${P.length} elements, ${JSON.stringify([pm.games, pm.twoBabies])}`);
  // (a record whose level never moved, made the moment a game opened: left for the wrong game, a draw, a held ending; it
  // sends null and arrives as new, a 2-rung step: the review of #189 step 4. One that moved and came back to the floor: 0)
  const as = (games) => sanitize({ v: SAVE_VERSION, dinos: [{ id: 1, sp: 'trex', xp: 90 }], games: { mark: 'egg', ...games } });
  const fresh = { v: 2, lo: { lv: 0, step: 2, dir: 0, wins: 0 }, t: 5, last: 0, streak: 0, won: 0, lost: 0, tied: 0, left: 0, childFirst: true };
  const still = as({ ttt: { ...fresh, left: 1 }, memory: { ...fresh, tied: 2, won: 1 }, connect4: fresh }), SL = await list(still), sm = await decodeSave(await encodeSave(still));
  const back = as({ ttt: { ...fresh, lo: { lv: 0, step: 1.2, dir: -1, wins: 0 }, lost: 3 } }), BL = await list(back), bm = await decodeSave(await encodeSave(back));
  check(SL.length === 17 && sm.games === undefined && BL.length === 18 && same(BL[17], [0, [null, 0]]) && bm.games?.ttt?.lo.lv === 0 && bm.games.ttt.lo.step === 1,
    `a game whose level never moved does not travel as none (it would arrive at the floor with a 1-rung step), or one back at the floor does not travel as rung 0: ${JSON.stringify([SL.length, sm.games, BL.at(-1), bm.games])}`);
  // (and the other side of "never moved": one game from a new record, by the ladder itself. A win: rung 1, its step still
  // 2; a loss: still at the floor with its step 2, but it moved (dir −1): rung 0 travels)
  const { LADDERS } = await import(resolve(root, 'src/dino/ladder.js'));
  const one = (r) => { const x = LADDERS.ttt.fresh(); LADDERS.ttt.end(x, { r, bl: 0, dec: 0 }, 0, 1); return x; };
  const won = as({ ttt: one(1) }), WL = await list(won), wm = await decodeSave(await encodeSave(won));
  const lost = as({ ttt: one(-1) }), LL = await list(lost), lm = await decodeSave(await encodeSave(lost));
  check(same(one(1).lo, { lv: 1, step: 2, dir: 1, wins: 1 }) && same(WL[17], [0, [null, 1]]) && wm.games?.ttt?.lo.lv === 1 && wm.games.ttt.lo.step === 1
    && same(one(-1).lo, { lv: 0, step: 2, dir: -1, wins: 0 }) && same(LL[17], [0, [null, 0]]) && lm.games?.ttt?.lo.lv === 0 && lm.games.ttt.lo.step === 1,
    `one game from a new record does not travel (a win: rung 1; a loss: rung 0, it moved): ${JSON.stringify([one(1).lo, WL.at(-1), wm.games?.ttt?.lo, one(-1).lo, LL.at(-1), lm.games?.ttt?.lo])}`);
  check(LEVEL_IDS.slice(0, 8).join() === 'memory,ttt,connect4,whois,jigsaw,song,spotdiff,hide', 'LEVEL_IDS changed: a game may only be added at the end (old links would give his level to another game)');
  // his mark in tic-tac-toe and connect four travels too (#224): its MARK_IDS index as the last element's third, only when
  // it is not the first (binoculars, what a new park shows); alone it makes the 18th element by itself. A link without it
  // (older, or binoculars) and an index this copy does not know open with binoculars.
  const marked = (mark, extra = {}) => sanitize({ v: SAVE_VERSION, dinos: [{ id: 1, sp: 'trex', xp: 90 }], ...extra, games: { mark, ...(extra.games ?? {}) } });
  const KL = await list(marked('star')), km = await decodeSave(await encodeSave(marked('star')));
  const BKL = await list(marked('heart', { twoBabies: true, games: { lv: { song: { lv: 3, sd: 0.6 } } } })), bkm = await decodeSave(await encodeSave(marked('heart', { twoBabies: true, games: { lv: { song: { lv: 3, sd: 0.6 } } } })));
  const DL = await list(marked('binoc'));
  check(KL.length === 18 && same(KL[17], [0, [], 3]) && km.games?.mark === 'star' && same(sanitize(migrate(JSON.parse(JSON.stringify(km)))), km)
    && same(BKL[17], [1, [null, null, null, null, null, 3], 2]) && bkm.games?.mark === 'heart' && bkm.games.lv?.song?.lv === 3 && bkm.twoBabies === true
    && DL.length === 17,
    `his mark does not travel with a link (alone, with levels and two babies), or binoculars make a longer link: ${JSON.stringify([KL.at(-1), km.games, BKL.at(-1), bkm.games, DL.length])}`);
  const raw = (extra) => { const c = JSON.parse(JSON.stringify(KL)); c[17] = extra; return c; };
  const fromRaw = async (L2) => { const text = JSON.stringify(L2); let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193); const sum = ((h >>> 0) & 0xffffff).toString(36); return decodeSave('k' + Buffer.from(sum + '|' + text).toString('base64url')); };
  const odd = await Promise.all([[0, [], 99], [0, [], 'star'], [0, [], -1], [0, [], 2.5], [0, []]].map((e) => fromRaw(raw(e)).catch((e2) => ({ err: String(e2) }))));
  check(odd.every((m2) => !m2.err && m2.games?.mark === undefined), `a mark this copy does not know (or none) does not open as binoculars: ${JSON.stringify(odd.map((m2) => m2.err ?? m2.games))}`);
  check(MARK_IDS.slice(0, 5).join() === 'binoc,apple,heart,star,flower', 'MARK_IDS changed: a mark may only be added at the end (old links would give him another mark)');
  // (a game alone's ladder that grew, #189: a level travels with its ladder's version (the last element's fifth part,
  // after the mark and the counts: 0 and [] when only it needs them), so it is not mapped twice on arrival; a level of the first ladder sends none, and a park whose levels are all of it makes the link it made before)
  const grown = as({ lv: { whois: { lv: 9.4, sd: 0.6, v: 2 }, song: { lv: 3.4, sd: 0.6 }, hide: { lv: 7, v: 3 } } }), GL = await list(grown), gm = await decodeSave(await encodeSave(grown));
  const first = as({ lv: { whois: { lv: 2.4, sd: 0.6 } } }), FL = await list(first), fm = await decodeSave(await encodeSave(first));
  // (all five parts at once, each in its place: the mark, the counts and the version)
  const all5 = as({ mark: 'star', well: { whois: 3 }, lv: { whois: { lv: 9.4, sd: 0.6, v: 2 } } }), AL = await list(all5), am = await decodeSave(await encodeSave(all5));
  check(same(AL[17], [0, [null, null, null, 9], 3, [0, 0, 0, 3], [null, null, null, 2]]) && am.games?.mark === 'star' && same(am.games.well, { whois: 3 }) && am.games.lv?.whois?.v === 2 && am.games.lv.whois.lv === 9,
    `the mark, the counts and a level's version do not travel together: ${JSON.stringify([AL.at(-1), am.games])}`);
  const oddV = await decodeSave(await encodeSave(as({ lv: { whois: { lv: 3, v: 2.5 }, jigsaw: { lv: 3, v: 'x' } } })));
  check(same(GL[17], [0, [null, null, null, 9, null, 3, null, 7], 0, [], [null, null, null, 2, null, null, null, 3]]) && gm.games?.lv?.whois?.v === 2 && gm.games.lv.whois.lv === 9 && gm.games.lv.hide.v === 3 && !('v' in gm.games.lv.song)
    && same(FL[17], [0, [null, null, null, 2]]) && !('v' in fm.games.lv.whois) && !('v' in oddV.games.lv.whois) && !('v' in oddV.games.lv.jigsaw),
    `a level does not travel with its ladder's version (or one of the first ladder sends one): ${JSON.stringify([GL.at(-1), gm.games?.lv, FL.at(-1), fm.games?.lv, oddV.games?.lv])}`);
}

// a longer ladder keeps a known level's difficulty (#189, notes/games/pt3/levels.md 4 step 6): a record carries the version
// of the ladder it was made on (none: 1); dino/skill.js clean walks an older one up through the game's OLD_TO_NEW tables,
// its level (as far from the new place of the rung it rounds to as it was from the old one, so he plays the same game:
// the review of step 6, A2; past the old top: as far past), last rung, cap and quit
// rung; a record of this ladder or a newer copy's stays as it is; a new one gets the version; stable on a second clean
{
  const SK = await import(resolve(root, 'src/dino/skill.js'));
  const spec = { v: 3, OLD_TO_NEW: { 1: [1, 3, 5], 2: [0, 1, 2, 3, 4, 6, 7] } }, two = { v: 2, OLD_TO_NEW: { 1: [1, 3, 5] } };
  const a = SK.clean({ lv: 1.5, sd: 0.6, last: 1, cap: 2, quit: 0, n: 4, ys: [0.3] }, 0, two), b = SK.clean({ lv: 2.4, last: 2 }, 0, two), c = SK.clean({ lv: 1.5, last: 2, cap: 2 }, 0, spec);
  const kept = SK.clean({ lv: 4.2, last: 4, v: 2 }, 0, two), newer = SK.clean({ lv: 4.2, v: 5 }, 0, two), plain = SK.clean({ lv: 1.5, last: 1 }), fresh = SK.clean(null, 2, two);
  // (a table missing: the walk stops where it is, the record keeping the version it reached, not this one: review of #189
  // step 5. And every game's spec of a grown ladder has a table for each older version: old rung → new rung, whole rungs
  // that never go down, on the ladder (the last one's within its top), so no game's old levels are tagged and not mapped)
  const gap = SK.clean({ lv: 1.5, last: 1 }, 0, { v: 3, OLD_TO_NEW: { 2: [0, 1, 2, 3] } }), half = SK.clean({ lv: 1.5, last: 1 }, 0, { v: 3, OLD_TO_NEW: { 1: [1, 3, 5] } });
  // (an older record never played (n 0, made when a game opened) at its floor starts fresh at the start, so he sees the
  // new floor (the review of #194); one played there, one never played higher up (who is it's start from the lab), and
  // one with no count (a transfer link's) are mapped)
  const unplayed = SK.clean({ lv: 0.2, sd: 0.8, n: 0, ys: [], last: null }, 0, two), unplayedAt = SK.clean({ lv: 0, n: 0 }, 2, two), played0 = SK.clean({ lv: 0, n: 3, last: 0 }, 0, two);
  const high0 = SK.clean({ lv: 2, n: 0 }, 0, two), linked = SK.clean({ lv: 0, sd: 0.8 }, 0, two), sameV = SK.clean({ lv: 0, n: 0, v: 2 }, 0, two);
  check(unplayed.lv === 0 && unplayed.v === 2 && unplayed.n === 0 && unplayedAt.lv === 2 && unplayedAt.v === 2 && played0.lv === 1 && played0.last === 1 && high0.lv === 5 && linked.lv === 1 && linked.v === 2 && sameV.lv === 0,
    `an older record never played at its floor is mapped up (he would never see the new floor), or one played, higher up or from a link is not: ${JSON.stringify({ unplayed, unplayedAt, played0, high0, linked, sameV })}`);
  const { PLUGINS } = await import(resolve(root, 'src/scenes/games/index.js')), { SPEC: HS } = await import(resolve(root, 'src/scenes/games/hide.js'));
  const specs = [...Object.entries(PLUGINS).filter(([, P]) => P.skill).map(([k, P]) => [k, P.skill]), ['hide', HS]], noTable = [];
  // (the rungs of each game's older ladders, by version: first ladders of notes/games/pt3/levels.md 3.1–3.5; a ladder that
  // grows again adds its version here)
  const OLD_RUNGS = { whois: { 1: 7 }, jigsaw: { 1: 8 }, spotdiff: { 1: 7 }, song: { 1: 8 }, hide: { 1: 5 } };
  for (const [k, sp] of specs) {
    if (sp.v != null && !(Number.isInteger(sp.v) && sp.v >= 1)) { noTable.push({ k, v: sp.v }); continue; }
    for (let u = 1; u < (sp.v ?? 1); u++) {
      const m = sp.OLD_TO_NEW?.[u];
      // (one entry for each rung of that older ladder: a table one short would send its top rung past it by +1 a rung,
      // and pass; the review of step 6, B7)
      const len = OLD_RUNGS[k]?.[u], top = sp.max ?? sp.top;
      if (!Array.isArray(m) || m.length < 2 || !m.every((r, i) => Number.isInteger(r) && r >= 0 && (i === 0 || r >= m[i - 1])) || (u === sp.v - 1 && m.at(-1) > top) || m.length !== len) noTable.push({ k, u, m, top, len });
    }
  }
  check(gap.lv === 1.5 && gap.last === 1 && !('v' in gap) && half.lv === 4.5 && half.last === 5 && half.v === 2 && specs.length >= 4 && specs.some(([k]) => k === 'hide') && !noTable.length,
    `a game's grown ladder has no table for an older version (its old levels would be tagged new and never mapped), or a missing table still tags the record: ${JSON.stringify({ gap, half, noTable, specs: specs.map(([k, sp]) => [k, sp.v]) })}`);
  // (a level plays the rung it rounds to, and lands as far from that rung's new place: he plays the game he played before,
  // never a new rung above it; spread evenly between two new places, old 3.4 of who is it played new 7, a kid's skeleton,
  // where old 3 is new 6 (the review of step 6, A2). Every game's table, its old levels a tenth apart, past its top too.
  // And an older record with no level (a NaN the save tidied to null) starts at `start`, a rung of this ladder already,
  // not mapped again as if it were an old one (B5))
  // (and through the pick itself: an old record's level, last rung, gallop and free fall each mapped on its own dealt
  // another game whenever his level did not round to his last rung (3.4 after an explore of rung 4: new 8, where old 3
  // went to 6; the review of the step 6 fixes, 3). Every old level a tenth apart, last rungs up to 2 away, the run of
  // clean games 0 to 2, with and without the free fall and a cap: his first game here is the rung the old pick would
  // have dealt, where it went)
  const moved = [];
  for (const [k, sp] of specs) for (let u = 1; u < (sp.v ?? 1); u++) {
    const m = sp.OLD_TO_NEW?.[u] ?? [], n = m.length - 1;
    for (let i = 0; i <= n * 10 + 4; i++) {
      const x = i / 10, y = SK.remap(x, m);
      if (Math.round(y) !== m[Math.min(n, Math.round(x))] || Math.abs((y - Math.round(y)) - (x - Math.round(x))) > 1e-9) moved.push({ k, x, y });
      if (u !== (sp.v ?? 1) - 1) continue; // (the pick: from the last older ladder to this one)
      // (a cap that holds today, and one set four days ago that the old pick would have let go (the third review, 2))
      for (let last = Math.round(x) - 2; last <= Math.round(x) + 2; last++) for (const run of [0, 1, 2]) for (const fall of [false, true]) for (const [cap, capDay] of [[null, null], [last, 5], [last, 1]]) {
        if (last < 0 || last > n || (cap != null && cap < 0)) continue;
        let d = Math.max(fall ? 0 : last - 1, Math.min(Math.round(x), last + SK.upTo(run))); if (cap != null && capDay === 5) d = Math.min(d, cap); d = Math.max(0, Math.min(n, d));
        const rec = SK.clean({ lv: x, sd: 1.1, last, run, fall, cap, capDay, day: 5, n: 6, ys: [] }, 0, sp), got = SK.pick(rec, sp, 5, () => 0.99).rung;
        if (got !== m[d]) moved.push({ k, x, last, run, fall, cap, want: m[d], got });
      }
    }
  }
  const bare = [SK.clean({ n: 3, last: 2, sd: 0.6 }, 5, HS), SK.clean({ lv: null, n: 3, last: 2 }, 5, HS)];
  check(!moved.length && specs.length >= 5 && bare.every((x) => x.lv === 5 && x.v === HS.v && x.last === HS.OLD_TO_NEW[1][2]),
    `an old level does not play the game it played before (a new rung above its old one), or an older record with no level is mapped from its start: ${JSON.stringify({ moved: moved.slice(0, 5), bare })}`);
  check(a.lv === 4.5 && a.last === 5 && a.cap === 5 && a.quit === 1 && a.v === 2 && a.sd === 0.6 && a.n === 4 && same(a.ys, [0.3]) && b.lv === 5.4 && b.last === 5
    && c.lv === 5.5 && c.last === 6 && c.cap === 6 && c.v === 3 && kept.lv === 4.2 && kept.last === 4 && kept.v === 2 && newer.lv === 4.2 && newer.v === 5
    && plain.lv === 1.5 && !('v' in plain) && fresh.lv === 2 && fresh.v === 2 && !('v' in SK.clean(null)) && same(SK.clean(a, 0, two), a) && SK.remap(0, [1, 3]) === 1 && SK.remap(-2, [1, 3]) === 1,
    `an old level does not land on its rung of the longer ladder: ${JSON.stringify({ a, b, c, kept, newer, plain, fresh })}`);
}

// spot the difference's longer ladder (#194, levels.md 3.3): its rungs 1–7 are the old 0–6, so an old record (no version)
// keeps its difficulty: a level of 3.4 (four differences, one may be small) plays rung 4.4's, its last rung, cap and quit
// one up; a level past the old top stays as far past it; one from this ladder (v 2: a park saved after #194, or a link
// from it) is not mapped again; a new record starts at the bottom (two big ones) and says its version; the transfer link
// carries a v-2 level with its version, so it arrives on the same rung
{
  const SK = await import(resolve(root, 'src/dino/skill.js'));
  const SD = (await import(resolve(root, 'src/scenes/games/spotdiff.js'))).default.skill;
  const old = SK.clean({ lv: 3.4, sd: 0.6, last: 3, cap: 2, quit: 3, n: 12, ys: [0.2] }, 0, SD), top = SK.clean({ lv: 6.4, last: 6 }, 0, SD), low = SK.clean({ lv: 0, last: 0 }, 0, SD);
  const now = SK.clean({ lv: 3.4, last: 3, v: 2 }, 0, SD), fresh = SK.clean(null, 0, SD);
  const as = (games) => sanitize({ v: SAVE_VERSION, dinos: [{ id: 1, sp: 'trex', xp: 90 }], games: { mark: 'egg', ...games } });
  const sent = as({ lv: { spotdiff: { lv: 5.2, sd: 0.6, last: 5, v: 2 } } }), arrived = await decodeSave(await encodeSave(sent)), back = SK.clean(arrived.games?.lv?.spotdiff, 0, SD);
  const before = as({ lv: { spotdiff: { lv: 5.2, sd: 0.6, last: 5 } } }), arrivedOld = SK.clean((await decodeSave(await encodeSave(before))).games?.lv?.spotdiff, 0, SD);
  check(SD.v === 2 && old.lv === 4.4 && SK.pick(JSON.parse(JSON.stringify(old)), SD, null, () => 0.99).rung === 3 && old.cap === 3 && old.quit === 4 && old.v === 2 && old.n === 12 && top.lv === 7.4 && top.last === 7 && low.lv === 1 && low.last === 1
    && now.lv === 3.4 && now.last === 3 && fresh.lv === 0 && fresh.v === 2 && back.lv === 5 && back.v === 2 && arrived.games?.lv?.spotdiff?.v === 2 && arrivedOld.lv === 6 && arrivedOld.v === 2,
    `spot the difference: an old level does not keep its difficulty on the longer ladder: ${JSON.stringify({ old, top, low, now, fresh, back, arrivedOld })}`);
}

// a park from before the longer ladders (#189 step 6; tools/fixtures/save-v7-levels.json: his levels of the games alone
// on their first ladders, with no version): each game alone's record opens on the rung its OLD_TO_NEW gives (the table's
// clean, with the game's own spec, as the table and the park's hide and seek do), its last rung, cap and quit rung too;
// its next game is dealt from there (the gallop: at most his last rung + 2 after one clean game); a second clean keeps it.
// Who is it's own record (the lab's level, on the first ladder) stays as it was, and its start maps it; hide and seek's too
{
  const SK = await import(resolve(root, 'src/dino/skill.js'));
  const old = JSON.parse(readFileSync(resolve(root, 'tools/fixtures/save-v7-levels.json'), 'utf8')), now = sanitize(migrate(JSON.parse(JSON.stringify(old))));
  const W = (await import(resolve(root, 'src/scenes/games/whois.js'))).default, JG = (await import(resolve(root, 'src/scenes/games/jigsaw.js'))).default;
  const SO = (await import(resolve(root, 'src/scenes/games/song.js'))).default;
  const { SPEC: HS } = await import(resolve(root, 'src/scenes/games/hide.js'));
  const games = { whois: { spec: W.skill, map: [1, 3, 5, 6, 9, 10, 11] }, jigsaw: { spec: JG.skill, map: [1, 2, 3, 5, 6, 9, 9, 11] }, song: { spec: SO.skill, map: [1, 2, 3, 4, 5, 6, 7, 8] }, hide: { spec: HS, map: [1, 2, 3, 5, 6] } };
  const rnd = ((z) => () => ((z = (z * 16807) % 2147483647) / 2147483647))(7), bad = [];
  for (const [k, { spec, map }] of Object.entries(games)) {
    const was = old.games.lv[k], a = SK.clean(now.games.lv[k], 0, spec), want = SK.remap(was.lv, map);
    const ok = spec.v >= 2 && Math.abs(a.lv - want) < 1e-3 && a.lv > was.lv && SK.pick(JSON.parse(JSON.stringify(a)), spec, was.day, () => 0.99).rung === map[Math.min(was.cap ?? 99, Math.max(was.last - 1, Math.min(Math.round(was.lv), was.last + SK.upTo(was.run ?? 0))))] && (was.cap == null || a.cap === map[was.cap]) && (was.quit == null || a.quit === map[was.quit])
      && a.v === spec.v && a.n === was.n && same(a.ys, was.ys) && same(SK.clean(JSON.parse(JSON.stringify(a)), 0, spec), a);
    const r = SK.pick(JSON.parse(JSON.stringify(a)), spec, was.day, rnd).rung;
    if (!ok || r < a.last - 1 || r > a.last + SK.upTo(a.run)) bad.push({ k, was, a, want, r });
  }
  const wr = W.clean(old.games.whois);
  // (hide and seek's own record keeps its level from before the shared rule, a rung of the first ladder (0 … 4), and the
  // games he played; its game maps the level on the first open once he has played one (tools/sim/hide.test.mjs part 14))
  const HP = (await import(resolve(root, 'src/scenes/games/hide.js'))).default, hc = [HP.clean({ level: 3, rounds: 4 }), HP.clean(undefined), HP.clean({ level: 9, rounds: 1 }), HP.clean({ level: 0, rounds: 2 }), HP.clean(JSON.parse(JSON.stringify(HP.clean({}))))];
  check(!bad.length && wr.level === 3 && W.skill.start(now.games) === 6 && W.skill.start({}) === 0 && W.clean({ level: 12 }).level === 6
    && hc[0].level === 3 && hc[0].rounds === 4 && hc[1].level === 0 && hc[1].rounds === 0 && hc[2].level === 4 && hc[3].level === 0 && hc[3].rounds === 2 && same(hc[4], hc[1]),
    `an old level of a game alone does not land on its rung of the longer ladder: ${JSON.stringify({ bad, wr, start: W.skill.start(now.games), hc })}`);
}

// the games played well of each kind (#217, src/prizes.js: the tenth brings that game's prize): kept as whole numbers by
// game id (a newer copy's game too), junk dropped; they travel with a link as the fourth part of its last element, in
// LEVEL_IDS order, after his mark (0 for binoculars when only the counts need it; an older link has none, and opens with
// none); the prizes travel in unlocked. A prize is off the ladder:
// in unlocked it changes no next gift, no game's turn and no count of gifts
{
  const { PRIZE_ITEMS, PRIZES, WELL_MAX } = await import(resolve(root, 'src/prizes.js'));
  const { gameDue } = await import(resolve(root, 'src/ladder.js'));
  const g = sanitize({ v: SAVE_VERSION, dinos: [], games: { well: { memory: 3.7, whois: -2, hide: 'x', ttt: 1e9, jigsaw: 0, newgame: 4, Bad_Key: 5, song: null } } }).games;
  check(same(g?.well, { memory: 3, ttt: WELL_MAX, newgame: 4 }), `the games played well are not cleaned to whole numbers by game id: ${JSON.stringify(g)}`);
  const odd = [[1, 2], 5, 'x', {}].map((well) => sanitize({ v: SAVE_VERSION, dinos: [], games: { well, mark: 'egg' } }).games);
  check(odd.every((x) => x && !('well' in x) && x.mark === 'egg'), `nonsense for the games played well is kept, or loses the rest of the games' records: ${JSON.stringify(odd)}`);
  const list = async (save) => { const c = await encodeSave(save), b = Buffer.from(c.slice(1), 'base64url'); const t = c[0] === 'c' ? (await import('node:zlib')).inflateRawSync(b).toString() : b.toString(); return JSON.parse(t.slice(t.indexOf('|') + 1)); };
  const s = sanitize({ v: SAVE_VERSION, dinos: [{ id: 1, sp: 'trex', xp: 90 }], unlocked: ['memory', 'starmedal', 'peekbush'], games: { well: { memory: 12, hide: 3, newgame: 2 } } });
  const L = await list(s), m = await decodeSave(await encodeSave(s));
  check(L.length === 18 && same(L[17], [0, [], 0, [12, 0, 0, 0, 0, 0, 0, 3]]), `a link does not carry the games played well as the fourth part of its last element (binoculars before them): ${JSON.stringify(L.at(-1))}`);
  check(same(m.games?.well, { memory: 12, hide: 3 }) && m.games.mark === undefined && m.unlocked.includes('starmedal') && m.unlocked.includes('peekbush'), `the games played well or the prizes do not survive a transfer link, or binoculars arrive as a mark: ${JSON.stringify([m.games, m.unlocked])}`);
  // with his mark and the levels too, each in its own place (#224's mark third, the counts fourth): a link of the mark
  // alone (653e5e5's form, no counts) still opens with no counts
  const s2 = sanitize({ v: SAVE_VERSION, twoBabies: true, dinos: [{ id: 1, sp: 'trex', xp: 90 }], games: { mark: 'flower', lv: { whois: { lv: 2, sd: 0.6 } }, well: { ttt: 4 } } });
  const L2 = await list(s2), m2 = await decodeSave(await encodeSave(s2));
  const alone = await decodeSave(await encodeSave(sanitize({ v: SAVE_VERSION, dinos: [{ id: 1, sp: 'trex', xp: 90 }], games: { mark: 'apple' } })));
  check(same(L2[17], [1, [null, null, null, 2], 4, [0, 4]]) && m2.games?.mark === 'flower' && same(m2.games.well, { ttt: 4 }) && m2.games.lv?.whois?.lv === 2 && m2.twoBabies === true
    && alone.games?.mark === 'apple' && alone.games.well === undefined,
    `his mark, levels and counts do not travel each in its own place: ${JSON.stringify([L2.at(-1), m2.games, alone.games])}`);
  check(same(sanitize(migrate(JSON.parse(JSON.stringify(m)))), m), 'a park opened from a link with the games played well changes when it is loaded again');
  check(PRIZE_ITEMS.every((id) => LINK_IDS.indexOf(id) > 0), 'a game prize has no number in the transfer link');
  // each game's prize under the table's own id for that game (save.games.well's keys, LEVEL_IDS, GAME_GIFTS' values): a
  // key under another name (the gift's id, tictactoe for ttt) never counts, its prize never comes and its count never travels
  check(same(Object.keys(PRIZES).sort(), [...LEVEL_IDS].sort()) && same(Object.keys(PRIZES).sort(), Object.values(GAME_GIFTS).sort()), `the prizes' game ids are not the table's: ${Object.keys(PRIZES)}`);
  // off the ladder: the same next gift, game turn and counts with every prize in unlocked, wherever they stand in it
  const park = { dinos: 3, playT: 99999, gameAt: 0 }, bad = [];
  for (const n of [5, 20, 40, UNLOCK_ORDER.length]) for (const games of [1, 3, GAME_ORDER.length]) {
    const U = [...UNLOCK_ORDER.slice(0, n), ...GAME_ORDER.slice(0, games)], P = [...U, ...PRIZE_ITEMS], Q = [...PRIZE_ITEMS.slice(0, 4), ...U, ...PRIZE_ITEMS.slice(4)];
    for (const X of [P, Q]) if (nextGift(X, park) !== nextGift(U, park) || nextLadder(X) !== nextLadder(U) || gameDue(X, park) !== gameDue(U, park) || giftCount(X) !== giftCount(U) || hasAll(X) !== hasAll(U)) bad.push(`${n}/${games}`);
  }
  // (the toy rule looks at the last two gifts: a prize between two toys and the next gift does not make it forget them)
  // (a park whose next gift is a toy, the third, just after two toys: the rule gives the next other gift instead)
  const toys = UNLOCK_ORDER.filter((u) => TOY_IDS.includes(u)), upTo = UNLOCK_ORDER.slice(0, UNLOCK_ORDER.indexOf(toys[2]));
  const others = upTo.filter((u) => !TOY_IDS.includes(u)), two = [...others, toys[0], toys[1]];
  if (TOY_IDS.includes(nextLadder(two)) || nextLadder([...two, 'starmedal']) !== nextLadder(two) || nextLadder([...others, toys[0], 'peekbush', toys[1]]) !== nextLadder(two)) bad.push(`toy rule ${nextLadder(two)} ${nextLadder([...two, 'starmedal'])}`);
  check(!bad.length, `a game prize in unlocked changes the ladder (it is no gift): ${bad.join(', ')}`);
}

// the later sights (#109): which have arrived (known ids only, once each, in their order) and when the last came are kept and
// travel with a link; a park from before has none, and its clock starts at its own play time (not at 0: no flood of arrivals)
{
  const s = sanitize({ v: SAVE_VERSION, dinos: [], playT: 20000, sights: ['geyser', 'quetzalcoatlus', 'geyser', 'unicorn', 7, null], sightAt: 15000.4 });
  check(same(s.sights, ['geyser', 'quetzalcoatlus']) && s.sightAt === 15000.4, `arrived sights are not kept or cleaned up: ${JSON.stringify([s.sights, s.sightAt])}`);
  const m = await decodeSave(await encodeSave(s));
  check(same(m.sights, ['geyser', 'quetzalcoatlus']) && m.sightAt === 15000, `arrived sights do not survive a transfer link: ${JSON.stringify([m.sights, m.sightAt])}`);
  const old = sanitize({ v: SAVE_VERSION, dinos: [], playT: 30000 });
  check(same(old.sights, []) && old.sightAt === 30000, `a park from before the later sights does not start their clock at its play time: ${JSON.stringify([old.sights, old.sightAt])}`);
  check(sanitize({ v: SAVE_VERSION, dinos: [], playT: 100, sightAt: 900 }).sightAt === 100 && sanitize({ v: SAVE_VERSION, dinos: [], playT: 100, sightAt: 'x' }).sightAt === 100, 'a last arrival after the play time (or nonsense) is not put right');
  check(same(sanitize(JSON.parse(JSON.stringify(s))), s), 'arrived sights change when the save is loaded again');
  check(LATER_SIGHTS.every((id) => LINK_IDS.includes(id)), 'a later sight has no number in LINK_IDS (append it)');
}

// the pointing hand counts what he did (#133, format 6): the old tips become `learn` (an old park does not get a flood of
// hands), a floor from what the park shows, trick and photo stay tips; a new park learns everything; links carry it
{
  const old = JSON.parse(readFileSync(resolve(root, 'tools/fixtures/save-v5.json'), 'utf8'));
  const s = sanitize(migrate(JSON.parse(JSON.stringify(old))));
  const want = { present: 2, feed: 3, pick: 3, toys: 2, place: 0, moon: 2, sun: 2, pet: 3, door: 3, scrub: 1, seesaw: 1, poop: 2, water: 2, area: 2, nest: 1, whistle: 2, callFace: 2, ptero: 1, plesio: 0, look: 2, lookPan: 2, lookFind: 2, album: 1 };
  const got = Object.fromEntries(Object.keys(want).map((k) => [k, s.learn[k] ?? 0]));
  check(same(got, want), `save-v5.json: the old hint counters do not become what he learned: ${JSON.stringify(got)}`);
  check(same(s.tips, { trick: 4, photo: 2 }), `save-v5.json: trick / photo are not kept, or old hint counters stay: ${JSON.stringify(s.tips)}`);
  const fresh = sanitize(migrate({ v: 5, dinos: [{ id: 1, sp: 'trex', xp: 0, area: 'valley' }], wishes: 0, tips: {} }));
  check(same(fresh.learn, {}), `a new format-5 park does not get every hint: ${JSON.stringify(fresh.learn)}`);
  const floor = sanitize(migrate({ v: 5, dinos: [{ id: 1, sp: 'trex', xp: 30, area: 'valley' }], wishes: 12 }));
  check(floor.learn.feed === 3 && floor.learn.pet === 3 && !floor.learn.door, `a park with 12 wishes and no tips (a link) gets no floor: ${JSON.stringify(floor.learn)}`);
  const seek = sanitize(migrate({ v: 5, dinos: [], tips: { seek: 3 } }));
  check(seek.learn.lookFind === 3 && !('seek' in seek.tips), `the binoculars' own finds (tips.seek, #138) do not become learn.lookFind: ${JSON.stringify(seek)}`);
  const moved = await decodeSave(await encodeSave(s));
  check(same(moved.learn, s.learn), `what he learned does not survive a transfer link: ${JSON.stringify(moved.learn)}`);
  const junk = sanitize({ v: SAVE_VERSION, learn: { feed: 99, pet: -3, nope: 2, door: 'x', moon: 2.7 } });
  check(same(junk.learn, { feed: 9, moon: 2 }), `junk in learn is not cleaned up: ${JSON.stringify(junk.learn)}`);
  check(same(sanitize(migrate(JSON.parse(JSON.stringify(s)))), s), 'a format-6 save with learn is not stable');
  const miss = Object.keys(SKILLS).filter((k) => !SKILL_IDS.includes(k));
  check(!miss.length, `skills in ui/coach.js without a place in SKILL_IDS (append them at the END in src/engine/save.js): ${miss}`);
}

// the empty-bowl counter (save.know, link field "k") is gone (#81): an old save or an old transfer link that has it still opens
{
  const s = sanitize(migrate({ v: SAVE_VERSION, dinos: [{ id: 1, sp: 'trex', xp: 20 }], know: { trex: 5, junk: 'x' } }));
  check(s.dinos.length === 1 && s.dinos[0].sp === 'trex', 'a save with the old empty-bowl counter does not open');
  const slim = { v: 4, n: 2, s: 1, d: [[1, 'trex', 3, 20, 1, 0, 0, 0, 0]], k: { trex: 4 } };
  const moved = await decodeSave('j' + Buffer.from(JSON.stringify(slim)).toString('base64url'));
  check(moved.dinos.length === 1 && moved.dinos[0].sp === 'trex' && moved.stars === 1, 'an old transfer link with the empty-bowl counter does not open');
}

// areas (format 5, notes/game-loop.md "Areas"): a v4 park keeps everybody. Who was in the park stays in the place he
// was in (as many as an area holds, the newest baby first); the others live in the next area with room, and a place
// opens when none has room. A dinosaur that moved gets its favourite thing in its new area too.
{
  const old = JSON.parse(readFileSync(resolve(root, 'tools/fixtures/save-v4.json'), 'utf8'));
  const s = sanitize(migrate(JSON.parse(JSON.stringify(old))));
  const area = (sp) => s.dinos.find((d) => d.sp === sp)?.area;
  check(s.area === 'beach' && area('spinosaurus') === 'beach', `the newest baby is not in the place he was in: ${area('spinosaurus')}`);
  check(s.dinos.filter((d) => d.area === 'beach').length === AREA_ROOM, 'the place he was in is not full with whoever was in the park');
  check(area('brachiosaurus') !== 'beach' && s.areas[area('brachiosaurus')]?.decor.some((d) => d.id === 'tree'), 'the brachiosaurus moved without its favourite tree');
  check(s.areas.beach.pending?.kind === 'gift', 'the waiting gift box is not in the place he was in');
  // eight that were all out, and only the valley: two areas, nobody lost
  const sp = ['trex', 'triceratops', 'stegosaurus', 'brachiosaurus', 'ankylosaurus', 'parasaurolophus', 'velociraptor', 'spinosaurus'];
  const big = sanitize(migrate({ v: 4, theme: 'valley', unlocked: [], dinos: sp.map((x, i) => ({ id: i + 1, sp: x, seed: i + 3, xp: 30, in: false, since: 1765000000000 + i })) }));
  check(big.dinos.length === 8 && areasOk(big) && same(areasOwned(big), ['valley', 'beach']), `eight dinosaurs from the meadow do not fit in two areas: ${JSON.stringify(big.dinos.map((d) => d.area))}`);
  // a nest waiting in a full area moves to one with room (its baby will live there)
  const nest = sanitize({ v: SAVE_VERSION, area: 'valley', unlocked: ['beach'], areas: { valley: { decor: [], pending: { kind: 'egg', sp: ['trex'] } } }, dinos: sp.slice(1, 5).map((x, i) => ({ id: i + 1, sp: x, xp: 30, area: 'valley' })) });
  check(!nest.areas.valley.pending && nest.areas.beach?.pending?.kind === 'egg', 'a nest in a full area does not move to the next one');
  // nonsense areas are put right, nobody is dropped
  const junk = sanitize({ v: SAVE_VERSION, area: 'moon', areas: { moon: {}, valley: 7 }, dinos: sp.map((x, i) => ({ id: i + 1, sp: x, area: i % 2 ? 'valley' : 'mars' })) });
  check(junk.dinos.length === 8 && areasOk(junk) && junk.area === 'valley', `nonsense areas are not put right: ${JSON.stringify(junk.dinos.map((d) => d.area))}`);
}

// transfer links: an old link (format 4, "z…") still opens; a new one ("c…") carries only numbers and stays small
{
  const code = readFileSync(resolve(root, 'tools/fixtures/link-v4.txt'), 'utf8').trim();
  const old = JSON.parse(readFileSync(resolve(root, 'tools/fixtures/save-v4.json'), 'utf8'));
  let s = null;
  try { s = await decodeSave(code); } catch (e) { problems.push(`an old transfer link does not open: ${e.message}`); }
  if (s) {
    check(s.dinos.length === old.dinos.length && areasOk(s) && s.area === 'beach', 'an old transfer link does not bring every dinosaur into an area');
    check(same(s.unlocked.filter((u) => old.unlocked.includes(u)), old.unlocked), 'an old transfer link loses unlocks');
    const c = await encodeSave(s);
    check(c[0] === 'c' && c.length < code.length, `a new link is not the compact kind, or not smaller (${c.length} vs ${code.length})`);
  }
  // the numbers a link writes never change meaning: the list only grows at the end. PINNED is a snapshot of
  // the list as it was out in the world: it may lag behind LINK_IDS (it only guards what is already out), so a
  // new gift does not need a line here; refresh it now and then by copying LINK_IDS (last: 30 Dec 2026, the games' prizes).
  const PINNED = [null, 'en', 'nl', 'egg', 'gift', 'party', 'valley', 'beach', 'snow', 'desert', 'trex',
    'triceratops', 'stegosaurus', 'brachiosaurus', 'ankylosaurus', 'parasaurolophus', 'velociraptor', 'spinosaurus',
    'look', 'cowboy', 'flowerbed', 'trampoline', 'shades', 'pinwheel', 'scarf', 'crown', 'stick', 'mushrooms',
    'flower', 'medal', 'tophat', 'sandcastle', 'stars', 'snowman', 'cap', 'flowers', 'rainbow', 'propeller',
    'pirate', 'glasses', 'bow', 'binocs', 'balloons', 'nest', 'pond', 'tree', 'ferns', 'sunrock', 'mud', 'roarrock',
    'grass', 'log', 'ball', 'bubbles', 'music', 'pteranodon', 'dragonfly', 'volcano', 'moon', 'turtle', 'longnecks',
    'archaeopteryx', 'lizard', 'plesiosaur', 'snail', 'ammonite', 'mammal', 'shootingstar', 'cape', 'lanterns',
    'chef', 'fossil', 'hearts', 'swing', 'viking', 'waterfall', 'wings', 'hedge', 'frisbee', 'drum', 'jump', 'flop',
    'roll', 'wizard', 'birdbath', 'bellcollar', 'kite', 'windmill', 'bunnyears', 'tent', 'headphones', 'bowtie',
    'quetzalcoatlus', 'geyser', 'gallimimus', 'butterflies', 'lava', 'compsognathus', 'mammals', 'deinosuchus',
    'fireflies', 'perch', 'beanie', 'sunflowers', 'snorkel', 'tugrope', 'fountain', 'firehelmet', 'sombrero',
    'train', 'swimring', 'minivolcano', 'unicorn', 'pachycephalosaurus', 'iguanodon', 'bonkstone', 'cones',
    'bigball', 'sandpit', 'seesaw', 'santahat', 'xmastree', 'chickhat', 'pumpkin', 'holiday', 'oliebollen',
    'newyearhat', 'kingstar', 'jesterhat', 'heartboppers', 'palmstick', 'orangecrown', 'dutchflag', 'tulips',
    'picnic', 'panhat', 'pentecostcrown', 'tie', 'bunting', 'fancyhat', 'petcake', 'lampion', 'mitre', 'shoe',
    'crescentlantern', 'sweets', 'diyas', 'jungle', 'duckhat', 'sprinkler', 'rocket', 'mask', 'slide', 'balloon',
    'crystals', 'hulahoop', 'umbrellahat', 'cactus', 'clownnose', 'allosaurus', 'styracosaurus', 'diplodocus',
    'corythosaurus', 'bone', 'stump', 'leafpile', 'blossom', 'microraptor', 'mosasaur', 'rhamphorhynchus',
    'pachyrhinosaurus', 'dimetrodon', 'hotairballoon', 'backpack', 'conch', 'bowling', 'toadstool', 'carousel',
    'moustache', 'lighthouse', 'fairylights', 'hardhat', 'ballpit', 'digger', 'dilophosaurus', 'therizinosaurus',
    'stones', 'fruittree', 'skigoggles', 'island', 'tutu', 'treasure', 'knight', 'snowglobe', 'memory', 'whois',
    'hideseek', 'tictactoe', 'jigsaw', 'spotdiff', 'song', 'fourrow', 'starmedal', 'magnifier', 'peekbush',
    'xocrown', 'puzzlerug', 'spectacles', 'belltree', 'fourtower'];
  check(same(LINK_IDS.slice(0, PINNED.length), PINNED), 'LINK_IDS changed: a name may only be added at the end (old links would open wrong)');
  check(new Set(LINK_IDS).size === LINK_IDS.length, 'LINK_IDS has a name twice');
  // everything that can be unlocked, hatched or found has a number in the link (else it travels as a longer name)
  for (const [what, ids] of [['gift (src/ladder.js)', UNLOCK_ORDER], ['species (SPECIES)', Object.keys(SPECIES)], ['later sight (LATER_SIGHTS)', LATER_SIGHTS]]) {
    const miss = ids.filter((id) => !LINK_IDS.includes(id));
    check(!miss.length, `${what} without a number in the transfer link: append ${miss.map((m) => `'${m}'`).join(', ')} at the END of LINK_IDS in src/engine/save.js`);
  }
  check(new Set(UNLOCK_ORDER).size === UNLOCK_ORDER.length, 'the gift ladder (src/ladder.js) has a gift twice');
  // a name the list does not know (a new thing, added before its number) travels as itself
  const n = sanitize({ v: SAVE_VERSION, unlocked: ['zebra'], dinos: [{ id: 1, sp: 'trex', area: 'valley', outfit: { hat: 'notyetahat' } }] });
  const m = await decodeSave(await encodeSave(n));
  check(m.unlocked.includes('zebra') && m.dinos[0].outfit.hat === 'notyetahat', 'a name not in LINK_IDS does not survive a transfer link');
  // a link from a newer game (a number past the end of this copy's LINK_IDS: a gift, species or place it does not know
  // yet) is refused, never opened without it (review 26 Dec 2026); a place past AREA_IDS likewise
  LINK_IDS.push('notyetagift');
  const newer = await encodeSave(sanitize({ v: SAVE_VERSION, unlocked: ['look', 'notyetagift'], dinos: [{ id: 1, sp: 'trex', area: 'valley' }] }));
  LINK_IDS.pop();
  check(await decodeSave(newer).then(() => false, (e) => /newer/.test(e.message)), 'a link with a number past the end of LINK_IDS (a newer game) is opened instead of refused');
  AREA_IDS.push('moonbase');
  const newerPlace = await encodeSave(sanitize({ v: SAVE_VERSION, area: 'moonbase', areas: { moonbase: { decor: [] } }, dinos: [{ id: 1, sp: 'trex', area: 'moonbase' }] }));
  AREA_IDS.pop();
  check(await decodeSave(newerPlace).then(() => false, (e) => /newer/.test(e.message)), 'a link with a place past AREA_IDS (a newer game) is opened instead of refused');
  check(fromNewer({ v: SAVE_VERSION, dinos: [], areas: { valley: { decor: [] } }, area: 'valley' }) === false, 'a plain park counts as newer');
}

// the size he has seen it at ("shown", #40: a growing-up show cut off by a reload comes again) is kept; nonsense is dropped,
// and a save from before it has none (it is then as big as its xp says)
{
  const s = sanitize({ v: SAVE_VERSION, dinos: [{ id: 1, sp: 'trex', xp: 30, shown: 0 }, { id: 2, sp: 'trex', xp: 30, shown: 'x' }, { id: 3, sp: 'trex', xp: 90, shown: 7 }, { id: 4, sp: 'trex', xp: 30 }] });
  check(same(s.dinos.map((d) => d.shown), [0, undefined, 2, undefined]), `"shown" is not kept or cleaned up: ${JSON.stringify(s.dinos.map((d) => d.shown))}`);
}

// a field a newer game wrote (without a new version) survives this game's load and write (#117): an older copy cached
// offline must not delete it; the fields this game checks and drops when wrong stay dropped
{
  const s = sanitize({ v: SAVE_VERSION, pets: { dog: 1 }, allDone: 'x', dinos: [{ id: 1, sp: 'trex', xp: 90, name: 'Rex', tricks: ['jump'], trickNew: 'zzz' }] });
  check(same(s.pets, { dog: 1 }) && s.dinos[0].name === 'Rex', `a newer game's field is lost: ${JSON.stringify({ pets: s.pets, name: s.dinos[0].name })}`);
  check(s.allDone === undefined && s.dinos[0].trickNew === undefined, 'a wrong optional field is kept');
  check(same(sanitize(migrate(JSON.parse(JSON.stringify(s)))), s), 'a save with a newer game\'s field is not stable');
  // and the transfer link carries "everything was unlocked once" (#117), or nothing when it is not known
  for (const allDone of [true, false, undefined]) {
    const m = await decodeSave(await encodeSave(sanitize({ v: SAVE_VERSION, allDone })));
    check(m.allDone === allDone, `allDone ${allDone} does not travel in a link: ${m.allDone}`);
  }
}

// photos (#19) live in their own slot; a save file carries them next to the save. The save itself never keeps them,
// and junk in a file's photos is dropped (only JPEG data URLs of a known shape, by dinosaur id)
{
  const { cleanPhotos } = await import(resolve(root, 'src/engine/photos.js'));
  const jpg = 'data:image/jpeg;base64,' + 'A'.repeat(400);
  const file = { v: SAVE_VERSION, dinos: [{ id: 1, sp: 'trex' }], photos: { 1: { sp: 'trex', seed: 9, t: 5, src: jpg } } };
  const s = sanitize(migrate(JSON.parse(JSON.stringify(file))));
  check(s.dinos.length === 1 && !('photos' in s), 'a save file with photos does not open as a clean save');
  const got = cleanPhotos({ 1: { sp: 'trex', seed: 9, t: 5, src: jpg }, 6: { sp: 'trex', src: jpg } /* (no seed: whose is it?) */, 2: { sp: 'trex', src: 'javascript:alert(1)' }, x: { sp: 'trex', src: jpg }, 3: { sp: 'T Rex!', src: jpg }, 4: { sp: 'stegosaurus', src: 'data:image/jpeg;base64,' + 'A'.repeat(300000) }, 5: null });
  check(same(Object.keys(got), ['1']) && got[1].src === jpg && got[1].sp === 'trex', `photos are not cleaned up: ${Object.keys(got)}`);
  check(got[1]?.seed === 9, 'a photo loses the seed of its dinosaur');
  for (const junk of [null, 42, 'x', [], { 1: 'no' }]) check(same(cleanPhotos(junk), {}), `junk photos ${JSON.stringify(junk)} are not dropped`);
}

// room for every species (#144): a nest is due only while a species is missing, so S species need at most S-1 dinosaurs
// and the nest in the places there are; past that a nest finds no place and fitAreas puts one over the limit
{
  const S = Object.keys(SPECIES).length, room = AREA_ROOM * AREA_IDS.length;
  check(S <= room, `${S} species but room for ${room} dinosaurs in ${AREA_IDS.length} places (AREA_ROOM ${AREA_ROOM}): a new species past that needs a new place first (#114), else a nest can find no place and fitAreas overfills the last one`);
  if (S > AREA_ROOM * (AREA_IDS.length - 1)) console.log(`note: ${S} species and no spare place left: a nest blocked by gift boxes waiting in the other places gets likelier (#144); think about a new place (#114)`);
  // a park of the current format with five in one place (a link, a file): the next place opens, nobody is lost, the newest
  // baby stays with the oldest friends; the same after a transfer link
  const five = sanitize({ v: SAVE_VERSION, area: 'valley', unlocked: ['look'], dinos: ['trex', 'triceratops', 'stegosaurus', 'brachiosaurus', 'ankylosaurus'].map((sp, i) => ({ id: i + 1, sp, xp: i === 4 ? 3 : 90, area: 'valley' })) });
  const where = (s) => s.dinos.map((d) => d.id + ':' + d.area).join();
  check(areasOk(five) && same(areasOwned(five), ['valley', 'beach']) && where(five) === '1:valley,2:valley,3:valley,4:beach,5:valley' && five.unlocked.includes('beach'), `five in one place do not fit: ${where(five)} ${areasOwned(five)}`);
  const moved = await decodeSave(await encodeSave(five));
  check(where(moved) === where(five) && same(areasOwned(moved), areasOwned(five)), `five in two places do not survive a transfer link: ${where(moved)}`);
}

// the gift ladder's shape (src/ladder.js, owner #143: ordered by gameplay value)
{
  const L = UNLOCK_ORDER, toy = (u) => TOY_IDS.includes(u), at = (i) => `rung ${i + 1} (${L[i]})`;
  check(L[0] === 'look' && OUTFITS[L[1]]?.slot === 'hat' && DECOR_IDS.includes(L[2]), 'the gift ladder must start with the binoculars, a hat and a decoration: each opens its button (notes/game-loop.md, "When things arrive")');
  const places = L.filter((u) => AREA_IDS.includes(u));
  check(same(places, AREA_IDS.filter((id) => places.includes(id))), `the places in the gift ladder must come in the order of AREA_IDS (the windows' order): ${places}`);
  const toys = L.map((u, i) => (toy(u) ? i : -1)).filter((i) => i >= 0);
  for (let k = 1; k < toys.length; k++) check(toys[k] - toys[k - 1] <= 12, `the gift ladder has ${toys[k] - toys[k - 1] - 1} rungs without a toy between ${at(toys[k - 1])} and ${at(toys[k])}: at most 11 (#143, toys spread out)`);
  for (let k = 2; k < toys.length; k++) check(!(toys[k] - toys[k - 2] === 2), `three toys in a row in the gift ladder at ${at(toys[k - 2])}: put something else between them (#143)`);
  check(FIRST_LADDER.length === 24 && FIRST_LADDER.every((u) => L.includes(u)), 'FIRST_LADDER (src/ladder.js) must stay the old 24 gifts, all still in the ladder: an old save without allDone is judged by it');
}

// the ladder's steps and every park's own order (owner, 1 Jan 2027: a random gift of the step, step after step; the design
// and its review: notes/game-loop.md, "The gift ladder's order"). The shape of the steps, then each park's order for many
// seeds: the rules above must hold for EVERY order inside the steps, not only the written one
{
  const toy = (u) => TOY_IDS.includes(u), place = (u) => AREA_IDS.includes(u);
  check(same(UNLOCK_ORDER, STEPS.flat()) && STEPS.every((st) => Array.isArray(st) && st.length > 0), 'UNLOCK_ORDER must be the steps one after the other (STEPS.flat()), and no step empty');
  check(same(STEPS[0], ['look']) && STEPS[1]?.length === 1 && OUTFITS[STEPS[1][0]]?.slot === 'hat' && same(STEPS[2], ['flowerbed']),
    'the first three steps must be the binoculars, one hat and the flower bed, each alone: they open their buttons, the place button shows the flower bed (ui/hud.js), on a phone it is the only thing that gets thirsty');
  for (const [k, st] of STEPS.entries()) {
    if (st.length < 2) continue;
    const at = `step ${k + 1} (${st.join(' ')})`, O = st.filter((u) => giftKind(u) === 'outfit').length;
    check(!st.some(toy), `${at}: a toy must be a step of its own (toys keep their rungs: never two side by side, #143)`);
    check(st.filter(place).length <= 1, `${at}: at most one place in a step (the places come in AREA_IDS order)`);
    check(st.length <= 7, `${at}: at most 7 gifts in a step (a gift moves at most a few boxes)`);
    check(Math.abs(O - (st.length - O)) <= 2, `${at}: hats and park things at most 2 apart in number (they take turns: never three of a kind in a row)`);
  }
  // parkSeed: the lowest id (the first in the list of two with one), broken ones skipped, none: null (the written order)
  check(parkSeed([{ id: 3, seed: 7 }, { id: 1, seed: 99 }, { id: 1, seed: 5 }, { id: 0.5, seed: NaN }]) === 99 && parkSeed([]) === null && parkSeed(null) === null && parkSeed([{ id: 1 }]) === null,
    'parkSeed: the seed of the lowest id (the first of two with one), nothing broken, null with no dinosaur');
  check(parkOrder(null) === UNLOCK_ORDER && parkOrder(undefined) === UNLOCK_ORDER && parkOrder(NaN) === UNLOCK_ORDER, 'no seed: the written order');
  const seeds = [0, 1, 2, 10, 17, 0xffffffff, ...Array.from({ length: 400 }, (_, i) => (Math.imul(i + 3, 2654435761) >>> 0))];
  const bad = [], starts = [];
  for (const sd of seeds) {
    const o = parkOrder(sd), say = (m) => bad.length < 12 && bad.push(`seed ${sd}: ${m}`);
    if (!same([...o].sort(), [...UNLOCK_ORDER].sort())) { say('its order is not the whole ladder, each gift once'); continue; }
    // (its steps: the written ones with its swaps, #236: a toy with another of its group, the first hat with any hat)
    let i = 0;
    const mine = parkSteps(sd);
    for (const st of mine) { if (!same(o.slice(i, i + st.length).sort(), [...st].sort())) say(`step ${st.join(' ')} is not together at rungs ${i + 1}–${i + st.length}`); i += st.length; }
    if (o[0] !== 'look' || OUTFITS[o[1]]?.slot !== 'hat' || o[2] !== 'flowerbed') say(`it starts ${o.slice(0, 3)}: the binoculars, a hat, the flower bed (each opens its button)`);
    const moved = mine.flatMap((st, k) => st.map((u, j) => [u, STEPS[k][j]])).filter(([a, b]) => a !== b);
    for (const [a, b] of moved) if (!(TOY_SWAPS.some((g) => g.includes(a) && g.includes(b)) || (OUTFITS[a]?.slot === 'hat' && OUTFITS[b]?.slot === 'hat' && [a, b].includes(o[1]) && [a, b].includes(FIRST_HAT)))) say(`${a} took ${b}'s rung: only a toy of its group (TOY_SWAPS) or the first hat may`);
    const g = parkGames(sd);
    if (!same([...g].sort(), [...GAME_ORDER].sort()) || GAME_STEPS.some((st, k) => !same(g.slice(GAME_STEPS.slice(0, k).flat().length, GAME_STEPS.slice(0, k + 1).flat().length).sort(), [...st].sort()))) say(`its games are not the game steps in order: ${g}`);
    const places = o.filter(place);
    if (!same(places, AREA_IDS.filter((a) => places.includes(a)))) say(`places out of order: ${places}`);
    const T = o.map((u, j) => (toy(u) ? j : -1)).filter((j) => j >= 0);
    for (let k = 1; k < T.length; k++) if (T[k] - T[k - 1] > 12 || T[k] - T[k - 1] < 2) say(`toys at rungs ${T[k - 1] + 1} and ${T[k] + 1}`);
    for (let j = 2; j < o.length; j++) if (!toy(o[j]) && giftKind(o[j]) === giftKind(o[j - 1]) && giftKind(o[j]) === giftKind(o[j - 2])) say(`three ${giftKind(o[j])}s in a row at rung ${j + 1}`);
    starts.push(o.join());
  }
  check(!bad.length, `every park's order must keep the ladder's rules: ${bad.join('; ')}`);
  check(new Set(starts).size > seeds.length * 0.9, `parks should get different orders: ${new Set(starts).size} of ${seeds.length}`);
  // every choice of #236 happens in some parks: each toy of a group at each of the group's rungs, many first hats, each
  // game of a game step first in it
  const toyAt = new Set(), hats = new Set(), gameAt = new Set();
  for (const sd of seeds) {
    const o = parkOrder(sd), g = parkGames(sd);
    o.forEach((u, j) => TOY_IDS.includes(u) && toyAt.add(`${u}@${j}`)); hats.add(o[1]); g.forEach((u, j) => gameAt.add(`${u}@${j}`));
  }
  const rungOf = (u) => UNLOCK_ORDER.indexOf(u);
  check(TOY_SWAPS.every((grp) => grp.every((u) => grp.every((v) => toyAt.has(`${u}@${rungOf(v)}`)))), 'every toy of a TOY_SWAPS group must come at each rung of its group in some parks');
  check(hats.size >= 10, `parks should start with many different hats: ${hats.size}`);
  check(GAME_STEPS.every((st, k) => st.every((u) => gameAt.has(`${u}@${GAME_STEPS.slice(0, k).flat().length}`))), 'every game of a game step must come first in it in some parks');
  // the next gift for any park (a seed, random gifts owned in a random order, prizes and games among them): a gift of the
  // ladder whenever one is missing, never one he has, null only when he has them all; the first step with one missing,
  // unless the toy rule (his last two gifts toys) sends the first missing non-toy
  let rnd = 7;
  const r = () => ((rnd = (Math.imul(rnd, 1103515245) + 12345) >>> 0) / 4294967296);
  const bad2 = [];
  for (let n = 0; n < 3000; n++) {
    const sd = seeds[n % seeds.length], U = UNLOCK_ORDER.filter(() => r() < (n % 7) / 6).sort(() => r() - 0.5);
    if (r() < 0.3) U.push('memory', 'starmedal', 'xmastree');
    const g = nextLadder(U, sd), miss = UNLOCK_ORDER.filter((u) => !U.includes(u));
    const step = parkSteps(sd).find((st) => st.some((u) => !U.includes(u))), L2 = U.filter((u) => UNLOCK_ORDER.includes(u)).slice(-2);
    const L1 = U.filter((u) => UNLOCK_ORDER.includes(u) && !AREA_IDS.includes(u)).at(-1), first = parkOrder(sd).find((u) => !U.includes(u)), partner = toy(L1) && toy(first) && TOY_SWAPS.some((grp) => grp.includes(L1) && grp.includes(first));
    const ok = miss.length ? typeof g === 'string' && !U.includes(g) && (step.includes(g) || (((L2.length === 2 && L2.every(toy)) || partner) && !toy(g))) : g === null;
    if (!ok && bad2.length < 6) bad2.push(`seed ${sd}, ${miss.length} missing: ${g}`);
  }
  check(!bad2.length, `the next gift must be a missing gift of the first unfinished step (or the toy rule's), null only with everything: ${bad2.join('; ')}`);
  // a park from before the swaps, just after a toy of the written order: never the other toy of its group next (its own
  // order may give that rung to it: two toys back to back, then a gap of 13; the review of #236)
  const badT = [];
  for (const sd of seeds) for (const [d, u] of UNLOCK_ORDER.entries()) {
    if (!TOY_IDS.includes(u)) continue;
    const g = nextLadder(UNLOCK_ORDER.slice(0, d + 1), sd);
    if (TOY_SWAPS.some((grp) => grp.includes(u) && grp.includes(g)) && badT.length < 6) badT.push(`seed ${sd}, after the ${u}: ${g}`);
  }
  check(!badT.length, `a park just after a toy of the written order must not get the other toy of its group next: ${badT.join('; ')}`);
  // a waiting box keeps its gift: what comes next changes only when he gets THAT gift, never when something else arrives
  // meanwhile (a place a nest opened, a game, a prize, a holiday thing, a favourite); the review of the idea
  // (new parks, and parks that got the written order before: the toy rules must keep this too, the focused review of #236)
  const bad3 = [];
  for (const sd of seeds.slice(0, 60)) for (const o of [parkOrder(sd), UNLOCK_ORDER]) {
    for (let d = 0; d < o.length; d++) {
      const U = o.slice(0, d), g = nextLadder(U, sd);
      for (const x of [...AREA_IDS.slice(1).filter((a) => !U.includes(a) && a !== g), 'memory', 'starmedal', 'pond', 'xmastree']) {
        if (nextLadder([...U, x], sd) !== g) { if (bad3.length < 6) bad3.push(`seed ${sd}, rung ${d + 1}: ${x} arrived and ${g} became ${nextLadder([...U, x], sd)}`); }
      }
    }
  }
  check(!bad3.length, `a waiting box must keep its gift when something else arrives: ${bad3.join('; ')}`);
  // an edit of the steps (the owner: "easy future migrations") changes only the step it touches: each step is shuffled
  // by its own gifts, not by where it stands. A step taken out, a new one put in, a gift added to one: the other steps
  // keep their order in every park
  const bad4 = [], within = (o, st) => o.filter((u) => st.includes(u)).join();
  const hat = Object.keys(OUTFITS).find((u) => OUTFITS[u].slot === 'hat' && !UNLOCK_ORDER.includes(u)), dig = STEPS.findIndex((st) => st.includes('digger'));
  check(hat && dig >= 0, 'the check of step edits needs a hat that is on no step (a holiday or prize hat) and the digger\'s step: change its edits');
  for (const sd of seeds.slice(0, 40)) {
    const o = parkOrder(sd);
    const edits = [STEPS.filter((_, k) => k !== 8), [...STEPS.slice(0, 5), [hat, 'newthing'], ...STEPS.slice(5)], STEPS.map((st, k) => (k === 12 ? [...st, 'newthing'] : st)),
      // (the digger's step: the step after it has no toy between; an edit there reordered it while a step's start hung on
      // the gift before it, the focused review of the steps)
      STEPS.map((st, k) => (k === dig ? st.filter((u) => u !== 'island') : st)), [...STEPS.slice(0, dig + 1), [hat, 'newthing'], ...STEPS.slice(dig + 1)]];
    for (const [e, S2] of edits.entries()) {
      const o2 = parkOrder(sd, S2);
      // (a hat added can win a park's first hat, #236: then the step of its old first hat changes too, as the cowboy hat
      // leaves it)
      for (const [k, st] of STEPS.entries()) if (st.length > 1 && S2.includes(st) && !st.includes(o[1]) && !st.includes(o2[1]) && within(o, st) !== within(o2, st) && bad4.length < 6) bad4.push(`seed ${sd}, edit ${e + 1}: step ${k + 1} changed`);
      // (and the first hat itself changes only for the hat the edit added, or because the edit took it out)
      if (o2[1] !== o[1] && o2[1] !== hat && S2.flat().includes(o[1]) && bad4.length < 6) bad4.push(`seed ${sd}, edit ${e + 1}: the first hat went from ${o[1]} to ${o2[1]}`);
    }
  }
  check(!bad4.length, `an edit of one step must leave the other steps' order in every park: ${bad4.join('; ')}`);
  {
    const mine5 = [...parkOrder(5)], other = parkOrder(5, [...STEPS].reverse()), again = parkOrder(5);
    check(parkOrder(null, [['a'], ['b', 'c']]).join() === 'a,b,c' && same([...other].sort(), [...UNLOCK_ORDER].sort()) && !same(other, mine5) && same(again, mine5),
      'parkOrder of other steps: their written order with no seed, a permutation of their gifts with one, and the game\'s own order untouched by it');
  }
  // the same order in a fresh process (a real reload, another device): nothing of the running page may go in (a clock, a
  // random number, a count of the process); the node reload of the tests keeps the loaded modules, so it cannot see that
  // (the review of the steps: a salt of Date.now passed every other check)
  const some = [1, 10, 17, 123456789];
  const there = execFileSync(process.execPath, ['--input-type=module', '-e',
    `const L = await import(${JSON.stringify(pathToFileURL(resolve(root, 'src/ladder.js')).href)}); console.log(JSON.stringify(${JSON.stringify(some)}.map((s) => [L.parkOrder(s), L.parkGames(s)])))`], { encoding: 'utf8' });
  check(JSON.stringify(some.map((sd) => [parkOrder(sd), parkGames(sd)])) === there.trim(), 'a park\'s order must be the same in a fresh process (a reload, another device): parkOrder and parkGames must use nothing but the seed and the steps (#236: the games too)');
  // ladder.js reads nothing of the page: no import of it may reach params.js (the test slot and the flags are read once
  // as that loads; a node test that imported the ladder first lost its ?slot=, #236's fixes). Its places are its own list
  const reach = new Set(), walk = (f) => {
    if (reach.has(f)) return; reach.add(f);
    for (const m of readFileSync(f, 'utf8').matchAll(/^\s*(?:import|export)[^'"]*?from\s*['"](\.[^'"]+)['"]/gm)) walk(resolve(dirname(f), m[1]));
  };
  walk(resolve(root, 'src/ladder.js'));
  check(![...reach].some((f) => f.endsWith('/engine/params.js') || f.endsWith('/engine/slot.js')), `ladder.js must import nothing that reads the page (params.js, slot.js): ${[...reach].map((f) => f.slice(root.length + 1)).join(', ')}`);
  check(JSON.stringify(PLACES) === JSON.stringify(AREA_IDS.slice(1)), `ladder.js PLACES must be save.js AREA_IDS after the valley: ${PLACES} / ${AREA_IDS}`);
}

// the price of a gift box (ladder.js boxPrice, 26 December 2026): what a live park paid never goes up. Pinned: the first
// steps, and 20 stars for every box up to 61 (the ladder of 60 before the longer one); after that slowly more, never
// more than RAMP_TOP, never less than the box before
{
  const pin = [3, 5, 7, 9, 11, 13, 15, 16, 18, 20];
  for (let r = 0; r <= 61; r++) check(boxPrice(r, r) === (pin[r] ?? 20), `box ${r + 1} must cost ${pin[r] ?? 20} stars (a live park already paid that), boxPrice says ${boxPrice(r, r)}`);
  for (let r = 1; r < 400; r++) check(boxPrice(r, r) >= boxPrice(r - 1, r - 1) && boxPrice(r, r) <= RAMP_TOP, `the box price must rise slowly and stop at ${RAMP_TOP}: box ${r + 1} costs ${boxPrice(r, r)}`);
  check(boxPrice(90, 60) === 20, 'an old park with many dance-party boxes in its count (rewards 90, 60 gifts) must not jump in price');
  // the late park of format 6 (save-v6.json: everything of its day, 640 stars kept): it opens with new gifts to come
  // and at the old price; Game.start then keeps at most one box's worth (checked in the browser, smoke)
  const old = JSON.parse(readFileSync(resolve(root, 'tools/fixtures/save-v6.json'), 'utf8'));
  const s = sanitize(migrate(JSON.parse(JSON.stringify(old))));
  const owned = s.unlocked.filter((u) => UNLOCK_ORDER.includes(u)).length;
  check(boxPrice(s.rewards, owned) === 20 && s.stars === 640, `save-v6.json: its next box must still cost 20 stars (got ${boxPrice(s.rewards, owned)}) and its stars be kept for Game.start (got ${s.stars})`);
}

// THE GAMES (#191, ladder.js `nextGift`): a second track beside the gift ladder. The order is the owner's; the ids are
// gifts like any (a number in the link, lower-case letters, nobody else's); the first comes once the park has two
// dinosaurs, in its next box, also in a park that was already playing at any depth of the ladder; every next one after
// GAME_EVERY minutes of play and GAME_GAP other gifts (while there are others); one at a time; the ladder's own order and
// toy rule unchanged; a box costs what it cost by its number
{
  const { SIGHTS } = await import(resolve(root, 'src/world/sights.js'));
  const { HOLIDAY_ITEMS } = await import(resolve(root, 'src/holidays.js'));
  const { TRICKS } = await import(resolve(root, 'src/dino/tricks.js'));
  const { FOOD_IDS } = await import(resolve(root, 'src/world/items.js'));
  check(same(GAME_ORDER, ['memory', 'whois', 'hideseek', 'tictactoe', 'jigsaw', 'spotdiff', 'song', 'fourrow']), `the games must come in the owner's order (30 Dec 2026): ${GAME_ORDER}`);
  check(GAME_DINOS === 2 && GAME_EVERY === 15 && GAME_GAP === 2, `the games' pace (owner: between the 2nd and 3rd dinosaur, then roughly every 15–30 minutes): ${GAME_DINOS} ${GAME_EVERY} ${GAME_GAP}`);
  const others = [...UNLOCK_ORDER, ...Object.keys(OUTFITS), ...TOY_IDS, ...DECOR_IDS, ...AREA_IDS, ...Object.keys(SPECIES), ...Object.keys(SIGHTS), ...HOLIDAY_ITEMS, ...TRICKS, ...FOOD_IDS];
  for (const g of GAME_ORDER) {
    check(/^[a-z]{1,24}$/.test(g), `game id "${g}": lower-case letters only (save.fresh keeps only those)`);
    check(LINK_IDS.includes(g), `game id "${g}" has no number in the transfer link (append it to LINK_IDS)`);
    check(!others.includes(g), `game id "${g}" is also another thing's id (an outfit, toy, decoration, place, species, sight, holiday thing, trick or food)`);
    check(typeof GAME_GIFTS[g] === 'string' && (['memory', 'ttt'].includes(GAME_GIFTS[g]) || readdirSync(resolve(root, 'src/scenes/games')).includes(`${GAME_GIFTS[g]}.js`)), `game "${g}" has no game at the table (GAME_GIFTS: ${GAME_GIFTS[g]})`);
  }
  check(new Set(GAME_ORDER).size === GAME_ORDER.length && new Set(Object.values(GAME_GIFTS)).size === GAME_ORDER.length, 'a game twice in GAME_ORDER or GAME_GIFTS');
  check(same(expandLadder(['*']), [...UNLOCK_ORDER, ...GAME_ORDER]), 'a scenario\'s "*" must be the whole ladder and every game (a park with everything)');

  /**
   * A park from `start` (its unlocked list) with `dinos`, playing on: a box every `every` seconds of play (0: all at
   * once), asked nextGift each time; nothing to give: the play clock runs on a minute. Returns what came, in order, with
   * the play clock of each.
   */
  const play = (start, { dinos = 3, every = 60, gameAt = null, playT = 0, seed = null } = {}) => {
    const U = [...start], got = [];
    let t = playT, at = gameAt;
    for (let n = 0; n < 2000 && !hasAll(U); n++) {
      const g = nextGift(U, { dinos, playT: t, gameAt: at, seed });
      if (!g) { t += 60; continue; }
      if (U.includes(g)) { got.push({ id: g, t, twice: true }); break; }
      const left = !!nextLadder(U, seed);
      U.push(g); got.push({ id: g, t, left });
      if (isGame(g)) at = t;
      t += every;
    }
    return { U, got, t };
  };
  const bad = [];
  const rules = (name, start, opt) => {
    const { U, got } = play(start, opt), games = got.filter((x) => isGame(x.id));
    const say = (m) => bad.push(`${name}: ${m}`);
    if (got.some((x) => x.twice)) say('a gift came twice');
    if (!hasAll(U)) say(`never got everything (${U.length})`);
    if (!same(games.map((x) => x.id), parkGames(opt?.seed ?? null).filter((g) => !start.includes(g)))) say(`the games came in another order: ${games.map((x) => x.id)}`);
    if (!start.some(isGame) && got[0]?.id !== GAME_ORDER[0] && (opt?.dinos ?? 3) >= GAME_DINOS) say(`the next box after the release is not ${GAME_ORDER[0]}: ${got[0]?.id}`);
    for (let k = 1; k < games.length; k++) {
      const a = got.indexOf(games[k - 1]), b = got.indexOf(games[k]);
      if (games[k].t - games[k - 1].t < GAME_EVERY * 60) say(`${games[k].id} came ${games[k].t - games[k - 1].t} s of play after ${games[k - 1].id}`);
      if (games[k].left && b - a - 1 < GAME_GAP) say(`${games[k].id} came with ${b - a - 1} gifts after ${games[k - 1].id} while others were left`);
    }
    // the ladder's own order (a fresh ladder never needs the toy rule) and never three toys in a row
    const lad = got.filter((x) => !isGame(x.id)).map((x) => x.id);
    if (!start.length && !same(lad, parkOrder(opt?.seed ?? null))) say('the ladder\'s gifts did not come in the park\'s order');
    const all = [...start, ...got.map((x) => x.id)], toy = (u) => TOY_IDS.includes(u);
    for (let i = Math.max(2, start.length); i < all.length; i++) if (toy(all[i]) && toy(all[i - 1]) && toy(all[i - 2]) && UNLOCK_ORDER.some((u) => !toy(u) && !all.slice(0, i).includes(u))) say(`three toys in a row at ${all[i]}`);
    // (nor two toys of one group back to back: a park from before the swaps, the review of #236)
    for (let i = Math.max(1, start.length); i < all.length; i++) if (toy(all[i]) && toy(all[i - 1]) && TOY_SWAPS.some((grp) => grp.includes(all[i]) && grp.includes(all[i - 1])) && UNLOCK_ORDER.some((u) => !toy(u) && !all.slice(0, i).includes(u))) say(`two toys of one group in a row: ${all[i - 1]}, ${all[i]}`);
    // the price of every box: what that box number cost before the games (a box is a box)
    for (let r = 0; r < got.length; r++) {
      const owned = giftCount([...start, ...got.slice(0, r).map((x) => x.id)]), box = start.length + r;
      if (start.length === 0 && boxPrice(box, owned) !== boxPrice(box, box)) { say(`box ${box + 1} costs ${boxPrice(box, owned)}, not ${boxPrice(box, box)}`); break; }
    }
    return { U, got, games };
  };
  // a new park (with time, all at once), and an old park at every depth of the ladder, with and without time passing
  rules('a new park', [], { every: 60 });
  rules('a new park, boxes all at once', [], { every: 0 });
  rules('a new park, a box every 10 min', [], { every: 600 });
  for (let d = 0; d <= UNLOCK_ORDER.length; d++) for (const every of [0, 45, 300]) rules(`an old park with ${d} gifts, a box every ${every} s`, UNLOCK_ORDER.slice(0, d), { every, playT: 7200 });
  // with a park's own order (owner 1 Jan 2027): new parks, and parks that got their gifts in the written order before
  // (every park alive then: halfway through a step it gets the rest of that step, in its own order)
  for (const seed of [0, 1, 10, 17, 123456789, 2842855745, 0xffffffff]) { // (0 and 2842855745: parks whose own toy trades the written one's rung, the review of #236)
    for (const every of [0, 60]) rules(`a new park (seed ${seed}), a box every ${every} s`, [], { every, seed });
    for (let d = 0; d <= UNLOCK_ORDER.length; d += 7) rules(`an old park with ${d} gifts of the written order (seed ${seed})`, UNLOCK_ORDER.slice(0, d), { every: 45, playT: 7200, seed });
    // (right after each toy of the written order: a park's own order may give that rung the other toy of its group. Its
    // first game came a moment before, so no game comes between to hide two toys back to back: the focused review of #236)
    for (const d of UNLOCK_ORDER.flatMap((u, i) => (TOY_IDS.includes(u) ? [i + 1] : []))) rules(`an old park just after the written ${UNLOCK_ORDER[d - 1]}, memory a moment ago (seed ${seed})`, ['memory', ...UNLOCK_ORDER.slice(0, d)], { every: 45, playT: 7200, gameAt: 7200, seed });
    // the written order before the steps (1 January 2027): every live park then got its gifts in it; the cape and the
    // paper lanterns have since swapped stretches
    const before = UNLOCK_ORDER.map((u) => (u === 'cape' ? 'lanterns' : u === 'lanterns' ? 'cape' : u));
    for (let d = 20; d <= 35; d++) rules(`a park with ${d} gifts of the order before the steps (seed ${seed})`, before.slice(0, d), { every: 45, playT: 7200, seed });
  }
  // the first game waits for the second dinosaur: one dinosaur, the ladder alone (as before the games)
  {
    const { got } = play([], { dinos: 1, every: 60 });
    const lad = got.map((x) => x.id);
    if (!same(lad.slice(0, UNLOCK_ORDER.length), UNLOCK_ORDER) || lad.slice(0, UNLOCK_ORDER.length).some(isGame)) bad.push(`one dinosaur: a game came, or the ladder changed: ${lad.slice(0, 8)}`);
    if (nextGift(UNLOCK_ORDER, { dinos: 1, playT: 1e6 }) !== null) bad.push('one dinosaur and the whole ladder: something came');
    if (nextGift([], { dinos: GAME_DINOS, playT: 0 }) !== GAME_ORDER[0] || nextGift(['look'], { dinos: GAME_DINOS - 1, playT: 1e6 }) === GAME_ORDER[0]) bad.push('the first game does not come with the second dinosaur');
  }
  // a park with everything of its day (allDone): one game when it is due, nothing between
  {
    let t = 7200, at = null, boxes = 0;
    const U = [...UNLOCK_ORDER], when = [];
    for (let m = 0; m < 400 && !hasAll(U); m++, t += 60) {
      const g = nextGift(U, { dinos: 5, playT: t, gameAt: at });
      if (!g) continue;
      boxes++; U.push(g); at = t; when.push(t);
      if (nextGift(U, { dinos: 5, playT: t, gameAt: at })) bad.push(`a park with everything got two boxes at once (${g})`);
    }
    const gaps = when.slice(1).map((w, i) => w - when[i]);
    if (!hasAll(U) || boxes !== GAME_ORDER.length || when[0] !== 7200 || gaps.some((g) => g !== GAME_EVERY * 60)) bad.push(`a park with everything: ${boxes} boxes at ${when}`);
    if (nextGift(U, { dinos: 5, playT: 1e9, gameAt: 0 }) !== null) bad.push('a park with every game still gets a box');
  }
  // the play clock of the last game: a save without one (a link, a save from before) waits for nothing; a game long ago
  // with gifts after it is due; one just now is not
  {
    const U = [...UNLOCK_ORDER.slice(0, 20), 'memory', 'bowtie', 'bubbles'].filter((u, i, a) => a.indexOf(u) === i);
    const after = U.length - 1 - U.indexOf('memory');
    if (after >= GAME_GAP && nextGift(U, { dinos: 3, playT: 100 }) !== 'whois') bad.push('no gameAt: the next game does not come');
    if (nextGift(U, { dinos: 3, playT: 100, gameAt: 90 }) === 'whois') bad.push('a game 10 s ago: the next came at once');
    if (nextGift(U, { dinos: 3, playT: 100 + GAME_EVERY * 60, gameAt: 100 }) !== 'whois') bad.push('15 minutes after a game: the next did not come');
    if (nextGift(U, { dinos: 3, playT: NaN, gameAt: 100 }) === 'whois') bad.push('a broken play clock lets a game through');
  }
  for (const b of bad.slice(0, 12)) problems.push(`the games' rule: ${b}`);
  if (bad.length > 12) problems.push(`the games' rule: … and ${bad.length - 12} more`);
  // the save: gameAt is kept as a number within 0 … playT, never anything else; it does not travel in a link (the next
  // game waits for nothing there); the table's button and his games do
  const keep = (v, playT = 500) => sanitize({ v: SAVE_VERSION, playT, gameAt: v }).gameAt;
  check(keep(300) === 300 && keep(900) === 500 && keep(-5) === 0 && keep('300') === undefined && keep(NaN) === undefined && keep(Infinity) === undefined && keep(null) === undefined,
    `gameAt is not kept or cleaned up: ${[300, 900, -5, '300', NaN, Infinity, null].map((v) => keep(v))}`);
  const s = sanitize({ v: SAVE_VERSION, playT: 600, gameAt: 120, unlocked: ['look', 'memory', 'whois'], open: { games: true, food: true } });
  check(same(sanitize(migrate(JSON.parse(JSON.stringify(s)))), s), 'a save with games is not stable: loading it a second time changes it');
  const moved = await decodeSave(await encodeSave(s));
  check(moved.open.games === true && same(moved.unlocked, s.unlocked) && moved.gameAt === undefined, `the games do not travel in a link as they should: ${JSON.stringify({ open: moved.open, unlocked: moved.unlocked, gameAt: moved.gameAt })}`);
}

// a save from a newer game (a species or a place this copy does not know): loadSave plays it but never writes it back
{
  check(!fromNewer(JSON.parse(readFileSync(resolve(root, 'tools/fixtures/save-v6.json'), 'utf8'))), 'save-v6.json counts as written by a newer game');
  check(fromNewer({ dinos: [{ id: 1, sp: 'notyetasaurus', area: 'valley' }] }), 'a dinosaur of an unknown species does not mark a save as newer');
  check(fromNewer({ dinos: [], areas: { moonbase: { decor: [] } } }), 'an unknown place does not mark a save as newer');
  check(fromNewer({ dinos: [], areas: { valley: { pending: { kind: 'egg', sp: ['trex', 'notyetasaurus'] } } } }), 'an egg of an unknown species does not mark a save as newer');
  check(fromNewer({ dinos: [], sights: ['geyser', 'notyetasight'] }) && !fromNewer({ dinos: [], sights: [...LATER_SIGHTS] }), 'an unknown later sight does not mark a save as newer (or a known one does)');
  check(!fromNewer({ dinos: [{ id: 1, sp: 'trex' }], unlocked: ['notyetahat'] }), 'an unknown gift alone marks a save as newer (gifts travel as names: no need)');
}

// the games' records (the games lab) survive a reload however long the pictures seen and the logs grow (review 1 A:
// past 4000 characters the whole record used to go, with every level, the mark and the star cap)
{
  const lv = {}; for (const k of ['memory', 'ttt', 'connect4', 'whois', 'jigsaw', 'song', 'spotdiff', 'hide']) lv[k] = { lv: 2.123456789012345, sd: 0.6123456789, day: 20400, n: 7, ys: [0.1, 0.2, 0.3, 0.4, 0.5], ex: false, cap: 3, capDay: 20399, last: 2 };
  const log = Array.from({ length: 40 }, (_, i) => ({ t: 123.456789 + i, n: 16, hints: 2, drops: Array.from({ length: 30 }, (_, j) => j) }));
  const games = { with: 1, mark: 'egg', stars: 2, lv, jigsaw: { done: 4, pics: Array.from({ length: 40 }, (_, i) => `pic-${i}-${'x'.repeat(60)}`), log }, spotdiff: { pics: Array.from({ length: 40 }, (_, i) => `p${i}`) }, shadow: { level: 3 }, fossil: { level: 2 } };
  check(JSON.stringify(games).length > 8000, 'the games record test is not long enough to test anything');
  const g = sanitize(migrate(JSON.parse(JSON.stringify({ ...JSON.parse(readFileSync(resolve(root, 'tools/fixtures/save-v6.json'), 'utf8')), games })))).games;
  check(g && g.mark === 'egg' && g.stars === 2 && g.with === 1 && Object.keys(g.lv ?? {}).length === 8 && g.lv.song.lv === 2.1235 && g.lv.song.capDay === 20399 && g.jigsaw.done === 4 && g.shadow.level === 3,
    `a long games record did not survive a reload: ${JSON.stringify(g)?.slice(0, 300)}`);
}
// …and one still past GAMES_MAX (24000) once tidied (lists cut to 12, strings to 200): the pictures seen and the logs go
// first, the levels, the mark and the rest stay (#183's review: the case above tidies down to 3 KB and never got there)
{
  const big = { with: 1, mark: 'egg', stars: 2, lv: { song: { lv: 2, day: 20400 } } };
  for (let i = 0; i < 20; i++) big[`g${i}`] = { done: 3, pics: Array.from({ length: 12 }, (_, j) => `p${j}-${'y'.repeat(190)}`), log: Array.from({ length: 12 }, (_, j) => ({ t: j, note: 'z'.repeat(150) })) };
  check(20 * 12 * 190 > 24000, 'the over-size games record is not big enough to reach the limit');
  const g = sanitize(migrate(JSON.parse(JSON.stringify({ ...JSON.parse(readFileSync(resolve(root, 'tools/fixtures/save-v6.json'), 'utf8')), games: big })))).games;
  check(g && g.mark === 'egg' && g.stars === 2 && g.lv?.song?.lv === 2 && g.g0?.done === 3 && g.g19?.done === 3 && !('pics' in g.g0) && !('log' in g.g19) && JSON.stringify(g).length <= 24000,
    `an over-size games record lost more than its pictures and logs: ${JSON.stringify(g)?.slice(0, 300)}`);
}

// nonsense in the save slot must never crash the game
for (const junk of [null, 42, 'x', [], {}, { dinos: 'no' }, { v: 99, dinos: [{ sp: 'unicorn' }, null, { sp: 'trex', xp: 'many' }] }]) {
  try { const s = sanitize(migrate(junk)); check(Array.isArray(s.dinos) && s.v === SAVE_VERSION, `junk ${JSON.stringify(junk)} did not become a clean save`); }
  catch (e) { problems.push(`junk ${JSON.stringify(junk)} crashed: ${e.message}`); }
}

if (problems.length) { console.log(`save compatibility: ${problems.length} problem(s)\n- ${problems.join('\n- ')}`); process.exit(1); }
console.log(`ok – ${files.length} old save(s) open in format version ${SAVE_VERSION} with nothing lost`);
