// Synthesized WebAudio sound: no audio files, every effect is built from
// oscillators and filtered noise at play time.
export function createAudio() {
  let ctx = null;
  let master = null;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return ctx;
  }

  function tone(freqFrom, freqTo, seconds, type, volume) {
    const ac = ensureContext();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    const now = ac.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  function noise(seconds, volume, filterFreq) {
    const ac = ensureContext();
    if (!ac) return;
    const frames = Math.max(1, Math.floor(ac.sampleRate * seconds));
    const buffer = ac.createBuffer(1, frames, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ac.createBufferSource();
    source.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = filterFreq;
    const gain = ac.createGain();
    const now = ac.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    source.connect(filter).connect(gain).connect(master);
    source.start(now);
  }

  return {
    unlock() {
      ensureContext();
    },
    kick(power) {
      tone(150, 55, 0.09, "sine", 0.25 + power * 0.4);
    },
    pass() {
      tone(210, 90, 0.06, "sine", 0.22);
    },
    tackle() {
      noise(0.08, 0.2, 900);
    },
    post() {
      tone(1180, 1150, 0.28, "triangle", 0.3);
    },
    whistle(times) {
      for (let i = 0; i < times; i += 1) {
        setTimeout(() => tone(2350, 2250, 0.16, "square", 0.12), i * 220);
      }
    },
    goalCheer() {
      noise(1.4, 0.5, 700);
      setTimeout(() => tone(392, 392, 0.14, "triangle", 0.2), 60);
      setTimeout(() => tone(523, 523, 0.14, "triangle", 0.2), 200);
      setTimeout(() => tone(659, 659, 0.3, "triangle", 0.24), 340);
    },
    save() {
      noise(0.35, 0.3, 500);
    },
  };
}
