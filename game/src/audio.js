// Synthesised sound effects, built with the Web Audio API alone — no audio
// files, no network. Everything is guarded: nothing plays before the first user
// gesture creates the audio context, and a missing context is never an error.

export function createAudio() {
  let ctx = null;
  let master = null;

  /** Create the context on the first gesture; safe to call any time. */
  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx || !master) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ctx.currentTime + dur);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch {
      // A sound that cannot play is never worth breaking the game over.
    }
  }

  function noise(dur, vol, lowpass) {
    if (!ctx || !master) return;
    try {
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = ctx.createGain();
      gain.gain.value = vol;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start();
    } catch {
      // As above: silence is better than a crash.
    }
  }

  return {
    unlock,
    /** A clean hit: a thump with a bright snap on top. */
    hit(heavy) {
      tone(heavy ? 110 : 170, 0.12, 'triangle', heavy ? 0.9 : 0.6, 55);
      noise(0.08, heavy ? 0.5 : 0.3, heavy ? 900 : 1600);
    },
    /** A blocked hit: a duller wooden knock. */
    block() {
      tone(220, 0.07, 'square', 0.25, 140);
      noise(0.05, 0.2, 700);
    },
    jump() {
      tone(280, 0.12, 'sine', 0.25, 520);
    },
    fireball() {
      tone(520, 0.22, 'sawtooth', 0.22, 130);
      noise(0.18, 0.15, 2400);
    },
    ko() {
      tone(90, 0.55, 'triangle', 0.9, 38);
      noise(0.4, 0.5, 500);
      tone(55, 0.7, 'sine', 0.7, 30);
    },
    round() {
      tone(392, 0.1, 'square', 0.3);
      setTimeout(() => tone(523, 0.16, 'square', 0.3), 110);
    },
    select() {
      tone(660, 0.08, 'sine', 0.35, 880);
    },
  };
}
