// How long does it take? A scripted child plays the real game (no drawing, twenty steps a
// frame) and the minutes of play to every milestone are printed. Needs the dev server (not with SIM=1).
//   node tools/pace.mjs [minutes=30] [runs=2] [profiles=keen,casual,ignoring,watcher]
//   SESSION=0 node tools/pace.mjs … ← one long session (default SESSION=5: the play is cut into sessions of five
//                                      minutes; only the counting of empty sessions uses it since the areas)
//   SIM=1 node tools/pace.mjs …     ← the same child in plain node (tools/sim/harness.mjs: no browser, no server, seeded
//                                      per run, steps of 1/20 s as the browser's fast=20 takes them; no holiday boxes).
//                                      About ten times quicker: 240 minutes of play in about a minute or two (#191)
//   SIM=1 FROM=save.json node tools/pace.mjs … ← the child plays on from that park (a save as the game stores it)
// The children:
//   keen      answers every wish after about 5 s, opens presents at once, scoops, makes peace
//   casual    answers half of the wishes, after about 12 s; taps and plays in between
//   ignoring  never answers a wish: taps dinosaurs, pours food on the ground, throws the ball
//   watcher   keen for 3 minutes, then hands off for 5 (no touch at all: he watches), and again (#154)
// The dinosaurs' own games (tag, follow the leader, tug, pass, the seesaw: notes/game-loop.md "They play together")
// are counted: how many a child sees, and for the watcher how soon the first comes after he lets go (#154).
// Areas (notes/game-loop.md): a window that beckons (a nest waits there, or the baby lives there)
// is followed like a wish (`travel`: how likely, after `react` seconds); now and then a child also
// taps a window just to look (`wander`: minutes between such trips).
// Every child touches the screen (Game.touched) whenever it does anything: after a minute without
// a touch time stands still (#64), and every profile, the ignoring one too, taps well within that.
// Targets (notes/game-loop.md, "Pace"): a session is 3–5 minutes and holds at least one
// event; the first gift box in the first session; the second dinosaur in the second or third.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const [, , minutesArg = '30', runsArg = '2', profilesArg = 'keen,casual,ignoring,watcher'] = process.argv;
const MINUTES = +minutesArg, RUNS = +runsArg, SIM = !!process.env.SIM && process.env.SIM !== '0';
// (node: the game's modules as the node checks load them, three.js without a GPU: before the first of them is imported)
if (SIM) (await import('node:module')).register(new URL('./sim/hooks.mjs', import.meta.url));
const { GAME_ORDER } = await import('../src/ladder.js');
const SKILL_N = (await import('../src/engine/save.js')).SKILL_IDS.length;
const SPECIES_N = (await import('../src/dino/species.js')).SPECIES_IDS.length, { XP_ADULT } = await import('../src/dino/growth.js');
const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
const SESSION = process.env.SESSION === undefined ? 5 : +process.env.SESSION; // (minutes; 0 = one long session)
const PROFILES = {
  keen: { answer: 1, react: 5, present: 3, tapEvery: 25, pour: 0, travel: 1, wander: 5 },
  casual: { answer: 0.5, react: 12, present: 6, tapEvery: 12, pour: 60, travel: 0.5, wander: 4 },
  ignoring: { answer: 0, react: 0, present: 15, tapEvery: 6, pour: 35, travel: 0.25, wander: 2.5 },
  watcher: { answer: 1, react: 5, present: 3, tapEvery: 25, pour: 0, travel: 1, wander: 5, watch: [180, 300] }, // (seconds keen, seconds hands off)
};

