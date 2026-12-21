// UI tour: creates an Explorer and an Innovator, plays real lessons and quizzes
// (answers come from the content bundle), and captures every main screen in light
// and dark. Run against a fresh scratch data folder (see cdp.mjs).
//
//   node scripts/ui/tour.mjs            whole tour
//   node scripts/ui/tour.mjs innovator  one section

import { connect, go as navigate, quiet, setTheme, shot } from './cdp.mjs';
import { dismissMoments, next, playLesson, playQuiz } from './solver.mjs';

const only = process.argv[2];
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

async function signIn(nickname) {
  await go('/');
  await page.locator('.profile', { hasText: nickname }).click();
  await page.waitForURL(/\/home/);
  await quiet(page);
}

const lesson = async (id, hooks) => {
  await go(`/lesson/${id}`);
  await playLesson(page, id, hooks);
  await dismissMoments(page);
};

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
    await page.locator('.island').first().click();
    await page.waitForURL(/\/module\//);
    await shot(page, '04-world1-module-light', { wait: 1200 });

    // World 1, lesson 1 with screenshots along the way.
    await lesson('t1-w01-l1', {
      0: { after: () => shot(page, '05-lesson-story', { wait: 1500 }) },
      1: { after: () => shot(page, '06-lesson-concept') },
      4: { wrongFirst: true, after: () => shot(page, '08-checkpoint-correct', { wait: 900 }) },
      5: { after: () => shot(page, '09-did-you-know', { wait: 900 }) },
      7: { after: () => shot(page, '10-lesson-complete', { wait: 1400 }) },
    });
    await lesson('t1-w01-l2', {
      3: {
        before: async () => {
          await page.locator('.card-item').first().click();
          await page.locator('.bin').nth(1).click();
          await shot(page, '12-sortgame-feedback', { wait: 600 });
        },
      },
    });
    await lesson('t1-w01-l3');

    // World 1 quiz.
    await go('/quiz/t1-w01-quiz');
    await playQuiz(page, {
      wrongOn: 1,
      shotAt: async (i, when) => {
        if (i === 0 && when === 'question') await shot(page, '16-quiz-question', { wait: 700 });
        if (i === 1 && when === 'answered') await shot(page, '17-quiz-feedback', { wait: 600 });
      },
    });
    await shot(page, '18-quiz-result', { wait: 2000 });
    await dismissMoments(page);
    await shot(page, '18b-quiz-stars', { wait: 700 });

    await go('/home');
    await shot(page, '19-map-after-world1', { wait: 1500 });
    await setTheme(page, 'dark');
    await shot(page, '03-explorer-map-dark', { wait: 1200 });
    await setTheme(page, 'light');

    // World 5: Teach the Robot.
    await go('/module/t1-w05');
    await shot(page, '22-world5-module', { wait: 1200 });
    await lesson('t1-w05-l1');
    await lesson('t1-w05-l2', {
      2: {
        stopAfter: 4,
        mid: () => shot(page, '23-fruit-sorter-teaching', { wait: 500 }),
        after: () => shot(page, '24-fruit-sorter-tested', { wait: 900 }),
      },
    });
    await lesson('t1-w05-l3', {
      2: {
        before: async () => {
          await page.locator('.zoom input[type=range]').fill('35');
          await shot(page, '25-confidence-blurry', { wait: 500 });
        },
      },
    });
    await go('/quiz/t1-w05-quiz');
    await playQuiz(page);
    await dismissMoments(page);

    // World 6: the green apple problem, then the fix.
    await lesson('t1-w06-l1', { 2: { after: () => shot(page, '26-green-apple-mistake', { wait: 900 }) } });
    await lesson('t1-w06-l2', {
      2: {
        after: async () => {
          await page.waitForTimeout(800);
          await dismissMoments(page);
          await page.locator('.brain').scrollIntoViewIfNeeded();
          await shot(page, '27-fixed-with-better-data', { wait: 700 });
        },
      },
    });
    await setTheme(page, 'dark');
    await lesson('t1-w06-l3', { 3: { after: () => shot(page, '28-silly-or-serious-dark', { wait: 600 }) } });
    await setTheme(page, 'light');

    await go('/badges');
    await shot(page, '29-sticker-album', { wait: 1200 });
    await go('/me');
    await shot(page, '31-me-settings', { wait: 900 });
  });

  await section('innovator', async () => {
    await createProfile('Sam', '11-12', 'Innovator');
    await setTheme(page, 'light');
    await shot(page, '20-innovator-home-light', { wait: 1300 });
    await go('/module/t2-l01');
    await shot(page, '40-lab1-module', { wait: 1100 });
    await lesson('t2-l01-l1', {
      1: { after: () => shot(page, '41-lab-concept', { wait: 700 }) },
      3: { after: () => shot(page, '42-lab-sort', { wait: 600 }) },
    });
    await lesson('t2-l01-l2', { 1: { after: () => shot(page, '43-timeline', { wait: 700 }) } });
    await lesson('t2-l01-l3');
    await go('/quiz/t2-l01-quiz');
    await playQuiz(page, {
      shotAt: async (i, when) => {
        if (i === 2 && when === 'answered') await shot(page, '44-lab-quiz-feedback', { wait: 600 });
      },
    });
    await shot(page, '45-lab-quiz-result', { wait: 1800 });
    await dismissMoments(page);
    await shot(page, '45b-lab-quiz-stars', { wait: 700 });

    await lesson('t2-l04-l1');
    await lesson('t2-l04-l2', { 2: { after: () => shot(page, '46-knn-explore', { wait: 700 }) } });
    await lesson('t2-l04-l3', { 3: { after: () => shot(page, '47-knn-testing', { wait: 700 }) } });
    await lesson('t2-l04-l4', { 3: { rate: 'Too big', after: () => shot(page, '48-gradient-overshoot', { wait: 600 }) } });

    await go('/home');
    await shot(page, '21-innovator-home-progress', { wait: 1300 });
    await setTheme(page, 'dark');
    await shot(page, '49-innovator-home-dark', { wait: 1100 });
    await go('/badges');
    await shot(page, '50-trophy-case-dark', { wait: 1100 });
    await setTheme(page, 'light');
  });

  await section('grownups', async () => {
    await go('/grownups');
    await page.waitForTimeout(600);
    for (const pass of ['2468', '2468']) {
      for (const d of pass) await page.locator('.keys button', { hasText: new RegExp(`^${d}$`) }).click();
      if (pass === '2468') await shot(page, '60-grownups-pin', { wait: 300 });
      await page.getByRole('button', { name: 'OK' }).click();
      await page.waitForTimeout(500);
    }
    await shot(page, '61-grownups-dashboard', { wait: 1000 });
    await page.mouse.wheel(0, 900);
    await shot(page, '62-grownups-settings', { wait: 700 });
  });
  await section('diagnostics', async () => {
    await go('/dev');
    await shot(page, '30-diagnostics');
  });
} finally {
  if (errors.length) console.log('PAGE ERRORS:\n' + errors.join('\n'));
  await browser.close().catch(() => {});
}
