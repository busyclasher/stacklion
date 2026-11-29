// Browser checks for the practice modes (mode-difficulty-selection-stress skill).
// Usage: node scripts/modes.mjs [url]   (dev server or production preview)
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { QUESTIONS } from '../src/content/questions.ts';

const URL = process.argv[2] ?? 'http://127.0.0.1:5173/';
const EVID = 'qa-screenshots/modes';
mkdirSync(EVID, { recursive: true });
const bank = new Map(QUESTIONS.map((q) => [q.id, q]));
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const results = [];
const expect = (c, m) => {
  if (!c) throw new Error(m);
};

async function scenario(id, title, fn, viewport = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport, hasTouch: viewport.width < 600 });
  await ctx.clock.install({ time: new Date('2026-11-29T15:00:00Z') });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  try {
    await page.goto(URL);
    await fn(page, ctx);
    expect(!errors.length, `console errors: ${errors.join(' | ')}`);
    results.push({ id, title, status: 'PASS' });
    console.log('PASS', id, title);
  } catch (e) {
    await page.screenshot({ path: `${EVID}/FAIL-${id}.png`, fullPage: true }).catch(() => {});
    results.push({ id, title, status: 'FAIL', error: e.message });
    console.log('FAIL', id, title, '\n   ', e.message);
  }
  await ctx.close();
}

const qid = async (page) => (await page.locator('form.question h2').getAttribute('id')).replace(/^prompt-/, '');
async function answer(page, correct) {
  await page.locator('form.question').waitFor();
  const q = bank.get(await qid(page));
  if (q.format === 'choice') await page.locator(`label[for="${q.id}-c${correct ? q.answerIndex : (q.answerIndex + 1) % q.choices.length}"]`).click();
  else await page.locator('.typed-input').fill(correct ? q.canonical : 'wrong');
  await page.getByRole('button', { name: 'Lock in answer' }).click();
  return q;
}
const openMode = (page, name) => page.getByRole('button', { name, exact: true }).click();
const start = (page) => page.getByRole('button', { name: /^Start (dive|short drill)/ }).click();
const save = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('deepdive:v1') ?? 'null'));

await scenario('MD-01', 'Landing shows Daily plus four practice modes; Recovery honestly locked on a clean profile', async (page) => {
  for (const n of ['Explorer', 'Focus', 'Interview Sprint', 'Recovery']) expect(await page.getByRole('button', { name: n, exact: true }).count() === 1, `missing ${n}`);
  expect(await page.getByRole('button', { name: 'Recovery', exact: true }).isDisabled(), 'Recovery should be disabled with no history');
  expect(/Nothing to recover yet/.test(await page.locator('.modes').innerText()), 'no reason shown for locked Recovery');
  await page.screenshot({ path: `${EVID}/01-landing-mobile.png`, fullPage: true });
});