/** Runs inside the page: wraps game.step with a child that plays. */
function installBot(P, minutes, session, nSpecies, xpAdult, games = []) {
  const G = window.game;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const B = (window.__bot = { t: 0, marks: {}, log: [], done: false, events: [], games: [], offs: [] });
  const mark = (name) => { if (B.marks[name] === undefined) { B.marks[name] = +(B.t / 60).toFixed(2); B.events.push(B.t); } };
  let tapT = 5, pourT = P.pour, actT = 0, presentT = 0, nightT = 0, visitT = 0, hatched = 0;
  const decided = new WeakMap(); // wish → will this child answer it?
  G.renderer.render = () => {}; // nobody is watching
  G.save.settings.sound = false; G.applySettings?.();
  const step = G.step.bind(G);
  const touch = () => G.touched?.(); // (a finger on the screen: time runs, #64)
  void session;
  B.trips = 0; // (trips to another area: following a beckoning window, or just looking)
  let beckonT = 0, wanderT = P.wander * 60;
  // the dinosaurs' own games: every one that starts (by the park's director, or because he put out the rope or the ball)
  const tg = G.together, start0 = tg.start.bind(tg);
  tg.start = (...a) => { const g = start0(...a); if (g) B.games.push({ t: B.t, kind: g.kind, byChild: !!g.opts?.byChild }); return g; };
  // the watcher: keen for watch[0] s, then hands off for watch[1] s (from the first moment the park is just the park:
  // nothing open, no show, no night: that is where he puts the tablet down), and again
  let phase = 'on', phaseT = 0;
  // game wishes (#217): every one that starts; the child who answers it opens the table from its bubble and plays there
  // for 60–120 s, then the game's end is a stub (the wish done, as a game played with a reasonable try pays it: scenes/table.js _payEnd, #239)
  B.gw = [];
  const ws0 = G.wishes.start.bind(G.wishes);
  G.wishes.start = (...a) => { const w = ws0(...a); if (w?.kind === 'game') B.gw.push({ t: B.t, k: w.item, ans: null }); return w; };
  let tableT = 0, tableFor = 0;
  // free games (#191's review: they grow the friend too, three paid a refill, scenes/table.js _payStar): a child who
  // answers wishes opens the table himself when its button arrives (with its hand), and one table visit in three after
  // that (after every second game wish he answered), at the next quiet moment at least 3 minutes after his last visit:
  // one game there, its end a stub as above
  B.fg = 0; let freeDue = 0, wishVisits = 0, lastTable = -1e9, tableFree = false, btnSeen = false;
  const go = (id) => { if (G.canTravel?.(id)) { touch(); B.trips++; G._swapArea(id); G._greet(); G.after(1.5, () => G._checkMeter()); } }; // (the swap without the window's animation: nobody draws here)
  G.step = (dt) => {
    step(dt);
    if (B.done) return;
    B.t += dt;
    if (G.still) B.still = (B.still ?? 0) + dt; // (should stay 0: every child touches often enough, #64)
    const S = G.save;
    // ---- what has happened so far
    for (const k of Object.keys(S.open)) if (k !== 'wash') mark('button: ' + k); // (wash is no button: the sponge just stays in the close-up from the first mud on, #72)
    if (S.stars > 0 || S.rewards > 0) mark('first star');
    for (let i = 1; i <= S.rewards; i++) mark('gift box ' + i);
    // (counted in the save: from the fifth on, the family lives in more than one area)
    if (S.dinos.length > hatched) { hatched = S.dinos.length; mark('dinosaur ' + hatched + ' hatched'); }
    for (let n = 2; n <= G.areasOwned.length; n++) mark('area ' + n + ' opened');
    S.dinos.forEach((d, i) => { if (d.xp >= 20) mark('dinosaur ' + (i + 1) + ' is a kid'); if (d.xp >= xpAdult) mark('dinosaur ' + (i + 1) + ' is adult'); });
    if (S.flowers > 0) mark('first pile scooped');
    { let n = 0; for (const d of S.dinos) n += (d.tricks ?? []).filter((t) => t !== 'jump').length; for (let i = 1; i <= n; i++) mark('trick learned ' + i); } // (#108: the jump comes with growing up; flop, roll … are learned by care)
    for (let i = 1; i <= (S.sights ?? []).length; i++) mark('sight ' + i + ' arrived'); // (#109: the later sights, on the play clock)
    // the games (#191: a second track beside the ladder, each in a gift box: an event like any gift)
    for (const g of games) if (S.unlocked.includes(g)) mark('game: ' + g);
    // everything unlocked (not events, just how long it takes: a parent asks "how long until he has it all?"), every game too
    if (G._nextUnlock() === null && games.every((g) => S.unlocked.includes(g))) B.marks['every gift unlocked'] ??= +(B.t / 60).toFixed(2);
    if (new Set(S.dinos.map((d) => d.sp)).size >= nSpecies) {
      B.marks['every species hatched'] ??= +(B.t / 60).toFixed(2);
      if (S.dinos.every((d) => (d.xp ?? 0) >= xpAdult)) B.marks['every dinosaur grown up'] ??= +(B.t / 60).toFixed(2); // (in every area)
    }
    for (const m of [5, 10, 15, 20, 30]) if (B.t >= m * 60 && !B.marks['@' + m]) { B.marks['@' + m] = 1; B.log.push({ min: m, stars: S.stars, gifts: S.rewards, wishes: S.wishes, dinos: S.dinos.map((d) => d.sp + ':' + Math.round(d.xp) + ':' + d.area).join(' ') }); }
    if (B.t >= minutes * 60) { B.done = true; return; }
    if (P.watch) {
      phaseT += dt;
      if (phase === 'on' && phaseT >= P.watch[0] && G.mode === 'play' && !G.rewards.active && !G.growShow && !G.night && !G.present && !G.presentFlying && !G.held && !G.hud.open) { phase = 'off'; phaseT = 0; B.offs.push(B.t); }
      else if (phase === 'off' && phaseT >= P.watch[1]) { phase = 'on'; phaseT = 0; }
      if (phase === 'off') { // (hands off: he only watches. What holds their games back meanwhile, a second at a time)
        if (!tg.on && (B.heldT = (B.heldT ?? 0) + dt) >= 1) {
          B.heldT = 0; const w = tg.why || (tg.nextT > 0 ? 'waiting' : 'free'); (B.held ??= {})[w] = (B.held[w] ?? 0) + 1;
          // (fewer than two free: why each of the others is not, a dinosaur-second at a time; Together.free's terms in order)
          if (w === 'alone') for (const a of G.actors) {
            if (a.removed || a.data.area !== S.area || tg.free(a)) continue;
            const wi = G.wishes.of(a);
            const r = a.asleep ? 'asleep' : a.frozen ? 'frozen' : a.script ? 'script' : a.busy ? 'busy' : a.underFinger ? 'finger' : a.watching ? 'watching' : a.outside ? 'outside'
              : a.growing ? 'growing' : a.data.ouch ? 'ouch' : a.mud ? 'mud' : wi && !tg.wishFree(a) ? `wish ${wi.kind}${wi.age <= 30 ? ' (fresh)' : ''}` : a.food && !a.food.gone ? 'food'
              : a.bp ? 'ball' : a.mate ? 'mate' : a.fav ? 'favourite' : G.zone?.owner === a ? 'zone' : `state ${a.state}`;
            (B.alone ??= {})[r] = (B.alone[r] ?? 0) + 1;
          }
        }
        return;
      }
    }
    // ---- the child
    actT -= dt;
    if (G.rewards.active) { if (actT < 0) { actT = 0.7; touch(); G.rewards.pointer({ distanceSqToPoint: () => Math.random() }); } return; }
    if (G.growShow) return;
    if (G.night) { nightT += dt; if (nightT > 10 && G.sunReady) { nightT = 0; touch(); G.setNight(false); } return; }
    if (G.mode === 'visit') { visitT += dt; touch(); if (G.visit.wash) G.visit.scrub(); if (G.visit.brush) G.visit.takeBrush(); if (visitT > (G.visit.wash || G.visit.brush ? 25 : 7)) { visitT = 0; G.closeVisit(); } return; } // (washing: rub, rub, rub)
    if (G.mode === 'table') { // (at the table for a game wish: a finger on it all along; then the game's end)
      tableT += dt; touch(); G.table.idle = 0;
      if (tableT > tableFor) {
        const T = G.table, a = T.actor, k = T.asked;
        if (tableFree) { if (a) { T._payStar(); B.fg++; } }
        else if (a && k && G.wishes.did(a, 'game', k)) { const e = B.gw.find((x) => x.ans == null && x.k === k); if (e) e.ans = B.t; if (++wishVisits % 2 === 0) freeDue++; }
        G.closeTable(); tableT = 0; tableFree = false; lastTable = B.t;
      }
      return;
    }
    if (G.mode !== 'play') return;
    if (G.present?.prop?.landed) { presentT += dt; if (presentT > P.present) { presentT = 0; touch(); G.openPresent(); } return; }
    presentT = 0;
    const will = (w) => { if (!decided.has(w)) decided.set(w, Math.random() < P.answer); return decided.get(w); };
    if (actT < 0 && P.answer > 0) {
      // a squabble, an ouch, a pile: each is one touch (or one plaster)
      if (G.squabble) { G.sqT = (G.sqT ?? 0) + 1; if (G.sqT > P.react && will(G.squabble)) { G.sqT = 0; touch(); G.squabble.a?.tap?.(); actT = 1; } } else G.sqT = 0;
      const sore = G.actors.find((a) => a.data.ouch && !a.asleep);
      if (sore && G.opened('visit') && will(sore.data) && (sore.oT = (sore.oT ?? 0) + 1) > P.react + 4) { sore.oT = 0; touch(); G.select?.(sore, true); if (G.openVisit()) { G.visit.treat(G.visit.actor?.needsCare ?? 'plaster'); visitT = 0; } actT = 1; return; }
      const pile = G.items.poops.find((p) => p.phase === 'sit' && p.age > P.react);
      if (pile && will(pile)) { touch(); G.items.scoopPoop(pile); actT = 1.5; }
      const dry = G.garden?.thirsty; // drooping flowers: the watering can, a touch on the bed
      if (dry && dry.age > P.react && will(dry) && !G.garden.pour) { touch(); G.garden.water(true); actT = 1.5; }
      for (const w of [...G.wishes.list]) {
        if (w.age < P.react || !will(w) || w.given) continue;
        const a = w.actor;
        touch();
        if (w.kind === 'food') { if (G.items.foods.some((f) => f.forActor === a)) continue; G.give(w.item, a); } else if (w.kind === 'cuddle') { for (let i = 0; i < 4; i++) a.pet(0.5); } else if (w.kind === 'play') G.useItem(w.item);
        else if (w.kind === 'sleepy') { nightT = 0; G.setNight(true); } else if (w.kind === 'outfit') { if (G.openDress()) { G.wear(w.item); G.closeDress(); G.hud.closeTray(); } } else if (w.kind === 'place') G.usePlace?.(w.item);
        else if (w.kind === 'wash') { G.select?.(a, true); if (G.openVisit()) { visitT = 0; G.visit.sponge(); } }
        else if (w.kind === 'teeth' || w.kind === 'trick') { G.select?.(a, true); if (G.openVisit() && G.visit.actor === a) { visitT = 0; if (w.kind === 'teeth') G.visit.takeBrush(); else G.visit.trick(w.item); } } // (the toothbrush: scrub, scrub; a trick: its picture)
        else if (w.kind === 'game') { G.wishes.showMe(a); if (G.mode === 'table') { tableT = 0; tableFor = rnd(60, 120); } } // (its bubble: the table, #217)
        actT = 2; break;
      }
      // (nothing else to do) a free game: the games button (the table's own menu: one game, the friend whoever sits down)
      if (!btnSeen && !G.hud.gamesBtn.hidden && G.opened('games')) { btnSeen = true; freeDue++; }
      if (actT < 0 && freeDue > 0 && B.t - lastTable > 180 && !G.wishes.list.some((w) => w.kind === 'game') && !G.hud.gamesBtn.hidden && G.openTable?.(null, 'park')) {
        touch(); freeDue--; tableFree = true; tableT = 0; tableFor = rnd(60, 120); actT = 2; return;
      }
      if (actT < 0) actT = 1;
    }
    // free play: a tap here, a stroke there; the careless child also pours food and throws the ball
    tapT -= dt;
    if (tapT < 0) { tapT = rnd(P.tapEvery * 0.6, P.tapEvery * 1.4); touch(); const a = pick(G.actors.filter((x) => !x.asleep && !x.frozen)); if (a) { if (Math.random() < 0.6) a.tap(); else for (let i = 0; i < 3; i++) a.pet(0.5); } }
    // areas: a beckoning window (a nest waits there, or the baby lives there and none here, or a baby there waits at the
    // edge of a kid: ui/hud.js _beckon) is followed like a wish
    const baby = (d) => (d.xp ?? 0) < 20;
    const call = G.areasOwned.find((id) => id !== S.area && (S.areas[id]?.pending?.kind === 'egg' || (!G.livesIn(S.area).some(baby) && G.livesIn(id).some(baby))
      || G.livesIn(id).some((d) => G.atKidEdge(d))));
    if (call) { beckonT += dt; if (beckonT > P.react + 14) { beckonT = 0; if (Math.random() < P.travel) go(call); } } else beckonT = 0;
    wanderT -= dt;
    if (wanderT < 0) { wanderT = rnd(P.wander * 40, P.wander * 80); const other = G.areasOwned.filter((id) => id !== S.area); if (other.length) go(pick(other)); }
    if (P.pour) { pourT -= dt; if (pourT < 0) { pourT = rnd(P.pour * 0.6, P.pour * 1.4); touch(); if (G.opened('toys') && Math.random() < 0.5) G.useItem('ball'); else if (G.opened('food')) G.useItem(pick(['meat', 'fish', 'fern', 'fruit'])); } }
  };
}

