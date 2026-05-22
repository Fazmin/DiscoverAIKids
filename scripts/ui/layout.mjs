// Tablet layout audit: every main screen, and every activity (its first use in each tier),
// at a tablet's size, with the layout check from cdp.mjs (controls off the edge or on top of
// each other, content cut off, text squeezed into a narrow column, the page pushed
// sideways). Much quicker than the tour: it opens each activity rather than playing it, so
// run the tour too before a release.
//
//   UI_ENGINE=webkit UI_DEVICE="iPad Mini" node scripts/ui/layout.mjs
//   UI_ENGINE=webkit UI_DEVICE="iPad Pro 11 landscape" node scripts/ui/layout.mjs screens
//
// Needs the app running with the automation bridge (see cdp.mjs). It adds the profiles
// it needs (Maya, an Explorer, and Sam, an Innovator) and, with a grown-up PIN, opens every
// module. Use a scratch data folder. Results: .verify/layout-<device>.json and screenshots.

import { connect, go as navigate, quiet, shot } from './cdp.mjs';
import { bundle, dismissMoments } from './solver.mjs';

const only = process.argv[2];
const { browser, page, errors } = await connect();
const go = async (path) => {
  await navigate(page, path);
  await dismissMoments(page);
};
const invoke = (cmd, args = {}) => page.evaluate(([c, a]) => window.__TAURI_INTERNALS__.invoke(c, a), [cmd, args]);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function ensureProfiles() {
  const have = (await invoke('list_profiles')).map((p) => p.profile?.nickname ?? p.nickname);
  if (!have.includes('Maya')) await invoke('create_profile', { input: { nickname: 'Maya', ageBand: '7-8', tier: 1, avatar: { color: '#5B5BD6' } } });
  if (!have.includes('Sam')) await invoke('create_profile', { input: { nickname: 'Sam', ageBand: '11-12', tier: 2, avatar: { color: '#2BB673' } } });
  // Open every module, so any lesson can be visited (a grown-up setting; needs the PIN).
  if (!(await invoke('has_pin'))) await invoke('set_pin', { pin: '2468' });
  if (await invoke('verify_pin', { pin: '2468' }).catch(() => false)) {
    const settings = await invoke('get_app_settings');
    if (!settings.unlockAll) await invoke('set_app_settings', { settings: { ...settings, unlockAll: true } });
  }
}

async function signIn(nickname) {
  await go('/');
  await page.locator('.profile', { hasText: nickname }).click();
  await page.waitForURL(/\/home/);
  await quiet(page);
}

async function screen(name, path) {
  if (path) await go(path);
  await shot(page, `layout-${slug(name)}`, { wait: 700 });
}

/** Every activity, and one of each other kind of lesson step, opened straight at that step. */
async function lessons(tier) {
  const tierOf = new Map(bundle.modules.map((m) => [m.id, m.tier]));
  const seen = new Set();
  for (const lesson of bundle.lessons.filter((l) => tierOf.get(l.moduleId) === tier)) {
    for (const [i, st] of lesson.steps.entries()) {
      const kind = st.type === 'activity' ? st.component : `${st.type} step`;
      if (seen.has(kind)) continue;
      seen.add(kind);
      await go(`/lesson/${lesson.id}?step=${i}`);
      await page.waitForTimeout(500); // activities load on demand
      await screen(`t${tier} ${kind}`, null);
    }
  }
}

try {
  await go('/');
  await ensureProfiles();
  await screen('profile picker', '/');
  await screen('new profile', '/new');

  await signIn('Maya');
  for (const [name, path] of [
    ['explorer map', '/home'],
    ['world page', '/module/t1-w05'],
    ['word bank', '/words'],
    ['sticker album', '/badges'],
    ['bit workshop', '/bit'],
    ['settings', '/me'],
    ['memory boost', '/review'],
    ['graduation', '/graduation'],
    ['explorer quiz', '/quiz/t1-w05-quiz'],
  ])
    await screen(name, path);

  await signIn('Sam');
  for (const [name, path] of [
    ['mission control', '/home'],
    ['lab page', '/module/t2-l04'],
    ['glossary', '/words'],
    ['trophy case', '/badges'],
    ['innovator workshop', '/bit'],
    ['innovator settings', '/me'],
    ['capstone poster', '/project'],
    ['innovator certificate', '/graduation'],
    ['innovator quiz', '/quiz/t2-l04-quiz'],
  ])
    await screen(name, path);
  await screen('grown-ups', '/grownups');

  if (only !== 'screens') {
    await signIn('Maya');
    await lessons(1);
    await signIn('Sam');
    await lessons(2);
  }
} finally {
  if (errors.length) console.log('PAGE ERRORS:\n' + [...new Set(errors)].join('\n'));
  await browser.close().catch(() => {});
}
