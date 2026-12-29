// `node --import ./tools/sim/register.mjs file.mjs`: the game's modules load in node (tools/sim/hooks.mjs).
import { register } from 'node:module';
register(new URL('./hooks.mjs', import.meta.url));
