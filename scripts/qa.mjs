// Browser QA: drives the system Chrome via playwright-core against a running dev server.
// Usage: npm run dev (in another shell), then: node scripts/qa.mjs [baseUrl]
import { chromium } from 'playwright-core';
import { startPractice } from './lib.mjs';
import { mkdirSync } from 'node:fs';

const BASE = process.argv[2] ?? 'http://127.0.0.1:5173/';
const OUT = 'qa-screenshots';
mkdirSync(OUT, { recursive: true });
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const VIEWPORTS = [
  [320, 568],
  [390, 844],
  [768, 1024],
  [1440, 900],
];

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const errors = [];
const log = (...a) => console.log(...a);

async function newPage(w, h, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...opts });
  const page = await ctx.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`[${w}x${h}] ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`[${w}x${h}] pageerror ${e.message}`));
  return { ctx, page };
}

/** Answer the visible question correctly or wrongly by reading the question bank through the dev server. */
async function answer(page, correct) {
  const id = await page.locator('form.question h2').getAttribute('id');
  const qid = id.replace(/^prompt-/, '');
  const q = await page.evaluate(async (qid) => {
    const m = await import('/src/content/questions.ts');
    const q = m.getQuestion(qid);
    return { format: q.format, answerIndex: q.answerIndex, canonical: q.canonical, n: q.choices?.length };
  }, qid);
  if (q.format === 'choice') {
    const idx = correct ? q.answerIndex : (q.answerIndex + 1) % q.n;
    await page.locator(`label[for="${qid}-c${idx}"]`).click();
  } else {
    await page.locator('.typed-input').fill(correct ? q.canonical : 'nope');
  }
  await page.getByRole('button', { name: 'Lock in answer' }).click();
}

async function playDive(page, pattern, shotPrefix) {
  for (let i = 0; i < 7; i++) {
    await page.locator('form.question').waitFor();
    if (shotPrefix && i === 2) await page.screenshot({ path: `${OUT}/${shotPrefix}-question.png`, fullPage: true });
    if (pattern[i] === 'skip') await page.getByRole('button', { name: 'Skip' }).click();
    else await answer(page, pattern[i] === 'c');
    await page.locator('section.feedback').waitFor();
    if (shotPrefix && i === 2) await page.screenshot({ path: `${OUT}/${shotPrefix}-feedback.png`, fullPage: true });
    await page.locator('section.feedback .btn-primary').click();
  }
  await page.locator('section.results').waitFor();
}

// 1) Screens at every viewport.
for (const [w, h] of VIEWPORTS) {
  const { ctx, page } = await newPage(w, h);
  await page.goto(BASE);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${w}x${h}-landing.png` });
  const hScroll = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  if (hScroll) errors.push(`[${w}x${h}] horizontal scroll on landing`);
  await startPractice(page);
  await playDive(page, ['c', 'c', 'c', 'w', 'c', 'skip', 'c'], `${w}x${h}`);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/${w}x${h}-results.png` });
  const text = await page.locator('section.results').innerText();
  if (!/5,000 m/i.test(text) || !/500/.test(text)) errors.push(`[${w}x${h}] results mismatch: ${text.slice(0, 120)}`);
  const hScroll2 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  if (hScroll2) errors.push(`[${w}x${h}] horizontal scroll on results`);
  log(`ok ${w}x${h}`);
  await ctx.close();
}

// 2) Zone screenshots: depth per correct-count, desktop.
{
  const { ctx, page } = await newPage(1440, 900);
  await page.goto(BASE);
  await startPractice(page);
  for (let i = 0; i < 7; i++) {
    await page.locator('form.question').waitFor();
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${OUT}/zone-${i * 1000}m.png` });
    await answer(page, true);
    await page.locator('section.feedback .btn-primary').click();
  }
  await page.locator('section.results').waitFor();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/zone-7000m.png` });
  const t = await page.locator('section.results').innerText();
  if (!/Master Diver/.test(t) || !/700/.test(t)) errors.push('7 correct did not give Master Diver / 700 XP');
  log('ok zones');
  await ctx.close();
}

// 3) Daily: timeout via fake clock, refresh keeps deadline, completion persists.
{
  const { ctx, page } = await newPage(390, 844);
  await page.clock.install();
  await page.goto(BASE);
  await page.getByRole('button', { name: 'Begin Dive' }).click();
  await page.locator('form.question').waitFor();
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('deepdive:v1')).activeDaily.deadline);
  await page.reload();
  await page.getByRole('button', { name: /Resume Dive/ }).click();
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('deepdive:v1')).activeDaily.deadline);
  if (before !== after) errors.push(`refresh changed deadline ${before} -> ${after}`);
  await page.clock.fastForward(95_000);
  await page.locator('section.feedback').waitFor({ timeout: 5000 });
  const head = await page.locator('.fb-title').innerText();
  if (!/oxygen/i.test(head)) errors.push(`expected timeout, got ${head}`);
  await page.screenshot({ path: `${OUT}/daily-timeout.png` });
  log('ok daily timeout + refresh');
  await ctx.close();
}

// 4) Corrupt storage does not crash.
{
  const { ctx, page } = await newPage(390, 844);
  await page.addInitScript(() => localStorage.setItem('deepdive:v1', '{not json'));
  await page.goto(BASE);
  await page.getByRole('button', { name: 'Begin Dive' }).waitFor();
  log('ok corrupt storage');
  await ctx.close();
}

// 5) Keyboard-only answer.
{
  const { ctx, page } = await newPage(1440, 900);
  await page.goto(BASE);
  await page.getByRole('button', { name: 'Explorer', exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Start dive' }).focus();
  await page.keyboard.press('Enter');
  await page.locator('form.question').waitFor();
  const isChoice = (await page.locator('.choices').count()) > 0;
  if (isChoice) await page.keyboard.press('1');
  else await page.locator('.typed-input').fill('x');
  await page.keyboard.press('Enter');
  await page.locator('section.feedback').waitFor();
  const focused = await page.evaluate(() => document.activeElement?.textContent);
  if (!/Dive deeper|Next question/.test(focused ?? '')) errors.push(`focus after grading: ${focused}`);
  log('ok keyboard');
  await ctx.close();
}

await browser.close();
if (errors.length) {
  console.log('\nISSUES:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('\nAll browser checks passed. Screenshots in ' + OUT + '/');
