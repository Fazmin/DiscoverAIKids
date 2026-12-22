// Applies a profile's look to the page: tier skin, light/dark, text size,
// easy-read font and motion. Everything is driven by data-* attributes on <html>.

import type { Profile, ThemePref } from '$lib/api/types';
import { setNarrationVoice } from '$lib/narration.svelte';

const GUEST_THEME_KEY = 'guest-theme';

let current: Profile | null = null;
let listening = false;

export const isTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export function guestTheme(): ThemePref {
  const t = localStorage.getItem(GUEST_THEME_KEY);
  return t === 'light' || t === 'dark' ? t : 'system';
}

export function setGuestTheme(theme: ThemePref) {
  localStorage.setItem(GUEST_THEME_KEY, theme);
  applyAppearance(current);
}

export function themePref(): ThemePref {
  return current?.theme ?? guestTheme();
}

export function isDark(): boolean {
  return document.documentElement.dataset.theme === 'dark';
}

function prefersDark() {
  return matchMedia('(prefers-color-scheme: dark)').matches;
}

export function applyAppearance(profile: Profile | null) {
  current = profile;
  const html = document.documentElement;
  const pref = themePref();
  const dark = pref === 'dark' || (pref === 'system' && prefersDark());

  html.dataset.tier = String(profile?.tier ?? 1);
  html.dataset.theme = dark ? 'dark' : 'light';
  html.dataset.text = profile?.settings.textSize ?? 'm';
  html.dataset.font = profile?.settings.easyRead ? 'easy' : 'default';
  const motion = profile?.settings.motion ?? 'system';
  const reduced = motion === 'reduced' || (motion === 'system' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  html.dataset.motion = reduced ? 'reduced' : 'full';
  setNarrationVoice(profile?.settings.voice ?? 'british');

  void syncWindowTheme(pref);
  void syncNativeChrome(dark);

  if (!listening) {
    listening = true;
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyAppearance(current));
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => applyAppearance(current));
  }
}

/** Keeps the native title bar in step with the page theme. */
async function syncWindowTheme(pref: ThemePref) {
  if (!isTauri()) return;
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    await getCurrentWindow().setTheme(pref === 'system' ? null : pref);
  } catch {
    /* older platforms without theme support */
  }
}

/** iPad: the strip behind the status bar, and the status bar's text, follow the page. */
async function syncNativeChrome(dark: boolean) {
  if (!isTauri()) return;
  const background = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  try {
    const { api } = await import('$lib/api');
    await api.setNativeAppearance(dark, background);
  } catch {
    /* only iPad has anything to change */
  }
}

/** Sets a module's accent colour for the page background washes. */
export function setAccent(color: string | null) {
  if (color) document.documentElement.style.setProperty('--accent', color);
  else document.documentElement.style.removeProperty('--accent');
}
