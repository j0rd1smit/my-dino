// Every hat, neck piece and pair of glasses on every species, baby, kid and grown-up: nothing hard pokes through it,
// and it can be seen.
//   node tools/check-outfits.mjs [-v] [speciesId ...]
// The fit (src/dino/outfits.js fitHat / fitNeck, src/dino/fit.js) slides a piece along the skull or the neck
// and resizes it until no horn, frill, plate, scute or sail is inside it (rest pose); a hat that would be small
// perches on the frill (head.hatPerch) or stays big and may touch a horn a little. This fails when a hat is smaller
// than VISIBLE of the size it wants, when one goes clearly through a horn, frill or plate, or when the swim ring
// does (a new species with horns where nothing fits: give it a head.hatT / hatPerch / ringAt). -v prints every fit.
// Seen, not only clear (#129: on a baby T. rex the bow and the binoculars were worn and nowhere to be seen, and this
// check, which only looked at horns, frills and plates, passed): a neck piece fails when less than BAND of its band
// or less than HANGS of what hangs on it (the bow, the medal, the binoculars …) is outside the skin (outfits.js
// neckShows: the head, the throat or the chest swallowed it); glasses fail when their frame rises more than RISE eye
// radii over the top of the skull (glassesRise: a bridge arching over the head reads as headphones).
import { buildDino } from '../src/dino/build.js';
import { SPECIES, applyAge } from '../src/dino/species.js';
import { OUTFITS, fitHat, fitNeck, NECK_IDS, neckShows, glassesRise } from '../src/dino/outfits.js';

