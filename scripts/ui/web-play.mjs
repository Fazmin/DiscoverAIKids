// Plays every lesson and quiz in the web edition, answering as a child would, several
// modules at a time. Needs `npm run dev:web`.
//
//   node scripts/ui/web-play.mjs                       everything, on a desktop
//   node scripts/ui/web-play.mjs --size phone          on a phone (sizes: web.mjs)
//   node scripts/ui/web-play.mjs t1-w03 t2-l08         only these modules
//   node scripts/ui/web-play.mjs --shard 1/2           half of them
//   node scripts/ui/web-play.mjs --only quizzes        the quizzes without the lessons

import { bundle, dismissMoments, playLesson, playQuiz } from './solver.mjs';
import { go, launch, open } from './web.mjs';

const args = process.argv.slice(2);
const option = (name, or) => (args.includes(name) ? args.splice(args.indexOf(name), 2)[1] : or);
const size = option('--size', 'desktop');
const [part, parts] = option('--shard', '1/1').split('/').map(Number);
const only = option('--only', '');
const workers = Number(option('--workers', '6'));
const jobs = bundle.modules.filter((m) => !args.length || args.includes(m.id)).filter((_, i) => i % parts === part - 1);

const problems = [];
let [lessons, quizzes] = [0, 0];
const browser = await launch();
await Promise.all(
  Array.from({ length: workers }, async () => {
    for (let m; (m = jobs.shift()); ) {
      const page = await open(browser, { size, tier: m.tier });
      const run = async (what, play) => {
        try {
          await play();
          return true;
        } catch (e) {
          problems.push(`${what}: ${String(e).split('\n').slice(0, 3).join(' ').slice(0, 300)}`);
          return false;
        }
      };
      for (const id of only === 'quizzes' ? [] : m.lessonIds) {
        const ok = await run(id, async () => {
          await go(page, `/lesson/${id}`);
          await playLesson(page, id);
          await page.locator('.celebrate').waitFor();
          await dismissMoments(page);
        });
        if (ok) lessons++;
      }
      if (m.quizId) {
        const ok = await run(m.quizId, async () => {
          await go(page, `/quiz/${m.quizId}`);
          await playQuiz(page, {
            shotAt: async (i, when) => {
              const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
              if (wide > 1) problems.push(`${m.quizId}: question ${i + 1} (${when}) is ${Math.round(wide)} px too wide`);
            },
          });
          await page.locator('.result').waitFor();
        });
        if (ok) quizzes++;
      }
      for (const e of new Set(page.errors)) problems.push(`${m.id} console: ${e.slice(0, 200)}`);
      await page.context().close();
    }
  }),
);
await browser.close();
console.log(`${size}: ${lessons} lessons and ${quizzes} quizzes finished`);
for (const p of problems) console.log(`  ✗ ${p}`);
process.exit(problems.length ? 1 : 0);
