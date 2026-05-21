// Concept illustrations, referenced from lesson YAML as `visual: <key>`.
// Concepts without a visual show their emoji instead.

import type { Component } from 'svelte';

export const visuals: Record<string, Component<{ tier: number; color: string }>> = {};
