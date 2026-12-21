#!/usr/bin/env node
// Compiles content/ (YAML, written by educators) into content-dist/content.json,
// which the Rust core embeds. It validates everything a lesson depends on, so a
// mistake fails the build instead of confusing a child mid-lesson.
//
//   node scripts/build-content.mjs          build (writes only when content changed)
//   node scripts/build-content.mjs --check  validate only

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const contentDir = join(root, 'content');
const outFile = join(root, 'content-dist', 'content.json');
const checkOnly = process.argv.includes('--check');

const errors = [];
const warnings = [];
const fail = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);

const STEP_TYPES = ['story', 'concept', 'activity', 'checkpoint', 'didYouKnow', 'reflect', 'celebrate'];
const QUESTION_KINDS = ['choice', 'truefalse', 'multi', 'order', 'sort'];
const MOODS = ['idle', 'talk', 'think', 'cheer', 'oops', 'wave'];
const KINDS = ['world', 'core', 'elective', 'capstone'];
const BADGE_CATEGORIES = ['module', 'skill', 'curiosity', 'steady', 'surprise'];
const RULE_TYPES = ['modulePassed', 'lessonsCompleted', 'quizStars', 'activityTotal', 'activityMax', 'distinctDays', 'curiosityCards', 'wordsCollected', 'modulesPassed', 'xpAtLeast', 'badgeEarned', 'reviewsRemembered'];
const SLOTS = ['color', 'hat', 'antenna', 'map'];

const sources = [];
function load(file) {
  const text = readFileSync(file, 'utf8');
  sources.push(relative(root, file) + '\n' + text);
  try {
    const doc = YAML.parse(text, { prettyErrors: true });
    findEmptyKeys(relative(root, file), doc, '');
    return doc;
  } catch (e) {
    fail(relative(root, file), `YAML error: ${e.message}`);
    return null;
  }
}

/**
 * In `{ text: Up, right, emoji: "⬆️" }` the comma ends the text early and YAML reads
 * "right" as a key with no value, so the child would see only "Up". Content never
 * needs empty values, so any empty key is treated as this mistake.
 */
function findEmptyKeys(where, v, path) {
  if (Array.isArray(v)) v.forEach((x, i) => findEmptyKeys(where, x, `${path}[${i}]`));
  else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) {
      if (x === null) fail(where, `"${k}" at ${path || 'top'} has no value. Text with a comma inside { … } must be in quotes.`);
      else findEmptyKeys(where, x, path ? `${path}.${k}` : k);
    }
  }
}

const str = (v) => typeof v === 'string' && v.trim().length > 0;
const words = (s) => s.trim().split(/\s+/).filter(Boolean).length;
const sentences = (s) => (s.match(/[^.!?]+[.!?]+/g) ?? [s]).filter((x) => x.trim()).length;

function syllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (w.length <= 3) return 1;
  const groups = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '').match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

/** Flesch–Kincaid grade level: rough, so it only warns. */
function gradeLevel(text) {
  const ws = text.split(/\s+/).filter((w) => /[a-z]/i.test(w));
  if (ws.length < 6) return 0;
  const syl = ws.reduce((n, w) => n + syllables(w), 0);
  return 0.39 * (ws.length / sentences(text)) + 11.8 * (syl / ws.length) - 15.59;
}

/**
 * Every screen stays short. Explorers (7–10) are early readers; Innovators (11–14)
 * read well but still get one idea per screen. See docs/CONTENT-GUIDE.md §7.
 */
function checkReadable(where, text, { maxWords, maxSentences, tier = 1 }) {
  const who = tier === 1 ? 'Explorers' : 'Innovators';
  if (words(text) > maxWords) fail(where, `too long for ${who} (${words(text)} words; max ${maxWords})`);
  if (maxSentences && sentences(text) > maxSentences) fail(where, `too many sentences for ${who} (max ${maxSentences})`);
  const g = gradeLevel(text);
  if (tier === 1 && g > 4.5) warn(where, `reading level ~grade ${g.toFixed(1)}; aim for grade 3 or below`);
  if (tier === 2 && g > 10) warn(where, `reading level ~grade ${g.toFixed(1)}; aim for grade 8 or below`);
}

