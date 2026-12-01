// Synthesised sound: every effect is an oscillator shaped in code, and the music
// is a tiny bass-and-hat sequencer — no audio files, nothing fetched. Safe to call
// before any user gesture: the context is created lazily and guarded everywhere,
// so a headless screenshot run stays silent instead of throwing.
const NOTE = { C2: 65.41, D2: 73.42, E2: 82.41, G2: 98.0, A2: 110.0, C3: 130.81, E3: 164.81, G3: 196.0 };

export function createAudio() {
  let ctx = null;
  let master = null;
  let musicTimer = null;
  let musicOn = false;
  let step = 0;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo, when = 0) {
    const c = ensure();
    if (!c || !master) return;
    try {
      const t0 = c.currentTime + when;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  function noise(dur, vol, lowpass) {
    const c = ensure();
    if (!c || !master) return;
    try {
      const len = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const g = c.createGain();
      g.gain.value = vol;
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start();
    } catch {
      // See above.
    }
  }

  /** The eight effects, each one line in the world code: shoot, hit, boom, shard, power, wave, over, click. */
  const sfx = {
    shoot() { tone(880, 0.07, 'square', 0.10, 320); },
    hit() { tone(160, 0.18, 'sawtooth', 0.22, 60); noise(0.12, 0.18, 900); },
    boom() { noise(0.45, 0.5, 700); tone(90, 0.4, 'sine', 0.4, 35); },
    shard() { tone(1320, 0.09, 'sine', 0.16, 1760); tone(1760, 0.12, 'sine', 0.10, 2200, 0.05); },
    power() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.14, 'triangle', 0.18, 0, i * 0.07)); },
    wave() { tone(NOTE.C3, 0.22, 'triangle', 0.2, 0); tone(NOTE.G3, 0.3, 'triangle', 0.2, 0, 0.18); },
    over() { [NOTE.E3, NOTE.C3, NOTE.A2, NOTE.E2].forEach((f, i) => tone(f, 0.4, 'triangle', 0.2, 0, i * 0.22)); },
    click() { tone(660, 0.05, 'sine', 0.14, 0); },
    boss() { tone(55, 0.7, 'sawtooth', 0.3, 40); noise(0.5, 0.25, 400); },
  };

  // Bass line (C minor walk) + hat tick, one bar of eight eighth-notes, looped.
  const BASS = [NOTE.C2, 0, NOTE.E2, 0, NOTE.G2, 0, NOTE.A2, NOTE.G2];
  function musicStep() {
    if (!musicOn) return;
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
    const bass = BASS[step % 8];
    if (bass) tone(bass, 0.22, 'triangle', 0.30, 0);
    if (step % 2 === 0) noise(0.03, 0.05, 6000);
    step += 1;
  }

  return {
    sfx,
    unlock() { ensure(); },
    toggleMusic() {
      musicOn = !musicOn;
      if (musicOn) {
        ensure();
        if (!musicTimer) musicTimer = setInterval(musicStep, 210);
      } else if (musicTimer) {
        clearInterval(musicTimer);
        musicTimer = null;
      }
      return musicOn;
    },
    musicOn() { return musicOn; },
  };
}
