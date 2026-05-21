// UI tour: creates an Explorer and an Innovator, plays real lessons and quizzes
// (answers come from the content bundle), and captures every main screen in light
// and dark. Run against a fresh scratch data folder (see cdp.mjs).
//
//   node scripts/ui/tour.mjs            whole tour
//   node scripts/ui/tour.mjs innovator  one section

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { speechKey } from '../../src/lib/narration-key.js';
import { connect, go as navigate, quiet, setTheme, shot } from './cdp.mjs';
import { answerQuestion, bundle, dismissMoments, lessons, next, playLesson, playQuiz } from './solver.mjs';

const only = process.argv[2];
const { browser, page, errors } = await connect();
// Navigates in the app, closing any reward pop-up left open by an earlier step.
const go = async (path) => {
  await navigate(page, path);
  await dismissMoments(page);
};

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
  // Always play from the first step (a lesson left half-way would otherwise resume).
  await page.evaluate(async (lessonId) => {
    const profileId = Number(sessionStorage.getItem('profile-id'));
    if (profileId) await window.__TAURI_INTERNALS__.invoke('save_step', { profileId, lessonId, stepIndex: 0 }).catch(() => {});
  }, id);
  await go(`/lesson/${id}`);
  await playLesson(page, id, hooks);
  await dismissMoments(page);
};

/**
 * Saves every Explorer line the app read aloud without a recording into
 * src/lib/voice/harvested.json, so `npm run narration` records it next time.
 * Lines with the tour's nicknames are left out: names are never recorded.
 */
