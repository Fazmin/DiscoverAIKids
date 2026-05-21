// The student's capstone project, shared by the five capstone activities and the
// poster page. Saved on this computer only (Rust `save_project`), after every change.

import { api } from '$lib/api';
import type { Example } from '$lib/sims/textclassifier';
import { session } from '$lib/state/session.svelte';
import { templateById, type Label, type Template } from './templates';

export type GroupScores = Record<string, number>;

export type CapstoneData = {
  v: 1;
  template: Template['id'];
  title: string;
  helps: string;
  why: string;
  labels: Label[];
  /** The training data: starter examples plus the student's own (`mine: true`). */
  examples: (Example & { mine?: boolean })[];
  results: null | { accuracy: number; perLabel: Record<string, number>; trainCount: number; testCount: number };
  fairness: null | { groups: [string, string]; challenge: Example[]; before: GroupScores | null; after: GroupScores | null };
  card: { use: string; notFor: string; limits: string; oversight: string };
};

export const project = $state({ data: null as CapstoneData | null, loaded: false, error: '' });

const pid = () => session.profile?.id ?? null;

export async function loadProject() {
  const id = pid();
  if (!id) return;
  try {
    const p = await api.getProject(id);
    project.data = p?.data?.v === 1 ? (p.data as CapstoneData) : null;
  } catch (e) {
    project.error = String(e);
  }
  project.loaded = true;
}

let timer: ReturnType<typeof setTimeout> | null = null;

/** Saves now (returns when done) or, with `soon`, shortly after the last change. */
export async function saveProject(soon = false) {
  const id = pid();
  const data = project.data;
  if (!id || !data) return;
  if (timer) clearTimeout(timer);
  if (soon) {
    timer = setTimeout(() => void saveProject(false), 400);
    return;
  }
  await api.saveProject(id, data.title, $state.snapshot(data) as unknown as Record<string, unknown>);
}

export function startProject(templateId: Template['id'], custom?: { labels: Label[]; title?: string }) {
  const t = templateById(templateId);
  project.data = {
    v: 1,
    template: t.id,
    title: custom?.title ?? t.title,
    helps: t.helps,
    why: '',
    labels: custom?.labels ?? t.labels,
    examples: t.starter.map((e) => ({ ...e })),
    results: null,
    fairness: t.id === 'custom' ? null : { groups: t.groups, challenge: t.challenge.map((e) => ({ ...e })), before: null, after: null },
    card: { use: t.pitch, notFor: '', limits: '', oversight: '' },
  };
}

export const labelNames = (d: CapstoneData) => d.labels.map((l) => l.name);
export const emojiOf = (d: CapstoneData, name: string) => d.labels.find((l) => l.name === name)?.emoji ?? '🏷️';
