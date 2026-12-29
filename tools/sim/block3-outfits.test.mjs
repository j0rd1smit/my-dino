// The outfits of the gift ladder's third block (#106, #184; the browser steps were in tools/smoke-block3.mjs, which keeps
// only their pictures): the beanie, snorkel, fire helmet, sombrero, swim ring and unicorn horn on every species at every
// stage (baby, kid, grown-up) and on the dinosaurs here (the "everything" park), each in the catalogue under its slot and
// in the wardrobe once unlocked; and the snorkel's bubbles. SEED=n for another park.
import { check } from './t.mjs';
import { giftPark, pageErrors, seeds, fitOutfits, gameModule, BLOCK3_OUTFITS } from './lib-gifts.mjs';
const errs = pageErrors();
const before = (await giftPark({ seed: seeds(1)[0] })).G.outfitsOwned; // (a park that never had them: play-together)
const E = await giftPark({ scenario: 'everything', seed: seeds(1)[0], unlock: Object.keys(BLOCK3_OUTFITS), params: 'calm=weather,games&still=0' }), { G } = E;
const { applyOutfit } = await gameModule('dino/outfits.js');

const fit = await fitOutfits(G, BLOCK3_OUTFITS, (id, m) => {
  if (id === 'snorkel' && !m.blower) throw new Error('no snorkel top');
  if ((id === 'beanie' || id === 'sombrero') && !m.swingers.length) throw new Error('nothing that bobs');
});
const owned = Object.keys(BLOCK3_OUTFITS).every((id) => G.outfitsOwned.includes(id)) && !Object.keys(BLOCK3_OUTFITS).some((id) => before.includes(id));
check('third block (#106): six new outfits on every species at every stage (baby, kid, grown-up) and on the dinosaurs here, in the wardrobe once unlocked (not before)',
  fit.n === 6 * fit.species * 3 && fit.species >= 10 && !fit.bad.length && owned && !errs.length, { n: fit.n, here: G.actors.length, bad: fit.bad.slice(0, 6), owned, errs });

// the snorkel: now and then it blows bubbles out of the top of its tube, above the head (each dinosaur here, driven by hand)
{
  const out = [];
  for (const a of G.actors.filter((x) => !x.asleep && !x.frozen)) {
    const was = { ...a.data.outfit }, fx = G.fx;
    a.data.outfit = { hat: null, eyes: 'snorkel', neck: null }; applyOutfit(a.model, a.data.outfit);
    const burst = fx.burst, seen = [];
    fx.burst = function (kind, pos, n, o) { if (kind === 'bubble') seen.push(pos.y); return burst.call(this, kind, pos, n, o); };
    a.stop(); a.setState('idle'); a.idleFor = 30; a.play('blub', true);
    for (let i = 0; i < 80; i++) a.update(1 / 30);
    fx.burst = burst;
    const head = a.model.B.head.getWorldPosition(a.pos.clone()).y;
    a.data.outfit = was; applyOutfit(a.model, was);
    out.push({ sp: a.data.sp, bubbles: seen.length, above: seen.length > 0 && Math.min(...seen) > head });
  }
  const bad = out.filter((o) => o.bubbles < 3 || !o.above);
  check(`…the snorkel blows bubbles out of the top of its tube, above the head (${out.length} species)`, out.length >= 3 && !bad.length, { out });
}