function opt(where, o) {
  if (typeof o === 'string') return { text: o, emoji: null };
  if (o && str(o.text)) return { text: o.text, emoji: o.emoji ?? null };
  fail(where, 'option needs text');
  return { text: '?', emoji: null };
}

function buildQuestion(where, q, moduleId, tier) {
  const id = `${moduleId}-${q.id}`;
  const w = `${where} question ${q.id ?? '?'}`;
  if (!str(q.id)) fail(w, 'missing id');
  if (!QUESTION_KINDS.includes(q.kind)) fail(w, `kind must be one of ${QUESTION_KINDS.join(', ')}`);
  for (const f of ['prompt', 'hint', 'explain']) if (!str(q[f])) fail(w, `missing ${f}`);
  if (tier === 1 && str(q.prompt)) checkReadable(`${w} prompt`, q.prompt, { maxWords: 22 });
  if (tier === 2 && str(q.prompt)) checkReadable(`${w} prompt`, q.prompt, { maxWords: 40, tier });
  let body;
  switch (q.kind) {
    case 'choice': {
      const options = (q.options ?? []).map((o) => opt(w, o));
      if (options.length < 2) fail(w, 'needs at least 2 options');
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= options.length) fail(w, 'answer must be an option index');
      body = { kind: 'choice', options, answer: q.answer };
      break;
    }
    case 'truefalse':
      if (typeof q.answer !== 'boolean') fail(w, 'answer must be true or false');
      body = { kind: 'truefalse', answer: q.answer };
      break;
    case 'multi': {
      const options = (q.options ?? []).map((o) => opt(w, o));
      const answers = q.answers ?? [];
      if (options.length < 3) fail(w, 'needs at least 3 options');
      if (answers.length < 1 || answers.some((a) => !Number.isInteger(a) || a < 0 || a >= options.length)) fail(w, 'answers must be option indices');
      body = { kind: 'multi', options, answers };
      break;
    }
    case 'order': {
      const items = (q.items ?? []).map((o) => opt(w, o));
      if (items.length < 2) fail(w, 'needs at least 2 items (in the correct order)');
      body = { kind: 'order', items };
      break;
    }
    case 'sort': {
      const bins = (q.bins ?? []).map((o) => opt(w, o));
      const items = (q.items ?? []).map((it) => ({ ...opt(w, it), bin: it?.bin }));
      if (bins.length < 2) fail(w, 'needs at least 2 bins');
      if (items.length < 2) fail(w, 'needs at least 2 items');
      if (items.some((it) => !Number.isInteger(it.bin) || it.bin < 0 || it.bin >= bins.length)) fail(w, 'each item needs a valid bin index');
      body = { kind: 'sort', bins, items };
      break;
    }
    default:
      body = { kind: 'truefalse', answer: true };
  }
  return { id, moduleId, prompt: q.prompt ?? '', picture: q.picture ?? null, hint: q.hint ?? '', explain: q.explain ?? '', body };
}

