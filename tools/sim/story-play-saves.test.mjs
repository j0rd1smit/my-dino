// The saves the story loads in its long play, in node (#184 wave 2, job J3): an old park of format 3 with an unopened
// gift box (tools/smoke.mjs 1082–1096), a growing-up show that a reload cut off (1257–1269), and tricks learned as it
// grows, from a v5 save written as an older game wrote it (1276–1384). Each group opens its own save (copied from the
// story: tools/fixtures/save-v3.json and the story's inline saves), not by playing the story up to it. Each check line
// covers every seed (SEEDS=10 for ten; V=1 prints what each saw).
//
// An old save here is run through `migrate` + `sanitize` and the game's load (the harness), not through the page's
// `loadSave` from storage: these twins are that much weaker than the browser's (notes/testing.md). "A reload" is a save
// opened in a new game: what only a real page reload shows stays in the browser (1336: a reload keeps every trick).
import { makeGame, hushConsole, seeds, r2 } from './lib-story.mjs';
import { check } from './t.mjs';
import { readFileSync } from 'node:fs';
hushConsole();
const T = await import('../../src/dino/tricks.js');

const results = new Map(); // check name → [{ seed, ok, info }]
let seed = 0;
const note = (name, ok, info) => { if (!results.has(name)) results.set(name, []); results.get(name).push({ seed, ok: !!ok, info }); };
const by = (G, sp) => G.actors.find((a) => a.data.sp === sp);
/** One group of checks on this seed's own game; an error in it is a failure of its own (and the rest still run). */
async function group(fn) { try { await fn(); } catch (e) { note(`${fn.name}: ran without an error`, false, { err: String(e?.stack ?? e).split('\n').slice(0, 3).join(' | ') }); } }
const OPEN = Object.fromEntries(['food', 'visit', 'toys', 'night', 'look', 'dress', 'place', 'album', 'call'].map((k) => [k, true]));

/** Every picture the game's icons give is marked with what it shows (in node a picture of a 3-D model is never kept). */
function tagIcons(G) {
  const I = G.icons, c0 = I._cached;
  I._cached = function (key, make, look) { const pic = c0.call(this, key, make, look); if (pic && typeof pic === 'object') pic.__key = key; return pic; };
}

// --------------------------------------------------------------------------------------------------- an old park (v3)
// (smoke.mjs 1082–1096) a park of format 3 with a grown-up from before favourite things existed, and an unopened gift
// box: the box is still there, and once it has been opened the grown-up gets the thing it never had
async function oldPark() {
  const old = JSON.parse(readFileSync(new URL('../fixtures/save-v3.json', import.meta.url), 'utf8'));
  const H = await makeGame({ save: old, seed }), { G, until } = H;
  G.wishes.off = true; G.save.settings.ouch = false; G.calmDown();
  const landed = until(() => G.present && G.present.prop.landed, 30);
  const box = { landed, n: G.actors.length, kind: G.present?.kind, id: G.present?.id ?? null, big: !!G.present?.prop.big };
  note('an old park (v3, migrated and loaded) keeps its unopened gift box (smoke 1090)', landed && box.n === 3 && box.kind === 'gift' && !box.id && !box.big, box);
  if (!landed) return;
  G.openPresent();
  const over = until(() => !G.rewards.active, 90);
  const next = over && until(() => G.present && G.present.prop.landed && !!G.present.id, 90);
  const fav = { over, next, id: G.present?.id ?? null, pending: G.here?.pending?.id ?? null, big: !!G.present?.prop.big, sp: old.dinos[0].sp };
  note('…and once it is opened, its grown-up gets the favourite thing it never had (the ferns, a big present) (smoke 1094)', next && fav.id === 'ferns' && fav.pending === 'ferns' && fav.big === true, fav);
}

// ------------------------------------------------------------------------------------- a growing-up show cut off (#40)
// (smoke.mjs 1257–1269) the save says what size he has seen ("shown"); a save without it (older ones) means he has seen
// it as it is. The story's own save, opened in a new game: the page reloaded in the middle of the show.
async function growShow() {
  const two = { v: 4, open: OPEN, unlocked: ['look'], intro: 9, settings: { ouch: false, poop: false },
    dinos: [{ id: 1, sp: 'triceratops', seed: 3, xp: 30, in: true, since: 1000, shown: 0 }, { id: 2, sp: 'trex', seed: 4, xp: 30, in: true, since: 1000 }] };
  const H = await makeGame({ save: two, seed }), { G, until } = H;
  G.wishes.off = true;
  const tri = by(G, 'triceratops'), rex = by(G, 'trex');
  note('a reload in the middle of growing up: it comes back at the size he saw (a baby), the other one as it is (smoke 1266)', tri.stage === 0 && rex.stage === 1, { tri: tri.stage, rex: rex.stage });
  const gs = new Set();
  const grown = until(() => { if (G.growShow) gs.add(G.growShow.actor.data.sp); return tri.stage === 1 && !G.growShow && !tri.growing; }, 90);
  const shown = G.save.dinos.find((d) => d.sp === 'triceratops').shown;
  note('…and its growing-up show is played again; the save now knows he has seen it (smoke 1268)', grown && gs.has('triceratops') && !gs.has('trex') && shown === 1, { grown, shows: [...gs], shown });
}

