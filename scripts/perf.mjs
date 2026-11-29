// Performance measurements on the production build (ocean-animation-performance-stress skill).
// Usage: npm run build && npx vite preview --port 4173, then: node scripts/perf.mjs [url]
// Writes docs/qa/perf-results.json. Reports measured values only.
import { chromium } from 'playwright-core';
import { startPractice } from './lib.mjs';
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { QUESTIONS } from '../src/content/questions.ts';

const URL = process.argv[2] ?? 'http://127.0.0.1:4173/';
const answers = new Map(QUESTIONS.map((q) => [q.id, q]));
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });

const pct = (arr, p) => {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  return +s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)].toFixed(1);
};
const summary = (arr) => ({ n: arr.length, p50: pct(arr, 50), p95: pct(arr, 95), max: arr.length ? +Math.max(...arr).toFixed(1) : null });

const INSTRUMENT = () => {
  window.__lat = [];
  window.__frames = [];
  window.__descents = [];
  window.__work = []; // [timestamp, ms of rAF callback work] for app callbacks
  window.__loaf = [];
  const realRaf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) =>
    realRaf((t) => {
      const s = performance.now();
      cb(t);
      window.__work.push([t, performance.now() - s]);
    });
  try {
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__loaf.push({ start: e.startTime, dur: e.duration, scripts: (e.scripts || []).map((x) => x.invoker + ':' + Math.round(x.duration)).slice(0, 3) }))).observe({ type: 'long-animation-frame', buffered: true });
  } catch {}
  let last = 0;
  const loop = (t) => {
    if (last) window.__frames.push([t, t - last]);
    last = t;
    realRaf(loop);
  };
  realRaf(loop);
  document.addEventListener(
    'click',
    (e) => {
      const b = e.target.closest?.('button');
      if (!b) return;
      if (/Lock in/.test(b.textContent)) window.__t0 = performance.now();
      if (/Dive deeper/.test(b.textContent)) window.__descents.push(performance.now());
    },
    true,
  );
  new MutationObserver(() => {
    if (window.__t0 && document.querySelector('section.feedback')) {
      const t0 = window.__t0;
      window.__t0 = 0;
      realRaf(() => window.__lat.push(performance.now() - t0));
    }
  }).observe(document, { childList: true, subtree: true });
};

async function answerAll(page, correct = true) {
  for (let i = 0; i < 7; i++) {
    await page.locator('form.question').waitFor();
    const id = (await page.locator('form.question h2').getAttribute('id')).replace(/^prompt-/, '');
    const q = answers.get(id);
    if (q.format === 'choice') await page.locator(`label[for="${id}-c${correct ? q.answerIndex : (q.answerIndex + 1) % q.choices.length}"]`).click();
    else await page.locator('.typed-input').fill(correct ? q.canonical : 'x');
    await page.getByRole('button', { name: 'Lock in answer' }).click();
    await page.locator('section.feedback .btn-primary').click();
  }
  await page.locator('section.results').waitFor();
}

const out = { url: URL, env: {}, startup: {}, latency: {}, descentFrames: {}, memory: {} };
out.env = {
  cpu: execSync('sysctl -n machdep.cpu.brand_string').toString().trim(),
  memGB: Number(execSync('sysctl -n hw.memsize').toString()) / 2 ** 30,
  chrome: execSync('"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --version').toString().trim(),
  mode: 'headless, localhost vite preview (production build), viewport 1440x900 unless noted',
};

