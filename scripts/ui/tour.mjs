// Phase tour: creates an Explorer and an Innovator, plays through lessons and
// quizzes, and captures every main screen in light and dark. Run against a fresh
// scratch data folder (see cdp.mjs).

import { connect, go as navigate, quiet, setTheme, shot } from './cdp.mjs';

const only = process.argv[2]; // optional: run one section
const { browser, page, errors } = await connect();

const go = (path) => navigate(page, path);

async function createProfile(nickname, band, tierChoice) {
  await go('/');
  const start = page.getByRole('link', { name: "Let's start!" });
  if (await start.count()) await start.click();
  else await page.getByRole('link', { name: 'New explorer' }).click();
  await page.getByLabel('Your nickname').fill(nickname);
  await page.getByRole('button', { name: /Next/ }).click();
  await page.getByRole('button', { name: new RegExp(band.replace('-', '–')) }).click();
  await page.getByRole('button', { name: /Next/ }).click();
  if (tierChoice) {
    await page.getByRole('button', { name: new RegExp(tierChoice) }).click();
    await page.getByRole('button', { name: /Next/ }).click();
  }
  await page.locator('.swatch').nth(nickname.length % 6).click();
  await page.getByRole('button', { name: /Let's go/ }).click();
  await page.waitForURL(/\/home/);
  await quiet(page);
}

async function nextStep() {
  await page.getByRole('button', { name: /^Next/ }).last().click();
  await page.waitForTimeout(450);
}

async function section(name, fn) {
  if (only && only !== name) return;
  console.log(`— ${name}`);
  await fn();
}

try {
  await section('welcome', async () => {
    await go('/');
    await setTheme(page, 'light');
    await shot(page, '01-welcome-light');
  });

  await section('explorer', async () => {
    await createProfile('Maya', '7-8');
    await setTheme(page, 'light');
    await shot(page, '02-explorer-map-light', { wait: 1400 });
    await setTheme(page, 'dark');
    await shot(page, '03-explorer-map-dark', { wait: 1200 });
    await setTheme(page, 'light');

    await page.locator('.island').first().click();
    await page.waitForURL(/\/module\//);
    await shot(page, '04-world1-module-light', { wait: 1200 });

    await page.getByRole('link', { name: /Start: Meet Bit/ }).click();
    await page.waitForURL(/\/lesson\//);
    await quiet(page);
    await shot(page, '05-lesson-story', { wait: 1800 });
    await nextStep();
    await shot(page, '06-lesson-concept');
    await nextStep();
    await nextStep();
    await nextStep(); // checkpoint
    await page.getByRole('radio', { name: /Trees/ }).click();
    await page.getByRole('button', { name: 'Check my answer' }).click();
    await shot(page, '07-checkpoint-try-again');
    await page.getByRole('radio', { name: /People/ }).click();
    await page.getByRole('button', { name: 'Check my answer' }).click();
    await shot(page, '08-checkpoint-correct', { wait: 1200 });
    await nextStep(); // did you know
    await page.getByRole('button', { name: /Did you know/ }).click();
    await shot(page, '09-did-you-know', { wait: 1000 });
    await nextStep(); // reflect
    await nextStep(); // celebrate
    await shot(page, '10-lesson-complete', { wait: 1500 });
    const dismiss = page.getByRole('button', { name: /Yay|Awesome/ });
    if (await dismiss.count()) await dismiss.first().click();

    await page.getByRole('link', { name: /Next lesson/ }).click();
    await page.waitForURL(/\/lesson\//);
    await quiet(page);
    for (let i = 0; i < 3; i++) await nextStep();
    await shot(page, '11-sortgame-start');
    const cards = page.locator('.card-item');
    await cards.first().click();
    await page.locator('.bin').first().click();
    await shot(page, '12-sortgame-feedback', { wait: 700 });
    await setTheme(page, 'dark');
    await shot(page, '13-sortgame-dark', { wait: 700 });
    await setTheme(page, 'light');
  });

  await section('innovator', async () => {
    await createProfile('Sam', '11-12', 'Innovator');
    await setTheme(page, 'light');
    await shot(page, '20-innovator-home-light', { wait: 1300 });
    await setTheme(page, 'dark');
    await shot(page, '21-innovator-home-dark', { wait: 1200 });
    await setTheme(page, 'light');
  });

  await section('diagnostics', async () => {
    await go('/dev');
    await shot(page, '30-diagnostics');
    const rows = await page.locator('tbody tr').allInnerTexts();
    console.log(rows.map((r) => '   ' + r.replace(/\s+/g, ' ')).join('\n'));
  });
} finally {
  if (errors.length) console.log('PAGE ERRORS:\n' + errors.join('\n'));
  await browser.close().catch(() => {});
}
