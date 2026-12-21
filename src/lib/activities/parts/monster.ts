// Parts for Mix-a-Monster (World 8): pretend "patterns Bit learned from lots of
// pictures". Each part says which pictures it came from, so kids see that new
// creations are mixed from things people made or photographed.

export type Part = { id: string; label: string; emoji: string; from: string };

export const HEADS: Part[] = [
  { id: 'cat', label: 'Cat ears', emoji: '🐱', from: 'cat pictures' },
  { id: 'bug', label: 'Bug feelers', emoji: '🐞', from: 'bug pictures' },
  { id: 'dragon', label: 'Dragon horns', emoji: '🐉', from: 'dragon drawings' },
  { id: 'owl', label: 'Owl eyes', emoji: '🦉', from: 'owl pictures' },
];

export const BODIES: Part[] = [
  { id: 'fluffy', label: 'Fluffy', emoji: '🐑', from: 'sheep pictures' },
  { id: 'shell', label: 'Shell', emoji: '🐢', from: 'turtle pictures' },
  { id: 'stripes', label: 'Stripes', emoji: '🐯', from: 'tiger pictures' },
  { id: 'spots', label: 'Spots', emoji: '🐆', from: 'leopard pictures' },
];

export const LEGS: Part[] = [
  { id: 'duck', label: 'Duck feet', emoji: '🦆', from: 'duck pictures' },
  { id: 'ant', label: 'Ant legs', emoji: '🐜', from: 'ant pictures' },
  { id: 'wheels', label: 'Wheels', emoji: '🚗', from: 'car pictures' },
  { id: 'tentacles', label: 'Tentacles', emoji: '🐙', from: 'octopus pictures' },
];

/** Colours use the app's palette tokens, so they look right in light and dark. */
export const COLORS: (Part & { css: string })[] = [
  { id: 'purple', label: 'Purple', emoji: '🟣', from: '', css: 'var(--primary)' },
  { id: 'green', label: 'Green', emoji: '🟢', from: '', css: 'var(--mint)' },
  { id: 'orange', label: 'Orange', emoji: '🟠', from: '', css: 'var(--coral)' },
  { id: 'blue', label: 'Blue', emoji: '🔵', from: '', css: 'var(--sky)' },
  { id: 'yellow', label: 'Yellow', emoji: '🟡', from: '', css: 'var(--sun)' },
  { id: 'pink', label: 'Pink', emoji: '🌸', from: '', css: 'var(--rose)' },
];

export const NAMES = ['Zibble', 'Captain Fluff', 'Wobblebop', 'Sir Noodle', 'Pickles', 'Bloop'];

export const colorCss = (id: string | null | undefined) => COLORS.find((c) => c.id === id)?.css ?? 'var(--surface-2)';
