<!--
  Comic backdrops: one drawn place per World and Lab, in inked tints of the module's
  colour. Put it inside a .panel-art, behind everything else. Decorative.
-->
<script module lang="ts">
  export type SceneName =
    | 'town' | 'workshop' | 'pixels' | 'sound' | 'orchard' | 'storm' | 'clouds' | 'studio'
    | 'space' | 'theatre' | 'castle' | 'future' | 'peaks' | 'network' | 'arcade' | 'road';

  const SCENES: Record<string, SceneName> = {
    't1-w01': 'town', 't1-w02': 'workshop', 't1-w03': 'pixels', 't1-w04': 'sound',
    't1-w05': 'orchard', 't1-w06': 'storm', 't1-w07': 'clouds', 't1-w08': 'studio',
    't1-w09': 'space', 't1-w10': 'theatre', 't1-w11': 'castle', 't1-w12': 'future',
    't2-l01': 'town', 't2-l02': 'orchard', 't2-l03': 'pixels', 't2-l04': 'peaks',
    't2-l05': 'network', 't2-l06': 'pixels', 't2-l07': 'sound', 't2-l08': 'clouds',
    't2-l09': 'studio', 't2-l10': 'arcade', 't2-l11': 'road', 't2-l12': 'theatre',
    't2-l13': 'castle', 't2-l14': 'workshop', 't2-l15': 'space', 't2-l16': 'future', 't2-cap': 'space',
  };
  export const sceneFor = (moduleId: string): SceneName => SCENES[moduleId] ?? 'town';
</script>

<script lang="ts">
  let { name }: { name: SceneName } = $props();

  const W = 1200;
  const seq = (n: number) => Array.from({ length: n }, (_, i) => i);

  // Rows of houses: [x, width, height, roof]
  const houses = [[40, 110, 150, 1], [165, 90, 210, 0], [270, 120, 130, 1], [470, 100, 190, 0], [590, 130, 140, 1], [745, 90, 230, 0], [850, 120, 150, 1], [1000, 100, 200, 0], [1115, 90, 140, 1]];
  // Stepped, pixel-art hills.
  const steps = [2, 3, 5, 6, 6, 4, 3, 2, 3, 4, 6, 7, 8, 7, 5, 4, 3, 3, 4, 5, 6, 5, 4, 2, 2];
  const bars = [60, 120, 190, 90, 150, 240, 170, 80, 130, 210, 260, 180, 100, 70, 160, 230, 140, 90, 200, 150, 80, 120, 60];
  const trees = [[90, 330, 1], [260, 350, 0.8], [880, 345, 0.85], [1040, 325, 1.05], [1160, 350, 0.75]];
  const nodes = [[90, 90], [90, 230], [90, 370], [330, 60], [330, 180], [330, 300], [330, 420], [600, 120], [600, 260], [600, 400], [870, 60], [870, 180], [870, 300], [870, 420], [1110, 160], [1110, 320]];
  const links = nodes.flatMap(([x, y]) => nodes.filter(([a]) => a > x && a - x < 300).map(([a, b]) => [x, y, a, b]));
</script>

