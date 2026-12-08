// Tiny Web Audio synth: whistle, kick thump, pass tap and a filtered-noise goal cheer.
// No audio files, no network. M toggles mute.
export function createAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain, slideTo) {
    const c = ensure(); if (!c || muted) return;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + dur);
  }
  function noise(dur, gain, freq) {
    const c = ensure(); if (!c || muted) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.7;
    const g = c.createGain(); g.gain.value = gain;
    src.connect(f).connect(g).connect(c.destination); src.start();
  }
  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    whistle(long) { tone(2350, long ? 0.55 : 0.22, 'square', 0.05); if (long) setTimeout(() => tone(2350, 0.4, 'square', 0.05), 260); },
    kick(power) { tone(120, 0.12, 'sine', 0.22 + power * 0.2, 45); noise(0.06, 0.08, 700); },
    pass() { tone(210, 0.07, 'sine', 0.1, 90); },
    tackle() { noise(0.09, 0.12, 420); },
    cheer() { noise(1.15, 0.34, 950); noise(0.8, 0.2, 1500); tone(523, 0.35, 'triangle', 0.07); setTimeout(() => tone(659, 0.35, 'triangle', 0.07), 120); setTimeout(() => tone(784, 0.5, 'triangle', 0.08), 240); },
    click() { tone(660, 0.05, 'triangle', 0.06); },
  };
}
