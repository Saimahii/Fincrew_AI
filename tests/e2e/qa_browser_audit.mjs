/**
 * FinCrew AI — End-to-End Playwright QA Audit Script (Parts B, C & Browser Part D)
 * Runs against REAL local FastAPI (`127.0.0.1:8000`) + Vite preview (`127.0.0.1:4173`),
 * captures screenshots of every screen to `docs/qa/screenshots/`, tests all Part B & C
 * user journeys, tests backend-stopped resilience, measures real timings/memory/duplicate
 * requests/rapid-clicks, and writes raw JSON + text logs to `docs/qa/`.
 */

import { chromium } from '@playwright/test';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const REPO_ROOT = process.cwd();
const QA_DIR = path.join(REPO_ROOT, 'docs', 'qa');
const SHOTS_DIR = path.join(QA_DIR, 'screenshots');
fs.mkdirSync(SHOTS_DIR, { recursive: true });

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const TEMP_DB = path.join(QA_DIR, 'qa_e2e_temp.db');
if (fs.existsSync(TEMP_DB)) fs.unlinkSync(TEMP_DB);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForHttp(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {}
    await sleep(300);
  }
  return false;
}

function startBackend() {
  const proc = spawn(
    'python',
    ['-m', 'uvicorn', 'server:app', '--host', '127.0.0.1', '--port', '8000'],
    {
      cwd: path.join(REPO_ROOT, 'backend'),
      env: {
        ...process.env,
        DATABASE_URL: `sqlite:///${TEMP_DB.replace(/\\/g, '/')}`,
        GEMINI_API_KEY: '', // Deterministic rule-based fallback audit unless configured
        WATCHER_BG_ENABLED: 'false',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );
  return proc;
}

function startFrontend() {
  const proc = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'],
    {
      cwd: REPO_ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: true,
    }
  );
  return proc;
}

function killTree(proc) {
  if (!proc) return;
  try {
    if (process.platform === 'win32' && proc.pid) {
      execFileSync('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      proc.kill('SIGTERM');
    }
  } catch {}
}

const results = {
  startedAt: new Date().toISOString(),
  partB: [],
  partC: [],
  partDBrowser: {},
  consoleErrors: [],
  failedHttpResponses: [],
  failedRequests: [],
  backendStderrTail: [],
  pageErrors: [],
  unhandledRejections: [],
  networkRequests: [],
  duplicateRequests: [],
};

function record(bucket, name, status, detail = '') {
  const entry = { name, status, detail };
  bucket.push(entry);
  console.log(`[${status}] ${name}${detail ? ` — ${detail}` : ''}`);
}

let backendProc = null;
let frontendProc = null;
let browser = null;

try {
  console.log('Starting local FastAPI backend (127.0.0.1:8000) & Vite preview (127.0.0.1:4173)...');
  backendProc = startBackend();
  backendProc.stderr.on('data', (chunk) => {
    const lines = String(chunk).split(/\r?\n/).filter(Boolean);
    results.backendStderrTail.push(...lines);
    if (results.backendStderrTail.length > 60) {
      results.backendStderrTail = results.backendStderrTail.slice(-60);
    }
  });
  frontendProc = startFrontend();

  const [beOk, feOk] = await Promise.all([
    waitForHttp('http://127.0.0.1:8000/api/health', 25000),
    waitForHttp('http://127.0.0.1:4173', 25000),
  ]);
  if (!beOk) throw new Error('Backend failed to become healthy on http://127.0.0.1:8000/api/health');
  if (!feOk) throw new Error('Frontend preview failed to become ready on http://127.0.0.1:4173');

  browser = await chromium.launch({
    executablePath: fs.existsSync(CHROME_PATH) ? CHROME_PATH : undefined,
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });

  // Instrument active intervals, unhandled rejections, and memory inside the page
  await context.addInitScript(() => {
    window.__qaUnhandledRejections = [];
    window.addEventListener('unhandledrejection', (e) => {
      window.__qaUnhandledRejections.push(String(e.reason));
    });
    window.__qaActiveIntervals = new Set();
    const origSetInterval = window.setInterval.bind(window);
    const origClearInterval = window.clearInterval.bind(window);
    window.setInterval = (...args) => {
      const id = origSetInterval(...args);
      window.__qaActiveIntervals.add(id);
      return id;
    };
    window.clearInterval = (id) => {
      window.__qaActiveIntervals.delete(id);
      return origClearInterval(id);
    };
  });

  const page = await context.newPage();

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      results.consoleErrors.push(msg.text());
    }
  });
  page.on('response', (resp) => {
    if (resp.status() >= 400) {
      results.failedHttpResponses.push({ status: resp.status(), url: resp.url() });
    }
  });
  page.on('requestfailed', (req) => {
    results.failedRequests.push({ url: req.url(), error: req.failure()?.errorText || 'unknown' });
  });
  page.on('pageerror', (err) => {
    results.pageErrors.push(err.message);
  });

  const recentReqMap = new Map();
  page.on('request', (req) => {
    const url = req.url();
    if (!url.includes('/api/')) return;
    const now = Date.now();
    results.networkRequests.push({ method: req.method(), url, ts: now });
    const key = `${req.method()} ${url}`;
    const prevTs = recentReqMap.get(key);
    if (prevTs && now - prevTs < 1000) {
      results.duplicateRequests.push({ key, gapMs: now - prevTs });
    }
    recentReqMap.set(key, now);
  });

  // === B1: Initial load + First Load Time + 3D Scene Load Time ===
  const tLoadStart = Date.now();
  await page.goto('http://127.0.0.1:4173', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('header', { timeout: 15000 });
  const firstLoadMs = Date.now() - tLoadStart;

  let canvasMs = null;
  try {
    await page.waitForSelector('canvas', { timeout: 15000 });
    canvasMs = Date.now() - tLoadStart;
  } catch {}
  await sleep(1500);
  await page.screenshot({ path: path.join(SHOTS_DIR, '01_3d_stage.png'), fullPage: false });

  results.partDBrowser.firstLoadMs = firstLoadMs;
  results.partDBrowser.scene3DLoadMs = canvasMs;
  record(
    results.partB,
    'App loads with no console errors',
    results.consoleErrors.length === 0 && results.pageErrors.length === 0 ? 'PASS' : 'FAIL',
    `firstLoad=${firstLoadMs}ms, 3DCanvas=${canvasMs}ms, consoleErrors=${results.consoleErrors.length}, pageErrors=${results.pageErrors.length}`
  );

  // Dismiss first-time tour prompt if visible so it doesn't obscure buttons
  const skipBtn = page.getByRole('button', { name: /^Skip$/ });
  if (await skipBtn.isVisible().catch(() => false)) {
    await skipBtn.click();
    await sleep(300);
  }

  // === B2: Switch asset to NVDA ===
  try {
    const nvdaPreset = page.getByRole('button', { name: /^NVDA$/ }).first();
    await nvdaPreset.click();
    await sleep(2500);
    const bodyText = await page.locator('body').innerText();
    const switched = bodyText.includes('NVDA');
    record(results.partB, 'Switch asset (NVDA)', switched ? 'PASS' : 'FAIL', switched ? 'NVDA visible on stage' : 'NVDA not found');
  } catch (e) {
    record(results.partB, 'Switch asset (NVDA)', 'FAIL', e.message);
  }

  // === B3 & D: Run Pipeline + Rapid-Click Test ===
  try {
    const runBtn = page.locator('header button', { hasText: /Run Pipeline|Running/ }).first();
    const isAlreadyRunning = await runBtn.isDisabled().catch(() => false);
    if (!isAlreadyRunning) {
      await runBtn.click();
    }
    // Rapid-click check: button should be disabled while running
    await sleep(150);
    const disabledWhileRunning = await runBtn.isDisabled().catch(() => false);
    results.partDBrowser.rapidPipelineDisabledGuard = disabledWhileRunning;
    record(results.partB, 'Run pipeline & disabled guard on rapid click', disabledWhileRunning ? 'PASS' : 'FAIL', `disabledWhileRunning=${disabledWhileRunning}`);
    await sleep(2500);
  } catch (e) {
    record(results.partB, 'Run pipeline & disabled guard on rapid click', 'FAIL', e.message);
  }

  // === B4: Open every tab & take screenshot of every screen ===
  const tabs = [
    { label: 'Verification', shot: '02_phase1_verification.png', checkText: /RSI|Fact-Checker|Verification/i },
    { label: 'Debate Arena', shot: '03_phase2_debate.png', checkText: /Debate|Bull|Bear/i },
    { label: '24/7 Watcher', shot: '04_phase3_watcher.png', checkText: /Watcher|Baseline|Threshold/i },
    { label: 'Analytics', shot: '05_analytics_charts.png', checkText: /Monte Carlo|Forecast|Analytics|RSI/i },
    { label: 'Paper Trade', shot: '06_paper_trading.png', checkText: /Paper|Wallet|USD|BUY/i },
    { label: 'Blueprint', shot: '07_architecture_blueprint.png', checkText: /Architecture|Phase|Agent/i },
  ];

  for (const t of tabs) {
    try {
      await page.locator('header nav button', { hasText: t.label }).click();
      await sleep(1200);
      const txt = await page.locator('body').innerText();
      const ok = t.checkText.test(txt);
      await page.screenshot({ path: path.join(SHOTS_DIR, t.shot), fullPage: false });
      record(results.partB, `Tab opens: ${t.label}`, ok ? 'PASS' : 'FAIL', `screenshot=${t.shot}`);
    } catch (e) {
      record(results.partB, `Tab opens: ${t.label}`, 'FAIL', e.message);
    }
  }

  // === B5: Debate runs & accepts user input + Report exports ===
  try {
    await page.locator('header nav button', { hasText: 'Debate Arena' }).click();
    await sleep(800);
    const startDebateBtn = page.locator('button', { hasText: /Start Live Debate|Launch|Begin/i }).first();
    if (await startDebateBtn.isVisible().catch(() => false)) {
      await startDebateBtn.click();
      await sleep(1000);
    }
    const floorBtn = page.locator('button', { hasText: /Give My Input|Your Turn|Speak Now/i }).first();
    if (await floorBtn.isVisible().catch(() => false)) {
      await floorBtn.click();
      await sleep(600);
    }
    const debateInput = page.locator('textarea').first();
    let userInputWorked = false;
    if (await debateInput.isVisible().catch(() => false)) {
      await debateInput.fill('What is the biggest valuation risk for NVDA over 3 years?');
      const submitDebateBtn = page.locator('form button[type="submit"]').first();
      await submitDebateBtn.click();
      await sleep(2500);
      const txt = await page.locator('body').innerText();
      userInputWorked = /Verdict|Synthesis|Bull|Bear/i.test(txt);
    }
    await page.screenshot({ path: path.join(SHOTS_DIR, '03_phase2_debate.png'), fullPage: false });
    record(results.partB, 'Debate runs and accepts user input', userInputWorked ? 'PASS' : 'FAIL', userInputWorked ? 'Synthesis rendered' : 'Debate input/verdict not reached');

    // Report exports (PDF / HTML / MD)
    let exportCount = 0;
    for (const label of [/\.PDF/i, /\.HTML/i, /\.MD/i]) {
      const btn = page.locator('button', { hasText: label }).first();
      if (await btn.isVisible().catch(() => false)) {
        const dlPromise = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
        await btn.click();
        const dl = await dlPromise;
        if (dl) exportCount += 1;
        await sleep(300);
      }
    }
    record(results.partB, 'Report exports (.PDF/.HTML/.MD)', exportCount >= 2 ? 'PASS' : 'FAIL', `downloadsTriggered=${exportCount}/3`);
  } catch (e) {
    record(results.partB, 'Debate & Report exports', 'FAIL', e.message);
  }

  // === B6: Watcher Alert ===
  try {
    await page.locator('header nav button', { hasText: '24/7 Watcher' }).click();
    await sleep(800);
    const shockBtn = page.locator('button', { hasText: /Simulate.*Shock/i }).first();
    await shockBtn.click();
    await sleep(1000);
    const txt = await page.locator('body').innerText();
    const alertShown = /Shock|Alert|BREACH|delta|\+14/i.test(txt);
    await page.screenshot({ path: path.join(SHOTS_DIR, '04_phase3_watcher.png'), fullPage: false });
    record(results.partB, 'Watcher alert triggers & displays', alertShown ? 'PASS' : 'FAIL', alertShown ? 'Simulated shock alert visible' : 'Alert text not detected');
  } catch (e) {
    record(results.partB, 'Watcher alert triggers & displays', 'FAIL', e.message);
  }

  // === B7 & D: Paper Buy & Sell + Rapid Double-Click BUY Test ===
  try {
    await page.locator('header nav button', { hasText: 'Paper Trade' }).click();
    await sleep(1000);
    // Reset portfolio cleanly first via API so numbers are exact
    await fetch('http://127.0.0.1:8000/api/portfolio/reset', { method: 'POST' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await sleep(1200);
    await page.locator('header nav button', { hasText: 'Paper Trade' }).click();
    await sleep(1000);

    // Ensure NVDA selected in trade view
    const nvdaTradeBtn = page.locator('button', { hasText: /^NVDA$/ }).first();
    if (await nvdaTradeBtn.isVisible().catch(() => false)) {
      await nvdaTradeBtn.click();
      await sleep(1200);
    }

    // Buy 2 shares
    const qtyInput = page.locator('input[type="number"]').first();
    await qtyInput.fill('2');
    const submitTradeBtn = page.locator('form button[type="submit"]').first();
    await submitTradeBtn.click();
    await sleep(1200);

    const afterBuy = await (await fetch('http://127.0.0.1:8000/api/portfolio')).json();
    const heldAfterBuy = afterBuy.holdings?.NVDA?.qty || 0;

    // Rapid double-click BUY test (Part D): double-click BUY 1 share rapidly!
    await qtyInput.fill('1');
    await Promise.all([submitTradeBtn.click(), submitTradeBtn.click()]);
    await sleep(1200);
    const afterDoubleClick = await (await fetch('http://127.0.0.1:8000/api/portfolio')).json();
    const heldAfterDouble = afterDoubleClick.holdings?.NVDA?.qty || 0;
    const doubleClickDelta = heldAfterDouble - heldAfterBuy;
    results.partDBrowser.doubleClickBuyDeltaShares = doubleClickDelta;

    // Sell 1 share
    const sellModeBtn = page.locator('button', { hasText: /SELL/i }).first();
    await sellModeBtn.click();
    await qtyInput.fill('1');
    await submitTradeBtn.click();
    await sleep(1200);
    const afterSell = await (await fetch('http://127.0.0.1:8000/api/portfolio')).json();
    const heldAfterSell = afterSell.holdings?.NVDA?.qty || 0;

    await page.screenshot({ path: path.join(SHOTS_DIR, '06_paper_trading.png'), fullPage: false });
    const tradeOk = heldAfterBuy === 2 && heldAfterSell === heldAfterDouble - 1;
    record(
      results.partB,
      'Paper trade BUY and SELL',
      tradeOk ? 'PASS' : 'FAIL',
      `afterBuy=${heldAfterBuy}, afterDoubleClick=${heldAfterDouble} (delta=${doubleClickDelta}), afterSell=${heldAfterSell}`
    );
    record(
      results.partB,
      'Rapid double-click BUY protection (Part D)',
      doubleClickDelta === 1 ? 'PASS' : 'FAIL',
      `Expected +1 share on rapid double-click, actual +${doubleClickDelta} shares`
    );
  } catch (e) {
    record(results.partB, 'Paper trade BUY and SELL', 'FAIL', e.message);
  }

  // === B8 & PART C: Finley Chat Drawer + All FINLEY_ASSISTANT.md Typed Commands ===
  // Fetch ground-truth NVDA API metrics directly for exact number comparison
  let nvdaApi = { price: null, rsi: null, pe: null };
  try {
    const nvdaRes = await fetch('http://127.0.0.1:8000/api/market/NVDA');
    if (nvdaRes.ok) {
      nvdaApi = await nvdaRes.json();
    } else {
      const errTxt = await nvdaRes.text();
      record(results.partC, 'Direct API ground-truth fetch GET /api/market/NVDA', 'FAIL', `HTTP ${nvdaRes.status}: ${errTxt.slice(0, 200)}`);
    }
  } catch (e) {
    record(results.partC, 'Direct API ground-truth fetch GET /api/market/NVDA', 'FAIL', e.message);
  }
  const portfolioBeforeFinley = await (await fetch('http://127.0.0.1:8000/api/portfolio')).json();

  await page.locator('header nav button', { hasText: '3D Stage' }).click();
  await sleep(600);
  const openChatBtn = page.locator('button', { hasText: 'Chat with Finley' });
  await openChatBtn.click();
  await sleep(500);

  const chatInput = page.locator('input[placeholder*="Ask Finley"]');
  const sendChat = async (text) => {
    await chatInput.fill(text);
    await chatInput.press('Enter');
    await sleep(2200);
    return await page.locator('body').innerText();
  };

  // C1: "What do you think, can I invest in NVDA?"
  const c1Text = await sendChat('What do you think, can I invest in NVDA?');
  const c1PriceMatch = nvdaApi.price && c1Text.includes(nvdaApi.price);
  const c1PeMatch = nvdaApi.pe && c1Text.includes(String(nvdaApi.pe));
  const c1RsiMatch = nvdaApi.rsi && c1Text.includes(String(nvdaApi.rsi));
  const c1Disclaimer = /not financial advice/i.test(c1Text);
  const c1FallbackBanner = /Rule-Based Fallback Active/i.test(c1Text);
  record(
    results.partC,
    'C1: "What do you think, can I invest in NVDA?" (numbers match API + disclaimer + fallback banner)',
    c1PriceMatch && c1RsiMatch && c1Disclaimer && c1FallbackBanner ? 'PASS' : 'FAIL',
    `apiPrice=${nvdaApi.price}(match=${c1PriceMatch}), apiRSI=${nvdaApi.rsi}(match=${c1RsiMatch}), apiPE=${nvdaApi.pe}(match=${c1PeMatch}), disclaimer=${c1Disclaimer}, fallbackBanner=${c1FallbackBanner}`
  );
  record(results.partB, 'Chat drawer reply & fallback banner visible', c1FallbackBanner && c1PriceMatch ? 'PASS' : 'FAIL', `fallbackBanner=${c1FallbackBanner}`);

  // C2: "What about its P/E?"
  const c2Text = await sendChat('What about its P/E?');
  const c2Ok = c2Text.includes(String(nvdaApi.pe)) && /Price-to-Earnings|P\/E/i.test(c2Text);
  record(
    results.partC,
    'C2: Follow-up "What about its P/E?" resolves NVDA and matches exact API P/E',
    c2Ok ? 'PASS' : 'FAIL',
    `expectedPE=${nvdaApi.pe}, matched=${c2Ok}`
  );

  // C3: "Buy 5 shares of it" then "cancel"
  const c3AskText = await sendChat('Buy 5 shares of it');
  const asksConfirm = /Please confirm:\s*BUY\s*5\s*shares\s*of\s*NVDA/i.test(c3AskText);
  const c3CancelText = await sendChat('cancel');
  const cancelledOk = /Cancelled the pending BUY 5 NVDA/i.test(c3CancelText);
  const portfolioAfterCancel = await (await fetch('http://127.0.0.1:8000/api/portfolio')).json();
  const portfolioUnchanged =
    portfolioAfterCancel.cashUSD === portfolioBeforeFinley.cashUSD &&
    (portfolioAfterCancel.holdings?.NVDA?.qty || 0) === (portfolioBeforeFinley.holdings?.NVDA?.qty || 0);
  record(
    results.partC,
    'C3: "Buy 5 shares of it" then "cancel" (resolves NVDA, asks confirm, zero mutation on cancel)',
    asksConfirm && cancelledOk && portfolioUnchanged ? 'PASS' : 'FAIL',
    `asksConfirm=${asksConfirm}, cancelled=${cancelledOk}, portfolioUnchanged=${portfolioUnchanged}`
  );

  // C4: "I am new, show me the whole app" + next, back, exit
  const c4Start = await sendChat('I am new, show me the whole app');
  const tourStarted = /Guided Tour • Step 1\/7/i.test(c4Start);
  const c4Next = await sendChat('next');
  const tourStep2 = /Guided Tour • Step 2\/7/i.test(c4Next);
  const c4Back = await sendChat('back');
  const tourBack1 = /Guided Tour • Step 1\/7/i.test(c4Back);
  await page.screenshot({ path: path.join(SHOTS_DIR, '08_finley_chat_and_tour.png'), fullPage: false });
  const c4Exit = await sendChat('exit');
  const tourExited = /Exited the guided tour/i.test(c4Exit);
  record(
    results.partC,
    'C4: "I am new, show me the whole app" (7-step tour + next/back/exit)',
    tourStarted && tourStep2 && tourBack1 && tourExited ? 'PASS' : 'FAIL',
    `started=${tourStarted}, step2=${tourStep2}, back1=${tourBack1}, exited=${tourExited}`
  );

  // C5: "Only teach me the watcher"
  const c5Text = await sendChat('Only teach me the watcher');
  const singleWatcherOk = /Single-Feature Tour/i.test(c5Text) && /24\/7 Live Watcher Studio/i.test(c5Text);
  await sendChat('exit');
  record(
    results.partC,
    'C5: "Only teach me the watcher" (single-feature tour opens Phase 3 Watcher)',
    singleWatcherOk ? 'PASS' : 'FAIL',
    `singleWatcherOk=${singleWatcherOk}`
  );

  // === PART D Browser Reliability: Short 15s Active Memory & Interval Sample ===
  const memBefore = await page.evaluate(() => ({
    heapMB: performance.memory ? Number((performance.memory.usedJSHeapSize / 1048576).toFixed(2)) : null,
    activeIntervals: window.__qaActiveIntervals ? window.__qaActiveIntervals.size : null,
  }));
  for (const label of ['Verification', 'Debate Arena', '24/7 Watcher', 'Analytics', 'Paper Trade', '3D Stage']) {
    await page.locator('header nav button', { hasText: label }).click();
    await sleep(1500);
  }
  const memAfter = await page.evaluate(() => ({
    heapMB: performance.memory ? Number((performance.memory.usedJSHeapSize / 1048576).toFixed(2)) : null,
    activeIntervals: window.__qaActiveIntervals ? window.__qaActiveIntervals.size : null,
    unhandled: window.__qaUnhandledRejections || [],
  }));
  results.unhandledRejections = memAfter.unhandled;
  results.partDBrowser.memorySampleBeforeMB = memBefore.heapMB;
  results.partDBrowser.memorySampleAfterMB = memAfter.heapMB;
  results.partDBrowser.activeIntervalsBefore = memBefore.activeIntervals;
  results.partDBrowser.activeIntervalsAfter = memAfter.activeIntervals;
  results.partDBrowser.totalApiRequests = results.networkRequests.length;
  results.partDBrowser.duplicateApiRequests = results.duplicateRequests;

  // === B9: Backend Stopped Resilience Test ===
  killTree(backendProc);
  backendProc = null;
  await sleep(1500);

  // Click health check button or reload to verify offline detection & non-freeze
  await page.reload({ waitUntil: 'domcontentloaded' });
  await sleep(2500);
  const offlineText = await page.locator('body').innerText();
  const showsOffline = /Offline Fallback/i.test(offlineText);
  // Confirm UI does NOT freeze: switch to Paper Trade and back, open Chat Drawer and send message
  await page.locator('header nav button', { hasText: 'Paper Trade' }).click();
  await sleep(500);
  await page.locator('header nav button', { hasText: '3D Stage' }).click();
  await sleep(500);
  const openChatOffline = page.locator('button', { hasText: 'Chat with Finley' });
  if (await openChatOffline.isVisible().catch(() => false)) {
    await openChatOffline.click();
    await sleep(400);
  }
  const chatInputOff = page.locator('input[placeholder*="Ask Finley"]');
  await chatInputOff.fill('What is the price?');
  await chatInputOff.press('Enter');
  await sleep(1500);
  const offlineChatText = await page.locator('body').innerText();
  const offlineResponsive = /Rule-Based Fallback Active|Backend server offline|cached snapshot|NIFTY|NVDA/i.test(offlineChatText);
  await page.screenshot({ path: path.join(SHOTS_DIR, '09_backend_offline.png'), fullPage: false });
  record(
    results.partB,
    'Backend stopped: clear offline status and UI does not freeze',
    showsOffline && offlineResponsive ? 'PASS' : 'FAIL',
    `showsOffline=${showsOffline}, offlineResponsive=${offlineResponsive}`
  );
} catch (err) {
  console.error('FATAL QA BROWSER AUDIT ERROR:', err);
  record(results.partB, 'Browser audit runner', 'FAIL', String(err.stack || err));
} finally {
  if (browser) await browser.close().catch(() => {});
  killTree(backendProc);
  killTree(frontendProc);
  await sleep(600);
  if (fs.existsSync(TEMP_DB)) {
    try { fs.unlinkSync(TEMP_DB); } catch {}
  }

  results.finishedAt = new Date().toISOString();
  fs.writeFileSync(path.join(QA_DIR, 'part_b_c_browser_raw.json'), JSON.stringify(results, null, 2), 'utf8');
  const partCTxt = [
    '=== PART C: FINLEY ASSISTANT TYPED AUDIT RAW RESULTS ===',
    ...results.partC.map((r) => `[${r.status}] ${r.name} :: ${r.detail}`),
    '',
    '=== PART B: PLAYWRIGHT E2E RAW RESULTS ===',
    ...results.partB.map((r) => `[${r.status}] ${r.name} :: ${r.detail}`),
    '',
    '=== BROWSER METRICS (PART D) ===',
    JSON.stringify(results.partDBrowser, null, 2),
    '',
    `Console Errors (${results.consoleErrors.length}):`,
    ...results.consoleErrors,
    '',
    `Failed HTTP Responses (${results.failedHttpResponses.length}):`,
    ...results.failedHttpResponses.map((r) => `${r.status} ${r.url}`),
    '',
    `Failed Requests (${results.failedRequests.length}):`,
    ...results.failedRequests.map((r) => `${r.error} ${r.url}`),
    '',
    `Backend Stderr Tail (${results.backendStderrTail.length} lines):`,
    ...results.backendStderrTail.slice(-30),
    '',
    `Page Errors (${results.pageErrors.length}):`,
    ...results.pageErrors,
    '',
    `Unhandled Rejections (${results.unhandledRejections.length}):`,
    ...results.unhandledRejections,
  ].join('\n');
  fs.writeFileSync(path.join(QA_DIR, 'part_c_finley.txt'), partCTxt, 'utf8');
  console.log('\nSaved raw browser & Finley audit logs to docs/qa/part_c_finley.txt and docs/qa/part_b_c_browser_raw.json');
  process.exit(0);
}