<svg class="scene" viewBox="0 0 {W} 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  {#if name === 'town'}
    <g class="far flat">{#each houses as [x, w, h]}<rect x={x - 50} y={430 - h * 1.35} width={w} height={h * 1.35} />{/each}</g>
    {#each houses as [x, w, h, roof]}
      <rect {x} y={440 - h} width={w} height={h} class={roof ? 'pale ln' : 'mid ln'} />
      {#if roof}<path d="M{x - 12} {442 - h}L{x + w / 2} {380 - h}L{x + w + 12} {442 - h}Z" class="deep ln" />{:else}<path d="M{x + w / 2} {440 - h}v-34" class="ln" /><circle cx={x + w / 2} cy={402 - h} r="7" class="hot ln" />{/if}
      {#each seq(Math.floor((h - 50) / 46)) as r}{#each [0.2, 0.6] as c}<rect x={x + w * c} y={460 - h + r * 46} width={w * 0.22} height="26" class={(r + x) % 3 ? 'sun ln2' : 'white ln2'} />{/each}{/each}
    {/each}
    <path d="M0 436H{W}V520H0Z" class="ground ln" /><path d="M40 478h70M200 478h70M360 478h70M520 478h70M680 478h70M840 478h70M1000 478h70" class="mark" />
  {:else if name === 'workshop'}
    {#each [[150, 190, 92, 12], [300, 90, 56, 9], [905, 150, 78, 10], [1060, 270, 104, 13]] as [x, y, r, n]}
      <g transform="translate({x} {y})"><g class="far ln">{#each seq(n) as k}<rect x={-r * 0.14} y={-r * 1.2} width={r * 0.28} height={r * 0.4} transform="rotate({(k * 360) / n})" />{/each}<circle {r} /></g><circle r={r * 0.62} class="mid ln2" /><circle r={r * 0.24} class="deep ln2" /></g>
    {/each}
    <path d="M430 0V120q0 40 40 40H560q40 0 40 40V520M700 0V80q0 40 40 40h30" class="pipe-ink" /><path d="M430 0V120q0 40 40 40H560q40 0 40 40V520M700 0V80q0 40 40 40h30" class="pipe" />
    <path d="M0 410H{W}V520H0Z" class="ground ln" />{#each seq(16) as k}<path d="M{k * 84 - 20} 520L{k * 84 + 40} 410h34L{k * 84 + 14} 520Z" class="stripe" />{/each}<path d="M0 410H{W}" class="ln" />
  {:else if name === 'pixels'}
    <g class="sun ln2">{#each [[0, 0], [1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [2, 1], [3, 1], [-1, 2], [0, 2], [1, 2], [2, 2], [3, 2], [0, 3], [1, 3], [2, 3]] as [x, y]}<rect x={930 + x * 32} y={50 + y * 32} width="32" height="32" />{/each}</g>
    <g class="white ln2">{#each [[0, 1], [1, 0], [1, 1], [2, 0], [2, 1], [3, 1], [4, 1]] as [x, y]}<rect x={150 + x * 32} y={80 + y * 32} width="32" height="32" />{/each}</g>
    {#each steps as h, x}{#each seq(h) as y}<rect x={x * 48} y={472 - y * 48} width="48" height="48" class={y === h - 1 ? 'leaf ln2' : (x * 7 + y * 5) % 4 ? 'mid ln2' : 'deep ln2'} />{/each}{/each}
  {:else if name === 'sound'}
    <path d="M0 250Q100 130 200 250T400 250T600 250T800 250T1000 250T1200 250" class="wave" /><path d="M0 200Q150 60 300 200T600 200T900 200T1200 200" class="wave thin" />
    {#each bars as h, i}<rect x={i * 53 + 2} y={455 - h} width="40" height={h + 40} rx="8" class={['mid ln', 'pale ln', 'deep ln'][i % 3]} />{/each}
    <path d="M0 440H{W}V520H0Z" class="ground ln" />
  {:else if name === 'orchard'}
    <circle cx="960" cy="110" r="62" class="sun ln" />
    <path d="M0 330Q200 190 430 300T860 270T1200 300V520H0Z" class="far ln" /><path d="M0 420Q250 300 560 390T1200 370V520H0Z" class="mid ln" />
    {#each trees as [x, y, k]}<g transform="translate({x} {y}) scale({k})"><path d="M-12 100V0H12V100Z" class="wood ln" /><path d="M-70 10Q-96 -40 -52 -62Q-40 -118 8 -104Q62 -112 62 -60Q100 -30 66 12Q30 40 0 24Q-40 42 -70 10Z" class="leaf ln" /><circle cx="-34" cy="-18" r="12" class="hot ln2" /><circle cx="20" cy="-58" r="12" class="hot ln2" /><circle cx="40" cy="-4" r="12" class="hot ln2" /></g>{/each}
    <path d="M0 455Q300 410 620 450T1200 440V520H0Z" class="ground ln" />
  {:else if name === 'storm'}
    {#each [[140, 110, 1.2], [560, 70, 0.9], [980, 120, 1.25]] as [x, y, k]}
      <g transform="translate({x} {y}) scale({k})"><path d="M-10 40L-34 108H-6L-26 176L44 84H14L34 40Z" class="sun ln" /><path d="M-110 40Q-140 -10 -84 -24Q-70 -80 -8 -64Q46 -96 76 -40Q134 -34 112 40Z" class="deep ln" /></g>
      {#each seq(5) as r}<path d="M{x - 90 * k + r * 44} {y + 74 * k + (r % 2) * 30}l-14 34" class="rain" />{/each}
    {/each}
    <path d="M0 380Q180 300 400 370T800 350T1200 370V520H0Z" class="mid ln" /><path d="M0 450Q300 400 620 445T1200 430V520H0Z" class="ground ln" />
  {:else if name === 'clouds'}
    {#each [[120, 110, 1, 0], [420, 60, 0.7, 1], [760, 80, 0.8, 0], [1050, 130, 1.1, 1]] as [x, y, k, flip]}
      <g transform="translate({x} {y}) scale({flip ? -k : k} {k})"><path d="M-92 -40Q-92 -62 -70 -62H70Q92 -62 92 -40V26Q92 48 70 48H-20L-58 86L-54 48H-70Q-92 48 -92 26Z" class={flip ? 'mid ln' : 'white ln'} />{#each [-22, 6] as l}<path d="M-60 {l}H{l < 0 ? 58 : 20}" class="scribble" />{/each}</g>
    {/each}
    <path d="M0 400Q60 340 130 370Q190 310 270 360Q360 300 440 370Q540 320 620 372Q720 310 800 366Q900 310 980 366Q1080 320 1200 380V520H0Z" class="pale ln" /><path d="M0 460Q90 410 190 446Q300 400 400 446Q520 404 640 448Q760 404 880 446Q1000 404 1200 450V520H0Z" class="ground ln" />
  {:else if name === 'studio'}
    <path d="M0 0H1200V46Q1160 46 1160 110T1120 110Q1120 46 1060 46Q1010 46 1010 170T960 170Q960 46 900 46H760Q720 46 720 96T684 96Q684 46 630 46H420Q380 46 380 140T336 140Q336 46 290 46H190Q150 46 150 200T100 200Q100 46 60 46H0Z" class="mid ln" />
    {#each [[250, 300, 'hot'], [900, 280, 'sky'], [1080, 330, 'leaf'], [90, 350, 'sun']] as [x, y, c]}<path transform="translate({x} {y})" d="M-46 -6Q-70 -44 -26 -40Q-10 -80 18 -44Q64 -62 54 -14Q86 14 42 28Q34 66 0 42Q-40 66 -38 24Q-74 20 -46 -6Z" class="{c} ln" />{/each}
    <path d="M0 420H{W}V520H0Z" class="ground ln" /><path d="M0 470H{W}M200 420L120 520M500 420L470 520M800 420L830 520M1080 420L1160 520" class="plank" />
  {:else if name === 'space'}
    <g class="white ln2">{#each [[80, 70], [250, 180], [420, 50], [610, 130], [720, 40], [830, 210], [1130, 80], [560, 250], [40, 260], [1170, 250]] as [x, y], i}<path transform="translate({x} {y}) scale({i % 3 ? 0.8 : 1.2})" d="M0 -18L5 -5L18 0L5 5L0 18L-5 5L-18 0L-5 -5Z" />{/each}</g>
    <circle cx="970" cy="140" r="74" class="mid ln" /><path d="M900 118Q960 140 1040 112M902 160Q970 184 1040 158" class="band" /><path d="M866 176Q980 190 1078 96" class="ring-ink" /><path d="M866 176Q980 190 1078 96" class="ring" />
    <circle cx="310" cy="90" r="34" class="hot ln" />
    <path d="M0 410Q300 340 600 385T1200 370V520H0Z" class="pale ln" />{#each [[140, 440, 50], [420, 430, 34], [760, 450, 56], [1040, 425, 40]] as [x, y, r]}<ellipse cx={x} cy={y} rx={r} ry={r * 0.32} class="far ln2" />{/each}
  {:else if name === 'theatre'}
    <path d="M330 0L180 420H560ZM870 0L640 420H1020Z" class="beam" />
    <path d="M0 0H1200V70Q1150 110 1100 70Q1050 110 1000 70Q950 110 900 70Q850 110 800 70Q750 110 700 70Q650 110 600 70Q550 110 500 70Q450 110 400 70Q350 110 300 70Q250 110 200 70Q150 110 100 70Q50 110 0 70Z" class="hot ln" />
    <path d="M0 60H120Q150 260 90 440H0ZM1200 60H1080Q1050 260 1110 440H1200Z" class="hot ln" /><path d="M34 90Q44 260 26 430M74 96Q92 260 62 430M1166 90Q1156 260 1174 430M1126 96Q1108 260 1138 430" class="fold" />
    <path d="M0 420H{W}V520H0Z" class="ground ln" /><path d="M0 466H{W}M160 420v46M420 420v46M680 420v46M940 420v46M290 466v54M550 466v54M810 466v54M1070 466v54" class="plank" />
  {:else if name === 'castle'}
    <path d="M0 300Q200 220 420 290T900 270T1200 300V520H0Z" class="far flat" />
    {#each [[70, 150], [980, 150]] as [x, w]}<path d="M{x} 440V190h{w * 0.2}v24h{w * 0.2}v-24h{w * 0.2}v24h{w * 0.2}v-24h{w * 0.2}V440Z" class="mid ln" /><path d="M{x + w / 2} 190V96" class="ln" /><path d="M{x + w / 2} 98l58 20l-58 22Z" class="hot ln" /><path d="M{x + w / 2 - 15} 320v-40q15 -26 30 0v40Z" class="deep ln2" />{/each}
    <path d="M220 440V280h50v24h50v-24h50v24h50v-24h50v24h50v-24h50v24h60v-24h50v24h50v-24h50v24h50v-24h50v24h50v-24h30V440Z" class="pale ln" />
    {#each seq(9) as k}<path d="M{250 + k * 80} 350h40M{210 + k * 86 + 30} 396h40" class="scribble" />{/each}
    <path d="M0 436Q300 410 620 436T1200 430V520H0Z" class="ground ln" />
  {:else if name === 'future'}
    <g class="far flat"><rect x="60" y="180" width="90" height="260" rx="45" /><rect x="380" y="130" width="70" height="310" rx="35" /><rect x="720" y="170" width="100" height="270" rx="50" /><rect x="1060" y="120" width="80" height="320" rx="40" /></g>
    <path d="M150 440V230q55 -90 110 0V440Z" class="mid ln" /><path d="M300 440V320q90 -110 180 0V440Z" class="pale ln" /><path d="M830 440V300q80 -110 160 0V440Z" class="mid ln" /><path d="M1010 440V210q45 -80 90 0V440Z" class="pale ln" />
    {#each [[170, 270], [170, 320], [170, 370], [1030, 260], [1030, 310], [1030, 360]] as [x, y]}<rect {x} {y} width="62" height="18" rx="9" class="sun ln2" />{/each}
    <path d="M330 360h120M860 340h100M860 380h100" class="scribble" />
    {#each [[560, 110, 1], [760, 70, -1]] as [x, y, d]}<g transform="translate({x} {y}) scale({d} 1)"><path d="M-54 10Q-48 -12 -20 -12Q-6 -40 22 -12Q54 -10 54 10Q30 24 -30 24Q-50 24 -54 10Z" class="hot ln" /><path d="M-8 -12Q2 -28 14 -12Z" class="white ln2" /><path d="M-78 0h-26M-74 16h-40" class="ln" /></g>{/each}
    <path d="M0 436H{W}V520H0Z" class="ground ln" />
  {:else if name === 'peaks'}
    <path d="M0 440L180 200L300 330L480 120L680 380L860 220L1000 340L1120 230L1200 320V520H0Z" class="far ln" /><path d="M430 178L480 120L530 186L500 172L482 196L458 170ZM146 246L180 200L222 246L196 240L176 258Z" class="white ln2" />
    <path d="M0 470L240 340L460 440L700 300L900 430L1080 330L1200 420V520H0Z" class="mid ln" /><path d="M40 400L240 340L460 440L700 300L900 430L1080 330L1180 250" class="graph-ink" /><path d="M40 400L240 340L460 440L700 300L900 430L1080 330L1180 250" class="graph" />
    {#each [[240, 340], [460, 440], [700, 300], [900, 430], [1080, 330]] as [x, y]}<circle cx={x} cy={y} r="13" class="sun ln2" />{/each}<path d="M0 476H{W}V520H0Z" class="ground ln" />
  {:else if name === 'network'}
    <g class="wire">{#each links as [a, b, c, d]}<path d="M{a} {b}L{c} {d}" />{/each}</g>
    {#each nodes as [x, y], i}<circle cx={x} cy={y} r={i % 3 ? 26 : 34} class={['mid ln', 'sun ln', 'white ln', 'pale ln'][i % 4]} />{/each}
    <path d="M0 460H{W}V520H0Z" class="ground ln" />
  {:else if name === 'arcade'}
    <g class="sun ln">{#each seq(6) as k}<circle cx={130 + k * 60} cy="150" r="17" />{/each}{#each seq(5) as k}<circle cx={820 + k * 60} cy="100" r="17" />{/each}</g>
    {#each [[60, 230, 7], [760, 180, 6], [420, 320, 5]] as [x, y, n]}{#each seq(n) as k}<g transform="translate({x + k * 52} {y})"><rect width="52" height="46" class={k % 2 ? 'mid ln' : 'pale ln'} />{#if k % 2}<path d="M14 14h6v6h-6zM32 26h6v6h-6z" class="dash" />{/if}</g>{/each}{/each}
    <path d="M0 440H{W}V520H0Z" class="ground ln" /><path d="M960 440V360h-16v-34h112v34h-16v80Z" class="leaf ln" />
  {:else if name === 'road'}
    <path d="M0 330Q240 230 520 310T1200 280V520H0Z" class="far ln" /><path d="M0 380Q300 320 640 370T1200 350V520H0Z" class="leaf ln" />
    {#each [[150, 330], [330, 345], [1010, 325]] as [x, y]}<path d="M{x} {y + 50}v-60" class="ln" /><path d="M{x - 34} {y}Q{x - 40} {y - 70} {x} {y - 84}Q{x + 40} {y - 70} {x + 34} {y}Q{x} {y + 18} {x - 34} {y}Z" class="mid ln" />{/each}
    <path d="M0 420H{W}V520H0Z" class="tar ln" />{#each seq(9) as k}<rect x={k * 140 + 20} y="464" width="80" height="12" class="white" />{/each}
    <path d="M880 420v-160" class="ln" /><rect x="852" y="170" width="56" height="124" rx="16" class="tar ln" /><circle cx="880" cy="194" r="13" class="hot ln2" /><circle cx="880" cy="232" r="13" class="sun ln2" /><circle cx="880" cy="270" r="13" class="green ln2" />
  {/if}
</svg>

<style>
  .scene {
    position: absolute;
    inset: 0;
    z-index: -2;
    width: 100%;
    height: 100%;
    --base: var(--c, var(--accent));
    --pen: #1b1838;
    --pale: color-mix(in srgb, var(--base) 24%, white);
    --far: color-mix(in srgb, var(--base) 58%, white);
    --mid: color-mix(in srgb, var(--base) 82%, white);
    --deep: color-mix(in srgb, var(--base) 74%, var(--pen));
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  :global([data-theme='dark']) .scene {
    --pale: color-mix(in srgb, var(--base) 56%, #6d66a8);
    --far: color-mix(in srgb, var(--base) 44%, var(--pen));
    --mid: color-mix(in srgb, var(--base) 66%, var(--pen));
    --deep: color-mix(in srgb, var(--base) 40%, var(--pen));
  }
  .ln {
    stroke: var(--pen);
    stroke-width: 3.2;
  }
  .ln2 {
    stroke: var(--pen);
    stroke-width: 2.2;
  }
  path.ln:not([class*=' ']) {
    fill: none;
  }
  .far { fill: var(--far); }
  .mid { fill: var(--mid); }
  .pale { fill: var(--pale); }
  .deep { fill: var(--deep); }
  .ground { fill: var(--deep); }
  .white { fill: #fff; }
  .sun { fill: #ffd93b; }
  .hot { fill: #ff4b4b; }
  .sky { fill: #35b9f2; }
  .leaf { fill: #2ecc7a; }
  .green { fill: #9be036; }
  .wood { fill: #8a4b34; }
  .tar { fill: #3a3563; }
  :global([data-theme='dark']) .white { fill: #d9d3f5; }
  :global([data-theme='dark']) .leaf { fill: #158a5a; }
  .stripe { fill: rgb(27 24 56 / 0.35); }
  .dash { fill: var(--pen); }
  .beam { fill: rgb(255 240 150 / 0.45); }
  .mark, .plank, .fold, .scribble, .rain, .band, .wave, .graph, .graph-ink, .ring, .ring-ink, .pipe, .pipe-ink, .wire path { fill: none; }
  .mark { stroke: var(--pale); stroke-width: 7; }
  .plank { stroke: rgb(27 24 56 / 0.4); stroke-width: 4; }
  .fold { stroke: #a81c3c; stroke-width: 6; }
  .scribble { stroke: rgb(27 24 56 / 0.35); stroke-width: 7; }
  .rain { stroke: var(--deep); stroke-width: 6; }
  .band { stroke: var(--deep); stroke-width: 7; }
  .ring-ink { stroke: var(--pen); stroke-width: 16.5; }
  .ring { stroke: #ffd93b; stroke-width: 10; }
  .pipe-ink { stroke: var(--pen); stroke-width: 36.5; }
  .pipe { stroke: var(--pale); stroke-width: 30; }
  .wave { stroke: var(--deep); stroke-width: 12; }
  .wave.thin { stroke: #fff; stroke-width: 7; }
  .graph-ink { stroke: var(--pen); stroke-width: 12.5; }
  .graph { stroke: #ffd93b; stroke-width: 7; }
  .wire path { stroke: rgb(27 24 56 / 0.4); stroke-width: 4; }
</style>
