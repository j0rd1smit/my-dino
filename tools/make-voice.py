# Helper of tools/make-voice.mjs (run it through that: it sets up the venv and the model and writes the job).
#   python make-voice.py render <job.json>   renders every item of the job with Piper to a trimmed, levelled MP3
#   python make-voice.py score <job.json>    Whisper round trip: what a listener-machine hears in each clip
#   python make-voice.py retake <job.json>   a clip Whisper mishears is recorded again (up to `takes` times), the best kept
# The job: { model, speaker, length, items: [{ text, out }] } for render; { lang, result, items: [{ key, ref, file }] }
# for score; both together ({ …, items: [{ key, text, ref, out }] }) for retake.
import io, json, sys, time, wave, warnings

warnings.filterwarnings('ignore')
import numpy as np

RATE = 22050      # Piper's medium and high voices speak at 22.05 kHz: no resampling
KBPS = 32         # MP3 mono 32 kbit/s (MPEG-2 layer III at 22.05 kHz): about 4 kB a second, clear speech
TARGET_RMS = -19  # dBFS over the voiced part: every clip as loud as the next
PEAK = -1.5       # dBFS: never louder than this


def db(x):
    return 20 * np.log10(max(float(x), 1e-9))


def tidy(pcm):
    """Trim the silence at both ends (a short breath of room is left), level the loudness, fade the edges."""
    x = pcm.astype(np.float32) / 32768
    if not len(x):
        return x
    win = int(RATE * 0.01)
    n = len(x) // win
    frames = x[: n * win].reshape(n, win) if n else x.reshape(1, -1)
    rms = np.sqrt((frames ** 2).mean(axis=1) + 1e-12)
    loud = np.where(20 * np.log10(rms) > db(np.abs(x).max()) - 40)[0]
    if len(loud):
        a = max(0, loud[0] * win - int(RATE * 0.04))
        b = min(len(x), (loud[-1] + 1) * win + int(RATE * 0.12))
        x = x[a:b]
        voiced = rms[loud[0]: loud[-1] + 1]
        voiced = voiced[20 * np.log10(voiced) > db(voiced.max()) - 30]
        level = float(np.sqrt((voiced ** 2).mean())) if len(voiced) else float(np.sqrt((x ** 2).mean()))
        gain = 10 ** ((TARGET_RMS - db(level)) / 20)
        gain = min(gain, 10 ** (PEAK / 20) / max(float(np.abs(x).max()), 1e-6))
        x = x * gain
    f = min(len(x) // 2, int(RATE * 0.006))
    if f:
        ramp = np.linspace(0, 1, f, dtype=np.float32)
        x[:f] *= ramp
        x[-f:] *= ramp[::-1]
    return x


def mp3(x):
    import lameenc
    e = lameenc.Encoder()
    e.set_bit_rate(KBPS)
    e.set_in_sample_rate(RATE)
    e.set_out_sample_rate(RATE)
    e.set_channels(1)
    e.set_quality(2)  # (2 = high quality, slow; the clips are short)
    pcm = np.clip(x * 32767, -32768, 32767).astype('<i2').tobytes()
    return bytes(e.encode(pcm) + e.flush())


class Voice:
    """A Piper voice with the job's settings: say(text) → one take, trimmed and levelled (float, RATE)."""

    def __init__(self, job):
        from piper import PiperVoice, SynthesisConfig
        self.v = PiperVoice.load(job['model'])
        if self.v.config.sample_rate != RATE:
            sys.exit(f"{job['model']}: speaks at {self.v.config.sample_rate} Hz, the clips are {RATE} Hz (resampling is not built in)")
        self.cfg = SynthesisConfig(speaker_id=job.get('speaker'), length_scale=job.get('length', 1.0), sentence_silence=0.25)

    def say(self, text):
        buf = io.BytesIO()
        with wave.open(buf, 'wb') as w:
            self.v.synthesize_wav(text, w, self.cfg)
        buf.seek(0)
        with wave.open(buf) as w:
            return tidy(np.frombuffer(w.readframes(w.getnframes()), np.int16))


class Ear:
    """Whisper as a stand-in listener: hear(mp3 bytes) → (what it heard, word error rate, character error rate)."""

    def __init__(self, lang, size='small'):
        import re, unicodedata
        import jiwer
        from faster_whisper import WhisperModel
        self.lang, self.jiwer = lang, jiwer
        self.m = WhisperModel(size, device='cpu', compute_type='int8')
        nums = {'nl': 'een twee drie vier vijf zes zeven acht negen tien', 'en': 'one two three four five six seven eight nine ten'}[lang].split()

        def norm(s):
            s = unicodedata.normalize('NFKD', s.lower())
            s = ''.join(c for c in s if not unicodedata.combining(c))
            s = s.replace('t. rex', 't rex').replace('-', ' ')
            s = re.sub(r"[^\w\s]", ' ', s)
            return ' '.join(nums[int(w) - 1] if w.isdigit() and 1 <= int(w) <= 10 else w for w in s.split())
        self.norm = norm

    def hear(self, data, ref):
        import av
        r, parts = av.AudioResampler(format='s16', layout='mono', rate=16000), []
        with av.open(io.BytesIO(data)) as c:
            for f in c.decode(audio=0):
                parts += [g.to_ndarray().reshape(-1) for g in r.resample(f)]
            parts += [g.to_ndarray().reshape(-1) for g in r.resample(None)]
        pad = np.zeros(int(16000 * 0.6), np.float32)  # (Whisper makes things up for a word with no room round it)
        x = np.concatenate([pad, np.concatenate(parts).astype(np.float32) / 32768, pad])
        segs, _ = self.m.transcribe(x, language=self.lang, beam_size=5, condition_on_previous_text=False)
        hyp = ' '.join(s.text for s in segs).strip()
        a, b = self.norm(ref), self.norm(hyp) or 'x'
        return hyp, round(self.jiwer.wer(a, b), 3), round(self.jiwer.cer(a, b), 3)


def render(job):
    v = Voice(job)
    t0, secs = time.time(), 0.0
    for i, it in enumerate(job['items']):
        x = v.say(it['text'])
        secs += len(x) / RATE
        with open(it['out'], 'wb') as f:
            f.write(mp3(x))
        if (i + 1) % 20 == 0 or i + 1 == len(job['items']):
            print(f"  {i + 1}/{len(job['items'])} clips, {secs:.0f} s of speech, {time.time() - t0:.0f} s", flush=True)


def score(job):
    ear, out = Ear(job['lang'], job.get('whisper', 'small')), []
    for it in job['items']:
        hyp, wer, cer = ear.hear(open(it['file'], 'rb').read(), it['ref'])
        out.append({'key': it['key'], 'heard': hyp, 'wer': wer, 'cer': cer})
    json.dump(out, open(job['result'], 'w'), ensure_ascii=False, indent=1)


def retake(job):
    """Piper is not the same twice (it adds noise on purpose): a take Whisper mishears is recorded again, up to
    `takes` times, and the take it hears best is kept (the clip keeps its name: same text, same voice, same settings)."""
    v, ear, out = Voice(job), Ear(job['lang'], job.get('whisper', 'small')), []
    for i, it in enumerate(job['items']):
        best = (*ear.hear(open(it['out'], 'rb').read(), it['ref']), None)
        first, n = best, 0
        while best[1] > 0 and n < job.get('takes', 3):
            n += 1
            data = mp3(v.say(it['text']))
            got = (*ear.hear(data, it['ref']), data)
            if (got[1], got[2]) < (best[1], best[2]):
                best = got
        if best[3] is not None:
            with open(it['out'], 'wb') as f:
                f.write(best[3])
        out.append({'key': it['key'], 'before': first[0], 'wer0': first[1], 'heard': best[0], 'wer': best[1], 'cer': best[2], 'takes': n, 'kept': 'new' if best[3] is not None else 'old'})
        if (i + 1) % 20 == 0 or i + 1 == len(job['items']):
            print(f"  {i + 1}/{len(job['items'])} clips listened to, {sum(o['kept'] == 'new' for o in out)} recorded again", flush=True)
    json.dump(out, open(job['result'], 'w'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    what, path = sys.argv[1], sys.argv[2]
    {'render': render, 'score': score, 'retake': retake}[what](json.load(open(path)))
