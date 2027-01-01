// His level in each game, as the grown-ups see it (#229: the grown-ups page) and as the owner sets it to try a game at a
// level (#228: dev/scenarios.html, `?try=<id>&lv=jigsaw.8,memory.3`). Not a game: the one place that knows where each
// game keeps his level, how long its ladder is and what a rung of it is, in words a parent understands.
//
// Where the levels live (notes/games/pt3/levels.md): the games alone (who is it, jigsaw, spot the difference, copy the
// song, hide and seek) in save.games.lv[id], the shared level rule's record (dino/skill.js: `lv`, a number, rounds to
// the rung he plays); the games against the dinosaur (memory, tic-tac-toe, connect four) in save.games[id], the
// staircase's record (dino/ladder.js: `lo.lv`). A level is shown as the rung + 1 ("level 1" is the first rung), of the
// whole ladder (the jigsaw on a phone plays at most 5 × 5: its level may be above what the phone deals).
//
//   GAMES                       the games, in the written order (ladder.js GAME_ORDER; each park gets them in its own, #236)
//   levelOf(games, id)          { rung, top, played, won?, lost?, tied? } or null (never played, no level yet); a record
//                               of an older ladder is read as the game would read it (skill.js clean: mapped)
//   setLevel(games, id, rung)   his level at that rung: the next game deals it (a dev tool: the try slot only)
//   applyLevels(save, text)     "jigsaw.8,memory.3" (levels, 1 = the first rung) into a save; the ids it set
//   about(id, rung)             what that rung is, in words (the page's language)
//   name(id)                    the game's name (the page's language)
import * as SK from '../../dino/skill.js';
import { t } from '../../engine/i18n.js';
import { GAME_ORDER, GAME_GIFTS } from '../../ladder.js';
import { MEM_RUNGS } from '../../dino/memory-bot.js';
import { TTT_RUNGS } from '../../dino/ttt-bot.js';
import { C4_RUNGS } from '../../dino/c4-bot.js';
import { LEVELS as WHOIS, SKILL as WHOIS_SKILL } from './whois-deal.js';
import { RUNGS as SPOT } from './spotdiff-pic.js';
import { RUNGS as HIDE } from './hide-spots.js';
import { RUNGS as JIG } from './jigsaw.js';
import { LADDER as SONG, TUNES } from './song.js';
import { SPEC as HIDE_SPEC } from './hide.js';
import { PLUGINS } from './index.js';
import memory from './memory.js';
import ttt from './ttt.js';

const P = { ...PLUGINS, memory, ttt };
const PHONE_SIDE = 4; // a phone plays fewer pieces from here (jigsaw.js choose: a small phone 4 × 4, a large one 5 × 5)
/** Each game: its ladder's rungs (data), whether it is played against the dinosaur, and the shared rule's spec (its version). */
const G = {
  memory: { rungs: MEM_RUNGS, turns: true },
  whois: { rungs: WHOIS, spec: WHOIS_SKILL },
  hide: { rungs: HIDE, spec: HIDE_SPEC },
  ttt: { rungs: TTT_RUNGS, turns: true },
  jigsaw: { rungs: JIG, spec: P.jigsaw.skill },
  spotdiff: { rungs: SPOT, spec: P.spotdiff.skill },
  song: { rungs: SONG, spec: P.song.skill },
  connect4: { rungs: C4_RUNGS, turns: true },
};
export const GAMES = GAME_ORDER.map((g) => GAME_GIFTS[g]);
/** Its entry, for a game's id only (an address can say "__proto__" or "constructor": the review of #228). */
const gameOf = (id) => (typeof id === 'string' && Object.hasOwn(G, id) ? G[id] : null);
export const topOf = (id) => (gameOf(id) ? G[id].rungs.length - 1 : -1);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const obj = (x) => (x && typeof x === 'object' ? x : null);

/**
 * His level in a game: the rung his next game deals (the games alone: skill.js pick on a copy, so days away, a cap for
 * today and the one rung around his last game count, the chance of a try one rung up does not; on the whole ladder, not
 * this screen's), or null if it has none yet (never played, nor set above the first rung). played: his games (null: a
 * record that does not count them, as a transfer link's may not). The turn games: won, lost, tied and left (stopped before
 * the end; one stopped while behind is also a loss, ladder.js end, so they do not add up to a number of games).
 */
export function levelOf(games, id, day = SK.today()) {
  const g = gameOf(id), top = topOf(id);
  if (!g || !obj(games)) return null;
  if (g.turns) {
    if (!obj(games[id])) return null;
    const r = P[id].clean(games[id]), rung = clamp(Math.round(r.lo.lv), 0, top);
    const won = r.won | 0, lost = r.lost | 0, tied = r.tied | 0, left = r.left | 0;
    return won + lost + tied + left || rung ? { rung, top, won, lost, tied, left } : null;
  }
  const raw = obj(obj(games.lv)?.[id]);
  if (!raw) return null;
  const a = SK.clean(raw, 0, g.spec); // (a copy: reading never writes the save)
  const rung = clamp(SK.pick(a, { ...g.spec, top, max: top }, day, () => 1).rung, 0, top), counted = Number.isFinite(raw.n);
  return !counted || a.n || rung ? { rung, top, played: counted ? a.n : null } : null;
}

