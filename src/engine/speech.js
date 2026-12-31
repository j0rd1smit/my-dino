// Speech: says dinosaur names and facts out loud.
//
// 1. A recorded clip (#140): every line the game says is recorded in advance with one good voice per language
//    (tools/make-voice.mjs; assets/voice/<lang>/manifest.json maps a line's text to its MP3). It sounds the same on
//    every device. Clips play through the game's own Web Audio context (audio.js), which the first tap unlocks (iOS
//    needs that), are fetched and decoded on first use, and after the start the language's clips are fetched quietly
//    in the background (the service worker keeps them for offline play).
// 2. No clip for the line (a language without a chosen voice, a line added without recording it, a clip that will
//    not load): the device's own speech synthesis, with the best installed voice for the language (on the device, a
//    "premium"/"enhanced"/"natural" one first), and silence when there is none: a wrong or missing voice reading
//    Dutch is noise, worse than silence.
// Nothing in the game waits on speech, and a new line stops the one being said. The voice switch and the sound
// switch both silence it.
import { pageParams } from './params.js';

/** The lookup key of a spoken line (the same in the game and in tools/make-voice.mjs): Unicode NFC, single spaces. */
export const voiceKey = (text) => String(text ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();

const LANG = { en: ['en-GB', 'en-US', 'en'], nl: ['nl-NL', 'nl-BE', 'nl'] };
const DIR = 'assets/voice/';
const LATE = 2500; // ms: a clip not loaded by then is not said any more (it would come out of nowhere): the device voice says it
const KEEP = 16; // decoded clips kept (a decoded clip is ~50 times its MP3: keep few on an old tablet)

const getJSON = (url) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);

export class Speech {
  /** audio: the game's AudioSys (its context plays the clips); without one only the device voice speaks. */
  constructor(audio = null) {
    this.audio = audio;
    this.enabled = true;
    this.voices = [];
    this.ok = typeof speechSynthesis !== 'undefined';
    if (this.ok) {
      const load = () => { this.voices = speechSynthesis.getVoices(); };
      load();
      speechSynthesis.addEventListener?.('voiceschanged', load);
    }
    this.rec = {}; // lang → { base, clips: { key: hash } } once its manifest is in; null while loading or without one
    this.bytes = new Map(); // clip url → its MP3 (ArrayBuffer), fetched in the background or on first use
    this.decoded = new Map(); // clip url → AudioBuffer, the last KEEP used
    this.n = 0; // counts every say() and stop(): a clip that arrives after a newer line is not played
    this.src = null; // the clip that is playing
    this.played = 0; // clips started (tools/smoke-voice.mjs)
    this.early = new Set(); // clips fetched before the service worker was in charge (so not kept for offline)
    // ?voice=try also plays a language's try-out voice (tools/make-voice.mjs --try), to listen before choosing
    const tryOut = pageParams().get('voice') === 'try';
    this.index = typeof fetch === 'undefined' ? Promise.resolve(null) : getJSON(DIR + 'voices.json').then((cfg) => {
      this.models = Object.fromEntries(Object.entries(cfg ?? {}).filter(([, c]) => c && typeof c === 'object').map(([l, c]) => [l, c?.model ?? (tryOut ? c?.try : null) ?? null]));
    });
    this._lang = 'en';
  }

  get lang() { return this._lang; }
  set lang(l) { if (l !== this._lang) this.stop(false); this._lang = l; this._load(l); if (this.warming) this._warm(); } // (a late clip of the other language is not said)

  /** The language's manifest, once (only for a language that has a chosen voice: no 404 for the others). */
  _load(lang) {
    if (lang in this.rec) return;
    this.rec[lang] = null;
    this.index.then(() => {
      const model = this.models?.[lang];
      if (!model) return;
      getJSON(`${DIR}${lang}/manifest.json`).then((m) => {
        if (!m?.clips || m.model !== model) return; // (a manifest of another voice: device voice until it is recorded)
        this.rec[lang] = { base: `${DIR}${lang}/`, clips: m.clips };
        if (this.warming && lang === this._lang) this._warm();
      });
    });
  }

  /** The clip of a line in a language, or null (tools/smoke-voice.mjs asks this too). */
  clipFor(text, lang = this._lang) {
    const r = this.rec[lang], h = r?.clips[voiceKey(text)];
    return h ? `${r.base}${h}.mp3` : null;
  }

  /** Is there a voice for the language (recorded, or on this device)? */
  get available() { return !!this.rec[this._lang] || (this.ok && !!this._voice()); }

