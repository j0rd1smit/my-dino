// Recorded voice clips: every line the game says (tools/voice-lines.mjs), read by a Piper voice and saved as small
// MP3s in assets/voice/<lang>/, with a manifest the game looks a line up in (src/engine/speech.js). Which voice
// reads which language is assets/voice/voices.json. See notes/architecture.md, "Recorded voice".
//
//   node tools/make-voice.mjs            record what is missing or changed, remove clips no line uses any more; then
//                                        Whisper listens to each new clip and a misheard take is recorded again
//                                        (up to 3 times, the best kept: Piper is not the same twice)
//   node tools/make-voice.mjs --check    no Piper needed: does every line have its clip? (npm run check)
//   node tools/make-voice.mjs --try      also the languages without a chosen voice, with their `try` voice, to
//                                        listen to (?voice=try in the game); those clips are git-ignored
//   node tools/make-voice.mjs --score    a Whisper round trip over the clips: the lines a machine understands worst
//   node tools/make-voice.mjs --list     print every line
//   node tools/make-voice.mjs --retake   listen to every clip (not only new ones) and record misheard ones again
//   options: --lang en (one language), --force (record everything again), --quick (no listening, no retakes),
//            --takes N (retakes per misheard clip, default 3)
//
// A clip is named by a hash of what was rendered: the voice, its settings and the text Piper read. Change a line,
// the pronunciation table below, a voice or a setting, and only the clips that changed are recorded again.
// Piper, its voice models and Whisper live in a cache outside the repo (~/.cache/my-dino-voice, or
// MY_DINO_VOICE_CACHE); the first run sets it up (python3 with venv, pip, and curl for the models are needed).
import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, cpus } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS } from '../src/engine/i18n.js';
import { voiceKey } from '../src/engine/speech.js';
import { spokenLines } from './voice-lines.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VOICE_DIR = join(root, 'assets/voice');
const CONFIG = JSON.parse(readFileSync(join(VOICE_DIR, 'voices.json'), 'utf8'));
// Bump when the rendering itself changes (trim, levels, encoder in tools/make-voice.py): every clip is made again.
const ENGINE = 'piper-tts 1.9.2 / mp3 32k mono 22050 / v1';

/**
 * What Piper reads instead of what the game says, per language: [what the game says, what Piper reads]. It changes
 * the recording only, never the lookup key. The species' `say` respellings were made for device voices; Piper
 * reads most real names better (checked with --score, notes/learnings.md "Recorded voice").
 */
const PRONOUNCE = {
  en: [
    ['Packy-seffalo-sawrus', 'Pachycephalosaurus'], // (the real name: espeak's sounds are right, and it flows; the respelling stresses every bit)
    ['Deinosuchus', 'Dyenosookus'], // (as written: "DAY-nuh-such-us"; it is "die-no-SOO-kus")
    ['Therizinosaurus', 'Therry-zeenosaurus'], // (as written espeak starts it like "the": "thuh-RIZ-in-uh-sawrus"; this is "THER-i-zee-nuh-SOR-us", December 2026)
  ],
  nl: [ // (from the Dutch voice audition, December 2026: checked on Piper's phonemes, the same for every Dutch voice)
    ['Reuzenlibel', 'Reuzen-libel'], // (in one word it is stressed like "laster", slander)
    ['Iguanodon', 'Iegwanodon'],
    ['Dilophosaurus', 'Dilofosaurus'], // (as written espeak says the "ph" as p-h: "dil-op-ho"; December 2026)
  ],
};

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const opt = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : null; };
const only = opt('--lang');
const langs = LANGS.filter((l) => !only || l === only);

/** The voice for a language: { model, speaker, length, tryOnly } or null (none chosen, and not trying). */
function voiceOf(lang, trying) {
  const c = CONFIG[lang] ?? {};
  if (c.model) return { model: c.model, speaker: c.speaker ?? null, length: c.length ?? 1, tryOnly: false };
  if (trying && c.try) return { model: c.try, speaker: c.trySpeaker ?? null, length: c.length ?? 1, tryOnly: true };
  return null;
}