// -------------------------------------------------------------------------------------- tricks learned as it grows
// (smoke.mjs 1271–1384, #108) a baby has its four; a kid learns to jump and shows it at the end of its growing-up show;
// care after growing up teaches a grown-up more, one at a time (in the close-up or in the park), its picture first in the
// play pocket with a twinkle until it is done once; a trick wish can ask for a learned one; and a park from before (no
// tricks in its save) gives its kids and grown-ups the jump
// (written as an older game wrote it: no tricks, no learn)
const PARK = () => ({ v: 5, open: OPEN, unlocked: ['look'], intro: 9, wishes: 30, area: 'valley', settings: { ouch: false, poop: false },
  dinos: [{ id: 1, sp: 'trex', seed: 4, xp: 18, area: 'valley' }, { id: 2, sp: 'parasaurolophus', seed: 5, xp: 100, area: 'valley' }, { id: 3, sp: 'triceratops', seed: 6, xp: 30, area: 'valley' }] });
const knows = (a) => T.knownTricks(a.spec, a.data).join();
const playRow = (G) => [...G.hud.tray.querySelectorAll('.item')].map((b) => b.dataset.id + (b.classList.contains('new') ? '*' : '') + (b.classList.contains('want') ? '!' : ''));

async function tricks() {
  const H = await makeGame({ save: PARK(), seed }), { G, until } = H;
  tagIcons(G);
  G.wishes.off = true; G._checkMeter = () => {}; G.weather.rainT = 1e9; G.garden.dryT = 1e9; // (no wish, box, nest or shower gets in the way here)
  const rex = by(G, 'trex'), para = by(G, 'parasaurolophus'), tri = by(G, 'triceratops');
  const k0 = { rex: knows(rex), tri: knows(tri), para: knows(para), learn: para.data.learn };
  note('tricks (#108): a park from before keeps every trick – the baby its four, the kid and the grown-up the jump too (smoke 1287)',
    k0.rex === 'bow,sit,spin,speak' && k0.tri === 'paw,sit,spin,speak,jump' && k0.para === 'paw,sit,spin,speak,jump' && k0.learn === 0, k0);
  until(() => G.mode === 'play' && G.actors.every((a) => !a.busy && !a.script), 30);
  G.openVisit(rex);
  until(() => G.mode === 'visit' && G.visit.actor === rex, 10);
  G.hud.openPocket('play');
  const baby = [...G.hud.tray.querySelectorAll('.item.play')].map((b) => b.dataset.id).filter((x) => x !== 'catch').sort().join();
  note('…a baby has its four tricks in the play pocket, no more (smoke 1294)', baby === 'bow,sit,speak,spin', { baby });
  G.closeVisit();
  until(() => G.mode === 'play', 10);
  // the kid's show: it grows, everybody looks … and at the end it jumps (all four feet off the ground), and knows it from now on
  // (how high it went, read every step of the show's trick)
  let hop = 0;
  const place = rex._place;
  rex._place = function () { if (G.growShow?.trick > 0) hop = Math.max(hop, this.hopY / this.hopHeight); return place.call(this); };
  G.reward(rex, 'test', 3, 0);
  const kid = until(() => rex.stage === 1 && !G.growShow && !rex.growing, 90);
  delete rex._place;
  const j = { kid, hop: r2(hop), tricks: rex.data.tricks, nw: rex.data.trickNew, frozen: rex.frozen, hook: !!rex.poseHook };
  note('…a kid learns to jump: it jumps at the end of its growing-up show (its feet leave the ground), and the jump is new (a twinkle) until it is done (smoke 1301)',
    kid && hop > 0.8 && rex.data.tricks?.includes('jump') && rex.data.trickNew === 'jump' && !rex.frozen && !rex.poseHook, j);
  // care after growing up: 30 points teach the first trick. In the close-up it tries by itself, gets it, and its picture is first in the play pocket, twinkling
  G.reward(para, 'test', 30, 0);
  note('…care after growing up counts towards the next trick (not the xp it had: an old grown-up does not learn everything at once) (smoke 1306)', para.data.learn === 30 && para.data.xp === 130, { learn: para.data.learn, xp: para.data.xp });
  G.idle = 0; G.openVisit(para);
  until(() => G.mode === 'visit' && G.visit.actor === para, 10);
  const tries = until(() => { G.idle = 0; return G.visit.trickNow?.learn === true && G.visit.trickNow.kind === 'flop'; }, 30);
  note('…a grown-up learns its next trick in the close-up: it has a go by itself first (flop, the gentle "play dead") (smoke 1310)', tries && G.visit.trickNow.t < 0.5, { tries, now: G.visit.trickNow && { kind: G.visit.trickNow.kind, learn: G.visit.trickNow.learn, t: r2(G.visit.trickNow.t) } });
  const got = until(() => { G.idle = 0; return para.data.tricks?.includes('flop'); }, 30);
  const first = G.hud.tray.querySelector('.item');
  note('…once it has it: its picture is the first in the play pocket, with the twinkle (smoke 1313)', got && G.hud.open === 'play' && first?.dataset.id === 'flop' && first.classList.contains('new') && G.hud.cats.play.classList.contains('new'), { got, open: G.hud.open, row: playRow(G) });
  until(() => { G.idle = 0; return !G.visit.trickNow; }, 30);
  G.hud._use('flop');
  note('…its picture does it, and then it is not new any more (smoke 1316)', G.visit.trickNow?.kind === 'flop' && !G.visit.trickNow.learn && !para.data.trickNew && !G.hud.tray.querySelector('.item.new') && !G.hud.cats.play.classList.contains('new'),
    { now: G.visit.trickNow?.kind ?? null, nw: para.data.trickNew ?? null, row: playRow(G) });
  until(() => { G.idle = 0; return !G.visit.trickNow; }, 30);
  // a trick wish can ask for a learned trick: its picture in the bubble, first in the pocket and beckoning; its picture is the wish done
  const wd = G.wishes.done;
  const w = G.wishes.start(para, 'trick', 'flop');
  const wf = G.hud.tray.querySelector('.item');
  note('…a trick wish for a learned trick: its picture is in the bubble, first in the play pocket, and beckons (smoke 1320)', w?.item === 'flop' && w.icon?.__key === 'sym:flop' && wf?.dataset.id === 'flop' && wf.classList.contains('want'), { item: w?.item, icon: w?.icon?.__key, row: playRow(G) });
  G.idle = 0; G.hud._use('flop');
  until(() => { G.idle = 0; return !G.visit.trickNow; }, 30);
  note('…and doing it is the wish done (smoke 1323)', G.wishes.done === wd + 1, { done: G.wishes.done - wd });
  // the next trick (40 points more) comes in the park: it stops, has a go, gets it
  G.closeVisit();
  until(() => G.mode === 'play', 10);
  G.learning.nextAt = 0; G.reward(para, 'test', 40, 0);
  const shows = until(() => para.frozen && G.learning.show?.actor === para, 60);
  note('…the next one it learns in the park: roll over (it learns them one at a time) (smoke 1329)', shows && G.learning.show.kind === 'roll' && G.learning.show.learn, { shows, show: G.learning.show && [G.learning.show.kind, G.learning.show.learn] });
  const rolled = until(() => para.data.tricks?.includes('roll') && !G.learning.show && !para.frozen, 60);
  note('…it got it: it knows it from now on, and it is new (smoke 1331)', rolled && para.data.trickNew === 'roll' && G.learning.due(para) === null, { rolled, nw: para.data.trickNew, due: G.learning.due(para) });
}

