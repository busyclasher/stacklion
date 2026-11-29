import type { ZoneId } from '../game/constants';
import { audioContext } from './sfx';

/**
 * Generated underwater ambience. No audio files.
 *
 * A fixed set of long-lived nodes (filtered noise "water bed" + two drone oscillators) is created once
 * and only re-tuned when the zone changes, so node count is bounded. Short one-shot events
 * (bubbles, gull, whale, sonar, pulse) are scheduled one at a time and clean themselves up.
 * Ambience is purely decorative: it never reads or drives game state.
 */

interface ZoneMix {
  /** Water-bed level and low-pass cutoff (darker with depth). */
  bed: number;
  cutoff: number;
  /** Slow swell of the water bed (Hz, depth 0..1). */
  swellHz: number;
  swell: number;
  /** Drone level and base pitch. */
  drone: number;
  droneHz: number;
  /** One-shot events and the mean gap between them (ms). */
  events: EventKind[];
  gapMs: number;
}

type EventKind = 'bubbles' | 'gull' | 'shimmer' | 'whale' | 'sonar' | 'creak' | 'pulse';

export const ZONE_MIX: Record<ZoneId, ZoneMix> = {
  surface: { bed: 0.05, cutoff: 1800, swellHz: 0.12, swell: 0.6, drone: 0, droneHz: 110, events: ['gull', 'bubbles'], gapMs: 5000 },
  reef: { bed: 0.045, cutoff: 1100, swellHz: 0.1, swell: 0.35, drone: 0.006, droneHz: 98, events: ['bubbles', 'shimmer'], gapMs: 3200 },
  twilight: { bed: 0.04, cutoff: 600, swellHz: 0.07, swell: 0.25, drone: 0.014, droneHz: 73, events: ['whale', 'bubbles'], gapMs: 6500 },
  deep: { bed: 0.035, cutoff: 380, swellHz: 0.05, swell: 0.2, drone: 0.016, droneHz: 61, events: ['sonar', 'creak'], gapMs: 5500 },
  abyss: { bed: 0.03, cutoff: 240, swellHz: 0.04, swell: 0.15, drone: 0.018, droneHz: 49, events: ['pulse', 'pulse', 'sonar'], gapMs: 4200 },
};

const MASTER = 0.9;
const FADE_S = 1.2;
const CROSSFADE_S = 2.5;
const MAX_LIVE_EVENTS = 4;

export interface AmbienceStats {
  playing: boolean;
  zone: ZoneId;
  liveEvents: number;
  eventsPlayed: number;
  persistentNodes: number;
}

class Ambience {
  private c: AudioContext | null = null;
  private master: GainNode | null = null;
  private bedGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private swellOsc: OscillatorNode | null = null;
  private swellDepth: GainNode | null = null;
  private drones: OscillatorNode[] = [];
  private droneGain: GainNode | null = null;
  private zone: ZoneId = 'surface';
  private enabled = false;
  private hidden = false;
  private timer = 0;
  private live = 0;
  private played = 0;
  private persistent = 0;

  /** Turn ambience on or off. Turning on must happen from (or after) a user gesture for audio to start. */
  setEnabled(on: boolean) {
    this.enabled = on;
    this.update();
  }

  /** Pause when the tab is hidden. */
  setHidden(hidden: boolean) {
    this.hidden = hidden;
    this.update();
  }

  setZone(zone: ZoneId) {
    if (zone === this.zone) return;
    this.zone = zone;
    if (this.c && this.active()) this.tune(CROSSFADE_S);
  }

  stats(): AmbienceStats {
    return { playing: this.active() && !!this.c, zone: this.zone, liveEvents: this.live, eventsPlayed: this.played, persistentNodes: this.persistent };
  }

  private active() {
    return this.enabled && !this.hidden;
  }

  private update() {
    if (this.active()) {
      if (!this.build()) return;
      void this.c!.resume?.().catch(() => {});
      if (this.c!.state !== 'running') this.resumeOnGesture();
      this.tune(0.05);
      this.master!.gain.cancelScheduledValues(this.c!.currentTime);
      this.master!.gain.setTargetAtTime(MASTER, this.c!.currentTime, FADE_S / 3);
      this.schedule();
    } else {
      window.clearTimeout(this.timer);
      this.timer = 0;
      if (this.c && this.master) {
        this.master.gain.cancelScheduledValues(this.c.currentTime);
        this.master.gain.setTargetAtTime(0, this.c.currentTime, 0.15);
      }
    }
  }

  /** Autoplay rules: if the context could not start, try again on the next tap or key press. */
  private gestureHooked = false;
  private resumeOnGesture() {
    if (this.gestureHooked) return;
    this.gestureHooked = true;
    const go = () => {
      window.removeEventListener('pointerdown', go, true);
      window.removeEventListener('keydown', go, true);
      this.gestureHooked = false;
      if (this.active() && this.c) void this.c.resume().catch(() => {});
    };
    window.addEventListener('pointerdown', go, true);
    window.addEventListener('keydown', go, true);
  }

