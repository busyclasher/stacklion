import type { Ref } from 'react';
import type { Settings } from '../game/storage';
import { PixelText } from './PixelText';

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
  onPractice: () => void;
  onSetting: (k: keyof Settings, v: boolean) => void;
}

export function Landing({ daily, dateKey, streak, settings, storageAvailable, notice, saveFailed, diverSlot, onDaily, onPractice, onSetting }: Props) {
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
        <button type="button" className="btn btn-secondary" onClick={onPractice}>
          Practice dive {settings.untimedPractice ? '(untimed)' : ''}
        </button>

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

        <fieldset className="settings">
          <legend>Settings</legend>
          <Toggle label="Sound effects" checked={settings.sound} onChange={(v) => onSetting('sound', v)} />
          <Toggle label="Untimed practice" checked={settings.untimedPractice} onChange={(v) => onSetting('untimedPractice', v)} />
          <Toggle label="Reduce motion" checked={settings.reduceMotion} onChange={(v) => onSetting('reduceMotion', v)} />
        </fieldset>
        {!storageAvailable && (
          <p className="note warn" role="note">
            This browser isn't letting the game save, so progress and streaks won't be kept. You can still play.
          </p>
        )}
      </section>
    </main>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-ui" aria-hidden="true" />
      <span>{label}</span>
    </label>
  );
}
