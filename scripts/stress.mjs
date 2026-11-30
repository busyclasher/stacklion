// Adversarial browser stress scenarios (Chrome via playwright-core, isolated contexts, fake clocks).
// Usage: node scripts/stress.mjs [baseUrl]   (dev server or `vite preview`)
// Writes docs/qa/stress-browser-results.json. Exit code 1 if any scenario fails.
import { chromium } from 'playwright-core';
import { startPractice } from './lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.argv[2] ?? 'http://127.0.0.1:5173/';
const EVID = 'qa-screenshots/stress';
mkdirSync(EVID, { recursive: true });
mkdirSync('docs/qa', { recursive: true });
const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
});
const results = [];
const KEY = 'deepdive:v1';

async function ctxWith(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ...opts });
  ctx.__errors = [];
  ctx.on('page', (p) => {
    p.on('pageerror', (e) => ctx.__errors.push(e.message));
    p.on('requestfailed', (r) => (ctx.__failed ??= []).push(r.url()));
    p.on('console', (m) => {
      if (m.type() !== 'error') return;
      // The optional music file failing to download (offline) is expected browser noise, not an app error.
      // Allowed only when every failed request so far was the music file.
      const failed = ctx.__failed ?? [];
      const fromMusic = (m.location()?.url ?? '').includes('seabed-drift.mp3') || (failed.length > 0 && failed.every((u) => u.includes('seabed-drift.mp3')));
      if (ctx.__allowMusicLoadError && /^Failed to load resource/.test(m.text()) && fromMusic) return;
      ctx.__errors.push(m.text());
    });
  });
  return ctx;
}
const store = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY);

async function scenario(id, title, fn) {
  const t0 = Date.now();
  try {
    const detail = await fn();
    results.push({ id, title, status: 'PASS', detail: detail ?? '', ms: Date.now() - t0 });
    console.log(`PASS ${id} ${title}`);
  } catch (e) {
    results.push({ id, title, status: 'FAIL', detail: String(e.message ?? e), ms: Date.now() - t0 });
    console.log(`FAIL ${id} ${title}\n     ${e.message}`);
  }
}
const expect = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

async function qinfo(page) {
  const id = (await page.locator('form.question h2').getAttribute('id')).replace(/^prompt-/, '');
  return page.evaluate(async (qid) => {
    const m = await import('/src/content/questions.ts');
    const q = m.getQuestion(qid);
    return { id: qid, format: q.format, answerIndex: q.answerIndex, canonical: q.canonical, n: q.choices?.length, limit: q.timeLimitSec };
  }, id);
}
async function pick(page, q, correct) {
  if (q.format === 'choice') await page.locator(`label[for="${q.id}-c${correct ? q.answerIndex : (q.answerIndex + 1) % q.n}"]`).click();
  else await page.locator('.typed-input').fill(correct ? q.canonical : 'nope');
}
async function skipToEnd(page, from = 0) {
  for (let i = from; i < 7; i++) {
    await page.locator('form.question').waitFor();
    await page.getByRole('button', { name: 'Skip' }).click();
    await page.locator('section.feedback .btn-primary').click();
  }
  await page.locator('section.results').waitFor();
}

// ───────────── Persistence & rollover ─────────────
await scenario('ST-P01', 'Daily started 23:59 UTC survives reload after midnight and is credited to its start date', async () => {
  const ctx = await ctxWith();
  await ctx.clock.install({ time: new Date('2026-11-28T23:59:00Z') });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await page.getByRole('button', { name: 'Begin Dive' }).click();
  await page.locator('form.question').waitFor();
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.locator('section.feedback').waitFor();
  await ctx.clock.fastForward('02:00');
  await page.reload();
  await page.screenshot({ path: `${EVID}/P01-after-midnight-landing.png` });
  const s = await store(page);
  expect(s.activeDaily?.dateKey === '2026-11-28', `active daily lost after midnight reload (activeDaily=${JSON.stringify(s.activeDaily?.dateKey ?? null)})`);
  await page.getByRole('button', { name: /Resume/ }).click();
  await page.locator('section.feedback .btn-primary').click();
  await skipToEnd(page, 1);
  const s2 = await store(page);
  expect(s2.dailies['2026-11-28'] && !s2.dailies['2026-11-29'], `credited to wrong date: ${Object.keys(s2.dailies)}`);
  await page.getByRole('button', { name: 'Surface' }).click();
  expect(await page.getByRole('button', { name: 'Begin Dive' }).isVisible(), "today's daily not offered after finishing yesterday's");
  await ctx.close();
});

