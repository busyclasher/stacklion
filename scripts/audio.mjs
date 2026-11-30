// Audio lifecycle checks (audio-lifecycle-stress skill). Mocked browser checks only:
// they prove when sound is started, stopped and counted, not how it sounds.
// Usage: node scripts/audio.mjs [url]
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
import { QUESTIONS } from '../src/content/questions.ts';
import { startPractice } from './lib.mjs';

const URL = process.argv[2] ?? 'http://127.0.0.1:5173/';
const bank = new Map(QUESTIONS.map((q) => [q.id, q]));
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--autoplay-policy=user-gesture-required'] });
const results = [];
const expect = (c, m) => {
  if (!c) throw new Error(m);
};

// Count AudioContexts and the persistent ambience graph (buffer sources) the page creates.
const COUNT = () => {
  window.__ctxCount = 0;
  window.__bufferSources = 0;
  const Real = window.AudioContext;
  if (!Real) return;
  window.AudioContext = class extends Real {
    constructor(...a) {
      super(...a);
      window.__ctxCount++;
      window.__lastCtx = this;
      const orig = this.createBufferSource.bind(this);
      this.createBufferSource = () => (window.__bufferSources++, orig());
    }
  };
};

async function scenario(id, title, fn, { init = [], clock = true, route = null, ignore = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  for (const s of [COUNT, ...init]) await ctx.addInitScript(s);
  if (clock) await ctx.clock.install({ time: new Date('2026-11-29T15:00:00Z') });
  if (route) await ctx.route(route.pattern, route.handler);
  const page = await ctx.newPage();
  const errors = [];
  const requests = [];
  page.on('request', (r) => requests.push(r.url()));
  page.__requests = requests;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !(ignore && ignore.test(m.text())) && errors.push(m.text()));
  try {
    await page.goto(URL);
    await fn(page, ctx);
    expect(!errors.length, `errors: ${errors.join(' | ')}`);
    results.push({ id, title, status: 'PASS' });
    console.log('PASS', id, title);
  } catch (e) {
    results.push({ id, title, status: 'FAIL', error: e.message });
    console.log('FAIL', id, title, '\n   ', e.message);
  }
  await ctx.close();
}

const stats = (page) => page.evaluate(() => ({ mus: window.__deepDiveMusic?.(), amb: window.__deepDiveAmbience?.(), sfx: window.__deepDiveSfx?.() ?? {}, ctx: window.__ctxCount, bufs: window.__bufferSources }));
const toggle = (page, label) => page.locator('label.toggle', { hasText: label }).click();
async function answer(page, correct) {
  await page.locator('form.question').waitFor();
  const id = (await page.locator('form.question h2').getAttribute('id')).replace(/^prompt-/, '');
  const q = bank.get(id);
  if (q.format === 'choice') await page.locator(`label[for="${id}-c${correct ? q.answerIndex : (q.answerIndex + 1) % q.choices.length}"]`).click();
  else await page.locator('.typed-input').fill(correct ? q.canonical : 'wrong');
  await page.getByRole('button', { name: 'Lock in answer' }).click();
  return q;
}

await scenario('AU-01', 'Fresh profile: effects and ambience stay off through a whole dive (only music is on by default)', async (page) => {
  await startPractice(page);
  for (let i = 0; i < 7; i++) {
    await answer(page, i % 2 === 0);
    await page.locator('section.feedback .btn-primary').click();
  }
  await page.locator('section.results').waitFor();
  const s = await stats(page);
  expect(Object.values(s.sfx).every((n) => n === 0), `effects played while off: ${JSON.stringify(s.sfx)}`);
  expect(!s.amb.playing && s.amb.eventsPlayed === 0, 'ambience playing while off');
  expect(s.ctx <= 1, `more than one AudioContext: ${s.ctx}`);
});

await scenario('AU-02', 'Ambience: starts on the toggle gesture, one graph, toggling 30× creates no extra contexts or water beds', async (page) => {
  await toggle(page, 'Ocean ambience');
  let s = await stats(page);
  expect(s.ctx === 1 && s.bufs === 1 && s.amb.playing && s.amb.zone === 'surface', `after on: ${JSON.stringify(s)}`);
  for (let i = 0; i < 30; i++) await toggle(page, 'Ocean ambience');
  s = await stats(page);
  expect(s.ctx === 1 && s.bufs === 1 && s.amb.persistentNodes === 9, `after 30 toggles: ${JSON.stringify(s)}`);
  expect(s.amb.playing, 'on + 30 toggles should leave ambience on');
  const sfx = s.sfx.select ?? 0;
  expect(sfx === 0, `ambience toggle played effects: ${sfx}`);
}, { clock: false });