/** His level set to a rung (the try slot only: a dev tool). The rule's other memories go, so the next game deals exactly it. */
export function setLevel(games, id, rung) {
  const g = gameOf(id);
  if (!g || !obj(games)) return false;
  rung = clamp(Math.round(+rung) || 0, 0, topOf(id));
  if (g.turns) {
    const r = (games[id] = P[id].clean(games[id]));
    r.lo.lv = rung; r.last = null; r.streak = 0;
    return true;
  }
  const lv = (games.lv = obj(games.lv) ?? {});
  const a = SK.fresh(rung);
  a.n = SK.clean(lv[id], 0, g.spec).n; // (his count of games stays)
  if (g.spec?.v > 1) a.v = g.spec.v; // (a rung of this ladder: never mapped again)
  lv[id] = a;
  return true;
}

/** "jigsaw.8,memory.3": levels (1 = the first rung) into the save's records; the ids set. Anything else is skipped. */
export function applyLevels(save, text) {
  const done = [];
  if (!obj(save) || typeof text !== 'string') return done;
  save.games = obj(save.games) ?? {};
  for (const part of text.split(',')) {
    const [id, n] = part.split('.'), lv = Number(n);
    if (!gameOf(id) || !Number.isInteger(lv) || lv < 1) continue;
    if (setLevel(save.games, id, lv - 1)) done.push(id);
  }
  return done;
}

/**
 * The grown-ups page's list (#229): the games the table offers him (all: the lab, a test slot; else the ones he has,
 * Game.gamesOn) and any he has a level in, in the written order (a list to look up: each park gets them in its own, #236), with his level (null: not played yet), its words
 * and his games. Empty: no games yet (the page leaves the section out).
 */
export function forParents(save, all = false) {
  const have = Array.isArray(save?.unlocked) ? save.unlocked : [], games = obj(save?.games) ?? {};
  return GAME_ORDER.map((gift) => {
    const id = GAME_GIFTS[gift], lv = levelOf(games, id);
    return all || have.includes(gift) || lv ? { id, name: name(id), lv, about: lv ? about(id, lv.rung) : '' } : null;
  }).filter(Boolean);
}

/** The game's name, for the grown-ups (the game itself has no words). */
export const name = (id) => t(`lvn_${id}`);

/** What rung r of a game is, in a few words: what he plays, or how the dinosaur plays. */
export function about(id, r) {
  const R = gameOf(id)?.rungs[clamp(Math.round(r) || 0, 0, topOf(id))];
  if (!R) return '';
  const w = [];
  if (id === 'memory') {
    w.push(t('lv_pairs', { n: R.pairs }), t(R.turns ? 'lv_mem_turns' : 'lv_mem_again'));
    w.push(t(R.keep < 0.35 ? 'lv_mem_f0' : R.keep < 0.8 ? 'lv_mem_f1' : R.keep < 0.9 ? 'lv_mem_f2' : R.keep < 0.95 ? 'lv_mem_f3' : 'lv_mem_f4'));
  } else if (id === 'ttt') {
    // (its blocks of his rows and columns, its diagonals and its forks: ttt-bot.js TTT_RUNGS)
    w.push(t(R.perfect ? (R.trap ? 'lv_ttt7' : 'lv_ttt6') : R.block >= 1 ? (R.blockD >= 1 && R.fork >= 1 ? 'lv_ttt5' : 'lv_ttt4') : R.block >= 0.75 ? 'lv_ttt3' : R.block >= 0.55 ? 'lv_ttt2' : R.block >= 0.3 ? 'lv_ttt1' : 'lv_ttt0'));
  } else if (id === 'connect4') {
    // (how it stops his rows, h, and his diagonals, d; from rung 8 it searches: c4-bot.js C4_RUNGS)
    const h = R.block?.h ?? 1, d = R.block?.d ?? 1;
    w.push(R.depth ? t('lv_c4d', { n: R.deep ?? R.depth }) : t(h >= 1 ? (d >= 1 ? 'lv_c45' : 'lv_c44') : h >= 0.75 ? 'lv_c43' : h >= 0.35 ? 'lv_c42' : h > 0 ? 'lv_c41' : 'lv_c40'));
  } else if (id === 'whois') {
    const k = (R.near | 0) + (R.close | 0);
    w.push(t('lv_pics', { n: R.n }));
    if (k) w.push(k === 1 ? t('lv_alike1') : t('lv_alikes', { n: k }));
  } else if (id === 'jigsaw') {
    w.push(t('lv_pieces', { n: R.side * R.side }) + (R.side > PHONE_SIDE ? ' ' + t('lv_phone') : ''));
    w.push(t(!R.knobs ? 'lv_jig_square' : !R.lines ? 'lv_jig_empty' : R.ghost >= 0.3 ? 'lv_jig_ghost' : R.ghost > 0 ? 'lv_jig_faint' : 'lv_jig_lines'));
  } else if (id === 'spotdiff') {
    w.push(t('lv_diffs', { n: R.n }));
    if (R.small > 0) w.push(t('lv_small'));
  } else if (id === 'song') {
    w.push(t('lv_song', { s: R.stones, n: R.first, m: R.first + TUNES - 1 })); // (a game is three tunes, each a note longer)
    if (R.gap < 0.55) w.push(t('lv_fast'));
    if (R.listen) w.push(t('lv_listen'));
  } else if (id === 'hide') {
    w.push(t('lv_show', { n: Math.round(R.show * 100) }));
    if (R.spots >= 12) w.push(t('lv_spots'));
    if (R.back) w.push(t('lv_back'));
  }
  const s = w.join(', ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
