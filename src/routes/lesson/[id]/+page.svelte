<script lang="ts">
  import { page } from '$app/state';
  import { api, errorText } from '$lib/api';
  import type { LessonView } from '$lib/api/types';
  import Button from '$lib/components/Button.svelte';
  import LessonPlayer from '$lib/lesson/LessonPlayer.svelte';
  import { setAccent } from '$lib/state/appearance';
  import { requireProfile } from '$lib/state/guard.svelte';
  import { session } from '$lib/state/session.svelte';

  requireProfile();

  let view = $state<LessonView | null>(null);
  let error = $state('');

  // Depend on the profile id only, so theme or narration changes don't reload the lesson.
  const profileId = $derived(session.profile?.id);

  $effect(() => {
    const id = page.params.id;
    const pid = profileId;
    if (!id || !pid) return;
    view = null;
    api
      .getLesson(pid, id)
      .then((v) => {
        setAccent(v.moduleColor);
        // Development builds: ?step=N opens the lesson at that step (used by the accessibility audit).
        const step = import.meta.env.DEV ? Number(page.url.searchParams.get('step')) : NaN;
        view = Number.isInteger(step) && step >= 0 ? { ...v, resumeStep: step } : v;
      })
      .catch((e) => (error = errorText(e)));
  });
</script>

{#if error}
  <div class="page"><p>Couldn't open this lesson: {error}</p><Button href="/home">Back home</Button></div>
{:else if view}
  {#key view.lesson.id}
    <LessonPlayer {view} />
  {/key}
{/if}
