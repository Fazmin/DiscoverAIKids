/**
 * Sandwich Bot (World 2): a very literal robot runs a list of steps exactly as given.
 * A step can need other steps to have happened first; if they haven't, the robot does
 * something silly (the step's `oops` line) and stops, so the child can fix the order.
 */

export type RecipeStep = {
  id: string;
  text: string;
  emoji?: string;
  /** Steps that must already be done, e.g. "open the jar" before "spread the jam". */
  needs?: string[];
  /**
   * What the robot does if a needed step hasn't happened yet: one line, or a line for
   * each missing step (keyed by its id).
   */
  oops?: string | Record<string, string>;
  /** What the robot says when the step works. */
  done?: string;
};

export type RecipeRun = {
  /** Ids of the steps that worked, in the order they ran. */
  done: string[];
  /** done: every step worked · oops: a step ran too early · short: no oops, but steps are missing. */
  status: 'done' | 'oops' | 'short';
  /** The position in `order` that went wrong (order.length if nothing did). */
  failAt: number;
  /** For oops: the needed steps that hadn't happened. For short: the steps never used. */
  missing: string[];
};

export function runRecipe(steps: RecipeStep[], order: string[]): RecipeRun {
  const byId = new Map(steps.map((s) => [s.id, s]));
  const done: string[] = [];
  for (let i = 0; i < order.length; i++) {
    const step = byId.get(order[i]);
    if (!step) continue;
    const missing = (step.needs ?? []).filter((n) => !done.includes(n));
    if (missing.length) return { done, status: 'oops', failAt: i, missing };
    if (!done.includes(step.id)) done.push(step.id);
  }
  const missing = steps.filter((s) => !done.includes(s.id)).map((s) => s.id);
  return { done, status: missing.length ? 'short' : 'done', failAt: order.length, missing };
}

/** The silly thing the robot says when `step` runs before the steps in `missing`. */
export function oopsLine(step: RecipeStep, missing: string[]): string {
  const o = step.oops;
  if (typeof o === 'string' && o.trim()) return o;
  if (o && typeof o === 'object') {
    const line = missing.map((m) => o[m]).find(Boolean) ?? Object.values(o)[0];
    if (line) return line;
  }
  return `I can't ${step.text.toLowerCase()} yet. Something has to happen first!`;
}
