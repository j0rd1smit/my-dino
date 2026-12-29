// Owned timers and the camera's owner (#80, notes/engine-review.md §5 steps 8 and 10) in node: a timer can name its
// owner (a dinosaur, or 'night' / 'morning'); a dinosaur that leaves the park takes its timers with it, and a night that
// ends at once leaves no bedtime timer behind; the camera is lent to one owner at a time ('visit', 'grow', 'reward'):
// only that owner gives it back. The browser's timers section (tools/smoke-timers.mjs) keeps only its pixel step (a
// picture that failed to draw is not kept).
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
import { seeds } from './lib-story.mjs';

hushConsole();
const R = { left: [], night: [], cam: [], visit: [] };
for (const seed of seeds()) {
  const H = await makeGame({ scenario: 'call-over', seed, params: 'calm=weather,games&still=0' });
  const { G, step, until } = H;
  until(() => G.started && G.mode === 'play' && G.actors.length === 2, 30);
  G._eggDue = () => false; G.favourites.pay = () => false; G.save.settings.ouch = false; G.save.settings.poop = false; G.wishes.off = true;
  for (const w of [...G.wishes.list]) G.wishes._end(w, false, true);

  // 1. a dinosaur that leaves the park (a trip to the other place) takes its timers with it (also one due in the same
  // step as it is cancelled); somebody else's stay
  {
    const a = G.actors[0], fired = [];
    G.after(4, () => fired.push('mine'), a); G.after(4, () => fired.push('nobody')); G.after(0, () => { G.cancel(a); }); G.after(0, () => fired.push('same-step'), a);
    step(0.5);
    const sameStep = fired.join(' ');
    G.after(4, () => fired.push('mine'), a);
    const went = G.goToArea('valley');
    const there = until(() => !G.travelling && G.save.area === 'valley', 60);
    step(5);
    R.left.push({ seed, sameStep, went, there, fired: fired.join(' '), owned: G.timers.filter((t) => t.owner === a).length, removed: a.removed });
  }

  // 2. a night that ends at once leaves no bedtime timer: in the morning nobody falls asleep
  {
    step(2);
    G.setNight(true); G.setNight(false);
    const nightTimers = G.timers.filter((t) => t.owner === 'night').length;
    step(3.5);
    R.night.push({ seed, nightTimers, asleep: G.actors.filter((a) => a.asleep).length });
  }

  // 3. the camera has one owner: a scene that is not the owner cannot take it back; the owner can; nobody left owning
  // it: it goes back to the park
  {
    const W = G.world, a = G.actors[0], r = { seed };
    G._closeUp(a, 0.7, 1, 0.28, 1, 'grow'); r.owner = W.camFocus?.owner ?? null;
    G._endCloseUp('visit'); r.afterOther = W.camFocus?.owner ?? null;
    r.rewardLet = W.release('reward'); r.stillGrow = W.camFocus?.owner ?? null;
    G._endCloseUp('grow'); r.afterOwner = W.camFocus?.owner ?? null;
    G._closeUp(a, 0.7, 1, 0.28, 1, 'grow');
    step(0.5); // (no growing-up show is on: the frame's owner check gives the camera back to the park)
    r.orphan = W.camFocus?.owner ?? null;
    R.cam.push(r);
  }

  // 4. a real close-up: opened and closed, the camera comes back and nothing of it stays
  {
    const opened = G.openVisit(G.actors[0]);
    const on = until(() => G.mode === 'visit' && G.world.camFocus?.owner === 'visit', 30);
    G.closeVisit(); step(1);
    R.visit.push({ seed, opened, on, mode: G.mode, cam: G.world.camFocus?.owner ?? null, frozen: G.actors.filter((a) => a.frozen).length });
  }
}

check('owned timers (#80): a dinosaur that leaves the park takes its timers with it (also one due in the same step); others still run',
  R.left.every((r) => r.sameStep === '' && r.went && r.there && r.removed && r.owned === 0 && r.fired === 'nobody'), R.left);
check('…a night that ends at once leaves no bedtime timers: nobody falls asleep in the morning',
  R.night.every((r) => r.nightTimers === 0 && r.asleep === 0), R.night);
check('…the camera has one owner at a time: only the owner gives it back, and with no live owner it goes back to the park',
  R.cam.every((c) => c.owner === 'grow' && c.afterOther === 'grow' && c.rewardLet === false && c.stillGrow === 'grow' && c.afterOwner === null && c.orphan === null), R.cam);
check('…a close-up lends the camera to "visit" and gives it back when it closes',
  R.visit.every((v) => v.opened && v.on && v.mode === 'play' && v.cam === null && v.frozen === 0), R.visit);
