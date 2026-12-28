<script lang="ts">
  import { base } from '$app/paths';
  import Bit from '$lib/components/Bit.svelte';
  import Masthead from '$lib/components/Masthead.svelte';
  import Scene from '$lib/components/Scene.svelte';
  import L02Ripple from '$lib/visuals/L02Ripple.svelte';
  import L05Vote from '$lib/visuals/L05Vote.svelte';
  import W10Bubble from '$lib/visuals/W10Bubble.svelte';
  import grownups from '../../../docs/screenshots/ipad-grownups.jpg';
  import knn from '../../../docs/screenshots/knn-playground.jpg';
  import monster from '../../../docs/screenshots/mix-a-monster.jpg';
  import quiz from '../../../docs/screenshots/quiz-feedback.jpg';
  import rover from '../../../docs/screenshots/rover-rescue.jpg';
  import TeachBit from '../TeachBit.svelte';
  import ThemeSwitch from '../ThemeSwitch.svelte';

  let { data } = $props();
  const play = `${base}/play/`;
  const repo = 'https://github.com/Fazmin/DiscoverAIKids';
  const title = 'Discover AI Kids: learn how AI works by teaching a robot';
  const about = 'A comic-book learning game about AI for ages 7 to 14. Teach a robot, train a model and catch a chatbot making things up. Play in your browser: no sign-up, no ads.';
  const home = $derived(`${data.site}${base}/`);

  const screens = [
    { src: rover, alt: 'Rover Rescue: a small rover on a crater field, and cards for what it does when it senses a rock', name: 'Rover Rescue', say: 'Give a rover rules to sense, think and act, then see if it reaches the flag.' },
    { src: monster, alt: 'Mix a Monster: an orange creature called Zibble, made from a cat’s head, wings and long legs', name: 'Mix a Monster', say: 'Make a brand-new creature from parts Bit learned, the way AI art mixes patterns.' },
    { src: knn, alt: 'The k-NN playground: orange and blue dots on a map split into cat and dog areas', name: 'Nearest neighbours', say: 'Drop a mystery animal on the map and watch its neighbours vote on what it is.' },
    { src: quiz, alt: 'A quiz question answered correctly, with a short explanation underneath', name: 'Kind quizzes', say: 'Every answer is explained. A wrong one gets a hint and another go.' },
  ];
  const faq = [
    { q: 'What does my child need to play?', a: 'A phone, tablet or computer with an up-to-date browser. There’s nothing to install. After the first visit the game also opens without an internet connection, though a line of Bit’s voice has to be heard once online before it can play offline.' },
    { q: 'What do you collect about my child?', a: 'Nothing. There are no accounts, no ads and no trackers. A child picks a nickname and an age band, and that stays in the browser with their progress. This website is hosted by GitHub Pages, which, like any web host, can see that a page was visited.' },
    { q: 'Where is progress saved?', a: 'In the browser you play in, and nowhere else. Clearing the browser’s data, using a private window or changing device starts from the beginning, so the grown-ups area can save everything to a backup file and open it again anywhere.' },
    { q: 'Will my child be chatting with an AI?', a: 'No. The chatbots in the lessons are pretend, and say so. The small models children train run on your own device and never leave it.' },
    { q: 'Is it only for children who read well?', a: 'No. For ages 7 to 10, Bit reads every lesson aloud in a recorded British or American voice. There’s also an easy-read font, bigger text and a calmer mode with less motion.' },
    { q: 'Can I use it in a classroom?', a: 'Yes. Each child can have a profile on a shared computer, every World and Lab has questions to discuss and an activity without screens, and a setting opens every module so you can start anywhere.' },
  ];
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={about} />
  <link rel="canonical" href={home} />
  <meta property="og:type" content="website" />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={about} />
  <meta property="og:url" content={home} />
  <meta property="og:image" content="{home}social.jpg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="Bit, a friendly purple robot in a red cape, asking what a red apple is" />
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<a class="skip" href="#main">Skip to the page</a>

<header class="top">
  <a href="{base}/"><Masthead width={210} /></a>
  <nav aria-label="Main">
    <a class="text" href="#journeys">What’s inside</a>
    <a class="text" href="#grown-ups">For grown-ups</a>
    <a class="code" href={repo} aria-label="The code on GitHub" title="The code on GitHub">
      <svg viewBox="0 0 16 16" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" /></svg>
    </a>
    <ThemeSwitch />
  </nav>
</header>

