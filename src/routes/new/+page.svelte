<!-- Creating an explorer: nickname → age band → (tier choice at 9–12) → Bit's colour. -->
<script lang="ts">
  import { LINES, voice } from '$lib/voice';
  import { goto } from '$lib/nav';
  import { api, errorText } from '$lib/api';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import SpeechBubble from '$lib/components/SpeechBubble.svelte';
  import ThemeToggle from '$lib/components/ThemeToggle.svelte';
  import { selectProfile } from '$lib/state/session.svelte';
  import { sfx } from '$lib/sound';

  const bands = [
    { id: '7-8', label: '7–8', tier: 1 },
    { id: '9-10', label: '9–10', tier: 1 },
    { id: '11-12', label: '11–12', tier: 2 },
    { id: '13-14', label: '13–14', tier: 2 },
  ];
  const colors = ['#5B5BD6', '#FF7A59', '#2BB673', '#3FB8E8', '#9B6BFF', '#FF6B8B', '#F59E0B', '#14B8A6'];

  let step = $state(0);
  let nickname = $state('');
  let band = $state<(typeof bands)[number] | null>(null);
  let tier = $state(1);
  let color = $state(colors[0]);
  let error = $state('');
  let saving = $state(false);

  // The tier choice is only offered on the 10/11 boundary.
  const flexible = $derived(band?.id === '9-10' || band?.id === '11-12');
  const steps = $derived(flexible ? ['name', 'age', 'tier', 'color'] : ['name', 'age', 'color']);
  const current = $derived(steps[step]);
  const bitLine = $derived(
    {
      name: "What should I call you? A nickname is perfect. No real names needed!",
      age: `Nice to meet you, ${nickname.trim() || 'friend'}! How old are you?`,
      tier: 'Which adventure sounds more fun? You can always change later with a grown-up.',
      color: 'Last thing: pick my colour!',
    }[current ?? 'name'],
  );

  $effect(() => {
    const spoken: Record<string, string> = { name: LINES.newName, age: LINES.newAge, tier: LINES.newTier, color: LINES.newColor };
    voice(spoken[current ?? 'name'] ?? LINES.newName);
  });

  function next() {
    error = '';
    if (current === 'name' && !nickname.trim()) {
      error = 'Type a nickname first.';
      return;
    }
    if (current === 'age' && !band) {
      error = 'Pick your age.';
      return;
    }
    sfx.pop();
    if (step < steps.length - 1) step += 1;
    else void create();
  }

  function chooseBand(b: (typeof bands)[number]) {
    band = b;
    tier = b.tier;
    sfx.pop();
  }

  async function create() {
    if (!band) return;
    saving = true;
    try {
      const p = await api.createProfile({ nickname, ageBand: band.id, tier, avatar: { color } });
      await selectProfile(p.id);
      sfx.fanfare();
      await goto('/home');
    } catch (e) {
      error = errorText(e);
      saving = false;
    }
  }
</script>