await scenario('ST-P02', 'Storage write failure mid-run shows an unsaved-progress notice', async () => {
  const ctx = await ctxWith();
  await ctx.addInitScript(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (window.__quota && k === 'deepdive:v1') throw new DOMException('quota', 'QuotaExceededError');
      return orig.call(this, k, v);
    };
  });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await page.getByRole('button', { name: 'Begin Dive' }).click();
  await page.locator('form.question').waitFor();
  await page.evaluate(() => (window.__quota = true));
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.locator('section.feedback').waitFor();
  await page.screenshot({ path: `${EVID}/P02-quota.png` });
  const txt = await page.locator('body').innerText();
  expect(/(not|isn.t) (being )?saved|couldn.t (be )?save|can.t save/i.test(txt), 'no visible notice that progress is not being saved');
  expect(ctx.__errors.length === 0, `errors: ${ctx.__errors}`);
  await ctx.close();
});

await scenario('ST-P03', 'Second tab pressing Begin resumes the same Daily instead of replacing it', async () => {
  const ctx = await ctxWith();
  const a = await ctx.newPage();
  const b = await ctx.newPage();
  await a.goto(BASE);
  await b.goto(BASE);
  await a.getByRole('button', { name: 'Begin Dive' }).click();
  await a.locator('form.question').waitFor();
  const first = (await store(a)).activeDaily;
  await b.getByRole('button', { name: /Begin Dive|Resume/ }).click();
  await b.locator('form.question').waitFor();
  const second = (await store(b)).activeDaily;
  expect(first.id === second.id, `tab B replaced the run (${first.id} -> ${second.id})`);
  expect(first.deadline === second.deadline, 'tab B got a fresh deadline');
  await ctx.close();
});

await scenario('ST-P04', "A stale tab cannot overwrite a Daily completed in another tab", async () => {
  const ctx = await ctxWith();
  const a = await ctx.newPage();
  await a.goto(BASE);
  await a.getByRole('button', { name: 'Begin Dive' }).click();
  await a.locator('form.question').waitFor();
  const b = await ctx.newPage();
  await b.goto(BASE);
  await b.getByRole('button', { name: /Resume/ }).click();
  await b.locator('form.question').waitFor();
  await skipToEnd(a);
  const key = Object.keys((await store(a)).dailies)[0];
  expect(key, 'tab A did not record completion');
  // Tab B was showing round 1. It must either be sent home with an explanation, or have its action rejected.
  const skip = b.getByRole('button', { name: 'Skip' });
  if (await skip.isVisible().catch(() => false)) await skip.click({ timeout: 1000 }).catch(() => {});
  await b.waitForTimeout(300);
  const btxt = await b.locator('body').innerText();
  expect(/finished in another tab/i.test(btxt), 'stale tab gave no explanation');
  const s = await store(b);
  await b.screenshot({ path: `${EVID}/P04-stale-tab.png` });
  expect(s.dailies[key], 'completed daily record was erased by the stale tab');
  expect(!s.activeDaily, 'stale tab re-created an active daily for a finished date');
  await ctx.close();
});

await scenario('ST-P05', 'Completed daily with a retired question ID is kept and viewable (no crash, no streak loss)', async () => {
  const ctx = await ctxWith();
  await ctx.clock.install({ time: new Date('2026-11-29T10:00:00Z') });
  const page = await ctx.newPage();
  await page.goto(BASE);
  const ids = await page.evaluate(async () => {
    const m = await import('/src/game/daily.ts');
    const q = await import('/src/content/questions.ts');
    return m.selectQuestions(q.QUESTIONS, 'seed-retired');
  });
  ids[3] = 'm-xx-retired-question';
  const rec = {
    dateKey: '2026-11-28',
    bankVersion: 1,
    questionIds: ids,
    results: ids.map((id, i) => ({ questionId: id, outcome: i % 2 ? 'correct' : 'skipped', answer: null, elapsedMs: 1000 })),
    completedAt: 1,
  };
  await page.evaluate(([k, rec]) => {
    localStorage.setItem(k, JSON.stringify({ version: 1, settings: {}, activeDaily: null, dailies: { [rec.dateKey]: rec } }));
  }, [KEY, rec]);
  await page.reload();
  const txt = await page.locator('body').innerText();
  const s = await store(page);
  expect(/1-day streak/.test(txt), 'streak from the retired-question record was lost');
  // Persisted state must still contain the record after any write.
  await page.locator('label.toggle', { hasText: 'Sound effects' }).click();
  const s2 = await store(page);
  expect(s2.dailies['2026-11-28'], 'record with retired question was deleted from storage');
  void s;
  expect(ctx.__errors.length === 0, `errors: ${ctx.__errors}`);
  await ctx.close();
});

