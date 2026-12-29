// Smoke steps for moving the big toys and putting them away like decorations (#127). Every step of this module moved to
// node (#184, notes/testing.md): tools/sim/toysaway.test.mjs plays the whole row (the ridden seesaw carried and put away,
// the sandpit and the trampoline carried from under the ones playing, the drum let go over a dinosaur and beyond the
// fence, the night taking a carried toy, the kite and the rope tidied away, the ball still thrown) on 10 seeds, each check
// proven against a broken game. Nothing of it needs a browser: where the toy box is drawn is the HUD's layout, what a toy
// let go over its strip does is the game's rule (Game._pointers: below innerHeight − bottomInset).
// The exports stay, so tools/smoke.mjs's section 'toysaway' still runs; it does nothing now.

/** ctx: { page, state, until, check }. Nothing left for the browser (tools/sim/toysaway.test.mjs). */
export async function toysAwaySteps() {}

/** The full suite's call (tools/smoke.mjs): nothing left for the browser (tools/sim/toysaway.test.mjs). */
export async function runToysAway() {}