// (smoke.mjs 1338–1355, #116) a trick it learned and he never does stops twinkling after three openings, like a new
// gift; from then on its close-up no longer opens on the play pocket by itself. The park as the story had it after its
// reload (1336, which stays in the browser): the grown-up knows flop and roll, roll still new.
async function twinkle() {
  const save = PARK();
  Object.assign(save.dinos[1], { xp: 170, learn: 70, tricks: ['jump', 'flop', 'roll'], trickNew: 'roll' });
  Object.assign(save.dinos[0], { xp: 21, tricks: ['jump'] });
  const H = await makeGame({ save, seed }), { G, until } = H;
  G.wishes.off = true; G._checkMeter = () => {}; G.weather.rainT = 1e9; G.garden.dryT = 1e9; G.learning.nextAt = 1e9; // (no gift box meanwhile: a box on its way holds the close-up back, #66)
  const para = by(G, 'parasaurolophus');
  until(() => !G.presentFlying && !G.rewards.active && G.actors.every((a) => !a.growing), 30);
  const opens = [];
  for (let i = 0; i < 5; i++) {
    for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
    G.idle = 0;
    if (!G.openVisit(para)) { opens.push('not opened: ' + JSON.stringify({ mode: G.mode, present: !!G.present, flying: !!G.presentFlying, grow: !!G.growShow })); break; }
    until(() => G.mode === 'visit' && G.visit.actor === para, 10);
    opens.push([G.hud.open ?? '', para.data.trickNew ?? ''].join(':'));
    G.hud.closeTray(); G.closeVisit();
    until(() => G.mode === 'play', 10);
  }
  note('…a learned trick he never does twinkles in three openings, then not any more, and the close-up stops opening on it (#116) (smoke 1354)',
    opens.length === 5 && opens.slice(0, 3).every((o) => o === 'play:roll') && opens[3] === 'play:' && !opens[4].startsWith('play') && opens[4].endsWith(':'), { opens });
}

