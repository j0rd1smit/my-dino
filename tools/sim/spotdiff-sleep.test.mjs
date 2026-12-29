// Spot the difference: a dinosaur asleep in its basket wears no hat, balloon or wings, in either picture (each made its
// picture taller and the basket's front then hid most of a low head: second and fourth reviews of play test 3), and no hat
// difference lands on it. Many deals at every rung, with his own dinosaurs dressed up (and the rest of an outfit stays).
import { check } from './t.mjs';
const P = await import('../../src/scenes/games/spotdiff-pic.js');
let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
const pool = ['trex', 'triceratops', 'stegosaurus', 'ankylosaurus', 'pachycephalosaurus', 'diplodocus', 'velociraptor', 'brachiosaurus']
  .map((sp, i) => ({ sp, seed: 3 + i, stage: 2, own: i < 4, outfit: [{ hat: 'party', eyes: 'shades' }, { neck: 'balloon', eyes: 'glasses' }, { hat: 'crown', neck: 'wings' }, { neck: 'scarf' }][i] ?? null }));
let sleepers = 0, hatted = 0, deals = 0, hatDiffs = 0, tall = 0, kept = 0, scarves = 0;
for (let rung = 0; rung < P.RUNGS.length; rung++) for (let i = 0; i < 120; i++) {
  const sc = P.deal(rung, pool, [], rnd); if (!sc) continue; deals++;
  for (const it of sc.items) {
    if (it.k !== 'dino' || it.d?.pose !== 'sleep') continue;
    sleepers++;
    const dif = sc.diffs.find((d) => sc.items[d.i] === it), alt = dif?.alt?.d;
    if (it.d.outfit?.hat || alt?.outfit?.hat) hatted++;
    for (const o of [it.d.outfit, alt?.outfit]) { if (['balloon', 'wings'].includes(o?.neck)) tall++; if (o?.eyes) kept++; if (o?.neck === 'scarf') scarves++; }
    if (dif?.kind === 'hat') hatDiffs++;
  }
}
check(`spot the difference: no dinosaur asleep in its basket wears a hat, a balloon or wings (its glasses and scarf stay), and no hat difference is put on one (${deals} deals, ${sleepers} sleepers)`,
  deals > 500 && sleepers > 50 && hatted === 0 && hatDiffs === 0 && tall === 0 && kept > 0 && scarves > 0, { deals, sleepers, hatted, hatDiffs, tall, kept, scarves });
