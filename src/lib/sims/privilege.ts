// Least Privilege (Lab 14): deciding which tools and data an agent gets for a task.
// Each permission is needed, fine either way, or unneeded and risky. A broad
// permission can cover a narrow one (a card with no limit can still buy a £15 book),
// which works but gives the agent more power than the task needs. Each task also has
// a "trick": text the agent might read that tries to make it misuse its access
// (prompt injection). With least privilege the trick has nothing to work with.

export type Role = 'need' | 'ok' | 'extra';

export type Perm = {
  id: string;
  label: string;
  icon: string;
  role: Role;
  /** Why it is needed, fine, or risky. */
  why: string;
  /** The id of a needed permission this broader one can stand in for. */
  covers?: string;
};

export type Task = {
  title: string;
  icon: string;
  goal: string;
  perms: Perm[];
  /** Hidden text the agent reads, and the permissions it would need to do harm. */
  trick?: { text: string; uses: string[]; harm: string };
};

export type Verdict = {
  /** Every needed permission is granted, or covered by a broader one. */
  works: boolean;
  /** Works, with nothing risky the task didn't need. */
  tight: boolean;
  missing: Perm[];
  extras: Perm[];
  /** Granted permissions the trick could misuse (empty = the trick fails). */
  exploited: Perm[];
};

export function evaluate(task: Task, granted: Iterable<string>): Verdict {
  const on = new Set(granted);
  const has = (id: string) => on.has(id) || task.perms.some((p) => p.covers === id && on.has(p.id));
  const missing = task.perms.filter((p) => p.role === 'need' && !has(p.id));
  const extras = task.perms.filter((p) => p.role === 'extra' && on.has(p.id));
  const exploited = task.trick ? task.perms.filter((p) => task.trick!.uses.includes(p.id) && on.has(p.id)) : [];
  const works = missing.length === 0;
  return { works, tight: works && extras.length === 0, missing, extras, exploited };
}

/** The smallest grant that does the job: exactly the needed permissions. */
export const leastPrivilege = (task: Task) => task.perms.filter((p) => p.role === 'need').map((p) => p.id);