<main id="main">
  <section class="hero panel-art" style="--c: #35b9f2; --ray-x: 72%; --ray-y: 62%">
    <Scene name="orchard" />
    <div class="pitch">
      <h1>Teach a robot, and find out how AI works</h1>
      <p>Discover AI Kids is a comic-book game for ages 7 to 14. Play it right here in your browser: nothing to install, no sign-up, no ads.</p>
      <a class="play" href={play} data-sveltekit-reload>Play now</a>
    </div>
    <TeachBit {play} />
  </section>

  <section id="journeys" class="wrap">
    <h2 class="big">Two journeys, one for each age</h2>
    <p class="lead">There are {data.lessons} short lessons, and every one has something to do. Children of 9 to 12 can choose either path.</p>
    <div class="journeys">
      <article class="journey" data-tier="1">
        <div class="cover panel-art" style="--c: #ff9d4d"><Scene name="town" /><Bit size={150} mood="wave" color="#5B5BD6" hat={null} antenna={null} lipSync={false} label="" /></div>
        <div class="inside">
          <h3>Explorers, ages 7 to 10</h3>
          <p>Twelve Worlds on an adventure map. Lessons take 5 to 8 minutes, pictures come first, and Bit reads everything aloud.</p>
          <ol>
            {#each data.worlds as m (m.id)}<li><span class="emoji" aria-hidden="true">{m.icon}</span>{m.title}</li>{/each}
          </ol>
        </div>
      </article>
      <article class="journey" data-tier="2">
        <div class="cover panel-art" style="--c: #5b5bd6"><Scene name="network" /><Bit size={150} mood="idle" color="#35b9f2" hat={null} antenna={null} upgraded lipSync={false} label="" /></div>
        <div class="inside">
          <h3>Innovators, ages 11 to 14</h3>
          <p>Sixteen Labs of 10 to 15 minute lessons with data, diagrams and real experiments, then a project to design and train your own AI.</p>
          <ol>
            {#each data.labs as m (m.id)}<li><span class="emoji" aria-hidden="true">{m.icon}</span>{m.title}</li>{/each}
          </ol>
        </div>
      </article>
    </div>
  </section>

  <section class="ideas">
    <div class="wrap">
      <h2 class="big">Big ideas you can poke at</h2>
      <p class="lead">These come straight from the lessons. Go on, press something.</p>
      <div class="strip">
        <article data-tier="1" style="--c: #e879f9">
          <h3>Why does this app only show me cats?</h3>
          <W10Bubble tier={1} color="#e879f9" />
        </article>
        <article data-tier="2" style="--c: #a855f7">
          <h3>How does an artificial neuron decide?</h3>
          <L05Vote tier={2} color="#a855f7" />
        </article>
        <article data-tier="2" style="--c: #ff7a59">
          <h3>How does a computer search a maze?</h3>
          <L02Ripple tier={2} color="#ff7a59" />
        </article>
      </div>
    </div>
  </section>

  <section class="wrap">
    <h2 class="big">{data.activities} activities, from painting pixels to training a model</h2>
    <div class="page-of-panels">
      {#each screens as s (s.name)}
        <figure>
          <img src={s.src} alt={s.alt} width="1600" height="986" loading="lazy" decoding="async" />
          <figcaption><b>{s.name}</b> {s.say}</figcaption>
        </figure>
      {/each}
    </div>
  </section>

  <section id="grown-ups" class="wrap grown">
    <div class="facts">
      <h2 class="big">For grown-ups</h2>
      <p>Children meet AI every day, in search, videos, games and homework help. This course shows them what is going on inside, where it goes wrong, and when to check with a person.</p>
      <ul>
        <li><b>See how it’s going.</b> A PIN-protected area shows lessons, quiz stars and time for each child, with a report to print.</li>
        <li><b>Talk about it.</b> Every World and Lab lists what it teaches, questions to ask, and something to try away from the screen.</li>
        <li><b>Fair and safe, every time.</b> Each module stops to ask who an AI might treat unfairly, and what to do about it.</li>
        <li><b>No tricks.</b> No streaks to lose, leaderboards, loot boxes or anything to buy.</li>
        <li><b>Built on a published framework.</b> The course follows the <a href="https://ai4k12.org/">AI4K12 Five Big Ideas</a> for teaching AI in schools.</li>
      </ul>
    </div>
    <img class="tablet" src={grownups} alt="The grown-ups area, listing two children’s lessons, badges, time and quiz stars" width="820" height="1180" loading="lazy" decoding="async" />
    <div class="faq">
      <h3>Good questions</h3>
      {#each faq as f (f.q)}
        <details name="faq"><summary>{f.q}</summary><p>{f.a}</p></details>
      {/each}
    </div>
  </section>

  <section class="last panel-art" style="--c: #ffd02e; --ray-y: 90%">
    <div>
      <h2 class="big">Bit has a lot to learn</h2>
      <a class="play" href={play} data-sveltekit-reload>Play now</a>
    </div>
    <Bit size={220} mood="cheer" hat={null} antenna={null} lipSync={false} label="" />
  </section>
</main>

<footer class="wrap foot">
  <p>Discover AI Kids. Bit is a pretend robot, made of code and drawings.</p>
  <p>Curious how it’s built? <a href={repo}>See the code on GitHub</a></p>
</footer>

<style>
  .skip {
    position: absolute;
    left: 12px;
    top: -80px;
    z-index: 10;
    padding: 10px 16px;
    border-radius: 10px;
    background: var(--surface);
  }
  .skip:focus {
    top: 12px;
  }
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    max-width: 1280px;
    margin: 0 auto;
    padding: 12px 28px;
  }
  .top :global(svg) {
    display: block;
  }
  nav {
    display: flex;
    align-items: center;
    gap: 26px;
  }
  .text {
    color: var(--ink);
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: 18px;
    text-decoration: none;
  }
  .text:hover {
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 5px;
  }
  /* The same round shape as the theme switch beside it. */
  .code {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    margin-right: -14px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: 50%;
    background: var(--surface);
    color: var(--ink);
  }

  /* The one inked panel: a comic page's opening picture. */
  .hero {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: center;
    gap: 32px;
    max-width: 1280px;
    margin: 0 auto;
    padding: 34px 56px 40px;
    border: var(--w-bold) solid var(--edge);
    border-radius: var(--radius-lg);
  }
  h1 {
    margin: 0 0 18px;
    font-size: clamp(36px, 4.7vw, 64px);
    line-height: 1.02;
    text-wrap: balance;
  }
  /* A comic's narration box, so the words never sit on the trees. */
  .pitch {
    justify-self: start;
    max-width: 510px;
    padding: 34px 38px 38px;
    border: var(--w-line) solid var(--edge);
    border-radius: 6px;
    background: var(--surface);
    color: var(--ink);
  }
  .pitch p {
    max-width: 32ch;
    margin-bottom: 24px;
    font-size: clamp(18px, 1.6vw, 22px);
  }
  .play {
    display: inline-grid;
    place-items: center;
    min-height: 72px;
    padding: 0 44px;
    border: var(--w-line) solid #1b1838;
    border-radius: 999px;
    background: #5b5bd6;
    box-shadow: 0 5px 0 #38389f;
    color: #fff;
    font-family: var(--font-display);
    font-size: 30px;
    text-decoration: none;
    transition: transform var(--dur-fast) var(--ease-out);
  }
  .play:hover {
    transform: translateY(-2px);
  }
  .play:active {
    transform: translateY(3px);
  }

  .wrap {
    max-width: 1180px;
    margin: 0 auto;
    padding: 84px 28px 0;
  }
  .big {
    margin: 0 0 12px;
    font-size: clamp(31px, 3.8vw, 48px);
    text-wrap: balance;
  }
  .lead {
    max-width: 58ch;
    margin: 0 0 30px;
    color: var(--ink-soft);
    font-size: 21px;
  }

  .journeys {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 24px;
  }
  .journey {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: 0 0 0 var(--w-thin) var(--edge-quiet);
    font-family: var(--font-body);
  }
  .cover {
    display: grid;
    place-items: end center;
    height: 200px;
    border-radius: 0;
  }
  .inside {
    padding: 24px 28px 28px;
  }
  .inside h3 {
    font-size: 31px;
  }
  .inside p {
    font-size: 18px;
  }
  ol {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 7px 14px;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 16.5px;
    line-height: 1.25;
  }
  ol li {
    display: flex;
    align-items: center;
    gap: 9px;
  }
  ol .emoji {
    font-size: 27px;
  }
  .journey[data-tier='1'] ol {
    gap: 14px;
    margin-top: 22px;
    font-size: 18px;
  }
  .journey[data-tier='1'] ol .emoji {
    font-size: 33px;
  }

  .ideas {
    margin-top: 84px;
    padding-bottom: 60px;
    background: color-mix(in srgb, var(--sun) 24%, var(--bg));
  }
  :global([data-theme='dark']) .ideas {
    background: var(--bg-2);
  }
  .ideas .wrap {
    padding-top: 60px;
  }
  .strip {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 28px;
  }
  .strip article {
    display: grid;
    align-content: start;
    justify-items: center;
    font-family: var(--font-body);
  }
  .strip h3 {
    min-height: 2.3em;
    justify-self: start;
    align-self: end;
    margin: 0 0 10px;
    font-size: 25px;
    text-wrap: balance;
  }

  .page-of-panels {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 34px 26px;
    margin-top: 26px;
  }
  figure {
    margin: 0;
  }
  figure img {
    display: block;
    width: 100%;
    height: auto;
    border-radius: 14px;
    box-shadow: 0 0 0 1.5px var(--edge-quiet);
  }
  figcaption {
    max-width: 46ch;
    margin-top: 11px;
    font-size: 18px;
    line-height: 1.4;
  }
  figcaption b {
    font-family: var(--font-heading);
    font-weight: 600;
  }

  .grown {
    display: grid;
    grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
    gap: 48px 60px;
    align-items: start;
    font-size: 19px;
  }
  .facts p {
    max-width: 56ch;
  }
  .facts ul {
    display: grid;
    gap: 14px;
    margin: 22px 0 0;
    padding: 0;
    list-style: none;
  }
  .facts li {
    max-width: 58ch;
    padding-left: 18px;
    border-left: 4px solid var(--sun);
  }
  .tablet {
    width: 100%;
    height: 560px;
    object-fit: cover;
    object-position: top;
    border-radius: 22px;
    box-shadow: 0 0 0 8px var(--surface-2), 0 0 0 9.5px var(--edge-quiet);
  }
  .faq {
    grid-column: 1 / -1;
  }
  .faq h3 {
    margin-bottom: 14px;
    font-size: 31px;
  }
  details {
    border-top: 1.5px solid var(--line);
  }
  details:last-child {
    border-bottom: 1.5px solid var(--line);
  }
  summary {
    padding: 15px 4px;
    font-family: var(--font-heading);
    font-weight: 600;
    cursor: pointer;
  }
  details p {
    max-width: 70ch;
    margin: 0;
    padding: 0 4px 20px 24px;
  }

  .last {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    gap: 48px;
    max-width: 1124px;
    margin: 90px auto 0;
    padding: 36px 40px 0;
    border-radius: var(--radius-lg);
  }
  .last > div {
    padding-bottom: 46px;
  }
  .last h2 {
    margin-bottom: 20px;
  }
  :global([data-theme='dark']) .last {
    color: #fff;
  }
  .foot {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 8px 32px;
    padding-block: 32px 48px;
    color: var(--ink-soft);
    font-size: 16px;
  }
  .foot p {
    margin: 0;
  }

  @media (max-width: 1000px) {
    .hero {
      grid-template-columns: minmax(0, 1fr);
      gap: 26px;
      margin-inline: 14px;
      padding: 30px 32px;
    }
    .pitch {
      max-width: none;
      justify-self: stretch;
    }
    .pitch p {
      max-width: 46ch;
    }
    .strip {
      grid-template-columns: minmax(0, 1fr);
      gap: 44px;
    }
    .strip article {
      justify-items: stretch;
      width: min(480px, 100%);
      margin-inline: auto;
    }
    .strip h3 {
      min-height: 0;
    }
    .last {
      margin-inline: 14px;
    }
  }
  @media (max-width: 760px) {
    .wrap {
      padding: 60px 18px 0;
    }
    .top {
      padding: 10px 16px;
    }
    .top :global(.masthead) {
      width: 150px;
      height: auto;
    }
    nav {
      gap: 16px;
    }
    /* The footer still has the link to the code. */
    .text:first-child,
    .code {
      display: none;
    }
    .hero {
      padding: 24px 16px 18px;
      text-align: center;
    }
    .pitch p {
      margin-inline: auto;
    }
    .journeys,
    .grown {
      grid-template-columns: minmax(0, 1fr);
    }
    .inside {
      padding: 20px 18px 24px;
    }
    .page-of-panels {
      grid-template-columns: minmax(0, 1fr);
    }
    .pitch {
      padding: 20px 18px 24px;
    }
    .last {
      flex-direction: column;
      align-items: center;
      gap: 0;
      padding-inline: 18px;
      text-align: center;
    }
    .last > div {
      padding-bottom: 22px;
    }
  }
  @media (max-width: 400px) {
    .top,
    nav {
      gap: 10px;
    }
    .top :global(.masthead) {
      width: 132px;
    }
    .text {
      font-size: 16px;
      white-space: nowrap;
    }
  }
</style>
