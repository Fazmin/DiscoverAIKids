// Plays lessons and quizzes in the real app the way a child would, using the
// content bundle to know the right answers. Used by the UI tour as an end-to-end test.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const bundle = JSON.parse(readFileSync(join(process.cwd(), 'content-dist', 'content.json'), 'utf8'));
const lessons = new Map(bundle.lessons.map((l) => [l.id, l]));
const questions = bundle.questions;

const optText = (o) => (typeof o === 'string' ? o : o.text);

export async function next(page) {
  // Rewards arrive asynchronously; a badge pop-up may still be opening.
  await page.waitForTimeout(250);
  await dismissMoments(page);
  await page.getByRole('button', { name: /^Next/ }).last().click();
  await page.waitForTimeout(420);
}

/** Answers the question card currently on screen, correctly, on the first try. */
export async function answerQuestion(page, { wrongFirst = false } = {}) {
  const card = page.locator('.qcard').last();
  const prompt = (await card.locator('.prompt').innerText()).trim();
  const q = questions.find((x) => x.prompt.trim() === prompt);
  if (!q) throw new Error(`unknown question: ${prompt}`);
  const b = q.body;
  const tier = (await page.evaluate(() => document.documentElement.dataset.tier)) === '2' ? 2 : 1;

  const pickChoice = async (i) => card.locator('.option').nth(i).click();
  if (wrongFirst && (b.kind === 'choice' || b.kind === 'truefalse')) {
    if (b.kind === 'choice') await pickChoice(b.answer === 0 ? 1 : 0);
    else await card.locator('.option').nth(b.answer ? 1 : 0).click();
    await card.getByRole('button', { name: 'Check my answer' }).click();
    await page.waitForTimeout(500);
  }

  switch (b.kind) {
    case 'choice':
      await pickChoice(b.answer);
      break;
    case 'truefalse':
      await card.locator('.option').nth(b.answer ? 0 : 1).click();
      break;
    case 'multi':
      for (const i of b.answers) await card.locator('.option').nth(i).click();
      break;
    case 'order':
      for (const item of b.items) await card.locator('.pool .chip-btn', { hasText: optText(item) }).first().click();
      break;
    case 'sort':
      for (const item of b.items) {
        await card.locator('.pool .chip-btn', { hasText: optText(item) }).first().click();
        await card.locator('.bin-target').nth(item.bin).click();
      }
      break;
  }
  await card.getByRole('button', { name: 'Check my answer' }).click();
  await page.waitForTimeout(450);
  void tier;
}

async function sortGame(page, props) {
  for (const item of props.items) {
    // Exact match on the card's whole content (emoji then text): 🐈 also appears inside 🐈‍⬛.
    // Quotes would end Playwright's selector string, so they become character codes.
    const esc = (v) =>
      (v ?? '').replace(/[.*+?^${}()|[\]\\/]/g, '\\$&').replace(/'/g, '\\x27').replace(/"/g, '\\x22').replace(/’/g, '\\u2019');
    const exact = new RegExp(`^\\s*${esc(item.emoji)}\\s*${esc(item.text)}\\s*$`, 'u');
    const cardEl = page.locator('.card-item').filter({ hasText: exact }).first();
    if (!(await cardEl.count())) continue; // already sorted
    await cardEl.click();
    await page.locator('.bin').nth(item.bin).click();
    await page.waitForTimeout(160);
  }
}

async function fruitSorter(page, props, { stopAfter } = {}) {
  const limit = stopAfter ?? props.count;
  for (let i = 0; i < limit; i++) {
    const label = await page.locator('.teach svg[role="img"]').first().getAttribute('aria-label');
    const kind = label.includes('apple') ? 'Apple' : 'Banana';
    await page.locator('.baskets').getByRole('button', { name: kind }).click();
    await page.waitForTimeout(120);
  }
}

async function confidenceZoom(page, props) {
  for (let r = 0; r < props.rounds.length; r++) {
    await page.locator('.zoom input[type=range]').fill('100');
    await page.waitForTimeout(300);
    if (r < props.rounds.length - 1) await page.getByRole('button', { name: /Next picture/ }).click();
  }
}

async function timeline(page, props) {
  for (let i = 1; i < props.events.length; i++) {
    await page.getByRole('button', { name: /Later/ }).click();
    await page.waitForTimeout(80);
  }
}

export async function knn(page, props) {
  const ks = props.mode === 'testing' ? ['1', '5', '9', '15'] : ['1', '7'];
  for (const k of ks) await page.locator('.ks .k', { hasText: new RegExp(`^${k}$`) }).click();
  if (props.mode !== 'testing') {
    const box = await page.locator('.plot svg').boundingBox();
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.35, { steps: 8 });
    await page.mouse.up();
  }
}

