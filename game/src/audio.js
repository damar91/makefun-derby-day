// Tiny WebAudio sounds, all synthesised: a boot thump for kicks, a two-tone whistle for
// kick-off and full time, and a noise swell for a goal. No audio files, nothing loads.
// Everything is guarded: a browser that refuses an AudioContext simply stays silent.

export function createSound() {
  let ctx = null;
  function ensure() {
    if (ctx) return ctx;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
    return ctx;
  }
  function blip(freq, seconds, type, gain, when = 0) {
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ac.currentTime + when);
    amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + when + seconds);
    osc.connect(amp).connect(ac.destination);
    osc.start(ac.currentTime + when);
    osc.stop(ac.currentTime + when + seconds);
  }
  return {
    unlock() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') ac.resume();
    },
    kick() {
      blip(120, 0.09, 'square', 0.12);
    },
    whistle(long = false) {
      blip(2350, long ? 0.5 : 0.16, 'square', 0.05);
      if (long) blip(2350, 0.5, 'square', 0.05, 0.22);
    },
    cheer() {
      const ac = ensure();
      if (!ac) return;
      const length = ac.sampleRate * 0.9;
      const buffer = ac.createBuffer(1, length, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const src = ac.createBufferSource();
      src.buffer = buffer;
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      const amp = ac.createGain();
      amp.gain.value = 0.16;
      src.connect(filter).connect(amp).connect(ac.destination);
      src.start();
      blip(660, 0.3, 'triangle', 0.06);
      blip(880, 0.4, 'triangle', 0.06, 0.12);
    },
  };
}
