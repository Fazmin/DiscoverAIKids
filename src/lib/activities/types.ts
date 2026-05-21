/** Every activity component receives these props from the lesson player. */
export type ActivityProps = {
  /** Authored in the lesson YAML (`props:`); each activity documents its own shape. */
  props: Record<string, any>;
  tier: number;
  /** The module's accent colour. */
  color: string;
  /** The child's Bit colour. */
  avatarColor: string;
  /**
   * Call when the activity's goal is reached (it unlocks "Next"). May be called again
   * later with better metrics; only numbers are allowed.
   */
  oncomplete: (metrics: Record<string, number>) => void;
};

/** Deterministic random numbers, so a lesson looks the same each time it is opened. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffled<T>(items: T[], rand: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
