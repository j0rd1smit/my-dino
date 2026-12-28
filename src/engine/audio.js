// Audio: everything is synthesised with the Web Audio API – no sound files.
//
//  - voice(): dinosaur vocalisations. One generic "vocal tract" (oscillators +
//    noise → formant filters → soft clip) is driven by per-species presets and
//    scaled by age, so babies squeak and adults rumble.
//  - sfx(): little UI / world sounds (pop, munch, star ding…)
//  - music: a quiet generative tune by day, a music-box lullaby by night.
//
// Nobody knows what dinosaurs sounded like; these aim for "big friendly animal"
// (low, breathy, a bit bird-like for the small ones) rather than movie monsters.
// The context can only start after a user gesture: call unlock() from one.

const rand = (a, b) => a + Math.random() * (b - a);

/** Species voice presets (adult). f = base pitch in Hz. */
const VOICES = {
  roar: { f: 78, wave: 'sawtooth', noise: 0.55, rough: 34, formants: [[420, 3, 1], [1100, 4, 0.5], [2400, 5, 0.2]], dur: 1.25, drive: 2.4, glide: [[0, 0.8], [0.18, 1.25], [0.6, 1.0], [1, 0.6]] },
  bellow: { f: 92, wave: 'sawtooth', noise: 0.25, rough: 22, formants: [[330, 4, 1], [820, 5, 0.5], [1900, 6, 0.12]], dur: 1.1, drive: 1.8, glide: [[0, 0.75], [0.25, 1.15], [0.7, 1.05], [1, 0.7]] },
  grunt: { f: 84, wave: 'sawtooth', noise: 0.3, rough: 26, formants: [[380, 4, 1], [900, 5, 0.4]], dur: 0.6, drive: 1.8, glide: [[0, 1.1], [0.3, 1.0], [1, 0.7]] },
  rumble: { f: 56, wave: 'triangle', noise: 0.12, rough: 9, formants: [[240, 3, 1], [620, 4, 0.5], [1300, 6, 0.1]], dur: 1.8, drive: 1.5, glide: [[0, 0.8], [0.3, 1.12], [0.7, 1.2], [1, 0.75]] },
  honk: { f: 150, wave: 'square', noise: 0.06, rough: 0, vibrato: [6, 0.03], formants: [[520, 6, 1], [1040, 8, 0.6], [1560, 8, 0.25]], dur: 0.9, drive: 1.3, glide: [[0, 0.9], [0.12, 1.0], [0.75, 1.04], [1, 0.82]] },
  chirp: { f: 520, wave: 'sawtooth', noise: 0.25, rough: 45, formants: [[1500, 4, 1], [2900, 5, 0.6]], dur: 0.5, drive: 1.6, glide: [[0, 0.8], [0.2, 1.5], [0.5, 1.1], [1, 1.6]] },
  // #111: a soft round hoot for the dome-headed Pachycephalosaurus, a long low moo for the herding Iguanodon
  hoot: { f: 190, wave: 'triangle', noise: 0.08, rough: 6, formants: [[600, 5, 1], [1200, 6, 0.4]], dur: 0.55, drive: 1.3, glide: [[0, 0.9], [0.3, 1.1], [1, 0.85]] },
  moo: { f: 70, wave: 'triangle', noise: 0.1, rough: 8, formants: [[300, 4, 1], [700, 5, 0.4]], dur: 1.4, drive: 1.4, glide: [[0, 0.85], [0.4, 1.1], [1, 0.8]] },
  // December 2026: a rolling growl for the Allosaurus (higher and shorter than the T. rex's roar, a little purr in it), a round
  // trumpet toot for the Corythosaurus (its helmet is hollow: softer and lower than the Parasaurolophus' honk)
  growl: { f: 96, wave: 'sawtooth', noise: 0.4, rough: 52, formants: [[480, 4, 1], [1200, 5, 0.45], [2500, 6, 0.15]], dur: 0.9, drive: 2.0, glide: [[0, 0.85], [0.25, 1.15], [0.65, 1.05], [1, 0.7]] },
  toot: { f: 118, wave: 'triangle', noise: 0.05, rough: 0, vibrato: [5, 0.04], formants: [[420, 5, 1], [840, 7, 0.55], [1260, 8, 0.2]], dur: 1.0, drive: 1.5, glide: [[0, 0.88], [0.15, 1.0], [0.8, 1.06], [1, 0.86]] },
  // December 2026, the second wave: a warbling trill for the Dilophosaurus (a bird's courtship coo, quick vibrato), a soft low
  // chuff for the Therizinosaurus (a big gentle plant-eater: breathy, round, never a growl)
  trill: { f: 230, wave: 'triangle', noise: 0.12, rough: 8, vibrato: [16, 0.09], formants: [[760, 5, 1], [1600, 6, 0.45]], dur: 0.75, drive: 1.5, glide: [[0, 0.85], [0.3, 1.15], [0.7, 1.05], [1, 0.9]] },
  chuff: { f: 104, wave: 'triangle', noise: 0.22, rough: 12, formants: [[360, 4, 1], [880, 5, 0.4], [1800, 6, 0.1]], dur: 0.8, drive: 1.5, glide: [[0, 0.9], [0.3, 1.08], [1, 0.82]] },
};
const STAGE_PITCH = [2.6, 1.6, 1];
const STAGE_DUR = [0.5, 0.75, 1];

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.musicOn = true;
    this.mode = 'day';
    this.musicTimer = null;
    this.step = 0;
    this.danceUntil = 0;
  }

  /** Create / resume the context. Must be called from a user gesture at least once. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = this.enabled ? 0.9 : 0;
      this.comp = c.createDynamicsCompressor();
      this.comp.threshold.value = -16; this.comp.knee.value = 12; this.comp.ratio.value = 6; this.comp.attack.value = 0.004; this.comp.release.value = 0.2;
      this.master.connect(this.comp); this.comp.connect(c.destination);
      this.musicGain = c.createGain(); this.musicGain.gain.value = 0.5; this.musicGain.connect(this.master);
      // shared one-second white noise buffer
      const len = c.sampleRate;
      this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // soft-clip curve
      this.clip = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) { const x = (i / 511.5) - 1; this.clip[i] = Math.tanh(x * 2.2); }
      this._startMusic();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setEnabled(on) { this.enabled = on; if (this.master) this.master.gain.setTargetAtTime(on ? 0.9 : 0, this.ctx.currentTime, 0.05); }
  setMusic(on) { this.musicOn = on; }
  setMode(mode) { this.mode = mode; }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  get ready() { return this.ctx && this.ctx.state === 'running' && this.enabled; }

  // ------------------------------------------------------------- voices
  /**
   * One vocalisation.
   * p: { f, wave, dur, noise, rough, vibrato:[rate,depth], formants:[[f,Q,g]], glide:[[u,mult]], drive, gain }
   */
  _vocal(p, t0, out = this.master) {
    const c = this.ctx;
    const dur = p.dur;
    const env = c.createGain();
    const a = Math.min(0.08, dur * 0.2), r = Math.min(0.25, dur * 0.4);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(p.gain ?? 0.5, t0 + a);
    env.gain.setValueAtTime(p.gain ?? 0.5, t0 + dur - r);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    const shaper = c.createWaveShaper(); shaper.curve = this.clip;
    const pre = c.createGain(); pre.gain.value = p.drive ?? 1.5;
    const mix = c.createGain(); mix.gain.value = 1;
    // parallel formant band-passes
    for (const [f, q, g] of p.formants) {
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
      const gg = c.createGain(); gg.gain.value = g;
      mix.connect(bp); bp.connect(gg); gg.connect(pre);
    }
    pre.connect(shaper); shaper.connect(env); env.connect(out);
    const stop = t0 + dur + 0.05;
    const setGlide = (param, base) => {
      const g = p.glide ?? [[0, 1], [1, 1]];
      param.setValueAtTime(base * g[0][1], t0);
      for (let i = 1; i < g.length; i++) param.exponentialRampToValueAtTime(Math.max(20, base * g[i][1]), t0 + g[i][0] * dur);
    };
    // two detuned oscillators + a sub
    const src = c.createGain(); src.gain.value = 0.6;
    for (const [mult, gain, type] of [[1, 0.6, p.wave], [1.012, 0.4, p.wave], [0.5, 0.35, 'triangle']]) {
      const o = c.createOscillator(); o.type = type;
      setGlide(o.frequency, p.f * mult);
      if (p.vibrato) {
        const l = c.createOscillator(); l.frequency.value = p.vibrato[0];
        const lg = c.createGain(); lg.gain.value = p.f * mult * p.vibrato[1];
        l.connect(lg); lg.connect(o.frequency); l.start(t0); l.stop(stop);
      }
      const og = c.createGain(); og.gain.value = gain;
      o.connect(og); og.connect(src); o.start(t0); o.stop(stop);
    }
    // roughness: amplitude modulation gives the growl
    if (p.rough) {
      const l = c.createOscillator(); l.type = 'sawtooth'; l.frequency.value = p.rough * rand(0.9, 1.1);
      const lg = c.createGain(); lg.gain.value = 0.45;
      l.connect(lg); lg.connect(src.gain); l.start(t0); l.stop(stop);
    }
    src.connect(mix);
    if (p.noise) {
      const n = c.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
      const ng = c.createGain(); ng.gain.value = p.noise;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = p.noiseLP ?? 3500;
      n.connect(lp); lp.connect(ng); ng.connect(mix); n.start(t0, Math.random()); n.stop(stop);
    }
  }

  /**
   * Dinosaur voice.
   * @param {string} type  key of VOICES
   * @param {number} stage 0 baby … 2 adult
   * @param {string} kind  roar | happy | chirp | giggle | purr | yawn | no | sniff | burp | snore | hungry | grr | hmpf | aww | uhoh | hmm | gulp | sigh | ow | achoo | call
   */
  voice(type, stage, kind, delay = 0, seed = 0) {
    if (!this.ready) return;
    this.loudUntil = Math.max(this.loudUntil ?? 0, performance.now() + 1700 + delay * 1000);
    const v = VOICES[type] ?? VOICES.grunt;
    const c = this.ctx;
    const t = c.currentTime + delay + 0.01;
    const own = 1 + (((seed % 17) / 17) - 0.5) * 0.16; // every individual has its own pitch
    const pitch = STAGE_PITCH[stage] * own * rand(0.96, 1.04);
    const durK = STAGE_DUR[stage];
    const base = { ...v, f: v.f * pitch, formants: v.formants.map(([f, q, g]) => [f * Math.pow(STAGE_PITCH[stage], 0.55), q, g]) };
    const quiet = stage === 2 ? 1 : 0.85;
    switch (kind) {
      case 'roar':
        this._vocal({ ...base, dur: v.dur * durK + 0.15, gain: 0.5 * quiet }, t);
        break;
      case 'happy':
        this._vocal({ ...base, dur: 0.22, gain: 0.32, noise: v.noise * 0.5, glide: [[0, 1.2], [1, 1.9]] }, t);
        this._vocal({ ...base, dur: 0.26, gain: 0.32, noise: v.noise * 0.5, glide: [[0, 1.5], [1, 2.3]] }, t + 0.2);
        break;
      case 'chirp':
        this._vocal({ ...base, dur: 0.2, gain: 0.26, noise: v.noise * 0.4, glide: [[0, 1.3], [1, 2.0]] }, t);
        break;
      case 'hungry':
        this._vocal({ ...base, dur: 0.5, gain: 0.26, noise: v.noise * 0.4, rough: 0, vibrato: [7, 0.04], glide: [[0, 1.7], [0.5, 1.9], [1, 1.3]] }, t);
        break;
      case 'giggle':
        for (let i = 0; i < 5; i++) this._vocal({ ...base, dur: 0.1, gain: 0.26, noise: v.noise * 0.4, glide: [[0, 1.9 - i * 0.08], [1, 1.5 - i * 0.08]] }, t + i * 0.13);
        break;
      case 'purr':
        this._vocal({ ...base, f: base.f * 0.8, dur: 0.75, gain: 0.2, rough: 24, noise: 0.15, wave: 'triangle', glide: [[0, 1], [0.5, 1.08], [1, 0.95]] }, t);
        break;
      case 'yawn':
        this._vocal({ ...base, dur: 1.1 * (0.6 + 0.4 * durK), gain: 0.24, rough: 0, noise: 0.5, noiseLP: 1800, glide: [[0, 1.1], [0.3, 1.9], [1, 0.8]] }, t);
        break;
      case 'no':
        this._vocal({ ...base, dur: 0.18, gain: 0.3, glide: [[0, 1.3], [1, 1.0]] }, t);
        this._vocal({ ...base, dur: 0.24, gain: 0.3, glide: [[0, 1.05], [1, 0.75]] }, t + 0.24);
        break;
      case 'sniff':
        for (let i = 0; i < 3; i++) this._noise(t + i * 0.22, 0.09, 2600, 1.2, 0.12, 'bandpass');
        break;
      case 'burp':
        this._vocal({ ...base, f: base.f * 0.7, dur: 0.32, gain: 0.4, rough: 38, noise: 0.5, glide: [[0, 0.8], [0.4, 1.25], [1, 0.7]] }, t);
        break;
      case 'grr': // a short, friendly grumble: "hrrm – hrmpf"
        this._vocal({ ...base, f: base.f * 0.78, dur: 0.26, gain: 0.3, rough: 30, glide: [[0, 1.05], [1, 0.88]] }, t);
        this._vocal({ ...base, f: base.f * 0.72, dur: 0.34, gain: 0.3, rough: 30, glide: [[0, 1.0], [1, 0.72]] }, t + 0.33);
        break;
      case 'hmpf':
        this._vocal({ ...base, f: base.f * 0.9, dur: 0.2, gain: 0.26, rough: 18, noise: 0.5, glide: [[0, 1.25], [1, 0.8]] }, t);
        break;
      case 'aww': // (the games table, he won) a soft falling whine in its own voice: disappointed, never crying
        this._vocal({ ...base, dur: 0.55 * durK + 0.1, gain: 0.22, rough: 0, noise: v.noise * 0.3, vibrato: [6, 0.04], glide: [[0, 1.5], [0.4, 1.6], [1, 1.0]] }, t);
        break;
      case 'uhoh': // (the games table, its own miss) two quick notes, down: "uh-oh"
        this._vocal({ ...base, dur: 0.14, gain: 0.22, rough: 0, noise: v.noise * 0.3, glide: [[0, 1.6], [1, 1.7]] }, t);
        this._vocal({ ...base, dur: 0.24, gain: 0.22, rough: 0, noise: v.noise * 0.3, glide: [[0, 1.35], [1, 1.1]] }, t + 0.2);
        break;
      // (the games table's feelings, play test 2: soft, in its own voice, never crying)
      case 'hmm': // thinking, mouth shut: a little hum that goes up and settles
        this._vocal({ ...base, f: base.f * 0.9, dur: 0.45, gain: 0.14, rough: 0, noise: 0.05, wave: 'triangle', glide: [[0, 1], [0.5, 1.08], [1, 0.98]], formants: [[Math.min(base.formants[0][0], 420), 3, 1]] }, t); // (one low formant: a mouth shut, in its own pitch)
        break;
      case 'gulp': // a swallow: a short squeezed note down, and a little click in the throat
        this._vocal({ ...base, dur: 0.12, gain: 0.2, rough: 0, noise: 0.1, glide: [[0, 1.4], [1, 0.8]] }, t);
        this._noise(t + 0.13, 0.03, 1200, 2, 0.08, 'bandpass');
        break;
      case 'sigh': // a breath in … and a long, breathy one out, falling
        this._noise(t, 0.14, 900, 0.8, 0.05);
        this._vocal({ ...base, dur: 0.7, gain: 0.12, rough: 0, noise: 0.7, noiseLP: 1400, glide: [[0, 1.15], [1, 0.75]] }, t + 0.14);
        break;
      case 'ow': // a small whimper, never a scream
        this._vocal({ ...base, dur: 0.36, gain: 0.22, rough: 0, noise: v.noise * 0.3, vibrato: [9, 0.05], glide: [[0, 2.0], [0.35, 2.35], [1, 1.5]] }, t);
        break;
      case 'call': { // the speak trick (#71): a short "ah" and a long, loud, proud call with a wobble in it, in its own voice
        this._vocal({ ...base, dur: 0.16, gain: 0.42, glide: [[0, 1.1], [1, 1.55]] }, t);
        this._vocal({ ...base, dur: (v.dur * durK + 0.15) * 1.35, gain: 0.62 * quiet, vibrato: [5.5, 0.035], glide: [[0, 1.3], [0.2, 1.75], [0.75, 1.6], [1, 1.15]] }, t + 0.2);
        break;
      }
      case 'achoo':
        this._vocal({ ...base, dur: 0.55, gain: 0.2, rough: 0, noise: 0.4, glide: [[0, 1.3], [1, 2.2]] }, t);
        this._noise(t + 0.8, 0.2, 2300, 0.8, 0.4, 'bandpass');
        this._vocal({ ...base, dur: 0.16, gain: 0.28, rough: 0, glide: [[0, 2.0], [1, 1.2]] }, t + 0.78);
        break;
      case 'snore':
        this._vocal({ ...base, f: base.f * 0.6, dur: 0.9, gain: 0.1, rough: 16, noise: 0.5, noiseLP: 900, wave: 'triangle', glide: [[0, 0.9], [0.6, 1.1], [1, 0.9]] }, t);
        break;
      default:
        this._vocal({ ...base, dur: 0.3, gain: 0.3 }, t);
    }
  }

  /**
   * A voice heard through something: duller, quieter and (with a delay) later. The echo that
   * answers a roar from the hills, the honk that comes out of the far end of a hollow log.
   * o: { delay (s), seed, gain, pitch (×), dur (×), lowpass (Hz) }
   */
  voiceVia(type, stage, o = {}) {
    if (!this.ready) return;
    const v = VOICES[type] ?? VOICES.grunt, c = this.ctx;
    const delay = o.delay ?? 0, t = c.currentTime + delay + 0.01;
    this.loudUntil = Math.max(this.loudUntil ?? 0, performance.now() + 1700 + delay * 1000);
    const own = 1 + ((((o.seed ?? 0) % 17) / 17) - 0.5) * 0.16;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.lowpass ?? 900; lp.Q.value = 0.7;
    const g = c.createGain(); g.gain.value = o.gain ?? 0.35;
    lp.connect(g); g.connect(this.master);
    this._vocal({
      ...v, f: v.f * STAGE_PITCH[stage] * own * (o.pitch ?? 1), formants: v.formants.map(([f, q, k]) => [f * Math.pow(STAGE_PITCH[stage], 0.55), q, k]),
      dur: (v.dur * STAGE_DUR[stage] + 0.15) * (o.dur ?? 1), gain: 0.5,
    }, t, lp);
  }

  // ---------------------------------------------------------------- sfx
  _tone(t, f0, f1, dur, gain = 0.3, type = 'sine', out = this.master) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
  }

  _noise(t, dur, freq, q, gain, type = 'lowpass', out = this.master) {
    const c = this.ctx;
    const n = c.createBufferSource(); n.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f); f.connect(g); g.connect(out); n.start(t, Math.random() * 0.5); n.stop(t + dur + 0.02);
  }

  /** Bell / marimba-like note. */
  _bell(t, f, dur = 0.6, gain = 0.2, out = this.master) {
    this._tone(t, f, f, dur, gain, 'sine', out);
    this._tone(t, f * 2.01, f * 2.01, dur * 0.5, gain * 0.3, 'sine', out);
    this._tone(t, f * 3.98, f * 3.98, dur * 0.25, gain * 0.12, 'sine', out);
  }

  sfx(name, o = {}) {
    if (!this.ready) return;
    if (name === 'jingle') return this._jingle(o.gain ?? 1);
    this.loudUntil = Math.max(this.loudUntil ?? 0, performance.now() + 600 + (o.delay ?? 0) * 1000);
    const t = this.ctx.currentTime + 0.005 + (o.delay ?? 0);
    const g = o.gain ?? 1;
    switch (name) {
      case 'tap': this._tone(t, 520, 340, 0.07, 0.22 * g, 'triangle'); break;
      case 'pop': this._tone(t, 500 * rand(0.9, 1.2), 1500, 0.06, 0.3 * g); this._noise(t, 0.04, 4000, 1, 0.12 * g, 'highpass'); break;
      case 'plop': this._tone(t, 330, 110, 0.14, 0.32 * g); break;
      case 'munch': this._noise(t, 0.09, 1400, 1.5, 0.5 * g); this._noise(t + 0.11, 0.07, 1900, 1.5, 0.35 * g); break;
      case 'boing': this._tone(t, 200, 520, 0.16, 0.3 * g, 'triangle'); this._tone(t + 0.02, 400, 260, 0.2, 0.12 * g); break;
      case 'bounce': this._tone(t, 240, 130, 0.09, 0.2 * g, 'triangle'); break;
      case 'star': this._bell(t, 1318, 0.45, 0.16 * g); this._bell(t + 0.07, 1760, 0.5, 0.14 * g); break;
      case 'heart': this._bell(t, 880, 0.3, 0.12 * g); this._bell(t + 0.1, 1108, 0.35, 0.12 * g); break;
      case 'crack': this._noise(t, 0.05, 2500, 0.8, 0.5 * g, 'highpass'); this._tone(t, 900 * rand(0.8, 1.2), 300, 0.05, 0.2 * g, 'square'); break;
      case 'wobble': this._tone(t, 180, 240, 0.12, 0.16 * g, 'triangle'); break;
      case 'whoosh': { const c = this.ctx; const n = c.createBufferSource(); n.buffer = this.noiseBuf; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(2400, t + 0.22); const gg = c.createGain(); gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(0.18 * g, t + 0.08); gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.26); n.connect(f); f.connect(gg); gg.connect(this.master); n.start(t); n.stop(t + 0.3); break; }
      case 'hatch': [523, 659, 784, 1047, 1319].forEach((f, i) => this._bell(t + i * 0.09, f, 0.7, 0.16 * g)); break;
      case 'grow': this._tone(t, 300, 1200, 0.5, 0.14 * g, 'triangle'); [784, 988, 1175, 1568].forEach((f, i) => this._bell(t + 0.3 + i * 0.08, f, 0.6, 0.14 * g)); break;
      case 'gift': [659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this._bell(t + i * 0.1, f, 0.5, 0.15 * g)); break;
      case 'egg': [392, 494, 587].forEach((f, i) => this._bell(t + i * 0.12, f, 0.6, 0.14 * g)); break;
      case 'night': [784, 659, 523, 392].forEach((f, i) => this._bell(t + i * 0.22, f, 1.0, 0.12 * g)); break;
      case 'morning': [523, 659, 784, 1047].forEach((f, i) => this._bell(t + i * 0.12, f, 0.6, 0.13 * g)); for (let i = 0; i < 3; i++) this._tone(t + 0.6 + i * 0.13, 2400, 3300, 0.08, 0.07 * g); break;
      case 'whistle': this._tone(t, 1300, 2100, 0.18, 0.2 * g); this._tone(t + 0.2, 1700, 2500, 0.25, 0.2 * g); break;
      case 'bonk': this._tone(t, 300, 130, 0.13, 0.4 * g, 'triangle'); this._noise(t, 0.05, 900, 1, 0.22 * g); this._tone(t + 0.09, 660, 880, 0.12, 0.12 * g); break;
      case 'heal': [659, 784, 988, 1319].forEach((f, i) => this._bell(t + i * 0.08, f, 0.6, 0.15 * g)); break;
      case 'drum': // the toy drum (#107): boom, boom, tak – boom, boom, tak, the dance's two bounces a second
        for (const [dt, k] of [[0, 'b'], [0.25, 'b'], [0.5, 't'], [1, 'b'], [1.25, 'b'], [1.5, 't']]) {
          if (k === 'b') { this._tone(t + dt, 150, 55, 0.3, 0.5 * g, 'sine'); this._noise(t + dt, 0.06, 500, 0.8, 0.25 * g); }
          else { this._noise(t + dt, 0.07, 2600, 1.2, 0.3 * g, 'bandpass'); this._tone(t + dt, 420, 300, 0.07, 0.14 * g, 'triangle'); }
        }
        break;
      case 'drumhit': this._tone(t, 150, 55, 0.3, 0.45 * g, 'sine'); this._noise(t, 0.06, 500, 0.8, 0.22 * g); break; // one boom
      case 'toot': for (const d of [0, 0.3]) { this._tone(t + d, 587, 560, 0.22, 0.1 * g, 'triangle'); this._tone(t + d, 740, 705, 0.22, 0.08 * g, 'triangle'); } break; // the toy train (#106): toot toot, soft
      case 'boop': this._tone(t, 620, 880, 0.07, 0.22 * g, 'triangle'); this._tone(t + 0.09, 880, 1320, 0.09, 0.2 * g, 'triangle'); break; // a nose poke in a game of tag (#21): two quick rising notes
      case 'tweet': this._tone(t, 2900, 3700, 0.05, 0.07 * g, 'triangle'); this._tone(t + 0.08, 3200, 4100, 0.05, 0.06 * g, 'triangle'); this._tone(t + 0.16, 3000, 2500, 0.07, 0.05 * g, 'triangle'); break; // a little bird at the bird bath (#106)
      case 'kraa': this._vocal({ f: 310, wave: 'sawtooth', noise: 0.3, rough: 36, formants: [[1150, 4, 1], [2300, 5, 0.45]], dur: 0.42, drive: 1.5, gain: 0.3 * g, glide: [[0, 1.05], [0.25, 1.22], [1, 0.82]] }, t); break; // the Pteranodon visitor's soft call (#110): a raspy "kraa"
      case 'flutter': for (let i = 0; i < 4; i++) this._noise(t + i * 0.07, 0.05, 1200 + i * 150, 1.4, 0.07 * g, 'bandpass'); break; // the kite's sail in the wind (#107)
      case 'poof': this._noise(t, 0.2, 900, 0.7, 0.3 * g); break;
      case 'bigboing': this._tone(t, 120, 330, 0.22, 0.32 * g, 'triangle'); this._tone(t + 0.03, 240, 170, 0.26, 0.1 * g); this._noise(t, 0.04, 400, 0.8, 0.12 * g); break; // the big ball: a deep, rubbery boing
      case 'thump': this._tone(t, 170, 70, 0.16, 0.42 * g, 'sine'); this._noise(t, 0.08, 450, 0.8, 0.2 * g); this._tone(t + 0.04, 330, 260, 0.08, 0.07 * g, 'triangle'); break; // a seesaw tub lands: a soft, padded bump
      case 'whee': this._tone(t, 420, 1150, 0.42, 0.16 * g, 'triangle'); this._tone(t + 0.02, 840, 2100, 0.36, 0.04 * g, 'sine'); break; // up it goes on the seesaw: a little slide whistle
      case 'sand': for (let i = 0; i < 3; i++) this._noise(t + i * 0.05, 0.09, 1800 + i * 500, 0.9, 0.12 * g, 'bandpass'); break; // a scoop of sand: a soft shhh-shh
      case 'find': this._bell(t, 1047, 0.35, 0.13 * g); this._bell(t + 0.09, 1568, 0.45, 0.12 * g); this._tone(t, 400, 700, 0.06, 0.08 * g, 'triangle'); break; // something turned up in the sand: a little "ta-da"
      case 'gush': { // the geyser (#109): a soft rising whoosh of water and steam, a second and a half
        const c = this.ctx, n = c.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(1500, t + 0.5); f.frequency.exponentialRampToValueAtTime(700, t + 1.5);
        const gg = c.createGain(); gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(0.16 * g, t + 0.35); gg.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
        n.connect(f); f.connect(gg); gg.connect(this.master); n.start(t); n.stop(t + 1.7); break;
      }
      case 'spray': { // the lawn sprinkler: a soft hiss of water for o.dur seconds, with a gentle tick-tick as it turns
        const D = Math.max(1, o.dur ?? 6), c = this.ctx, n = c.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.7; f.frequency.value = 2600;
        const gg = c.createGain(); gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(0.07 * g, t + 0.3); gg.gain.setValueAtTime(0.07 * g, t + D - 0.6); gg.gain.exponentialRampToValueAtTime(0.0001, t + D);
        n.connect(f); f.connect(gg); gg.connect(this.master); n.start(t); n.stop(t + D + 0.05);
        for (let k = 0.4; k < D - 0.4; k += 0.45) this._noise(t + k, 0.02, 3800, 1.5, 0.05 * g, 'highpass');
        break;
      }
      case 'pfft': this._noise(t, 0.16, 260, 0.9, 0.3 * g); this._tone(t, 150, 85, 0.18, 0.16 * g, 'sawtooth'); break; // a small, comical one
      case 'chime': [1568, 1976, 2349, 3136].forEach((f, i) => this._bell(t + i * 0.07, f, 0.9, 0.09 * g)); break; // the crystals: a glassy little run up
      case 'note': { const f = Number.isFinite(o.f) ? o.f : [523, 587, 659, 784, 880, 1047][Math.max(0, Math.min(5, o.n ?? 0))]; this._bell(t, f, 0.8, 0.15 * g); this._bell(t, f * 2, 0.4, 0.04 * g); break; } // a singing stepping stone (December 2026): o.n 0 … 5, a pentatonic step up each (o.f: a frequency of its own, copy the song's 9 stones)
      // (the longer ladder's second wave)
      case 'sea': { // the conch: the soft "whoosh" of the sea, a slow swell up and away
        const c = this.ctx, n = c.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.6; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1100, t + 0.7); f.frequency.linearRampToValueAtTime(400, t + 1.6);
        const gg = c.createGain(); gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(0.16 * g, t + 0.6); gg.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
        n.connect(f); f.connect(gg); gg.connect(this.master); n.start(t); n.stop(t + 1.8);
        break;
      }
      case 'tune': [784, 659, 784, 988, 880, 784, 659, 784].forEach((f, i) => { this._bell(t + i * 0.19, f, 0.4, 0.1 * g); this._tone(t + i * 0.19, f / 2, f / 2, 0.15, 0.05 * g, 'triangle'); }); break; // the carousel: a little fairground waltz, one and a half seconds
      case 'horn': this._tone(t, 220, 214, 0.55, 0.13 * g, 'triangle'); this._tone(t, 330, 322, 0.55, 0.06 * g, 'sine'); break; // the lighthouse: one soft, low "hoooo"
      case 'burner': this._noise(t, 0.45, 380, 0.7, 0.22 * g); this._noise(t + 0.05, 0.35, 1200, 1, 0.05 * g, 'bandpass'); break; // the hot-air balloon's flame: a soft "fwoosh"
      case 'clatter': for (let i = 0; i < 5; i++) { const f = rand(700, 1100); this._tone(t + i * 0.055 + rand(0, 0.03), f, f * 0.7, 0.07, 0.13 * g, 'triangle'); } this._noise(t, 0.12, 900, 0.8, 0.12 * g); break; // the bowling pins go over: a soft wooden clatter
      case 'putt': for (let i = 0; i < 5; i++) this._tone(t + i * 0.1, 95, 70, 0.07, 0.16 * g, 'sawtooth'); break; // the toy digger's little engine: putt-putt-putt
      // (the third wave)
      case 'creak': this._tone(t, 160, 240, 0.22, 0.12 * g, 'sawtooth'); this._tone(t + 0.04, 210, 300, 0.16, 0.05 * g, 'triangle'); break; // the treasure chest's lid: a short, friendly creak
      case 'coins': for (let i = 0; i < 7; i++) this._bell(t + i * 0.06 + rand(0, 0.03), rand(2200, 3300), 0.3, 0.07 * g); break; // gold coins: a bright little jingle
      case 'wahwah': this._tone(t, 520, 390, 0.22, 0.16 * g, 'triangle'); this._tone(t + 0.24, 440, 260, 0.34, 0.16 * g, 'triangle'); break; // a soft comic "oops" (copy the song, a wrong note): two falling notes, never a buzzer
      case 'ready': this._bell(t, 1047, 0.4, 0.13 * g); this._bell(t + 0.14, 1397, 0.5, 0.13 * g); break; // a bright "ding-ding": listen, here it comes again
      case 'twinkle': [1568, 1319, 1175, 1047, 1175, 1568].forEach((f, i) => this._bell(t + i * 0.16, f, 0.7, 0.08 * g)); break; // the snow globe: a music box, a second
      case 'dress': this._bell(t, 988, 0.3, 0.13 * g); this._bell(t + 0.08, 1319, 0.4, 0.13 * g); break;
      case 'shutter': this._noise(t, 0.025, 3200, 0.9, 0.3 * g, 'highpass'); this._tone(t, 2200, 1200, 0.025, 0.08 * g, 'square'); this._noise(t + 0.08, 0.035, 2400, 0.9, 0.22 * g, 'highpass'); break; // the camera (#19): click-clack, short and soft
      case 'rain': // a soft hiss and a pitter-patter (played over and over while it rains: world/weather.js)
        this._noise(t, 0.5, 2600, 0.4, 0.035 * g, 'bandpass');
        for (let i = 0; i < 5; i++) { const f = rand(1500, 3200); this._tone(t + rand(0, 0.4), f, f * 0.6, 0.025, rand(0.015, 0.035) * g); }
        break;
      case 'pour': this._noise(t, 1.1, 1700, 0.9, 0.14 * g, 'bandpass'); this._noise(t + 0.2, 0.8, 900, 1.2, 0.08 * g, 'bandpass'); break; // the watering can
      case 'scrub': for (let i = 0; i < 4; i++) { this._noise(t + i * 0.12, 0.08, 2200 + i * 300, 2, 0.1 * g, 'bandpass'); } this._tone(t + 0.45, 900, 1500, 0.08, 0.06 * g); break; // sponge squeaks
      default: break;
    }
  }

  /**
   * The bell collar's tinkle (#106): a soft high ting, now and then, as a dinosaur wearing it walks.
   * However many walk, never more than one every 0.7 s, and not every step either; quieter than the
   * music, and not "loud" for the microphone.
   */
  _jingle(g = 1) {
    const t = this.ctx.currentTime + 0.005;
    if (t < (this.jingleAt ?? 0) || Math.random() < 0.35) return false;
    this.jingleAt = t + 0.7;
    this.jingles = (this.jingles ?? 0) + 1;
    const f = 2350 * rand(0.96, 1.05);
    this._bell(t, f, 0.32, 0.045 * g);
    this._bell(t + 0.06, f * 1.26, 0.26, 0.03 * g);
    return true;
  }

  // -------------------------------------------------------------- music
  /** Make everybody dance: a bouncy tune for a few seconds. */
  dance(seconds = 4.2) { if (this.ctx) this.danceUntil = this.ctx.currentTime + seconds; }

  _startMusic() {
    const c = this.ctx;
    const PENT = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3, 784.0];
    let next = c.currentTime + 0.3;
    let note = 4;
    const tick = () => {
      if (c.state !== 'running') return;
      while (next < c.currentTime + 0.25) {
        const dancing = c.currentTime < this.danceUntil;
        const night = this.mode === 'night';
        const beat = dancing ? 0.16 : night ? 0.62 : 0.36;
        const s = this.step++;
        if (this.musicOn || dancing) {
          const out = this.musicGain;
          if (dancing) {
            const pat = [0, 2, 4, 2, 5, 4, 2, 4];
            this._bell(next, PENT[pat[s % 8]] * 2, 0.22, 0.16, out);
            if (s % 2 === 0) this._tone(next, 130.8 * (s % 8 < 4 ? 1 : 1.335), 60, 0.14, 0.22, 'triangle', out);
            if (s % 2 === 1) this._noise(next, 0.04, 6000, 1, 0.07, 'highpass', out);
          } else if (night) {
            // sparse music box
            if (s % 2 === 0 || Math.random() < 0.3) {
              note = Math.max(0, Math.min(PENT.length - 1, note + Math.floor(rand(-2, 2.99))));
              this._bell(next, PENT[note] * 2, 1.6, 0.07, out);
            }
            if (s % 8 === 0) this._tone(next, [130.8, 98, 110, 98][(s / 8) % 4 | 0], 60, 2.4, 0.06, 'sine', out);
            if (Math.random() < 0.18) { for (let i = 0; i < 4; i++) this._tone(next + i * 0.07, 4200, 4300, 0.04, 0.012, 'sine', out); } // crickets
          } else {
            if (Math.random() < 0.62) {
              note = Math.max(0, Math.min(PENT.length - 1, note + Math.floor(rand(-2, 2.99))));
              this._bell(next, PENT[note], 0.7, 0.075, out);
            }
            if (s % 8 === 0) this._tone(next, [130.8, 174.6, 146.8, 196][(s / 8) % 4 | 0], 80, 1.4, 0.07, 'triangle', out);
            if (Math.random() < 0.05) { const f = rand(2200, 3200); this._tone(next, f, f * 1.3, 0.07, 0.03, 'sine', out); this._tone(next + 0.1, f * 1.2, f * 1.5, 0.07, 0.03, 'sine', out); } // bird
          }
        }
        next += beat;
      }
    };
    this.musicTimer = setInterval(tick, 80);
  }
}
