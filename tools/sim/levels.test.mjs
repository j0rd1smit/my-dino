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
    if (dealt !== r || read?.rung !== r || (turns.includes(id) ? read.won + read.lost + read.left !== 7 : read.played !== 9)) bad.push([id, r, dealt, read]);
  }
  check('a level set for any game at any rung is the rung that game deals next (no explore, no old cap, quit or last rung in the way; his count of games stays), and the grown-ups page reads it back', !bad.length, { bad: bad.slice(0, 6) });
}

// 3. records as saves hold them
{
  const old = { lv: 5.2, sd: 0.6, n: 7, last: 5 }; // (a jigsaw level of the first ladder: rung 5 there is rung 9 here)
  const games = { lv: { jigsaw: old, song: { lv: 0, n: 0 }, whois: { lv: 0.2, n: 3, v: 2 } }, memory: { v: 2, lo: { lv: 3.4, step: 1, dir: 1, wins: 0 }, won: 4, lost: 2, tied: 1, left: 1 }, ttt: { v: 2, lo: { lv: 0, step: 2, dir: 0, wins: 0 }, won: 0, lost: 0, tied: 0, left: 0 } };
  const j = L.levelOf(games, 'jigsaw'), want = Math.round(SK.clean(old, 0, P.jigsaw.skill).lv), m = L.levelOf(games, 'memory');
  // (a month away: the next game finds his level a rung lower, skill.js decay, and the page says so; a record a transfer link
  // brought without its count of games is shown, without a count; reading changes nothing)
  const away = { lv: { spotdiff: { lv: 5.3, sd: 0.4, n: 4, day: SK.today() - 30, v: 2 }, song: { lv: 0.2, v: 2 } } }, before = JSON.stringify(away);
  // (and the one rung around his last game: a level of 6.6 after a game at rung 5 deals 6, not 7; the second review)
  const nearRec = { lv: { song: { lv: 6.6, sd: 0.5, n: 5, last: 5, day: SK.today(), v: 2 } } }, near = L.levelOf(nearRec, 'song');
  const nearDealt = SK.pick(SK.clean(nearRec.lv.song, 0, P.song.skill), P.song.skill, SK.today(), () => 1).rung;
  const sAway = L.levelOf(away, 'spotdiff'), a2 = SK.clean(away.lv.spotdiff, 0, P.spotdiff.skill), dealt = SK.pick(a2, P.spotdiff.skill, SK.today(), () => 1).rung, moved = L.levelOf(away, 'song');
  check('a record of an older ladder reads as the game reads it (the jigsaw\'s first-ladder 5 is rung 9 now), and one left for a month, or near his last game, as the next game deals it; a game never played has no level; one a transfer brought without its count shows; a turn game counts his games, won, lost, drawn and stopped early',
    sAway?.rung === 4 && dealt === 4 && moved?.rung === 0 && moved.played === null && JSON.stringify(away) === before && m.left === 1 && near?.rung === 6 && nearDealt === 6
      && j?.rung === want && want === 9 && j.played === 7 && L.levelOf(games, 'song') === null && L.levelOf(games, 'ttt') === null && L.levelOf(games, 'connect4') === null
      && L.levelOf(games, 'whois')?.rung === 0 && L.levelOf(games, 'whois').played === 3 && m?.rung === 3 && m.won === 4 && m.lost === 2 && m.tied === 1
      && L.levelOf(null, 'jigsaw') === null && L.levelOf({ lv: { jigsaw: 'x' } }, 'jigsaw') === null && L.levelOf(games, 'nope') === null,
    { j, want, m, sAway, dealt, moved, near, nearDealt });
}