function buildStep(where, s, ctx) {
  const t = s?.type;
  if (!STEP_TYPES.includes(t)) {
    fail(where, `step type must be one of ${STEP_TYPES.join(', ')}`);
    return null;
  }
  const t1 = ctx.tier === 1;
  switch (t) {
    case 'story':
      if (!Array.isArray(s.lines) || s.lines.length === 0 || !s.lines.every(str)) fail(where, 'story needs lines');
      if (s.mood && !MOODS.includes(s.mood)) fail(where, `mood must be one of ${MOODS.join(', ')}`);
      if (t1) (s.lines ?? []).forEach((l, i) => checkReadable(`${where} line ${i + 1}`, l, { maxWords: 20 }));
      else (s.lines ?? []).forEach((l, i) => checkReadable(`${where} line ${i + 1}`, l, { maxWords: 30, tier: 2 }));
      return { type: t, mood: s.mood ?? null, emoji: s.emoji ?? null, lines: s.lines ?? [] };
    case 'concept':
      if (!str(s.text)) fail(where, 'concept needs text');
      if (t1 && str(s.text) && !s.challenge) checkReadable(where, s.text, { maxWords: 25, maxSentences: 2 });
      if (!t1 && str(s.text)) checkReadable(where, s.text, { maxWords: 80, maxSentences: 4, tier: 2 });
      return { type: t, title: s.title ?? null, text: s.text ?? '', visual: s.visual ?? null, emoji: s.emoji ?? null, challenge: !!s.challenge };
    case 'activity':
      if (!str(s.component)) fail(where, 'activity needs a component');
      if (!str(s.instructions)) fail(where, 'activity needs instructions');
      if (t1 && str(s.instructions)) checkReadable(`${where} instructions`, s.instructions, { maxWords: 22 });
      if (!t1 && str(s.instructions)) checkReadable(`${where} instructions`, s.instructions, { maxWords: 35, tier: 2 });
      ctx.activities.add(s.component);
      return { type: t, component: s.component ?? '', title: s.title ?? null, instructions: s.instructions ?? '', props: s.props ?? {} };
    case 'checkpoint': {
      const full = `${ctx.moduleId}-${s.question}`;
      if (!ctx.checkpointIds.has(full)) fail(where, `checkpoint question "${s.question}" is not in this module's checkpoints`);
      ctx.usedCheckpoints.add(full);
      return { type: t, questionId: full };
    }
    case 'didYouKnow': {
      if (!str(s.text)) fail(where, 'didYouKnow needs text');
      ctx.cards += 1;
      return { type: t, id: `${ctx.lessonId}-dyk${ctx.cards}`, text: s.text ?? '', emoji: s.emoji ?? null };
    }
    case 'reflect':
      if (!str(s.prompt)) fail(where, 'reflect needs a prompt');
      return { type: t, prompt: s.prompt ?? '' };
    case 'celebrate':
      return { type: t, text: s.text ?? null };
  }
}

// ---------------------------------------------------------------- load

const out = { version: '', modules: [], lessons: [], questions: [], quizzes: [], badges: [], ranks: [], cosmetics: [] };
const modulesById = new Map();
const tierStats = { 1: { cards: 0, lessons: 0, words: 0, activities: new Set() }, 2: { cards: 0, lessons: 0, words: 0, activities: new Set() } };
const moduleBadges = [];
const wordTerms = new Map();

/** A Word Bank (Tier 1) or glossary (Tier 2) entry, collected when its lesson is finished. */
function buildWord(where, w, mod, tier) {
  if (!w || !str(w.term) || !str(w.text)) fail(where, 'a word needs term and text');
  const term = String(w?.term ?? '').trim();
  const key = `${tier}:${term.toLowerCase()}`;
  if (wordTerms.has(key)) fail(where, `"${term}" is already a word in ${wordTerms.get(key)}`);
  wordTerms.set(key, mod.id);
  if (tier === 1 && str(w?.text)) checkReadable(where, w.text, { maxWords: 20, maxSentences: 2 });
  if (tier === 2 && str(w?.text)) checkReadable(where, w.text, { maxWords: 30, maxSentences: 2, tier });
  if (tier === 1 && !str(w?.emoji)) fail(where, 'Explorer words need an emoji picture');
  const slug = term.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return { id: `${mod.id}-${slug}`, term, emoji: w?.emoji ?? null, text: w?.text ?? '' };
}

