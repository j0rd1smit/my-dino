// The games' prizes (#217 decision 3; owner, 30 December 2026: "Prizes only from games, one per game, as listed: yes, but
// after 10 games of that kind played well (not the third)"). notes/games/rewards.md, "What was built".
//
// HOW IT FITS THE LOOP:
// - each game has one thing of its own, in its own style: memory a medal with a star, who is it a magnifying glass, hide
//   and seek a peekaboo bush, tic-tac-toe a crown of noughts and crosses, the jigsaw a rug of four jigsaw pieces, spot the
//   difference big round spectacles, copy the song a little bell tree, connect four a four-in-a-row tower;
// - it comes at the end of the tenth game of that kind played well (save.games.well[k], the table's own gate for its pay:
//   finished, not tapped at random, any friend, won or lost; a game the friend helped finish counts, #214, #211), once
//   ever: a second ten brings nothing;
// - an extra outside the gift ladder, like the holiday things: no stars, no growth, no rung (ladder.js leaves them out);
// - at most one in a visit to the table (Game.wonGame: a hide-and-seek game started from it is part of that visit); one
//   due in the same visit waits for the next game of its kind played well in a later visit (it is owed: ten and more,
//   not his yet);
// - only into a pocket he has (holidayDue's rule: a wearable needs the dress-up box, a decoration the places pocket):
//   the count goes on, and it comes at the next game of its kind played well once the pocket is open;
// - his at once (save.unlocked, persisted when it is decided); the box on the table (ui/prize.js) is only the show of it.
//
// Adding a game's prize: a row in PRIZES (an outfit or a decoration that is in no other list; append its id to LINK_IDS
// in engine/save.js; `npm run check` checks both: tools/check-outfits.mjs, tools/save-compat.mjs).

/** Games of a kind played well that bring its prize. */
export const PRIZE_AT = 10;
/** Each game's prize, by the table's game id (save.games.well's keys; LEVEL_IDS in engine/save.js). */
export const PRIZES = { memory: 'starmedal', whois: 'magnifier', hide: 'peekbush', ttt: 'xocrown', jigsaw: 'puzzlerug', spotdiff: 'spectacles', song: 'belltree', connect4: 'fourtower' };
export const PRIZE_ITEMS = Object.values(PRIZES);
export const isPrize = (id) => PRIZE_ITEMS.includes(id);
/** The game whose prize id is (null: none). */
export const prizeGame = (id) => Object.keys(PRIZES).find((k) => PRIZES[k] === id) ?? null;
/** The most a count keeps (engine/save.js cleans to it). */
export const WELL_MAX = 9999;

const counts = (save) => {
  const g = save.games && typeof save.games === 'object' ? save.games : (save.games = {});
  return g.well && typeof g.well === 'object' && !Array.isArray(g.well) ? g.well : (g.well = {});
};
/** His games of kind k played well so far. */
export const wellCount = (save, k) => { const n = save?.games?.well?.[k]; return Number.isFinite(n) ? n : 0; };
/** One more game of kind k played well: counted (save.games.well). Returns the new count (0: a game with no prize). */
export function countWell(save, k) {
  if (!PRIZES[k]) return 0;
  const well = counts(save);
  return (well[k] = Math.min(WELL_MAX, Math.floor(wellCount(save, k)) + 1));
}
/**
 * Game k's prize when it is due: PRIZE_AT of it played well, not his yet, and the pocket it goes to open (pocket(id):
 * true when it is; the caller knows which). Else null.
 */
export function prizeDue(save, k, pocket = () => true) {
  const id = PRIZES[k];
  if (!id || (save.unlocked ?? []).includes(id)) return null;
  return wellCount(save, k) >= PRIZE_AT && pocket(id) ? id : null;
}
