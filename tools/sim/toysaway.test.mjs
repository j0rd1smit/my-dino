// The big toys moved and put away like decorations (#127; was the browser module tools/smoke-toysaway.mjs, #184): a
// finger that moves with the seesaw, the sandpit, the trampoline or the drum under it carries it, and over the toy box it
// is put away (still in the toy pocket). Whoever plays with it stops kindly, it lands off things that stand in the park,
// the move pays nothing, the night takes a carried toy out of the hand, a wish for a toy that was put away is answered by
// bringing it again, the kite and the tug rope lying unused can be tidied away (never while somebody plays with them),
// and a loose toy (the ball) is still thrown. The park is dev/scenarios.json "seesaw" (a grown-up Triceratops and
// Stegosaurus, a pair, and a grown-up Brachiosaurus); every seed plays the whole row in one park, as the browser did.
// The finger is aimed and goes down in the same step (the browser's #198: a dinosaur walked in front of the drum between
// the two). Where the toy box is drawn is the browser's; what a toy let go over its strip does is the game's.
import { makeGame, hushConsole } from './harness.mjs';
import { toyGame } from './lib-toys.mjs';
import { check } from './t.mjs';
hushConsole();
const SEEDS = +process.env.SEEDS || 10;
const rows = new Map(); // check name → { n, bad }
const note = (name, ok, info) => { const r = rows.get(name) ?? { n: 0, bad: [] }; rows.set(name, r); r.n++; if (!ok) r.bad.push(info); };