for (const tier of [1, 2]) {
  const dir = join(contentDir, `tier${tier}`);
  const meta = load(join(dir, '_modules.yaml'));
  for (const m of meta?.modules ?? []) {
    const where = `tier${tier}/_modules.yaml ${m.id ?? '?'}`;
    if (!str(m.id) || !str(m.title) || !str(m.subtitle) || !str(m.icon) || !/^#[0-9a-f]{6}$/i.test(m.color ?? '')) {
      fail(where, 'needs id, title, subtitle, icon and a #rrggbb color');
    }
    if (!KINDS.includes(m.kind ?? (tier === 1 ? 'world' : ''))) fail(where, `kind must be one of ${KINDS.join(', ')}`);
    if (!m.badge || !str(m.badge.name) || !str(m.badge.icon)) fail(where, 'needs badge: { name, icon }');
    if (modulesById.has(m.id)) fail(where, 'duplicate module id');
    const mod = {
      id: m.id,
      tier,
      number: m.number,
      kind: m.kind ?? 'world',
      title: m.title,
      subtitle: m.subtitle,
      intro: null,
      icon: m.icon,
      color: m.color,
      bigIdeas: m.bigIdeas ?? [],
      prereqs: m.prereqs ?? [],
      minElectives: m.minElectives ?? 0,
      hasContent: false,
      lessonIds: [],
      quizId: null,
      badgeId: `${m.id}-badge`,
      summary: null,
      grownups: null,
      job: null,
      updated: null,
      _badge: m.badge,
    };
    modulesById.set(m.id, mod);
    out.modules.push(mod);
  }

  for (const file of readdirSync(dir).filter((f) => f.endsWith('.yaml') && !f.startsWith('_')).sort()) {
    const where = `tier${tier}/${file}`;
    const doc = load(join(dir, file));
    if (!doc) continue;
    const mod = modulesById.get(doc.module);
    if (!mod || mod.tier !== tier) {
      fail(where, `module "${doc.module}" is not listed in tier${tier}/_modules.yaml`);
      continue;
    }
    if (mod.hasContent) fail(where, `module ${mod.id} already has a content file`);
    mod.hasContent = true;
    mod.intro = doc.intro ?? null;
    mod.summary = doc.summary ?? null;
    mod.grownups = doc.grownups ?? null;
    mod.job = doc.job ?? null;
    if (doc.updated !== undefined) {
      if (!/^\d{4}-\d{2}(-\d{2})?$/.test(String(doc.updated))) fail(where, 'updated must be a date like 2026-12 or 2026-12-21');
      mod.updated = String(doc.updated);
    }
    for (const b of doc.badges ?? []) moduleBadges.push({ where: `${where} badge ${b?.id ?? '?'}`, badge: { tier, ...b } });
    if (!str(doc.intro)) fail(where, 'needs an intro line for Bit');
    if (!doc.grownups || !str(doc.grownups.summary) || !Array.isArray(doc.grownups.discuss)) fail(where, 'needs grownups: { summary, discuss: [...] }');
    if (!doc.job || !str(doc.job.title) || !str(doc.job.text) || !str(doc.job.icon)) fail(where, 'needs job: { title, icon, text }');

    const checkpointIds = new Set();
    for (const q of doc.checkpoints ?? []) {
      const built = buildQuestion(where, q, mod.id, tier);
      checkpointIds.add(built.id);
      out.questions.push(built);
    }

    const ctx = { tier, moduleId: mod.id, checkpointIds, usedCheckpoints: new Set(), activities: tierStats[tier].activities, cards: 0, lessonId: '' };
    (doc.lessons ?? []).forEach((l, i) => {
      const lessonId = `${mod.id}-${l.id}`;
      const lw = `${where} lesson ${l.id ?? i + 1}`;
      if (!str(l.id) || !str(l.title) || !Number.isInteger(l.minutes)) fail(lw, 'needs id, title and minutes');
      ctx.lessonId = lessonId;
      ctx.cards = 0;
      const steps = (l.steps ?? []).map((s, j) => buildStep(`${lw} step ${j + 1}`, s, ctx)).filter(Boolean);
      if (steps.length < 3) fail(lw, 'a lesson needs at least 3 steps');
      if (steps.at(-1)?.type !== 'celebrate') steps.push({ type: 'celebrate', text: null });
      if (steps.slice(0, -1).some((s) => s.type === 'celebrate')) fail(lw, 'celebrate must be the last step');
      const lessonWords = (l.words ?? []).map((w, k) => buildWord(`${lw} word ${k + 1}`, w, mod, tier));
      tierStats[tier].words += lessonWords.length;
      tierStats[tier].cards += steps.filter((s) => s.type === 'didYouKnow').length;
      tierStats[tier].lessons += 1;
      mod.lessonIds.push(lessonId);
      out.lessons.push({ id: lessonId, moduleId: mod.id, number: i + 1, title: l.title ?? '', minutes: l.minutes ?? 5, steps, words: lessonWords });
    });
    if (mod.lessonIds.length === 0) fail(where, 'needs at least one lesson');
    for (const id of checkpointIds) if (!ctx.usedCheckpoints.has(id)) warn(where, `checkpoint ${id} is never used`);

    const quiz = doc.quiz;
    if (!quiz || !Array.isArray(quiz.questions)) {
      fail(where, 'needs a quiz with questions');
    } else {
      const ids = quiz.questions.map((q) => {
        const built = buildQuestion(`${where} quiz`, q, mod.id, tier);
        out.questions.push(built);
        return built.id;
      });
      const show = quiz.show ?? (tier === 1 ? 5 : 7);
      if (ids.length < show) fail(where, `quiz bank has ${ids.length} questions but shows ${show}`);
      if (show < 3) fail(where, 'a quiz should show at least 3 questions');
      mod.quizId = `${mod.id}-quiz`;
      out.quizzes.push({ id: mod.quizId, moduleId: mod.id, tier, questionIds: ids, show, passPercent: quiz.passPercent ?? (tier === 1 ? 0 : 80) });
    }
  }
}

