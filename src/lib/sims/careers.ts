// Lab 16 helpers. "Career Quest": each choice on a day-in-the-life card points to the
// role whose everyday work it most resembles; the tally reveals which roles match a
// student's interests (there are no wrong choices). "Skill Map": interests suggest
// skills to grow and roles to explore.

export type QuestChoice = { text: string; role: string };
export type QuestCard = { scene: string; emoji?: string; choices: QuestChoice[] };

export type Interest = { id: string; text: string; emoji?: string; skills: string[]; roles: string[] };
export type Skill = { id: string; text: string; emoji?: string; why?: string; steps: string[] };

/** Points per role from the choice picked on each card (`picks[i]` is a choice index, or null). */
export function tally(cards: QuestCard[], picks: (number | null)[], roleIds: string[]): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(roleIds.map((id) => [id, 0]));
  cards.forEach((c, i) => {
    const p = picks[i];
    if (p === null || p === undefined) return;
    const role = c.choices[p]?.role;
    if (role && role in out) out[role] += 1;
  });
  return out;
}

/**
 * Roles ranked by points (only roles with at least one point), most first. Ties go to
 * the role the student picked first, so the order always reflects their own choices.
 */
export function rankRoles(cards: QuestCard[], picks: (number | null)[], roleIds: string[]): { id: string; points: number }[] {
  const points = tally(cards, picks, roleIds);
  const firstSeen = new Map<string, number>();
  picks.forEach((p, i) => {
    const role = p === null || p === undefined ? undefined : cards[i]?.choices[p]?.role;
    if (role && !firstSeen.has(role)) firstSeen.set(role, i);
  });
  return roleIds
    .filter((id) => points[id] > 0)
    .map((id) => ({ id, points: points[id] }))
    .sort((a, b) => b.points - a.points || (firstSeen.get(a.id) ?? 99) - (firstSeen.get(b.id) ?? 99));
}

/** Skills suggested by the chosen interests, plus one suggested for everyone. */
export function suggestedSkills(interests: Interest[], chosen: string[], everyone?: string): Set<string> {
  const out = new Set<string>();
  for (const i of interests) if (chosen.includes(i.id)) i.skills.forEach((s) => out.add(s));
  if (everyone) out.add(everyone);
  return out;
}

/** Roles to explore for the chosen interests, without repeats, in the order the interests were chosen. */
export function rolesFor(interests: Interest[], chosen: string[]): string[] {
  const out: string[] = [];
  for (const id of chosen) {
    const i = interests.find((x) => x.id === id);
    for (const r of i?.roles ?? []) if (!out.includes(r)) out.push(r);
  }
  return out;
}