const renderText = (lang, text) => (PRONOUNCE[lang] ?? []).reduce((s, [from, to]) => s.split(from).join(to), text);
const hashOf = (v, text) => createHash('sha1').update(JSON.stringify([ENGINE, v.model, v.speaker, v.length, text])).digest('hex').slice(0, 12);

/** What the language's folder should hold: Map(key → { file, render, line }). */
function plan(lang, v) {
  const want = new Map();
  for (const line of spokenLines(lang)) {
    const key = voiceKey(line.text);
    if (want.has(key)) continue;
    const render = renderText(lang, key);
    want.set(key, { file: hashOf(v, render) + '.mp3', render, line });
  }
  return want;
}

const dirOf = (lang) => join(VOICE_DIR, lang);
const readManifest = (lang) => { try { return JSON.parse(readFileSync(join(dirOf(lang), 'manifest.json'), 'utf8')); } catch { return null; } };
const kb = (n) => `${Math.round(n / 1024)} kB`;

// ------------------------------------------------------------------------------------------------ --list
if (flag('--list')) {
  for (const lang of langs) for (const l of spokenLines(lang)) console.log(`${lang}\t${l.id}\t${l.text}`);
  process.exit(0);
}

// ------------------------------------------------------------------------------------------------ --check
if (flag('--check')) {
  const problems = [], notes = [];
  for (const lang of langs) {
    const v = voiceOf(lang, false);
    if (!v) { notes.push(`${lang}: no voice chosen yet (assets/voice/voices.json): the game uses the device's own voice`); continue; }
    const want = plan(lang, v), m = readManifest(lang), dir = dirOf(lang);
    if (!m) { problems.push(`${lang}: assets/voice/${lang}/manifest.json is missing: run node tools/make-voice.mjs`); continue; }
    if (m.model !== v.model || m.try) problems.push(`${lang}: the manifest is for "${m.model}"${m.try ? ' (a try-out)' : ''}, voices.json says "${v.model}": run node tools/make-voice.mjs`);
    if (existsSync(join(dir, '.gitignore'))) problems.push(`${lang}: assets/voice/${lang}/.gitignore keeps the clips out of git: run node tools/make-voice.mjs`);
    let stale = 0;
    for (const [key, w] of want) {
      if (m.clips?.[key] !== w.file.slice(0, -4)) { stale++; if (stale <= 5) problems.push(`${lang}: no clip for "${key}": run node tools/make-voice.mjs`); }
      else if (!existsSync(join(dir, w.file))) problems.push(`${lang}: ${w.file} ("${key}") is in the manifest but not in the folder`);
      else if (statSync(join(dir, w.file)).size < 1000) problems.push(`${lang}: ${w.file} ("${key}") is almost empty (a failed recording?): delete it and run node tools/make-voice.mjs`);
    }
    if (stale > 5) problems.push(`${lang}: … and ${stale - 5} more lines without their clip`);
    for (const key of Object.keys(m.clips ?? {})) if (!want.has(key)) problems.push(`${lang}: the manifest has a line the game no longer says ("${key}"): run node tools/make-voice.mjs`);
    const used = new Set([...want.values()].map((w) => w.file));
    for (const f of readdirSync(dir)) if (f.endsWith('.mp3') && !used.has(f)) problems.push(`${lang}: ${f} is not used by any line: run node tools/make-voice.mjs`);
    if (!stale) notes.push(`${lang}: ${want.size} lines, each with its clip (${v.model})`);
  }
  if (problems.length) { console.log(`voice clips: ${problems.length} problem(s):\n- ${problems.join('\n- ')}`); process.exit(1); }
  console.log(`ok – voice clips: ${notes.join('; ')}`);
  process.exit(0);
}