const SEEDS = seeds();
for (seed of SEEDS) {
  await group(oldPark);
  await group(growShow);
  await group(tricks);
  await group(twinkle);
}
for (const [name, rs] of results) {
  const bad = rs.filter((r) => !r.ok);
  // (every check on every seed: a group that threw, or a seed that never reached a check, fails it)
  check(`${name} (${rs.length} seeds)`, rs.length === SEEDS.length && !bad.length, bad.length ? bad.slice(0, 2).map((r) => ({ seed: r.seed, ...r.info })) : process.env.V ? rs.map((r) => ({ seed: r.seed, ...r.info })) : '');
}

// (smoke.mjs 1356–1384) every new pose is big enough to see, on every species (measured on the models, no park: once, not
// per seed): a jump leaves the ground (a kid always; a heavy grown-up stomps instead: its front goes up and its hind feet
// stay down); a flop lies it on its side (a big one belly down, legs splayed) with one eye open; a roll puts the ones that
// learn it on their back
{
  const H = await makeGame({ seed: 1 }), { G } = H;
  const { DinoModel } = await import('../../src/dino/model.js'), { SPECIES_IDS, SPECIES } = await import('../../src/dino/species.js');
  const bad = [], V = G.camera.position.constructor;
  for (const id of SPECIES_IDS) for (const st of [1, 2]) {
    const m = new DinoModel(id, { seed: 3 }, st), w = (b) => b.getWorldPosition(new V());
    const settle = (set) => { for (const k in m.pose) m.pose[k] = 0; set(m.pose); for (let i = 0; i < 150; i++) m.update(1 / 60); m.group.updateMatrixWorld(true); };
    settle(() => {});
    const ch0 = w(m.B.chest).y, hip0 = w(m.B.hips).y, n = id + st, learns = T.learnsOf(SPECIES[id]), hind = m.legs.filter((l) => l.kind === 'hind'), feet0 = hind.map((l) => w(l.footBone).y);
    if (m.jumpPose.stomp) { settle((P) => { P.rear = 1; }); const up = (w(m.B.chest).y - ch0) / hip0, down = hind.every((l, i) => Math.abs(w(l.footBone).y - feet0[i]) < 0.05 * hip0); if (up < 0.12 || !down) bad.push(n + ' stomp ' + up.toFixed(2) + (down ? '' : ' hind feet up')); }
    else if (!T.trickPose({}, 'jump', 0.96)) bad.push(n + ' jump');
    if (m.jumpPose.stomp !== (st === 2 && !!SPECIES[id].jump?.stomp)) bad.push(n + ' stomps?'); // (a kid always jumps)
    if (learns.includes('flop')) {
      settle((P) => { P.flop = 1; P.lidU = 1; P.wink = 1; });
      const up = new V(0, 1, 0).applyQuaternion(m.inner.getWorldQuaternion(m.inner.quaternion.clone())).y, eyes = m.eyes.map((e) => e.upper.rotation.x);
      const flat = m.flopPose.flat ? (hip0 - w(m.B.hips).y) / hip0 > 0.3 : up < 0.3;
      const wink = m.eyes.find((e) => e.side < 0).upper.rotation.x < m.eyes.find((e) => e.side > 0).upper.rotation.x - 0.5;
      if (!flat || !wink) bad.push(n + ' flop ' + [up.toFixed(2), eyes.map((x) => x.toFixed(2))]);
    }
    if (learns.includes('roll')) { settle((P) => { P.roll = 1; }); const up = new V(0, 1, 0).applyQuaternion(m.inner.getWorldQuaternion(m.inner.quaternion.clone())).y; if (up > -0.5) bad.push(n + ' roll ' + up.toFixed(2)); }
    m.dispose();
  }
  check(`…the new tricks are big (#108): a jump leaves the ground, a heavy grown-up stomps (front up, hind feet down), a flop lies on its side (a big one belly down) and peeks with one eye, a roll is onto its back (${SPECIES_IDS.length} species × kid and grown-up) (smoke 1383)`, bad.length === 0, bad.join('; '));
}
process.exit();