  /**
   * The best installed voice for the language, or null (then nothing is said). Scored: the language
   * (the first tag in LANG best, e.g. nl-NL before nl-BE), a voice on the device (works offline, and
   * the network ones fail silently), a better-quality name; "compact" and novelty voices last.
   */
  _voice() {
    const tags = LANG[this._lang] ?? LANG.en, base = tags[tags.length - 1];
    let best = null, bs = -1;
    for (const v of this.voices) {
      const lang = String(v.lang || '').replace('_', '-').toLowerCase();
      if (lang !== base && !lang.startsWith(base + '-')) continue; // (never another language reading ours)
      const i = tags.findIndex((t) => t.toLowerCase() === lang), name = String(v.name || '').toLowerCase();
      let sc = (i >= 0 ? (tags.length - i) * 10 : 5) + (v.localService !== false ? 6 : 0) + (v.default ? 1 : 0);
      if (/premium|enhanced|natural|neural|wavenet|siri/.test(name)) sc += 8;
      if (/compact|eloquence|novelty|whisper|bad news|bells|boing|bubbles|cellos|zarvox|trinoids|albert|jester|organ|superstar|wobble/.test(name)) sc -= 12;
      if (sc > bs) { bs = sc; best = v; }
    }
    return best;
  }

  /** Call from a real tap once: iOS only lets a page speak after it has spoken inside a gesture. */
  prime() {
    if (!this.ok || this.primed) return;
    this.primed = true;
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch { /* ignore */ }
  }

  /**
   * After the start: fetch the language's clips quietly, two at a time (again after a language switch), so that the
   * service worker keeps them for offline play. Only where there is one (as src/main.js registers it: https, no
   * ?nosw): without it a clip is fetched when it is first said. `always`: anyway (tests).
   */
  warm(always = false) {
    if (this.warming) return;
    const sw = typeof navigator !== 'undefined' && navigator.serviceWorker;
    this.keeps = !!sw && location.protocol === 'https:' && !pageParams().has('nosw');
    if (!this.keeps && !always) return;
    this.warming = true;
    setTimeout(() => this._warm(), always ? 0 : 3000); // (not while the park is first being built)
  }

  async _warm() {
    const lang = this._lang, r = this.rec[lang];
    if (!r || this._warmFor === lang || navigator.connection?.saveData) return;
    this._warmFor = lang;
    // On the very first visit the service worker takes charge of the page only after it is installed; what is
    // fetched before that is not kept. Wait for it (at most 20 s), then ask for the voice list and the manifest
    // again (cheap) so they are kept too: offline play needs all three.
    // (sw.js also has both in its install list; asking again here is what keeps them when the worker took charge
    // before this ran, which on ordinary wifi it usually has.) A clip said before the worker was in charge is asked
    // again too: what is in memory was not kept.
    const sw = navigator.serviceWorker;
    if (this.keeps) {
      if (!sw.controller) await new Promise((ok) => { sw.addEventListener('controllerchange', ok, { once: true }); setTimeout(ok, 20000); });
      if (sw.controller) {
        await Promise.all([getJSON(DIR + 'voices.json'), getJSON(`${r.base}manifest.json`)]);
        for (const url of this.early) await fetch(url).then((x) => x.arrayBuffer()).catch(() => {});
        this.early.clear();
      }
    }
    for (const url of this.bytes.keys()) if (!url.startsWith(r.base)) this.bytes.delete(url); // (the other language's)
    const todo = [...new Set(Object.values(r.clips))].map((h) => `${r.base}${h}.mp3`);
    const next = async () => {
      while (todo.length && this._warmFor === lang) {
        const url = todo.shift();
        if (!this.bytes.has(url)) await this._fetch(url).catch(() => {});
      }
    };
    await Promise.all([next(), next()]);
    if (this.keeps && this._warmFor === lang) this._trim(r).catch(() => {});
  }

  /** The kept clips of this language that its manifest no longer names (an older recording): out of the cache. */
  async _trim(r) {
    if (typeof caches === 'undefined') return;
    const want = new Set(Object.values(r.clips).map((h) => `${r.base}${h}.mp3`));
    for (const k of (await caches.keys()).filter((x) => x.startsWith('my-dino-'))) {
      const c = await caches.open(k);
      for (const req of await c.keys()) {
        const p = new URL(req.url).pathname, i = p.indexOf('/' + r.base);
        if (i >= 0 && p.endsWith('.mp3') && !want.has(p.slice(i + 1))) await c.delete(req);
      }
    }
  }

