// The finished website, used the way a family would: front page, a new child, a lesson,
// closing and reopening, a shared link, no connection, and a backup moved to a new browser.
// Needs `npm run build:web` and `npm run preview:web`. UI_ENGINE=webkit runs it in WebKit.

import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { playLesson } from './solver.mjs';
import { launch, SIZES } from './web.mjs';

const SITE = process.env.SITE ?? 'http://localhost:4173/DiscoverAIKids';
const size = process.argv[2] ?? 'phone';
const browser = await launch();
const problems = [];
let step = '';
const say = (s) => ((step = s), console.log(`· ${s}`));
const check = (ok, what) => (ok ? null : (problems.push(what), console.log(`  ✗ ${what}`)));

async function visitor() {
  const context = await browser.newContext({ ...SIZES[size], reducedMotion: 'reduce', acceptDownloads: true });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  page.on('pageerror', (e) => check(false, `${step}: ${e}`));
  page.on('response', (r) => r.status() >= 400 && r.status() !== 404 && check(false, `${step}: ${r.status()} ${r.url()}`));
  return { context, page };
}
const press = (page, name) => page.getByRole('button', { name }).first().click();

try {
  const { context, page } = await visitor();
  say('front page to the game');
  await page.goto(`${SITE}/`);
  await page.getByRole('link', { name: 'Play now' }).first().click();
  await page.getByRole('link', { name: 'Let’s start!' }).or(page.getByRole('link', { name: "Let's start!" })).click();

  say('a new child');
  await page.locator('#nick').fill('Star Coder');
  await press(page, /^Next/);
  await page.locator('.band').first().click();
  for (let i = 0; i < 4 && !page.url().endsWith('/home'); i++) {
    await press(page, /^(Next|Let's go!)/);
    await page.waitForTimeout(700);
  }
  await page.waitForURL(/\/play\/home$/);

  say('the first lesson');
  await page.goto(`${SITE}/play/module/t1-w01`); // a deep address: Pages answers 404.html, which sends it back
  await page.waitForURL(/\/play\/module\/t1-w01$/);
  await page.locator('a[href$="/lesson/t1-w01-l1"]').first().click();
  await page.waitForURL(/lesson\/t1-w01-l1/);
  await playLesson(page, 't1-w01-l1');
  await page.locator('.celebrate').waitFor();

  say('closing and opening again');
  const again = await context.newPage();
  await again.goto(`${SITE}/play/`);
  await again.locator('.intro').waitFor({ state: 'detached' });
  await again.locator('button.profile', { hasText: 'Star Coder' }).click();
  await again.waitForURL(/\/home$/);
  await again.goto(`${SITE}/play/words`);
  const count = again.locator('.count b').first();
  await count.waitFor();
  check((await count.innerText()) === '2', `the word bank should have 2 words, not ${await count.innerText()}`);

  say('saving a backup');
  await again.goto(`${SITE}/play/grownups`);
  const pin = async (p) => {
    for (const d of '2468') await p.locator('button', { hasText: new RegExp(`^${d}$`) }).click();
    await p.getByRole('button', { name: 'OK' }).click();
    await p.waitForTimeout(500);
  };
  await pin(again);
  await pin(again); // chosen, then typed again
  const [download] = await Promise.all([again.waitForEvent('download', { timeout: 15_000 }), press(again, /^Save a backup/)]);
  const file = join(mkdtempSync(join(tmpdir(), 'daik-')), 'test.daik');
  await download.saveAs(file);

  if (process.env.UI_ENGINE !== 'webkit') {
    // (Playwright's WebKit can't use service workers while offline.)
    say('no connection');
    await again.goto(`${SITE}/play/`);
    await again.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated');
    await again.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await again.goto(`${SITE}/play/`);
    await again.locator('button.profile', { hasText: 'Star Coder' }).click();
    await again.waitForURL(/\/home$/);
    await again.reload();
    await again.getByText('Hello, AI!').first().waitFor();
    await context.setOffline(false);
  }

  say('opening the backup in another browser');
  const other = await visitor();
  await other.page.goto(`${SITE}/play/grownups`);
  await pin(other.page);
  await pin(other.page);
  const [chooser] = await Promise.all([other.page.waitForEvent('filechooser', { timeout: 15_000 }), press(other.page, /^Restore/)]);
  await chooser.setFiles(file);
  await other.page.locator('dialog[open]').getByRole('button', { name: 'Restore' }).click();
  await other.page.waitForTimeout(1200);
  await other.page.goto(`${SITE}/play/`);
  await other.page.locator('button.profile', { hasText: 'Star Coder' }).waitFor();

  say('an address that does not exist');
  await page.goto(`${SITE}/nowhere`);
  await page.getByRole('heading', { name: 'There’s no page here' }).waitFor();
} catch (e) {
  problems.push(`${step}: ${String(e).split('\n').slice(0, 4).join(' ')}`);
  for (const c of browser.contexts()) for (const [i, p] of c.pages().entries()) await p.screenshot({ path: join(tmpdir(), `daik-journey-${browser.contexts().indexOf(c)}-${i}.png`) }).catch(() => {});
}
await browser.close();
console.log(problems.length ? `✗ ${problems.join('\n✗ ')}` : `✓ the whole journey works (${process.env.UI_ENGINE ?? 'chrome'}, ${size})`);
process.exit(problems.length ? 1 : 0);
