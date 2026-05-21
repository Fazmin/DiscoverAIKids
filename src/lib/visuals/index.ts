// Concept illustrations, referenced from lesson YAML as `visual: <key>`, where the
// key is the file name of a `.svelte` file in this folder (`visual: PixelGrid` →
// PixelGrid.svelte). Concepts without a visual show their emoji instead.

import type { Component } from 'svelte';

export type VisualProps = { tier: number; color: string };

const files = import.meta.glob<{ default: Component<VisualProps> }>('./*.svelte', { eager: true });

export const visuals: Record<string, Component<VisualProps>> = Object.fromEntries(
  Object.entries(files).map(([path, mod]) => [path.slice(2, -'.svelte'.length), mod.default]),
);