await scenario('AU-03', 'Ambience follows the shown zone: deeper on correct answers; Sprint stays at the surface until results', async (page) => {
  await toggle(page, 'Ocean ambience');
  await startPractice(page);
  const zones = [];
  for (let i = 0; i < 7; i++) {
    await answer(page, true);
    await page.locator('section.feedback .btn-primary').click();
    await page.waitForTimeout(800);
    zones.push((await stats(page)).amb.zone);
  }
  expect(zones.includes('reef') && zones.includes('twilight') && zones.at(-1) === 'abyss', `zones: ${zones}`);
  await page.getByRole('button', { name: 'Surface' }).click();
  await page.waitForTimeout(200);
  expect((await stats(page)).amb.zone === 'surface', 'did not return to surface ambience on home');
  await page.getByRole('button', { name: 'Interview Sprint', exact: true }).click();
  await page.getByRole('button', { name: 'Start dive' }).click();
  for (let i = 0; i < 6; i++) {
    await answer(page, true);
    expect((await stats(page)).amb.zone === 'surface', 'Sprint ambience changed zone mid-run (would leak grading)');
  }
  await answer(page, true);
  await page.locator('section.results').waitFor();
  await page.waitForTimeout(800);
  expect((await stats(page)).amb.zone === 'abyss', 'Sprint results did not reveal the depth in ambience');
}, { clock: false });

await scenario('AU-04', 'Low-oxygen cue: exactly 7 cues in the last 10 s of a timed question, none after the timeout', async (page, ctx) => {
  await toggle(page, 'Sound effects');
  await startPractice(page, { timed: true });
  const left = await page.evaluate(() => {
    const t = document.querySelector('.oxygen-num')?.textContent ?? '';
    return parseInt(t, 10) * 1000;
  });
  await ctx.clock.fastForward(left - 12_000);
  expect(((await stats(page)).sfx.lowOxygen ?? 0) === 0, 'cue played before 10 s left');
  await ctx.clock.runFor(14_000);
  await page.locator('section.feedback').waitFor();
  const n = (await stats(page)).sfx.lowOxygen ?? 0;
  expect(n === 7, `expected 7 cues, got ${n}`);
  await ctx.clock.runFor(15_000);
  expect(((await stats(page)).sfx.lowOxygen ?? 0) === 7, 'cue kept playing during feedback');
});

await scenario('AU-05', 'No low-oxygen cue when untimed, when answered early, or when muted from the dive screen', async (page, ctx) => {
  await toggle(page, 'Sound effects');
  await startPractice(page, { timed: false });
  await ctx.clock.runFor(120_000);
  expect(((await stats(page)).sfx.lowOxygen ?? 0) === 0, 'cue in untimed round');
  await page.getByRole('button', { name: 'Exit' }).click();
  await page.getByRole('button', { name: 'Surface' }).click();
  await startPractice(page, { timed: true });
  await answer(page, true); // answered at once → feedback
  await ctx.clock.runFor(120_000);
  expect(((await stats(page)).sfx.lowOxygen ?? 0) === 0, 'cue after answering');
  await page.locator('section.feedback .btn-primary').click();
  await page.waitForTimeout(50);
  await ctx.clock.runFor(1_000);
  await page.getByRole('button', { name: 'Mute' }).click();
  expect(await page.getByRole('button', { name: 'Unmute' }).getAttribute('aria-pressed') === 'true', 'mute not pressed');
  const before = (await stats(page)).sfx;
  await ctx.clock.runFor(120_000);
  await page.locator('section.feedback').waitFor();
  const after = (await stats(page)).sfx;
  expect((after.lowOxygen ?? 0) === 0 && (after.wrong ?? 0) === (before.wrong ?? 0), `sound while muted: ${JSON.stringify(after)}`);
});

await scenario('AU-06', 'Mute in the dive screen silences ambience, persists, and the landing offers Unmute', async (page) => {
  await toggle(page, 'Ocean ambience');
  await startPractice(page);
  await page.getByRole('button', { name: 'Mute' }).click();
  expect(!(await stats(page)).amb.playing, 'ambience still playing when muted');
  await page.reload();
  expect(!(await stats(page)).amb.playing, 'mute did not persist');
  await page.getByRole('button', { name: 'Unmute' }).click();
  expect((await stats(page)).amb.playing, 'Unmute on landing did not resume ambience');
}, { clock: false });

await scenario('AU-07', 'Hidden tab pauses ambience and its event scheduler; visible again resumes', async (page) => {
  await toggle(page, 'Ocean ambience');
  const hide = (h) =>
    page.evaluate((h) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      document.dispatchEvent(new Event('visibilitychange'));
    }, h);
  await hide(true);
  const a = (await stats(page)).amb;
  await page.waitForTimeout(7000);
  const b = (await stats(page)).amb;
  expect(!a.playing && b.eventsPlayed === a.eventsPlayed, `events while hidden: ${a.eventsPlayed} → ${b.eventsPlayed}`);
  await hide(false);
  expect((await stats(page)).amb.playing, 'did not resume');
}, { clock: false });