// 1) Startup: 3 cold (fresh context, empty cache) + 3 warm (reload).
{
  const cold = [];
  const warm = [];
  for (let i = 0; i < 3; i++) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const t = Date.now();
    await page.goto(URL);
    await page.getByRole('button', { name: 'Begin Dive' }).waitFor();
    const nav = await page.evaluate(() => {
      const n = performance.getEntriesByType('navigation')[0];
      const fcp = performance.getEntriesByName('first-contentful-paint')[0];
      return { dcl: n.domContentLoadedEventEnd, load: n.loadEventEnd, fcp: fcp?.startTime ?? null, transferKB: n.transferSize / 1024 };
    });
    cold.push({ ...nav, buttonVisibleMs: Date.now() - t });
    for (let j = 0; j < 1; j++) {
      const t2 = Date.now();
      await page.reload();
      await page.getByRole('button', { name: 'Begin Dive' }).waitFor();
      const n2 = await page.evaluate(() => {
        const n = performance.getEntriesByType('navigation')[0];
        const fcp = performance.getEntriesByName('first-contentful-paint')[0];
        return { dcl: n.domContentLoadedEventEnd, load: n.loadEventEnd, fcp: fcp?.startTime ?? null, transferKB: n.transferSize / 1024 };
      });
      warm.push({ ...n2, buttonVisibleMs: Date.now() - t2 });
    }
    await ctx.close();
  }
  const r = (a) => a.map((x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v === null ? null : +v.toFixed(1)])));
  out.startup = { cold: r(cold), warm: r(warm) };
}

// 2) Latency + descent frame times, at 1x and 4x CPU throttle, 3 practice runs each (all correct → 6 descents/run).
for (const rate of [1, 4]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(INSTRUMENT);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  await page.goto(URL);
  for (let run = 0; run < 3; run++) {
    if (run === 0) await startPractice(page);
    else await page.getByRole('button', { name: 'Dive again' }).click();
    await answerAll(page, true);
    await page.waitForTimeout(800);
  }
  const data = await page.evaluate(() => ({ lat: window.__lat, frames: window.__frames, descents: window.__descents, work: window.__work, loaf: window.__loaf }));
  const inD = (t) => data.descents.some((d) => t >= d && t <= d + 800);
  const inDescent = data.frames.filter(([t]) => inD(t)).map(([, dt]) => dt);
  const all = data.frames.map(([, dt]) => dt);
  // Sum all app rAF work that ran in the same frame (same timestamp).
  const perFrame = new Map();
  for (const [t, ms] of data.work) perFrame.set(t, (perFrame.get(t) ?? 0) + ms);
  const workDescent = [...perFrame].filter(([t]) => inD(t)).map(([, ms]) => ms);
  const workAll = [...perFrame.values()];
  out.latency[`cpu${rate}x`] = summary(data.lat);
  out.descentFrames[`cpu${rate}x`] = {
    frameIntervalDuringDescent: summary(inDescent),
    frameIntervalOverall: summary(all),
    appRafWorkPerFrameDuringDescent: summary(workDescent),
    appRafWorkPerFrameOverall: summary(workAll),
    longAnimationFrames: data.loaf.length,
    longestLoAF: data.loaf.sort((a, b) => b.dur - a.dur).slice(0, 3),
    descents: data.descents.length,
  };
  await ctx.close();
}

// 3) Resource growth across 20 repeated runs (forced GC before each sample).
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  const sample = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    await page.waitForTimeout(300);
    const { metrics } = await cdp.send('Performance.getMetrics');
    const m = Object.fromEntries(metrics.map((x) => [x.name, x.value]));
    return { heapMB: +(m.JSHeapUsedSize / 2 ** 20).toFixed(2), nodes: m.Nodes, listeners: m.JSEventListeners, canvases: await page.evaluate(() => document.querySelectorAll('canvas').length) };
  };
  await page.goto(URL);
  const samples = [];
  await startPractice(page);
  await answerAll(page, true);
  samples.push({ afterRun: 1, ...(await sample()) });
  for (let i = 2; i <= 20; i++) {
    await page.getByRole('button', { name: 'Dive again' }).click();
    await answerAll(page, i % 2 === 0);
    if (i % 5 === 0) samples.push({ afterRun: i, ...(await sample()) });
  }
  out.memory = { viewport: '390x844', samples };
  await ctx.close();
}

await browser.close();
writeFileSync('docs/qa/perf-results.json', JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
