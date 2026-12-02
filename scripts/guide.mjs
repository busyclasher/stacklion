// Browser checks for the Field Guide.
// Usage: node scripts/guide.mjs [url]   (dev server or production preview)
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { QUESTIONS } from '../src/content/questions.ts';

const URL = process.argv[2] ?? 'http://127.0.0.1:5173/';
const EVID = 'qa-screenshots/guide';
mkdirSync(EVID, { recursive: true });
const bank = new Map(QUESTIONS.map((q) => [q.id, q]));
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const results = [];
const expect = (c, m) => {
  if (!c) throw new Error(m);
};
const NO_MUSIC = `localStorage.setItem('deepdive:v1', JSON.stringify({version:1,settings:{sound:false,music:false,musicSet:true,ambience:false,muted:false,reduceMotion:true},activeDaily:null,dailies:{},history:[],historyClearedAt:0}))`;

async function scenario(id, title, fn, { viewport = { width: 390, height: 844 }, init = NO_MUSIC } = {}) {
  const ctx = await browser.newContext({ viewport, hasTouch: viewport.width < 600 });
  await ctx.clock.install({ time: new Date('2026-12-02T15:00:00Z') });
  if (init) await ctx.addInitScript(`if (!sessionStorage.getItem('seeded')) { ${init}; sessionStorage.setItem('seeded','1'); }`);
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
}
/** Untimed Explorer dive with the first `n` answers right. */
async function explorerDive(page, n) {
  await page.getByRole('button', { name: 'Explorer', exact: true }).click();
  await page.getByRole('button', { name: 'Start dive' }).click();
  for (let i = 0; i < 7; i++) {
    await answer(page, i < n);
    await page.locator('section.feedback .btn-primary').click();
  }
  await page.locator('section.results').waitFor();
}
const guideBtn = (page) => page.getByRole('button', { name: /^Field Guide · \d+\/\d+$/ });
const save = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('deepdive:v1') ?? 'null'));
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

await scenario('GU-01', 'Clean profile: only the boat is logged; locked entries hide names and facts; Back returns home', async (page) => {
  expect((await guideBtn(page).innerText()) === 'Field Guide · 1/18', `button: ${await guideBtn(page).innerText()}`);
  await guideBtn(page).click();
  await page.locator('section.guide').waitFor();
  expect(await page.evaluate(() => document.activeElement?.id === 'guide-title'), 'heading not focused');
  expect((await page.locator('.guide-card.is-logged').count()) === 1, 'expected 1 logged');
  expect((await page.locator('.guide-card.is-locked').count()) === 17, 'expected 17 locked');
  const locked = await page.locator('.guide-card.is-locked').allInnerTexts();
  expect(locked.every((t) => /Unknown (sighting|reward)/.test(t) && /Reach [\d,]+ m in one dive/.test(t)), 'locked card text');
  expect(!locked.join(' ').match(/Lanternfish|Anglerfish|Sunken chest|light organs/), 'locked card leaked a name or fact');
  expect(/No dive has gone below the surface yet/.test(await page.locator('section.guide').innerText()), 'missing empty note');
  expect(await noOverflow(page), 'horizontal overflow');
  await page.screenshot({ path: `${EVID}/01-empty-390.png`, fullPage: true });
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await guideBtn(page).waitFor();
});

await scenario('GU-02', 'A 3-correct dive logs 11 new entries; results callout opens the guide; Back returns to the same results; persists', async (page) => {
  await explorerDive(page, 3);
  const callout = page.locator('.sightings');
  expect(/New in your Field Guide · 11 entries/.test(await callout.textContent()), `callout: ${await callout.textContent()}`);
  expect((await callout.locator('li').count()) === 11, 'callout list size');
  await page.screenshot({ path: `${EVID}/02-results-callout.png`, fullPage: true });
  await page.getByRole('button', { name: 'Open Field Guide' }).click();
  await page.locator('section.guide').waitFor();
  expect((await page.locator('.guide-card.is-logged').count()) === 12, 'expected 12 logged');
  expect((await page.locator('.guide-card.is-new').count()) === 11, 'expected 11 New chips');
  const t = await page.locator('section.guide').innerText();
  expect(/12 of 18 logged/i.test(t) && /Deepest single dive: 3,000 m, Twilight Zone/.test(t), `guide: ${t.slice(0, 200)}`);
  expect(/Jellyfish/.test(t) && !/Lanternfish/.test(t), 'twilight unlock boundary wrong');
  await page.screenshot({ path: `${EVID}/03-guide-after-dive-390.png`, fullPage: true });
  await page.getByRole('button', { name: 'Back to results' }).click();
  await page.locator('section.results').waitFor();
  expect(/3 \/ 7/.test(await page.locator('section.results').innerText()), 'not the same results');
  expect((await save(page)).deepest === 3000, 'deepest not saved');
  await page.getByRole('button', { name: 'Surface' }).click();
  await page.reload();
  expect((await guideBtn(page).innerText()) === 'Field Guide · 12/18', 'progress not persisted after reload');
  await guideBtn(page).click();
  expect((await page.locator('.guide-card.is-new').count()) === 0, 'New chips should only show right after the dive');
});

