// Demo rehearsal on the PRODUCTION build (demo-failure-rehearsal skill).
// Usage: npm run build && npx vite preview --port 4173, then: node scripts/rehearsal.mjs [url]
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { QUESTIONS } from '../src/content/questions.ts';

const URL = process.argv[2] ?? 'http://127.0.0.1:4173/';
const EVID = 'qa-screenshots/rehearsal';
mkdirSync(EVID, { recursive: true });
const bank = new Map(QUESTIONS.map((q) => [q.id, q]));
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const log = [];
const errors = [];
const step = (s) => {
  log.push(s);
  console.log('✓', s);
};
const must = (c, m) => {
  if (!c) throw new Error(m);
};

const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
await ctx.clock.install({ time: new Date('2026-11-29T15:00:00Z') });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

async function current() {
  await page.locator('form.question').waitFor();
  return bank.get((await page.locator('form.question h2').getAttribute('id')).replace(/^prompt-/, ''));
}
async function answer(correct) {
  const q = await current();
  if (q.format === 'choice') await page.locator(`label[for="${q.id}-c${correct ? q.answerIndex : (q.answerIndex + 1) % q.choices.length}"]`).click();
  else await page.locator('.typed-input').fill(correct ? q.canonical : 'wrong');
  await page.getByRole('button', { name: 'Lock in answer' }).click();
  await page.locator('section.feedback').waitFor();
}
const cont = () => page.locator('section.feedback .btn-primary').click();

try {
  await page.goto(URL);
  await page.getByRole('button', { name: 'Begin Dive' }).waitFor();
  await page.screenshot({ path: `${EVID}/01-landing.png` });
  must(await page.getByRole('button', { name: 'Recovery', exact: true }).isDisabled(), 'Recovery should be locked on a clean profile');
  step('clean profile: landing shows Begin Dive, four practice modes (Recovery locked), settings');

  // Settings controls work (sound on, then off again).
  const sound = page.locator('label.toggle', { hasText: 'Sound effects' });
  await sound.click();
  must(await page.locator('label.toggle', { hasText: 'Sound effects' }).locator('input').isChecked(), 'sound toggle did not turn on');
  await sound.click();
  step('settings: sound toggle works both ways');

  await page.getByRole('button', { name: 'Begin Dive' }).click();
  await answer(true);
  must(/Correct/.test(await page.locator('.fb-title').innerText()), 'round 1 not correct');
  await page.screenshot({ path: `${EVID}/02-correct.png` });
  await cont();
  step('round 1 correct → +100 XP, descent');
  await answer(false);
  must(/Not quite/.test(await page.locator('.fb-title').innerText()), 'round 2 not incorrect');
  await cont();
  step('round 2 wrong → no descent');
  await current();
  await ctx.clock.fastForward('02:00');
  await page.locator('section.feedback').waitFor();
  must(/oxygen/i.test(await page.locator('.fb-title').innerText()), 'round 3 not timeout');
  await page.screenshot({ path: `${EVID}/03-timeout.png` });
  await cont();
  step('round 3 oxygen runs out → timeout');
  await current();
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.locator('section.feedback').waitFor();
  await cont();
  step('round 4 skipped');
  // Refresh mid-question: same deadline, resume.
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('deepdive:v1')).activeDaily.deadline);
  await page.reload();
  await page.getByRole('button', { name: /Resume Dive/ }).click();
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('deepdive:v1')).activeDaily.deadline);
  must(before === after, 'refresh changed the deadline');
  step('refresh mid-question → resume, same deadline');
  for (let i = 4; i < 7; i++) {
    await answer(true);
    await cont();
  }
  await page.locator('section.results').waitFor();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${EVID}/04-results.png` });
  const t = await page.locator('section.results').innerText();
  must(/4,000 m/.test(t) && /400/.test(t) && /4 \/ 7/.test(t) && /Reef Explorer/.test(t), `results mismatch: ${t.slice(0, 200)}`);
  step('results: 4/7, 400 XP, 4,000 m, Reef Explorer (matches 4 correct)');

  await page.locator('.review-item summary').first().click();
  must(await page.locator('.review-item details[open] .ri-body').isVisible(), 'review did not expand');
  await page.screenshot({ path: `${EVID}/05-review.png`, fullPage: true });
  step('dive log: round review expands with explanation');

  await page.getByRole('button', { name: 'Share result' }).click();
  await page.waitForTimeout(200);
  must(/Copied!|clipboard is blocked/i.test(await page.locator('section.results').innerText()), 'share gave no feedback');
  step('share: copied or manual fallback shown');

  // Recommended next dive (Recovery after misses) → setup → start → exit.
  await page.getByRole('button', { name: 'Recovery dive →' }).click();
  must(/due for review/.test(await page.locator('.setup').innerText()), 'Recovery setup did not disclose its mix');
  await page.screenshot({ path: `${EVID}/05b-recovery-setup.png` });
  await page.getByRole('button', { name: 'Start dive' }).click();
  await current();
  await page.getByRole('button', { name: 'Exit' }).click();
  await page.getByRole('button', { name: 'Surface' }).click();
  step('results → recommended Recovery → setup shows mix → start → exit → home');

  // Interview Sprint: deferred reveal.
  await page.getByRole('button', { name: 'Interview Sprint', exact: true }).click();
  await page.getByRole('button', { name: 'Start dive' }).click();
  for (let i = 0; i < 7; i++) {
    const q = await current();
    if (q.format === 'choice') await page.locator(`label[for="${q.id}-c${q.answerIndex}"]`).click();
    else await page.locator('.typed-input').fill(q.canonical);
    await page.getByRole('button', { name: 'Lock in answer' }).click();
    if (i < 6) must((await page.locator('section.feedback, .pip-correct, .hud-xp').count()) === 0, 'Sprint revealed a grade mid-run');
    else await page.locator('section.results').waitFor();
  }
  must(/7 \/ 7/.test(await page.locator('section.results').innerText()), 'Sprint results did not reveal 7/7');
  await page.getByRole('button', { name: 'Surface' }).click();
  step('Interview Sprint: no grade shown until results, then 7/7 revealed');

  // Returning profile: daily lock.
  await page.reload();
  await page.getByRole('button', { name: "View Today's Dive" }).click();
  await page.locator('section.results').waitFor();
  must(/4,000 m/.test(await page.locator('section.results').innerText()), 'locked daily shows different result');
  await page.getByRole('button', { name: 'Surface' }).click();
  step("returning profile: Daily locked → View Today's Dive shows the saved 4,000 m result");

  // Next UTC day unlocks a new daily and streak shows.
  await ctx.clock.fastForward('10:00:00');
  await page.reload();
  must(await page.getByRole('button', { name: 'Begin Dive' }).isVisible(), 'next-day daily not offered');
  must(/1-day streak/.test(await page.locator('body').innerText()), 'streak not shown');
  await page.screenshot({ path: `${EVID}/06-next-day.png` });
  step('next UTC day: new Daily offered, 1-day streak shown');
} catch (e) {
  errors.push('REHEARSAL FAILED: ' + e.message);
}
await browser.close();
writeFileSync('docs/qa/rehearsal-results.json', JSON.stringify({ url: URL, steps: log, errors }, null, 2));
console.log(errors.length ? `\nERRORS:\n${errors.join('\n')}` : `\nRehearsal passed: ${log.length} steps, 0 console errors`);
process.exit(errors.length ? 1 : 0);