for (let seed = 1; seed <= SEEDS; seed++) {
  const { G, step, until, ev, K } = await toyGame(makeGame, { scenario: 'seesaw', seed, toys: ['seesaw', 'sandpit', 'trampoline', 'drum'] });
  const I = G.items, T = G.together, by = K.by, carry = () => G.hud.root.dataset.carry;

  // 1. the seesaw, ridden by the pair: dragged across the park it is carried (the toy box shows), the riders hop off and
  // are free, it lands at the new spot, and the move pays nothing (the touch that starts it is a tap, answered as a tap)
  K.quiet().only('triceratops', 'stegosaurus'); G.useItem('seesaw', null, null, true);
  const riding = until(() => { const s = I.seesaws[0]; return s && s.ride.every((r) => r && !r.on); }, 60);
  until(() => (T.game?.rides ?? 0) >= 1 || (T.game?.log ?? []).includes('paid'), 30); // (their first ride pays the bringing: not the move)
  K.pays.length = 0;
  const t1 = G.time, s = I.seesaws[0];
  const to1 = s && (K.screen(K.at(s.pos.x > 0 ? -0.35 : 0.35, 0.25)) ?? K.screen(K.at(0, 0.3)));
  const p1 = s?.pos.clone(), d1 = riding ? K.drag(s, to1, false) : {};
  const pair = () => ['triceratops', 'stegosaurus'].map((x) => by(x));
  const inHand = pair().map((a) => [a.state, !!a.script]); // (still in his hand: they are out of their game already)
  if (d1.from) ev('pointerup', ...to1, 71);
  const g1 = to1 && G._ground(G._ray(...to1), false);
  const off = riding && until(() => s.landed && G.time - t1 > 2 && pair().every((a) => !a.perch && a.state !== 'game' && !a.script), 4);
  const r1 = s ? { inHand, moved: +s.pos.distanceTo(p1).toFixed(2), there: g1 ? +Math.hypot(s.pos.x - g1.x, s.pos.z - g1.z).toFixed(2) : null, landed: s.landed, riders: s.ride.map(Boolean), pays: K.pays.slice(d1.pays0 ?? 0) } : {};
  note('a big toy is carried like a decoration (#127): the ridden seesaw is picked up by a drag, the toy box shows',
    riding && d1.kind === 'toy' && d1.carry?.includes('1') && d1.held, { seed, riding, d1 });
  note('…its riders hop off and are free, it lands where the finger let go, and moving it pays nothing',
    off && inHand.every(([st, sc]) => st !== 'game' && !sc) && r1.moved > 1.2 && r1.there < 1.2 && r1.landed && !r1.riders.some(Boolean) && r1.pays.length === 0, { seed, off, r1, dump: off ? '' : K.dump() });

  // 2. …and dragged onto the toy box it is put away: gone from the park, still in the toy pocket; a wish for it then is
  // answered by taking it out again
  until(() => s && s.landed && !s.held, 10);
  const d2 = s ? K.drag(s, K.box()) : {};
  const gone = until(() => !I.isOut('seesaw') && !carry(), 10);
  const r2 = { putAways: I.putAways ?? 0, owned: G.toysOwned.includes('seesaw') };
  note('…dragged onto the toy box it is put away: gone from the park, its picture still in the toy pocket',
    d2.last === 'over' && gone && r2.putAways === 1 && r2.owned, { seed, d2, r2 });
  K.quiet().only('triceratops', 'stegosaurus'); G.wishes.off = false; K.ends.length = 0;
  G.wishes.start(by('triceratops'), 'play', 'seesaw');
  const wished = G.wishes.of(by('triceratops'))?.item === 'seesaw';
  G.useItem('seesaw');
  const paid = until(() => K.ends.some((e) => e[0] === 'play' && e[1] === 'seesaw' && e[2]), 30);
  note('…a wish for the seesaw after it was put away is answered by taking it out again', wished && paid, { seed, wished, ends: K.ends });

  // 3. the sandpit, somebody digging in it: carried off, the digger stops (happy, free), the sandpit lands at the new spot
  K.quiet(); G.wishes.off = true; K.only('triceratops');
  const sp = I.spawnSand(K.at(-0.3, 0.1));
  until(() => sp.landed, 20);
  I.tapSand(sp);
  const digging = until(() => by('triceratops').state === 'dig', 30);
  const t3 = G.time, p3 = sp.pos.clone();
  const d3 = digging ? K.drag(sp, K.screen(K.at(0.35, 0.2))) : {};
  const done3 = until(() => sp.landed && G.time - t3 > 2, 20);
  const r3 = { st: by('triceratops').state, toy: by('triceratops').toy?.type ?? null, diggers: sp.diggers.length, moved: +sp.pos.distanceTo(p3).toFixed(2), gone: sp.gone };
  note('the sandpit with somebody digging in it is carried off: the digger stops and is free, the sandpit lands at the new spot',
    digging && d3.held && done3 && !['dig', 'tosand'].includes(r3.st) && !r3.toy && r3.diggers === 0 && r3.moved > 1.2 && !r3.gone, { seed, digging, d3, r3 });

  // 4. the trampoline, somebody bouncing on it: carried onto the sandpit, the bouncer gets off, and the two never stay on
  // top of each other (the sandpit hops aside)
  K.quiet(true).only('stegosaurus');
  const tr = I.spawnTrampoline(K.at(-0.35, -0.2));
  until(() => tr.landed, 20);
  by('stegosaurus')._goBounce(tr);
  const bouncing = until(() => by('stegosaurus').state === 'bounce', 30);
  const t4 = G.time;
  const d4 = bouncing ? K.drag(tr, K.screen(sp.pos.clone().setY(0.1))) : {};
  const apart = until(() => tr.landed && sp.landed && G.time - t4 > 3 && !sp._under(), 30);
  const r4 = { st: by('stegosaurus').state, toy: by('stegosaurus').toy?.type ?? null, user: !!tr.user, d: +Math.hypot(tr.pos.x - sp.pos.x, tr.pos.z - sp.pos.z).toFixed(2) };
  note('the trampoline with somebody bouncing on it is carried onto the sandpit: the bouncer gets off and is free, and the two end apart',
    bouncing && d4.held && apart && !['bounce', 'tobounce', 'hopoff'].includes(r4.st) && !r4.toy && !r4.user, { seed, bouncing, d4, r4 });

  // 5. the drum: let go over a dinosaur it lands, and the dinosaur steps out of it; let go beyond the fence it lands inside
  // the park; put down it gives a soft boom: nobody dances and nothing is paid (the touch that picks it up is a beat)
  K.quiet().only('triceratops');
  let dr = I.spawnDrum(K.at(0.3, -0.1));
  until(() => dr.landed && dr.beatT <= 0, 20);
  K.quiet(true);
  const t5 = G.time, a5 = by('triceratops');
  a5.pos.copy(K.at(-0.2, 0.2));
  const d5 = K.drag(dr, K.screen(a5.pos.clone().setY(0.05)));
  const stepped = until(() => dr.landed && G.time - t5 > 3 && a5.distTo(dr.pos) >= dr.radius + a5.radius * 0.6 - 0.05, 3); // (at once: not by wandering off later)
  const r5 = { d: +a5.distTo(dr.pos).toFixed(2), need: +(dr.radius + a5.radius * 0.6).toFixed(2), danced: (I.danced ?? 0) - d5.danced0, pays: K.pays.length - d5.pays0 };
  note('the drum let go over a dinosaur: it lands, the dinosaur steps out of it, nobody dances and nothing is paid', d5.held && stepped && r5.danced === 0 && r5.pays === 0, { seed, d5, r5 });
  K.only(); // (everybody to the back corners)
  const d5b = K.drag(dr, [6, window.innerHeight * 0.45]); // (the far left edge of the screen: beyond the fence)
  const inside = until(() => { const q = dr.pos.clone(); return dr.landed && G.world.clamp(q, 0.4).distanceTo(dr.pos) < 0.01; }, 20);
  note('…let go beyond the fence it lands inside the park', d5b.held && inside, { seed, d5b, at: K.f(dr.pos) });

  // 6. the night falls while the drum is in his hand: it goes with the other toys, the toy box goes, nothing is stuck
  K.only('triceratops');
  dr = I.spawnDrum(K.at(0, -0.1));
  until(() => dr.landed && dr.beatT <= 0, 20);
  const d6 = K.drag(dr, K.screen(K.at(0, 0.2)), false);
  G.setNight(true);
  const night = until(() => dr.gone && !carry(), 10);
  ev('pointerup', window.innerWidth / 2, window.innerHeight / 2, 71);
  note('the night falls while a toy is carried: it goes with the other toys and the toy box goes', d6.held && night && G.night && G.pointers.size === 0, { seed, d6, night, fingers: G.pointers.size });
  G.setNight(false);
  until(() => !G.night, 10);
  K.free();

  // 7. the kite and the tug rope lying unused (owner on #127: "you should be able to remove them to clean up"): a drag takes
  // it to the toy box and it is put away; whoever his touch sent for it turns back; let go elsewhere, it just lies there
  K.quiet().only(); // (nobody free: nobody runs with it as it lands)
  let k = I.spawnKite(K.at(-0.2, 0.15));
  until(() => k.phase === 'lie', 20);
  k.wantRun = false; K.only('triceratops');
  until(() => !I.playing(k), 10);
  const tri = by('triceratops'), d7 = K.drag(k, K.box(), false, 71, () => tri.state);
  const held7 = { st: tri.state, toy: tri.toy?.type ?? null }; // (while it is in his hand: the one his touch sent for it has turned back already)
  if (d7.from) ev('pointerup', ...K.box(), 71);
  const kGone = until(() => k.gone && !carry(), 10);
  const r7 = { sent: d7.down, held: held7, st: tri.state, toy: tri.toy?.type ?? null, putAways: I.putAways, kites: I.kites.length };
  note('the kite lying in the park is tidied away to the toy box like a decoration; the one his touch sent for it turns back',
    d7.kind === 'toy' && d7.last === 'over' && kGone && r7.sent === 'tokite' && r7.held.st !== 'tokite' && !r7.held.toy && r7.st !== 'tokite' && !r7.toy && r7.putAways === 2, { seed, d7, r7 });
  K.quiet().only();
  const rope = I.spawnRope(K.at(0.25, 0.1));
  until(() => rope.phase === 'lie' && !I.playing(rope), 20); // (it may wait 3 s for a pair to come free first: in play)
  rope.wantPlay = false;
  const p8 = rope.pos.clone(), d8 = K.drag(rope, K.screen(K.at(-0.25, 0.25)));
  const lies = until(() => rope.phase === 'lie' && !rope.held, 10);
  const moved8 = +rope.pos.distanceTo(p8).toFixed(2);
  const d8b = lies ? K.drag(rope, K.box()) : {};
  const rGone = until(() => rope.gone && !carry(), 10);
  note('…the tug rope too: let go elsewhere it just lies down there, over the toy box it is put away',
    d8.held && lies && moved8 > 1 && d8b.last === 'over' && rGone, { seed, d8, moved8, d8b });
  // …but not while somebody plays with it: a drag on the kite in the air is only a tap (a roll), and it flies on
  K.quiet().only();
  k = I.spawnKite(K.at(0, 0.1));
  until(() => k.phase === 'lie', 20);
  K.only('stegosaurus'); I._kiteRun(k);
  const flying = until(() => k.phase === 'fly' && !!K.reach(k), 30); // (up in the air, where a finger can reach it: as it rises, its flier stands in front)
  const d9 = flying ? K.drag(k, K.box()) : {};
  const r9 = { gone: k.gone, held: !!k.held, phase: k.phase };
  note('…but not while somebody plays with it: a drag on the flying kite carries nothing, and it flies on',
    flying && !!d9.from && !d9.held && !d9.carry.includes('1') && !d9.carry.includes('over') && !r9.gone, { seed, flying, d9, r9 });

  // 8. a loose toy that is thrown is not carried: a drag on the ball still throws it
  K.quiet().only(); // (everybody stands at the back: nobody dribbles it away first)
  const b = I.spawnBall(K.at(0, 0.3));
  until(() => b.pos.y < b.radius + 0.05 && b.vel.length() < 0.2, 20);
  const p = K.reach(b), d10 = { reach: p };
  if (p) {
    ev('pointerdown', ...p, 72); d10.kind = [...G.pointers.values()].map((P) => P.kind).join();
    for (let i = 1; i <= 6; i++) { ev('pointermove', p[0], p[1] - i * 25, 72); step(1 / 60); }
    d10.carry = carry() ?? '-'; ev('pointerup', p[0], p[1] - 150, 72); d10.thrown = !!b.thrown;
  }
  note('…a loose toy is not: a drag on the ball still throws it', d10.kind === 'ball' && d10.carry === '-' && d10.thrown, { seed, d10 });
}
for (const [name, r] of rows) check(`${name} (${r.n} seeds)`, r.n === SEEDS && !r.bad.length, { bad: r.bad.slice(0, 2) });
