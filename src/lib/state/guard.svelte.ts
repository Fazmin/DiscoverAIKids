import { goto } from '$app/navigation';
import { session } from './session.svelte';

/** Sends the page back to the profile picker when nobody is signed in. Call during component init. */
export function requireProfile() {
  $effect(() => {
    if (session.ready && !session.profile) void goto('/');
  });
}