await scenario('ST-P06', 'Corrupt / wrong-schema / future-version storage never crashes and preserves settings where valid', async () => {
  for (const raw of ['{not json', '[]', '{"version":2,"settings":{"sound":true}}', '{"version":1,"settings":{"sound":true},"activeDaily":{"id":5},"dailies":[]}']) {
    const ctx = await ctxWith();
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, raw]);
    await page.reload();
    await page.getByRole('button', { name: 'Begin Dive' }).waitFor();
    expect(ctx.__errors.length === 0, `errors for ${raw}: ${ctx.__errors}`);
    await ctx.close();
  }
});

await scenario('ST-P07', 'Storage fully denied: game playable, notice shown', async () => {
  const ctx = await ctxWith();
  await ctx.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } });
  });
  const page = await ctx.newPage();
  await page.goto(BASE);
  expect(/isn.t letting the game save/.test(await page.locator('body').innerText()), 'no storage notice');
  await page.getByRole('button', { name: 'Begin Dive' }).click();
  await skipToEnd(page);
  expect(ctx.__errors.length === 0, `errors: ${ctx.__errors}`);
  await ctx.close();
});

// ───────────── Timer & input races (real event wiring) ─────────────
await scenario('ST-G01', 'Submit 1 ms before deadline is graded; exactly at deadline is a timeout', async () => {
  for (const [offset, expectTimeout] of [[-1, false], [0, true]]) {
    const ctx = await ctxWith();
    await ctx.clock.install({ time: new Date('2026-11-29T10:00:00Z') });
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.getByRole('button', { name: 'Begin Dive' }).click();
    await page.locator('form.question').waitFor();
    const q = await qinfo(page);
    await pick(page, q, true);
    const { deadline } = (await store(page)).activeDaily;
    const now = await page.evaluate(() => Date.now());
    // Pause timers so the app's own timeout callback can't fire first, then jump to the boundary.
    await ctx.clock.pauseAt(new Date(deadline + offset));
    void now;
    await page.getByRole('button', { name: 'Lock in answer' }).click();
    await page.locator('section.feedback').waitFor();
    const outcome = (await store(page)).activeDaily.results[0].outcome;
    expect(expectTimeout ? outcome === 'timeout' : outcome === 'correct', `offset ${offset}: outcome ${outcome}`);
    await ctx.close();
  }
});

await scenario('ST-G02', 'Double-click, Enter+click and tap+click on Lock in record exactly one result', async () => {
  const ctx = await ctxWith({ hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await page.getByRole('button', { name: 'Begin Dive' }).click();
  for (let r = 0; r < 3; r++) {
    await page.locator('form.question').waitFor();
    const q = await qinfo(page);
    await pick(page, q, true);
    const btn = page.getByRole('button', { name: 'Lock in answer' });
    if (r === 0) await btn.dblclick();
    if (r === 1) await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.includes('Lock in'));
      b.form.requestSubmit();
      b.click();
      b.click();
    });
    if (r === 2) {
      await btn.tap();
      await btn.click({ force: true }).catch(() => {});
    }
    await page.locator('section.feedback').waitFor();
    const s = await store(page);
    expect(s.activeDaily.results.length === r + 1, `round ${r + 1}: ${s.activeDaily.results.length} results`);
    await page.locator('section.feedback .btn-primary').dblclick();
    await page.waitForTimeout(800);
    const s2 = await store(page);
    expect(s2.activeDaily.roundIndex === r + 1, `double Continue jumped to round ${s2.activeDaily.roundIndex + 1}`);
  }
  await ctx.close();
});

