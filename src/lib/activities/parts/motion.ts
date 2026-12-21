// Timing helpers for activities that play something out step by step (Guide Bit,
// Sandwich Bot, Rover Rescue). With reduced motion the steps still happen one by one,
// just quickly, so the child can follow what went right or wrong.

/** True when the app's motion switch (or the operating system) asks for less movement. */
export function reducedMotion(): boolean {
  if (typeof document === 'undefined') return false;
  const m = document.documentElement.dataset.motion;
  if (m) return m === 'reduced';
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** A step delay: `ms` normally, much shorter with reduced motion. */
export const pace = (ms: number) => (reducedMotion() ? Math.min(ms, 90) : ms);

/**
 * Lets one run be cancelled by starting another (or by leaving the step).
 * `const run = runs.start(); … if (!(await run.wait(300))) return;`
 */
export function runner() {
  let current = 0;
  return {
    start() {
      const id = ++current;
      return {
        /** Waits, then says whether this run is still the current one. */
        wait: (ms: number) => new Promise<boolean>((done) => setTimeout(() => done(id === current), pace(ms))),
        get live() {
          return id === current;
        },
      };
    },
    /** Cancels whatever is running. */
    stop() {
      current += 1;
    },
  };
}
