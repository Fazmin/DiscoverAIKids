<!--
  One artificial neuron with two inputs. Sliders set the two weights and the bias;
  the neuron adds weight × input plus bias and applies a step or sigmoid activation,
  and the output updates live. Challenges: make it behave like AND or OR (or NAND),
  and discover that XOR is impossible for one neuron, because it can only draw one
  straight line through the input space.

  props: {
    challenges: ('and' | 'or' | 'nand' | 'xor')[]   // in order; default ['and', 'or']
    activation?: 'step' | 'sigmoid' | 'choose'       // default 'choose' (a toggle)
  }
  Goal: every challenge except XOR solved (4/4 rows), and, if XOR is offered, its
  "Is it impossible?" explanation opened.
  metrics: { solved, xorBest, xorTries, sigmoidUsed }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Fit from '$lib/components/Fit.svelte';
  import { GATES, RANGE, ROWS, boundary, decide, output, rowsRight, sigmoid, snap, weightedSum, type Activation, type Gate } from '$lib/sims/neuron';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const challenges: Gate[] = props.challenges ?? ['and', 'or'];
  // svelte-ignore state_referenced_locally
  const actMode: 'step' | 'sigmoid' | 'choose' = props.activation ?? 'choose';

  let w1 = $state(0.5);
  let w2 = $state(-0.5);
  let b = $state(0);
  let act = $state<Activation>(actMode === 'sigmoid' ? 'sigmoid' : 'step');
  let x1 = $state(1);
  let x2 = $state(0);
  let gate = $state<Gate>(challenges[0]);
  let solved = $state(new Set<Gate>());
  let explained = $state(false);
  let xorBest = 0;
  let xorTries = $state(0);
  let sigmoidUsed = 0;
  let message = $state({ mood: 'talk', text: `Challenge: make the neuron act like ${GATES[challenges[0]].name}. ${GATES[challenges[0]].text}` });

  const n = $derived({ w1, w2, b });
  const z = $derived(weightedSum(n, x1, x2));
  const out = $derived(output(n, x1, x2, act));
  const rows = $derived(ROWS.map(([a, c], i) => ({ a, c, target: GATES[gate].targets[i], got: decide(n, a, c, act), raw: output(n, a, c, act) })));
  const right = $derived(rowsRight(n, gate, act));
  const line = $derived(boundary(n, -0.5, 1.5));
  const mustDo = challenges.filter((g) => g !== 'xor');

  const f1 = (v: number) => (Math.abs(v) < 0.05 ? '0.0' : v.toFixed(1).replace('-', '−'));
  const signed = (v: number) => (v < 0 ? `(${f1(v)})` : f1(v));
  const outText = (v: number) => (act === 'step' ? String(v) : v.toFixed(2));

  // Input-space plot: [-0.5, 1.5]² onto a 170 px square.
  const P = 170;
  const pp = (v: number) => ((v + 0.5) / 2) * P;
  const firingSide = $derived.by(() => {
    // Polygon of the plot square where the weighted sum is above 0.
    const sq = [
      [-0.5, -0.5],
      [1.5, -0.5],
      [1.5, 1.5],
      [-0.5, 1.5],
    ];
    const s = (p: number[]) => weightedSum(n, p[0], p[1]);
    const outPts: number[][] = [];
    for (let i = 0; i < 4; i++) {
      const a = sq[i];
      const c = sq[(i + 1) % 4];
      const sa = s(a);
      const sc = s(c);
      if (sa > 0) outPts.push(a);
      if (sa > 0 !== sc > 0) {
        const t = sa / (sa - sc);
        outPts.push([a[0] + t * (c[0] - a[0]), a[1] + t * (c[1] - a[1])]);
      }
    }
    return outPts.length ? 'M' + outPts.map((p) => `${pp(p[0]).toFixed(1)} ${(P - pp(p[1])).toFixed(1)}`).join(' L') + ' Z' : '';
  });

  // Activation graph: z from -6 to 6.
  const AG = { w: 104, h: 64 };
  const ax = (zz: number) => ((zz + 6) / 12) * AG.w;
  const ay = (v: number) => AG.h - 6 - v * (AG.h - 12);
  const curve = $derived(
    act === 'step'
      ? `M 0 ${ay(0)} H ${ax(0)} V ${ay(1)} H ${AG.w}`
      : Array.from({ length: 41 }, (_, i) => {
          const zz = -6 + (12 * i) / 40;
          return `${i ? 'L' : 'M'} ${ax(zz).toFixed(1)} ${ay(sigmoid(zz)).toFixed(1)}`;
        }).join(' '),
  );

  let reported: Record<string, number> | null = null;
  function report() {
    const goal = mustDo.every((g) => solved.has(g)) && (!challenges.includes('xor') || explained);
    if (!goal && !reported) return;
    const m = { solved: solved.size, xorBest, xorTries, sigmoidUsed };
    if (!reported) {
      sfx.fanfare();
      reported = m;
      oncomplete(m);
      return;
    }
    if (m.solved > reported.solved || m.xorTries >= reported.xorTries + 10 || m.sigmoidUsed > reported.sigmoidUsed) {
      reported = m;
      oncomplete(m);
    }
  }

  function changed() {
    w1 = snap(w1);
    w2 = snap(w2);
    b = snap(b);
    const r = rowsRight({ w1, w2, b }, gate, act);
    if (gate === 'xor') {
      xorTries += 1;
      xorBest = Math.max(xorBest, r);
      if (r === 3 && !explained && xorTries > 3) message = { mood: 'think', text: '3 of 4 rows right… but fixing the last row breaks another one. Is XOR even possible?' };
    } else if (r === 4 && !solved.has(gate)) {
      solved = new Set([...solved, gate]);
      sfx.chime();
      const nextGate = challenges.find((g) => !solved.has(g) && g !== gate);
      message = {
        mood: 'cheer',
        text: `That's ${GATES[gate].name}! Weights ${f1(w1)} and ${f1(w2)} with bias ${f1(b)}.${nextGate ? ` Next: ${GATES[nextGate].name}.` : ''}`,
      };
    }
    report();
  }

  function pickGate(g: Gate) {
    gate = g;
    sfx.pop();
    message = {
      mood: 'talk',
      text: g === 'xor' ? `XOR: ${GATES.xor.text} Try to find weights that get all 4 rows right.` : `${GATES[g].name}: ${GATES[g].text}`,
    };
    report();
  }

  function setAct(a: Activation) {
    act = a;
    if (a === 'sigmoid') sigmoidUsed = 1;
    sfx.pop();
    message =
      a === 'sigmoid'
        ? { mood: 'talk', text: 'Sigmoid gives a smooth answer between 0 and 1 instead of a hard jump. Above 0.5 counts as 1.' }
        : { mood: 'talk', text: 'Step: the neuron fires (1) only when the total is above 0.' };
    changed();
  }

  function explain() {
    explained = true;
    sfx.chime();
    message = { mood: 'cheer', text: 'Right: it can’t be done. One neuron draws one straight line, and no line splits XOR’s corners. Networks with a hidden layer can.' };
    report();
  }

  function setRow(a: number, c: number) {
    x1 = a;
    x2 = c;
    sfx.pop();
  }

  const W = 580;
  const H = 228;
  const IN = [
    { y: 58, label: 'x₁' },
    { y: 168, label: 'x₂' },
  ];
  const NX = 300;
  const NY = 112;
  const NR = 54;
