<!--
  Pretend photos for "Real or Fake?", drawn in code (400 × 280). The fake ones hide
  the clues listed in $lib/sims/detective: six cat legs, a clock with squiggles for
  numbers, melted letters, a shadow pointing the wrong way, a hand with seven fingers.
  The real ones get those same things right.
-->
<script lang="ts">
  import Inked from '$lib/components/Inked.svelte';

  let { id, title }: { id: string; title: string } = $props();

  // A clock face: twelve marks around (cx, cy), either squiggles or real numbers.
  const around = (cx: number, cy: number, r: number) =>
    Array.from({ length: 12 }, (_, i) => {
      const a = ((i * 30 - 90) * Math.PI) / 180;
      return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), n: i === 0 ? 12 : i };
    });
  const squiggles = around(310, 62, 23).map((p) => `M${p.x - 4} ${p.y} q2 -4 4 0 t4 0`);
  const ticks = around(300, 60, 24);
  const tiles = 'M0 134 H400 M0 150 H400 ' + Array.from({ length: 20 }, (_, i) => `M${i * 20} 118 V168`).join(' ');

  const sunRays = (cx: number, cy: number) =>
    Array.from({ length: 8 }, (_, i) => {
      const a = (i * 45 * Math.PI) / 180;
      return `M${cx + 28 * Math.cos(a)} ${cy + 28 * Math.sin(a)} L${cx + 36 * Math.cos(a)} ${cy + 36 * Math.sin(a)}`;
    }).join(' ');

  // The melted bakery sign: letters mixed up, tilted, one back to front, some dripping.
  const melted = [
    { ch: 'B', x: 48, rot: -8, flip: false },
    { ch: 'A', x: 73, rot: 9, flip: false },
    { ch: 'K', x: 98, rot: -15, flip: false },
    { ch: 'R', x: 122, rot: 12, flip: false },
    { ch: 'E', x: 146, rot: -4, flip: true },
    { ch: 'Y', x: 171, rot: 18, flip: false },
  ];
  const drips = [73, 122, 171, 98];

  // Party bunting along a curve, and a hand with six fingers plus a thumb.
  const bunting = Array.from({ length: 10 }, (_, i) => {
    const x = 20 + i * 40;
    const y = 14 + 26 * (1 - ((x - 200) / 200) ** 2);
    return { points: `${x - 12},${y - 2} ${x + 12},${y - 2} ${x},${y + 20}`, fill: ['#ff6b8b', '#ffc23d', '#3fb8e8', '#2bb673'][i % 4] };
  });
  const fingers = [40, 50, 55, 53, 48, 40].map((h, i) => {
    const x = 166 + i * 12.6;
    return { x, y: 130 - h, h: h + 10, turn: `rotate(${(i - 2.5) * 5} ${x + 6} 132)` };
  });
</script>

