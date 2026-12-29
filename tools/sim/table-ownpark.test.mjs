// The games lab never shows in the child's own park (#157, a lab: only in a test slot, Game.labOn; ported from
// tools/smoke-games.mjs, #184 wave 2). The park here has no slot: no ?try=, no ?slot= (the slot is read once, when its
// module first loads, so this is a file of its own: tools/sim/table-lab.test.mjs plays in the "try" slot), with a save
// and an address that both ask for the lab. (The save comes in as the page would load it, through migrate and sanitize;
// what a real page reads from its storage is the browser's quick smoke.)
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-play.mjs';
hushConsole();
const PARAMS = 'calm=weather,games&still=0&labs=games';
const save = () => ({ v: 7, area: 'valley', intro: 9, open: Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call', 'wash'].map((k) => [k, true])),
  unlocked: ['look'], stars: 0, rewards: 3, wishes: 12, playT: 900, settings: { ouch: false, poop: false }, labs: ['games'],
  dinos: [{ id: 1, sp: 'trex', seed: 4, xp: 130, area: 'valley' }] });
const rows = [];
for (const seed of seeds()) {
  const H = await makeGame({ save: save(), seed, params: PARAMS }), { G, step } = H;
  if (!G.calm) (await import('../../src/engine/testflags.js')).applyTestFlags(G, new URLSearchParams(`${PARAMS}&fixed=1`));
  H.settle(); G._checkMeter = () => {}; G.wishes.off = true; step(0.5);
  G.openVisit(G.actors[0]); step(0.3);
  const pocket = G.mode === 'visit' && G.hud.openPocket('play') ? [...G.hud.pocket.querySelectorAll('.item')].map((b) => b.dataset.id) : null;
  G.closeVisit(); step(0.3);
  // (a lab's button is only refreshed with the pictures: refreshed here, so a lab that wrongly shows would show now)
  G.hud.refresh();
  const r = { seed, slot: new URLSearchParams(location.search).has('try'), lab: G.labOn('games'), btn: !G.hud.gamesBtn.hidden, pocket, open: G.openTable(null, 'park'), mode: G.mode, kept: JSON.stringify(G.save.labs) };
  r.ok = !r.slot && !r.lab && !r.btn && !!r.pocket?.length && !r.pocket.includes('games') && !r.open && r.mode === 'play' && r.kept === '["games"]';
  rows.push(r);
}
check('games lab: the child\'s own park never shows it (no button, nothing in the pocket, it does not open), even with a save and an address that ask for it; the save keeps the field',
  rows.every((r) => r.ok), rows);
