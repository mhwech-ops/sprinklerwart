// Ton und Vibration fuer den Timer (alles lokal, kein Netz)
let ctx: AudioContext | null = null;

/** Muss einmal durch eine Nutzeraktion ausgeloest werden (iOS/Android Autoplay-Regeln). */
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    /* ohne Ton weiter */
  }
}

export function beep(times = 2, freq = 880) {
  try {
    unlockAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let i = 0; i < times; i++) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, now + i * 0.4);
      g.gain.exponentialRampToValueAtTime(0.35, now + i * 0.4 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.4 + 0.3);
      o.connect(g).connect(ctx.destination);
      o.start(now + i * 0.4);
      o.stop(now + i * 0.4 + 0.32);
    }
  } catch {
    /* ignore */
  }
}

export function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* ignore */
  }
}
