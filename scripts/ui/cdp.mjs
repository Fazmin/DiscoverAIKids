// Drives the real desktop app (Tauri + WebView2) for screenshots and smoke checks.
//
// Start the app with remote debugging and a scratch data folder:
//   set DISCOVER_AI_DATA_DIR=<scratch folder>
//   set WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9339
//   npm run tauri dev
// then run a scenario, e.g. `node scripts/ui/tour.mjs`.

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

export const BASE = 'http://localhost:1420';
export const SHOTS = join(process.cwd(), '.verify', 'shots');

export async function connect(port = 9339) {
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

/** Waits for animations to settle, then saves a screenshot. */
export async function shot(page, name, { wait = 900 } = {}) {
  await page.waitForTimeout(wait);
  const path = join(SHOTS, `${name}.png`);
  await page.screenshot({ path });
  console.log('shot', name);
  return path;
}

/** In-app navigation (a full reload would drop the Tauri bridge). */
export async function go(page, path) {
  await page.evaluate((p) => window.__goto(p), path);
  await page.waitForTimeout(600);
  await quiet(page);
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