await scenario('AU-08', 'Saved "ambience on" with autoplay blocked: no errors on load, resumes after the first tap', async (page) => {
  await toggle(page, 'Ocean ambience');
  await page.reload(); // new document: no user activation yet
  const before = await page.evaluate(() => window.__lastCtx?.state ?? 'none');
  await page.locator('h1').click(); // a gesture
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => window.__lastCtx?.state ?? 'none');
  console.log(`    context before gesture: ${before}, after: ${after}`);
  expect(before !== 'running', `audio started without a gesture (state ${before})`);
  expect(after === 'running', `did not resume after a tap (state ${after})`);
}, {
  clock: false,
  // Simulate a strict autoplay policy: contexts start suspended and resume() only works after a tap.
  init: [
    () => {
      let gestured = false;
      window.addEventListener('pointerdown', () => (gestured = true), true);
      window.addEventListener('keydown', () => (gestured = true), true);
      const Real = window.AudioContext;
      window.AudioContext = class extends Real {
        constructor(...a) {
          super(...a);
          if (!gestured) void super.suspend();
        }
        resume() {
          return gestured ? super.resume() : Promise.reject(new DOMException('blocked', 'NotAllowedError'));
        }
      };
    },
  ],
});

await scenario('AU-09', 'Web Audio unavailable: toggles still work and a full dive completes without errors', async (page) => {
  await toggle(page, 'Sound effects');
  await toggle(page, 'Ocean ambience');
  await startPractice(page);
  for (let i = 0; i < 7; i++) {
    await answer(page, true);
    await page.locator('section.feedback .btn-primary').click();
  }
  await page.locator('section.results').waitFor();
}, { init: [() => { delete window.AudioContext; delete window.webkitAudioContext; }], clock: false });

await scenario('AU-10', 'Ambience one-shot events stay bounded over 40 s (≤4 live, persistent nodes fixed)', async (page) => {
  await toggle(page, 'Ocean ambience');
  let maxLive = 0;
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(1000);
    const s = (await stats(page)).amb;
    maxLive = Math.max(maxLive, s.liveEvents);
  }
  const s = await stats(page);
  expect(maxLive <= 4 && s.amb.persistentNodes === 9 && s.amb.eventsPlayed > 0, `maxLive ${maxLive}, ${JSON.stringify(s.amb)}`);
}, { clock: false });

// ───────── background music (public/audio/seabed-drift.mp3) ─────────
const TRACK_AUDIOS = () => {
  window.__audios = [];
  const Real = window.Audio;
  window.Audio = function (...a) {
    const el = new Real(...a);
    window.__audios.push(el);
    return el;
  };
  window.Audio.prototype = Real.prototype;
};
const musicReqs = (page) => page.__requests.filter((u) => u.includes('seabed-drift')).length;

// Strict autoplay for these checks: media play() refused and AudioContexts held suspended until the first tap.
const STRICT_AUTOPLAY = () => {
  let gestured = false;
  const mark = () => (gestured = true);
  window.addEventListener('pointerdown', mark, true);
  window.addEventListener('keydown', mark, true);
  const realPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    return gestured ? realPlay.call(this) : Promise.reject(new DOMException('blocked', 'NotAllowedError'));
  };
  const Real = window.AudioContext;
  window.AudioContext = class extends Real {
    constructor(...a) {
      super(...a);
      if (!gestured) void super.suspend();
    }
    resume() {
      return gestured ? super.resume() : Promise.reject(new DOMException('blocked', 'NotAllowedError'));
    }
  };
};
const tap = (page) => page.locator('h1').click();
const musicOn = (page) => page.waitForFunction(() => window.__deepDiveMusic().playing && window.__lastCtx?.state === 'running', null, { timeout: 10000 });

await scenario('MU-01', 'Music on by default: silent before any interaction, starts by itself on the first tap', async (page) => {
  await page.waitForTimeout(800);
  expect(await page.getByRole('switch', { name: 'Background music' }).isChecked(), 'music switch not on by default');
  const before = await page.evaluate(() => ({ m: window.__deepDiveMusic().playing, c: window.__lastCtx?.state ?? 'none' }));
  expect(!before.m && before.c !== 'running', `sound before a gesture: ${JSON.stringify(before)}`);
  await tap(page);
  await musicOn(page);
}, { clock: false, init: [TRACK_AUDIOS, STRICT_AUTOPLAY] });

