// Queues what a child earned so the celebration layer can show it, one thing at a time.

import type { BadgeView, CosmeticView, RankView, Rewards } from '$lib/api/types';
import { pointsName } from './session.svelte';

type Moment =
  | { kind: 'badge'; badge: BadgeView }
  | { kind: 'rank'; rank: RankView }
  | { kind: 'unlock'; items: CosmeticView[] };

let nextId = 1;

export const celebration = $state({
  toasts: [] as { id: number; text: string }[],
  queue: [] as Moment[],
  totalXp: null as number | null,
});

export function toast(text: string) {
  const id = nextId++;
  celebration.toasts.push({ id, text });
  setTimeout(() => {
    celebration.toasts = celebration.toasts.filter((t) => t.id !== id);
  }, 2200);
}

export function celebrate(rewards: Rewards | null | undefined, tier: number) {
  if (!rewards) return;
  celebration.totalXp = rewards.totalXp;
  if (rewards.xpGained > 0) toast(`+${rewards.xpGained} ${pointsName(tier)}`);
  for (const badge of rewards.newBadges) celebration.queue.push({ kind: 'badge', badge });
  if (rewards.rankUp) celebration.queue.push({ kind: 'rank', rank: rewards.rankUp });
  // Everything unlocked at once shares one moment.
  if (rewards.newUnlocks.length) celebration.queue.push({ kind: 'unlock', items: rewards.newUnlocks });
}

export function dismissMoment() {
  celebration.queue.shift();
}