  _fetch(url) {
    const had = this.bytes.get(url);
    if (had) return had instanceof Promise ? had : Promise.resolve(had);
    if (typeof navigator !== 'undefined' && navigator.serviceWorker && !navigator.serviceWorker.controller) this.early.add(url); // (not kept: _warm asks again)
    const p = fetch(url).then((res) => { if (!res.ok) throw new Error(res.status); return res.arrayBuffer(); })
      .then((b) => { this.bytes.set(url, b); return b; }, (e) => { this.bytes.delete(url); throw e; });
    this.bytes.set(url, p);
    return p;
  }

  /** The clip, decoded for the game's audio context (kept for the next time). */
  _buffer(url) {
    const c = this.audio.ctx, had = this.decoded.get(url);
    if (had) { this.decoded.delete(url); this.decoded.set(url, had); return Promise.resolve(had); }
    // (the callback form of decodeAudioData: older Safari has no promise form; a copy: decoding detaches the bytes)
    return this._fetch(url).then((b) => new Promise((ok, fail) => c.decodeAudioData(b.slice(0), ok, fail))).then((buf) => {
      this.decoded.set(url, buf);
      while (this.decoded.size > KEEP) this.decoded.delete(this.decoded.keys().next().value);
      return buf;
    });
  }

  /** Speak a sentence. Interrupts whatever was being said. Never waits, never throws. */
  say(text, { rate = 0.88, pitch = 1.08 } = {}) {
    if (!this.enabled || !text || this.audio?.enabled === false) return;
    try {
      this.stop(false);
      const n = ++this.n, url = this.clipFor(text), c = this.audio?.ctx;
      if (url && c && c.state === 'running') {
        if (this.ok && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel(); // (a line without a clip before this one)
        // a clip that will not load, or not in time (a slow network): the device voice, at once or after LATE
        let done = false;
        const fall = () => { if (!done && n === this.n) { done = true; this._loading = null; this._device(text, rate, pitch); } };
        this._late = setTimeout(fall, LATE);
        this._loading = n; // (talking already: its clip is on its way, `talking`; `fall` ends it after LATE at most)
        this._buffer(url).then((buf) => { if (!done && n === this.n && this.enabled) { done = true; this._loading = null; clearTimeout(this._late); this._play(buf); } }, fall);
        return;
      }
      this._device(text, rate, pitch);
    } catch { /* speech is a bonus, never an error */ }
  }

  _play(buf) {
    const A = this.audio, c = A.ctx;
    if (!this.out) { this.out = c.createGain(); this.out.gain.value = 1; this.out.connect(A.comp ?? c.destination); }
    const s = c.createBufferSource();
    s.buffer = buf;
    s.connect(this.out);
    s.onended = () => { if (this.src === s) this.src = null; };
    s.start();
    this.src = s;
    this.played++;
    // the microphone (calling the dinosaurs) must not take the voice for a child calling
    A.loudUntil = Math.max(A.loudUntil ?? 0, performance.now() + buf.duration * 1000 + 400);
  }

  /** A line is being said now (its clip playing or still loading, or the device's voice): table.sayAfter waits for it. */
  get talking() {
    try { return !!this.src || (this._loading != null && this._loading === this.n) || (this.ok && !!(speechSynthesis.speaking || speechSynthesis.pending)); } catch { return false; }
  }

  /** The device's own voice (no clip for this line). */
  _device(text, rate, pitch) {
    if (!this.ok) return;
    const v = this._voice();
    if (!v) return; // (no voice for this language, or the list has not loaded yet: silence, not a stranger's voice)
    const u = new SpeechSynthesisUtterance(text);
    u.voice = v; u.lang = v.lang;
    u.rate = rate; u.pitch = pitch; u.volume = 1;
    if (speechSynthesis.speaking || speechSynthesis.pending) {
      // some Android browsers drop an utterance spoken right after cancel(): wait a beat
      speechSynthesis.cancel();
      this._t = setTimeout(() => { try { speechSynthesis.speak(u); } catch { /* ignore */ } }, 80);
    } else speechSynthesis.speak(u);
  }

  /** Stop what is being said (and a clip still loading). `all`: the device voice's queue too. */
  stop(all = true) {
    this.n++;
    clearTimeout(this._t); clearTimeout(this._late);
    if (this.src) { try { this.src.stop(); } catch { /* already over */ } this.src = null; }
    if (all && this.ok) try { speechSynthesis.cancel(); } catch { /* ignore */ }
  }
}