  /** Create the persistent graph once. Returns false if audio is unavailable. */
  private build(): boolean {
    if (this.c) return true;
    const c = audioContext();
    if (!c) return false;
    try {
      const master = c.createGain();
      master.gain.value = 0;
      master.connect(c.destination);

      // Water bed: looping brown noise through a low-pass filter, with a slow swell.
      const len = c.sampleRate * 4;
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        d[i] = last * 3.5;
      }
      // Fade the loop seam.
      for (let i = 0; i < 2000; i++) {
        const k = i / 2000;
        d[i] *= k;
        d[len - 1 - i] *= k;
      }
      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      const bedGain = c.createGain();
      const swellOsc = c.createOscillator();
      const swellDepth = c.createGain();
      swellOsc.connect(swellDepth).connect(bedGain.gain);
      src.connect(filter).connect(bedGain).connect(master);

      // Drone: two slightly detuned sines.
      const droneGain = c.createGain();
      droneGain.gain.value = 0;
      droneGain.connect(master);
      const drones = [0, 1].map((i) => {
        const o = c.createOscillator();
        o.type = 'sine';
        o.detune.value = i ? 7 : -7;
        o.connect(droneGain);
        return o;
      });

      src.start();
      swellOsc.start();
      drones.forEach((o) => o.start());
      Object.assign(this, { c, master, bedGain, filter, swellOsc, swellDepth, drones, droneGain });
      this.persistent = 9;
      return true;
    } catch {
      return false;
    }
  }

  private tune(seconds: number) {
    const c = this.c!;
    const m = ZONE_MIX[this.zone];
    const t = c.currentTime;
    const k = seconds / 3;
    this.filter!.frequency.setTargetAtTime(m.cutoff, t, k);
    this.bedGain!.gain.setTargetAtTime(m.bed, t, k);
    this.swellOsc!.frequency.setTargetAtTime(m.swellHz, t, k);
    this.swellDepth!.gain.setTargetAtTime(m.bed * m.swell, t, k);
    this.droneGain!.gain.setTargetAtTime(m.drone, t, k);
    this.drones.forEach((o, i) => o.frequency.setTargetAtTime(m.droneHz * (i ? 1.5 : 1), t, k));
  }

  private schedule() {
    if (this.timer || !this.active()) return;
    const m = ZONE_MIX[this.zone];
    const wait = m.gapMs * (0.6 + Math.random() * 0.8);
    this.timer = window.setTimeout(() => {
      this.timer = 0;
      if (!this.active() || !this.c) return;
      const list = ZONE_MIX[this.zone].events;
      this.event(list[Math.floor(Math.random() * list.length)]);
      this.schedule();
    }, wait);
  }

  /** One short sound. Every node it creates is stopped and released within a few seconds. */
  private event(kind: EventKind) {
    const c = this.c!;
    if (this.live >= MAX_LIVE_EVENTS || c.state !== 'running') return;
    const t = c.currentTime + 0.02;
    const out = c.createGain();
    out.connect(this.master!);
    let end = t;
    const tone = (f0: number, f1: number, start: number, dur: number, vol: number, type: OscillatorType = 'sine') => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, start);
      o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), start + dur);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(vol, start + Math.min(0.05, dur / 3));
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      o.connect(g).connect(out);
      o.start(start);
      o.stop(start + dur + 0.05);
      end = Math.max(end, start + dur + 0.05);
    };
    switch (kind) {
      case 'bubbles':
        for (let i = 0; i < 3 + Math.floor(Math.random() * 4); i++) {
          const f = 500 + Math.random() * 600;
          tone(f, f * 1.8, t + i * (0.06 + Math.random() * 0.1), 0.06, 0.03);
        }
        break;
      case 'gull':
        tone(1500, 1100, t, 0.18, 0.012, 'triangle');
        tone(1600, 1150, t + 0.25, 0.22, 0.01, 'triangle');
        break;
      case 'shimmer':
        [1568, 2093, 2637].forEach((f, i) => tone(f, f, t + i * 0.12, 0.5, 0.006, 'triangle'));
        break;
      case 'whale':
        tone(210, 120, t, 2.6, 0.03);
        tone(420, 240, t, 2.6, 0.008);
        break;
      case 'sonar':
        tone(1180, 1170, t, 1.8, 0.018);
        tone(1180, 1170, t + 0.9, 1.4, 0.006);
        break;
      case 'creak':
        tone(140, 95, t, 0.9, 0.02, 'sawtooth');
        break;
      case 'pulse':
        tone(58, 44, t, 0.35, 0.06);
        tone(58, 44, t + 0.4, 0.3, 0.045);
        break;
    }
    this.live++;
    this.played++;
    window.setTimeout(() => {
      this.live--;
      try {
        out.disconnect();
      } catch {
        /* already gone */
      }
    }, (end - c.currentTime) * 1000 + 100);
  }
}

export const ambience = new Ambience();

// Read-only hook for browser tests (no control surface).
(globalThis as { __deepDiveAmbience?: () => AmbienceStats }).__deepDiveAmbience = () => ambience.stats();