// 4. the pickers' text in a try link
{
  const s = { unlocked: [], games: { lv: { song: { lv: 4, n: 2, v: 2 } } } };
  const set = L.applyLevels(s, 'jigsaw.8,memory.3,bogus.2,__proto__.1,constructor.2,toString.1,hasOwnProperty.3,song.x,whois.0,spotdiff.99,hide.1');
  check('the pickers\' "jigsaw.8,memory.3" sets those levels (1 is the first rung; above the top is the top); anything else is skipped (a hand-typed "__proto__.1" too, without a throw) and the rest of the save stays',
    set.join() === 'jigsaw,memory,spotdiff,hide' && L.levelOf(s.games, 'jigsaw').rung === 7 && L.levelOf(s.games, 'memory').rung === 2 && L.levelOf(s.games, 'spotdiff').rung === L.topOf('spotdiff')
      && s.games.lv.hide.lv === 0 && s.games.lv.song.lv === 4 && !s.games.lv.whois && L.levelOf(s.games, '__proto__') === null && L.about('constructor', 1) === '' && L.topOf('toString') === -1 && ({}).lv === undefined && L.applyLevels(null, 'jigsaw.2').length === 0 && L.applyLevels({}, undefined).length === 0,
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
  // (true to the rung data, the review of #229: tic-tac-toe's rung 6 misses diagonals and half its forks, rung 7 none;
  // connect four's rung 7 misses one diagonal four in ten; a song game is three tunes, each a note longer; a phone's
  // jigsaw ends at 25 pieces)
  const A = (id, r) => L.about(id, r);
  const truth = { ttt67: A('ttt', 6) !== A('ttt', 7) && /almost/.test(A('ttt', 6)) && /every line and makes forks/.test(A('ttt', 7)),
    c4: /almost every/.test(A('connect4', 7)) && /tower/.test(A('connect4', 0)) && /rarely/.test(A('connect4', 1)), song: /tunes of 2 to 4 notes/.test(A('song', 0)),
    jig: /36 pieces \(fewer on a phone\)/.test(A('jigsaw', 11)) && /25 pieces \(fewer/.test(A('jigsaw', 10)) && !/phone/.test(A('jigsaw', 8)) };
  if (!Object.values(truth).every(Boolean)) bad.push(['truth', truth, A('ttt', 6), A('connect4', 7), A('song', 0), A('jigsaw', 11)]);
  check('every rung of every game has its words for the grown-ups, in English and Dutch (numbers filled in, the first rung not the same as the top), true to the rung data', !bad.length,
    { bad: bad.slice(0, 6), jigsaw8: L.about('jigsaw', 8), memory0: L.about('memory', 0), c4top: L.about('connect4', 12) });
}

// 6. the grown-ups page: the games he has, his level as a bar
{
  const lab0 = G.labOn('games'); G.labOn = (k) => k === 'games'; // (the "games" scenario in its test slot: the lab, every game on the table; this harness has no slot)
  const lab = !lab0 && G.labOn('games');
  L.applyLevels(G.save, 'jigsaw.8,memory.3,ttt.1');
  G.save.games.memory.won = 2; G.save.games.memory.lost = 1; G.save.games.ttt.lost = 1;
  // (and one game of connect four he stopped while behind, as the game records it: stopped early and a loss, ladder.js end)
  G.save.games.connect4 = LAD.ladder('connect4').end(LAD.clean(undefined), { r: -1, left: true }, 0, 0);
  const rows = async () => {
    G.hud.openParents();
    await import('../../src/scenes/games/levels.js'); await new Promise((r) => setTimeout(r, 0)); await new Promise((r) => setTimeout(r, 0));
    return [...G.hud.overlay.querySelectorAll('.levels .lvrow')].map((x) => ({ id: x.dataset.game, of: x.querySelector('.lvof')?.textContent, bar: x.querySelector('.lvbar i')?.style.width ?? null, note: x.querySelector('.note')?.textContent ?? null }));
  };
  const en = await rows();
  const jig = en.find((x) => x.id === 'jigsaw'), mem = en.find((x) => x.id === 'memory'), song = en.find((x) => x.id === 'song'), ttt = en.find((x) => x.id === 'ttt'), c4 = en.find((x) => x.id === 'connect4');
  G.hud.closeOverlay();
  G.save.settings.lang = 'nl'; G.applySettings();
  const nl = await rows();
  G.hud.closeOverlay();
  G.save.settings.lang = 'en'; G.applySettings();
  check('the grown-ups page lists every game on his table (the lab: all of them), in order, with his level: "Level 8 of 15", a bar 8/15 full, what that level is, his games; a game not played yet says so (and in Dutch)',
    lab && en.map((x) => x.id).join() === L.GAMES.join() && jig?.of === 'Level 8 of 15' && Math.abs(parseFloat(jig.bar) - 800 / 15) < 0.01 && jig.note === L.about('jigsaw', 7) + '.'
      && mem?.of === 'Level 3 of 14' && /\. Won 2, lost 1, drawn 0\.$|\. won 2, lost 1, drawn 0\.$/.test(mem.note) && /\. won 0, lost 1, drawn 0\.$/.test(ttt?.note) && /\. won 0, lost 1, drawn 0, stopped early 1\.$/.test(c4?.note)
      && !/games?:/.test(mem.note + ttt.note + c4.note)
      && song?.of === 'Not played yet' && song.bar === null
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

// 8. a try link never lands in his own park (the review of #228): a page with ?try= plays in the try slot whatever its
//    ?slot= says (an empty or odd one was the real park: the scenario replaced it, photos and all); main.js asks again
{
  const at = (q, n) => { history.replaceState(null, '', '/' + q); return import(`../../src/engine/slot.js?case${n}`).then((m) => m.SLOT); };
  const got = {};
  let n = 0;
  for (const q of ['?try=games&slot=', '?try=games&slot=Test', '?try=games&slot=my_park', '?try=games&slot=other', '?try=games', '?slot=', '?slot=try', '?slot=Try', '?slot=my_park', '?slot=Bad', '']) got[q || '(none)'] = await at(q, ++n);
  history.replaceState(null, '', '/'); // (the page the last game was made on: the globals are its window's)
  const main = (await import('node:fs')).readFileSync(new URL('../../src/main.js', import.meta.url), 'utf8');
  check('a try link always plays in the try slot (an empty, odd or other ?slot= too); any ?slot= is a test slot (lowercased, odd letters as "-", empty: try), never his own park; only no try and no slot is his park; main.js\'s tryScenario has its own guard (read from its source)',
    ['?try=games&slot=', '?try=games&slot=Test', '?try=games&slot=my_park', '?try=games&slot=other', '?try=games'].every((q) => got[q] === 'try') && got['?slot='] === 'try' && got['?slot=try'] === 'try'
      && got['?slot=Try'] === 'try' && got['?slot=my_park'] === 'my-park' && got['?slot=Bad'] === 'bad' && got['(none)'] === null
      && /if \(SLOT !== 'try'\) \{[^}]*return; \}/.test(main) && main.indexOf("SLOT !== 'try'") < main.indexOf('storeSave(s, { replace: true })'),
    got);
}

// 9. a park with no games: no section
{
  const H2 = await makeGame({});
  H2.G.hud.openParents();
  await new Promise((r) => setTimeout(r, 0)); await new Promise((r) => setTimeout(r, 0));
  const box = H2.G.hud.overlay.querySelector('.levels');
  check('a park without games: the grown-ups page has no games section (nothing to show yet)', !!box && box.children.length === 0 && !H2.G.save.unlocked.some((u) => GAME_ORDER.includes(u)), { kids: box?.children.length, unlocked: H2.G.save.unlocked });
}
