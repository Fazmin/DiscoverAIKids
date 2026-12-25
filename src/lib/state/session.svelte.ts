// Who is learning right now, plus device settings. The chosen profile survives
// page reloads (sessionStorage) but not app restarts: kids pick themselves each time.

import { keepProgress } from '$backend';
import { api } from '$lib/api';
import type { AppSettings, Profile, ProfilePatch } from '$lib/api/types';
import { setSoundEnabled } from '$lib/sound';
import { applyAppearance } from './appearance';

const KEY = 'profile-id';

export const session = $state({
  profile: null as Profile | null,
  settings: null as AppSettings | null,
  ready: false,
  /** The app couldn't open its data (on the web: the download was cut off). */
  failed: false,
});

function apply() {
  applyAppearance(session.profile);
  setSoundEnabled(session.profile?.settings.sound ?? true);
}

export async function initSession() {
  try {
    session.settings = await api.getAppSettings();
    session.failed = false;
  } catch (e) {
    console.error(e);
    session.failed = true;
    return;
  }
  const saved = sessionStorage.getItem(KEY);
  if (saved) {
    try {
      session.profile = await api.getProfile(Number(saved));
    } catch {
      sessionStorage.removeItem(KEY);
    }
  }
  apply();
  session.ready = true;
}

export async function selectProfile(id: number) {
  session.profile = await api.getProfile(id);
  sessionStorage.setItem(KEY, String(id));
  void keepProgress();
  apply();
}

export function leaveProfile() {
  session.profile = null;
  sessionStorage.removeItem(KEY);
  apply();
}

export async function patchProfile(patch: ProfilePatch) {
  if (!session.profile) return;
  session.profile = await api.updateProfile(session.profile.id, patch);
  apply();
}

export async function refreshProfile() {
  if (!session.profile) return;
  session.profile = await api.getProfile(session.profile.id);
  apply();
}

export async function refreshSettings() {
  session.settings = await api.getAppSettings();
}

export const pointsName = (tier: number) => (tier === 1 ? 'Sparks' : 'XP');