</script>

<div class="nl" data-gate={gate}>
  <div class="card neuron">
    <Fit>
      <div class="diagram" style="width: {W}px; height: {H}px">
        <svg viewBox="0 0 {W} {H}" aria-hidden="true">
          {#each [w1, w2] as w, i (i)}
            <line x1="112" y1={IN[i].y} x2={NX - NR} y2={NY + (i ? 18 : -18)} class={['wire', w >= 0 ? 'pos' : 'neg']} style="stroke-width: {1.5 + Math.abs(w) * 3}" />
            <text x="168" y={i ? 190 : 46} class="wlabel" text-anchor="middle">w{i ? '₂' : '₁'} = {f1(w)}</text>
          {/each}
          <line x1={NX} y1={H - 30} x2={NX} y2={NY + NR} class={['wire', b >= 0 ? 'pos' : 'neg']} style="stroke-width: {1.5 + Math.abs(b) * 2}" />
          <line x1={NX + NR} y1={NY} x2="392" y2={NY} class="wire plain" />
          <line x1="500" y1={NY} x2="520" y2={NY} class="wire plain" />
          <circle cx={NX} cy={NY} r={NR} class={['cell', { firing: out >= 0.5 }]} />
          <text x={NX} y={NY - 14} text-anchor="middle" class="sigma">Σ + bias</text>
          <text x={NX} y={NY + 14} text-anchor="middle" class="zval">{z.toFixed(2).replace('-', '−')}</text>
          <g transform="translate(394 {NY - AG.h / 2})">
            <rect width={AG.w} height={AG.h} rx="8" class="agbox" />
            <line x1={ax(0)} y1="4" x2={ax(0)} y2={AG.h - 4} class="agaxis" />
            <path d={curve} class="agcurve" />
            <circle cx={ax(Math.max(-6, Math.min(6, z)))} cy={ay(act === 'step' ? (z > 0 ? 1 : 0) : sigmoid(z))} r="5" class="agdot" />
            <text x={AG.w / 2} y={AG.h + 14} text-anchor="middle" class="aglabel">{act === 'step' ? 'step' : 'sigmoid'}</text>
          </g>
        </svg>
        {#each IN as inp, i (i)}
          {const v = $derived(i ? x2 : x1)}
          <button class={['inp', { one: v === 1 }]} style="top: {inp.y - 26}px" aria-pressed={v === 1} aria-label="x{i ? '₂' : '₁'} = {v}. Input {i + 1}: tap to switch." onclick={() => (i ? setRow(x1, 1 - x2) : setRow(1 - x1, x2))}>
            {inp.label} = <b class="mono">{v}</b>
          </button>
        {/each}
        <span class="biaslabel mono" style="left: {NX - 46}px; top: {H - 30}px">bias = {f1(b)}</span>
        <div class="outbox" style="top: {NY - 30}px">
          <span class="eyebrow">output</span>
          <b class="mono">{outText(out)}</b>
        </div>
      </div>
    </Fit>
    <p class="sum mono" aria-live="polite">{f1(w1)}×{x1} + {f1(w2)}×{x2} + {signed(b)} = {z.toFixed(2)} → {act} → {outText(out)}</p>

    <div class="sliders">
      <label><span>Weight 1 <b class="mono">{f1(w1)}</b></span><input type="range" class="s-w1" min={RANGE.w[0]} max={RANGE.w[1]} step={RANGE.step} bind:value={w1} oninput={changed} /></label>
      <label><span>Weight 2 <b class="mono">{f1(w2)}</b></span><input type="range" class="s-w2" min={RANGE.w[0]} max={RANGE.w[1]} step={RANGE.step} bind:value={w2} oninput={changed} /></label>
      <label><span>Bias <b class="mono">{f1(b)}</b></span><input type="range" class="s-b" min={RANGE.b[0]} max={RANGE.b[1]} step={RANGE.step} bind:value={b} oninput={changed} /></label>
      {#if actMode === 'choose'}
        <div class="acts" role="radiogroup" aria-label="Activation">
          <span>Activation</span>
          <button class={['act', { on: act === 'step' }]} role="radio" aria-checked={act === 'step'} onclick={() => setAct('step')}>Step</button>
          <button class={['act', { on: act === 'sigmoid' }]} role="radio" aria-checked={act === 'sigmoid'} onclick={() => setAct('sigmoid')}>Sigmoid</button>
        </div>
      {/if}
    </div>
  </div>

  <div class="side">
    <div class="card panel">
      <div class="gates" role="radiogroup" aria-label="Challenges">
        {#each challenges as g (g)}
          <button class={['gate', { on: gate === g, done: solved.has(g) || (g === 'xor' && explained) }]} data-gate={g} role="radio" aria-checked={gate === g} onclick={() => pickGate(g)}>
            {GATES[g].name}{#if solved.has(g) || (g === 'xor' && explained)}<span aria-label="done">&nbsp;✓</span>{/if}
          </button>
        {/each}
      </div>
      <p class="gtext">{GATES[gate].text}</p>
      <div class="split">
        <table class="tt">
          <thead><tr><th scope="col">x₁</th><th scope="col">x₂</th><th scope="col">want</th><th scope="col">got</th><th><span class="visually-hidden">right?</span></th></tr></thead>
          <tbody>
            {#each rows as r, i (i)}
              <tr class={[r.got === r.target ? 'ok' : 'bad', { cur: r.a === x1 && r.c === x2 }]}>
                <td class="mono">{r.a}</td>
                <td class="mono">{r.c}</td>
                <td class="mono">{r.target}</td>
                <td class="mono">{act === 'step' ? r.got : r.raw.toFixed(2)}</td>
                <td>{r.got === r.target ? '✓' : '✗'}</td>
              </tr>
            {/each}
          </tbody>
        </table>
        <svg class="space" viewBox="-22 -6 {P + 28} {P + 28}" role="img" aria-label="Input space: the four input pairs and the neuron's dividing line">
          <rect x="0" y="0" width={P} height={P} class="spacebg" />
          {#if firingSide}<path d={firingSide} class="fire" />{/if}
          {#if line}<line x1={pp(line[0])} y1={P - pp(line[1])} x2={pp(line[2])} y2={P - pp(line[3])} class="dline" />{/if}
          {#each rows as r, i (i)}
            <circle cx={pp(r.a)} cy={P - pp(r.c)} r="9" class={['dot', r.target ? 'want1' : 'want0']} />
          {/each}
          <text x={P / 2} y={P + 18} text-anchor="middle" class="axl">x₁ →</text>
          <text x="-10" y={P / 2} text-anchor="middle" class="axl" transform="rotate(-90 -10 {P / 2})">x₂ →</text>
        </svg>
      </div>
      <p class="score"><b class="mono">{right}/4</b> rows right <span class="key"><span class="k1"></span> want 1 <span class="k0"></span> want 0 <span class="kf"></span> fires</span></p>
      {#if gate === 'xor'}
        <button class={['why', { on: explained }]} onclick={explain}>{explained ? 'Why it’s impossible' : 'Is it impossible?'}</button>
        {#if explained}
          <p class="explain">The neuron fires on one side of a straight line. XOR needs (0,1) and (1,0) on one side and (0,0) and (1,1) on the other: no single line does that.</p>
        {/if}
      {/if}
    </div>
  </div>

  <div class="say">
    <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
    {#key message.text}<p class="say-text" aria-live="polite">{message.text}</p>{/key}
  </div>
</div>

<style>
  .nl {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 12px 14px;
    align-items: start;
  }
  .neuron {
    padding: 10px 14px 12px;
  }
  .diagram {
    position: relative;
  }
  .diagram svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .wire {
    stroke-linecap: round;
  }
  .wire.pos {
    stroke: var(--mint);
  }
  .wire.neg {
    stroke: var(--rose);
  }
  .wire.plain {
    stroke: var(--ink-soft);
    stroke-width: 2.5;
  }
  .wlabel {
    font-family: var(--font-mono);
    font-size: 13px;
    fill: var(--ink);
    paint-order: stroke;
    stroke: var(--surface);
    stroke-width: 5px;
  }
  .cell {
    fill: var(--surface-2);
    stroke: var(--accent);
    stroke-width: 3;
  }
  .cell.firing {
    fill: color-mix(in srgb, var(--accent) 30%, var(--surface));
  }
  .sigma {
    font-size: 13px;
    fill: var(--ink-soft);
  }
  .zval {
    font-family: var(--font-mono);
    font-size: 20px;
    font-weight: 700;
    fill: var(--ink);
  }
  .agbox {
    fill: var(--surface-2);
    stroke: var(--line);
  }
  .agaxis {
    stroke: var(--line);
    stroke-dasharray: 3 3;
  }
  .agcurve {
    fill: none;
    stroke: var(--primary);
    stroke-width: 2.5;
  }
  .agdot {
    fill: var(--coral);
    stroke: var(--surface);
    stroke-width: 2;
  }
  .aglabel {
    font-family: var(--font-mono);
    font-size: 11px;
    fill: var(--ink-soft);
  }
  .inp {
    position: absolute;
    left: 0;
    width: 112px;
    min-height: 52px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-small);
    cursor: pointer;
  }
  .inp.one {
    border-color: var(--accent);
    background: color-mix(in srgb, var(--accent) 16%, var(--surface));
  }
  .biaslabel {
    position: absolute;
    font-size: 13px;
    padding: 2px 8px;
    border-radius: 6px;
    background: var(--surface-2);
    border: var(--w-thin) solid var(--edge-quiet);
  }
  .outbox {
    position: absolute;
    right: 0;
    width: 64px;
    height: 60px;
    border-radius: var(--radius-sm);
    border: 2px solid var(--accent);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }
  .outbox .eyebrow {
    margin: 0;
    font-size: 10px;
  }
  .outbox b {
    font-size: 20px;
  }
  .sum {
    margin: 6px 0 8px;
    font-size: 13px;
    color: var(--ink-soft);
    text-align: center;
  }
  .sliders {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px 18px;
  }
  .sliders label {
    display: grid;
    gap: 0;
    font-size: var(--fs-tiny);
  }
  .sliders input {
    width: 100%;
    height: 32px;
    accent-color: var(--primary);
  }
  .acts {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: var(--fs-tiny);
  }
  .act,
  .gate,
  .why {
    min-height: 44px;
    padding: 0 12px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-small);
    cursor: pointer;
  }
  .act.on,
  .gate.on {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
  }
  .gate.done:not(.on) {
    border-color: var(--mint);
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .panel {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .gates {
    display: flex;
    gap: 6px;
  }
  .gate {
    flex: 1;
    font-weight: 700;
    font-family: var(--font-mono);
  }
  .gtext {
    margin: 0;
    font-size: var(--fs-small);
  }
  .split {
    display: flex;
    gap: 8px;
    align-items: center;
  }
  .tt {
    border-collapse: collapse;
    font-size: var(--fs-small);
  }
  .tt th {
    font-size: 11px;
    color: var(--ink-soft);
    font-weight: 600;
    padding: 2px 6px;
  }
  .tt td {
    padding: 4px 6px;
    text-align: center;
    border-top: 2px solid var(--edge-soft);
  }
  .tt tr.ok td:last-child {
    color: var(--mint-ink);
    font-weight: 700;
  }
  :global([data-theme='dark']) .tt tr.ok td:last-child {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .tt tr.bad td {
    background: var(--rose-soft);
  }
  .tt tr.cur td:first-child {
    box-shadow: inset 4px 0 0 var(--primary);
  }
  .space {
    width: 170px;
    height: 170px;
    flex: none;
  }
  .spacebg {
    fill: var(--surface-2);
    stroke: var(--line);
  }
  .fire {
    fill: color-mix(in srgb, var(--accent) 26%, transparent);
  }
  .dline {
    stroke: var(--ink);
    stroke-width: 2.5;
  }
  .dot {
    stroke-width: 3;
  }
  .dot.want1 {
    fill: var(--ink);
    stroke: var(--ink);
  }
  .dot.want0 {
    fill: var(--surface);
    stroke: var(--ink);
  }
  .axl {
    font-family: var(--font-mono);
    font-size: 12px;
    fill: var(--ink-soft);
  }
  .score {
    margin: 0;
    font-size: var(--fs-small);
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .key {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
    color: var(--ink-soft);
  }
  .key span {
    width: 11px;
    height: 11px;
    border-radius: 50%;
    border: 2px solid var(--ink);
    margin-left: 6px;
  }
  .key .k1 {
    background: var(--ink);
  }
  .key .kf {
    border-radius: 2px;
    border: none;
    background: color-mix(in srgb, var(--accent) 40%, transparent);
  }
  .why {
    font-weight: 700;
    border-color: var(--accent);
  }
  .explain {
    margin: 0;
    font-size: var(--fs-tiny);
    line-height: 1.4;
  }
  .say {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 6px 14px 6px 6px;
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--shadow-sm);
    border: var(--w-thin) solid var(--edge-quiet);
  }
  .say-text {
    margin: 0;
    font-size: var(--fs-small);
    animation: fade-up var(--dur) var(--ease-out) both;
  }

  /* iPad held upright: the neuron above the controls. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .nl {
      grid-template-columns: minmax(0, 1fr);
    }
    .nl > :first-child {
      justify-self: center;
    }
  }
</style>
