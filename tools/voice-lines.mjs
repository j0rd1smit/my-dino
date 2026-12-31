// Every line the game can say out loud, per language: the list the recorded voice clips are made from
// (tools/make-voice.mjs) and checked against (npm run check, and tools/smoke-voice.mjs in the full suite).
//
// It mirrors each caller of `speech.say()`. A new caller, or a new kind of line, must be added here too: then
// `node tools/make-voice.mjs` records it. Missing one is not an error in the game (that line falls back to the
// device's own voice), and the full smoke test (tools/smoke-voice.mjs) catches it: it records every text the game
// said while it played and fails on one without a clip.
//
//   game.js        announce(): the name, or "It is a …!" for a new one; select(): the name; speakFact(): "Name. Fact.";
//                  callHere(): "…, come here!"; the grow show: growing, grew_kid, grew_big; who_gets; cheese
//   hud.js         the album: "Name. Fact.", the name alone for one not met yet (#146); the call from the areas: come_here;
//                  the speaker on a sight's banner
//   wishes.js      likes          actor.js   not_eat
//   visit.js       trick_<kind>, brush, clean, the counting n1 … n10 (catch)
//   lookout.js     a far sight: "Sight." the first time with its fact, "Sight. Fact.", then the name alone
import { setLang, t, dinoText, textKeys } from '../src/engine/i18n.js';
import { SPECIES_IDS } from '../src/dino/species.js';
import { TRICKS } from '../src/dino/tricks.js';

/**
 * [{ id, text, shown }] for one language. `text` is what the game passes to say(); `shown` is the same line with the
 * names as written (a species' `say` is a respelling for device voices), which is what a listener should hear.
 * `id` is the same in every language, so a line can be found in the other one.
 */
export function spokenLines(lang) {
  setLang(lang);
  const out = [];
  let shown = (s) => s;
  const add = (id, text) => out.push({ id, text, shown: shown(text) });
  for (const sp of SPECIES_IDS) {
    const d = dinoText(sp), name = d.say;
    shown = (s) => s.split(d.say).join(d.name);
    add(`name.${sp}`, name);
    add(`new_dino.${sp}`, t('new_dino', { name }));
    d.facts.forEach((f, i) => add(`fact.${sp}.${i}`, `${name}. ${f}`));
    for (const k of ['come_here', 'growing', 'grew_kid', 'grew_big', 'likes', 'not_eat']) add(`${k}.${sp}`, t(k, { name }));
  }
  shown = (s) => s;
  for (const k of ['who_gets', 'cheese', 'brush', 'clean', 'your_turn', 'go_again']) add(k, t(k));
  for (const k of TRICKS) add(`trick_${k}`, t('trick_' + k));
  for (let n = 1; n <= 10; n++) add(`n${n}`, t('n' + n));
  for (const key of textKeys().filter((k) => k.startsWith('sightfact_'))) {
    const id = key.slice('sightfact_'.length), name = t('sight_' + id);
    add(`sight.${id}`, name);
    add(`sightfact.${id}`, `${name}. ${t(key)}`);
  }
  setLang('en');
  return out;
}
