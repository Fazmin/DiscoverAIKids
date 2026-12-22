// Activity registry: lesson YAML names a component (`component: SortGame`), the
// lesson player looks it up here. Every `.svelte` file directly in this folder is an
// activity, named after its file; shared pieces live in `parts/`. A test checks every
// name used in content exists.
//
// Each activity is its own chunk, loaded when a lesson reaches it, so opening a lesson
// doesn't parse all sixty of them.

import type { Component } from 'svelte';
import type { ActivityProps } from './types';

type Loader = () => Promise<{ default: Component<ActivityProps> }>;

const files = import.meta.glob<{ default: Component<ActivityProps> }>('./*.svelte');
const loaders: Record<string, Loader> = Object.fromEntries(
  Object.entries(files).map(([path, load]) => [path.slice(2, -'.svelte'.length), load]),
);

/** Every activity name content can use. */
export const activityNames: ReadonlySet<string> = new Set(Object.keys(loaders));

const loaded = new Map<string, Promise<Component<ActivityProps>>>();

/** Loads an activity's component (once); undefined for an unknown name. */
export function loadActivity(name: string): Promise<Component<ActivityProps>> | undefined {
  const load = loaders[name];
  if (!load) return undefined;
  let p = loaded.get(name);
  if (!p) {
    p = load().then((m) => m.default);
    loaded.set(name, p);
  }
  return p;
}
