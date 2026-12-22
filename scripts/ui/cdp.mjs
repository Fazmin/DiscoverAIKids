// Drives the real desktop app for screenshots and smoke checks.
//
// Windows (WebView2): start the app with remote debugging and a scratch data folder:
//   set DISCOVER_AI_DATA_DIR=<scratch folder>
//   set WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9339
//   npm run tauri dev
// then run a scenario, e.g. `node scripts/ui/tour.mjs`.
//
// macOS (WebKit has no debugging port): start the app with the automation bridge instead,
//   DISCOVER_AI_DATA_DIR=<scratch folder> DISCOVER_AI_AUTOMATION=9341 npm run tauri dev
// and run the scenario with UI_ENGINE=webkit, e.g. `UI_ENGINE=webkit node scripts/ui/tour.mjs`.
// The pages then run in Playwright's WebKit (the engine behind the Mac and iPad web views),
// and every Rust command goes to the real app through the bridge (see remote.mjs). Add
// UI_DEVICE="iPad Pro 11" (or any Playwright device name) to lay pages out at iPad size.
// The browser has no window and makes no sound. Add UI_SHOW=1 to watch it work.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, devices, webkit } from 'playwright-core';
import { remote } from './remote.mjs';

export const BASE = 'http://localhost:1420';
const ENGINE = process.env.UI_ENGINE ?? 'webview2';
const DEVICE = process.env.UI_DEVICE;
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
export const SHOTS = join(process.cwd(), '.verify', ENGINE === 'webkit' ? `shots-webkit${DEVICE ? `-${slug(DEVICE)}` : ''}` : 'shots');

export async function connect(port = 9339) {
  if (ENGINE === 'webkit') return connectWebKit();
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
  const context = browser.contexts()[0];
  // Only ever touch the app's own page.
  const page = context.pages().find((p) => p.url().startsWith(BASE));
  if (!page) throw new Error(`no app page at ${BASE}; is \`npm run tauri dev\` running?`);
  page.setDefaultTimeout(10_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  mkdirSync(SHOTS, { recursive: true });
  return { browser, page, errors };
}

/** The page side of Tauri's IPC, answered by the real app through the automation bridge. */
function tauriShim() {
  let next = 1;
  window.__TAURI_INTERNALS__ = {
    metadata: { currentWindow: { label: 'main' }, currentWebview: { windowLabel: 'main', label: 'main' } },
    plugins: {},
    transformCallback(callback, once) {
      const id = next++;
      window[`_${id}`] = (result) => {
        if (once) delete window[`_${id}`];
        return callback?.(result);
      };
      return id;
    },
    unregisterCallback(id) {
      delete window[`_${id}`];
    },
    convertFileSrc: (path, protocol = 'asset') => `${protocol}://localhost/${encodeURIComponent(path)}`,
    async invoke(cmd, args = {}) {
      // Window chrome (title-bar theme) belongs to the real app's window, not this page.
      if (cmd.startsWith('plugin:')) return null;
      const reply = await window.__appInvoke(cmd, args);
      if (reply.ok) return reply.value;
      throw reply.error;
    },
  };
}

/** Plays every sound at zero volume: noise from a browser with no window is a mystery. */
function silence() {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...rest) {
    if (!(to instanceof AudioDestinationNode)) return connect.call(this, to, ...rest);
    const off = to.context.createGain();
    off.gain.value = 0;
    connect.call(off, to);
    return connect.call(this, off, ...rest);
  };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    this.muted = true;
    return play.call(this);
  };
}