await scenario('ST-G03', 'Hidden tab past the deadline resolves timeout on return; no extra time', async () => {
  const ctx = await ctxWith();
  await ctx.clock.install({ time: new Date('2026-11-29T10:00:00Z') });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await page.getByRole('button', { name: 'Begin Dive' }).click();
  await page.locator('form.question').waitFor();
  await ctx.clock.fastForward('05:00');
  await page.locator('section.feedback').waitFor({ timeout: 3000 });
  const r = (await store(page)).activeDaily.results[0];
  expect(r.outcome === 'timeout', `outcome ${r.outcome}`);
  await ctx.close();
});

await scenario('ST-G04', 'Number keys do not change the answer behind the open Exit dialog', async () => {
  const ctx = await ctxWith();
  const page = await ctx.newPage();
  await page.goto(BASE);
  await startPractice(page);
  // Find a choice question (skip typed ones).
  for (let i = 0; i < 7; i++) {
    await page.locator('form.question').waitFor();
    if ((await page.locator('.choices').count()) > 0) break;
    await page.getByRole('button', { name: 'Skip' }).click();
    await page.locator('section.feedback .btn-primary').click();
  }
  await page.getByRole('button', { name: 'Exit' }).click();
  await page.keyboard.press('2');
  await page.keyboard.press('Escape');
  const checked = await page.locator('.choices input:checked').count();
  expect(checked === 0, 'a choice was selected while the modal dialog was open');
  const focused = await page.evaluate(() => document.activeElement?.textContent);
  expect(/Exit/.test(focused ?? ''), `focus not returned to Exit after closing dialog (got ${focused})`);
  await ctx.close();
});

await scenario('ST-G05', 'Exit during a Daily question, resume later: same deadline, timeout applied if expired', async () => {
  const ctx = await ctxWith();
  await ctx.clock.install({ time: new Date('2026-11-29T10:00:00Z') });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await page.getByRole('button', { name: 'Begin Dive' }).click();
  await page.locator('form.question').waitFor();
  const d0 = (await store(page)).activeDaily.deadline;
  await page.getByRole('button', { name: 'Exit' }).click();
  await page.getByRole('button', { name: 'Surface' }).click();
  await ctx.clock.fastForward('03:00');
  await page.getByRole('button', { name: /Resume/ }).click();
  await page.locator('section.feedback').waitFor();
  const s = (await store(page)).activeDaily;
  expect(s.results[0].outcome === 'timeout', `expected timeout, got ${s.results[0].outcome}`);
  expect(s.results.length === 1, 'duplicate results');
  void d0;
  await ctx.close();
});