// ------------------------------------------------------------------------------------------------ set-up
const CACHE = process.env.MY_DINO_VOICE_CACHE || join(homedir(), '.cache/my-dino-voice');
const PY = join(CACHE, 'venv/bin/python');
const WHISPER = [['faster_whisper', 'faster-whisper==1.2.1'], ['jiwer', 'jiwer==4.0.0']];
const run = (cmd, a, o = {}) => execFileSync(cmd, a, { stdio: 'inherit', ...o });

function setUp(extra = []) {
  mkdirSync(CACHE, { recursive: true });
  if (!existsSync(PY)) {
    console.log(`setting up Piper in ${CACHE}/venv …`);
    run('python3', ['-m', 'venv', join(CACHE, 'venv')]);
  }
  const need = [['piper', 'piper-tts==1.9.2'], ['lameenc', 'lameenc==1.9.0'], ['numpy', 'numpy'], ...extra];
  const missing = need.filter(([mod]) => { try { execFileSync(PY, ['-c', `import ${mod}`], { stdio: 'ignore' }); return false; } catch { return true; } });
  if (missing.length) run(PY, ['-m', 'pip', 'install', '-q', ...missing.map((m) => m[1])]);
}

/** The model file of a Piper voice id (e.g. en_GB-cori-high), downloaded once into the cache. */
function model(id) {
  const dir = join(CACHE, 'models'), file = join(dir, `${id}.onnx`);
  mkdirSync(dir, { recursive: true });
  const [locale, name, quality] = id.split('-');
  const url = `https://huggingface.co/rhasspy/piper-voices/resolve/main/${locale.split('_')[0]}/${locale}/${name}/${quality}/${id}.onnx`;
  for (const [f, u] of [[`${file}.json`, `${url}.json`], [file, url]]) {
    if (existsSync(f) && statSync(f).size > 0) continue;
    console.log(`downloading ${u}`);
    run('curl', ['-fsSL', '--retry', '3', '-o', `${f}.part`, u]);
    run('mv', [`${f}.part`, f]);
  }
  return file;
}

const pyRun = (what, job) => new Promise((ok, fail) => {
  const path = join(CACHE, `job-${process.pid}-${Math.random().toString(36).slice(2)}.json`);
  writeFileSync(path, JSON.stringify(job));
  const p = spawn('nice', ['-n', '10', PY, join(root, 'tools/make-voice.py'), what, path], { stdio: 'inherit' });
  p.on('exit', (code) => { rmSync(path, { force: true }); code ? fail(new Error(`make-voice.py ${what} failed (${code})`)) : ok(); });
});

// ------------------------------------------------------------------------------------------------ --score
if (flag('--score')) {
  setUp(WHISPER);
  for (const lang of langs) {
    const v = voiceOf(lang, true), m = readManifest(lang);
    if (!v || !m) { console.log(`${lang}: no clips to score`); continue; }
    const want = plan(lang, v), items = [];
    for (const [key, w] of want) if (m.clips[key] === w.file.slice(0, -4)) items.push({ key, ref: w.line.shown, file: join(dirOf(lang), w.file) });
    const result = join(CACHE, `score-${lang}.json`);
    console.log(`${lang}: Whisper listens to ${items.length} clips of ${m.model} …`);
    await pyRun('score', { lang, items, result, whisper: opt('--whisper') ?? 'small' });
    const res = JSON.parse(readFileSync(result, 'utf8')).sort((a, b) => b.wer - a.wer || b.cer - a.cer);
    const mean = (k) => (res.reduce((s, r) => s + r[k], 0) / res.length).toFixed(3);
    console.log(`${lang}: mean WER ${mean('wer')}, CER ${mean('cer')}, heard exactly: ${res.filter((r) => r.wer === 0).length}/${res.length} (all results: ${result})`);
    for (const r of res.slice(0, +(opt('--worst') ?? 15))) console.log(`  ${r.wer.toFixed(2)}  "${r.key}"\n        heard: "${r.heard}"`);
  }
  process.exit(0);
}

