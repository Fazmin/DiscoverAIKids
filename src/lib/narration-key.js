// Shared by the app and scripts/build-narration.mjs: how a spoken line is cleaned
// and keyed, so a recorded clip is found by the exact text the app reads aloud.
// Editing a line changes its key, so stale audio can never play.

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0E}\u{FE0F}\u{200D}\u{20E3}]/gu;

/**
 * The text as it is spoken: no emoji, single spaces.
 * @param {string} text
 * @returns {string}
 */
export function cleanSpeech(text) {
  return text.replace(EMOJI, '').replace(/\s+/g, ' ').trim();
}

/**
 * A short, stable key for a spoken line (cyrb53 hash of the cleaned text, in base 36).
 * @param {string} text
 * @returns {string}
 */
export function speechKey(text) {
  const s = cleanSpeech(text);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

const end = (/** @type {string} */ t) => (/[.!?]$/.test(t) ? '' : '.');

/** Spoken lines built from content (never from a child's name), shared by the app and the recorder. */
export const lineFor = {
  /** @param {number} n @param {string} title */
  greetStart: (n, title) => `World ${n} is waiting for you: ${title}${end(title)}`,
  /** @param {number} n @param {string} title */
  greetContinue: (n, title) => `Welcome back! Let's keep going in World ${n}: ${title}${end(title)}`,
  /** @param {string} title */
  quizReady: (title) => `You finished every lesson in ${title}. Ready for the quiz?`,
  /** @param {number} passed @param {number} total */
  graduationProgress: (passed, total) => `You've passed ${passed} of ${total} Worlds. ${total - passed} to go until graduation!`,
};

/** Sentences inside activity props (e.g. why a card belongs in a basket), which Bit says aloud. */
function propSentences(/** @type {any} */ v, /** @type {string[]} */ out) {
  if (typeof v === 'string') {
    if (/\s/.test(v.trim()) && /[.!?]["”’)]?$/.test(v.trim())) out.push(v);
  } else if (Array.isArray(v)) v.forEach((x) => propSentences(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => propSentences(x, out));
  return out;
}

/**
 * Every line the app can read aloud for one tier, from the compiled content bundle.
 * Must mirror what the lesson, quiz and Word Bank screens pass to `speak()`.
 * @param {any} bundle content-dist/content.json
 * @param {number} tier
 * @returns {string[]}
 */
export function spokenLines(bundle, tier, extra = /** @type {string[]} */ ([])) {
  /** @type {any[]} */
  const modules = bundle.modules;
  /** @type {any[]} */
  const allQuestions = bundle.questions;
  const moduleIds = new Set(modules.filter((m) => m.tier === tier).map((m) => m.id));
  const questions = new Map(allQuestions.map((q) => [q.id, q]));
  const out = new Set();
  const add = (/** @type {string | null | undefined} */ t) => {
    if (t && cleanSpeech(t)) out.add(cleanSpeech(t));
  };
  /** @type {any[]} */
  const lessons = bundle.lessons;
  for (const lesson of lessons) {
    if (!moduleIds.has(lesson.moduleId)) continue;
    for (const step of lesson.steps) {
      switch (step.type) {
        case 'story':
          add(step.lines.join(' '));
          break;
        case 'concept':
          add([step.title, step.text].filter(Boolean).join('. '));
          break;
        case 'activity':
          add([step.title, step.instructions].filter(Boolean).join('. '));
          break;
        case 'checkpoint':
          add(questions.get(step.questionId)?.prompt);
          break;
        case 'didYouKnow':
          add(`Did you know? ${step.text}`);
          break;
        case 'reflect':
          add(step.prompt);
          break;
        case 'celebrate':
          add(step.text ?? 'Lesson complete!');
          break;
      }
    }
    for (const w of lesson.words ?? []) add(`${w.term}. ${w.text}`);
    if (tier === 1) for (const step of lesson.steps) if (step.type === 'activity') propSentences(step.props, []).forEach(add);
  }
  for (const q of allQuestions) {
    if (!moduleIds.has(q.moduleId)) continue;
    add(q.prompt);
    add(q.hint);
    add(q.explain);
  }
  for (const m of modules) if (m.tier === tier) add(m.intro);
  if (tier === 1) {
    const worlds = modules.filter((m) => m.tier === 1);
    for (const m of worlds) {
      add(lineFor.greetStart(m.number, m.title));
      add(lineFor.greetContinue(m.number, m.title));
      add(lineFor.quizReady(m.title));
    }
    for (let passed = 1; passed < worlds.length; passed++) add(lineFor.graduationProgress(passed, worlds.length));
  }
  if (tier === 1) for (const c of bundle.cosmetics ?? []) if (!c.tier || c.tier === 1) add(`${c.name}. ${c.hint}.`);
  extra.forEach(add);
  add('Lesson complete!');
  add('Hi! I am Bit. This is how I sound when I read to you.');
  return [...out].sort();
}
