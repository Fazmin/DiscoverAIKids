<!--
  Build a Recommender (Lab 12): collaborative filtering on a ratings grid of 8 pretend
  viewers × 10 made-up shows (blank = hasn't watched).

  similar mode: pick a person to see how similar everyone else is (cosine similarity,
  −1 to +1, with how many shows they share). Dashed cells are predictions: tap one to see
  exactly which people's stars were averaged and how. Tap any cell to change a rating
  and watch similarities and predictions update.
  Goal: look at a second person, open a prediction, change a rating.

  objective mode: the same grid feeds a 4-show feed. A slider moves the objective from
  "time watched" (expected minutes) to "variety" (genres not yet in the feed). The two
  ends are saved side by side so the feeds can be compared.
  Goal: try both ends of the slider.

  props: { mode?: 'similar' | 'objective' }   // default 'similar'
  metrics (similar):   { usersViewed, explained, edits }
  metrics (objective): { timeMinutes, timeGenres, varietyMinutes, varietyGenres, edits }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Fit from '$lib/components/Fit.svelte';
  import { GENRES, RATINGS, SHOWS, USERS, buildFeed, cloneRatings, predict, similarities, sum, type Feed, type Ratings } from '$lib/sims/cf';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  let { props, tier, color, avatarColor, oncomplete }: ActivityProps = $props();
  // svelte-ignore state_referenced_locally
  const objectiveMode = props.mode === 'objective';

  const GENRE_VAR: Record<string, string> = { 'Sci-fi': 'var(--sky)', Mystery: 'var(--primary)', Nature: 'var(--mint)', Cooking: 'var(--sun)', Comedy: 'var(--coral)' };

  let ratings = $state<Ratings>(cloneRatings(RATINGS));
  let user = $state(0);
  let cell = $state<{ u: number; s: number } | null>(null);
  let variety = $state(0);
  let message = $state({
    mood: 'talk',
    text: objectiveMode
      ? `This feed has room for 4 shows. Slide the objective all the way to each end and compare what ${USERS[0]} would see.`
      : 'Pretend viewers rated pretend shows (blank = not watched). Dashed cells are the recommender’s guesses. Tap one to see how it worked it out.',
  });

  const sims = $derived(similarities(ratings, user));
  const preds = $derived(SHOWS.map((_, s) => (ratings[user][s] === null ? predict(ratings, user, s) : null)));
  const feed = $derived(buildFeed(ratings, user, variety));
  const chosen = $derived(cell ? (ratings[cell.u][cell.s] === null && cell.u === user ? predict(ratings, user, cell.s) : null) : null);

  // progress
  const viewed = new Set<number>([0]);
  let viewedCount = $state(1);
  let explained = $state(0);
  let edits = $state(0);
  let saved = $state<{ time: Feed | null; variety: Feed | null }>({ time: null, variety: null });
  let done = false;

  function check() {
    if (objectiveMode) {
      if (saved.time && saved.variety) {
        if (!done) {
          sfx.fanfare();
          message = {
            mood: 'cheer',
            text: `Same data, same predictions, different goal. Time watched: ${saved.time.minutes.toFixed(0)} min from ${saved.time.genres} genres. Variety: ${saved.variety.minutes.toFixed(0)} min from ${saved.variety.genres} genres. Which feed would you want?`,
          };
        }
        done = true;
        oncomplete({
          timeMinutes: Math.round(saved.time.minutes),
          timeGenres: saved.time.genres,
          varietyMinutes: Math.round(saved.variety.minutes),
          varietyGenres: saved.variety.genres,
          edits,
        });
      }
      return;
    }
    if (viewed.size >= 2 && explained >= 1 && edits >= 1) {
      if (!done) sfx.fanfare();
      done = true;
      oncomplete({ usersViewed: viewed.size, explained, edits });
    }
  }

  function pickUser(u: number) {
    user = u;
    cell = null;
    viewed.add(u);
    sfx.pop();
    const best = similarities(ratings, u)[0];
    message = {
      mood: 'talk',
      text: objectiveMode
        ? `Now the feed is for ${USERS[u]}.`
        : `${USERS[u]} is most similar to ${USERS[best.user]} (${best.sim.toFixed(2)}, from ${best.shared} shared show${best.shared === 1 ? '' : 's'}).${best.shared <= 2 ? ' That’s not much evidence!' : ''}`,
    };
    viewedCount = viewed.size;
    check();
  }

  function pickCell(u: number, s: number) {
    cell = { u, s };
    sfx.pop();
    if (u === user && ratings[u][s] === null) {
      const p = predict(ratings, u, s);
      if (p) {
        explained += 1;
        const who = p.parts.map((x) => USERS[x.user]).join(' and ');
        message = { mood: 'think', text: `${who} ${p.parts.length > 1 ? 'are' : 'is'} most like ${USERS[u]} and watched ${SHOWS[s].title}, so their stars count, weighted by how similar they are.` };
      } else {
        message = { mood: 'think', text: `Nobody similar to ${USERS[u]} has rated ${SHOWS[s].title}, so there is nothing to go on. That’s the cold-start problem.` };
      }
    } else {
      message = { mood: 'talk', text: `Change ${USERS[u]}'s rating for ${SHOWS[s].title} and watch the similarity bars and dashed predictions move.` };
    }
    check();
  }

  function setRating(v: number | null) {
    if (!cell) return;
    const { u, s } = cell;
    const before = predict(ratings, user, s)?.value ?? null;
    const next = cloneRatings(ratings);
    next[u][s] = v;
    ratings = next;
    edits += 1;
    sfx.chime();
    if (u !== user) {
      const after = predict(next, user, s)?.value ?? null;
      const changed = before !== null && after !== null && Math.abs(after - before) > 0.005;
      message = {
        mood: 'cheer',
        text: changed
          ? `${USERS[user]}'s prediction for ${SHOWS[s].title} moved from ${before!.toFixed(1)} to ${after!.toFixed(1)} stars.`
          : `Saved. If ${USERS[u]} isn't one of ${USERS[user]}'s closest matches for this show, ${USERS[user]}'s predictions won't move. Check the bars.`,
      };
    } else {
      message = { mood: 'cheer', text: `${USERS[user]}'s ratings changed, so everyone's similarity to ${USERS[user]}, and all the dashed predictions, were recalculated.` };
    }
    check();
  }

  function slide(e: Event) {
    variety = Number((e.currentTarget as HTMLInputElement).value);
    if (variety <= 0.05) saved = { ...saved, time: feed };
    if (variety >= 0.95) saved = { ...saved, variety: feed };
    check();
  }

  const stars = (v: number) => v.toFixed(1);
  const simWidth = (v: number) => `${Math.abs(v) * 50}%`;
</script>

<div class={['rec2', { objective: objectiveMode }]} style="--c: {color}" data-user={user}>
  <div class="card grid-card">
    <Fit>
      <div class="grid" role="group" aria-label="Ratings grid">
        <div class="corner" role="presentation"></div>
        {#each SHOWS as show, s}
          <div class="head" title="{show.title} · {show.genre} · {show.minutes} min" style="--g: {GENRE_VAR[show.genre]}">
            <span class="emoji">{show.emoji}</span>
            <span class="title">{show.title}</span>
          </div>
        {/each}
        {#each USERS as name, u}
          <button class={['who', { on: u === user }]} data-user={u} aria-pressed={u === user} onclick={() => pickUser(u)}>{name}</button>
          {#each SHOWS as show, s}
            {const v = $derived(ratings[u][s])}
            {const p = $derived(u === user && v === null ? preds[s] : null)}
            <button
              class={['cell', { mine: u === user, pred: p, empty: v === null && !p, sel: cell?.u === u && cell?.s === s }]}
              data-u={u}
              data-s={s}
              aria-label="{name}, {show.title}: {v !== null ? `${v} stars` : p ? `predicted ${stars(p.value)} stars` : 'not watched'}"
              onclick={() => pickCell(u, s)}
            >
              {#if v !== null}<span class="mono">{v}</span>{:else if p}<span class="mono">{stars(p.value)}</span>{:else if u === user}<span class="mono q">?</span>{/if}
            </button>
          {/each}
        {/each}
      </div>
    </Fit>
    <div class="genres">
      <span class="g"><i class="dash"></i>predicted for {USERS[user]}</span>
      {#each GENRES as g}<span class="g" style="--g: {GENRE_VAR[g]}"><i></i>{g}</span>{/each}
    </div>
  </div>

  <div class="side">
    {#if !objectiveMode}
      <div class="card panel">
        <p class="eyebrow">How similar is everyone to {USERS[user]}?</p>
        <div class="bars">
          {#each sims as x}
            <div class={['bar-row', { top3: x.sim > 0 && sims.filter((y) => y.sim > 0).indexOf(x) < 3 }]}>
              <span class="nm">{USERS[x.user]}</span>
              <span class="track">
                <span class="zero"></span>
                <span class={['fill', { neg: x.sim < 0 }]} style="width: {simWidth(x.sim)}"></span>
              </span>
              <span class="mono val">{x.sim >= 0 ? '+' : '−'}{Math.abs(x.sim).toFixed(2)}</span>
              <span class="mono shared">{x.shared} shared</span>
            </div>
          {/each}
          <div class="axis mono" aria-hidden="true"><span>−1 opposite</span><span>0</span><span>+1 same taste</span></div>
        </div>
      </div>
      <div class="card panel detail">
        {#if !cell}
          <p class="hint">Tap a dashed cell in {USERS[user]}'s row to see how it was predicted, or any cell to change a rating.</p>
        {:else}
          <p class="eyebrow">{USERS[cell.u]} · {SHOWS[cell.s].emoji} {SHOWS[cell.s].title}</p>
          {#if chosen}
            <div class="why">
              {#each chosen.parts as part}
                <span>{USERS[part.user]} <span class="mono">(similarity {part.sim.toFixed(2)})</span> gave it <b class="mono">{part.rating}★</b></span>
              {/each}
              <span class="sum mono">{sum(chosen)}★</span>
            </div>
          {:else if cell.u === user && ratings[cell.u][cell.s] === null}
            <p class="hint">No similar person has rated it: no prediction.</p>
          {/if}
          <div class="rate" role="group" aria-label="Set {USERS[cell.u]}'s rating">
            {#each [1, 2, 3, 4, 5] as v}
              <button class={['star', { on: ratings[cell.u][cell.s] === v }]} data-stars={v} onclick={() => setRating(v)}>{v}★</button>
            {/each}
            <button class="star clear" onclick={() => setRating(null)} disabled={ratings[cell.u][cell.s] === null}>Blank</button>
          </div>
        {/if}
        <ul class="todo">
          <li class={{ ok: viewedCount >= 2 }}>{viewedCount >= 2 ? '✓' : '○'} Pick another person</li>
          <li class={{ ok: explained >= 1 }}>{explained >= 1 ? '✓' : '○'} Open a prediction</li>
          <li class={{ ok: edits >= 1 }}>{edits >= 1 ? '✓' : '○'} Change a rating</li>
        </ul>
      </div>
    {:else}
      <div class="card panel">
        <label class="objective">
          <span class="eyebrow">Objective for {USERS[user]}'s feed</span>
          <input class="variety" type="range" min="0" max="1" step="0.05" value={variety} oninput={slide} aria-label="Objective: time watched to variety" />
          <span class="ends"><span>⏱ Time watched</span><span class="mono">{Math.round((1 - variety) * 100)} : {Math.round(variety * 100)}</span><span>🌈 Variety</span></span>
        </label>
        <ol class="feed">
          {#each feed.items as it, i}
            <li style="--g: {GENRE_VAR[SHOWS[it.show].genre]}">
              <span class="mono rank">{i + 1}</span>
              <span class="emoji">{SHOWS[it.show].emoji}</span>
              <span class="t">{SHOWS[it.show].title}</span>
              <span class="gchip">{SHOWS[it.show].genre}</span>
              <span class="mono">{stars(it.stars)}★</span>
              <span class="mono">{it.minutes.toFixed(0)} min</span>
            </li>
          {/each}
          {#if !feed.items.length}<li class="hint">No predictions to show for {USERS[user]}.</li>{/if}
        </ol>
        <div class="stats">
          <div><b class="mono">{feed.minutes.toFixed(0)} min</b><span>expected watch time</span></div>
          <div><b class="mono">{feed.genres} / {GENRES.length}</b><span>genres</span></div>
          <div><b class="mono">{feed.avgStars.toFixed(1)}★</b><span>avg predicted stars</span></div>
        </div>
        <div class="compare">
          {#each [['time', '⏱ Time-watched feed'], ['variety', '🌈 Variety feed']] as [k, label]}
            {const f = $derived(saved[k as 'time' | 'variety'])}
            <div class={['saved', k, { empty: !f }]}>
              <span class="lab">{label}</span>
              {#if f}<span class="mono">{f.minutes.toFixed(0)} min · {f.genres} genres · {f.avgStars.toFixed(1)}★</span>{:else}<span class="hint">slide to this end</span>{/if}
            </div>
          {/each}
        </div>
      </div>
    {/if}
    <div class="say" aria-live="polite">
      <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      <p>{message.text}</p>
    </div>
  </div>
</div>

<style>
  .rec2 {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }
  .grid-card {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .eyebrow {
    margin: 0;
  }
  .grid {
    display: grid;
    grid-template-columns: 64px repeat(10, 46px);
    grid-template-rows: 100px;
    grid-auto-rows: 44px;
    gap: 2px;
  }
  .head {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-end;
    gap: 4px;
    padding-bottom: 4px;
    border-bottom: 4px solid var(--g);
  }
  .head .emoji {
    font-size: 18px;
  }
  .head .title {
    writing-mode: vertical-rl;
    transform: rotate(180deg);
    font-size: 12px;
    line-height: 1.1;
    color: var(--ink-soft);
    white-space: nowrap;
  }
  .who {
    min-height: 44px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius-sm);
    background: var(--surface);
    font-weight: 600;
    font-size: var(--fs-small);
    cursor: pointer;
    text-align: left;
    padding: 0 8px;
  }
  .who.on {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
  }
  .cell {
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: 8px;
    background: var(--surface-2);
    cursor: pointer;
    font-size: var(--fs-small);
    padding: 0;
    min-height: 44px;
  }
  .cell.mine {
    background: color-mix(in srgb, var(--primary) 12%, var(--surface));
    border-color: color-mix(in srgb, var(--primary) 40%, var(--line));
  }
  .cell.empty {
    background: var(--surface);
  }
  .cell.pred {
    border: 2px dashed var(--c);
    background: color-mix(in srgb, var(--c) 10%, var(--surface));
    font-style: italic;
  }
  .cell .q {
    color: var(--ink-faint);
  }
  .cell.sel {
    outline: 3px solid var(--primary);
    outline-offset: 1px;
  }
  .genres {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .g {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .g i {
    width: 12px;
    height: 12px;
    border-radius: 3px;
    background: var(--g);
  }
  .g i.dash {
    background: none;
    border: 2px dashed var(--c);
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
  }
  .panel {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .bars {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .bar-row {
    display: grid;
    grid-template-columns: 52px 1fr 52px 70px;
    align-items: center;
    gap: 8px;
    font-size: var(--fs-small);
  }
  .bar-row.top3 .nm {
    font-weight: 700;
  }
  .track {
    position: relative;
    height: 14px;
    border-radius: 7px;
    background: var(--surface-2);
  }
  .zero {
    position: absolute;
    left: 50%;
    top: -3px;
    bottom: -3px;
    width: 2px;
    background: var(--ink-faint);
  }
  .fill {
    position: absolute;
    left: 50%;
    top: 0;
    bottom: 0;
    border-radius: 0 7px 7px 0;
    background: var(--mint);
  }
  .fill.neg {
    left: auto;
    right: 50%;
    border-radius: 7px 0 0 7px;
    background: var(--coral);
  }
  .val {
    text-align: right;
  }
  .shared {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .axis {
    display: flex;
    justify-content: space-between;
    margin: 2px 130px 0 60px;
    font-size: 11px;
    color: var(--ink-faint);
  }
  .detail .hint,
  .hint {
    margin: 0;
    color: var(--ink-soft);
    font-size: var(--fs-small);
  }
  .why {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: var(--fs-small);
  }
  .why .sum {
    margin-top: 2px;
    padding: 4px 8px;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    font-size: var(--fs-tiny);
  }
  .rate {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .star {
    min-width: 46px;
    min-height: 44px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    cursor: pointer;
    font-family: var(--font-mono);
  }
  .star.on {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
  }
  .star.clear {
    font-family: var(--font-body);
    padding: 0 10px;
  }
  .star:disabled {
    opacity: 0.5;
    cursor: default;
  }
  .todo {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .todo .ok {
    color: var(--ink);
    font-weight: 700;
  }
  .objective {
    display: grid;
    gap: 2px;
  }
  .variety {
    width: 100%;
    height: 44px;
    margin: -5px 0;
    accent-color: var(--c);
  }
  .ends {
    display: flex;
    justify-content: space-between;
    font-size: var(--fs-small);
  }
  .feed {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .feed li {
    display: grid;
    grid-template-columns: 18px 24px 1fr auto 46px 60px;
    align-items: center;
    gap: 8px;
    padding: 6px 10px;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    border-left: 5px solid var(--g);
    font-size: var(--fs-small);
  }
  .rank {
    color: var(--ink-faint);
  }
  .t {
    font-weight: 600;
  }
  .gchip {
    font-size: var(--fs-tiny);
    padding: 0 8px;
    border-radius: var(--radius-pill);
    background: color-mix(in srgb, var(--g) 25%, var(--surface));
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
  }
  .stats div {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 6px 4px;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
  }
  .stats b {
    font-size: var(--fs-body);
  }
  .stats span {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .compare {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }
  .saved {
    display: flex;
    flex-direction: column;
    padding: 6px 10px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    font-size: var(--fs-tiny);
  }
  .saved .lab {
    font-weight: 700;
  }
  .saved.empty {
    border-style: dashed;
  }
  .say {
    display: flex;
    gap: 10px;
    align-items: flex-start;
  }
  .say p {
    margin: 0;
    font-size: var(--fs-small);
    line-height: 1.4;
  }

  /* iPad held upright: the ratings above the controls. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .rec2 {
      grid-template-columns: minmax(0, 1fr);
    }
    .rec2 > :first-child {
      justify-self: center;
    }
  }
</style>
