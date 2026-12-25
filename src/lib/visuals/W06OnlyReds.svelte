<!-- World 6: why Bit missed the green apple. Add green ones to its examples and it gets it. -->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import { sfx } from '$lib/sound';
  import Figure from './parts/Figure.svelte';
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  let fixed = $state(false);
  const seen = $derived(fixed ? ['🍎', '🍏', '🍎', '🍏'] : ['🍎', '🍎', '🍎', '🍎']);
  const note = $derived(fixed ? 'Now Bit knows: apples can be red or green.' : 'Every apple Bit saw was red. What if Bit sees green ones too?');
</script>

<Figure {tier} {color} {note} label="What Bit saw, and what Bit thinks">
  <p class="cap">Bit saw these apples:</p>
  <div class="row" role="img" aria-label={fixed ? 'Red and green apples' : 'Only red apples'}>
    {#each seen as a, i (i + a)}<span class="emoji apple">{a}</span>{/each}
  </div>
  <p class="cap">Then a new fruit came:</p>
  <div class="test">
    <span class="emoji big">🍏</span>
    <Bit size={96} {color} mood={fixed ? 'cheer' : 'think'} />
    <p class={['guess', { good: fixed }]}>{fixed ? 'It’s an apple!' : 'Not red. So… not an apple?'}</p>
  </div>
  {#snippet controls()}
    <button class="main" type="button" onclick={() => ((fixed = !fixed), sfx.pop())}>{fixed ? 'Only red apples' : 'Add green apples'}</button>
  {/snippet}
</Figure>

<style>
  .cap {
    margin: 0 0 6px;
    font-weight: 700;
    font-size: 17px;
  }
  .row {
    display: flex;
    justify-content: space-around;
    margin-bottom: 12px;
    padding: 6px;
    border-radius: 14px;
    background: var(--surface-2);
  }
  .apple {
    font-size: 44px;
    line-height: 1.2;
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .test {
    display: grid;
    grid-template-columns: auto auto minmax(0, 1fr);
    align-items: center;
    gap: 10px;
  }
  .big {
    font-size: 54px;
    line-height: 1.2;
  }
  .guess {
    margin: 0;
    padding: 10px 12px;
    border-radius: 16px;
    background: var(--rose-soft);
    font-family: var(--font-speech);
    font-weight: 700;
    font-size: 18px;
    text-align: center;
  }
  .guess.good {
    background: var(--mint-soft);
  }
</style>