// Visible beats perfectly clear (owner): a hat smaller than VISIBLE of the size it wants cannot be seen from across
// the room. To stay big, a hat may touch a horn or a plate a little (outfits.js visibleHat: `touch`), never more
// than TOUCH hard points inside it.
const VISIBLE = 0.55, TOUCH = 30;
// (measured December 2026: a band that shows is 28–100 % outside the skin (a ring half sunk in the skin is normal),
// what hangs on it 56–100 %; before #129 the baby T. rex's bow, medal and binoculars were 0 %, the kid's 6–22 %, a grown
// T. rex's binoculars 31 %. Glasses rise at most 0.96 eye radii (heart glasses on a Velociraptor), the old bridge 1.25–1.5)
const BAND = 0.25, HANGS = 0.5, RISE = 1.1;
// A three.js warning while building is a broken piece (review, 24 Dec 2026: the beanie got the head's fit as its colours
// and came out white, with "parameter 'color' has value of undefined"; the shape was fine, so nothing else noticed).
const warnings = new Set(), warn0 = console.warn;
console.warn = (...a) => { const m = a.join(' '); if (/THREE/.test(m)) warnings.add(m); else warn0(...a); };
const args = process.argv.slice(2), verbose = args.includes('-v');
const ids = args.filter((a) => a !== '-v');
const problems = [];
for (const id of ids.length ? ids : Object.keys(SPECIES)) {
  for (const [stage, age] of [[0, 0], [1, 0.5], [2, 1]]) {
    const spec = applyAge(SPECIES[id], age), built = buildDino(spec);
    const line = [];
    for (const [o, { slot }] of Object.entries(OUTFITS)) {
      if (slot === 'hat') {
        const f = fitHat(built, o), r = f.k / f.want;
        if (OUTFITS[o].fitted) { /* (the headphones keep their size and their spot: reported only) */ }
        else if (r < VISIBLE) problems.push(`${id} stage ${stage}: ${o} is only ${(r * 100).toFixed(0)}% of the size it wants: too small to see (give the species a head.hatPerch, or a head.hatT where it fits)`);
        else if (f.clash > (f.touch ? TOUCH : 0)) problems.push(`${id} stage ${stage}: ${o} ${f.touch ? 'goes through a horn, frill or plate' : 'still clashes'} (${f.clash} points)`);
        if (verbose) line.push(`${o} ${(r * 100).toFixed(0)}%${f.perch ? ' PERCH' : ''}${f.dt ? ` dt${f.dt > 0 ? '+' : ''}${f.dt.toFixed(2)}` : ''}${f.lift ? ` up${f.lift}` : ''}${f.tilt ? ` tilt${f.tilt}` : ''}${f.clash ? ` ${f.touch ? 'touch' : 'CLASH'} ${f.clash}` : ''}`);
      } else if (NECK_IDS.includes(o)) {
        const f = fitNeck(built, o, spec), seen = neckShows(built, o, f.a);
        if (f.clash && f.fat) problems.push(`${id} stage ${stage}: ${o} clashes (${f.clash} points): give the species a ringAt / ringGrow`);
        if (seen.ring < BAND || seen.rest < HANGS) problems.push(`${id} stage ${stage}: ${o} is hidden under the skin (band ${(seen.ring * 100).toFixed(0)}% outside, what hangs on it ${(seen.rest * 100).toFixed(0)}%): give the species a scarfAt where its neck shows`);
        if (verbose) line.push(`${o} f${f.f.toFixed(2)}${f.slid ? ` slid${f.slid}` : ''}${f.g > 1 ? ` x${f.g}` : ''} seen${(seen.ring * 100).toFixed(0)}/${(seen.rest * 100).toFixed(0)}${f.clash ? ` CLASH ${f.clash}` : ''}`);
      } else if (slot === 'eyes' && o !== 'snorkel') { // (the snorkel's strap and tube are meant to go over the top)
        const rise = glassesRise(built, o);
        if (rise > RISE) problems.push(`${id} stage ${stage}: ${o} rises ${rise.toFixed(2)} eye radii over the skull: glasses that arch over the head read as headphones`);
        if (verbose) line.push(`${o} rise${rise.toFixed(2)}`);
      }
    }
    if (verbose) console.log(`${id} ${stage}: ${line.join(', ')}`);
  }
}
// Every hat and neck piece put on the way the game does it (applyOutfit: a hat gets the head's fit), on every species grown up: it
// builds, and builds without a warning (the check above builds a hat bare, as its pocket picture is).
{
  const { applyOutfit } = await import('../src/dino/outfits.js');
  const { Group } = await import('../src/three.js');
  for (const id of ids.length ? ids : Object.keys(SPECIES)) {
    const built = buildDino(applyAge(SPECIES[id], 1));
    for (const [o, { slot }] of Object.entries(OUTFITS)) {
      if (slot !== 'hat' && !NECK_IDS.includes(o)) continue; // (the cape, the wings and the glasses need a whole model with its skin)
      const bones = new Proxy({}, { get: (t, k) => (t[k] ??= new Group()) });
      try { applyOutfit({ built, bones }, { [slot]: o }); } catch (e) { problems.push(`${id}: ${o} does not go on: ${e.message}`); }
    }
  }
}
// The balloon's string does not go up through the head or the hat (#159: on a Brachiosaurus, whose head sits over the
// knot, it went straight up through both, seen from the front): with the widest hats, at every stage, where the head is
// over the knot the string has found a lean that clears them (outfits.js balloonLean).
{
  const { applyOutfit } = await import('../src/dino/outfits.js');
  const { Group } = await import('../src/three.js');
  for (const id of ids.length ? ids : Object.keys(SPECIES)) for (const age of [0, 0.5, 1]) {
    const built = buildDino(applyAge(SPECIES[id], age));
    for (const hat of [null, 'umbrellahat', 'sombrero', 'party']) {
      const bones = new Proxy({}, { get: (t, k) => (t[k] ??= new Group()) }), m = { built, bones };
      applyOutfit(m, { hat, neck: 'balloon' });
      const f = m.floaters[0]?.userData.float;
      if (!f) problems.push(`${id} age ${age}: the balloon has no string that floats`);
      else if (f.over && !f.clear) problems.push(`${id} age ${age}: the balloon's string goes up through the head${hat ? ` or the ${hat}` : ''} (no lean up to 0.8 rad clears it)`);
      if (verbose && f?.over) console.log(`${id} age ${age} ${hat ?? 'no hat'}: balloon leans back ${f.back} out ${f.out}${f.clear ? '' : ' NOT CLEAR'}`);
    }
  }
}
// Every holiday's things (src/holidays.js) are an outfit or a decoration, travel in a transfer link, and build.
{
  const { HOLIDAYS, HOLIDAY_ITEMS, holidayAt } = await import('../src/holidays.js');
  const { DECOR_IDS, makeDecor } = await import('../src/world/decor.js');
  const { LINK_IDS } = await import('../src/engine/save.js');
  for (const id of HOLIDAY_ITEMS) {
    if (!OUTFITS[id] && !DECOR_IDS.includes(id)) problems.push(`holiday thing ${id} is neither an outfit nor a decoration`);
    else if (DECOR_IDS.includes(id)) { try { makeDecor(id); } catch (e) { problems.push(`holiday decoration ${id} does not build: ${e.message}`); } }
    if (!LINK_IDS.includes(id)) problems.push(`holiday thing ${id} is missing from LINK_IDS (engine/save.js): append it at the end`);
  }
  if (new Set(HOLIDAY_ITEMS).size !== HOLIDAY_ITEMS.length) problems.push('a holiday thing is in two holidays');
  // every holiday comes round in each of the next years (a date rule that breaks shows as a holiday with no days)
  for (const h of HOLIDAYS) for (let y = 2026; y <= 2040; y++) {
    const days = [h.day(y)].flat();
    if (!days.length || days.some((d) => !(d instanceof Date) || isNaN(d) || d.getFullYear() !== y)) { problems.push(`holiday ${h.id} has no proper day in ${y}`); break; }
    const near = (d, k) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + k);
    const own = days.reduce((n, d) => n + [-2, -1, 0, 1, 2, 3].filter((k) => holidayAt(near(d, k))?.h === h).length, 0);
    if (own < h.items.length) problems.push(`holiday ${h.id} ${y}: only ${own} day(s) of its own for ${h.items.length} thing(s)`);
  }
  // the games' prizes (src/prizes.js, #217): each an outfit (swept above with every other) or a decoration that builds and
  // ticks and answers a tap, numbered in the link, and in no other list (not on the ladder, no holiday thing)
  const { PRIZES, PRIZE_ITEMS } = await import('../src/prizes.js');
  const { UNLOCK_ORDER, GAME_ORDER } = await import('../src/ladder.js');
  for (const id of PRIZE_ITEMS) {
    if (!OUTFITS[id] && !DECOR_IDS.includes(id)) problems.push(`game prize ${id} is neither an outfit nor a decoration`);
    else if (DECOR_IDS.includes(id)) {
      try { const o = makeDecor(id); o.userData.tick?.(o, 0, 0.016, 0, 0); o.userData.kick = 1; o.userData.tick?.(o, 0.1, 0.016, 0, 0); if (!o.userData.poke) problems.push(`game prize ${id}: a tap does nothing (userData.poke)`); } catch (e) { problems.push(`game prize ${id} does not build: ${e.message}`); }
    }
    if (!LINK_IDS.includes(id)) problems.push(`game prize ${id} is missing from LINK_IDS (engine/save.js): append it at the end`);
    if (UNLOCK_ORDER.includes(id) || GAME_ORDER.includes(id) || HOLIDAY_ITEMS.includes(id)) problems.push(`game prize ${id} is also a gift on the ladder or a holiday thing`);
    if (!/^[a-z]{1,24}$/.test(id)) problems.push(`game prize ${id}: lower-case letters only (save.fresh keeps only those)`);
  }
  if (new Set(PRIZE_ITEMS).size !== PRIZE_ITEMS.length) problems.push('a game prize is the prize of two games');
  if (Object.keys(PRIZES).length !== 8) problems.push(`every game has its prize (8): ${Object.keys(PRIZES)}`);
}
for (const w of warnings) problems.push(`a warning while building: ${w}`);
if (problems.length) {
  console.error(`check-outfits: ${problems.length} problem(s)\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log('check-outfits: every hat, neck piece and pair of glasses fits every species and stage, and shows');