await scenario('MD-02', 'Desktop landing layout', async (page) => {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${EVID}/02-landing-desktop.png` });
}, { width: 1440, height: 900 });

await scenario('MD-03', 'Explorer defaults untimed, mixed; full dive completes; Dive again restarts same setup; Daily untouched', async (page) => {
  await openMode(page, 'Explorer');
  expect(!(await page.getByRole('switch', { name: 'Oxygen timer' }).isChecked()), 'Explorer should default untimed');
  await page.screenshot({ path: `${EVID}/03-explorer-setup.png`, fullPage: true });
  await start(page);
  expect(/Untimed/.test(await page.locator('.hud').innerText()), 'HUD should show untimed');
  for (let i = 0; i < 7; i++) {
    await answer(page, i % 2 === 0);
    await page.locator('section.feedback .btn-primary').click();
  }
  await page.locator('section.results').waitFor();
  const t = await page.locator('section.results').innerText();
  expect(/Explorer · Mixed · Untimed complete/i.test(t) && /4 \/ 7/.test(t) && /4,000 M|4,000 m/i.test(t + (await page.locator('.res-depth').innerText())), `results: ${t.slice(0, 200)}`);
  expect(/Suggested next/i.test(t) && /Recovery dive/.test(t), 'expected Recovery recommendation after misses');
  const s = await save(page);
  expect(s && s.history.length === 7 && !s.activeDaily && Object.keys(s.dailies).length === 0, 'practice touched daily state or did not log history');
  await page.getByRole('button', { name: 'Dive again' }).click();
  await page.locator('form.question').waitFor();
  expect(/Untimed/.test(await page.locator('.hud').innerText()), 'Dive again lost the untimed setup');
});

await scenario('MD-04', 'Focus: skill × difficulty counts shown; a small filter offers an honest short drill that completes', async (page) => {
  await openMode(page, 'Focus');
  await page.locator('label.seg-opt', { hasText: 'Algorithms' }).click();
  await page.locator('label.seg-opt', { hasText: 'Hard' }).click();
  const note = await page.locator('.setup .note[role=status]').innerText();
  expect(/short drill of 2/.test(note), `note: ${note}`);
  await page.screenshot({ path: `${EVID}/04-focus-short-drill.png`, fullPage: true });
  await page.getByRole('button', { name: 'Start short drill (2)' }).click();
  expect(/Round 1 \/ 2/i.test(await page.locator('.q-meta').innerText()), 'round counter not 1/2');
  for (let i = 0; i < 2; i++) {
    const q = await answer(page, true);
    expect(q.topic === 'patterns' && q.difficulty === 'hard', `off-filter question ${q.id}`);
    await page.locator('section.feedback .btn-primary').click();
  }
  await page.locator('section.results').waitFor();
  const t = await page.locator('section.results').innerText();
  expect(/2 \/ 2/.test(t) && /Short drill \(2\)/.test(t) && /Focus · Algorithms · Hard/i.test(t), `results: ${t.slice(0, 200)}`);
});

await scenario('MD-05', 'Interview Sprint hides correctness until results (HUD, pips, live text, panels, scene); then reveals', async (page) => {
  await openMode(page, 'Interview Sprint');
  expect((await page.getByRole('switch').count()) === 0, 'Sprint must not offer an untimed option');
  await start(page);
  const outcomes = [true, false, true, false, true, true, false];
  const snapshots = [];
  for (let i = 0; i < 7; i++) {
    await answer(page, outcomes[i]);
    if (i < 6) {
      await page.locator(`form.question .q-meta >> text=Round ${i + 2} / 7`).waitFor();
      expect((await page.locator('section.feedback').count()) === 0, 'feedback panel shown during sprint');
      expect((await page.locator('.pip-correct, .pip-incorrect').count()) === 0, 'pip revealed an outcome');
      expect((await page.locator('.hud-xp').count()) === 0, 'XP visible during sprint');
      const hud = await page.locator('.hud').innerText();
      expect(!/correct|incorrect|XP|\d,000 m/i.test(hud.replace(/locked in/, '')), `HUD leaked: ${hud}`);
      // Pip progress and counters change every round regardless of grade; everything else must not.
      snapshots.push(hud.replace(/Round \d+: (answered|current|upcoming)\n?/g, '').replace(/\d+ of 7 locked in/, '').replace(/\d+s|\d+:\d+/g, ''));
      if (i === 1) await page.screenshot({ path: `${EVID}/05-sprint-deferred.png` });
    }
  }
  // Right and wrong answers left the HUD in the same state (apart from counters/timer).
  expect(new Set(snapshots).size === 1, `HUD differed between outcomes: ${JSON.stringify([...new Set(snapshots)])}`);
  await page.locator('section.results').waitFor();
  const t = await page.locator('section.results').innerText();
  expect(/Interview Sprint complete/i.test(t) && /4 \/ 7/.test(t) && /graded/.test(t), `results: ${t.slice(0, 220)}`);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${EVID}/06-sprint-results.png` });
});

await scenario('MD-06', 'Recovery unlocks after a miss, discloses its mix, and starts 7 unique questions; old miss comes back next UTC day', async (page, ctx) => {
  await openMode(page, 'Explorer');
  await start(page);
  for (let i = 0; i < 7; i++) {
    await answer(page, i !== 0);
    await page.locator('section.feedback .btn-primary').click();
  }
  await page.locator('section.results').waitFor();
  const missed = (await save(page)).history.find((a) => a.o === 'incorrect').q;
  await page.getByRole('button', { name: 'Recovery dive →' }).click();
  const setup = await page.locator('.setup').innerText();
  expect(/Based on 1 missed question/.test(setup) && /0\s*due for review/.test(setup), `setup: ${setup}`);
  await page.screenshot({ path: `${EVID}/07-recovery-setup.png`, fullPage: true });
  // Next UTC day: the missed question is due for review.
  await ctx.clock.fastForward('24:00:00');
  await page.reload();
  await openMode(page, 'Recovery');
  expect(/\b1\s*due for review/.test(await page.locator('.setup').innerText()), 'missed question not due next day');
  await start(page);
  const seen = [];
  for (let i = 0; i < 7; i++) {
    const q = await answer(page, true);
    seen.push(q.id);
    await page.locator('section.feedback .btn-primary').click();
  }
  expect(new Set(seen).size === 7 && seen.includes(missed), `recovery ids ${seen} missing review ${missed}`);
  await page.locator('section.results').waitFor();
  expect(/Mix: 1 review/.test(await page.locator('section.results').innerText()), 'mix not disclosed on results');
});

await scenario('MD-07', 'Back and Exit return home from every mode without dead ends', async (page) => {
  for (const n of ['Explorer', 'Focus', 'Interview Sprint']) {
    await openMode(page, n);
    await page.getByRole('button', { name: 'Back' }).click();
    await page.getByRole('button', { name: 'Begin Dive' }).waitFor();
    await openMode(page, n);
    await start(page);
    await page.getByRole('button', { name: 'Exit' }).click();
    await page.getByRole('button', { name: 'Surface' }).click();
    await page.getByRole('button', { name: 'Begin Dive' }).waitFor();
  }
  const s = await save(page);
  expect(!s || s.history.length === 0, 'abandoned runs were logged');
});

