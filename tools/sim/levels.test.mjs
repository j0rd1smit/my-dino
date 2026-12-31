// His level in each game for the grown-ups (#229) and the owner's level pickers (#228): scenes/games/levels.js. Where
// each game keeps his level, how long its ladder is and what a rung is; a level set there is the rung the game deals
// next; an old record reads as the game reads it; the grown-ups page lists the games he has, with his level as a bar.
import { check } from './t.mjs';
import { makeGame, hushConsole } from './lib-story.mjs';

hushConsole();
const H = await makeGame({ scenario: 'games' });
const G = H.G;
const L = await import('../../src/scenes/games/levels.js');
const SK = await import('../../src/dino/skill.js');
const LAD = await import('../../src/dino/ladder.js');
const I = await import('../../src/engine/i18n.js');
const { PLUGINS } = await import('../../src/scenes/games/index.js');
const { SPEC: HIDE } = await import('../../src/scenes/games/hide.js');
const { MAX_LEVEL } = await import('../../src/scenes/games/whois-deal.js');
const { RUNGS: JIG } = await import('../../src/scenes/games/jigsaw.js');
const { GAME_ORDER, GAME_GIFTS } = await import('../../src/ladder.js');
const P = { ...PLUGINS, memory: (await import('../../src/scenes/games/memory.js')).default, ttt: (await import('../../src/scenes/games/ttt.js')).default };
const solo = ['whois', 'jigsaw', 'spotdiff', 'song', 'hide'], turns = ['memory', 'ttt', 'connect4'];
const specOf = (id) => (id === 'hide' ? HIDE : P[id].skill);

// 1. every game, its ladder as the game has it
{
  const own = { whois: MAX_LEVEL, jigsaw: JIG.length - 1, spotdiff: P.spotdiff.skill.top, song: P.song.skill.top, hide: HIDE.top, ...LAD.TOPS };
  const tops = Object.fromEntries(L.GAMES.map((id) => [id, L.topOf(id)]));
  check('every game is listed, in the order he gets them, with its whole ladder as the game itself has it (who is it, jigsaw, spot the difference, the song, hide and seek, memory, tic-tac-toe, connect four)',
    L.GAMES.join() === GAME_ORDER.map((g) => GAME_GIFTS[g]).join() && L.GAMES.length === 8 && L.GAMES.every((id) => tops[id] === own[id] && tops[id] >= 9),
    { tops, own });
}

// 2. a level set is the rung the game deals next (the table: skill.js clean then pick; hide.js the same; the turn games: ladder.js rung)
{
  const bad = [];
  for (const id of L.GAMES) for (let r = 0; r <= L.topOf(id); r++) {
    // (a record with a history in the way: his last rung, a cap for today, a quit rung, an explore pending; a turn game's streak)
    const games = turns.includes(id) ? { [id]: { v: 2, lo: { lv: 5, step: 1, dir: -1, wins: 0 }, last: 5, streak: 3, won: 2, lost: 4, tied: 0, left: 1 } }
      : { lv: { [id]: { lv: 3.4, sd: 0.5, n: 9, ys: [0.3, 0.3], last: 1, cap: 1, capDay: SK.today(), quit: 2, run: 2, fall: false, ...(specOf(id).v > 1 ? { v: specOf(id).v } : {}) } } };
    if (!L.setLevel(games, id, r)) { bad.push([id, r, 'not set']); continue; }
    let dealt;
    if (turns.includes(id)) dealt = LAD.rung(P[id].clean(games[id]), LAD.TOPS[id]);
    else { const a = SK.clean(games.lv[id], 0, specOf(id)); dealt = SK.pick(a, specOf(id), SK.today(), () => 0).rung; }
    const read = L.levelOf(games, id); // (the first rung with no game played: "not played yet")
    if (dealt !== r || read?.rung !== r || read.played !== (turns.includes(id) ? 7 : 9)) bad.push([id, r, dealt, read]);
  }
  check('a level set for any game at any rung is the rung that game deals next (no explore, no old cap, quit or last rung in the way; his count of games stays), and the grown-ups page reads it back', !bad.length, { bad: bad.slice(0, 6) });
}

