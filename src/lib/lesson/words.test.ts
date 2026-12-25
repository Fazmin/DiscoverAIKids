import { describe, expect, it } from 'vitest';
import { splitWords } from './words';

const word = (term: string) => ({ id: term, term, emoji: null, text: `What ${term} means.` });
const found = (text: string, ...terms: string[]) => splitWords(text, terms.map(word)).filter((p) => p.word).map((p) => p.text);

describe('tappable words', () => {
  it('finds words whatever their capitals, and plurals', () => {
    expect(found('Pixels are dots. A model is a program.', 'Pixel', 'Model')).toEqual(['Pixels', 'model']);
  });
  it('marks only the first mention', () => {
    expect(found('AI is made by people. AI can be wrong.', 'AI')).toEqual(['AI']);
  });
  it('prefers the longer term and never matches inside another word', () => {
    expect(found('The training data was modelled again.', 'Data', 'Training data', 'Model', 'AI')).toEqual(['training data']);
  });
  it('gives back the whole text, unchanged', () => {
    const text = 'A k-NN model uses neighbours (its examples).';
    expect(splitWords(text, ['k-NN', 'Model', 'Example'].map(word)).map((p) => p.text).join('')).toBe(text);
    expect(splitWords(text, [])).toEqual([{ text }]);
  });
});
