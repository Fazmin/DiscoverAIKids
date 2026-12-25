// Accessibility and fit, in the web edition: axe-core's WCAG 2.2 A and AA rules on every main
// screen, activity, concept picture and kind of step, plus anything drawn past the screen's edge.
// Needs `npm run dev:web`.
//
//   node scripts/ui/web-a11y.mjs                          a desktop, in light
//   node scripts/ui/web-a11y.mjs --theme dark --size phone
//   node scripts/ui/web-a11y.mjs --only screens           or: steps
//   node scripts/ui/web-a11y.mjs --shard 1/2              half of it, to run two side by side

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { answerQuestion, bundle, dismissMoments } from './solver.mjs';
import { go, launch, open } from './web.mjs';

const args = process.argv.slice(2);
const option = (name, or) => (args.includes(name) ? args.splice(args.indexOf(name), 2)[1] : or);
const [size, theme, only] = [option('--size', 'desktop'), option('--theme', 'light'), option('--only', '')];
const [part, parts] = option('--shard', '1/1').split('/').map(Number);
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

const screens = {
  1: ['/', '/new', '/home', '/module/t1-w01', '/module/t1-w12', '/words', '/badges', '/bit', '/me', '/review', '/graduation', '/quiz/t1-w05-quiz', '/grownups'],
  2: ['/home', '/module/t2-l01', '/words', '/badges', '/bit', '/me', '/project', '/graduation', '/quiz/t2-l04-quiz'],
};
const tierOf = new Map(bundle.modules.map((m) => [m.id, m.tier]));
const jobs = [];
if (only !== 'steps') for (const tier of [1, 2]) for (const path of screens[tier]) jobs.push({ tier, name: `${tier} ${path}`, path });
if (only !== 'screens') {
  const seen = new Set();
  for (const lesson of bundle.lessons) {
    const tier = tierOf.get(lesson.moduleId);
    for (const [i, step] of lesson.steps.entries()) {
      const kind = `${tier} ${step.component ?? step.visual ?? step.type}`;
      if (seen.has(kind)) continue;
      seen.add(kind);
      jobs.push({ tier, name: `${kind} (${lesson.id})`, path: `/lesson/${lesson.id}?step=${i}` });
    }
  }
}
const mine = jobs.filter((_, i) => i % parts === part - 1);

const problems = [];
let audits = 0;

async function audit(page, name) {
  await page.waitForTimeout(700); // entrances finish, or contrast is measured mid-fade
  // The bar at the bottom of a phone covers whatever is half scrolled under it.
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  if (!(await page.evaluate(() => 'axe' in window))) await page.evaluate(axe);
  const found = await page.evaluate(async () => {
    const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] });
    const out = r.violations.map((v) => `[${v.impact}] ${v.id} ×${v.nodes.length}: ${v.nodes[0].target.join(' ')} ${v.nodes[0].failureSummary?.split('\n')[1]?.trim().slice(0, 170) ?? ''}`);
    const over = [...document.querySelectorAll('body *')].filter((el) => {
      if (el.closest('svg *, .visually-hidden, .panel-art > svg') || getComputedStyle(el).visibility === 'hidden') return false;
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return false;
      const b = el.getBoundingClientRect();
      return b.width > 2 && (b.right > document.documentElement.clientWidth + 1 || b.left < -1);
    });
    if (over.length) out.push(`past the edge: ${over.slice(0, 3).map((el) => `${el.tagName.toLowerCase()}.${el.classList[0] ?? ''}`).join(', ')}`);
    return out;
  });
  audits++;
  for (const f of found) problems.push(`${name}: ${f}`);
}

const browser = await launch();
await Promise.all(
  [1, 2, 1, 2, 1, 2].map(async (tier) => {
    let page;
    for (let i; (i = mine.findIndex((j) => j.tier === tier)) >= 0; ) {
      const [job] = mine.splice(i, 1);
      try {
        page ??= await open(browser, { size, theme, tier });
        await go(page, job.path);
        await dismissMoments(page);
        await audit(page, job.name);
        if (job.path.startsWith('/quiz')) {
          await answerQuestion(page);
          await audit(page, `${job.name} answered`);
        }
        if (job.path === '/grownups') {
          for (const digit of '2468') await page.locator('button', { hasText: new RegExp(`^${digit}$`) }).click();
          await page.getByRole('button', { name: 'OK' }).click();
          await page.getByRole('link', { name: 'Full report' }).first().waitFor();
          await audit(page, `${job.name} opened`);
          await page.evaluate(() => window.__goto(`/grownups/report/${sessionStorage.getItem('profile-id')}`));
          await audit(page, 'report');
        }
        if (!(await page.evaluate(() => location.pathname.length > 1 && location.pathname !== '/new'))) {
          // The first screens sign the child out.
          await go(page, '/');
          await page.locator('button.profile').first().click();
          await page.waitForURL(/\/home/);
        }
      } catch (e) {
        problems.push(`${job.name}: ${String(e).split('\n').slice(0, 3).join(' ').slice(0, 260)}`);
      }
    }
    for (const e of new Set(page?.errors)) problems.push(`console: ${e.slice(0, 200)}`);
  }),
);
await browser.close();
console.log(`${size}, ${theme}: ${audits} audits, ${problems.length} problems`);
for (const p of problems) console.log(`  ✗ ${p}`);
process.exit(problems.length ? 1 : 0);