await scenario('GU-03', 'A shallower dive afterwards logs nothing new and shows no callout; record never drops', async (page) => {
  await explorerDive(page, 4);
  await page.getByRole('button', { name: 'Surface' }).click();
  await explorerDive(page, 1);
  expect((await page.locator('.sightings').count()) === 0, 'callout shown for a shallower dive');
  expect((await save(page)).deepest === 4000, 'deepest lowered');
});

await scenario('GU-04', 'Sprint: guide progress only appears at results, never mid-dive', async (page) => {
  await page.getByRole('button', { name: 'Interview Sprint', exact: true }).click();
  await page.getByRole('button', { name: /^Start dive/ }).click();
  for (let i = 0; i < 7; i++) {
    await answer(page, i < 2);
    if (i < 6) {
      await page.locator(`form.question .q-meta >> text=Round ${i + 2} / 7`).waitFor();
      expect((await page.locator('.sightings, .guide').count()) === 0, 'guide shown mid-sprint');
    }
  }
  await page.locator('section.results').waitFor();
  expect(/New in your Field Guide · 8 entries/.test(await page.locator('.sightings').textContent()), 'sprint callout');
});

const legacy = `localStorage.setItem('deepdive:v1', JSON.stringify({version:1,settings:{sound:false,music:false,musicSet:true,ambience:false,muted:false,reduceMotion:true},activeDaily:null,dailies:{},history:[0,1,2,3,4,5].map(i=>({k:'old-run:'+i,q:'x',o:i<5?'correct':'incorrect',at:1796126400000+i})),historyClearedAt:0}))`;
await scenario('GU-05', 'A save from before the Field Guide is backfilled from history; clearing history keeps it', async (page) => {
  expect((await guideBtn(page).innerText()) === 'Field Guide · 16/18', `backfill: ${await guideBtn(page).innerText()}`);
  await page.getByRole('button', { name: 'Dive Log · skill sonar' }).click();
  await page.getByRole('button', { name: 'Clear history…' }).click();
  expect(/Field Guide are kept/.test(await page.locator('dialog[open]').innerText()), 'dialog copy');
  await page.getByRole('button', { name: 'Clear history', exact: true }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  expect((await guideBtn(page).innerText()) === 'Field Guide · 16/18', 'clear history dropped guide progress');
}, { init: legacy });

const full = `localStorage.setItem('deepdive:v1', JSON.stringify({version:1,settings:{sound:false,music:false,musicSet:true,ambience:false,muted:false,reduceMotion:true},activeDaily:null,dailies:{},history:[],historyClearedAt:0,deepest:7000}))`;
for (const vp of [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
]) {
  await scenario(`GU-06-${vp.width}`, `Fully logged guide lays out without horizontal overflow at ${vp.width}px`, async (page) => {
    await guideBtn(page).click();
    await page.locator('section.guide').waitFor();
    expect((await page.locator('.guide-card.is-logged').count()) === 18, 'expected all logged');
    expect(await noOverflow(page), 'horizontal overflow');
    const clipped = await page.evaluate(() =>
      [...document.querySelectorAll('.guide-art svg')].filter((s) => {
        const a = s.getBoundingClientRect();
        const b = s.parentElement.getBoundingClientRect();
        return a.width > b.width + 0.5 || a.height > b.height + 0.5;
      }).length,
    );
    expect(clipped === 0, `${clipped} sprites overflow their frame`);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${EVID}/06-full-${vp.width}.png`, fullPage: vp.width < 1000 });
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    expect(await noOverflow(page), 'landing overflow');
    await page.screenshot({ path: `${EVID}/06-landing-${vp.width}.png` });
  }, { viewport: vp, init: full });
}

await scenario('GU-07', 'Keyboard: Tab reaches the Field Guide button, Enter opens it, Back works by keyboard', async (page) => {
  let found = false;
  for (let i = 0; i < 40 && !found; i++) {
    await page.keyboard.press('Tab');
    found = await page.evaluate(() => /^Field Guide/.test(document.activeElement?.textContent ?? ''));
  }
  expect(found, 'Field Guide button not reachable by Tab');
  await page.keyboard.press('Enter');
  await page.locator('section.guide').waitFor();
  await page.getByRole('button', { name: 'Back', exact: true }).focus();
  await page.keyboard.press('Enter');
  await guideBtn(page).waitFor();
});

await browser.close();
writeFileSync(`${EVID}/results.json`, JSON.stringify(results, null, 2));
const failed = results.filter((r) => r.status !== 'PASS');
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