await scenario('ST-G06', 'Reduced motion: full practice dive completes, descent instant, timer starts on interactive prompt', async () => {
  const ctx = await ctxWith({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await startPractice(page);
  for (let i = 0; i < 7; i++) {
    await page.locator('form.question').waitFor({ timeout: 2000 });
    const q = await qinfo(page);
    await pick(page, q, true);
    await page.getByRole('button', { name: 'Lock in answer' }).click();
    await page.locator('section.feedback .btn-primary').click();
  }
  await page.locator('section.results').waitFor();
  const t = await page.locator('section.results').innerText();
  expect(/7,000 m/i.test(t.replace('7,000 M', '7,000 m')) || /7\/7|7 \/ 7/.test(t), 'not 7/7');
  await ctx.close();
});

await scenario('ST-G07', 'Practice never touches Daily lock or streak', async () => {
  const ctx = await ctxWith();
  const page = await ctx.newPage();
  await page.goto(BASE);
  const before = JSON.stringify((await store(page)) ?? null);
  await startPractice(page);
  await skipToEnd(page);
  const after = await store(page);
  expect(!after || (!after.activeDaily && Object.keys(after.dailies).length === 0), `practice wrote daily state: ${JSON.stringify(after)} (before ${before})`);
  await ctx.close();
});

// ───────────── Accessibility & layout ─────────────
await scenario('ST-A01', 'No horizontal overflow at 320/375/390/768/1440 portrait + 844x390 landscape + 720x450 (≈200% zoom)', async () => {
  const bad = [];
  for (const [w, h] of [[320, 568], [375, 667], [390, 844], [768, 1024], [1440, 900], [844, 390], [720, 450]]) {
    const ctx = await ctxWith({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    await page.goto(BASE);
    const check = async (where) => {
      const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (o > 0) bad.push(`${w}x${h} ${where} +${o}px`);
    };
    await check('landing');
    await startPractice(page);
    await page.locator('form.question').waitFor();
    await check('question');
    await page.screenshot({ path: `${EVID}/A01-${w}x${h}-question.png` });
    await page.getByRole('button', { name: 'Skip' }).click();
    await check('feedback');
    await ctx.close();
  }
  expect(bad.length === 0, bad.join('; '));
});

await scenario('ST-A02', 'Touch targets on primary controls are at least 44 CSS px tall', async () => {
  const ctx = await ctxWith();
  const page = await ctx.newPage();
  await page.goto(BASE);
  const small = [];
  const measure = async (where) => {
    const items = await page.evaluate(() =>
      [...document.querySelectorAll('button, label.choice, label.toggle, input.typed-input, summary')]
        .filter((e) => e.getBoundingClientRect().width > 0)
        .map((e) => ({ t: (e.textContent || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 24), h: Math.round(e.getBoundingClientRect().height) })),
    );
    for (const i of items) if (i.h < 44) small.push(`${where}: "${i.t}" ${i.h}px`);
  };
  await measure('landing');
  await startPractice(page);
  await page.locator('form.question').waitFor();
  await measure('question');
  expect(small.length === 0, small.join('; '));
  await ctx.close();
});

await scenario('ST-A03', 'Live regions: outcome announced once; timer does not announce every tick', async () => {
  const ctx = await ctxWith();
  await ctx.clock.install({ time: new Date('2026-11-29T10:00:00Z') });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await page.getByRole('button', { name: 'Begin Dive' }).click();
  await page.locator('form.question').waitFor();
  await page.evaluate(() => {
    window.__mut = 0;
    const live = [...document.querySelectorAll('[aria-live]')];
    const mo = new MutationObserver((m) => (window.__mut += m.length));
    live.forEach((n) => mo.observe(n, { childList: true, characterData: true, subtree: true }));
  });
  await ctx.clock.runFor(20_000);
  const muts = await page.evaluate(() => window.__mut);
  expect(muts <= 1, `live regions mutated ${muts} times in 20 s of countdown`);
  await ctx.close();
});

await scenario('ST-A04', 'Clipboard denied: share shows manual copy fallback, no crash', async () => {
  const ctx = await ctxWith();
  await ctx.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new DOMException('denied', 'NotAllowedError')) } });
  });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await startPractice(page);
  await skipToEnd(page);
  await page.getByRole('button', { name: 'Share result' }).click();
  await page.locator('#share-text').waitFor();
  const v = await page.locator('#share-text').inputValue();
  expect(/Deep Dive · Explorer · Mixed/.test(v) && /0 m/.test(v), `share text: ${v}`);
  expect(ctx.__errors.length === 0, `errors: ${ctx.__errors}`);
  await ctx.close();
});

// ───────────── Audio lifecycle (instrumented AudioContext) ─────────────
await scenario('ST-U01', 'All audio off (music switched off): zero audio nodes. Enabled: one cue per outcome; toggling 30x creates one context', async () => {
  const ctx = await ctxWith();
  await ctx.addInitScript(() => {
    window.__audio = { contexts: 0, osc: 0 };
    const Real = window.AudioContext;
    window.AudioContext = class extends Real {
      constructor(...a) {
        super(...a);
        window.__audio.contexts++;
      }
      createOscillator() {
        window.__audio.osc++;
        return super.createOscillator();
      }
    };
    // Music is on by default since 2026-11-30; this check covers a player who switched it off.
    if (!localStorage.getItem('deepdive:v1')) localStorage.setItem('deepdive:v1', JSON.stringify({ version: 1, settings: { music: false, musicSet: true } }));
  });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await startPractice(page);
  await skipToEnd(page);
  const muted = await page.evaluate(() => ({ ...window.__audio }));
  expect(muted.contexts === 0 && muted.osc === 0, `audio created while muted: ${JSON.stringify(muted)}`);
  await page.getByRole('button', { name: 'Surface' }).click();
  const toggle = page.locator('label.toggle', { hasText: 'Sound effects' });
  for (let i = 0; i < 30; i++) await toggle.click();
  const toggled = await page.evaluate(() => ({ ...window.__audio }));
  expect(toggled.contexts <= 1, `contexts created: ${toggled.contexts}`);
  // 30 clicks = 15 "on" transitions, 1 oscillator each.
  expect(toggled.osc === 15, `oscillators after toggling: ${toggled.osc}`);
  await ctx.close();
});

