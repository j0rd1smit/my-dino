// Smoke steps for the recorded voice (#140): every line the game says has its clip, and the clips play the way they
// should. Part of the full suite (tools/smoke.mjs records what its main park says with recordSaid and calls runVoice
// at the end); it runs alone too, in a park of its own (dev/scenarios.json "play-together"):
//   node tools/smoke-voice.mjs            (BASE=http://localhost:8137 for another server)
//   VOICE_TRY=1 node tools/smoke-voice.mjs   also a language whose voice is only a try-out (make-voice.mjs --try)
// - Recorded: every text speech.say() is given while the suite's park plays, and here: the name and a fact, the album,
//   a close-up with a trick and the catch counting, the binoculars. Each must be a line of tools/voice-lines.mjs, and
//   that line must have its clip in every language with a chosen voice (a line said in English is looked up in Dutch
//   by its id). A language without a chosen voice is reported, not failed: the game uses the device voice there.
// - A clip plays through the game's audio context (not the device voice); a new line stops the one playing; the voice
//   switch or the sound switch off: nothing plays. Clip loading is real time (fetch and decode), so those few waits
//   are on the wall clock, each with its reason.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { spokenLines } from './voice-lines.mjs';
import { voiceKey } from '../src/engine/speech.js';
import { gameWait, advance } from './smoke-lib.mjs';

const VOICES = JSON.parse(readFileSync(new URL('../assets/voice/voices.json', import.meta.url), 'utf8'));
const manifest = (lang) => { try { return JSON.parse(readFileSync(new URL(`../assets/voice/${lang}/manifest.json`, import.meta.url), 'utf8')); } catch { return null; } };

/** The languages whose clips are checked: { lang: manifest } (a chosen voice; with VOICE_TRY=1 a try-out voice too). */
function voiced() {
  const out = {}, notes = [];
  for (const [lang, c] of Object.entries(VOICES)) {
    if (!c || typeof c !== 'object') continue;
    const model = c.model ?? (process.env.VOICE_TRY === '1' ? c.try : null), m = manifest(lang);
    if (!model) notes.push(`${lang}: no voice chosen yet (the device voice speaks)`);
    else if (m?.model === model) out[lang] = m;
    else out[lang] = { clips: {}, model, missing: true };
  }
  return { langs: out, notes };
}

/** Records every text the game's speech is asked to say into `list` ([lang, text]), across reloads. */
export async function recordSaid(page, list) {
  await page.exposeFunction('__voiceSaid', (lang, text) => { list.push([lang, text]); });
  await page.addInitScript(() => {
    const i = setInterval(() => {
      const S = window.game?.speech;
      if (!S || S.__rec) return;
      S.__rec = true; clearInterval(i);
      const say = S.say.bind(S);
      S.say = (text, o) => { if (text) window.__voiceSaid(S.lang, String(text)); return say(text, o); };
    }, 20);
  });
}

/** For each recorded line: is it a known line, and does it have its clip in every voiced language? */
function coverage(said) {
  const { langs, notes } = voiced(), lines = {}, unknown = new Set(), missing = {};
  const byKey = (lang) => (lines[lang] ??= new Map(spokenLines(lang).map((l) => [voiceKey(l.text), l.id])));
  const byId = (lang) => (lines['id:' + lang] ??= new Map(spokenLines(lang).map((l) => [l.id, voiceKey(l.text)])));
  const ids = new Set();
  for (const [lang, text] of said) {
    const id = byKey(lang).get(voiceKey(text));
    if (!id) unknown.add(`${lang}: "${text}"`); else ids.add(id);
  }
  for (const [lang, m] of Object.entries(langs)) {
    missing[lang] = [...ids].filter((id) => !m.clips[byId(lang).get(id)]).map((id) => byId(lang).get(id));
  }
  return { unknown: [...unknown], missing, langs: Object.keys(langs), notes, said: new Set(said.map(([l, t]) => l + t)).size, ids: ids.size };
}

