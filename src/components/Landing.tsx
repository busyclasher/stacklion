import type { Ref } from 'react';
import type { Settings } from '../game/storage';
import type { PracticeMode } from '../game/types';
import { PixelText } from './PixelText';

export const MODE_INFO: Record<PracticeMode, { name: string; blurb: string; tag: string }> = {
  explorer: { name: 'Explorer', blurb: 'Mixed questions at your own pace. Pick a difficulty.', tag: 'Untimed' },
  focus: { name: 'Focus', blurb: 'Drill one skill: complexity, data structures, algorithms or problem solving.', tag: 'Timed or untimed' },
  sprint: { name: 'Interview Sprint', blurb: 'Seven timed questions. Right and wrong stay hidden until the end.', tag: 'Timed · feedback at end' },
  recovery: { name: 'Recovery', blurb: 'Revisit the skills you missed, plus questions due for review.', tag: 'Untimed' },
};
const MODE_ORDER: PracticeMode[] = ['explorer', 'focus', 'sprint', 'recovery'];

export type DailyStatus =
  | { kind: 'new' }
  | { kind: 'active'; round: number; dateKey: string; today: boolean }
  | { kind: 'done'; depth: number };

interface Props {
  daily: DailyStatus;
  dateKey: string;
  streak: number;
  settings: Settings;
  storageAvailable: boolean;
  notice: string | null;
  saveFailed: boolean;
  diverSlot: Ref<HTMLDivElement>;
  onDaily: () => void;
  /** Why Recovery is unavailable, or null when it can start. */
  recoveryBlocked: string | null;
  onMode: (m: PracticeMode) => void;
  onLog: () => void;
  onGuide: () => void;
  /** Field Guide entries logged so far. */
  guide: { logged: number; total: number };
  onSetting: (k: keyof Settings, v: boolean) => void;
}

export function Landing({ daily, dateKey, streak, settings, storageAvailable, notice, saveFailed, diverSlot, recoveryBlocked, onDaily, onMode, onLog, onGuide, guide, onSetting }: Props) {
  const primary =
    daily.kind === 'new'
      ? 'Begin Dive'
      : daily.kind === 'active'
        ? `Resume Dive${daily.today ? '' : ` · ${daily.dateKey}`} · Round ${daily.round}/7`
        : "View Today's Dive";
  return (
    <main className="landing">
      <header className="title">
        <h1>
          <PixelText text="DEEP DIVE" className="logo" shadow="#0b2a4a" />
        </h1>
        <p className="tagline">Seven coding interview questions. Each correct answer takes you 1,000 m deeper.</p>
      </header>

      <div className="diver-slot landing-slot" ref={diverSlot} aria-hidden="true" />

      <section className="panel start" aria-label="Start a dive">
        {notice && (
          <p className="note warn" role="status">
            {notice}
          </p>
        )}
        {saveFailed && storageAvailable && (
          <p className="note warn" role="status">
            Your last change couldn’t be saved (browser storage is full or blocked).
          </p>
        )}
        <div className="daily-line">
          <span className="chip">Daily · {dateKey} UTC</span>
          {streak > 0 && <span className="chip chip-gold">🔥 {streak}-day streak</span>}
        </div>
        <button type="button" className="btn btn-primary btn-big" onClick={onDaily} autoFocus>
          {primary}
        </button>
        {daily.kind === 'active' && (
          <p className="note">
            Your oxygen kept running while you were away.
            {!daily.today && ` This dive counts for ${daily.dateKey}. Today's dive unlocks once you finish it.`}
          </p>
        )}
        {daily.kind === 'done' && <p className="note">You've done today's dive. A new one starts at 00:00 UTC.</p>}
        <ul className="rules">
          <li>
            <b>7</b> rounds, easy → hard
          </li>
          <li>
            <b>+1,000 m</b> &amp; <b>+100 XP</b> per correct answer
          </li>
          <li>
            Oxygen is your timer. When it runs out, the round ends.
          </li>
        </ul>

        <h2 className="modes-title">Practice modes</h2>
        <p className="note">Practice never changes your daily result or streak.</p>
        <ul className="modes">
          {MODE_ORDER.map((m) => {
            const blocked = m === 'recovery' ? recoveryBlocked : null;
            return (
              <li key={m}>
                <button
                  type="button"
                  className={`mode-card mode-${m}`}
                  onClick={() => onMode(m)}
                  disabled={!!blocked}
                  aria-labelledby={`mode-${m}-name`}
                  aria-describedby={`mode-${m}-tag mode-${m}-desc`}
                >
                  <span className="mode-name" id={`mode-${m}-name`}>
                    {MODE_INFO[m].name}
                  </span>
                  <span className="mode-tag" id={`mode-${m}-tag`}>
                    {MODE_INFO[m].tag}
                  </span>
                  <span className="mode-blurb" id={`mode-${m}-desc`}>
                    {blocked ?? MODE_INFO[m].blurb}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="landing-links">
          <button type="button" className="btn btn-ghost" onClick={onLog}>
            Dive Log · skill sonar
          </button>
          <button type="button" className="btn btn-ghost" onClick={onGuide}>
            Field Guide · {guide.logged}/{guide.total}
          </button>
        </div>

        <fieldset className="settings">
          <legend>Settings</legend>
          <Toggle label="Sound effects" checked={settings.sound} onChange={(v) => onSetting('sound', v)} />
          <Toggle label="Background music" checked={settings.music} onChange={(v) => onSetting('music', v)} />
          <Toggle label="Ocean ambience" checked={settings.ambience} onChange={(v) => onSetting('ambience', v)} />
          <Toggle label="Reduce motion" checked={settings.reduceMotion} onChange={(v) => onSetting('reduceMotion', v)} />
        </fieldset>
        {settings.muted && (settings.sound || settings.ambience || settings.music) && (
          <p className="note">
            Sound is muted.{' '}
            <button type="button" className="link-btn" onClick={() => onSetting('muted', false)}>
              Unmute
            </button>
          </p>
        )}
        {!storageAvailable && (
          <p className="note warn" role="note">
            This browser isn't letting the game save, so progress and streaks won't be kept. You can still play.
          </p>
        )}
      </section>
    </main>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-ui" aria-hidden="true" />
      <span>{label}</span>
    </label>
  );
}