<svg viewBox="0 0 400 280" role="img" aria-label="Picture: {title}" preserveAspectRatio="xMidYMid slice">
  {#if id === 'cat'}
    <rect width="400" height="190" fill="#f6e7cf" />
    {#each [24, 84, 144, 204, 264, 324, 384] as x}<rect {x} y="0" width="16" height="190" fill="#f1dcbc" />{/each}
    <rect y="190" width="400" height="90" fill="#c99a68" />
    <path d="M0 215 H400 M0 248 H400 M90 190 V215 M260 190 V215 M170 215 V248 M340 215 V248 M60 248 V280 M230 248 V280" stroke="#b5875a" stroke-width="2" />
    <rect y="184" width="400" height="8" fill="#e9d2ae" />
    <!-- window -->
    <Inked>
      <rect x="36" y="28" width="118" height="92" rx="4" fill="#ffffff" stroke="#9a7550" stroke-width="5" style="--w: 5px" />
      <rect x="44" y="36" width="102" height="76" fill="#a8dcf7" />
      <circle cx="70" cy="56" r="11" fill="#ffd34d" />
      <ellipse cx="122" cy="88" rx="16" ry="7" fill="#ffffff" />
      <ellipse cx="111" cy="84" rx="9" ry="6" fill="#ffffff" />
      <path d="M95 36 V112 M44 74 H146" stroke="#ffffff" stroke-width="5" style="--w: 5px" />
      <rect x="30" y="118" width="130" height="8" rx="2" fill="#9a7550" />
    </Inked>
    <!-- clock with squiggles instead of numbers -->
    <Inked>
      <circle cx="310" cy="62" r="32" fill="#ffffff" stroke="#4a4a5a" stroke-width="5" style="--w: 5px" />
      {#each squiggles as d}<path class="fine" {d} stroke="#4a4a5a" stroke-width="2" fill="none" stroke-linecap="round" />{/each}
      <path d="M310 62 L310 46 M310 62 L322 69" stroke="#4a4a5a" stroke-width="3.5" style="--w: 3.5px" stroke-linecap="round" />
      <circle cx="310" cy="62" r="3" fill="#4a4a5a" />
    </Inked>
    <!-- rug -->
    <Inked>
      <ellipse cx="205" cy="240" rx="140" ry="30" fill="#d65a5a" />
      <ellipse cx="205" cy="240" rx="112" ry="20" fill="none" stroke="#f0a3a3" stroke-width="3" style="--w: 3px" />
    </Inked>
    <!-- food bowl -->
    <Inked>
      <path d="M48 240 Q50 254 78 256 Q106 254 108 240 Z" fill="#5b8dd9" />
      <ellipse cx="78" cy="240" rx="30" ry="7" fill="#7aa7ee" />
      {#each [[68, 239], [78, 237], [88, 240], [74, 242], [84, 236]] as [x, y]}<circle cx={x} cy={y} r="3.5" fill="#a0662f" />{/each}
    </Inked>
    <!-- the cat: count its legs! -->
    <Inked>
      <path d="M150 200 C118 196 110 166 128 148" stroke="#f2a24a" stroke-width="12" style="--w: 12px" fill="none" stroke-linecap="round" />
      {#each [158, 175, 192, 212, 229, 246] as x}
        <rect {x} y="206" width="13" height="36" rx="6.5" fill="#f2a24a" />
        <ellipse cx={x + 6.5} cy="242" rx="8" ry="4" fill="#f7c58e" />
      {/each}
      <ellipse cx="205" cy="200" rx="62" ry="30" fill="#f2a24a" />
      <path d="M178 176 q6 10 0 20 M198 172 q6 12 0 24 M218 172 q6 12 0 24" stroke="#d9822b" stroke-width="5" style="--w: 5px" fill="none" stroke-linecap="round" />
      <polygon points="250,154 254,128 268,148" fill="#f2a24a" />
      <polygon points="270,148 284,128 288,154" fill="#f2a24a" />
      <polygon points="255,147 256,137 263,146" fill="#f7b3c0" />
      <polygon points="275,146 282,137 284,148" fill="#f7b3c0" />
      <circle cx="268" cy="168" r="25" fill="#f2a24a" />
      <ellipse cx="259" cy="165" rx="3.5" ry="5" fill="#2b2b2b" />
      <ellipse cx="277" cy="165" rx="3.5" ry="5" fill="#2b2b2b" />
      <path d="M265 174 h6 l-3 4 z" fill="#e07a8a" />
      <path class="fine" d="M268 178 q-4 5 -8 2 M268 178 q4 5 8 2" stroke="#7a4a2a" stroke-width="1.6" fill="none" />
      <path class="fine" d="M252 175 h-16 M252 179 l-15 4 M284 175 h16 M284 179 l15 4" stroke="#7a4a2a" stroke-width="1.4" />
    </Inked>
  {:else if id === 'park'}
    <rect width="400" height="180" fill="#bfe6ff" />
    <circle cx="55" cy="48" r="22" fill="#ffd34d" />
    <path d={sunRays(55, 48)} stroke="#ffc93d" stroke-width="3" stroke-linecap="round" />
    <ellipse cx="190" cy="48" rx="34" ry="12" fill="#ffffff" />
    <ellipse cx="172" cy="42" rx="18" ry="11" fill="#ffffff" />
    <ellipse cx="305" cy="34" rx="28" ry="10" fill="#ffffff" />
    <path d="M0 172 Q100 142 200 166 T400 160 V200 H0 Z" fill="#a6dc84" />
    <rect y="178" width="400" height="102" fill="#8fd16a" />
    <path d="M110 280 Q160 236 250 222 T400 212 V228 Q310 232 262 244 T176 280 Z" fill="#e6d3a3" />
    {#each [[40, 240], [92, 262], [250, 262], [370, 250], [20, 205]] as [x, y]}
      <circle cx={x} cy={y} r="4" fill="#ffffff" /><circle cx={x} cy={y} r="1.6" fill="#ffd34d" />
    {/each}
    <!-- tree, its shadow falling away from the sun -->
    <Inked>
      <ellipse class="fine" cx="350" cy="204" rx="44" ry="8" fill="rgb(0 0 0 / 0.16)" />
      <rect x="300" y="120" width="18" height="84" rx="4" fill="#8a5a35" />
      <circle cx="309" cy="100" r="38" fill="#4caf50" />
      <circle cx="282" cy="118" r="26" fill="#43a047" />
      <circle cx="336" cy="118" r="26" fill="#43a047" />
    </Inked>
    <!-- sign -->
    <Inked>
      <ellipse class="fine" cx="78" cy="216" rx="18" ry="3" fill="rgb(0 0 0 / 0.14)" />
      <rect x="56" y="150" width="8" height="66" fill="#8a5a35" />
      <rect x="22" y="128" width="76" height="34" rx="5" fill="#fff8e0" stroke="#8a5a35" stroke-width="3" style="--w: 3px" />
      <text x="60" y="152" text-anchor="middle" font-size="20" font-weight="700" fill="#3d2b1a" font-family="Fredoka, sans-serif">PARK</text>
    </Inked>
    <!-- dog: four legs, one tail -->
    <Inked>
      <ellipse class="fine" cx="200" cy="240" rx="46" ry="6" fill="rgb(0 0 0 / 0.16)" />
      <path d="M126 196 q-14 -10 -8 -26" stroke="#c98a4b" stroke-width="7" style="--w: 7px" fill="none" stroke-linecap="round" />
      {#each [132, 147, 172, 187] as x}<rect {x} y="206" width="9" height="32" rx="4.5" fill="#b97a3e" />{/each}
      <ellipse cx="162" cy="200" rx="40" ry="19" fill="#c98a4b" />
      <circle cx="204" cy="182" r="17" fill="#c98a4b" />
      <ellipse cx="219" cy="189" rx="9" ry="7" fill="#e0b07a" />
      <circle cx="227" cy="186" r="3.5" fill="#2b2b2b" />
      <circle cx="207" cy="176" r="2.8" fill="#2b2b2b" />
      <ellipse cx="195" cy="180" rx="6" ry="12" fill="#8a5a35" transform="rotate(20 195 180)" />
      <path d="M190 194 q12 8 24 2" stroke="#e53935" stroke-width="4" style="--w: 4px" fill="none" stroke-linecap="round" />
    </Inked>
  {:else if id === 'street'}
    <rect width="400" height="206" fill="#ffe6bf" />
    <circle cx="362" cy="40" r="22" fill="#ffc93d" />
    <path d={sunRays(362, 40)} stroke="#ffb300" stroke-width="3" stroke-linecap="round" />
    <rect y="205" width="400" height="75" fill="#d9d4cc" />
    <rect y="205" width="400" height="6" fill="#c2bcb2" />
    <!-- bakery -->
    <Inked>
      <rect x="15" y="44" width="190" height="166" fill="#f4b98f" />
      <rect x="9" y="36" width="202" height="12" rx="3" fill="#c7744a" />
      <rect x="28" y="56" width="164" height="40" rx="6" fill="#fffaf0" stroke="#c7744a" stroke-width="3" style="--w: 3px" />
      {#each drips as x}<path d="M{x} 86 q4 12 0 20 q-4 -8 0 -20" fill="#6b3b1f" />{/each}
      {#each melted as l}
        <text
          x={l.x}
          y="86"
          text-anchor="middle"
          font-size="27"
          font-weight="700"
          fill="#6b3b1f"
          font-family="Fredoka, sans-serif"
          transform="rotate({l.rot} {l.x} 76){l.flip ? ` translate(${2 * l.x} 0) scale(-1 1)` : ''}">{l.ch}</text
        >
      {/each}
      <rect x="30" y="116" width="80" height="58" rx="4" fill="#bfe3f2" stroke="#ffffff" stroke-width="4" style="--w: 4px" />
      <ellipse cx="66" cy="148" rx="12" ry="7" fill="#e4ad5f" />
      <ellipse cx="52" cy="161" rx="14" ry="8" fill="#d79a4a" />
      <ellipse cx="82" cy="160" rx="16" ry="9" fill="#d79a4a" />
      <rect x="130" y="140" width="44" height="70" rx="4" fill="#8a4b2a" />
      <rect x="138" y="148" width="28" height="24" rx="3" fill="#bfe3f2" />
      <circle cx="166" cy="182" r="3" fill="#ffd34d" />
    </Inked>
    <!-- lamp: its shadow points away from the sun (right) -->
    <Inked>
      <polygon class="fine" points="241,211 249,211 186,229 176,226" fill="rgb(0 0 0 / 0.18)" />
      <rect x="241" y="92" width="8" height="120" fill="#4a4a5a" />
      <rect x="232" y="76" width="26" height="18" rx="4" fill="#4a4a5a" />
      <rect x="236" y="80" width="18" height="10" rx="2" fill="#fff3b0" />
    </Inked>
    <!-- person: this shadow points TOWARD the sun -->
    <Inked>
      <polygon class="fine" points="296,212 316,212 376,234 352,236" fill="rgb(0 0 0 / 0.2)" />
      <rect x="296" y="184" width="8" height="28" rx="3" fill="#3a5a9a" />
      <rect x="308" y="184" width="8" height="28" rx="3" fill="#3a5a9a" />
      <rect x="283" y="146" width="9" height="32" rx="4.5" fill="#e85d75" />
      <rect x="320" y="146" width="9" height="32" rx="4.5" fill="#e85d75" />
      <circle cx="287" cy="180" r="5" fill="#f1c29a" />
      <circle cx="325" cy="180" r="5" fill="#f1c29a" />
      <rect x="289" y="140" width="34" height="48" rx="12" fill="#e85d75" />
      <circle cx="306" cy="126" r="14" fill="#f1c29a" />
      <path d="M292 124 q14 -22 28 0 q-6 -8 -14 -8 q-8 0 -14 8 z" fill="#5a3a22" />
      <circle cx="301" cy="128" r="1.8" fill="#2b2b2b" />
      <circle cx="311" cy="128" r="1.8" fill="#2b2b2b" />
    </Inked>
  {:else if id === 'kitchen'}
    <rect width="400" height="170" fill="#e8f3e4" />
    <rect y="118" width="400" height="50" fill="#d5e8cf" />
    <path d={tiles} stroke="#c4dcbd" stroke-width="1.5" />
    <rect y="166" width="400" height="14" fill="#b98b5e" />
    <rect y="180" width="400" height="100" fill="#d9b38c" />
    {#each [20, 145, 270] as x}
      <rect {x} y="192" width="110" height="76" rx="6" fill="none" stroke="#b98b5e" stroke-width="3" />
      <circle cx={x + 55} cy="204" r="4" fill="#8a5a35" />
    {/each}
    <!-- window -->
    <Inked>
      <rect x="36" y="26" width="110" height="88" rx="4" fill="#ffffff" stroke="#9a7550" stroke-width="5" style="--w: 5px" />
      <rect x="44" y="34" width="94" height="72" fill="#a8dcf7" />
      <circle cx="66" cy="54" r="10" fill="#ffd34d" />
      <ellipse cx="114" cy="82" rx="15" ry="6" fill="#ffffff" />
      <path d="M91 34 V106 M44 70 H138" stroke="#ffffff" stroke-width="5" style="--w: 5px" />
    </Inked>
    <!-- clock with real numbers -->
    <Inked>
      <circle cx="300" cy="60" r="32" fill="#ffffff" stroke="#4a4a5a" stroke-width="5" style="--w: 5px" />
      {#each ticks as t}
        {#if t.n % 3 === 0}
          <text x={t.x} y={t.y + 4.5} text-anchor="middle" font-size="12" font-weight="700" fill="#4a4a5a" font-family="Fredoka, sans-serif">{t.n}</text>
        {:else}
          <circle cx={t.x} cy={t.y} r="1.8" fill="#4a4a5a" />
        {/if}
      {/each}
      <path d="M300 60 L300 44 M300 60 L312 68" stroke="#4a4a5a" stroke-width="3.5" style="--w: 3.5px" stroke-linecap="round" />
      <circle cx="300" cy="60" r="3" fill="#4a4a5a" />
    </Inked>
    <!-- fruit bowl -->
    <Inked>
      <ellipse class="fine" cx="206" cy="168" rx="44" ry="3" fill="rgb(0 0 0 / 0.14)" />
      <path d="M170 128 Q200 98 234 122 Q200 112 170 128 Z" fill="#fdd835" />
      <circle cx="182" cy="134" r="13" fill="#e53935" />
      <circle cx="206" cy="130" r="13" fill="#e53935" />
      <circle cx="227" cy="136" r="12" fill="#fb8c00" />
      <path d="M182 121 q2 -6 6 -8 M206 117 q2 -6 6 -8" stroke="#5b3a1a" stroke-width="2.5" style="--w: 2.5px" fill="none" stroke-linecap="round" />
      <path d="M160 140 Q162 168 200 168 Q238 168 240 140 Z" fill="#7aa7ee" />
    </Inked>
    <!-- cup: one handle -->
    <Inked>
      <path d="M122 146 q10 0 10 8 q0 8 -10 8" stroke="#ff8a65" stroke-width="4" style="--w: 4px" fill="none" />
      <rect x="98" y="140" width="24" height="26" rx="4" fill="#ff8a65" />
      <path class="fine" d="M104 134 q-4 -6 0 -12 M114 134 q-4 -6 0 -12" stroke="#b0c4b1" stroke-width="2" fill="none" stroke-linecap="round" />
    </Inked>
  {:else if id === 'hand'}
    <rect width="400" height="280" fill="#dcebff" />
    <path d="M0 14 Q200 40 400 14" stroke="#8a8eab" stroke-width="2" fill="none" />
    {#each bunting as flag}<polygon points={flag.points} fill={flag.fill} />{/each}
    <!-- balloon -->
    <Inked>
      <path class="fine" d="M60 110 q12 40 -4 90 q-10 30 6 80" stroke="#8a8eab" stroke-width="2" fill="none" />
      <ellipse cx="60" cy="80" rx="24" ry="30" fill="#ef5350" />
      <ellipse cx="52" cy="68" rx="6" ry="10" fill="#ffffff" opacity="0.45" />
      <polygon points="55,110 65,110 60,104" fill="#c62828" />
    </Inked>
    <!-- table and cupcake -->
    <Inked>
      <rect x="268" y="238" width="132" height="42" fill="#c99a68" />
      <rect x="268" y="234" width="132" height="8" fill="#b5875a" />
      <polygon points="306,206 354,206 348,236 312,236" fill="#e85d75" />
      <path class="fine" d="M318 206 L320 236 M330 206 V236 M342 206 L340 236" stroke="#c2405a" stroke-width="2" />
      <path d="M300 208 Q298 192 314 190 Q318 178 332 180 Q348 178 352 192 Q362 196 358 208 Z" fill="#fff0f5" />
      <circle cx="331" cy="176" r="6" fill="#d32f2f" />
    </Inked>
    <!-- a waving hand with seven fingers -->
    <Inked>
      <rect x="166" y="198" width="74" height="82" rx="10" fill="#5b8dd9" />
      <rect x="162" y="192" width="82" height="14" rx="7" fill="#4a78c2" />
      <rect x="136" y="142" width="17" height="50" rx="8.5" fill="#f1c29a" transform="rotate(-42 152 182)" />
      {#each fingers as f}
        <rect class="fine" x={f.x} y={f.y} width="12" height={f.h} rx="6" fill="#f1c29a" stroke="#e0a982" stroke-width="1" transform={f.turn} />
      {/each}
      <rect x="164" y="118" width="78" height="84" rx="30" fill="#f1c29a" />
      <path class="fine" d="M182 150 q20 8 42 0" stroke="#e0a982" stroke-width="2" fill="none" stroke-linecap="round" />
    </Inked>
  {/if}
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>
