// Synthesised match sound: whistle, kick, post and a reacting crowd.
// No audio files — everything is WebAudio, started on the first click.
export function createAudio() {
  let ctx = null, crowdGain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch { return false; }
    // Crowd bed: filtered noise at a low murmur.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer; source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass"; filter.frequency.value = 700; filter.Q.value = 0.6;
    crowdGain = ctx.createGain(); crowdGain.gain.value = 0.025;
    source.connect(filter).connect(crowdGain).connect(ctx.destination);
    source.start();
    return true;
  }
  function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null) {
    if (!ensure() || muted) return;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + dur);
  }
  return {
    start: ensure,
    toggleMute() { muted = !muted; if (crowdGain) crowdGain.gain.value = muted ? 0 : 0.025; return muted; },
    kick(power = 0.5) { tone(120 + power * 60, 0.12, "triangle", 0.16, 55); },
    whistle(long = false) {
      tone(2350, long ? 0.7 : 0.22, "square", 0.045);
      if (long) setTimeout(() => tone(2350, 0.5, "square", 0.045), 260);
    },
    post() { tone(880, 0.35, "sine", 0.1, 660); },
    goal() {
      if (!ensure() || muted) return;
      crowdGain.gain.cancelScheduledValues(ctx.currentTime);
      crowdGain.gain.setValueAtTime(0.16, ctx.currentTime);
      crowdGain.gain.exponentialRampToValueAtTime(0.03, ctx.currentTime + 2.6);
      [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.4, "triangle", 0.1), i * 130));
    },
  };
}