const results = [];
/** What a run measured (in the page, or in node). */
const collect = (B, G) => ({ marks: B.marks, log: B.log, events: B.events, still: Math.round(B.still ?? 0), trips: B.trips, games: B.games, offs: B.offs, held: B.held ?? null, alone: B.alone ?? null, gw: B.gw ?? [], fg: B.fg ?? 0,
  hand: G.coach ? { perMin: Array.from(G.coach.stats.perMin, (x) => x ?? 0), n: Object.entries(G.save.learn ?? {}).filter(([k]) => G.coach.learned(k)).length, bySkill: G.coach.stats.bySkill } : null });
const finish = (name, r, out, errors) => {
  // the longest stretch without any event, and how many sessions (SESSION minutes, else 5) had none
  const ev = [0, ...out.events.sort((a, b) => a - b), MINUTES * 60];
  let gap = 0; for (let i = 1; i < ev.length; i++) gap = Math.max(gap, ev[i] - ev[i - 1]);
  const W = (SESSION || 5) * 60; let empty = 0; for (let s = 0; s + W <= MINUTES * 60; s += W) if (!out.events.some((e) => e >= s && e < s + W)) empty++;
  results.push({ name: `${name} ${r + 1}`, ...out, gap: +(gap / 60).toFixed(1), empty, errors });
  console.error(`  ${name} ${r + 1}: done${errors.length ? ' — PAGE ERRORS: ' + errors.join(' | ') : ''}`);
};
if (SIM) {
  // (plain node: the real game on the harness of the node checks, tools/sim/harness.mjs; the child is the same function)
  const { readFileSync } = await import('node:fs');
  const { makeGame, hushConsole, pageErrors } = await import('./sim/harness.mjs');
  hushConsole();
  const from = process.env.FROM ? JSON.parse(readFileSync(process.env.FROM, 'utf8')) : null;
  const DT = 1 / 20;
  let n = 0;
  for (const name of profilesArg.split(',')) {
    for (let r = 0; r < RUNS; r++) {
      const H = await makeGame({ save: from ? JSON.parse(JSON.stringify(from)) : null, seed: 101 + n++, params: 'pace=1' }), G = H.G;
      window.game = G;
      const e0 = pageErrors.length;
      installBot(PROFILES[name], MINUTES, SESSION, SPECIES_N, XP_ADULT, GAME_ORDER);
      const B = window.__bot;
      for (let k = 1; !B.done; k++) {
        G.step(DT); H.clock.t += DT * 1000;
        if (k % 4 === 0) G.hud.update(4 * DT);
        if (k % 2000 === 0) await new Promise((res) => setTimeout(res, 0)); // (the page's promises: a module, a picture)
      }
      finish(name, r, collect(B, G), pageErrors.slice(e0));
    }
  }
} else {
if (process.env.FROM) console.warn('note: FROM works with SIM=1 only');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const name of profilesArg.split(',')) {
  for (let r = 0; r < RUNS; r++) {
    const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${base}/?autostart=1&q=1&nosw=1&fast=20`, { waitUntil: 'load' });
    await page.waitForFunction('window.game && window.game.started', null, { timeout: 60000 });
    // (the species count comes from the game being played, not from this checkout: BASE may serve another one)
    const nSpecies = await page.evaluate(`import('./src/dino/species.js').then((m) => m.SPECIES_IDS.length)`);
    if (nSpecies !== SPECIES_N) console.warn(`note: ${base} plays ${nSpecies} species, this checkout has ${SPECIES_N}: BASE serves another checkout`);
    await page.evaluate(`(${installBot.toString()})(${JSON.stringify(PROFILES[name])}, ${MINUTES}, ${SESSION}, ${nSpecies}, ${XP_ADULT}, ${JSON.stringify(GAME_ORDER)})`);
    await page.waitForFunction('window.__bot.done', null, { timeout: (30 + MINUTES * 0.2) * 60000, polling: 1000 } /* (600 minutes of play take about 40 real ones, an hour on a busy machine; 30 took over 13 there) */);
    const out = await page.evaluate(`(${collect.toString()})(window.__bot, window.game)`);
    await page.close();
    finish(name, r, out, errors);
  }
}
await browser.close();
}

const keys = [...new Set(results.flatMap((r) => Object.keys(r.marks).filter((k) => !k.startsWith('@'))))];
const first = (k) => Math.min(...results.map((r) => r.marks[k] ?? 1e9));
keys.sort((a, b) => first(a) - first(b));
console.log(`Minutes of play to each milestone (${MINUTES} minutes played${SESSION > 0 ? ` in sessions of ${SESSION}` : ' in one session'}, – = not reached)\n`);
console.log(`| milestone | ${results.map((r) => r.name).join(' | ')} |`);
console.log(`| --- | ${results.map(() => '---:').join(' | ')} |`);
for (const k of keys) console.log(`| ${k} | ${results.map((r) => r.marks[k] ?? '–').join(' | ')} |`);
console.log(`| longest stretch without an event (min) | ${results.map((r) => r.gap).join(' | ')} |`);
console.log(`| ${SESSION || 5}-minute sessions without an event | ${results.map((r) => r.empty).join(' | ')} |`);
console.log(`| seconds time stood still (no touch for a minute, #64) | ${results.map((r) => r.still).join(' | ')} |`);
console.log(`| trips to another area | ${results.map((r) => r.trips).join(' | ')} |`);
// the dinosaurs' own games (#154; targets: the keen child about one every 3–4 minutes; the watcher the first within about
// 2½ minutes of letting go, then one every 2–3 minutes)
const own = (r) => r.games.filter((g) => !g.byChild);
console.log(`| games they played (their own + started by his rope or ball) | ${results.map((r) => `${own(r).length} + ${r.games.length - own(r).length}`).join(' | ')} |`);
console.log(`| games per 5 minutes (all) | ${results.map((r) => (r.games.length / (MINUTES / 5)).toFixed(1)).join(' | ')} |`);
const offs = (r) => (r.offs ?? []).map((o) => { const end = Math.min(o + 300, MINUTES * 60), g = r.games.filter((x) => x.t >= o && x.t < end).map((x) => x.t); return { o, end, g }; });
if (results.some((r) => r.offs?.length)) {
  console.log(`| hands off: first game after letting go (s), each time | ${results.map((r) => (r.offs?.length ? offs(r).map((w) => (w.g.length ? Math.round(w.g[0] - w.o) : '–')).join(', ') : '–')).join(' | ')} |`);
  console.log(`| hands off: games per 5 minutes off | ${results.map((r) => { if (!r.offs?.length) return '–'; const w = offs(r), n = w.reduce((a, x) => a + x.g.length, 0), m = w.reduce((a, x) => a + (x.end - x.o), 0) / 60; return (n / (m / 5)).toFixed(1); }).join(' | ')} |`);
  console.log(`| hands off: "alone", why the others were not free (dinosaur-seconds) | ${results.map((r) => (r.alone ? Object.entries(r.alone).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') : '–')).join(' | ')} |`);
  console.log(`| hands off: what held a game back (s) | ${results.map((r) => (r.held ? Object.entries(r.held).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') : '–')).join(' | ')} |`);
  console.log(`| hands off: seconds between games | ${results.map((r) => { if (!r.offs?.length) return '–'; const d = offs(r).flatMap((w) => w.g.slice(1).map((t, i) => t - w.g[i])); return d.length ? d.map(Math.round).join(', ') : '–'; }).join(' | ')} |`);
}
// the pointing hand (#133, notes/game-loop.md "Pace"): seconds of hand per minute of play, and the skills learned by the end
const perMin = (r, a, b) => { const m = r.hand?.perMin ?? []; let t = 0, n = 0; for (let i = a; i < Math.min(b, MINUTES); i++) { t += m[i] ?? 0; n++; } return n ? (t / n).toFixed(1) : '–'; };
for (const [a, b] of [[0, 5], [5, 15], [15, 30]]) if (a < MINUTES) console.log(`| hand seconds per minute, minutes ${a}–${b} | ${results.map((r) => perMin(r, a, b)).join(' | ')} |`);
console.log(`| hand seconds in the busiest minute | ${results.map((r) => Math.max(0, ...(r.hand?.perMin ?? [])).toFixed(1)).join(' | ')} |`);
console.log(`| skills learned at the end (of ${SKILL_N}) | ${results.map((r) => r.hand?.n ?? '–').join(' | ')} |`);
// the games (#191; notes/game-loop.md "The games"): the first between the second and the third dinosaur, then one about every
// 15–30 minutes of play. Minutes of play each came at, and the minutes since the one before
const gameAt = (r) => GAME_ORDER.map((g) => r.marks['game: ' + g]).filter((x) => x != null).sort((a, b) => a - b); // (in the order they came: each park its own, #236)
console.log(`| games: 2nd hatch → first game → 3rd hatch (min) | ${results.map((r) => `${r.marks['dinosaur 2 hatched'] ?? '–'} → ${r.marks['game: ' + GAME_ORDER[0]] ?? '–'} → ${r.marks['dinosaur 3 hatched'] ?? '–'}`).join(' | ')} |`);
console.log(`| games: minutes between one and the next | ${results.map((r) => { const t = gameAt(r); return t.length > 1 ? t.slice(1).map((x, i) => (x - t[i]).toFixed(1)).join(', ') : '–'; }).join(' | ')} |`);
// game wishes (#217: at most one per 10 minutes of park play): how many came, how many he answered, per hour of play, and
// the minutes of play they came at
console.log(`| game wishes asked / answered (per hour) | ${results.map((r) => `${r.gw.length} / ${r.gw.filter((x) => x.ans != null).length} (${(r.gw.length / (MINUTES / 60)).toFixed(1)} / ${(r.gw.filter((x) => x.ans != null).length / (MINUTES / 60)).toFixed(1)})`).join(' | ')} |`);
console.log(`| free games (table visits he started himself) | ${results.map((r) => r.fg ?? 0).join(' | ')} |`);
console.log(`| game wishes: minutes they came at | ${results.map((r) => (r.gw.length ? r.gw.map((x) => (x.t / 60).toFixed(0) + (x.ans != null ? '' : '×')).join(', ') : '–')).join(' | ')} |`);
console.log('');
for (const r of results) for (const l of r.log) console.log(`${r.name} @${l.min} min: ${l.stars} stars on the meter, ${l.gifts} gift boxes, ${l.wishes} wishes answered · ${l.dinos}`);
if (results.some((r) => r.errors.length)) { console.log('\nPAGE ERRORS'); for (const r of results) for (const e of r.errors) console.log(r.name, e); process.exit(1); }
