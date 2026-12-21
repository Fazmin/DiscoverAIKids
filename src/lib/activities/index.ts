// Activity registry: lesson YAML names a component (`component: SortGame`), the
// lesson player looks it up here. A test checks every name used in content exists.

import type { Component } from 'svelte';
import ConfidenceZoom from './ConfidenceZoom.svelte';
import DownhillBall from './DownhillBall.svelte';
import FruitSorter from './FruitSorter.svelte';
import KnnPlayground from './KnnPlayground.svelte';
import SortGame from './SortGame.svelte';
import Timeline from './Timeline.svelte';
import type { ActivityProps } from './types';

export const activities: Record<string, Component<ActivityProps>> = {
  SortGame,
  FruitSorter,
  ConfidenceZoom,
  Timeline,
  KnnPlayground,
  DownhillBall,
};
