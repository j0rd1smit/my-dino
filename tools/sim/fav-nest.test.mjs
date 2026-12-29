// Every species' favourite thing with a nest where it would stand (#126, #203): it stands on another side (or another
// end) and still uses it, or, when no side will do, it does not go now; it never walks at the nest. The story's own check
// (story-park.test.mjs, group fav) sees one species a seed, so ten seeds reached only ten of the sixteen: the
// Dilophosaurus' stepping stones (#203) were the one that walked into the nest. Here every species, on each seed.
import { makeGame, hushConsole, seeds, r2 } from './lib-story.mjs';
import { check } from './t.mjs';

hushConsole();
const mod = (p) => import(new URL('../../' + p, import.meta.url).href);
const { SPECIES, SPECIES_IDS } = await mod('src/dino/species.js');
const f2 = (v) => [r2(v.x), r2(v.z)];

/** A park with one grown-up of species sp and its favourite thing in it. */
function save(sp, seed) {
  const F = SPECIES[sp].favourite;
  return {
    v: 5, area: 'valley', intro: 9, open: { food: true, toys: true, visit: true, night: true, look: true, dress: true, album: true, place: true }, unlocked: ['look', F],
    stars: 0, rewards: 1, wishes: 12, playT: 600, settings: { ouch: false, poop: false }, areas: { valley: { decor: [], pending: null } },
    dinos: [{ id: 1, sp, seed: 10 + seed, xp: 90, area: 'valley' }],
  };
}

const rows = [];
for (const seed of seeds()) {
  for (const sp of SPECIES_IDS) {
    const H = await makeGame({ save: save(sp, seed), seed, params: 'calm=weather,games' }), { G, until } = H, a = G.actors[0], F = SPECIES[sp].favourite;
    G.wishes.off = true; G._checkMeter = () => {};
    until(() => G.mode === 'play' && !G.rewards.active && G.arrivals.length === 0, 20);
    const it = G.decor.has(F) ? G.decor.list.find((d) => d.id === F) : G.decor.add(F);
    G._decorChanged?.();
    until(() => !it || it.pop >= 0.9, 5); // (it pops in: a thing still popping is no one's yet)
    const FV = G.favourites;
    for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);
    a.stop(); a.setState('idle'); a.idleFor = 1e9; a.favNow = true; a.cool.fav = 0;
    FV.go(a);
    const s1 = a.fav?.spot?.clone(), thing = a.fav?.it;
    let r = { sp, F, seed, placed: !!it, s1: null };
    if (s1) {
      const onIt = Math.hypot(s1.x - thing.pos.x, s1.z - thing.pos.z) < 0.5; // (a thing it stands on – the mud, a log – has no other side)
      FV._end(a.fav); a.fav = null; a.stop(); a.setState('idle'); a.idleFor = 1e9;
      if (onIt) r = { ...r, s1: f2(s1), onIt: true, ok: true };
      else {
        const nest = { pos: s1.clone(), radius: 0.8, test: true }, v1 = FV.visits;
        G.obstacles.push(nest);
        a.favNow = true; a.cool.fav = 0;
        const g2 = FV.go(a), s2 = a.fav?.spot?.clone();
        if (!g2 && !a.fav) r = { ...r, s1: f2(s1), noSpot: true, ok: true }; // (every side taken: it does not go now, never into the nest)
        else {
          // (on the ground: a spot up on its thing has a height, and the distance in space once hid a spot in the nest)
          const gap = s2 ? r2(Math.hypot(s2.x - s1.x, s2.z - s1.z)) : null, clear = !!s2 && gap > 0.8 + a.radius * 0.6;
          const went = clear && until(() => FV.visits > v1, 60);
          r = { ...r, s1: f2(s1), s2: s2 && f2(s2), gap, need: r2(0.8 + a.radius * 0.6), clear, went, ok: clear && went };
        }
        G.obstacles.splice(G.obstacles.indexOf(nest), 1);
      }
    }
    rows.push(r);
  }
}
const bad = rows.filter((r) => !r.ok);
check(`favourite things (#126, #203): with a nest where it would stand, every species (${SPECIES_IDS.length}) stands on another side and still uses its thing, or does not go now; never into the nest (${rows.length} parks; ${rows.filter((r) => r.noSpot).length} with no other side)`,
  rows.length === SPECIES_IDS.length * seeds().length && !bad.length, bad.length ? bad : rows.filter((r) => r.noSpot));
if (process.env.V) console.log(JSON.stringify(rows.filter((r) => r.seed === 1)));
