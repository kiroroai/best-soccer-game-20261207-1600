// Synthesised sound only, no audio files. Everything is guarded so the game
// plays fine when audio is unavailable (headless screenshots, muted tabs).
export function createAudio() {
  const audio = { ctx: null, rainGain: null, enabled: false };

  audio.unlock = function unlock() {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audio.ctx = new AC();
      audio.enabled = true;
      audio.startRain();
    } catch (e) {
      audio.ctx = null;
    }
  };

  // Rain ambience: looped filtered noise, quiet enough to sit under play.
  audio.startRain = function startRain() {
    try {
      const ctx = audio.ctx;
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      const gain = ctx.createGain();
      gain.gain.value = 0.045;
      audio.rainGain = gain;
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start();
    } catch (e) { /* rain is ambience, never fatal */ }
  };

  function blip(freq, dur, type, vol, slideTo) {
    if (!audio.ctx || !audio.enabled) return;
    try {
      const ctx = audio.ctx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur + 0.02);
    } catch (e) { /* sound is garnish */ }
  }

  // Boot thump: low sine drop, like a ball struck clean.
  audio.kick = function kick(power) {
    blip(150 + power * 60, 0.12, 'sine', 0.5, 55);
  };

  audio.pass = function pass() {
    blip(220, 0.07, 'triangle', 0.25, 140);
  };

  // Referee whistle: two-tone square, short blast or long blast.
  audio.whistle = function whistle(long) {
    if (!audio.ctx || !audio.enabled) return;
    const dur = long ? 0.9 : 0.22;
    blip(2350, dur, 'square', 0.12);
    setTimeout(() => blip(2350, dur * 0.8, 'square', 0.10), long ? 120 : 0);
  };

  // Crowd cheer: burst of filtered noise swells, then fades.
  audio.cheer = function cheer() {
    if (!audio.ctx || !audio.enabled) return;
    try {
      const ctx = audio.ctx;
      const len = ctx.sampleRate * 1.4;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1100;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.35, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.4);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start();
    } catch (e) { /* garnish */ }
  };

  return audio;
}
