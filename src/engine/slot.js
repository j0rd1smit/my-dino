// Which save slot this page plays in. Normally the one and only park (no suffix). A test scenario
// (dev/scenarios.html) plays in a slot of its own, so trying one never touches the child's park:
//   ?try=<id>   loads scenario <id> into the "try" slot (main.js), and the address becomes ?slot=try
//   ?slot=<name> plays on in that slot (a reload keeps the scenario's progress)
// Every storage key of the save and the photos goes through slotKey().
import { pageParams } from './params.js';
const P = pageParams();
// (a scenario always loads into "try", whatever ?slot= says: an empty or odd slot name meant the real park, and the
// scenario replaced it, photos and all: the review of #228. main.js tryScenario() checks it again)
const asked = P.has('try') ? 'try' : P.get('slot');
/** The slot's name, or null for the real park. */
export const SLOT = asked && /^[a-z0-9-]{1,24}$/.test(asked) ? asked : null;
/** A storage key in this page's slot. */
export const slotKey = (key) => (SLOT ? `${key}@${SLOT}` : key);
