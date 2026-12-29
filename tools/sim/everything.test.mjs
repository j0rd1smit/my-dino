// A park with everything unlocked (dev/scenarios.json "everything") in node: the gift blocks of #106 on every dinosaur
// and in the park, by day and night; neck wear that shows (#145); a full park and a new decoration (#115); an older save
// with 16 decorations out (#167); the twinkle on something new; a full meter with nothing left to give, an old empty box,
// and an old save with a pile of stars (#112). Twins of the browser's `section('scenarios')` (tools/smoke.mjs); the
// browser keeps what needs the page: the test slot and its label, the child's own park untouched, a real reload, and the
// dress-up pocket's first handful (its size comes from the layout).
import { hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { makeGame, seeds, reloadFrom } from './lib-story.mjs';
import { applyOutfit } from '../../src/dino/outfits.js';
import * as THREE from '../../src/three.js';

hushConsole();
const W = 1180, Hh = 820;
const R = { block: [], block2: [], bib: [], block2d: [], home: [], old16: [], fresh: [], meter: [], back: [], err: [] };
const group = async (seed, name, fn) => { try { await fn(); } catch (e) { R.err.push({ seed, name, err: String(e?.stack ?? e).slice(0, 300) }); } };
const awake = (G) => !G.night && G.actors.some((a) => !a.asleep && a.state !== 'sleep' && a.state !== 'drowsy');
const night = (H) => { const G = H.G; G.setNight(true); const ok = H.until(() => G.night && G.world.night > 0.9, 60); G.setNight(false); H.until(() => awake(G), 60); return ok; };

for (const seed of seeds()) {
  let H = await makeGame({ scenario: 'everything', seed, w: W, h: Hh }), G = H.G;
  H.until(() => G.started && G.actors.length && G.mode === 'play', 60);

  // the gifts of milestone 4's first block (#106): every outfit on every dinosaur here (each slot, then a frame), and
  // every decoration put out, by day and by night (the lanterns glow), with no error
  await group(seed, 'block', () => {
    const errs = [], O = { cape: 'neck', chef: 'hat', hearts: 'eyes', viking: 'hat', wings: 'neck' };
    for (const a of G.actors) for (const [id, slot] of Object.entries(O)) { try { a.data.outfit[slot] = id; applyOutfit(a.model, a.data.outfit); a.model.update(0.016); } catch (e) { errs.push(`${a.data.sp}/${id}: ${e.message}`); } }
    const D = ['lanterns', 'fossil', 'swing', 'waterfall', 'hedge'];
    for (const id of D) { try { G.decor.add(id); } catch (e) { errs.push(`${id}: ${e.message}`); } }
    for (const it of G.decor.list) if (D.includes(it.id)) G.decor.poke?.(it);
    const out = D.filter((id) => G.decor.has(id)).length, unlocked = ['cape', 'lanterns', 'chef', 'fossil', 'hearts', 'swing', 'viking', 'waterfall', 'wings', 'hedge'].every((id) => G.save.unlocked.includes(id));
    R.block.push({ seed, errs, out, unlocked, night: night(H) });
  });

  // the second block's outfits (#106): each on every dinosaur here (with a frame); the bell collar is asked for as it
  // walks in the park, never standing in a close-up; the headphones' head bop nods. (The sound itself, at most one
  // tinkle every 0.7 s, is the audio's: the browser's.) One dinosaur is driven by hand, with no frame of the game between.
  await group(seed, 'block2', () => {
    const errs = [], O = { wizard: 'hat', bellcollar: 'neck', bunnyears: 'hat', headphones: 'hat', bowtie: 'neck' };
    const before = G.actors.map((a) => ({ ...a.data.outfit }));
    for (const a of G.actors) for (const [id, slot] of Object.entries(O)) { try { a.data.outfit[slot] = id; applyOutfit(a.model, a.data.outfit); a.model.update(0.016); } catch (e) { errs.push(`${a.data.sp}/${id}: ${e.message}`); } }
    G.actors.forEach((a, i) => { a.data.outfit = before[i]; applyOutfit(a.model, a.data.outfit); });
    const a = G.actors.find((x) => !x.asleep && !x.frozen), A = G.audio, asked = [], sfx = A.sfx;
    a.data.outfit = { hat: null, eyes: null, neck: 'bellcollar' }; applyOutfit(a.model, a.data.outfit);
    A.sfx = function (n, o) { if (n === 'jingle') asked.push(G.mode); return sfx.call(this, n, o); };
    const b = G.world.bounds, far = a.pos.clone().set(-Math.sign(a.pos.x || 1) * b.rx * 0.6, 0, -Math.sign(a.pos.z || 1) * b.rz * 0.5);
    a.stop(); a.goTo(far, { run: true });
    let walked = 0;
    for (let i = 0; i < 150 && a.target; i++) { a.update(1 / 30); walked = Math.max(walked, a.speed); }
    const walking = asked.length;
    a.stop(); a.setState('idle'); a.idleFor = 30;
    const shown = G.openVisit(a);
    for (let i = 0; i < 60; i++) a.update(1 / 30);
    const closeUp = asked.length - walking;
    if (G.mode === 'visit') G.closeVisit();
    A.sfx = sfx;
    a.data.outfit = { hat: 'headphones', eyes: null, neck: null }; applyOutfit(a.model, a.data.outfit);
    a.play('bop', true);
    let nod = 0;
    for (let i = 0; i < 40; i++) { a.update(1 / 30); nod = Math.max(nod, a.model.cur.nod); }
    a.data.outfit = before[G.actors.indexOf(a)]; applyOutfit(a.model, a.data.outfit);
    H.until(() => G.mode === 'play', 20);
    R.block2.push({ seed, errs, walked: +walked.toFixed(2), walking, shown, closeUp, nod: +nod.toFixed(2) });
  });

  // neck wear that shows (#145): on a Triceratops a bow hangs from its throat in front of the frill like a bib (it moves
  // with the head; before, it sat on the neck under the frill), and a grown T. rex's binoculars are a size bigger
  await group(seed, 'bib', () => {
    const out = {};
    const tri = G.actors.find((a) => a.data.sp === 'triceratops'), rex = G.actors.find((a) => a.data.sp === 'trex');
    const keep = [tri, rex].map((a) => ({ ...a.data.outfit }));
    // (standing still with its head up: measured against the head while it grazed, the bow was "behind" it)
    for (const a of [tri, rex]) { a.stop(); a.setState('idle'); a.idleFor = 30; if (a.emote) { a.emote.end?.(a); a.emote = null; } a.emoteQueue.length = 0; }
    H.step(2);
    const wear = (a, id) => { a.data.outfit = { hat: null, eyes: null, neck: id }; applyOutfit(a.model, a.data.outfit); a.model.update(0.016); a.model.group.updateMatrixWorld(true); return a.model.attachments[0]; };
    const local = (a, p) => a.model.group.worldToLocal(p.clone()); // (in the dinosaur's own frame: +z its snout)
    { const p = wear(tri, 'bow'), c = local(tri, new THREE.Box3().setFromObject(p).getCenter(new THREE.Vector3())), head = local(tri, tri.model.boneWorld('head', new THREE.Vector3()));
      out.tri = { onHead: p.parent === tri.model.bones[tri.model.built.anchors.neckAt(1.5).bone], ahead: +((c.z - head.z) / (tri.model.dims.headLen * tri.model.scale)).toFixed(2) }; }
    { const p = wear(rex, 'binocs'), b = new THREE.Box3(); p.traverse((m) => { if (m.isMesh && !m.userData.ring) b.expandByObject(m); });
      out.rex = { size: +(b.getSize(new THREE.Vector3()).length() / (rex.model.dims.headLen * rex.model.scale)).toFixed(2), stage: rex.stage }; }
    [tri, rex].forEach((a, i) => { a.data.outfit = keep[i]; applyOutfit(a.model, a.data.outfit); });
    R.bib.push({ seed, ...out });
  });

  // the gift ladder's second block (#106): the bird bath (birds come and go, a grown-up drinks), the windmill (a poke
  // spins it fast) and the tent, put out, tapped, by day and night, no error
  await group(seed, 'block2d', () => {
    const errs = [], D = ['birdbath', 'windmill', 'tent'], Wm = () => G.decor.list.find((o) => o.id === 'windmill');
    for (const id of D) { try { G.decor.add(id); } catch (e) { errs.push(`${id}: ${e.message}`); } }
    const r0 = Wm()?.obj.children.find((c) => c.name === 'sails')?.rotation.z ?? null;
    for (const it of G.decor.list) if (D.includes(it.id)) { try { G.decor.poke(it); } catch (e) { errs.push(`poke ${it.id}: ${e.message}`); } }
    const t0 = G.time;
    // a grown-up stops by the bird bath for a drink (asked now and then by itself; here at once)
    const F = G.favourites, bath = G.decor.list.find((o) => o.id === 'birdbath');
    for (const a of G.actors) { a.data.ouch = null; a.stop(); a.setState('idle'); }
    const a = G.actors.find((x) => F._dropBy(x, bath)), v0 = F.visits;
    H.until(() => (a && !a.fav && F.visits > v0) || G.time > t0 + 40, 60);
    const drank = F.visits > v0 && !!a && a.state !== 'fav';
    const s = Wm()?.obj.children.find((c) => c.name === 'sails'), spun = s && r0 != null ? Math.abs(s.rotation.z - r0) : 0;
    G.setNight(true);
    const night2 = H.until(() => G.night && G.world.night > 0.9, 60);
    const birdsAway = H.until(() => { const bb = G.decor.list.find((o) => o.id === 'birdbath'); return !bb || !bb.obj.userData.birds || bb.obj.userData.birds.every((x) => x.st === 'away'); }, 60);
    G.setNight(false); H.until(() => awake(G), 60);
    R.block2d.push({ seed, errs, out: D.filter((id) => G.decor.has(id)).length, drinker: a?.data.sp ?? null, drank, spun: +spun.toFixed(1), night2, birdsAway });
  });

  // a full park (MAX_DECOR, 10 decorations) and a new kind: a copy of the kind with the most copies goes home (its
  // picture flies into the decorations tile), never the only one of somebody's favourite thing, and never silently (#115)
  G.wishes.off = true; for (const w of [...G.wishes.list]) G.wishes._end(w, false, true); // (no "where is my pond?" wish in front of the pocket)
  await group(seed, 'home', () => {
    const D = G.decor, F = G.favourites, ids = ['balloons', 'nest', 'flowerbed', 'mushrooms', 'pond', 'pinwheel', 'snowman', 'sandcastle', 'tree', 'ferns', 'sunrock', 'mud', 'roarrock', 'grass', 'log'];
    const fav = ids.find((id) => F.wanted(id)), others = ids.filter((id) => !F.wanted(id)), fresh = others.pop();
    const arr = fav ? [{ id: fav, u: 0, v: -0.6 }] : [];
    for (let k = 0; arr.length < 10 && k < 40; k++) { const id = others[k < 6 ? Math.floor(k / 3) : 2 + ((k - 6) % (others.length - 2))]; if (id) arr.push({ id, u: ((arr.length % 6) - 2.5) * 0.25, v: -0.9 + Math.floor(arr.length / 6) * 0.4 }); }
    D.load(arr);
    const favIt = D.list.find((o) => o.id === fav) ?? null, victim = D.list.find((o) => o.id === others[0]), h0 = D.homed ?? 0;
    // (its picture flying home is drawn in the browser; node has no pictures: here, that the HUD is asked to fly it, with
    // which thing and from a point on the screen)
    const flown = [], fh = G.hud.flyHome.bind(G.hud); G.hud.flyHome = (id, x, y, ...r) => { flown.push({ id, on: x >= 0 && x <= W && y >= 0 && y <= Hh }); return fh(id, x, y, ...r); };
    D.add(fresh);
    G.hud.flyHome = fh;
    R.home.push({ seed, n0: arr.length, n: D.list.length, fav: fav ?? null, favKept: !favIt || D.list.includes(favIt), victimGone: !D.list.includes(victim), homed: (D.homed ?? 0) - h0, flown, victim: others[0], fresh: D.has(fresh) });
  });

  // an older save with 16 out (the cap was 16 until 28 Dec 2026, #167): it opens with 10, a favourite thing among them
  await group(seed, 'old16', () => {
    const D = G.decor, F = G.favourites, ids = ['balloons', 'nest', 'flowerbed', 'mushrooms', 'pond', 'pinwheel', 'snowman', 'sandcastle', 'tree', 'ferns', 'sunrock', 'mud', 'roarrock', 'grass', 'log', 'stump'];
    const fav = ids.find((id) => F.wanted(id)) ?? null, arr = ids.map((id, i) => ({ id, u: ((i % 8) - 3.5) * 0.25, v: -0.9 + Math.floor(i / 8) * 0.4 }));
    if (fav) arr.unshift(arr.splice(arr.findIndex((d) => d.id === fav), 1)[0]); // (the favourite first, the oldest of all: only the favourite rule keeps it)
    D.load(arr);
    R.old16.push({ seed, n: D.list.length, fav, favKept: !fav || D.has(fav) });
  });

  // something new (#106): first in its pocket with a twinkle, and its tile twinkles too, until he has used it
  await group(seed, 'fresh', () => {
    const Hd = G.hud; G.save.fresh = ['log']; Hd.refreshNew(); Hd.foldPocket?.();
    const tile0 = Hd.cats.place.classList.contains('new');
    Hd.openPocket('place');
    const first = Hd.pocket.querySelector('.item'), out = { tile0, first: first?.dataset.id, firstNew: first?.classList.contains('new') };
    Hd._use('log'); Hd.refreshTray();
    Object.assign(out, { after: [...G.save.fresh], tile1: Hd.cats.place.classList.contains('new'), stillNew: !!Hd.pocket.querySelector('.item.new') });
    Hd.foldPocket?.();
    R.fresh.push({ seed, ...out });
  });

  // with everything unlocked a full meter sends no gift box (never an empty one) and keeps its stars; an old save's
  // dance-party box, here and waiting in another place, never lands and gives its stars back (a reload: the save as
  // stored, in a new game)
  await group(seed, 'meter', async () => {
    G.wishes.off = true; G.save.stars = G.starsNeeded * 2; G._checkMeter(); const st0 = G.save.stars;
    H.step(10);
    const none = { present: !!G.present, flying: !!G.presentFlying, pending: G.here.pending, stars: G.save.stars };
    G.save.areas.valley.pending = { kind: 'party', sp: [] }; G.save.areas.beach.pending = { kind: 'gift', sp: [] }; G.save.stars = 0; G.save.rewards = 30; G.persist();
    H = await reloadFrom(H, { seed, w: W, h: Hh }); G = H.G;
    H.until(() => G.started && G.actors.length, 60);
    H.step(10);
    const old = { present: !!G.present, pend: Object.values(G.save.areas).filter((A) => A?.pending).length, stars: G.save.stars, rewards: G.save.rewards, need: G.starsNeeded };
    R.meter.push({ seed, st0, none, old });
  });

  // a newer version brings one more thing to an old save that kept a big pile of stars: one gift box, then the usual
  // pace (no flood, #112)
  await group(seed, 'back', async () => {
    G.save.unlocked = G.save.unlocked.filter((u) => u !== 'pirate'); G.save.stars = 1000; G.persist();
    H = await reloadFrom(H, { seed, w: W, h: Hh }); G = H.G;
    H.until(() => G.started && G.actors.length, 60);
    const t0 = G.time;
    H.until(() => G.present || G.presentFlying || G.time > t0 + 8, 20); // (the meter looks 2.5 s after the start)
    R.back.push({ seed, box: !!G.present || !!G.presentFlying || !!G.here.pending, stars: G.save.stars, need: G.starsNeeded });
  });
}

check('the first block of new gifts (#106): five outfits on every dinosaur, five decorations out and tapped, by day and night, no error',
  R.block.every((b) => b.errs.length === 0 && b.out === 5 && b.unlocked && b.night), R.block);
check('the second block\'s outfits (#106): on every dinosaur; the bell is asked for as it walks, not in a close-up; the headphones bop',
  R.block2.every((b) => b.errs.length === 0 && b.walking >= 3 && b.shown && b.closeUp === 0 && b.nod > 0.5), R.block2);
check('neck wear shows (#145): a Triceratops wears a bow under its chin in front of the frill, like a bib; a grown T. rex\'s binoculars are a size bigger',
  R.bib.every((b) => b.tri?.onHead && b.tri.ahead > 0.1 && b.rex?.stage === 2 && b.rex.size > 0.72), R.bib);
check('the second block of gifts (#106): bird bath, windmill and tent out and tapped (the sails spin), a grown-up drinks at the bird bath, by day and night (the birds have gone to bed), no error',
  R.block2d.every((b) => b.errs.length === 0 && b.out === 3 && !!b.drinker && b.drank && b.spun > 3 && b.night2 && b.birdsAway), R.block2d);
check('a full park and a new decoration: one of the three of a kind goes home, its picture is sent flying into the tile, a favourite thing stays (#115)',
  R.home.every((h) => h.n0 === 10 && h.n === 10 && h.favKept && h.victimGone && h.homed === 1 && h.flown.length === 1 && h.flown[0].id === h.victim && h.flown[0].on && h.fresh), R.home);
check('an older save with 16 decorations out opens with 10 (the rest wait in the pocket), a favourite thing stays', R.old16.every((o) => o.n === 10 && o.favKept), R.old16);
check('…a new thing is first in its pocket with a twinkle on it and on its tile, and loses it once used',
  R.fresh.every((f) => f.tile0 && f.first === 'log' && f.firstNew && !f.after.includes('log') && !f.tile1 && !f.stillNew), R.fresh);
check('with everything unlocked a full meter sends no gift box (never an empty one) and keeps its stars; an old empty box never lands and gives its stars back',
  R.meter.every(({ st0, none, old }) => !none.present && !none.flying && none.pending === null && none.stars === st0 && !old.present && old.pend === 0 && old.rewards === 28 && old.stars === 2 * old.need /* (everything still unlocked: the stars are kept, #112) */), R.meter);
check('…an old save with 1,000 stars and one new thing gets one gift box, not a flood of them', R.back.every((b) => b.box && b.stars < b.need), R.back);
check('…no group of steps threw', !R.err.length, R.err);