await scenario('MU-01b', 'Pressing Begin Dive (the usual first tap) also starts the music', async (page) => {
  await page.getByRole('button', { name: 'Begin Dive' }).click();
  await page.locator('form.question').waitFor();
  await musicOn(page);
}, { clock: false, init: [TRACK_AUDIOS, STRICT_AUTOPLAY] });

await scenario('MU-01c', 'Turning music off is remembered across reloads; turning it on again plays at once', async (page) => {
  await tap(page);
  await musicOn(page);
  await toggle(page, 'Background music');
  await page.waitForTimeout(200);
  expect(!(await stats(page)).mus.playing, 'still playing after switching off');
  await page.reload();
  await tap(page);
  await page.waitForTimeout(800);
  expect(!(await page.getByRole('switch', { name: 'Background music' }).isChecked()) && !(await stats(page)).mus.playing, 'off choice not remembered');
  await toggle(page, 'Background music');
  await musicOn(page);
}, { clock: false, init: [TRACK_AUDIOS, STRICT_AUTOPLAY] });

await scenario('MU-02', 'Music gets muffled with depth, mute and hidden tab pause it, no repeated downloads', async (page) => {
  await tap(page);
  await musicOn(page);
  let s = (await stats(page)).mus;
  expect(s.webAudio && s.zone === 'surface' && musicReqs(page) >= 1, `after start: ${JSON.stringify(s)}`);
  await startPractice(page);
  for (let i = 0; i < 4; i++) {
    await answer(page, true);
    await page.locator('section.feedback .btn-primary').click();
  }
  await page.waitForTimeout(900);
  s = (await stats(page)).mus;
  expect(s.zone !== 'surface' && s.playing, `zone did not follow the dive: ${JSON.stringify(s)}`);
  await page.getByRole('button', { name: 'Mute' }).click();
  await page.waitForTimeout(200);
  expect(!(await stats(page)).mus.playing, 'still playing when muted');
  await page.getByRole('button', { name: 'Unmute' }).click();
  await page.waitForFunction(() => window.__deepDiveMusic().playing);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(200);
  const paused = await page.evaluate(() => window.__audios.every((a) => a.paused));
  expect(paused && !(await stats(page)).mus.playing, 'hidden tab kept music playing');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForFunction(() => window.__deepDiveMusic().playing);
  expect(musicReqs(page) <= 4, `track re-downloaded repeatedly: ${musicReqs(page)} requests`);
}, { clock: false, init: [TRACK_AUDIOS, STRICT_AUTOPLAY] });

await scenario('MU-03', 'Seamless loop: at 108 s a second voice fades in, then the first finishes and stops', async (page) => {
  await tap(page);
  await musicOn(page);
  await page.evaluate(() => {
    window.__audios.find((x) => !x.paused).currentTime = 107;
  });
  await page.waitForFunction(() => window.__deepDiveMusic().voices === 2, null, { timeout: 8000 });
  expect((await stats(page)).mus.loops === 1, 'loop not counted');
  await page.evaluate(() => {
    const old = window.__audios.find((x) => !x.paused && x.currentTime > 100);
    if (old) old.currentTime = 115.5;
  });
  await page.waitForFunction(() => window.__deepDiveMusic().voices === 1, null, { timeout: 8000 });
  const after = await page.evaluate(() => window.__audios.map((a) => ({ paused: a.paused, t: Math.round(a.currentTime) })));
  const playing = after.filter((a) => !a.paused);
  expect(playing.length === 1 && playing[0].t < 20, `after loop: ${JSON.stringify(after)}`);
}, { clock: false, init: [TRACK_AUDIOS, STRICT_AUTOPLAY] });

await scenario('MU-04', 'Track missing (404): no page errors, no retry loop, a dive completes', async (page) => {
  await tap(page);
  await page.waitForTimeout(800);
  const s = (await stats(page)).mus;
  expect(!s.playing && s.errors >= 1 && s.errors <= 4, `expected a bounded load error: ${JSON.stringify(s)}`);
  await startPractice(page);
  for (let i = 0; i < 7; i++) {
    await answer(page, true);
    await page.locator('section.feedback .btn-primary').click();
  }
  await page.locator('section.results').waitFor();
  expect((await stats(page)).mus.errors <= 4, 'kept retrying the missing file');
}, { clock: false, init: [TRACK_AUDIOS, STRICT_AUTOPLAY], route: { pattern: '**/seabed-drift.mp3', handler: (r) => r.fulfill({ status: 404, body: '' }) }, ignore: /404|Failed to load resource/ });

await browser.close();
writeFileSync('docs/qa/audio-browser-results.json', JSON.stringify({ url: URL, browser: 'Chrome headless, --autoplay-policy=user-gesture-required', note: 'Mocked/instrumented checks; no listening test', results }, null, 2));
const failed = results.filter((r) => r.status !== 'PASS');
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