<main class="page wizard">
  <header class="top">
    <Button variant="ghost" href="/"><Icon name="back" /> Back</Button>
    <div class="progress" aria-hidden="true">
      {#each steps as _, i}<span class={{ on: i <= step }}></span>{/each}
    </div>
    <ThemeToggle />
  </header>

  <section class="stage">
    <div class="guide">
      <Bit size={220} color={color} mood={current === 'color' ? 'cheer' : 'talk'} upgraded={tier === 2} />
      {#key current}<SpeechBubble tail="top">{bitLine}</SpeechBubble>{/key}
    </div>

    <div class="panel card">
      {#if current === 'name'}
        <label for="nick" class="eyebrow">Your nickname</label>
        <!-- svelte-ignore a11y_autofocus -->
        <input
          id="nick"
          class="nick"
          bind:value={nickname}
          maxlength="20"
          autocomplete="off"
          spellcheck="false"
          placeholder="e.g. Star Coder"
          autofocus
          onkeydown={(e) => e.key === 'Enter' && next()}
        />
      {:else if current === 'age'}
        <p class="eyebrow">I am…</p>
        <div class="bands">
          {#each bands as b}
            <button class={['band', { sel: band?.id === b.id }]} onclick={() => chooseBand(b)} aria-pressed={band?.id === b.id}>
              <span class="num">{b.label}</span>
              <span class="yrs">years old</span>
            </button>
          {/each}
        </div>
      {:else if current === 'tier'}
        <div class="tiers">
          <button class={['tier', { sel: tier === 1 }]} onclick={() => (tier = 1)} aria-pressed={tier === 1}>
            <span class="emoji big">🏝️</span>
            <span class="t-name">Explorer</span>
            <span class="t-desc">Playful worlds with Bit, stories and games</span>
            {#if band?.tier === 1}<span class="chip rec">Recommended</span>{/if}
          </button>
          <button class={['tier', { sel: tier === 2 }]} onclick={() => (tier = 2)} aria-pressed={tier === 2}>
            <span class="emoji big">🧪</span>
            <span class="t-name">Innovator</span>
            <span class="t-desc">Labs, experiments and big ideas</span>
            {#if band?.tier === 2}<span class="chip rec">Recommended</span>{/if}
          </button>
        </div>
      {:else if current === 'color'}
        <p class="eyebrow">Bit's colour</p>
        <div class="colors">
          {#each colors as c}
            <button class={['swatch', { sel: color === c }]} style="--c: {c}" onclick={() => (color = c)} aria-label="Colour {c}" aria-pressed={color === c}></button>
          {/each}
        </div>
      {/if}

      {#if error}<p class="error" role="alert">{error}</p>{/if}

      <div class="actions">
        {#if step > 0}<Button variant="secondary" onclick={() => (step -= 1)}>Back</Button>{/if}
        <Button size="lg" onclick={next} disabled={saving}>{step === steps.length - 1 ? "Let's go!" : 'Next'} <Icon name="next" /></Button>
      </div>
    </div>
  </section>
</main>

<style>
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
  }
  .progress {
    display: flex;
    gap: 8px;
  }
  .progress span {
    width: 46px;
    height: 10px;
    border-radius: 9px;
    background: var(--line);
    transition: background var(--dur);
  }
  .progress span.on {
    background: var(--primary);
  }
  .stage {
    display: grid;
    grid-template-columns: 1fr 1.15fr;
    gap: 48px;
    align-items: center;
    margin-top: 6vh;
  }
  .guide {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 18px;
  }
  .guide :global(.bubble) {
    max-width: 380px;
    text-align: center;
  }
  .panel {
    padding: 40px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .nick {
    font-family: var(--font-display);
    font-size: var(--fs-h2);
    padding: 16px 22px;
    border-radius: var(--radius);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface-2);
    outline: none;
  }
  .nick:focus {
    border-color: var(--primary);
  }
  .bands {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 16px;
  }
  .band,
  .tier {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 22px 12px;
    border-radius: var(--radius);
    border: var(--w-line) solid var(--edge);
    background: var(--surface);
    cursor: pointer;
    transition:
      transform var(--dur-fast) var(--ease-spring),
      border-color var(--dur-fast);
  }
  .band:hover,
  .tier:hover {
    transform: translateY(-3px);
  }
  .band.sel,
  .tier.sel,
  .swatch.sel {
    border-color: var(--primary);
    box-shadow: 0 0 0 4px var(--primary-soft);
  }
  .num {
    font-family: var(--font-display);
    font-size: var(--fs-h2);
    font-weight: var(--display-weight);
  }
  .yrs {
    color: var(--ink-soft);
    font-size: var(--fs-small);
  }
  .tiers {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }
  .big {
    font-size: 54px;
    margin-bottom: 6px;
  }
  .t-name {
    font-family: var(--font-display);
    font-size: var(--fs-h3);
    font-weight: var(--display-weight);
  }
  .t-desc {
    color: var(--ink-soft);
    font-size: var(--fs-small);
    text-align: center;
  }
  .rec {
    margin-top: 8px;
    background: var(--mint-soft);
    color: var(--mint-ink);
  }
  :global([data-theme='dark']) .rec {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .colors {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 16px;
  }
  .swatch {
    aspect-ratio: 1;
    border-radius: 50%;
    border: 4px solid var(--surface);
    background: var(--c);
    box-shadow: var(--shadow-sm);
    cursor: pointer;
    transition: transform var(--dur-fast) var(--ease-spring);
  }
  .swatch:hover {
    transform: scale(1.08);
  }
  .error {
    color: color-mix(in srgb, var(--rose) var(--text-keep), var(--text-mix));
    font-weight: 700;
    margin: 0;
  }
  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
    margin-top: 12px;
  }

  /* iPad held upright: Bit above the questions, not beside them. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .stage {
      grid-template-columns: minmax(0, 1fr);
      gap: 24px;
      margin-top: 3vh;
    }
  }

  /* Phones. */
  @media (max-width: 640px) {
    .top {
      gap: 10px;
    }
    .progress span {
      width: 26px;
    }
    .panel {
      padding: 22px 18px;
    }
    .nick {
      width: 100%;
      min-width: 0;
      padding: 12px 16px;
    }
    .bands,
    .tiers {
      gap: 10px;
    }
    .colors {
      gap: 12px;
    }
  }
</style>
