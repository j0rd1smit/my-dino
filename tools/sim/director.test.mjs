// The director (#78, src/engine/director.js) in node: one table says when the stage is free, and the big moments are
// worked out from the save every half second. The browser's director section (tools/smoke-director.mjs, gone by the
// deletion rule: notes/testing.md), on the scenario with a full meter ("meter-full"), on several seeds.
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds, r2 } from './lib-story.mjs';
import { Director, FACTS, STAGE, PAUSE } from '../../src/engine/director.js';

hushConsole();

// The table as it is meant to be (a copy on purpose: a fact that drops out of a row, or a new one, fails here until it
// is changed in both places, deliberately). Every row kept the blockers of the hand-written test it replaced; moment
// added sheet, held and playing (review of #78).
const EXPECTED = {
  moment: 'off away present flying show scene mode night still growing sheet held playing', land: 'mode night scene show sheet',
  grow: 'show scene flying mode night sheet', travel: 'off away mode night scene show flying growing', look: 'off away mode scene show flying',
  visit: 'away show scene present flying', moon: 'away show flying scene', game: 'off mode night away scene show present flying held',
  learn: 'mode night still away scene show flying held', visitor: 'off mode night still away scene show present flying', care: 'mode night still scene show',
  weather: 'off mode night scene show', garden: 'off mode night still scene show', coach: 'off scene show away flying', arrive: 'mode night scene show',
  table: 'away show scene present flying night', // (#157, the games table: a lab)
  wish: 'off night scene show', whistle: 'mode night away present flying scene show',
  boxopens: 'off away mode night scene show flying growing sheet held finger choosing nobody', // (#206: a gift box left unopened opens by itself)
};

// 0. the table itself, on a stand-in game: each fact blocks exactly the kinds that list it, and names itself
{
  const clear = () => ({ started: true, travelling: false, night: false, still: false, mode: 'play', rewards: { active: false }, growShow: null,
    presentFlying: false, present: null, held: null, time: 0, together: { on: false }, pointers: new Map(), noTouchFor: () => false, actors: [{ growing: false, removed: false }], hud: { open: null, _drag: null, calling: false, overlay: { classList: { contains: (c) => c === 'hidden' } } } });
  const set = { off: (G) => { G.started = false; }, away: (G) => { G.travelling = true; }, night: (G) => { G.night = true; }, still: (G) => { G.still = true; },
    mode: (G) => { G.mode = 'visit'; }, scene: (G) => { G.rewards.active = true; }, show: (G) => { G.growShow = {}; }, flying: (G) => { G.presentFlying = true; },
    present: (G) => { G.present = {}; }, growing: (G) => { G.actors[0].growing = true; }, held: (G) => { G.held = {}; }, finger: (G) => { G.pointers.set(1, {}); }, choosing: (G) => { G.hud.open = 'food'; }, nobody: (G) => { G.noTouchFor = (sec) => sec <= 300; }, playing: (G) => { G.together.on = true; }, sheet: (G) => { G.hud.overlay.classList.contains = () => false; } };
  const wrong = [];
  const D0 = new Director(clear());
  for (const kind of Object.keys(STAGE)) if (D0.why(kind)) wrong.push(`${kind} blocked in a quiet park by ${D0.why(kind)}`);
  for (const fact of Object.keys(FACTS)) {
    if (!set[fact]) { wrong.push(`no test for the fact ${fact}`); continue; }
    const G = clear(); set[fact](G);
    const D = new Director(G);
    for (const [kind, list] of Object.entries(STAGE)) {
      const why = D.why(kind), want = list.includes(fact) ? fact : '';
      if (why !== want) wrong.push(`${kind} with ${fact}: "${why}", wanted "${want}"`);
    }
  }
  for (const [kind, list] of Object.entries(STAGE)) for (const f of list) if (!FACTS[f]) wrong.push(`${kind} lists an unknown fact ${f}`);
  for (const kind of new Set([...Object.keys(STAGE), ...Object.keys(EXPECTED)])) {
    const has = [...(STAGE[kind] ?? [])].sort().join(' '), want = (EXPECTED[kind] ?? '').split(' ').filter(Boolean).sort().join(' ');
    if (has !== want) wrong.push(`${kind}: [${has}], expected [${want}]`);
  }
  check('the director (#78): one table says when the stage is free; every fact blocks exactly the kinds that list it', !wrong.length, wrong.slice(0, 6));
}