for (const m of out.modules) {
  for (const p of m.prereqs) if (!modulesById.has(p)) fail(`module ${m.id}`, `unknown prerequisite ${p}`);
}

// A question is recognised by its prompt (in reports and by the UI tour), so prompts are unique.
const prompts = new Map();
for (const q of out.questions) {
  const key = q.prompt.trim().toLowerCase();
  if (prompts.has(key)) fail(`question ${q.id}`, `same prompt as ${prompts.get(key)}: "${q.prompt}"`);
  else prompts.set(key, q.id);
}

// ---------------------------------------------------------------- badges & ranks

for (const m of out.modules) {
  const noun = m.tier === 1 ? `World ${m.number}` : m.kind === 'capstone' ? 'the Capstone' : `Lab ${m.number}`;
  const end = /[.!?]$/.test(m.title) ? '' : '.';
  out.badges.push({
    id: m.badgeId,
    tier: m.tier,
    name: m._badge.name,
    description: m.tier === 1 ? `Finish the quiz in ${noun}: ${m.title}${end}` : `Score 80% or more on the ${noun} quiz: ${m.title}${end}`,
    icon: m._badge.icon,
    color: m.color,
    category: 'module',
    hidden: false,
    rule: { type: 'modulePassed', module: m.id },
  });
  delete m._badge;
}

