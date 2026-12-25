<!-- Shown by capstone steps 2–5 when there's no saved project yet (e.g. a grown-up previewing). -->
<script lang="ts">
  import Button from '$lib/components/Button.svelte';
  import { saveProject, startProject } from '$lib/capstone/project.svelte';

  let { onstarted }: { onstarted: () => void } = $props();

  async function quickStart() {
    startProject('recycling');
    await saveProject();
    onstarted();
  }
</script>

<div class="cap-start card">
  <p><b>No project yet.</b> Projects start in lesson 1, "Pick a Problem".</p>
  <Button size="sm" onclick={quickStart} class="quick-start">Continue with the Bin Buddy project</Button>
</div>

<style>
  .cap-start {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 14px 18px;
  }
  .cap-start p {
    margin: 0;
  }

  /* Phones. */
  @media (max-width: 640px) {
    .cap-start {
      flex-wrap: wrap;
    }
  }
</style>
