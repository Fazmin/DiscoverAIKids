// Opens the web edition (`npm run dev:web`) for screenshots and checks. Each page has its own
// browser context, so many can run side by side, each with its own children and progress.

import { chromium, webkit } from 'playwright-core';

export const WEB = process.env.WEB_URL ?? 'http://localhost:1430';
export const SIZES = {
  desktop: { viewport: { width: 1280, height: 800 } },
  tablet: { viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 },
  phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
  small: { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
  sideways: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
};

export const launch = () => (process.env.UI_ENGINE === 'webkit' ? webkit.launch() : chromium.launch({ channel: process.env.UI_CHANNEL ?? 'chrome', args: ['--mute-audio'] }));

/** A page signed in as a new child (tier 1 or 2; 0 stays on the first screen), with every module open. */
export async function open(browser, { size = 'desktop', tier = 1, theme = 'light', nickname = 'Maya', unlock = true, color = '#5B5BD6' } = {}) {
  const context = await browser.newContext({ ...SIZES[size], colorScheme: theme, reducedMotion: process.env.UI_MOTION ? 'no-preference' : 'reduce' });
  await context.addInitScript(() => sessionStorage.setItem('intro-seen', '1'));
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()));
  await page.goto(WEB);
  await page.waitForFunction(() => window.__goto && window.__invoke, null, { timeout: 30_000 });
  if (tier) {
    await page.evaluate(
      async ([tier, nickname, unlock, color]) => {
        const call = window.__invoke;
        const p = await call('create_profile', { input: { nickname, ageBand: tier === 1 ? '7-8' : '11-12', tier, avatar: { color } } });
        await call('update_profile', { profileId: p.id, patch: { settings: { ...p.settings, narration: false, sound: false } } });
        await call('set_pin', { pin: '2468' });
        await call('set_app_settings', { settings: { cameraAllowed: false, micAllowed: false, breakMinutes: 0, unlockAll: unlock } });
      },
      [tier, nickname, unlock, color],
    );
    await page.reload();
    await page.waitForFunction(() => window.__goto && window.__invoke);
    await page.locator('button.profile').first().click(); // the first screen always asks who is playing
    await page.waitForURL(/\/home/);
  }
  return page;
}

export async function go(page, path) {
  await page.evaluate((p) => window.__goto(p), path);
  await page.waitForTimeout(450);
  const at = new URL(page.url()).pathname;
  if (at !== path.split('?')[0]) throw new Error(`asked for ${path} but the app went to ${at}`);
}
