// The outfits of the gift ladder's longer end and its third wave (#184; the browser steps were in tools/smoke-gifts.mjs and
// smoke-gifts3.mjs, which keep only their pictures): the longer ladder's ten (both waves) and the third wave's three on
// every species at every stage (baby, kid, grown-up) and on the dinosaurs here, each in the catalogue under its slot and in
// the wardrobe once unlocked; and what some of them do: the balloon floats up, the fairy lights glow at night, the tutu
// goes with the hips. (The third block's six: block3-outfits.test.mjs.) SEED=n for another park.
import { check } from './t.mjs';
import { giftPark, pageErrors, seeds, r2, fitOutfits, gameModule, GIFT_OUTFITS, GIFT_OUTFITS2, GIFT_OUTFITS3 } from './lib-gifts.mjs';
const errs = pageErrors();
const O1 = { ...GIFT_OUTFITS, ...GIFT_OUTFITS2 }, ALL = { ...O1, ...GIFT_OUTFITS3 };
const P = await giftPark({ seed: seeds(1)[0], unlock: Object.keys(ALL) }), { G, V } = P;
const notYet = (O) => !Object.keys(O).some((id) => P.before.outfits.includes(id)); // (the park before they were unlocked: none of them in the wardrobe)
const { applyOutfit, outfitGlowNow } = await gameModule('dino/outfits.js');

// ---------------------------------------------------------------- the longer ladder (rungs 61–84)
const fit1 = await fitOutfits(G, O1, (id, m) => {
  if (id === 'balloon' && !m.floaters.length) throw new Error('no balloon that floats');
  if (id === 'umbrellahat' && !m.spinners?.length && !m.swingers.length) throw new Error('nothing that turns');
  if (id === 'backpack' && m.attachments.length < 3) throw new Error('no pack and straps');
});
const owned1 = Object.keys(O1).every((id) => G.outfitsOwned.includes(id)) && notYet(O1);
check('longer ladder: its ten new outfits on every species at every stage (baby, kid, grown-up) and on the dinosaurs here, in the wardrobe once unlocked (not before)',
  fit1.n === 10 * fit1.species * 3 && fit1.species >= 10 && !fit1.bad.length && owned1 && !errs.length, { n: fit1.n, species: fit1.species, bad: fit1.bad.slice(0, 6), owned: owned1, errs });

// the balloon floats up on its string whichever way the head points (it is turned to the world's up every frame)
{
  const a = P.g.by('trex'), was = { ...a.data.outfit };
  a.data.outfit = { ...was, neck: 'balloon' }; applyOutfit(a.model, a.data.outfit);
  const ups = [];
  for (const pitch of [0, 0.6, -0.5]) { a.model.B.head.rotation.x = pitch; a.model.update(1 / 30); a.model.group.updateMatrixWorld(true); const f = a.model.floaters[0], q = f.getWorldQuaternion(new f.quaternion.constructor()); ups.push(r2(new V(0, 1, 0).applyQuaternion(q).y)); }
  a.data.outfit = was; applyOutfit(a.model, was);
  check('…the balloon floats straight up on its string, also when the head looks up or down', ups.every((y) => y > 0.9), ups);
}

// fairy lights twinkle (glowing bulbs) on whoever wears them at night, dim again by day
{
  const a = P.g.by('trex'), was = { ...a.data.outfit };
  a.data.outfit = { ...was, neck: 'fairylights' }; applyOutfit(a.model, a.data.outfit);
  P.step(1);
  const day0 = r2(outfitGlowNow());
  G.setNight(true);
  const dark = P.until(() => G.night && G.world.night > 0.95, 30);
  P.step(1);
  const bulbs = r2(outfitGlowNow());
  a.data.outfit = was; applyOutfit(a.model, was);
  G.setNight(false);
  const morning = P.until(() => !G.night && G.mode === 'play', 30);
  P.step(2);
  const day = r2(outfitGlowNow());
  check('…fairy lights glow at night on whoever wears them (dim by day, and dim again in the morning)', dark && morning && day0 < 0.4 && bulbs > 0.6 && day < 0.4 && !errs.length, { day0, dark, bulbs, morning, day, errs });
}

// ---------------------------------------------------------------- the third wave (rungs 85–90)
// The tutu is skinned to the dinosaur's own bones (it sways with the hips), the knight's plume swings as it walks.
const fit3 = await fitOutfits(G, GIFT_OUTFITS3, (id, m) => {
  if (id === 'tutu') {
    const t = m.attachments[0];
    if (!t.isSkinnedMesh || t.skeleton !== m.mesh.skeleton) throw new Error('not skinned to its bones');
    const Q = t.geometry.attributes.position; for (let i = 0; i < Q.count; i++) if (!Number.isFinite(Q.getX(i) + Q.getY(i) + Q.getZ(i))) throw new Error('a frill is not a number');
  }
  if (id === 'knight' && !m.swingers.length) throw new Error('no plume that sways');
});
const owned3 = Object.keys(GIFT_OUTFITS3).every((id) => G.outfitsOwned.includes(id)) && notYet(GIFT_OUTFITS3);
check('third wave: ski goggles, a tutu (skinned to its bones) and a knight\'s helmet (its plume sways) on every species at every stage and on the dinosaurs here, in the wardrobe once unlocked (not before)',
  fit3.n === 3 * fit3.species * 3 && fit3.species >= 14 && !fit3.bad.length && owned3 && !errs.length, { n: fit3.n, bad: fit3.bad.slice(0, 6), owned: owned3, errs });

// the tutu goes along with the hips: the T. rex walks, and its frills move with its body (they are no rigid ring left behind)
{
  const a = P.g.by('trex'), was = { ...a.data.outfit };
  a.data.outfit = { ...was, neck: 'tutu' }; applyOutfit(a.model, a.data.outfit);
  const t = a.model.attachments[0], hip = () => a.model.boneWorld('hips', new V());
  const mid = () => { t.updateMatrixWorld(true); t.skeleton.update(); const Q = t.geometry.attributes.position, v = new V(), c = new V(); const k = Math.max(1, Math.floor(Q.count / 40)); let n = 0; for (let i = 0; i < Q.count; i += k) { t.getVertexPosition(i, v); t.localToWorld(v); c.add(v); n++; } return c.divideScalar(n); };
  a.model.group.updateMatrixWorld(true);
  const d0 = mid().sub(hip()).length();
  a.model.group.position.x += 1; a.model.group.rotation.y += 0.8; a.model.update(1 / 30); a.model.group.updateMatrixWorld(true);
  const d1 = mid().sub(hip()).length();
  a.data.outfit = was; applyOutfit(a.model, was); a.model.group.position.x -= 1; a.model.group.rotation.y -= 0.8;
  const size = a.model.dims.length * a.model.scale;
  check('…the tutu stays round the hips when the dinosaur moves and turns', Math.abs(d1 - d0) < size * 0.05 && d0 < size * 0.25, { d0: +d0.toFixed(3), d1: +d1.toFixed(3), size: r2(size) });
}