// 3. records as saves hold them
{
  const old = { lv: 5.2, sd: 0.6, n: 7, last: 5 }; // (a jigsaw level of the first ladder: rung 5 there is rung 9 here)
  const games = { lv: { jigsaw: old, song: { lv: 0, n: 0 }, whois: { lv: 0.2, n: 3, v: 2 } }, memory: { v: 2, lo: { lv: 3.4, step: 1, dir: 1, wins: 0 }, won: 4, lost: 2, tied: 1, left: 1 }, ttt: { v: 2, lo: { lv: 0, step: 2, dir: 0, wins: 0 }, won: 0, lost: 0, tied: 0, left: 0 } };
  const j = L.levelOf(games, 'jigsaw'), want = Math.round(SK.clean(old, 0, P.jigsaw.skill).lv), m = L.levelOf(games, 'memory');
  check('a record of an older ladder reads as the game reads it (the jigsaw\'s first-ladder 5 is rung 9 now); a game never played has no level; a turn game counts his games, won, lost and drawn',
    j?.rung === want && want === 9 && j.played === 7 && L.levelOf(games, 'song') === null && L.levelOf(games, 'ttt') === null && L.levelOf(games, 'connect4') === null
      && L.levelOf(games, 'whois')?.rung === 0 && L.levelOf(games, 'whois').played === 3 && m?.rung === 3 && m.played === 8 && m.won === 4 && m.lost === 2 && m.tied === 1
      && L.levelOf(null, 'jigsaw') === null && L.levelOf({ lv: { jigsaw: 'x' } }, 'jigsaw') === null && L.levelOf(games, 'nope') === null,
    { j, want, m });
}

// 4. the pickers' text in a try link
{
  const s = { unlocked: [], games: { lv: { song: { lv: 4, n: 2, v: 2 } } } };
  const set = L.applyLevels(s, 'jigsaw.8,memory.3,bogus.2,song.x,whois.0,spotdiff.99,hide.1');
  check('the pickers\' "jigsaw.8,memory.3" sets those levels (1 is the first rung; above the top is the top); anything else is skipped and the rest of the save stays',
    set.join() === 'jigsaw,memory,spotdiff,hide' && L.levelOf(s.games, 'jigsaw').rung === 7 && L.levelOf(s.games, 'memory').rung === 2 && L.levelOf(s.games, 'spotdiff').rung === L.topOf('spotdiff')
      && s.games.lv.hide.lv === 0 && s.games.lv.song.lv === 4 && !s.games.lv.whois && L.applyLevels(null, 'jigsaw.2').length === 0 && L.applyLevels({}, undefined).length === 0,
    { set, games: s.games });
}

// 5. every rung in words, in both languages
{
  const bad = [];
  for (const lang of ['en', 'nl']) {
    I.setLang(lang);
    for (const id of L.GAMES) {
      const all = [];
      if (!L.name(id) || L.name(id).startsWith('lvn_')) bad.push([lang, id, 'name']);
      for (let r = 0; r <= L.topOf(id); r++) { const w = L.about(id, r); all.push(w); if (!w || /[{}]|lv_|undefined|NaN/.test(w) || w[0] !== w[0].toUpperCase()) bad.push([lang, id, r, w]); }
      if (all[0] === all.at(-1)) bad.push([lang, id, 'first = top']);
    }
  }
  I.setLang('en');
  check('every rung of every game has its words for the grown-ups, in English and Dutch (numbers filled in, the first rung not the same as the top)', !bad.length,
    { bad: bad.slice(0, 6), jigsaw8: L.about('jigsaw', 8), memory0: L.about('memory', 0), c4top: L.about('connect4', 12) });
}

