// Stakeholder role-play (Lab 13): which parts of a plan answer whose main concern.
// A plan is one recommendation plus up to a few conditions. Kept separate from the
// component so the authored scenarios can be checked: every voice can be answered,
// and more than one different plan answers everyone (there is no single right answer).

export type Voice = { id: string; role: string; icon: string; says: string; concern: string };
export type Option = { text: string; icon?: string; helps?: string[]; conditions?: boolean };
export type Condition = { text: string; helps?: string[] };
export type Scenario = { stakeholders: Voice[]; options: Option[]; conditions: Condition[]; maxConditions?: number };

/** The parts of a plan (option first, then conditions) that answer one person's concern. */
export function answersFor(s: Scenario, id: string, option: number | null, chosen: number[]): string[] {
  const opt = option === null ? null : s.options[option];
  const out: string[] = [];
  if (opt?.helps?.includes(id)) out.push(opt.text);
  if (opt && opt.conditions !== false) for (const i of chosen) if (s.conditions[i]?.helps?.includes(id)) out.push(s.conditions[i].text);
  return out;
}

/** How many main concerns a plan answers. */
export const answeredCount = (s: Scenario, option: number | null, chosen: number[]) =>
  s.stakeholders.filter((v) => answersFor(s, v.id, option, chosen).length > 0).length;

function subsets(n: number, max: number): number[][] {
  const out: number[][] = [[]];
  for (let i = 0; i < n; i++) for (const s of [...out]) if (s.length < max) out.push([...s, i]);
  return out;
}

/** Every plan (option, smallest set of conditions) that answers everyone. */
export function plansAnsweringEveryone(s: Scenario): { option: number; conditions: number[] }[] {
  const max = s.maxConditions ?? 3;
  const out: { option: number; conditions: number[] }[] = [];
  s.options.forEach((o, i) => {
    const sets = o.conditions === false ? [[]] : subsets(s.conditions.length, max);
    const full = sets.filter((c) => answeredCount(s, i, c) === s.stakeholders.length);
    if (full.length) out.push({ option: i, conditions: full.reduce((a, b) => (b.length < a.length ? b : a)) });
  });
  return out;
}

/** The best any plan can do for each option, for checking that trade-offs exist. */
export function bestPerOption(s: Scenario): number[] {
  const max = s.maxConditions ?? 3;
  return s.options.map((o, i) =>
    Math.max(...(o.conditions === false ? [[]] : subsets(s.conditions.length, max)).map((c) => answeredCount(s, i, c))),
  );
}
