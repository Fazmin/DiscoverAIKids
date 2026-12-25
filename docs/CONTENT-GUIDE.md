# Writing a World or Lab

How to add a module to Discover AI Kids: the content file, its activities, and the checks that must pass.
The curriculum itself (what each module teaches) is in [PLAN.md §4](PLAN.md#4-curriculum); lesson design rules are in [PLAN.md §5–7](PLAN.md#5-lesson-design).

## Contents
1. [Where things go](#1-where-things-go)
2. [The module file](#2-the-module-file)
3. [Steps](#3-steps)
4. [Questions](#4-questions)
5. [Words](#5-words)
6. [Module badges](#6-module-badges)
7. [Writing for Explorers (ages 7–10)](#7-writing-for-explorers-ages-710) · [Writing for Innovators (ages 11–14)](#writing-for-innovators-ages-1114)
8. [Building an activity](#8-building-an-activity)
9. [Concept visuals](#9-concept-visuals)
10. [UI solvers](#10-ui-solvers)
11. [Checks](#11-checks)

---

## 1. Where things go

| What | Where | Notes |
|---|---|---|
| Module list (title, colour, badge, prerequisites) | `content/tier1/_modules.yaml`, `content/tier2/_modules.yaml` | Already lists every module. A module shows as "coming soon" until it has a content file. |
| One module's lessons, quiz and notes | `content/tier1/wNN-<slug>.yaml`, `content/tier2/lNN-<slug>.yaml` | `module:` must match an id in `_modules.yaml`. |
| Badges shared by many modules | `content/badges.yaml` | |
| An interactive activity | `src/lib/activities/<Name>.svelte` | Found automatically by file name. Shared pieces go in `src/lib/activities/parts/`. |
| A concept illustration | `src/lib/visuals/<Name>.svelte` | Found automatically by file name. |
| Simulation logic (models, scoring) | `src/lib/sims/<name>.ts` + a test in `src/lib/sims/*.test.ts` | Pure TypeScript, seeded, unit-tested. |
| How the UI tour plays an activity | `scripts/ui/solvers/<Name>.mjs` | One per activity. See §10. |

Good examples to copy: `content/tier1/w01-hello-ai.yaml` (sorting), `content/tier1/w05-teach-the-robot.yaml` (a custom activity), `src/lib/activities/SortGame.svelte`, `src/lib/activities/FruitSorter.svelte`.

## 2. The module file

```yaml
module: t1-w03                 # id from _modules.yaml
intro: "Bit's line on the module page."
summary: One sentence for the module page and the grown-ups area.
updated: 2026-12               # optional; only for fast-changing "AI Today" content

grownups:
  summary: >-
    A short paragraph for parents and teachers: what this teaches and why.
  discuss:                     # exactly two good questions
    - A question to talk about together?
    - Another one?
  unplugged: An activity to do at home or in class without a screen.

job:                           # "Meet an AI job": a kind of role, never a named person
  title: Computer Vision Engineer
  icon: "📷"
  text: Two short sentences about what they do.

badges: []                     # optional extra badges for this module (§6)

lessons:                       # 3 lessons for a World; 3–4 for a Lab
  - id: l1
    title: Tiny Squares
    minutes: 5
    words: []                  # Word Bank entries this lesson introduces (§5)
    steps: [...]               # §3

checkpoints: [...]             # questions used by `checkpoint` steps (§4)

quiz:
  show: 5                      # questions per attempt: 5 for a World, 7 for a Lab
  questions: [...]             # the bank: about 10 for a World, about 14 for a Lab
```

Ids are short and local (`l1`, `c2`, `q7`). The build prefixes them with the module id.

**Quote text that contains a comma inside `{ … }`.** In `{ text: Up, right, emoji: "⬆️" }` the comma ends the text, so a child would see only "Up". Write `{ text: "Up, right", emoji: "⬆️" }`. The build rejects the unquoted form.
A Tier 1 quiz always awards the badge once completed; a Tier 2 quiz needs 80% on the first try.

## 3. Steps

Every lesson has at least three steps and ends with `celebrate`. Aim for 5–8 steps and **at least one activity** per lesson.

| `type` | Fields | Use it for |
|---|---|---|
| `story` | `lines: [..]` (1–3), `mood:` idle · talk · think · cheer · oops · wave | Bit sets up a problem |
| `concept` | `title`, `text`, `emoji` or `visual`, `challenge: true` (optional, Tier 1 "⭐ Challenge" card that may be longer) | One idea per screen |
| `activity` | `component`, `title`, `instructions`, `props` | Doing something. `props` is passed to the component as-is. |
| `checkpoint` | `question: c1` | One quick question from `checkpoints` |
| `didYouKnow` | `emoji`, `text` | An optional fun fact (counts toward curiosity badges) |
| `reflect` | `prompt` | Tier 1: "Tell a grown-up…". Tier 2: a private note. |
| `celebrate` | `text` | Closing line; the reward is added automatically |

## 4. Questions

Checkpoints and quiz questions share one format. Each needs `id`, `kind`, `prompt`, `hint` (shown after a wrong try) and `explain` (shown after the right answer). Optional `picture: "🍎"` shows a big emoji above the prompt.

| `kind` | Fields | Notes |
|---|---|---|
| `choice` | `options: [{ text, emoji }]`, `answer: <index>` | 2–3 options for Explorers, with emoji |
| `truefalse` | `answer: true/false` | Shown as 👍 / 👎 for Explorers |
| `multi` | `options` (3+), `answers: [indices]` | "Pick all that…". Tier 2 mostly. |
| `order` | `items` in the **correct** order | The app shuffles them |
| `sort` | `bins: [{ text, emoji }]`, `items: [{ text, emoji, bin }]` | Drag into baskets |

Every prompt must be unique across the whole app: the UI tour finds answers by prompt text.

Feedback wording ([PLAN §6](PLAN.md#6-quizzes)): praise the method, not the person. `explain` starts with something like "Yes!" or "Right!" and says *why*. `hint` points at the idea without giving the answer. Never "Wrong!", "You failed" or "You're a genius!".

## 5. Words

Each lesson lists the new terms it introduces. They are collected into the child's **Word Bank** (Tier 1) or **glossary** (Tier 2) when the lesson is finished.

```yaml
words:
  - { term: Pixel, emoji: "🟦", text: A tiny square of colour. Pictures are made of lots of them. }
```

- 1–3 words per lesson; each term appears only once per tier.
- Explorer words need an emoji and a definition of at most 20 words and 2 sentences.

## 6. Module badges

Skill and surprise badges that belong to one module can live in its file instead of `badges.yaml`. They use the same fields; the tier defaults to the module's.

```yaml
badges:
  - id: bug-squasher           # globally unique
    name: Bug Squasher
    description: Fixed a broken list of steps.
    icon: "🐞"
    color: "#FF7A59"
    category: skill            # skill · curiosity · steady · surprise
    hidden: false              # surprise badges are usually hidden: true
    rule: { type: activityMax, activity: GuideBit, metric: bugsFixed, atLeast: 1 }
```

Rule types: `modulePassed { module }` · `modulesPassed { atLeast }` · `lessonsCompleted { atLeast }` · `quizStars { atLeast, count }` · `activityTotal { activity, metric, atLeast }` (sum over every run) · `activityMax { activity, metric, atLeast }` (best run) · `distinctDays { atLeast }` · `curiosityCards { atLeast }` · `wordsCollected { atLeast }`.

Activity rules read the numbers an activity passes to `oncomplete` (§8). Badges recognise effort and curiosity; they never require speed, streaks or perfection.

## 7. Writing for Explorers (ages 7–10)

The build **fails** if Explorer text is too long:

| Text | Limit |
|---|---|
| Story line | 20 words |
| Concept text | 25 words and 2 sentences (unless `challenge: true`) |
| Activity instructions | 22 words |
| Question prompt | 22 words |
| Word definition | 20 words and 2 sentences |

It also **warns** above roughly grade 4.5 reading level; aim for grade 3. Short words, short sentences, present tense.

Voice and honesty:
- **One idea per screen.** Show, then tell. Every lesson has something to do.
- **Honest AI.** AI is a tool made by people. It makes guesses, it can be wrong, and it has no feelings. Bit never claims to feel, want or think like a person ("I'm a pretend robot made of code and drawings").
- **No real names.** Never name a specific AI product, model, company or real person in kid-facing text. Say "a voice helper", "a chatbot", "a photo app".
- **Kind and calm.** No timers, no "you'll lose…", nothing scary. Frontier and jobs topics are hopeful and about the child's agency.
- **Safety.** Never ask a child to type or say personal information. Activities about privacy use pretend characters.
- **Words we use:** "Check my answer" (not "submit"), "Nickname" (not "username"), "Try again" (not "incorrect"), "Grown-ups" (the parent area), "Sparks" (Tier 1 points), "XP" (Tier 2).
- Bit's lines inside activities follow the same rules, even though the build cannot check them.

### Writing for Innovators (ages 11–14)

A Lab is the Tier 2 version of a World: 3–4 lessons of 10–14 minutes, 5–9 steps each, at least one activity per lesson, 3–5 checkpoints, a quiz bank of **about 14 questions** (`show: 7`, pass mark 80% on first tries), `grownups`, `job`, and 2–3 glossary `words` per lesson.

The build **fails** above these limits, and warns above roughly grade 10:

| Text | Limit |
|---|---|
| Story line | 30 words |
| Concept text | 80 words and 4 sentences |
| Activity instructions | 35 words |
| Question prompt | 40 words |
| Glossary definition | 30 words and 2 sentences |

Voice:
- **Real and precise.** Use real-world cases, correct terms (with a glossary entry the first time) and numbers. Say what is known, what is uncertain and where experts disagree; present disagreements fairly, without telling students what to conclude.
- **Show the mechanism.** Every Lab lets students change something and see the model respond: a slider, a dataset, a rule, a reward.
- **Names.** Historical figures (Alan Turing) and landmark systems before 2020 (Deep Blue, ImageNet, AlphaGo) are fine. Never name current AI products, models or companies, or living people.
- **Hopeful and agency-focused** on jobs, risks and the future; nothing designed to alarm.
- **Questions:** every answer shows an explanation, right or wrong, and there is one hint per question. Good kinds: "what will the model predict?", scenario judgement, multi-select, ordering a pipeline, true/false with the reason in the explanation.
- `reflect` steps are private free-text notes. Never ask for personal information; ask for opinions and ideas.

### Every module: "Fair and safe?"

Every World and Lab has one "Fair and safe?" moment that fits its topic: a `concept` step with `title: Fair and safe?` and `visual: FairSafe`, followed by a checkpoint. In Labs it can be a real dilemma (who is harmed if this model is wrong? who should decide?).

## 8. Building an activity

An activity is a Svelte 5 component (runes) in `src/lib/activities/`. The lesson player gives it:

```ts
type ActivityProps = {
  props: Record<string, any>;   // the step's `props:` from YAML; document the shape in a comment at the top
  tier: number;                 // 1 Explorers, 2 Innovators
  color: string;                // the module's accent colour
  avatarColor: string;          // the child's Bit colour: pass to <Bit color={avatarColor} />
  oncomplete: (metrics: Record<string, number>) => void;
};
```

- **Call `oncomplete(metrics)` when the goal is reached.** It unlocks "Next" and saves the metrics (numbers only) for badges. It may be called again later with better numbers.
- The goal must always be reachable: no fail states that lock a child out, no time pressure. Wrong moves get a kind hint from Bit and another try.
- Start with a header comment: what the child does, the `props` shape and the `metrics` it reports (see `SortGame.svelte`).
- Read `props` once at the start (the component is re-created for every step); add `// svelte-ignore state_referenced_locally` above such lines.
- Show Bit's feedback with `<Bit size={tier === 1 ? 70 : 54} mood=... color={avatarColor} upgraded={tier === 2} />` and a short line in an `aria-live="polite"` element. Keep the live element itself in place and change only its text (wrap a `{#key}` block inside it, never around it), or screen readers and narration miss the change.
- **Explorers hear Bit's replies.** Whatever an Explorer activity shows in its `aria-live` region is read aloud from a recording: its first words after the step's instructions, then every change. So every reply must be recordable ahead of time: no nicknames, no free text the child typed, no counts without an upper limit. List every form a templated reply can take in `src/lib/voice/variants.js` (one function per activity); `variants.test.ts` fails until the wording there matches the component. Then run `npm run narration`.
- Accessible names start with what a control shows (WCAG 2.5.3): prefer the button's own text, with `visually-hidden` extras, to an `aria-label` that rewords it. Mark decorative emoji `aria-hidden="true"`. An `aria-label` on a `div` or `span` needs a role (`img`, `group`).
- Sounds: `import { sfx } from '$lib/sound'` → `sfx.pop()` on taps, `sfx.chime()` on success, `sfx.soft()` on a miss, `sfx.fanfare()` at the end.
- Randomness must be **seeded** (`seeded`, `shuffled` from `./types`, or `$lib/sims/random`) so the activity looks the same every time and tests are stable.
- A bright colour used **as text** (`--mint`, `--coral`, `--rose`, `--sky`, `--accent`, a module colour) fails contrast on light backgrounds. Write `color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));`, which darkens it in light and lightens it in dark.
- Use design tokens only, so light and dark both work: `--bg --bg-2 --surface --surface-2 --ink --ink-soft --ink-faint --line --primary --primary-soft --primary-ink --accent` (the module colour) `--coral --mint --mint-soft --mint-ink --sun --sun-soft --amber-ink --rose --rose-soft --sky --radius --radius-sm --radius-lg --radius-pill --w-thin --w-line --w-bold --edge --edge-quiet --shadow-sm --shadow --shadow-lg --pop-sm --pop --pop-lg --font-display --font-heading --font-body --font-mono --fs-body --fs-small --fs-tiny --fs-h1..3 --dur --dur-fast --dur-slow --ease-out --ease-spring`. Animations available: `pop-in`, `fade-up`, `wiggle`.
- **Look:** follow [ART.md](ART.md). Keep outlines light: a thin quiet line for cards and notes, a 2 px ink line only for things you press. After using a new emoji, run `npm run art`.
- Use class objects/arrays (`class={['card', { on }]}`), not `class:`; use `{const x = ...}` tags if needed, not `{@const}`.
- Explorers: click targets at least 64 px, big emoji, very few words. Innovators: 44 px, denser is fine; show numbers with `--font-mono`, label axes and units, and prefer real measurements (accuracy, loss, counts) to decoration.
- Name shared pieces after their activity (`parts/NeuronLab-Chart.svelte`, or a folder `parts/NeuronLab/`), so parallel work never collides.
- Keyboard: every control is a real `<button>` or `<input>`; dragging always has a tap/click alternative.
- `[data-motion='reduced']` turns animations off globally; animations driven by JavaScript (requestAnimationFrame) should check `matchMedia('(prefers-reduced-motion: reduce)')` or `document.documentElement.dataset.motion === 'reduced'` and jump to the end state.
- The app has **no network**. Never fetch anything. Build pictures from SVG, emoji or canvas drawing. Anything "pre-rendered" is generated in code.
- **Camera and microphone are off** unless a grown-up allows them, and every such activity must work fully without them (use synthesised or drawn examples). Don't use them in Phase 2.
- The activity area is about 1080 × 520 px at the smallest window size; don't rely on scrolling. On an iPad held upright it is about 700 px wide and much taller: add a `@media (max-width: 1000px)` rule that puts the picture above the controls instead of beside them (see `RoverRescue.svelte`), and check it with `scripts/ui/layout.mjs` at `UI_DEVICE=744x1133` (see [APPLE.md](APPLE.md#testing-on-a-mac)).
- Dragging uses pointer events with `touch-action: none` on the drag area and `setPointerCapture`, so it works with a finger on iPad as well as a mouse.
- Put non-trivial logic in `src/lib/sims/` with a Vitest test.

## 9. Concept visuals

A concept step can use `visual: Name` instead of an emoji: a small Svelte component in `src/lib/visuals/Name.svelte` that receives `{ tier, color }` and fills a box about 400 × 260 px. Make sure it reads in light and dark, and on a phone.

There are two kinds:

- **A picture** shows the idea with gentle animation.
- **A picture to poke** lets the child change one thing and see what happens. Use it when the idea is a cause and an effect ("too few examples, so it guesses wrong"). Build it with `parts/Figure.svelte`, which gives it a frame, a row of controls and one line saying what just happened.

For a picture to poke:

- One control, one effect. More than that is an activity.
- It must make sense before anything is pressed, and nothing depends on it: the child can always press Next.
- Work the result out, don't draw it. If it shows a model learning or failing, run a real one, and test it if it's more than a few lines (`overfit.test.ts`).
- Say what happened in words as well as colour.

### Words to tap

Every word taught so far in the tier (each lesson's `words`, up to and including this lesson) is found in concept text automatically and underlined; tapping one shows its meaning. The first use in a step is marked. There is nothing extra to write, but a word is only found if the text uses the same form (a plural "s" is fine).

## 10. UI solvers

The UI tour (`scripts/ui/tour.mjs`) plays every lesson in the real app. For each activity it loads `scripts/ui/solvers/<Component>.mjs`:

```js
// Plays the activity to completion, as a child would, using Playwright.
export default async function (page, props, hook) {
  for (const item of props.items) {
    await page.locator('.my-card', { hasText: item.text }).first().click();
    await page.waitForTimeout(120);
  }
}
```

It runs once the activity is on screen; afterwards the step's "Next" button must be enabled. Use stable class names or roles in the component so the solver can find things, and keep waits short (animations are near-instant during the tour).

## 11. Checks

Run all of these before saying a module is done:

```sh
npm run content   # builds and validates content (fails on errors; read the warnings too)
npm run check     # svelte-check: must report 0 errors and 0 warnings
npm test          # Vitest: sims, and every activity/visual named in content exists
npm run test:rust # cargo test: includes "every authored question accepts its own answer"
npm run narration # records narration for new or changed Explorer lines (see NARRATION.md)
node scripts/ui/a11y.mjs  # with the app running: WCAG 2.2 A/AA and keyboard focus on every screen and activity
```

On a Mac, run the tour and the audit with `UI_ENGINE=webkit` (and the tour once more with `UI_DEVICE="iPad (gen 7)"` for the iPad layout check); see [APPLE.md](APPLE.md#testing-on-a-mac).
