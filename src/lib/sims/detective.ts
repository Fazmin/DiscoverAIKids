// "Real or Fake?" (World 11): pretend photos, drawn in code (parts/DetectiveScene),
// each with places to look closer. Some places are clues that a picture was made or
// changed with AI; the rest look fine. A picture with no clues is a real one, so
// children learn that not every picture is fake. Coordinates use the scenes'
// 400 × 280 viewBox.

export type Spot = {
  id: string;
  x: number;
  y: number;
  r: number;
  /** What the spot is, for screen readers ("the cat's legs"). */
  label: string;
  clue: boolean;
  /** Bit's line when the child looks here. */
  say: string;
};

export type Scene = {
  id: string;
  title: string;
  spots: Spot[];
  /** Bit's line once the child has decided correctly. */
  right: string;
};

export type Verdict = 'real' | 'fake';

export const VIEW = { w: 400, h: 280 };

export const SCENES: Scene[] = [
  {
    id: 'cat',
    title: 'A cat at home',
    right: 'Yes, it’s fake! Real cats have four legs. This picture was made with AI.',
    spots: [
      { id: 'legs', x: 205, y: 222, r: 46, label: "the cat's legs", clue: true, say: 'Six legs! Real cats have four legs.' },
      { id: 'clock', x: 310, y: 62, r: 36, label: 'the clock', clue: true, say: 'The clock has squiggles, not numbers!' },
      { id: 'face', x: 268, y: 160, r: 30, label: "the cat's face", clue: false, say: 'The cat’s face looks okay.' },
      { id: 'window', x: 95, y: 74, r: 40, label: 'the window', clue: false, say: 'The window looks okay.' },
      { id: 'bowl', x: 78, y: 243, r: 30, label: 'the food bowl', clue: false, say: 'The food bowl looks okay.' },
    ],
  },
  {
    id: 'park',
    title: 'A dog in the park',
    right: 'Yes! This is a real photo. Not every picture is fake!',
    spots: [
      { id: 'dog', x: 165, y: 208, r: 42, label: 'the dog', clue: false, say: 'Four legs and one tail. The dog looks right!' },
      { id: 'sign', x: 60, y: 145, r: 34, label: 'the sign', clue: false, say: 'The sign says PARK. The letters look right.' },
      { id: 'shadow', x: 350, y: 204, r: 34, label: "the tree's shadow", clue: false, say: 'The shadows point away from the sun. That looks right!' },
      { id: 'sun', x: 55, y: 48, r: 30, label: 'the sun', clue: false, say: 'The sun looks okay.' },
    ],
  },
  {
    id: 'street',
    title: 'A bakery street',
    right: 'Yes, it’s fake! Melted letters and a wrong-way shadow are clues.',
    spots: [
      { id: 'sign', x: 110, y: 76, r: 40, label: 'the shop sign', clue: true, say: 'The letters are melted and mixed up!' },
      { id: 'shadow', x: 336, y: 224, r: 32, label: "the person's shadow", clue: true, say: 'This shadow points toward the sun! Shadows point away from it.' },
      { id: 'lamp', x: 243, y: 125, r: 34, label: 'the lamp', clue: false, say: 'The lamp looks okay. Its shadow points away from the sun.' },
      { id: 'person', x: 305, y: 158, r: 32, label: 'the person', clue: false, say: 'The person looks okay.' },
      { id: 'door', x: 152, y: 176, r: 32, label: 'the door', clue: false, say: 'The door looks okay.' },
    ],
  },
  {
    id: 'kitchen',
    title: 'Fruit in the kitchen',
    right: 'Yes! This is a real photo. Every part looks right.',
    spots: [
      { id: 'clock', x: 300, y: 60, r: 36, label: 'the clock', clue: false, say: 'The clock has all its numbers. That looks right!' },
      { id: 'fruit', x: 200, y: 146, r: 40, label: 'the fruit bowl', clue: false, say: 'The fruit looks right.' },
      { id: 'window', x: 91, y: 70, r: 38, label: 'the window', clue: false, say: 'The window looks okay.' },
      { id: 'cup', x: 110, y: 156, r: 28, label: 'the cup', clue: false, say: 'One cup with one handle. That looks right!' },
    ],
  },
  {
    id: 'hand',
    title: 'Waving hello',
    right: 'Yes, it’s fake! Real hands have five fingers. AI can mix up hands.',
    spots: [
      { id: 'fingers', x: 203, y: 118, r: 56, label: "the hand's fingers", clue: true, say: 'Count the fingers: seven! Real hands have five.' },
      { id: 'balloon', x: 60, y: 80, r: 32, label: 'the balloon', clue: false, say: 'The balloon looks okay.' },
      { id: 'cupcake', x: 330, y: 212, r: 34, label: 'the cupcake', clue: false, say: 'The cupcake looks okay.' },
      { id: 'sleeve', x: 202, y: 246, r: 30, label: 'the sleeve', clue: false, say: 'The sleeve looks okay.' },
    ],
  },
];

export const sceneById = (id: string) => SCENES.find((s) => s.id === id);

export const isFake = (scene: Scene) => scene.spots.some((s) => s.clue);
export const truth = (scene: Scene): Verdict => (isFake(scene) ? 'fake' : 'real');
export const clueCount = (scene: Scene) => scene.spots.filter((s) => s.clue).length;