// 6. the grown-ups page: the games he has, his level as a bar
{
  const lab0 = G.labOn('games'); G.labOn = (k) => k === 'games'; // (the "games" scenario in its test slot: the lab, every game on the table; this harness has no slot)
  const lab = !lab0 && G.labOn('games');
  L.applyLevels(G.save, 'jigsaw.8,memory.3');
  G.save.games.memory.won = 2; G.save.games.memory.lost = 1;
  const rows = async () => {
    G.hud.openParents();
    await import('../../src/scenes/games/levels.js'); await new Promise((r) => setTimeout(r, 0)); await new Promise((r) => setTimeout(r, 0));
    return [...G.hud.overlay.querySelectorAll('.levels .lvrow')].map((x) => ({ id: x.dataset.game, of: x.querySelector('.lvof')?.textContent, bar: x.querySelector('.lvbar i')?.style.width ?? null, note: x.querySelector('.note')?.textContent ?? null }));
  };
  const en = await rows();
  const jig = en.find((x) => x.id === 'jigsaw'), mem = en.find((x) => x.id === 'memory'), song = en.find((x) => x.id === 'song');
  G.hud.closeOverlay();
  G.save.settings.lang = 'nl'; G.applySettings();
  const nl = await rows();
  G.hud.closeOverlay();
  G.save.settings.lang = 'en'; G.applySettings();
  check('the grown-ups page lists every game on his table (the lab: all of them), in order, with his level: "Level 8 of 15", a bar 8/15 full, what that level is, his games; a game not played yet says so (and in Dutch)',
    lab && en.map((x) => x.id).join() === L.GAMES.join() && jig?.of === 'Level 8 of 15' && Math.abs(parseFloat(jig.bar) - 800 / 15) < 0.01 && jig.note === L.about('jigsaw', 7) + '.'
      && mem?.of === 'Level 3 of 14' && /won 2, lost 1, drawn 0/.test(mem.note) && song?.of === 'Not played yet' && song.bar === null
      && nl.find((x) => x.id === 'jigsaw')?.of === 'Niveau 8 van 15',
    { en: en.map((x) => `${x.id}: ${x.of} | ${x.bar} | ${x.note}`), nl: nl.slice(0, 2) });
}

// 7. his own park: the games he has (and any he has a level in), none before the first
{
  const H3 = await makeGame({ scenario: 'his-park' });
  const have = H3.G.save.unlocked.filter((u) => GAME_ORDER.includes(u)).map((g) => GAME_GIFTS[g]);
  const ids = (s, all) => L.forParents(s, all).map((x) => x.id).join();
  const s2 = JSON.parse(JSON.stringify(H3.G.save)); L.applyLevels(s2, 'song.4');
  check('his own park: the page lists the games he has (who is it, memory, hide and seek here), and one he has a level in; never one he has not got',
    !H3.G.labOn('games') && have.length === 3 && ids(H3.G.save, false) === L.GAMES.filter((id) => have.includes(id)).join() && ids(s2, false) === L.GAMES.filter((id) => have.includes(id) || id === 'song').join()
      && L.forParents({ unlocked: [], games: {} }).length === 0 && L.forParents(null).length === 0,
    { have, list: ids(H3.G.save, false), s2: ids(s2, false) });
}

// 8. a park with no games: no section
{
  const H2 = await makeGame({});
  H2.G.hud.openParents();
  await new Promise((r) => setTimeout(r, 0)); await new Promise((r) => setTimeout(r, 0));
  const box = H2.G.hud.overlay.querySelector('.levels');
  check('a park without games: the grown-ups page has no games section (nothing to show yet)', !!box && box.children.length === 0 && !H2.G.save.unlocked.some((u) => GAME_ORDER.includes(u)), { kids: box?.children.length, unlocked: H2.G.save.unlocked });
}
