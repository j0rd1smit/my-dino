// The deploy marks the copy it publishes as live (#218): src/engine/params.js gets LIVE = true, so the test flags do
// nothing on the live site. `node tools/mark-live.mjs _site` (.github/workflows/deploy.yml; tools/sim/params.test.mjs
// runs it on a copy). It fails, and with it the deploy, unless the line is there exactly once.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const f = join(process.argv[2] ?? '_site', 'src/engine/params.js');
const from = 'export const LIVE = false;', to = 'export const LIVE = true;';
const s = readFileSync(f, 'utf8');
if (s.split(from).length !== 2) { console.error(`mark-live: ${f} does not say "${from}" exactly once`); process.exit(1); }
writeFileSync(f, s.replace(from, to));
console.log(`mark-live: ${f} is marked live (the test flags do nothing there)`);
