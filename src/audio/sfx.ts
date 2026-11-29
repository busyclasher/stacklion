/**
 * Tiny synthesised sound effects. No audio files.
 * Sound is off by default and only plays after the player turns it on (a user gesture),
 * which also satisfies browser autoplay rules. Any failure is silently ignored.
 */
export type Sfx = 'select' | 'correct' | 'wrong' | 'descend' | 'results' | 'lowOxygen';

let ac: AudioContext | null = null;

/** Shared context for effects and ambience. Created lazily; resumed when possible. Never throws. */
export function audioContext(): AudioContext | null {
  return context();
}

/** True once a context exists (used by tests to check nothing starts while sound is off). */
export function hasAudioContext(): boolean {
  return ac !== null;
}

function context(): AudioContext | null {
  try {
    if (!ac) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ac = new Ctor();
    }
    if (ac.state === 'suspended') void ac.resume().catch(() => {});
    return ac;
  } catch {
    return null;
  }
}

function tone(c: AudioContext, freq: number, start: number, dur: number, type: OscillatorType, vol: number, endFreq?: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(c.destination);
  o.start(start);
  o.stop(start + dur + 0.02);
}

/** How many times each effect actually started (read-only hook for browser tests). */
const played: Partial<Record<Sfx, number>> = {};
(globalThis as { __deepDiveSfx?: () => Partial<Record<Sfx, number>> }).__deepDiveSfx = () => ({ ...played });

export function playSfx(kind: Sfx, enabled: boolean) {
  if (!enabled) return;
  const c = context();
  if (!c) return;
  played[kind] = (played[kind] ?? 0) + 1;
  try {
    const t = c.currentTime + 0.01;
    switch (kind) {
      case 'select':
        tone(c, 740, t, 0.05, 'square', 0.03);
        break;
      case 'correct':
        [659, 880, 1319].forEach((f, i) => tone(c, f, t + i * 0.07, 0.16, 'triangle', 0.09));
        break;
      case 'wrong':
        tone(c, 247, t, 0.18, 'triangle', 0.08);
        tone(c, 185, t + 0.12, 0.26, 'triangle', 0.07);
        break;
      case 'descend':
        tone(c, 520, t, 0.6, 'sine', 0.06, 140);
        for (let i = 0; i < 5; i++) tone(c, 900 + Math.random() * 700, t + 0.08 + i * 0.09, 0.05, 'sine', 0.025);
        break;
      case 'lowOxygen':
        // Two soft rising bubbles: noticeable, not an alarm.
        tone(c, 330, t, 0.09, 'sine', 0.07, 620);
        tone(c, 390, t + 0.11, 0.09, 'sine', 0.055, 720);
        break;
      case 'results':
        [523, 659, 784, 1047].forEach((f, i) => tone(c, f, t + i * 0.1, 0.22, 'triangle', 0.08));
        break;
    }
  } catch {
    /* audio unavailable */
  }
}