const badgeDoc = load(join(contentDir, 'badges.yaml'));
const extraBadges = [...(badgeDoc?.badges ?? []).map((b) => ({ where: `badges.yaml ${b?.id ?? '?'}`, badge: b })), ...moduleBadges];
for (const { where, badge: b } of extraBadges) {
  if (!str(b.id) || !str(b.name) || !str(b.description) || !str(b.icon) || !/^#[0-9a-f]{6}$/i.test(b.color ?? '')) fail(where, 'needs id, name, description, icon, color');
  if (!BADGE_CATEGORIES.includes(b.category)) fail(where, `category must be one of ${BADGE_CATEGORIES.join(', ')}`);
  if (!RULE_TYPES.includes(b.rule?.type)) fail(where, `rule.type must be one of ${RULE_TYPES.join(', ')}`);
  if (out.badges.some((x) => x.id === b.id)) fail(where, 'duplicate badge id');
  const tiers = b.tier ? [b.tier] : [1, 2];
  for (const t of tiers) {
    const s = tierStats[t];
    if (s.lessons === 0) continue; // nothing written for this tier yet
    const r = b.rule ?? {};
    if (r.type === 'curiosityCards' && s.cards < r.atLeast) warn(where, `tier ${t} has only ${s.cards} "Did you know?" cards; needs ${r.atLeast}`);
    if (r.type === 'lessonsCompleted' && s.lessons < r.atLeast) warn(where, `tier ${t} has only ${s.lessons} lessons so far`);
    if (r.type === 'wordsCollected' && s.words < r.atLeast) warn(where, `tier ${t} has only ${s.words} words so far; needs ${r.atLeast}`);
    if ((r.type === 'activityTotal' || r.type === 'activityMax') && !s.activities.has(r.activity)) {
      if (b.tier) warn(where, `no tier ${t} lesson uses the ${r.activity} activity yet`);
    }
  }
  out.badges.push({ id: b.id, tier: b.tier ?? null, name: b.name, description: b.description, icon: b.icon, color: b.color, category: b.category, hidden: !!b.hidden, rule: b.rule });
}

for (const b of out.badges) {
  if (b.rule?.type === 'badgeEarned' && !out.badges.some((x) => x.id === b.rule.badge)) fail(`badge ${b.id}`, `unknown badge ${b.rule.badge}`);
}

// ---------------------------------------------------------------- cosmetics

const cosmeticDoc = load(join(contentDir, 'cosmetics.yaml'));
for (const c of cosmeticDoc?.items ?? []) {
  const where = `cosmetics.yaml ${c?.id ?? '?'}`;
  if (!str(c?.id) || !str(c?.name) || !str(c?.icon) || !str(c?.hint)) fail(where, 'needs id, name, icon and hint');
  if (!SLOTS.includes(c?.slot)) fail(where, `slot must be one of ${SLOTS.join(', ')}`);
  if (c?.slot === 'color' && !/^#[0-9a-f]{6}$/i.test(c?.value ?? '')) fail(where, 'a colour needs value: "#rrggbb"');
  if (!RULE_TYPES.includes(c?.unlock?.type)) fail(where, `unlock.type must be one of ${RULE_TYPES.join(', ')}`);
  if (c?.unlock?.type === 'badgeEarned' && !out.badges.some((x) => x.id === c.unlock.badge)) fail(where, `unknown badge ${c.unlock.badge}`);
  if (out.cosmetics.some((x) => x.id === c?.id)) fail(where, 'duplicate id');
  out.cosmetics.push({ id: c.id, slot: c.slot, tier: c.tier ?? null, name: c.name, icon: c.icon, value: c.value ?? null, hint: c.hint, unlock: c.unlock });
}

const rankDoc = load(join(contentDir, 'ranks.yaml'));
for (const tier of [1, 2]) {
  const ranks = rankDoc?.[`tier${tier}`] ?? [];
  if (ranks.length < 2) fail('ranks.yaml', `tier${tier} needs at least 2 ranks`);
  if (ranks[0]?.minXp !== 0) fail('ranks.yaml', `tier${tier}'s first rank must start at 0`);
  ranks.forEach((r) => out.ranks.push({ tier, name: r.name, icon: r.icon, minXp: r.minXp }));
}

// ---------------------------------------------------------------- write

for (const w of warnings) console.warn(`  ! ${w}`);
if (errors.length) {
  console.error(`\nContent has ${errors.length} problem(s):`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}

out.version = createHash('sha256').update(sources.join('\n')).digest('hex').slice(0, 12);
const json = JSON.stringify(out, null, 1);
const summary = `${out.modules.filter((m) => m.hasContent).length}/${out.modules.length} modules with content, ${out.lessons.length} lessons, ${out.questions.length} questions, ${out.badges.length} badges`;

if (checkOnly) {
  console.log(`content ok: ${summary}`);
} else if (existsSync(outFile) && readFileSync(outFile, 'utf8') === json) {
  console.log(`content unchanged (${summary})`);
} else {
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, json);
  console.log(`content built: ${summary} → ${relative(root, outFile)}`);
}
