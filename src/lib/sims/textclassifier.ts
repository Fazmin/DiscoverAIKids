// A small, explainable text classifier for the capstone: naive Bayes over word counts,
// with add-one smoothing. Students train it on their own labelled examples, test it on
// held-out data and check it group by group.

import { rng } from './random';

export type Example = { text: string; label: string; group?: string };

export type Model = {
  labels: string[];
  /** word → count, per label */
  counts: Record<string, Record<string, number>>;
  /** total words per label */
  totals: Record<string, number>;
  /** training examples per label */
  docs: Record<string, number>;
  vocab: string[];
  /** stem → the first real word seen for it, for showing to students */
  surface: Record<string, string>;
};

export type Prediction = { label: string; probs: Record<string, number>; known: number };

const STOP = new Set(['a', 'an', 'the', 'and', 'or', 'of', 'to', 'in', 'on', 'is', 'it', 'my', 'i', 'for', 'with', 'this', 'that', 'at', 'be', 'are']);

/** A light stemmer, so "peels", "peeling" and "peel" count as the same word. */
export function stem(w: string): string {
  if (w.length > 5 && w.endsWith('ings')) return w.slice(0, -4);
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  if (w.length > 4 && /(sh|ch|x|ss)es$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

/** Lowercase words, without punctuation or very common little words. */
export function words(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9']+/g) ?? []).map((w) => w.replace(/'/g, '')).filter((w) => w.length > 1 && !STOP.has(w));
}

/** The features the model counts: stemmed words. */
export function tokenize(text: string): string[] {
  return words(text).map(stem);
}

export function train(examples: Example[], labels: string[]): Model {
  const counts: Model['counts'] = {};
  const totals: Model['totals'] = {};
  const docs: Model['docs'] = {};
  const vocab = new Set<string>();
  const surface: Record<string, string> = {};
  for (const l of labels) {
    counts[l] = {};
    totals[l] = 0;
    docs[l] = 0;
  }
  for (const ex of examples) {
    if (!(ex.label in counts)) continue;
    docs[ex.label] += 1;
    for (const raw of words(ex.text)) {
      const w = stem(raw);
      surface[w] ??= raw;
      counts[ex.label][w] = (counts[ex.label][w] ?? 0) + 1;
      totals[ex.label] += 1;
      vocab.add(w);
    }
  }
  return { labels, counts, totals, docs, vocab: [...vocab].sort(), surface };
}

/** Probabilities for each label; `known` is how many of the words the model has seen before. */
export function predict(model: Model, text: string): Prediction {
  const words = tokenize(text);
  const V = Math.max(1, model.vocab.length);
  const nDocs = model.labels.reduce((n, l) => n + model.docs[l], 0);
  const known = words.filter((w) => model.vocab.includes(w)).length;
  const logp: Record<string, number> = {};
  for (const l of model.labels) {
    let lp = Math.log((model.docs[l] + 1) / (nDocs + model.labels.length));
    for (const w of words) lp += Math.log(((model.counts[l][w] ?? 0) + 1) / (model.totals[l] + V));
    logp[l] = lp;
  }
  const max = Math.max(...Object.values(logp));
  const exp = Object.fromEntries(model.labels.map((l) => [l, Math.exp(logp[l] - max)]));
  const sum = Object.values(exp).reduce((a, b) => a + b, 0);
  const probs = Object.fromEntries(model.labels.map((l) => [l, exp[l] / sum]));
  const label = model.labels.reduce((best, l) => (probs[l] > probs[best] ? l : best), model.labels[0]);
  return { label, probs, known };
}

/** Words that push hardest toward each label (how much likelier the word is there than elsewhere). */
export function topWords(model: Model, perLabel = 5): Record<string, string[]> {
  const V = Math.max(1, model.vocab.length);
  const out: Record<string, string[]> = {};
  for (const l of model.labels) {
    const scored = model.vocab
      .filter((w) => (model.counts[l][w] ?? 0) > 0)
      .map((w) => {
        const here = ((model.counts[l][w] ?? 0) + 1) / (model.totals[l] + V);
        const others = model.labels.filter((o) => o !== l);
        const there = others.reduce((s, o) => s + ((model.counts[o][w] ?? 0) + 1) / (model.totals[o] + V), 0) / Math.max(1, others.length);
        return { w, score: Math.log(here / there) };
      })
      .sort((a, b) => b.score - a.score || a.w.localeCompare(b.w));
    out[l] = scored.slice(0, perLabel).map((s) => model.surface[s.w] ?? s.w);
  }
  return out;
}

/** Seeded split that keeps every label in both parts when it can. */
export function split(examples: Example[], testShare = 0.25, seed = 7): { trainSet: Example[]; testSet: Example[] } {
  const rand = rng(seed);
  const byLabel = new Map<string, Example[]>();
  for (const ex of examples) byLabel.set(ex.label, [...(byLabel.get(ex.label) ?? []), ex]);
  const trainSet: Example[] = [];
  const testSet: Example[] = [];
  for (const group of byLabel.values()) {
    const shuffled = [...group];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const nTest = group.length >= 4 ? Math.max(1, Math.round(group.length * testShare)) : 0;
    testSet.push(...shuffled.slice(0, nTest));
    trainSet.push(...shuffled.slice(nTest));
  }
  return { trainSet, testSet };
}

export type Report = {
  accuracy: number;
  total: number;
  /** actual → predicted → count */
  confusion: Record<string, Record<string, number>>;
  /** accuracy per group (examples without a group are "all") */
  byGroup: Record<string, { correct: number; total: number; accuracy: number }>;
  wrong: { example: Example; predicted: string }[];
};

export function evaluate(model: Model, examples: Example[]): Report {
  const confusion: Report['confusion'] = Object.fromEntries(model.labels.map((a) => [a, Object.fromEntries(model.labels.map((p) => [p, 0]))]));
  const byGroup: Report['byGroup'] = {};
  const wrong: Report['wrong'] = [];
  let correct = 0;
  for (const ex of examples) {
    const p = predict(model, ex.text).label;
    if (confusion[ex.label]) confusion[ex.label][p] += 1;
    const g = ex.group ?? 'all';
    byGroup[g] ??= { correct: 0, total: 0, accuracy: 0 };
    byGroup[g].total += 1;
    if (p === ex.label) {
      correct += 1;
      byGroup[g].correct += 1;
    } else {
      wrong.push({ example: ex, predicted: p });
    }
  }
  for (const g of Object.values(byGroup)) g.accuracy = g.total ? g.correct / g.total : 0;
  return { accuracy: examples.length ? correct / examples.length : 0, total: examples.length, confusion, byGroup, wrong };
}
