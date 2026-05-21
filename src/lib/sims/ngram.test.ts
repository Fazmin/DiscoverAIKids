import { describe, expect, it } from 'vitest';
import { END, START, STORY_SENTENCES, contextUsed, countAfter, examplesOf, followers, tokenize, topGuesses, train, storyText } from './ngram';

const model = train();

describe('next-word model (World 7)', () => {
  it('splits sentences into lower-case words with an end mark', () => {
    expect(tokenize('Good night, moon.')).toEqual(['good', 'night', 'moon', END]);
    expect(tokenize("I like toast")).toEqual(['i', 'like', 'toast', END]);
  });

  it('counts which word came next', () => {
    expect(countAfter(model, ['brush', 'your'], 'teeth')).toBe(2);
    expect(countAfter(model, ['brush', 'your'], 'hair')).toBe(1);
    expect(countAfter(model, ['brush', 'your'], 'cloud')).toBe(0);
    expect(countAfter(model, ['happy'], 'birthday')).toBe(3);
  });

  it('uses two words of context when asked', () => {
    // After just "a" many words are possible; after "upon a" only "time".
    expect(followers(model, ['once', 'upon', 'a'], 1).length).toBeGreaterThan(3);
    expect(topGuesses(model, ['once', 'upon', 'a'], 3, 2)).toEqual([{ word: 'time', count: 4 }]);
  });

  it('puts the most common next word first', () => {
    const g = topGuesses(model, ['the']);
    expect(g).toHaveLength(3);
    expect(g[0].count).toBeGreaterThanOrEqual(g[1].count);
    expect(g[1].count).toBeGreaterThanOrEqual(g[2].count);
    expect(['dog', 'cat']).toContain(g[0].word);
  });

  it('guesses the words the World 7 lessons expect', () => {
    const top = (before: string[]) => topGuesses(model, before, 1, 2)[0].word;
    expect(top(['once', 'upon', 'a'])).toBe('time');
    expect(top(['brush', 'your'])).toBe('teeth');
    expect(top(['happy'])).toBe('birthday');
    expect(top(['good'])).toBe('night');
    expect(top(['peanut'])).toBe('butter');
  });

  it('never gets stuck: every word has a next word, and stories can start', () => {
    expect(topGuesses(model, []).length).toBe(3);
    for (const s of STORY_SENTENCES) {
      for (const w of tokenize(s)) if (w !== END) expect(followers(model, [w]).length, w).toBeGreaterThan(0);
    }
    expect(model.bi.has(START)).toBe(true);
  });

  it('says which words it looked at', () => {
    expect(contextUsed(model, ['once', 'upon', 'a'], 2)).toEqual(['upon', 'a']);
    expect(contextUsed(model, ['the', 'dog'], 1)).toEqual(['dog']);
    expect(contextUsed(model, ['purple', 'happy'], 2)).toEqual(['happy']);
    expect(contextUsed(model, [], 1)).toEqual([]);
  });

  it('shows where a guess came from', () => {
    const ex = examplesOf(model, ['dog'], 'ran');
    expect(ex).toEqual(['The dog ran to the park.']);
    expect(examplesOf(model, ['the'], 'cat', 1, 2)).toHaveLength(2);
  });

  it('writes stories back as sentences', () => {
    expect(storyText(['the', 'dog', 'ate', 'a', 'pizza', END])).toBe('The dog ate a pizza.');
    expect(storyText(['i', 'like', 'cake'])).toBe('I like cake');
    expect(storyText([])).toBe('');
  });
});