async function harvestNarration() {
  const misses = await page.evaluate(() => window.__narrationMisses ?? []);
  const file = join(process.cwd(), 'src', 'lib', 'voice', 'harvested.json');
  const old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
  // The page may have loaded before the last recording run: check against the manifest on disk.
  const recorded = new Set(JSON.parse(readFileSync(join(process.cwd(), 'src', 'lib', 'narration-manifest.json'), 'utf8')).keys);
  const fresh = misses.filter((t) => !/\b(Maya|Sam)\b/.test(t) && !recorded.has(speechKey(t)));
  const all = [...new Set([...old, ...fresh])].sort();
  if (all.length !== old.length) writeFileSync(file, JSON.stringify(all, null, 2) + '\n');
  console.log(`narration: ${misses.length} unrecorded lines heard, ${all.length - old.length} new saved to harvested.json`);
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
    // Resumable: if Maya already exists (an earlier run stopped part-way), carry on
    // from where she is instead of starting over.
    await go('/');
    const resuming = (await page.locator('.profile', { hasText: 'Maya' }).count()) > 0;
    if (resuming) await signIn('Maya');
    else await createProfile('Maya', '7-8');
    const invoke = (cmd, args) => page.evaluate(([c, a]) => window.__TAURI_INTERNALS__.invoke(c, a), [cmd, args]);
    const profileId = await page.evaluate(() => Number(sessionStorage.getItem('profile-id')));
    const statusOf = async (id) => (await invoke('get_tier_map', { profileId })).modules.find((m) => m.id === id)?.status;
    const lessonDone = async (moduleId, lessonId) =>
      (await invoke('get_module', { profileId, moduleId })).lessons.find((l) => l.id === lessonId)?.status === 'completed';
    await setTheme(page, 'light');
    if (resuming && (await statusOf('t1-w01')) === 'mastered') {
      console.log('  (resuming: World 1 already done)');
    } else {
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

    }
    await go('/home');
    await shot(page, '19-map-after-world1', { wait: 1500 });
    await setTheme(page, 'dark');
    await shot(page, '03-explorer-map-dark', { wait: 1200 });
    await setTheme(page, 'light');

    // Worlds 2–12, in map order (each opens when the one before is done). Every
    // activity is captured once it is finished; a few get extra pictures mid-way.
    const special = {
      't1-w05-l2': {
        stopAfter: 4,
        mid: () => shot(page, 'w05-fruit-sorter-teaching', { wait: 500 }),
      },
      't1-w05-l3': {
        before: async () => {
          await page.locator('.zoom input[type=range]').fill('35');
          await shot(page, 'w05-confidence-blurry', { wait: 500 });
        },
      },
    };
    const tier1 = bundle.modules.filter((m) => m.tier === 1 && m.hasContent && m.number > 1).sort((a, b) => a.number - b.number);
    for (const m of tier1) {
      const nn = String(m.number).padStart(2, '0');
      if ((await statusOf(m.id)) === 'mastered') continue;
      await go(`/module/${m.id}`);
      await shot(page, `w${nn}-00-module`, { wait: 1100 });
      for (const lessonId of m.lessonIds) {
        if (await lessonDone(m.id, lessonId)) continue;
        const steps = lessons.get(lessonId).steps;
        const hooks = {};
        steps.forEach((st, i) => {
          if (st.type !== 'activity') return;
          const name = `w${nn}-${lessonId.split('-').at(-1)}-${st.component}`;
          hooks[i] = {
            ...(special[lessonId] ?? {}),
            after: async () => {
              await page.waitForTimeout(500);
              await dismissMoments(page);
              await shot(page, name, { wait: 500 });
            },
          };
        });
        await lesson(lessonId, hooks);
      }
      await go(`/quiz/${m.quizId}`);
      await playQuiz(page, {
        shotAt: async (i, when) => {
          if (i === 1 && when === 'answered') await shot(page, `w${nn}-90-quiz-feedback`, { wait: 500 });
        },
      });
      await dismissMoments(page);
      await shot(page, `w${nn}-99-quiz-result`, { wait: 900 });
      await dismissMoments(page);
    }
  });

  await section('extras', async () => {
    if (only === 'extras') await signIn('Maya');
    await setTheme(page, 'light');
    await go('/home');
    await shot(page, '70-map-all-worlds', { wait: 1500 });
    await go('/graduation');
    await shot(page, '71-graduation', { wait: 2200 });
    await page.mouse.wheel(0, 700);
    await shot(page, '72-certificate', { wait: 800 });
    await go('/words');
    await shot(page, '73-word-bank', { wait: 1000 });
    await go('/bit');
    await shot(page, '74-bit-workshop', { wait: 1000 });
    for (const [tab, item] of [['Hats', 'Wizard hat'], ['Antennas', 'Star antenna'], ['Map', 'Starry night']]) {
      await page.getByRole('tab', { name: new RegExp(tab) }).click();
      await page.locator('.item', { hasText: item }).click();
      await page.waitForTimeout(400);
    }
    await shot(page, '75-bit-dressed-up', { wait: 700 });
    await page.getByRole('tab', { name: /Map/ }).click();
    await page.locator('.item', { hasText: 'Sunset sea' }).click();
    await go('/home');
    await shot(page, '76-map-sunset-theme', { wait: 1400 });

    // Memory Boost: pretend two days have passed so reviews are due.
    const pid = await page.evaluate(() => JSON.parse(sessionStorage.getItem('profile-id')));
    await page.evaluate((profileId) => window.__TAURI_INTERNALS__.invoke('dev_skip_days', { profileId, days: 2 }), pid);
    await go('/words'); // leave and come back, so the home page loads afresh
    await go('/home');
    await shot(page, '77-memory-boost-card', { wait: 1200 });
    await go('/review');
    await page.locator('.qcard').waitFor();
    await shot(page, '78-memory-boost-question', { wait: 700 });
    for (let i = 0; i < 3; i++) {
      if (!(await page.locator('.qcard').count())) break;
      await answerQuestion(page);
      await dismissMoments(page);
      await page.locator('.feedback button:not(.narrate)').click();
      await page.waitForTimeout(500);
    }
    await dismissMoments(page);
    await shot(page, '79-memory-boost-done', { wait: 1000 });
    await dismissMoments(page);

    await setTheme(page, 'dark');
    await go('/words');
    await shot(page, '80-word-bank-dark', { wait: 900 });
    await go('/badges');
    await shot(page, '29-sticker-album', { wait: 1200 });
    await setTheme(page, 'light');
    await go('/me');
    await shot(page, '31-me-settings', { wait: 900 });
    const misses = await page.evaluate(() => [...new Set(window.__narrationMisses ?? [])]);
    console.log(`narration lines without a recording: ${misses.length}`);
    for (const m of misses.slice(0, 20)) console.log('  -', m);
  });

  await section('innovator', async () => {
    await go('/');
    const resuming = (await page.locator('.profile', { hasText: 'Sam' }).count()) > 0;
    if (resuming) await signIn('Sam');
    else await createProfile('Sam', '11-12', 'Innovator');
    const invoke = (cmd, args) => page.evaluate(([c, a]) => window.__TAURI_INTERNALS__.invoke(c, a), [cmd, args]);
    const profileId = await page.evaluate(() => Number(sessionStorage.getItem('profile-id')));
    const statusOf = async (id) => (await invoke('get_tier_map', { profileId })).modules.find((m) => m.id === id)?.status;
    const lessonDone = async (moduleId, lessonId) =>
      (await invoke('get_module', { profileId, moduleId })).lessons.find((l) => l.id === lessonId)?.status === 'completed';
    // Reduced motion: simulations jump to their results, so the long Labs play quickly.
    const prof = await invoke('get_profile', { profileId });
    await invoke('update_profile', { profileId, patch: { settings: { ...prof.settings, motion: 'reduced' } } });
    await signIn('Sam'); // so the page picks up the new setting
    await setTheme(page, 'light');
    if (!resuming) await shot(page, '20-innovator-home-light', { wait: 1300 });

    if ((await statusOf('t2-l01')) !== 'mastered') {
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
      await dismissMoments(page);
      await shot(page, '45b-lab-quiz-stars', { wait: 700 });
    }

    // Every other Lab in unlock order: core 2–5, all seven electives, core 13–16, then the capstone.
    const special = { 't2-l04-l4': { rate: 'Too big' } };
    const order = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
    const labs = order.map((n) => bundle.modules.find((m) => m.tier === 2 && m.number === n)).filter((m) => m?.hasContent);
    for (const m of labs) {
      const tag = m.kind === 'capstone' ? 'cap' : `l${String(m.number).padStart(2, '0')}`;
      if ((await statusOf(m.id)) === 'mastered') continue;
      await go(`/module/${m.id}`);
      await shot(page, `${tag}-00-module`, { wait: 1100 });
      for (const lessonId of m.lessonIds) {
        if (await lessonDone(m.id, lessonId)) continue;
        const hooks = {};
        lessons.get(lessonId).steps.forEach((st, i) => {
          if (st.type !== 'activity') return;
          hooks[i] = {
            ...(special[lessonId] ?? {}),
            after: async () => {
              await page.waitForTimeout(500);
              await dismissMoments(page);
              await shot(page, `${tag}-${lessonId.split('-').at(-1)}-${st.component}`, { wait: 500 });
            },
          };
        });
        await lesson(lessonId, hooks);
      }
      await go(`/quiz/${m.quizId}`);
      await playQuiz(page, {
        shotAt: async (i, when) => {
          if (i === 1 && when === 'answered') await shot(page, `${tag}-90-quiz-feedback`, { wait: 500 });
        },
      });
      await dismissMoments(page);
      await shot(page, `${tag}-99-quiz-result`, { wait: 900 });
      await dismissMoments(page);
    }
  });

  await section('innovator-extras', async () => {
    if (only === 'innovator-extras') await signIn('Sam');
    await setTheme(page, 'light');
    await go('/home');
    await shot(page, '21-innovator-home-progress', { wait: 1300 });
    await go('/badges');
    await shot(page, '50-trophy-case-skill-tree', { wait: 1300 });
    await go('/project');
    await shot(page, '51-project-poster', { wait: 1200 });
    await go('/graduation');
    await shot(page, '52-innovator-certificate', { wait: 1500 });
    await page.mouse.wheel(0, 700);
    await shot(page, '53-innovator-certificate-full', { wait: 800 });
    await go('/words');
    await shot(page, '54-glossary', { wait: 1000 });
    await go('/bit');
    await page.getByRole('tab', { name: /Backdrop/ }).click();
    await page.locator('.item', { hasText: 'Circuit board' }).click();
    await shot(page, '55-innovator-workshop', { wait: 800 });
    await go('/home');
    await setTheme(page, 'dark');
    await shot(page, '49-innovator-home-dark', { wait: 1100 });
    await go('/badges');
    await shot(page, '56-trophy-case-dark', { wait: 1100 });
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
  await harvestNarration().catch((e) => console.log('narration harvest skipped:', e.message));
  if (errors.length) console.log('PAGE ERRORS:\n' + errors.join('\n'));
  await browser.close().catch(() => {});
}
