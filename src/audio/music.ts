import type { ZoneId } from '../game/constants';
import { audioContext } from './sfx';

/**
 * Background music: "Seabed Drift" (public/audio/seabed-drift.mp3, 116.5 s, trailing silence trimmed).
 *
 * - Streamed with <audio> (not decoded into memory) and fetched only when music is first switched on.
 * - Seamless loop: the track fades out on its own from ~105 s, so at LOOP_AT a second element starts
 *   from 0 and fades in over CROSSFADE_S while the first finishes its fade.
 * - Depth: a low-pass filter closes as the shown zone gets deeper, so the music sounds more muffled.
 * - Any failure (missing file, offline, blocked autoplay, no Web Audio) is swallowed; the game is unaffected.
 */
export const MUSIC_SRC = '/audio/seabed-drift.mp3';
export const LOOP_AT = 108;
export const CROSSFADE_S = 4;
/** About -9 dB: the track is mastered loud (-12.9 LUFS) and sits under the effects. */
export const MUSIC_LEVEL = 0.35;
export const ZONE_CUTOFF: Record<ZoneId, number> = { surface: 18000, reef: 7000, twilight: 3200, deep: 1700, abyss: 1000 };

export interface MusicStats {
  playing: boolean;
  zone: ZoneId;
  loaded: boolean;
  loops: number;
  errors: number;
  /** Elements currently playing (2 only during a crossfade). */
  voices: number;
  webAudio: boolean;
}

interface Voice {
  el: HTMLAudioElement;
  gain: GainNode | null;
}

/** Has the page had a user gesture yet? Unknown (older browsers) counts as yes; play() then decides. */
function hasInteracted(): boolean {
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  return ua ? ua.hasBeenActive : true;
}

/** Actually producing sound: not paused, not failed, has data. */
const sounding = (v: Voice) => !v.el.paused && !v.el.error && v.el.readyState >= 2;

class Music {
  private enabled = false;
  private hidden = false;
  private zone: ZoneId = 'surface';
  private voices: Voice[] = [];
  private cur = 0;
  private filter: BiquadFilterNode | null = null;
  private master: GainNode | null = null;
  private c: AudioContext | null = null;
  private loops = 0;
  private errors = 0;
  private gestureHooked = false;
  /** Set when the file fails to load; cleared (and the file retried) when music is switched on again. */
  private failed = false;

  setEnabled(on: boolean) {
    if (on && !this.enabled && this.failed) {
      this.failed = false;
      for (const v of this.voices) v.el.load();
    }
    this.enabled = on;
    this.update();
  }

  setHidden(hidden: boolean) {
    this.hidden = hidden;
    this.update();
  }

  setZone(zone: ZoneId) {
    if (zone === this.zone) return;
    this.zone = zone;
    if (this.filter && this.c) this.filter.frequency.setTargetAtTime(ZONE_CUTOFF[zone], this.c.currentTime, 0.8);
  }

  stats(): MusicStats {
    return {
      playing: this.active() && this.voices.some(sounding),
      zone: this.zone,
      loaded: this.voices.length > 0,
      loops: this.loops,
      errors: this.errors,
      voices: this.voices.filter(sounding).length,
      webAudio: !!this.filter,
    };
  }

  private active() {
    return this.enabled && !this.hidden;
  }

  private update() {
    if (!this.active()) {
      for (const v of this.voices) v.el.pause();
      if (this.master && this.c) this.master.gain.setTargetAtTime(0, this.c.currentTime, 0.1);
      return;
    }
    // Nothing is downloaded before the player's first tap or key press (it couldn't be heard yet anyway).
    if (!this.voices.length && !hasInteracted()) return this.resumeOnGesture();
    if (!this.voices.length && !this.build()) return;
    if (this.master && this.c) {
      void this.c.resume?.().catch(() => {});
      // Autoplay: until the first tap the context stays suspended (silent), so start properly on that tap.
      if (this.c.state !== 'running') this.resumeOnGesture();
      this.master.gain.cancelScheduledValues(this.c.currentTime);
      this.master.gain.setTargetAtTime(MUSIC_LEVEL, this.c.currentTime, 0.4);
    }
    // Resume whatever was playing (both voices if paused mid-crossfade), else the current one.
    const resumable = this.voices.filter((v) => v.el.currentTime > 0 && !v.el.ended);
    for (const v of resumable.length ? resumable : [this.voices[this.cur]]) this.play(v);
  }

  private build(): boolean {
    try {
      this.c = audioContext();
      if (this.c) {
        this.master = this.c.createGain();
        this.master.gain.value = 0;
        this.filter = this.c.createBiquadFilter();
        this.filter.type = 'lowpass';
        this.filter.Q.value = 0.5;
        this.filter.frequency.value = ZONE_CUTOFF[this.zone];
        this.filter.connect(this.master).connect(this.c.destination);
      }
      // Only the first voice loads now; the second loads when the first loop crossfade starts.
      this.voices = [this.voice('auto'), this.voice('none')];
      return true;
    } catch {
      this.errors++;
      return false;
    }
  }

  private voice(preload: 'auto' | 'none'): Voice {
    const el = new Audio();
    el.preload = preload;
    el.src = MUSIC_SRC;
    let gain: GainNode | null = null;
    if (this.c && this.filter) {
      try {
        gain = this.c.createGain();
        this.c.createMediaElementSource(el).connect(gain).connect(this.filter);
      } catch {
        gain = null;
      }
    }
    if (!gain) el.volume = MUSIC_LEVEL; // no Web Audio: plain volume, no depth filter
    const v: Voice = { el, gain };
    el.addEventListener('error', () => {
      this.errors++;
      this.failed = true;
      el.pause();
    });
    el.addEventListener('timeupdate', () => this.onTime(v));
    el.addEventListener('ended', () => {
      el.currentTime = 0;
      // If the crossfade never started (e.g. tab throttled), restart here so music never just stops.
      if (this.voices[this.cur] === v && this.active()) {
        this.loops++;
        this.play(v);
      }
    });
    return v;
  }

  private onTime(v: Voice) {
    if (this.voices[this.cur] !== v || !this.active() || v.el.currentTime < LOOP_AT) return;
    const next = this.voices[1 - this.cur];
    this.cur = 1 - this.cur;
    this.loops++;
    next.el.preload = 'auto';
    next.el.currentTime = 0;
    if (next.gain && this.c) {
      const t = this.c.currentTime;
      next.gain.gain.cancelScheduledValues(t);
      next.gain.gain.setValueAtTime(0.0001, t);
      next.gain.gain.exponentialRampToValueAtTime(1, t + CROSSFADE_S);
    }
    this.play(next);
  }

  private play(v: Voice) {
    if (this.failed) return;
    v.el.play().catch((e: unknown) => {
      if ((e as DOMException)?.name === 'NotAllowedError') this.resumeOnGesture();
      else if ((e as DOMException)?.name !== 'AbortError') this.errors++;
    });
  }

  /** Autoplay blocked: try again on the next tap or key press. */
  private resumeOnGesture() {
    if (this.gestureHooked) return;
    this.gestureHooked = true;
    const go = () => {
      window.removeEventListener('pointerdown', go, true);
      window.removeEventListener('keydown', go, true);
      this.gestureHooked = false;
      if (this.active() && this.c) void this.c.resume().catch(() => {});
      this.update();
    };
    window.addEventListener('pointerdown', go, true);
    window.addEventListener('keydown', go, true);
  }
}

export const music = new Music();

(globalThis as { __deepDiveMusic?: () => MusicStats }).__deepDiveMusic = () => music.stats();
