<script lang="ts">
  import type { Snippet } from 'svelte';
  let { open, onclose, label, children }: { open: boolean; onclose?: () => void; label: string; children: Snippet } = $props();

  let dialog: HTMLDialogElement | undefined = $state();

  $effect(() => {
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  });
</script>

<dialog bind:this={dialog} aria-label={label} onclose={() => onclose?.()} oncancel={(e) => { if (!onclose) e.preventDefault(); }}>
  {#if open}
    <div class="panel">{@render children()}</div>
  {/if}
</dialog>

<style>
  dialog {
    border: none;
    padding: 0;
    background: transparent;
    max-width: min(560px, 92vw);
    overflow: visible;
  }
  dialog::backdrop {
    background: rgb(15 18 38 / 0.45);
    backdrop-filter: blur(3px);
  }
  .panel {
    background: var(--surface);
    color: var(--ink);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-lg);
    padding: 36px 40px;
    text-align: center;
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
</style>