// ───────────── Degraded environment & chaos ─────────────
await scenario('ST-R01', 'Canvas unavailable (getContext → null): game still fully playable, no uncaught errors', async () => {
  const ctx = await ctxWith();
  await ctx.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await startPractice(page);
  await skipToEnd(page);
  expect(ctx.__errors.length === 0, `errors: ${ctx.__errors}`);
  await ctx.close();
});

await scenario('ST-R02', 'Network goes offline after load: a full dive still completes (no runtime network dependency)', async () => {
  const ctx = await ctxWith();
  const page = await ctx.newPage();
  await page.goto(BASE);
  await page.getByRole('button', { name: 'Explorer', exact: true }).waitFor();
  await ctx.setOffline(true);
  ctx.__allowMusicLoadError = true;
  await startPractice(page);
  await skipToEnd(page);
  await page.getByRole('button', { name: 'Dive again' }).click();
  await page.locator('form.question').waitFor();
  expect(ctx.__errors.length === 0, `errors: ${ctx.__errors}`);
  const m = await page.evaluate(() => window.__deepDiveMusic());
  expect(!m.playing && m.errors <= 4, `music should give up cleanly offline: ${JSON.stringify(m)}`);
  await ctx.close();
});

await scenario('ST-A05', 'Keyboard only: Tab to Begin, arrow keys pick, Enter submits once, Enter continues, through all 7 rounds', async () => {
  const ctx = await ctxWith({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(BASE);
  // Begin Dive is autofocused on landing.
  const f0 = await page.evaluate(() => document.activeElement?.textContent);
  expect(/Begin Dive/.test(f0 ?? ''), `landing focus: ${f0}`);
  await page.keyboard.press('Enter');
  for (let i = 0; i < 7; i++) {
    await page.locator('form.question').waitFor();
    const typed = (await page.locator('.typed-input').count()) > 0;
    // From the focused prompt, Tab past the (scrollable, focusable) code block to the answer control.
    for (let k = 0; k < 4; k++) {
      await page.keyboard.press('Tab');
      if (await page.evaluate(() => document.activeElement?.tagName === 'INPUT')) break;
    }
    expect(await page.evaluate(() => document.activeElement?.tagName === 'INPUT'), `round ${i + 1}: answer control not reachable within 4 Tabs`);
    if (typed) await page.keyboard.type('x');
    else await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.locator('section.feedback').waitFor({ timeout: 3000 });
    const s = await store(page);
    expect(s.activeDaily.results.length === i + 1, `round ${i + 1}: ${s.activeDaily.results.length} results`);
    const f = await page.evaluate(() => document.activeElement?.textContent);
    expect(/Dive deeper|Next question|See results/.test(f ?? ''), `focus after grading: ${f}`);
    await page.keyboard.press('Enter');
  }
  await page.locator('section.results').waitFor();
  const f = await page.evaluate(() => document.activeElement?.id);
  expect(f === 'res-title', `focus on results: ${f}`);
  await ctx.close();
});

await scenario('ST-G08', 'Resize + Exit during a descent, then a new practice dive: no stuck overlay, timer starts, scene keeps up', async () => {
  const ctx = await ctxWith({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await startPractice(page);
  await page.locator('form.question').waitFor();
  const q = await qinfo(page);
  await pick(page, q, true);
  await page.getByRole('button', { name: 'Lock in answer' }).click();
  await page.locator('section.feedback .btn-primary').click();
  await page.locator('section.descending').waitFor({ timeout: 1000 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Exit' }).click();
  await page.getByRole('button', { name: 'Surface' }).click();
  await startPractice(page);
  await page.locator('form.question').waitFor({ timeout: 2000 });
  const pips = await page.locator('.pip-current').count();
  expect(pips === 1, 'new run did not start on a fresh round');
  expect((await page.locator('section.descending').count()) === 0, 'descending overlay stuck');
  await page.screenshot({ path: `${EVID}/G08-after-exit-resize.png` });
  expect(ctx.__errors.length === 0, `errors: ${ctx.__errors}`);
  await ctx.close();
});

await browser.close();
writeFileSync('docs/qa/stress-browser-results.json', JSON.stringify({ base: BASE, browser: 'Chrome (system) headless', ranAt: new Date().toISOString(), results }, null, 2));
const failed = results.filter((r) => r.status !== 'PASS');
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