/** Opens its own page in `browser`, runs the steps, closes it; `said`: what the suite's main park said (recordSaid). */
export async function runVoice({ browser, base, check, said = [] }) {
  const T0 = Date.now();
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const page = await ctx.newPage();
  const errs = [], here = [];
  page.on('pageerror', (e) => errs.push(`${e.message} (${(e.stack ?? '').split('\n').slice(1, 3).map((l) => l.trim()).join(' < ')})`));
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text()); });
  if (+process.env.CPU > 1) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  await recordSaid(page, here);
  const state = (js) => page.evaluate(js);
  const until = (js, ms = 30000) => gameWait(page, js, ms, 50).then(() => true, () => false);
  // a clip (or a manifest) being fetched and decoded: real time, so waited for on the wall clock while the game plays at its
  // frame pace. A wait in game time steps the game in long runs that keep the page's thread busy: the clip then missed its
  // 2.5 s (speech.js LATE) and the device voice said the line, and the 40 game seconds spent waiting for a clip that never
  // came closed the album by itself (20 s untouched) before its card was read (#160)
  const loaded = (js, ms) => page.waitForFunction(js, null, { timeout: ms, polling: 50 }).then(() => true, () => false);
  await page.goto(base + `/?try=play-together&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&fast=8&still=0&nosw=1${process.env.VOICE_TRY === '1' ? '&voice=try' : ''}`, { waitUntil: 'load' });
  await until('window.game && game.started && game.actors.length === 3 && game.mode === "play"', 60000);
  await state(`(game.save.settings.ouch = false, game.save.settings.lang = 'en', game.applySettings(), game.wishes.off = true, game.wishes.list.forEach((w) => game.wishes._end(w, false, true)), game._checkMeter = () => {}, game.save.playT = -1e9,
    window.__speak = 0, speechSynthesis.speak = ((f) => (u) => { window.__speak++; return f.call(speechSynthesis, u); })(speechSynthesis.speak), 1)`);
  const voicedEn = !!voiced().langs.en;
  await loaded('!!game.speech.rec.en', 10000);
  // every clip of the language in memory first, as the published game has them soon after it starts (speech.warm fetches
  // them in the background once its service worker is there; this page has none, ?nosw=1). Fetched on first use, on a
  // loaded runner a clip came later than the 2.5 s it may be late (speech.js LATE) and the device voice took the line
  // (#160). The checks are about which clip plays and how, not about the network
  const fetchAll = (lang) => state(`(() => { const S = game.speech, r = S.rec.${lang}; return Promise.all([...new Set(Object.values(r.clips))].map((h) => S._fetch(r.base + h + '.mp3'))).then((b) => b.length, (e) => String(e)); })()`);
  const fetchedEn = await fetchAll('en');
  // a line was said and its clip started, through the audio context (the clip's own length, not the device voice)
  const plays = async (js, ms = 5000) => {
    const n0 = await state('game.speech.played');
    await state(js);
    const ok = await loaded(`game.speech.played > ${n0}`, ms); // (fetch and decode: real time)
    return { ok, said: here.at(-1)?.[1], dur: await state('+(game.speech.src?.buffer?.duration ?? 0).toFixed(2)'), device: await state('window.__speak') };
  };

  // a clip plays
  const fact = await plays('game.speakFact(game.actors[0])');
  check('recorded voice (#140): a dinosaur\'s name and fact play as a clip through the game\'s audio context, not the device voice',
    fact.ok && fact.dur > 1 && fact.device === 0 && voicedEn, JSON.stringify({ ...fact, voicedEn, fetchedEn }));

  // a new line stops the clip that is playing
  await state('(() => { const s = window.__s1 = game.speech.src; if (!s) return 0; const st = s.stop.bind(s); s.stop = (...a) => { s.__stopped = true; return st(...a); }; return 1; })()');
  const next = await plays('game.announce(game.actors[1])');
  check('…a new line stops the one that is playing, at once', next.ok && await state('!!window.__s1?.__stopped && game.speech.src !== window.__s1'), JSON.stringify(next));

  // the voice switch, and the sound switch: nothing plays (and a line that was playing stops)
  const quiet = async (setting) => {
    await state(`(game.speech.say(${JSON.stringify(here.at(-1)?.[1] ?? 'x')}), 1)`);
    await loaded('!!game.speech.src', 3000); // (a clip playing, to be stopped by the switch: real time)
    const n0 = await state('game.speech.played'), d0 = await state('window.__speak');
    await state(`(game.save.settings.${setting} = false, game.applySettings(), window.__srcOff = game.speech.src, game.speakFact(game.actors[0]), game.announce(game.actors[2]), 1)`);
    await page.waitForTimeout(800); // (long enough for a cached clip to have started, had it been allowed to: nothing to wait for)
    const r = { played: await state('game.speech.played') - n0, device: await state('window.__speak') - d0, src: await state('!!window.__srcOff') };
    await state(`(game.save.settings.${setting} = true, game.applySettings(), 1)`);
    return r;
  };
  const off = await quiet('voice'), mute = await quiet('sound');
  check('…the voice switch off: nothing is said (the line that was playing stops); the sound switch off: the same',
    !off.played && !off.device && !off.src && !mute.played && !mute.device && !mute.src, JSON.stringify({ off, mute }));

  // the album: a tap on a card says the name and a fact
  await state('(game.hud.openAlbum(), 1)');
  // (the album draws its pictures one per frame, each a render of its own: in software WebGL under load about a second each,
  // and a clip fetched meanwhile waits behind them past its 2.5 s. A child's album on a tablet draws them in a blink)
  await until('document.querySelectorAll(".overlay .card").length > 0 && [...document.querySelectorAll(".overlay .card .pic")].every((p) => p.firstChild)', 60000);
  const album = await plays('document.querySelector(".overlay .card.have").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })), document.querySelector(".overlay .card.have").dispatchEvent(new PointerEvent("pointerup", { bubbles: true })), 1');
  // …a tap on one not met yet (#146: it only wobbled): its egg wiggles and its name is said (the recorded name line), and its
  // picture stays the shadow it was
  const card = '(document.querySelector(".overlay .card.unknown"))';
  const before = await state(`(() => { const c = ${card}; return { sp: c.dataset.sp, egg: c.querySelector(".egg").getAnimations().length, pic: c.querySelector(".pic canvas").toDataURL() }; })()`);
  const unmet = await plays(`(() => { const c = ${card}; c.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); c.dispatchEvent(new PointerEvent("pointerup", { bubbles: true })); window.__wig = c.querySelector(".egg").getAnimations().map((a) => a.animationName); return 1; })()`);
  const after = await state(`import("./src/engine/i18n.js").then((m) => { const c = document.querySelector('.overlay .card[data-sp="${before.sp}"]'); if (!c) return { missing: true, overlay: !!document.querySelector('.overlay'), cards: document.querySelectorAll('.overlay .card').length, mode: game.mode, albumOpen: game.hud.albumOpen, albumIdle: +(game.hud.albumIdle ?? 0).toFixed(1), present: !!game.present, night: game.night, rewards: !!game.rewards?.active }; return { name: m.dinoText("${before.sp}").say, wig: window.__wig, unknown: c.classList.contains("unknown") && !c.classList.contains("photo"), same: c.querySelector(".pic canvas").toDataURL() === ${JSON.stringify(before.pic)} }; })`);
  check('the album: a tap on a dinosaur not met yet wiggles its egg and says its name as a clip, and its picture stays a shadow (#146)',
    unmet.ok && unmet.said === after.name && before.egg === 0 && !!after.wig?.includes('eggwiggle') && after.unknown && after.same, JSON.stringify({ sp: before.sp, unmet, ...after }));
  await state('(game.hud.closeOverlay(), 1)');

  // the close-up: a trick's word and the catch counting
  await state('(game.save.tips.trick = 0, game.openVisit(game.actors[0]), 1)');
  await until('game.mode === "visit" && game.visit.actor', 20000);
  const trick = await plays('game.visit.trick(game.visit.plays().find((k) => k !== "catch" && k !== "brush"))');
  await until('!game.visit.trickNow', 20000);
  await state('(game.visit.toss(), 1)');
  const one = await until('game.visit.ball?.n === 1 && game.visit.ball.phase === "hand"', 30000);
  await state('(game.visit.toss(), 1)');
  const two = await until('game.visit.ball?.n === 2', 30000);
  await state('(game.closeVisit(), 1)');
  await until('game.mode === "play"', 20000);

  // the binoculars: a far sight's name and fact
  await state('(game.openLook(), 1)');
  await until('game.mode === "look"', 20000);
  const sight = await plays('(() => { const L = game.lookout, s = L._targets().find((x) => !x.actor); L.said.clear(); L.told.clear(); L._found(s); return 1; })()');
  await state('(game.closeLook(), 1)');
  const texts = here.map(([, t]) => t);
  check('…the album, a trick\'s word, the catch counting and a far sight in the binoculars are said as clips too',
    album.ok && trick.ok && one && two && sight.ok && ['one!', 'two!'].every((n) => texts.includes(n)), JSON.stringify({ album, trick, one, two, sight }));

  // every line said, here and in the suite's park: a line of the list, with its clip in every language that has a voice
  const cov = coverage([...said, ...here]);
  check(`every line said (${cov.said} different, here${said.length ? ' and in the suite\'s park' : ''}) is in tools/voice-lines.mjs and has its clip in ${cov.langs.join(' and ') || 'no language'}${cov.notes.length ? ` (${cov.notes.join('; ')})` : ''}`,
    !cov.unknown.length && cov.langs.length > 0 && Object.values(cov.missing).every((m) => !m.length),
    cov.unknown.length || Object.values(cov.missing).some((m) => m.length) ? JSON.stringify({ notInTheList: cov.unknown, noClip: cov.missing }) : '');

  // Dutch: with a chosen voice, its clips play; without one the device voice is asked (headless has none: silence)
  // and nothing is fetched that is not there
  await state('(game.save.settings.lang = "nl", game.applySettings(), 1)');
  if (cov.langs.includes('nl')) {
    await loaded('!!game.speech.rec.nl', 10000);
    await fetchAll('nl');
    const nl = await plays('game.speakFact(game.actors[0])');
    check('…in Dutch the clips play too', nl.ok && nl.dur > 1 && !!here.at(-1) && here.at(-1)[0] === 'nl', JSON.stringify(nl));
  } else {
    const n0 = await state('game.speech.played');
    await state('(game.speakFact(game.actors[0]), 1)');
    await page.waitForTimeout(600); // (a clip would have started by now: nothing to wait for)
    check('…in Dutch (no voice chosen yet) no clip plays and nothing is fetched that is not there: the device voice speaks',
      await state(`game.speech.played === ${n0} && game.speech.rec.nl === null && !game.speech.clipFor("x", "nl")`) && !errs.length, JSON.stringify(errs));
  }
  await state('(game.save.settings.lang = "en", game.applySettings(), 1)');

  // a clip that does not come in time (a slow network) is said by the device voice after LATE, not left silent;
  // a clip that is playing stops when the language changes (review of #140)
  const late = await state(`(async () => {
    const S = game.speech, buf = S._buffer; let dev = 0; const d = S._device;
    S._buffer = () => new Promise(() => {}); S._device = (...a) => { dev++; return d.apply(S, a); };
    const n0 = S.played; S.say(game.dinoText?.(game.actors[0].species)?.name ?? 'Cheese!'); S.say('Cheese!');
    await new Promise((r) => setTimeout(r, 1500)); const early = dev;
    await new Promise((r) => setTimeout(r, 1500)); S._buffer = buf; S._device = d;
    return { early, after: dev, played: S.played - n0 };
  })()`);
  check('…a clip that has not come after 2.5 s (a slow network): the device voice says the line instead of silence', late.early === 0 && late.after === 1 && late.played === 0, JSON.stringify(late));
  const sw = await plays('game.speakFact(game.actors[0])');
  await state('(game.save.settings.lang = "nl", game.applySettings(), 1)');
  check('…changing the language stops the line that is playing', sw.ok && await state('!game.speech.src'), JSON.stringify(sw));
  await state('(game.save.settings.lang = "en", game.applySettings(), 1)');
  check('recorded voice: no page errors', errs.length === 0, errs.join('\n'));
  await ctx.close();

  // offline (review of #140): on a first visit the service worker takes charge only after the game has fetched the
  // voice list, the manifest and the first line; once it is in charge they are asked again, so all of it is kept
  const c2 = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const p2 = await c2.newPage();
  await p2.goto(base + '/?try=play-together&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&still=0', { waitUntil: 'load' });
  const kept = await gameWait(p2, 'window.game && game.started && game.mode === "play" && !!game.speech.rec.en', 60000).then(() => p2.evaluate(async () => {
    const S = game.speech, line = 'Cheese!', url = S.clipFor(line);
    await game.audio.ctx?.resume?.(); S.say(line); await new Promise((r) => setTimeout(r, 1200));
    await navigator.serviceWorker.register('sw.js');
    if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
    S.keeps = true; S.warming = true; S._warmFor = null; await S._warm();
    const has = async (u) => !!(await caches.match(new URL(u, location.href).href));
    const all = [...new Set(Object.values(S.rec.en.clips))].map((h) => `assets/voice/en/${h}.mp3`);
    let n = 0; for (const u of all) if (await has(u)) n++;
    const out = { list: await has('assets/voice/voices.json'), manifest: await has('assets/voice/en/manifest.json'), first: await has(url), clips: n, of: all.length };
    for (const k of await caches.keys()) if (k.startsWith('my-dino-')) await caches.delete(k);
    await (await navigator.serviceWorker.getRegistration())?.unregister();
    return out;
  }), (e) => ({ err: String(e) }));
  check('…the first visit keeps the voice list, the manifest, a line said early and every clip, for offline play', kept.list && kept.manifest && kept.first && kept.clips === kept.of, JSON.stringify(kept));
  await c2.close();
  console.log(`  (voice: ${((Date.now() - T0) / 1000).toFixed(0)} s)`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const base = (process.env.BASE || 'http://localhost:8123').replace(/\/$/, '');
  let failed = false;
  const check = (name, ok, extra = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${name} ${extra}`); if (!ok) failed = true; };
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) });
  await runVoice({ browser, base, check });
  await browser.close();
  process.exit(failed ? 1 : 0);
}