async function downhill(page, { rate = 'Just right' } = {}) {
  await page.locator('.gd input[type=range]').fill('1.3');
  await page.locator('.gd input[type=range]').dispatchEvent('input');
  await page.locator('.rates .rate', { hasText: rate }).click();
  await page.getByRole('button', { name: /Let the computer learn/ }).click();
  await page.waitForTimeout(4800);
}

const BUILT_IN = new Set(['SortGame', 'FruitSorter', 'ConfidenceZoom', 'Timeline', 'KnnPlayground', 'DownhillBall']);
const solversDir = join(dirname(fileURLToPath(import.meta.url)), 'solvers');

/**
 * Every other activity has its own solver in `solvers/<Component>.mjs`, whose default
 * export plays it to completion: `export default async function (page, props, hook) {}`.
 * The activity is on screen when it is called; afterwards the step's "Next" must work.
 */
async function solverFor(component) {
  const file = join(solversDir, `${component}.mjs`);
  if (!existsSync(file)) throw new Error(`no UI solver for activity ${component} (expected scripts/ui/solvers/${component}.mjs)`);
  return (await import(pathToFileURL(file).href)).default;
}

/**
 * Plays one lesson from its first step. `hooks[stepIndex]` may take screenshots
 * or change behaviour (e.g. stop an activity half-way for a picture).
 */
export async function playLesson(page, lessonId, hooks = {}) {
  const lesson = lessons.get(lessonId);
  if (!lesson) throw new Error(`no lesson ${lessonId}`);
  for (let i = 0; i < lesson.steps.length; i++) {
    const step = lesson.steps[i];
    const hook = hooks[i] ?? {};
    await page.waitForTimeout(250);
    if (hook.before) await hook.before(step);
    if (step.type === 'activity') {
      await withAutoDismiss(page, () => playActivity(page, step, hook));
    }
    if (step.type === 'checkpoint') await answerQuestion(page, hook);
    if (step.type === 'didYouKnow') await page.getByRole('button', { name: /Did you know/ }).click();
    if (hook.after) await hook.after(step);
    await dismissMoments(page);
    if (step.type !== 'celebrate') await next(page);
  }
}

/**
 * Badges can be earned part-way through an activity (e.g. a surprise found mid-way), and
 * their pop-up would block the solver's clicks, so pop-ups are closed in the background.
 */
async function withAutoDismiss(page, fn) {
  let stop = false;
  const loop = (async () => {
    while (!stop) {
      await dismissMoments(page).catch(() => {});
      await page.waitForTimeout(250);
    }
  })();
  try {
    await fn();
  } finally {
    stop = true;
    await loop;
  }
}

async function playActivity(page, step, hook) {
  const p = step.props;
  if (step.component === 'SortGame') await sortGame(page, p);
  if (step.component === 'FruitSorter') {
    await fruitSorter(page, p, hook);
    if (hook.stopAfter !== undefined) {
      if (hook.mid) await hook.mid(step);
      await fruitSorter(page, { ...p, count: p.count - hook.stopAfter });
    }
    await page.getByRole('button', { name: 'Test Bit!' }).click();
    await page.waitForTimeout(500);
  }
  if (step.component === 'ConfidenceZoom') await confidenceZoom(page, p);
  if (step.component === 'Timeline') await timeline(page, p);
  if (step.component === 'KnnPlayground') await knn(page, p);
  if (step.component === 'DownhillBall') await downhill(page, hook);
  if (!BUILT_IN.has(step.component)) await (await solverFor(step.component))(page, p, hook);
}

/** Closes any badge / rank-up celebration that popped up. */
export async function dismissMoments(page) {
  for (let i = 0; i < 4; i++) {
    const btn = page.locator('dialog[open] .moment button');
    if (!(await btn.count())) return;
    await btn.first().click();
    await page.waitForTimeout(350);
  }
}

/** Plays a whole quiz, answering correctly (optionally one wrong first try). */
export async function playQuiz(page, { wrongOn = -1, shotAt } = {}) {
  for (let i = 0; i < 20; i++) {
    if (await page.locator('.result').count()) return;
    await page.locator('.qcard').waitFor();
    if (shotAt) await shotAt(i, 'question');
    await answerQuestion(page, { wrongFirst: i === wrongOn });
    if (shotAt) await shotAt(i, 'answered');
    // A reward pop-up can open a moment after the answer: wait for the feedback, then clear it.
    const cont = page.locator('.feedback button:not(.narrate)');
    await cont.waitFor({ timeout: 5000 }).catch(() => {});
    await dismissMoments(page);
    await cont.click();
    await page.waitForTimeout(500);
  }
}

export { lessons, bundle };