async function connectWebKit() {
  const app = await remote();
  const browser = await webkit.launch({ headless: !process.env.UI_SHOW, slowMo: process.env.UI_SHOW ? 120 : 0 });
  // UI_DEVICE is a Playwright device name, or <width>x<height> for a tablet of that size
  // (e.g. 744x1133, the smallest iPad held upright).
  const size = DEVICE?.match(/^(\d+)x(\d+)$/);
  const tablet = size && { viewport: { width: Number(size[1]), height: Number(size[2]) }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
  const options = DEVICE ? { ...(tablet ?? devices[DEVICE]) } : { viewport: { width: 1280, height: 789 }, deviceScaleFactor: 2 };
  if (DEVICE && !tablet && !devices[DEVICE]) throw new Error(`unknown Playwright device "${DEVICE}"`);
  const context = await browser.newContext(options);
  await context.exposeBinding('__appInvoke', async (_source, cmd, args) => {
    const js = `return await window.__TAURI_INTERNALS__.invoke(${JSON.stringify(cmd)}, ${JSON.stringify(args ?? {})});`;
    const reply = await app.call(js);
    // `tauri dev` restarted the app mid-call: ask again once it's back.
    if (!reply.ok && String(reply.error).startsWith('automation bridge closed')) return app.call(js);
    return reply;
  });
  await context.addInitScript(tauriShim);
  await context.addInitScript(silence);
  // Straight to the first screen: the opening would only add a wait to every run.
  await context.addInitScript(() => sessionStorage.setItem('intro-seen', '1'));
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(BASE);
  await page.waitForFunction(() => typeof window.__goto === 'function');
  await quiet(page);
  mkdirSync(SHOTS, { recursive: true });
  const close = browser.close.bind(browser);
  browser.close = async () => {
    app.close();
    await close();
  };
  return { browser, page, errors };
}

/** Waits for animations to settle, then saves a screenshot. */
export async function shot(page, name, { wait = 900 } = {}) {
  await page.waitForTimeout(wait);
  const path = join(SHOTS, `${name}.png`);
  await page.screenshot({ path });
  console.log('shot', name);
  if (DEVICE) await checkLayout(page, name);
  return path;
}

/**
 * Tablet runs (UI_DEVICE set): every screenshot also checks the layout, because an iPad held
 * upright is narrower than the desktop window can ever be. Reports controls that run off
 * the screen's edge and controls that sit on top of each other, and keeps them all in
 * .verify/layout-<device>.json.
 */
const layoutReport = [];
async function checkLayout(page, screen) {
  const problems = await page.evaluate(() => {
    const W = document.documentElement.clientWidth;
    const visible = (el) => {
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 2 && r.height > 2;
    };
    // Something between the element and the page clips or scrolls it on purpose.
    const clippedByAncestor = (el) => {
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (/(hidden|auto|scroll|clip)/.test(cs.overflowX + cs.overflow)) {
          const r = a.getBoundingClientRect();
          if (r.right <= W + 1 && r.left >= -1) return true;
        }
      }
      return false;
    };
    const label = (el) => (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
    const controls = [...document.querySelectorAll('button, a[href], input, select, textarea, [role="button"], [role="tab"], [role="switch"]')].filter(visible);
    const out = [];
    for (const el of controls) {
      const r = el.getBoundingClientRect();
      if ((r.right > W + 1 || r.left < -1) && !clippedByAncestor(el)) out.push(`off the edge: "${label(el)}" (${Math.round(r.left)}–${Math.round(r.right)} of ${W})`);
    }
    // Content in the normal flow, not decorations placed outside on purpose (confetti,
    // sparkles: absolutely positioned and clipped).
    const inFlowOf = (root) => (d) => { for (let a = d; a && a !== root; a = a.parentElement) if (/absolute|fixed/.test(getComputedStyle(a).position)) return false; return true; };
    // The whole page pushed sideways, or real content wider than the screen.
    if (window.scrollX > 0) out.push(`page pushed sideways by ${Math.round(window.scrollX)} px`);
    const wide = [...document.querySelectorAll('body *')].find((d) => d.getBoundingClientRect().right > W + 2 && visible(d) && inFlowOf(document.body)(d) && !d.closest('[data-clip-ok]'));
    if (wide && !clippedByAncestor(wide)) out.push(`wider than the screen: ${wide.tagName.toLowerCase()}.${[...wide.classList].join('.')} (to ${Math.round(wide.getBoundingClientRect().right)} of ${W})`);
    // Content cut off inside a box that hides overflow (scrolling boxes are meant to scroll).
    // Boxes that slide content off-screen on purpose mark themselves with data-clip-ok.
    for (const el of document.querySelectorAll('body *')) {
      if (!visible(el) || el.closest('[data-clip-ok]')) continue;
      const cs = getComputedStyle(el);
      if (!/^(hidden|clip)$/.test(cs.overflowX)) continue;
      if (el.scrollWidth <= el.clientWidth + 4 || el.clientWidth <= 40) continue;
      // Only content in the normal flow counts: decorations placed outside on purpose
      // (confetti, sparkles) are absolutely positioned.
      const edge = el.getBoundingClientRect().right;
      const cut = [...el.querySelectorAll('*')].find((d) => d.getBoundingClientRect().right > edge + 2 && visible(d) && inFlowOf(el)(d));
      if (cut) out.push(`cut off: ${el.tagName.toLowerCase()}.${[...el.classList].join('.')} (${el.scrollWidth} in ${el.clientWidth}, e.g. ${cut.tagName.toLowerCase()}.${[...cut.classList].join('.')})`);
    }
    // Sentences squeezed into a column so narrow that they read a word or two per line.
    for (const el of document.querySelectorAll('p, li, span, b, small, h2, h3, figcaption, button, label')) {
      if (!visible(el) || el.children.length > 2) continue;
      const text = el.textContent.trim();
      const r = el.getBoundingClientRect();
      if (text.length > 60 && r.width < 120 && r.height > 4 * parseFloat(getComputedStyle(el).lineHeight || '20')) {
        out.push(`squeezed: "${text.slice(0, 30)}…" (${Math.round(r.width)} px wide)`);
      }
    }
    // Overlapping controls, ignoring ones nested inside each other and fixed overlays
    // (pop-ups and captions are meant to sit on top).
    const fixed = (el) => { for (let a = el; a; a = a.parentElement) if (getComputedStyle(a).position === 'fixed') return true; return false; };
    // Controls scrolled out of sight inside their own scrolling box can't be on top of anything.
    const shown = (el) => {
      const r = el.getBoundingClientRect();
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        if (!/(hidden|auto|scroll|clip)/.test(getComputedStyle(a).overflow)) continue;
        const b = a.getBoundingClientRect();
        if (r.bottom <= b.top + 1 || r.top >= b.bottom - 1 || r.right <= b.left + 1 || r.left >= b.right - 1) return false;
      }
      return true;
    };
    const flat = controls.filter((el) => !fixed(el) && shown(el));
    for (let i = 0; i < flat.length; i++) {
      for (let j = i + 1; j < flat.length; j++) {
        const a = flat[i], b = flat[j];
        if (a.contains(b) || b.contains(a)) continue;
        const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
        const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
        const h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
        if (w <= 0 || h <= 0) continue;
        const smaller = Math.min(ra.width * ra.height, rb.width * rb.height);
        // One wholly inside the other is layering on purpose (spots on a tappable picture).
        if (w * h >= smaller - 1) continue;
        if ((w * h) / smaller > 0.25) out.push(`overlap: "${label(a)}" and "${label(b)}"`);
      }
    }
    return out;
  });
  if (!problems.length) return;
  for (const p of problems.slice(0, 6)) console.log(`  layout ${screen}: ${p}`);
  layoutReport.push({ screen, problems });
  writeFileSync(join(process.cwd(), '.verify', `layout-${slug(DEVICE)}.json`), JSON.stringify(layoutReport, null, 2) + '\n');
}

