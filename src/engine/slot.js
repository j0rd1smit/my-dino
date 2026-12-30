// Which save slot this page plays in. Normally the one and only park (no suffix). A test scenario
// (dev/scenarios.html) plays in a slot of its own, so trying one never touches the child's park:
//   ?try=<id>   loads scenario <id> into the "try" slot (main.js), and the address becomes ?slot=try
//   ?slot=<name> plays on in that slot (a reload keeps the scenario's progress)
// Every storage key of the save and the photos goes through slotKey().
import { pageParams } from './params.js';
const P = pageParams();
const asked = P.get('slot') ?? (P.has('try') ? 'try' : null);
/** The slot's name, or null for the real park. */
export const SLOT = asked && /^[a-z0-9-]{1,24}$/.test(asked) ? asked : null;
/** A storage key in this page's slot. */
export const slotKey = (key) => (SLOT ? `${key}@${SLOT}` : key);
