// The course list comes from the app's own content, so the page can't go out of date.
import { readFileSync } from 'node:fs';
import type { Lesson } from '$lib/api/types';

type Module = { id: string; tier: number; number: number; title: string; subtitle: string; icon: string; color: string };

export function load() {
  const content = JSON.parse(readFileSync('../content-dist/content.json', 'utf8')) as { modules: Module[]; lessons: Lesson[] };
  const pick = (tier: number) =>
    content.modules
      .filter((m) => m.tier === tier)
      .sort((a, b) => a.number - b.number)
      .map(({ id, title, subtitle, icon, color }) => ({ id, title, subtitle, icon, color }));
  const activities = new Set(content.lessons.flatMap((l) => l.steps.flatMap((s) => (s.type === 'activity' ? [s.component] : []))));
  return {
    worlds: pick(1),
    labs: pick(2),
    lessons: content.lessons.length,
    activities: activities.size,
    site: process.env.SITE_URL ?? 'https://fazmin.github.io',
  };
}
