// A button that cannot open now rests (dimmed) and a tap on it only wobbles (#187, owner's play test 3: "I could not open
// the game menu while there were eggs, but it was not greyed out"). The games button with a nest in the park (the
// binoculars stay awake: a nest does not stop them); both awake again once the stage is free.
import { makeGame, hushConsole } from './harness.mjs';
import { check } from './t.mjs';
hushConsole();
const { G, step, settle } = await makeGame({ scenario: 'games', seed: 2, params: 'try=games&calm=weather,games&still=0' });
settle(); step(1);
const H = G.hud, rest = (b) => b.classList.contains('rest');
const before = { games: !H.gamesBtn.hidden && !rest(H.gamesBtn), look: !rest(H.lookBtn) };
G.here.pending = { kind: 'egg', sp: [] }; G._landPresent(G.here.pending, true); step(0.5);
const nest = { present: !!G.present, games: rest(H.gamesBtn), look: rest(H.lookBtn) };
H.gamesBtn.dispatchEvent(new G.hud.root.ownerDocument.defaultView.PointerEvent('pointerdown', { bubbles: true, pointerId: 7 }));
H.gamesBtn.dispatchEvent(new G.hud.root.ownerDocument.defaultView.PointerEvent('pointerup', { bubbles: true, pointerId: 7 }));
step(0.3);
const tap = { mode: G.mode, shh: H.gamesBtn.classList.contains('shh') };
G.present?.prop?.removeFromParent?.(); G.present = null; G.here.pending = null; step(0.5);
const after = { games: rest(H.gamesBtn), look: rest(H.lookBtn) };
check('a nest in the park: the games button rests (dimmed) and a tap only wobbles it; the binoculars stay awake; gone, it wakes',
  before.games && before.look && nest.present && nest.games && !nest.look && tap.mode === 'play' && tap.shh && !after.games && !after.look, { before, nest, tap, after });
