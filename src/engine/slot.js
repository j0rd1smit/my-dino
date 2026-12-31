// Which save slot this page plays in. Normally the one and only park (no suffix). A test scenario
// (dev/scenarios.html) plays in a slot of its own, so trying one never touches the child's park:
//   ?try=<id>   loads scenario <id> into the "try" slot (main.js), and the address becomes ?slot=try
//   ?slot=<name> plays on in that slot (a reload keeps the scenario's progress)
// Every storage key of the save and the photos goes through slotKey().
import { pageParams } from './params.js';
const P = pageParams();
// (a scenario always loads into "try", whatever ?slot= says, and any ?slot= is a test slot, never the real park: an empty
// or odd name meant the real park, and a scenario, a transfer link or "start over" there replaced it and deleted his
// photos (#230). A name is lowercased, odd letters become "-", at most 24; an empty one is "try". main.js checks again)
const asked = P.has('try') ? 'try' : P.get('slot');
/** The slot's name, or null for the real park (no ?try=, no ?slot=). */
export const SLOT = asked == null ? null : String(asked).toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 24) || 'try';
/** A storage key in this page's slot. */
export const slotKey = (key) => (SLOT ? `${key}@${SLOT}` : key);
