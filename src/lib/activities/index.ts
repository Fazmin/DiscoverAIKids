// Activity registry: lesson YAML names a component (`component: SortGame`), the
// lesson player looks it up here. Every `.svelte` file directly in this folder is an
// activity, named after its file; shared pieces live in `parts/`. A test checks every
// name used in content exists.

import type { Component } from 'svelte';
import type { ActivityProps } from './types';

const files = import.meta.glob<{ default: Component<ActivityProps> }>('./*.svelte', { eager: true });

export const activities: Record<string, Component<ActivityProps>> = Object.fromEntries(
  Object.entries(files).map(([path, mod]) => [path.slice(2, -'.svelte'.length), mod.default]),
);