/** In-app navigation (a full reload would drop the Tauri bridge). */
export async function go(page, path) {
  await page.evaluate((p) => window.__goto(p), path);
  await page.waitForTimeout(600);
  await quiet(page);
}

/** Scrolls the page down by `dy` pixels (tablet WebKit has no mouse wheel). */
export async function scroll(page, dy) {
  if (DEVICE) await page.evaluate((y) => window.scrollBy(0, y), dy);
  else await page.mouse.wheel(0, dy);
}

export async function setTheme(page, theme) {
  const isDark = await page.evaluate(() => document.documentElement.dataset.theme === 'dark');
  if ((theme === 'dark') !== isDark) {
    await page.locator('button.toggle').first().click();
    await page.waitForTimeout(400);
  }
}

/** Silences reading aloud and sounds during automated runs. */
export async function quiet(page) {
  await page.evaluate(() => {
    window.speechSynthesis?.cancel();
    // Pretend each utterance (and recorded clip) finishes at once, so read-aloud buttons settle.
    window.speechSynthesis.speak = (u) => setTimeout(() => u.onend?.(new Event('end')), 20);
    HTMLMediaElement.prototype.play = function () {
      setTimeout(() => this.dispatchEvent(new Event('ended')), 20);
      return Promise.resolve();
    };
  });
}
