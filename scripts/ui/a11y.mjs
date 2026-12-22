// Accessibility audit: runs axe-core (WCAG 2.2 A and AA rules) on every main screen and
// every activity, in light and dark, and checks that keyboard focus is always visible.
// Needs the app running with remote debugging (see cdp.mjs) and the tour's profiles
// (Maya, an Explorer, and Sam, an Innovator).
//
//   node scripts/ui/a11y.mjs            screens, every activity and every kind of lesson step
//   node scripts/ui/a11y.mjs screens    screens only (quick)
//
// Writes .verify/a11y-report.json and prints a summary; exits 1 if anything serious is found.

import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { connect, go as navigate, quiet, setTheme } from './cdp.mjs';
import { answerQuestion, bundle, dismissMoments } from './solver.mjs';

const only = process.argv[2];
const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const { browser, page, errors } = await connect();
const go = async (path) => {
  await navigate(page, path);
  await dismissMoments(page);
};

/** rule id → { impact, help, url, screens, examples } */
const found = new Map();
const focusProblems = new Map();
let audits = 0;

async function axe(screen) {
  if (!(await page.evaluate(() => 'axe' in window))) await page.evaluate(axeSource);
  // Let entrance animations finish, or contrast is measured mid-fade.
  await page.waitForTimeout(700);
  const result = await page.evaluate(async () => {
    const r = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      resultTypes: ['violations'],
    });
    return r.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      url: v.helpUrl,
      nodes: v.nodes.slice(0, 4).map((n) => ({ target: n.target.join(' '), html: n.html.slice(0, 160), why: n.failureSummary?.split('\n').slice(1, 2).join(' ') })),
    }));
  });
  audits++;
  for (const v of result) {
    const entry = found.get(v.id) ?? { impact: v.impact, help: v.help, url: v.url, screens: [], examples: [] };
    entry.screens.push(screen);
    if (entry.examples.length < 6) entry.examples.push({ screen, ...v.nodes[0] });
    found.set(v.id, entry);
  }
  if (result.length) console.log(`  ${screen}: ${result.map((v) => v.id).join(', ')}`);
}

/** Tabs through the page and lists focusable things that show no visible focus. */
async function keyboard(screen) {
  const missing = await page.evaluate(async () => {
    // A focus style may be drawn on the control or on something inside it (an SVG node's disc).
    const look = (el) =>
      [el, ...[...el.querySelectorAll('*')].slice(0, 6)]
        .map((n) => {
          const s = getComputedStyle(n);
          return [s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow, s.borderColor, s.backgroundColor, s.textDecorationLine, s.stroke, s.strokeWidth, s.filter].join('|');
        })
        .join('/');
    const out = [];
    document.body.focus();
    const seen = new Set();
    const focusables = [...document.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])')].filter(
      (el) => el.offsetParent !== null && !el.closest('[inert], [aria-hidden="true"]'),
    );
    for (const el of focusables.slice(0, 80)) {
      if (seen.has(el)) continue;
      seen.add(el);
      el.blur();
      const before = look(el);
      // :focus-visible only applies to keyboard-like focus; focus({ focusVisible }) asks for it.
      el.focus({ focusVisible: true });
      await new Promise((r) => requestAnimationFrame(r));
      if (document.activeElement === el && look(el) === before) {
        const label = el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 40) ?? el.tagName;
        out.push(`${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : ''} “${label}”`);
      }
      el.blur();
    }
    return out;
  });
  for (const m of missing) {
    const list = focusProblems.get(m) ?? [];
    list.push(screen);
    focusProblems.set(m, list);
  }
}

async function screen(name, path, { both = true, keys = true } = {}) {
  if (path) await go(path);
  for (const theme of both ? ['light', 'dark'] : ['light']) {
    await setTheme(page, theme);
    await axe(`${name} (${theme})`);
  }
  if (keys) await keyboard(name);
  await setTheme(page, 'light');
}

async function signIn(nickname) {
  await go('/');
  await page.locator('.profile', { hasText: nickname }).click();
  await page.waitForURL(/\/home/);
  await quiet(page);
}


/**
 * Every activity (its first use in each tier) and one of each kind of lesson step,
 * opened straight at that step (development builds accept /lesson/<id>?step=N).
 */
async function auditLessons(tier) {
  const tierOf = new Map(bundle.modules.map((m) => [m.id, m.tier]));
  const seen = new Set();
  for (const lesson of bundle.lessons.filter((l) => tierOf.get(l.moduleId) === tier)) {
    for (const [i, st] of lesson.steps.entries()) {
      const kind = st.type === 'activity' ? st.component : `${st.type} step`;
      if (seen.has(kind)) continue;
      seen.add(kind);
      await go(`/lesson/${lesson.id}?step=${i}`);
      await page.waitForTimeout(600); // activities load on demand
      await screen(`${lesson.id} ${kind}`, null);
    }
  }
}

try {
  await go('/');
  await quiet(page);
  await screen('profile picker', '/');
  await screen('new profile', '/new');

  // Explorer screens.
  await signIn('Maya');
  for (const [name, path] of [
    ['explorer map', '/home'],
    ['world page', '/module/t1-w01'],
    ['word bank', '/words'],
    ['sticker album', '/badges'],
    ['bit workshop', '/bit'],
    ['settings', '/me'],
    ['memory boost', '/review'],
    ['graduation', '/graduation'],
  ])
    await screen(name, path);
  await go('/quiz/t1-w05-quiz');
  await screen('quiz question', null);
  await answerQuestion(page);
  await screen('quiz feedback', null, { keys: false });

  // Innovator screens.
  await signIn('Sam');
  for (const [name, path] of [
    ['mission control', '/home'],
    ['lab page', '/module/t2-l01'],
    ['glossary', '/words'],
    ['trophy case', '/badges'],
    ['settings (innovator)', '/me'],
    ['capstone poster', '/project'],
  ])
    await screen(name, path);
  await screen('grown-ups gate', '/grownups');

  if (only !== 'screens') {
    for (const [who, tier] of [['Maya', 1], ['Sam', 2]]) {
      await signIn(who);
      await auditLessons(tier);
    }
  }
} finally {
  const rules = [...found.entries()]
    .map(([id, v]) => ({ id, ...v, count: v.screens.length }))
    .sort((a, b) => ['critical', 'serious', 'moderate', 'minor'].indexOf(a.impact) - ['critical', 'serious', 'moderate', 'minor'].indexOf(b.impact) || b.count - a.count);
  const focus = [...focusProblems.entries()].map(([el, screens]) => ({ el, screens: [...new Set(screens)] }));
  writeFileSync(join(process.cwd(), '.verify', 'a11y-report.json'), JSON.stringify({ audits, rules, focus, errors }, null, 2));
  console.log(`\n${audits} audits. ${rules.length} rules broken; ${focus.length} controls with no visible keyboard focus.`);
  for (const r of rules) console.log(`  [${r.impact}] ${r.id} on ${r.count} screen(s): ${r.help}`);
  for (const f of focus.slice(0, 20)) console.log(`  focus: ${f.el} on ${f.screens.slice(0, 3).join(', ')}`);
  if (errors.length) console.log('PAGE ERRORS:\n' + errors.join('\n'));
  await browser.close().catch(() => {});
  process.exitCode = rules.some((r) => r.impact === 'critical' || r.impact === 'serious') || focus.length ? 1 : 0;
}
