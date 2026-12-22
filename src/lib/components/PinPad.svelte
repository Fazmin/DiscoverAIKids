<script lang="ts">
  import Icon from './Icon.svelte';

  let { onsubmit, error = '', label = 'PIN' }: { onsubmit: (pin: string) => void; error?: string; label?: string } = $props();
  let pin = $state('');

  function press(d: string) {
    if (pin.length < 6) pin += d;
  }
  function back() {
    pin = pin.slice(0, -1);
  }
  function submit() {
    if (pin.length >= 4) {
      onsubmit(pin);
      pin = '';
    }
  }
  function key(e: KeyboardEvent) {
    if (/^\d$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') back();
    else if (e.key === 'Enter') submit();
  }
</script>

<svelte:window onkeydown={key} />

<div class="pad" role="group" aria-label={label}>
  <div class={['dots', { err: !!error }]} aria-live="polite">
    {#each Array(6) as _, i}<span class={{ on: i < pin.length, opt: i >= 4 }}></span>{/each}
    <span class="visually-hidden">{pin.length} digits entered</span>
  </div>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  <div class="keys">
    {#each ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as d}
      <button onclick={() => press(d)}>{d}</button>
    {/each}
    <button class="aux" onclick={back} aria-label="Delete"><Icon name="back" /></button>
    <button onclick={() => press('0')}>0</button>
    <button class="ok" onclick={submit} disabled={pin.length < 4} aria-label="OK"><Icon name="check" /></button>
  </div>
</div>

<style>
  .pad {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
  }
  .dots {
    display: flex;
    gap: 12px;
  }
  .dots span {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    border: 2px solid var(--ink-faint);
  }
  .dots span.opt {
    border-style: dashed;
    opacity: 0.6;
  }
  .dots span.on {
    background: var(--ink);
    border-color: var(--ink);
    opacity: 1;
  }
  .dots.err {
    animation: wiggle 0.45s ease;
  }
  .error {
    margin: 0;
    color: color-mix(in srgb, var(--rose) var(--text-keep), var(--text-mix));
    font-weight: 700;
  }
  .keys {
    display: grid;
    grid-template-columns: repeat(3, 72px);
    gap: 10px;
  }
  .keys button {
    height: 60px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    font-family: var(--font-heading);
    font-size: 24px;
    cursor: pointer;
    display: grid;
    place-items: center;
  }
  .keys button:hover:not(:disabled) {
    background: var(--surface-2);
  }
  .keys .ok {
    background: var(--primary);
    color: var(--primary-ink);
    border-color: var(--primary);
  }
  .keys .ok:disabled {
    opacity: 0.4;
  }
</style>
