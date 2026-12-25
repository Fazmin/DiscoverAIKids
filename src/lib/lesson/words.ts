// Finds the glossary words inside a piece of lesson text, so they can be tapped.

import type { Word } from '$lib/api/types';

export type Piece = { text: string; word?: Word };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Splits `text` so that the first mention of each word is a piece of its own. */
export function splitWords(text: string, glossary: Word[]): Piece[] {
  const byTerm = new Map(glossary.map((w) => [w.term.toLowerCase(), w]));
  // Longer terms first, so "training data" isn't found as "data".
  const terms = [...byTerm.keys()].sort((a, b) => b.length - a.length);
  if (!terms.length) return [{ text }];
  const find = new RegExp(`(?<![\\p{L}\\p{N}-])(${terms.map(escape).join('|')})(s?)(?![\\p{L}\\p{N}-])`, 'giu');
  const pieces: Piece[] = [];
  const used = new Set<Word>();
  let from = 0;
  for (const m of text.matchAll(find)) {
    const word = byTerm.get(m[1].toLowerCase())!;
    if (used.has(word)) continue;
    used.add(word);
    if (m.index > from) pieces.push({ text: text.slice(from, m.index) });
    pieces.push({ text: m[0], word });
    from = m.index + m[0].length;
  }
  if (from < text.length) pieces.push({ text: text.slice(from) });
  return pieces;
}