await scenario('MD-08', 'Keyboard only: open Focus, pick a skill with arrows, start, answer', async (page) => {
  await page.getByRole('button', { name: 'Focus', exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.locator('.setup').waitFor();
  await page.keyboard.press('Tab'); // first skill radio
  await page.keyboard.press('ArrowRight');
  expect(await page.locator('label.seg-opt.on', { hasText: 'Data structures' }).count() === 1, 'arrow key did not change skill');
  await page.getByRole('button', { name: 'Start dive' }).focus();
  await page.keyboard.press('Enter');
  await page.locator('form.question').waitFor();
  const q = bank.get(await qid(page));
  expect(q.topic === 'data-structures', `wrong skill ${q.topic}`);
});

await scenario('MD-09', 'Daily still works next to modes and Sprint stays out of the Daily streak', async (page) => {
  await openMode(page, 'Interview Sprint');
  await start(page);
  for (let i = 0; i < 7; i++) await answer(page, true);
  await page.locator('section.results').waitFor();
  await page.getByRole('button', { name: 'Surface' }).click();
  expect((await page.getByRole('button', { name: 'Begin Dive' }).count()) === 1, 'daily not offered');
  expect(!/streak/.test(await page.locator('.daily-line').innerText()), 'sprint created a streak');
});

await scenario('MD-10', 'Dive Log: honest empty state with a usable way out', async (page) => {
  await page.getByRole('button', { name: 'Dive Log · skill sonar' }).click();
  expect(/No finished dives/.test(await page.locator('.log').innerText()), 'no empty state');
  await page.screenshot({ path: `${EVID}/09-log-empty.png` });
  await page.getByRole('button', { name: 'Start an Explorer dive' }).click();
  await page.locator('.setup').waitFor();
});

await scenario('MD-11', 'Dive Log reconciles with stored history; Focus link presets the skill; Clear history keeps Daily', async (page) => {
  // Daily: answer all, alternating, so it lands in history and dailies.
  await page.getByRole('button', { name: 'Begin Dive' }).click();
  for (let i = 0; i < 7; i++) {
    await answer(page, i % 2 === 0);
    await page.locator('section.feedback .btn-primary').click();
  }
  await page.locator('section.results').waitFor();
  expect(/Answered 7 · 57% accurate/.test(await page.locator('.run-report').innerText()), `run report: ${await page.locator('.run-report').innerText()}`);
  await page.getByRole('button', { name: 'Surface' }).click();
  await page.getByRole('button', { name: 'Dive Log · skill sonar' }).click();
  const s = await save(page);
  // Independent tally from raw storage.
  const correct = s.history.filter((a) => a.o === 'correct').length;
  const answered = s.history.filter((a) => a.o === 'correct' || a.o === 'incorrect').length;
  const t = await page.locator('.log-totals').innerText();
  expect(t.includes(String(answered)) && t.includes(`${Math.floor((correct / answered) * 100)}%`), `totals ${t} vs ${correct}/${answered}`);
  const rows = await page.locator('.sonar-row').allInnerTexts();
  const famTotal = rows.map((r) => /(\d+) of (\d+) question/.exec(r)).filter(Boolean).reduce((a, m) => a + Number(m[2]), 0);
  expect(famTotal === answered, `sonar families ${famTotal} != answered ${answered}`);
  expect(rows.every((r) => !/ready/i.test(r)), 'readiness claim');
  await page.screenshot({ path: `${EVID}/10-log.png`, fullPage: true });
  await page.getByRole('button', { name: /Focus on Data structures/ }).click();
  expect(await page.locator('label.seg-opt.on', { hasText: 'Data structures' }).count() === 1, 'Focus link did not preset skill');
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Dive Log · skill sonar' }).click();
  await page.getByRole('button', { name: 'Clear history…' }).click();
  await page.getByRole('button', { name: 'Keep it' }).click();
  expect((await save(page)).history.length === 7, 'cancel cleared history');
  await page.getByRole('button', { name: 'Clear history…' }).click();
  await page.getByRole('button', { name: 'Clear history', exact: true }).click();
  await page.locator('.log-empty').waitFor();
  const after = await save(page);
  expect(after.history.length === 0 && Object.keys(after.dailies).length === 1, `after clear: ${after.history.length} history, ${Object.keys(after.dailies).length} dailies`);
  await page.getByRole('button', { name: 'Back' }).click();
  expect(await page.getByRole('button', { name: 'Recovery', exact: true }).isDisabled(), 'Recovery still unlocked after clearing');
  expect(await page.getByRole('button', { name: "View Today's Dive" }).count() === 1, 'Daily lock lost');
});

await browser.close();
writeFileSync('docs/qa/modes-browser-results.json', JSON.stringify({ url: URL, browser: 'Chrome headless (playwright-core)', results }, null, 2));
const failed = results.filter((r) => r.status !== 'PASS');
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