const R = { star: [], flying: [], night: [], album: [], visit: [], held: [], pause: [] };
for (const seed of seeds()) {
  const H = await makeGame({ scenario: 'meter-full', seed, params: 'calm=weather,games&still=0' });
  const { G, step, until } = H;
  until(() => G.started && G.mode === 'play' && G.actors.length === 3, 30);
  // nothing of their own accord (no nest, no favourite thing, no wishes, no ouches); the moment a present starts to fly
  // is noted in game time
  G._eggDue = () => false; G.favourites.pay = () => false; G.save.settings.ouch = false; G.save.settings.poop = false; G.wishes.off = true;
  for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
  let flyAt = null;
  const D = G.director, u = D.update.bind(D);
  D.update = (dt) => { u(dt); if (G.presentFlying && flyAt == null) flyAt = G.time; };
  const look = () => ({ t: r2(G.time), flyAt: flyAt == null ? null : r2(flyAt), night: G.night, mode: G.mode, flying: !!G.presentFlying,
    present: G.present ? G.present.kind : null, stars: G.save.stars, need: G.starsNeeded, why: D.why('moment') });
  const reset = () => { flyAt = null; G._presentAway(); G.here.pending = null; G.save.stars = 0; G._updateMeter(); };
  const landed = (sec = 30) => until(() => !!G.present?.prop?.landed, sec);
  step(3.5); // (the start holds moments back for 2.5 s)
  reset();

  // 1. a star fills the meter: the present waits until the star is in (about a second), then flies; it lands in the park
  {
    G.save.stars = G.starsNeeded - 1; const st0 = G.time; G.reward(G.actors[0], 'test', 0, 1);
    const flew = until(() => flyAt != null, 30), flight = look();
    const ok = landed(), land = look(), pics = win(H).document.querySelectorAll('.fly.present').length;
    R.star.push({ seed, flew, landed: ok, wait: flyAt == null ? null : r2(flyAt - st0), flight, land, pics });
  }

  // 2. while it flies the stage is taken: no close-up, no moon (the moon only yawns); then it lands as always
  {
    reset(); G.save.stars = G.starsNeeded;
    until(() => G.presentFlying, 30);
    const during = { visit: G.openVisit(G.actors[1]), mode: G.mode, moon: (G.setNight(true), G.night), why: D.why('visit') };
    landed();
    R.flying.push({ seed, during, after: look() });
  }

  // 3. a full meter at night waits for the morning: nothing all night, and in the morning it comes by itself (no new
  // star), after the morning's pause
  {
    reset(); G.setNight(true); G.save.stars = G.starsNeeded + 1;
    step(5);
    const night = look(), sun = G.time;
    G.setNight(false);
    const morning = until(() => flyAt != null, 30);
    R.night.push({ seed, night, morning, pause: flyAt == null ? null : r2(flyAt - sun) });
    landed();
  }

  // 4. under the album nothing lands; closed, it comes
  {
    reset(); G.hud.openAlbum(); G.save.stars = G.starsNeeded;
    step(4);
    const album = look();
    G.hud.closeOverlay();
    const closed = until(() => flyAt != null, 30);
    R.album.push({ seed, album, closed });
    landed();
  }

  // 5. a box that flew while a close-up opened waits in the save and lands when the close-up closes (#66), without a
  // new star
  {
    reset(); G.save.stars = G.starsNeeded;
    until(() => G.presentFlying, 30);
    G.presentFlying = false; G.openVisit(G.actors[1]); G.presentFlying = true; // (as if he opened it a frame before the flight began)
    until(() => !G.presentFlying, 30); step(1);
    const inVisit = look();
    G.closeVisit();
    const back = until(() => !!G.present && G.mode === 'play', 30);
    R.visit.push({ seed, inVisit, back, out: look() });
  }

  // 6. food in his hand: a box waits (it would turn everybody's head away from the food); dropped, it comes
  {
    reset(); D.holdUntil = 0; G.hold('meat'); G.save.stars = G.starsNeeded;
    step(2.5);
    const held = { ...look(), held: G.held?.id ?? null };
    G._clearHeld();
    const came = until(() => flyAt != null, 30);
    R.held.push({ seed, held, came });
    landed();
  }

  // 7. one at a time, with a pause: after a moment (here a box that waited in the save lands) the next waits PAUSE s
  {
    reset(); D.holdUntil = 0; G.here.pending = { kind: 'gift', sp: [] };
    const came = until(() => !!G.present, 30);
    R.pause.push({ seed, came, gap: r2(D.holdUntil - G.time) });
  }
}
function win(H) { return H.win; }

check('…a star that fills the meter: the box flies once the star is in (a second of game time), then lands in the park',
  R.star.every((r) => r.flew && r.landed && r.wait >= 0.9 && r.wait < 3 && r.land.present === 'gift' && r.land.stars === 0 && r.pics === 0), R.star);
check('…while a box flies in: no close-up and no night; then it lands as always',
  R.flying.every((r) => r.during.visit === false && r.during.mode === 'play' && !r.during.moon && r.during.why === 'flying' && r.after.present === 'gift' && !r.after.night), R.flying);
check('…a full meter at night: nothing all night; the box comes in the morning by itself, after the morning pause',
  R.night.every((r) => r.night.night && !r.night.flying && !r.night.present && r.night.stars === r.night.need + 1 && r.night.why === 'night' && r.morning && r.pause >= 3.4 && r.pause < 6), R.night);
check('…a full meter under the album: nothing lands while it is open; it comes when the album closes',
  R.album.every((r) => !r.album.flying && !r.album.present && r.album.why === 'sheet' && r.closed), R.album);
check('…a box that flew in during a close-up waits in the save, and lands when the close-up closes',
  R.visit.every((r) => r.inVisit.mode === 'visit' && !r.inVisit.present && r.back && r.out.present === 'gift' && r.out.stars === 0), R.visit);
check('…food in his hand: a full meter waits; with the hand empty the box comes',
  R.held.every((r) => r.held.held === 'meat' && !r.held.flying && !r.held.present && r.held.why === 'held' && r.came), R.held);
check(`…after a moment the next one waits about ${PAUSE} s (a nest sent elsewhere is not followed by a box half a second later)`,
  R.pause.every((r) => r.came && r.gap > PAUSE - 1 && r.gap <= PAUSE), R.pause);