// ------------------------------------------------------------------------------------------------ record
const trying = flag('--try');
let total = 0;
for (const lang of langs) {
  const v = voiceOf(lang, trying), dir = dirOf(lang);
  if (!v) { console.log(`${lang}: no voice chosen yet (assets/voice/voices.json); --try records its try-out voice`); continue; }
  mkdirSync(dir, { recursive: true });
  // a try-out voice's clips stay out of git: they are for listening, and the chosen voice replaces them
  if (v.tryOnly) writeFileSync(join(dir, '.gitignore'), '# a try-out voice (tools/make-voice.mjs --try): not committed\n*\n');
  else rmSync(join(dir, '.gitignore'), { force: true });
  const want = plan(lang, v);
  const todo = [...want.values()].filter((w) => flag('--force') || !existsSync(join(dir, w.file)));
  if (todo.length) {
    setUp();
    const onnx = model(v.model);
    console.log(`${lang}: recording ${todo.length} of ${want.size} lines with ${v.model} …`);
    const n = Math.max(1, Math.min(4, Math.floor(cpus().length / 2), Math.ceil(todo.length / 20)));
    await Promise.all(Array.from({ length: n }, (_, k) => pyRun('render', {
      model: onnx, speaker: v.speaker, length: v.length,
      items: todo.filter((_, i) => i % n === k).map((w) => ({ text: w.render, out: join(dir, w.file) })),
    })));
  }
  // a take Whisper mishears is recorded again (Piper adds noise on purpose: some takes come out mumbled)
  const listen = flag('--retake') ? [...want.values()] : flag('--quick') ? [] : todo;
  let again = 0;
  if (listen.length) {
    setUp(WHISPER);
    const onnx = model(v.model), n = Math.max(1, Math.min(2, Math.ceil(listen.length / 30)));
    console.log(`${lang}: Whisper listens to ${listen.length} clips; a misheard one is recorded again …`);
    const parts = await Promise.all(Array.from({ length: n }, async (_, k) => {
      const result = join(CACHE, `retake-${lang}-${k}.json`);
      await pyRun('retake', {
        lang, model: onnx, speaker: v.speaker, length: v.length, takes: +(opt('--takes') ?? 3), result,
        items: listen.filter((_, i) => i % n === k).map((w) => ({ key: w.line.text, text: w.render, ref: w.line.shown, out: join(dir, w.file) })),
      });
      return JSON.parse(readFileSync(result, 'utf8'));
    }));
    const res = parts.flat();
    again = res.filter((r) => r.kept === 'new').length;
    const still = res.filter((r) => r.wer > 0).sort((a, b) => b.wer - a.wer);
    console.log(`${lang}: ${again} clips recorded again; Whisper hears ${res.length - still.length} of ${res.length} exactly${still.length ? '; still not exactly (single words are hard for it without a sentence round them):' : ''}`);
    for (const r of still.slice(0, 12)) console.log(`  ${r.wer.toFixed(2)}  "${r.key}"  heard: "${r.heard}"`);
  }
  const used = new Set([...want.values()].map((w) => w.file));
  let gone = 0, bytes = 0;
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.mp3')) continue;
    if (!used.has(f)) { rmSync(join(dir, f)); gone++; } else bytes += statSync(join(dir, f)).size;
  }
  const clips = Object.fromEntries([...want].map(([key, w]) => [key, w.file.slice(0, -4)]));
  const manifest = { lang, model: v.model, ...(v.tryOnly ? { try: true } : {}), clips };
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
  total += bytes;
  console.log(`${lang}: ${want.size} clips (${todo.length} new, ${again} recorded again, ${gone} removed), ${kb(bytes)}${v.tryOnly ? ' – a try-out, git-ignored' : ''}`);
}
if (langs.length > 1) console.log(`all: ${kb(total)}`);
