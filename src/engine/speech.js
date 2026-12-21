// Speech: says dinosaur names and facts out loud with the browser's built-in
// speech synthesis (no network, no keys). Quality depends on the device's
// installed voices: we take the best one for the language (on the device, a
// "premium"/"enhanced"/"natural" one first) and stay silent when there is none:
// a wrong or missing voice reading Dutch is noise, worse than silence (#140).
const LANG = { en: ['en-GB', 'en-US', 'en'], nl: ['nl-NL', 'nl-BE', 'nl'] };

export class Speech {
  constructor() {
    this.enabled = true;
    this.lang = 'en';
    this.voices = [];
    this.ok = typeof speechSynthesis !== 'undefined';
    if (this.ok) {
      const load = () => { this.voices = speechSynthesis.getVoices(); };
      load();
      speechSynthesis.addEventListener?.('voiceschanged', load);
    }
  }

  /**
   * The best installed voice for the language, or null (then nothing is said). Scored: the language
   * (the first tag in LANG best, e.g. nl-NL before nl-BE), a voice on the device (works offline, and
   * the network ones fail silently), a better-quality name; "compact" and novelty voices last.
   */
  _voice() {
    const tags = LANG[this.lang] ?? LANG.en, base = tags[tags.length - 1];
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

  /** Is there a voice for the language on this device (the grown-ups' panel shows it)? */
  get available() { return this.ok && !!this._voice(); }

  /** Call from a real tap once: iOS only lets a page speak after it has spoken inside a gesture. */
  prime() {
    if (!this.ok || this.primed) return;
    this.primed = true;
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch { /* ignore */ }
  }

  /** Speak a sentence. Interrupts whatever was being said. */
  say(text, { rate = 0.88, pitch = 1.08 } = {}) {
    if (!this.ok || !this.enabled || !text) return;
    try {
      const v = this._voice();
      if (!v) return; // (no voice for this language, or the list has not loaded yet: silence, not a stranger's voice)
      const u = new SpeechSynthesisUtterance(text);
      u.voice = v; u.lang = v.lang;
      u.rate = rate; u.pitch = pitch; u.volume = 1;
      clearTimeout(this._t);
      if (speechSynthesis.speaking || speechSynthesis.pending) {
        // some Android browsers drop an utterance spoken right after cancel(): wait a beat
        speechSynthesis.cancel();
        this._t = setTimeout(() => { try { speechSynthesis.speak(u); } catch { /* ignore */ } }, 80);
      } else speechSynthesis.speak(u);
    } catch { /* speech is a bonus, never an error */ }
  }

  stop() { clearTimeout(this._t); if (this.ok) try { speechSynthesis.cancel(); } catch { /* ignore */ } }
}
