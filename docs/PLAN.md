# DiscoverAIKids — Product & Build Plan

_Draft v1 for review · 20 December 2026 · Evidence and sources: [RESEARCH.md](RESEARCH.md)_

## Contents
1. [At a glance](#1-at-a-glance)
2. [Goals and non-goals](#2-goals-and-non-goals)
3. [The two tiers](#3-the-two-tiers)
4. [Curriculum](#4-curriculum)
5. [Lesson design](#5-lesson-design)
6. [Quizzes](#6-quizzes)
7. [Rewards and progression](#7-rewards-and-progression)
8. [Visual and interaction design](#8-visual-and-interaction-design)
9. [Technical architecture](#9-technical-architecture)
10. [Roadmap](#10-roadmap)
11. [Risks](#11-risks)
12. [Decisions needed](#12-decisions-needed)

---

## 1. At a glance

| | |
|---|---|
| **What** | An offline desktop app that teaches AI to kids aged 7–14 through short narrated lessons, hands-on "train it yourself" activities, quizzes and badges. |
| **Who** | **Explorers** (ages 7–10) and **Innovators** (ages 11–14). Several child profiles share one computer. A PIN-protected area lets grown-ups follow progress. |
| **Breadth** | The whole field: what AI is · algorithms · data · machine learning · neural networks · vision · speech · language & chatbots · generative AI · reinforcement learning & games · robots & self-driving cars · recommendations · agents · ethics & safety · AI today and the frontier · careers. |
| **Size** | Tier 1: **12 Worlds**, about 36 micro-lessons (~4 h). Tier 2: **16 Labs plus a capstone**, about 55 lessons (~12 h). |
| **Stack** | Tauri 2.13 · Rust · SQLite (`rusqlite`) · Svelte 5 + TypeScript · light/dark themes. |
| **Privacy** | No accounts, no internet needed, no telemetry. Nothing leaves the device. |

---

## 2. Goals and non-goals

**Goals**
- Take kids from "What is AI?" to understanding today's AI well enough to use it wisely, question it and imagine building it.
- Make every concept **something you do, not only something you read.** Each lesson has an interactive activity.
- Keep screens calm, beautiful and uncluttered: one idea per screen.
- Reward real mastery and curiosity in ways that build motivation rather than replace it.
- Look right for each age. Explorers get a playful look; Innovators get one that feels grown-up.
- Work fully offline, safely, on a family or school computer.

**Not in v1** (each one can be revisited later)
- A live AI chatbot. Simulations teach how chatbots work without the risk of unsafe output.
- Cloud sync and accounts, which would trigger COPPA/GDPR obligations.
- Leaderboards, multiplayer, in-app purchases or ads.
- Mobile and tablet builds. Tauri supports them, so this can come later.

---

## 3. The two tiers

The split comes from where several research signals converge: cognitive stage, reading level, the school transition, the AI4K12 bands and kids' strong sense of what looks "too babyish" ([RESEARCH §1](RESEARCH.md#1-how-to-split-ages-714-into-two-tiers)).

| | **Tier 1 — Explorers (7–10)** | **Tier 2 — Innovators (11–14)** |
|---|---|---|
| School stage | US grades 2–5 · UK Years 3–6 | US grades 6–8 · UK Years 7–9 |
| How they learn | Concrete, hands-on, story-led | Abstract reasoning, "what if", debate, building |
| Module unit | **World** (an island on an adventure map) | **Lab** (a node in a skill tree) |
| Lesson length | 5–8 min · 3 lessons per World | 10–15 min · 3–4 lessons per Lab |
| Text | At most 2 short sentences per screen · **narration on by default** · sentence-by-sentence highlight | Short paragraphs, labelled diagrams, charts · narration optional |
| Guide | **Bit**, a friendly robot who appears on every screen | **Bit 2.0**, the same robot "upgraded", who appears only for tips |
| Look | Rounded, bright, illustrated, big buttons | Sleek "mission control": cleaner lines, data visuals, smaller type |
| Quizzes | 4–5 picture-based questions, read aloud, no timer | 6–8 varied questions, including scenarios and "explain why" |
| Path | Worlds 1–5 in order, then 6–11 in any order, then 12 | Core Labs plus a choice of electives (see §4.2) |

**Boundary rules**
- A profile asks for an **age band, never a birth date**. Ages 10–11 can choose either tier.
- A parent can switch a child's tier at any time.
- Finishing Tier 1 triggers **Explorer Graduation**: a certificate, Bit upgrades to Bit 2.0, and an offer to move up to Tier 2, which a parent confirms.
- In Tier 1, optional ⭐ **Challenge cards** give older Explorers more depth without slowing down younger ones.

---

## 4. Curriculum

The curriculum is a **spiral**: every AI4K12 Big Idea appears in both tiers, and Tier 2 goes deeper.
Big Ideas key: **P** Perception · **R** Representation & Reasoning · **L** Learning · **N** Natural Interaction · **S** Societal Impact.
Ethics and safety are woven into every module (§4.4). Every module also has a short **"Meet an AI job"** card.

### 4.1 Tier 1 — Explorers: 12 Worlds

| # | World | Big Idea | What kids learn (in kid words) | Signature activity | Badge |
|---|---|---|---|---|---|
| 1 | **Hello, AI!** | S, R | Some machines just follow rules; AI learns from examples. AI is a tool made by people. It isn't alive and has no feelings. | **Smart or Not?** Sort 12 everyday things (toaster, robot vacuum, voice helper, calculator…) into "just a machine" or "uses AI". Bit explains each one. | AI Spotter |
| 2 | **Robot Recipes** | R | Computers follow exact steps. Order matters. A "bug" is a mistake in the steps. | **Guide Bit**: snap arrow blocks together to steer Bit through a maze. **Sandwich Bot**: a very literal robot follows silly instructions. | Instruction Ace |
| 3 | **How AI Sees** | P | Cameras are AI's eyes. Pictures are made of tiny squares (pixels) that are really numbers. AI spots shapes and patterns. | **Pixel Zoom**: zoom into a photo until the pixels show, then paint a pixel picture and see its numbers. **Shape Hunt**: help Bit find edges and corners. | Super Sight |
| 4 | **How AI Hears & Talks** | P, N | Microphones are AI's ears. Sound is wiggly waves. A voice helper listens for a "wake word", turns speech into words, and talks back with a made-up voice. | **Sound Waves**: see the shape of claps, whistles and words (from recordings; microphone only if a parent enables it). **Wake-Word Game**: tap when Bit should "wake up". | Super Ears |
| 5 | **Teach the Robot** | L | AI learns from lots of labelled examples. More, and more varied, examples give better guesses. AI says how sure it is. | **Fruit Sorter**: label fruit pictures and watch Bit's guesses (and confidence meter) improve on new fruit. Optional parent-enabled webcam version: teach Bit "thumbs up" vs "thumbs down". | Robot Teacher |
| 6 | **Oops! AI Mistakes** | L, S | AI only knows what it was shown. Missing examples cause unfair mistakes. People must check AI's work. | **The Green Apple Problem**: Bit was trained only on red apples and fails on green ones. Kids add varied examples and test again. | Fairness Fixer |
| 7 | **Chatting with Computers** | N | Chatbots guess the next word from patterns in lots of writing. They can sound smart but can also make things up. | **Next-Word Story**: build a silly story by picking from Bit's top next-word guesses (a tiny word-pattern model). **Spot the Fib**: catch the chatbot's made-up fact. | Word Wizard |
| 8 | **AI the Artist** | L, S | AI can make new pictures and music by learning from lots of examples. Artists deserve credit. AI art is a tool, not magic. | **Noise to Picture**: a slider shows a picture appearing out of static. **Mix-a-Monster**: a creature maker that combines learned parts. | Creative Spark |
| 9 | **Robots in the Real World** | P, R | Robots sense, think, then act, over and over. Robot vacuums, self-driving cars and Mars rovers all work this way. | **Rover Rescue**: give a rover simple sense → think → act rules to cross a crater field without bumping into rocks. | Robot Engineer |
| 10 | **Why Did It Pick That?** | L, S | Apps guess what you'll like from what you watched before. You can choose for yourself. | **Be the Recommender**: suggest shows to three characters from what they liked. Then see how picking only "more of the same" makes a bubble. | Choice Champion |
| 11 | **Smart & Safe with AI** | S | Keep personal info private. Ask a grown-up. Check whether something is real. Be kind. | **Safe or Share?** Sort information cards. **Real or Fake?** An image detective game with clues. | Safety Star |
| 12 | **AI Today & Tomorrow** | S | AI helps doctors, farmers, scientists and wild animals. AI is now even helping people build better AI, and people stay in charge and check its work. Jobs will change, and you can help shape it all. | **AI Helper Town**: click around a town to discover AI at work. **The Upgrade Loop**: robots help build the next robot, and kids add "human check" gates. **Dream Helper**: design your own helpful AI. | Future Builder + **Explorer Graduation** |

### 4.2 Tier 2 — Innovators: 16 Labs + Capstone

**Core Labs** (1–5, 13–16) are required. Kids choose **at least 3 electives** from Labs 6–12, which gives them a real say in their path. All electives unlock after Lab 5.

| # | Lab | Type | Big Idea | Key concepts | Signature interactive | Badge |
|---|---|---|---|---|---|---|
| 1 | **What Is AI, Really?** | Core | S, R | Definitions; narrow vs general AI; rules vs learning; history from Turing (1950) and Dartmouth (1956), through the AI winters, Deep Blue, ImageNet, AlphaGo, transformers and chatbots, to agents | **Interactive timeline**. **Is it AI?** debate cards on edge cases (thermostat, spam filter, chess engine) | Historian |
| 2 | **Rules, Logic & Search** | Core | R | Algorithms; decision trees; search (mazes, game trees); expert systems and where hand-written rules break | **Tree Builder**: build a decision tree to classify animals, then test it on tricky cases. **Pathfinder**: watch search spread through a maze | Logic Architect |
| 3 | **Data Is Everything** | Core | R | Features and labels; datasets; images, text and sound as numbers; data quality; embeddings ("similar things sit close together") | **Feature Picker**: choose features that tell cats from dogs. **Word Map**: explore a 2-D map of word meanings | Data Wrangler |
| 4 | **How Machines Learn** | Core | L | Supervised, unsupervised and reinforcement learning; training vs testing; overfitting; k-nearest neighbours; clustering; loss and gradient descent | **k-NN Playground**: place points and choose *k*. **Downhill Ball**: fit a line by hand, then watch gradient descent roll down the "error valley" | Model Maker |
| 5 | **Inside Neural Networks** | Core | L | Neurons as weighted votes; layers; activation; training adjusts weights; deep learning; why GPUs matter | **Neuron Lab**: weight sliders. **Mini Network**: train a small network on 2-D data and watch the decision boundary bend | Neural Navigator |
| 6 | **Computer Vision** | Elective | P | Convolution filters; features from edges to objects; detection; face recognition and its ethics | **Filter Studio**: apply edge and blur filters to images. **Teachable Trainer**: train an image classifier from a parent-enabled webcam or built-in image sets | Vision Engineer |
| 7 | **Speech & Sound** | Elective | P, N | Waveforms → spectrograms; speech-to-text; wake words; text-to-speech; voice cloning and consent | **Spectrogram Viewer**: see sounds as pictures. **Sound Sorter**: train a clap / snap / whistle classifier from recordings, or the microphone if a parent enables it | Sound Scientist |
| 8 | **Language Machines** | Elective | N, L | Tokens; next-token prediction; attention and transformers (intuition); pre-training → fine-tuning → feedback training; prompting; hallucinations; using chatbots well and honestly | **Tiny Text Model**: train a word-pattern model on your own writing, with a "creativity" (temperature) slider. **Attention Highlighter**. **Catch the Hallucination** | Language Lead |
| 9 | **Generative AI** | Elective | L, S | Diffusion (noise → image); music and video generation; creativity and copyright; deepfakes; watermarks and provenance | **Denoise Stepper**. **Deepfake Detective**. **Credit the Creator** scenarios | Creator's Code |
| 10 | **Trial & Error: RL & Game AI** | Elective | L | Agents, rewards, explore vs exploit; Q-learning; reward hacking; game-playing AI | **Grid-World Robot**: watch an agent learn to reach the goal, then tweak the rewards and see whether it finds loopholes | Reward Designer |
| 11 | **Robots & Self-Driving Cars** | Elective | P, R | Sense → plan → act; cameras, radar and lidar; maps and localisation; path planning; simulation to reality; humanoid robots; safety cases | **Drive School**: tune a simulated car's sensors and rules, then handle fog, night and surprises | Robotics Pro |
| 12 | **Recommendation Engines** | Elective | L, S | "People who liked X also liked Y"; optimising for engagement; filter bubbles; taking control of your feed | **Build a Recommender** from a ratings grid, then optimise for "time watched" vs "variety" and compare the results | Feed Master |
| 13 | **AI & Society** | Core | S | Bias audits; privacy and surveillance; energy and water use; jobs; misinformation; laws such as the EU AI Act; honest AI use at school | **Bias Audit**: check a toy admissions model's results by group. **Stakeholder role-play** cards | Ethics Champion |
| 14 | **AI Agents** | Core | N, S | Chatbot vs agent; tools, planning and memory; multi-step tasks; permissions and human oversight; how errors cascade | **Agent Planner**: give a simulated agent a goal, watch its plan and tool use, and decide where it must ask permission | Agent Supervisor |
| 15 | **AI Today & the Frontier** | Core | S, L | AI in science and medicine; what today's systems can and can't do; the AGI debate; **recursive self-improvement** (AI helping build AI) and where it stands; alignment and safety; who makes the rules | **Feedback Loop Simulator** (a clearly labelled toy model, not a forecast): set improvement per generation, bottlenecks and human-check gates, then see the curves. **Perspectives Wall**: compare optimistic, cautious and sceptical views, then post your own | Frontier Thinker |
| 16 | **Careers & Your AI Future** | Core | S | AI jobs: ML engineer, data scientist, robotics engineer, safety researcher, AI ethicist, product designer, policy maker; how AI changes other jobs; skills to start now | **Career Quest**: answer "day in the life" scenario cards. **Skill Map**: build a personal learning path | Future Pathfinder |
| ★ | **Capstone: Build Your Own AI** | Core | All | Pick a problem → choose data → train → test for bias → write a "model card" → present | A guided project using the image, sound or text trainers, exported as a project poster | AI Innovator + **Innovator Certificate** |

### 4.3 Spiral map: how ideas deepen from Tier 1 to Tier 2

| Big Idea | Tier 1 Worlds | Tier 2 Labs |
|---|---|---|
| Perception | 3 Sees · 4 Hears · 9 Robots | 6 Vision · 7 Speech · 11 Robots & Cars |
| Representation & Reasoning | 1 Hello · 2 Recipes | 2 Rules & Search · 3 Data |
| Learning | 5 Teach · 6 Oops · 8 Artist · 10 Picks | 4 How Machines Learn · 5 Neural Nets · 8 Language · 9 Generative · 10 RL · 12 Recommenders |
| Natural Interaction | 4 Hears & Talks · 7 Chatting | 7 Speech · 8 Language · 14 Agents |
| Societal Impact | 1 · 6 · 10 · 11 · 12 | 13 Society · 15 Frontier · 16 Careers, plus a thread in every Lab |

### 4.4 Threads that run through every module
- **Ethics and safety.** Each module asks one "Is this fair? Is this safe?" question that fits its topic.
- **Honest AI.** The guide says plainly what AI can and cannot do. Activities show AI making mistakes.
- **Meet an AI job.** A short card about a real kind of role, never a named real person.
- **Grown-ups corner.** A one-paragraph summary for parents and teachers, two discussion questions, and an unplugged activity to try at home or in class.
- **Word Bank** (Tier 1) / **Glossary** (Tier 2). Every new term gets a picture and a kid-level definition, collected as kids go.
- **"AI Today" freshness.** World 12 and Lab 15 live in a separate content pack with a visible *last updated* date, re-checked before every release. Kid-facing text names no specific AI models.

---

## 5. Lesson design

### 5.1 Principles
1. **One idea per screen.** No walls of text.
2. **Show, then tell.** A picture or interaction comes first, then the words.
3. **Learn by doing.** At least one real interaction per lesson.
4. **Mistakes are safe.** Wrong answers get a hint and another try, never a penalty.
5. **Honest AI.** No magic, no pretending AI is alive.
6. **Calm pace.** No timers in Tier 1. Gentle animations. Plenty of white space.

### 5.2 Lesson anatomy (step types)

| Step | Purpose | Tier 1 | Tier 2 |
|---|---|---|---|
| `story` | Hook: Bit sets up a problem | Illustrated scene, 1–3 speech bubbles | Short scenario, often a real-world case |
| `concept` | One idea | 1–2 sentences, large visual, narrated | Short paragraph and diagram |
| `activity` | Do it | Big drag, tap and sort interactions | Simulations, sliders, building |
| `checkpoint` | One quick question in the lesson | Two big picture choices | Multiple choice, with an explanation |
| `didYouKnow` | Optional fun fact (earns curiosity badges) | ⭐ card | Expandable card |
| `reflect` | Make it personal | "Tell a grown-up…" prompt | Short free-text note, saved privately and never graded |
| `celebrate` | Close the loop | Sparks fly, the progress dot fills | XP gained, progress ring updates |

A module is its lessons plus a **module quiz**, which earns the badge (§6).

### 5.3 Example: Tier 1 · World 5 "Teach the Robot" · Lesson 2 "Lots of Apples"
1. **story**: Bit holds an empty basket. *"I want to sort fruit, but I don't know what an apple looks like. Can you teach me?"*
2. **concept**: *"AI learns from examples. The more examples it sees, the better it guesses."* An animation shows apples flowing into Bit.
3. **activity**: drag 8 fruit pictures into the **Apple** or **Banana** basket. After each one, Bit's guess and confidence meter for a "mystery fruit" updates live.
4. **checkpoint**: *"Bit saw 1 apple. Bit saw 20 apples. Who guesses better?"* Two big picture cards to choose from.
5. **didYouKnow** ⭐: *"Some AIs learned from millions of pictures!"*
6. **celebrate**: +10 Sparks. *"You taught Bit with lots of examples, just like real AI scientists do!"*

### 5.4 Example: Tier 2 · Lab 15 "AI Today & the Frontier" · Lesson 3 "The Loop"
1. **story**: a lab where an AI writes code that helps train its successor. *What could go right, and what could go wrong?*
2. **concept**: what recursive self-improvement means. A plain-language note on where it stands in late 2026: AI does a large and growing share of coding and some research tasks at AI labs, people still set goals and check the results, and experts disagree on how fast it could speed up.
3. **activity**: **Feedback Loop Simulator**. Sliders for improvement per generation, a compute bottleneck and a human-review gate. A chart of "capability over generations" redraws live. The chart is labelled "toy model, not a prediction".
4. **checkpoint**: *"Which change slows the loop the most in this model?"* The answer is explained.
5. **reflect**: *"What rule would you want AI labs to follow? Why?"*
6. **celebrate**: +40 XP.

---

## 6. Quizzes

| | Tier 1 | Tier 2 |
|---|---|---|
| Length | 4–5 questions, drawn from a bank of about 10 per World | 6–8 questions, drawn from a bank of about 14 per Lab |
| Types | Picture choice (2–3 big cards) · thumbs up / thumbs down · drag to match · sort into baskets | Multiple choice · multi-select · put in order · match · "what will the model predict?" · scenario judgement · true/false with a reason |
| Help | Every question is read aloud. After a wrong answer, Bit gives a hint and the child tries again. | One hint per question. Every answer, right or wrong, shows an explanation. |
| Timer | None | None by default. An optional "speed round" is offered only during review. |
| Stars | ★★★ all right first try · ★★ one or two retries · ★ completed | Same rules, based on first-try accuracy |
| Badge | Earned once the quiz is completed. Retries always lead there; no one is locked out. | Needs ≥ 80% first-try accuracy on any attempt. Unlimited retakes, with new questions drawn from the bank each time. |

**Memory Boost.** An optional card on the home screen offers 3 quick questions from modules already finished. Due questions are scheduled with Leitner boxes, and each review earns a small reward. Retrieval practice is the reason; RESEARCH §5 explains why spacing is not oversold.

**Feedback wording**
- ✅ *"Yes! You noticed the robot needed more examples."* (specific, about the method)
- 🔁 *"Not quite. Look at the colours again. Hint: which fruit is green?"*
- Never: "Wrong!", "You failed", or "You're a genius!" (praising the person instead of the effort).

---

## 7. Rewards and progression

Rewards **recognise** learning; they never bribe it. Each element supports competence, autonomy or relatedness ([RESEARCH §5](RESEARCH.md#5-rewards-badges-and-motivation)).

| Element | Tier 1 | Tier 2 |
|---|---|---|
| Points | ✦ **Sparks** | **XP** |
| Earned for | Lessons, activities, quiz stars, Memory Boost, curiosity cards | The same, plus capstone milestones |
| Ranks | Curious Cadet → Gadget Helper → Robot Buddy → Data Detective → AI Explorer | Apprentice → Data Wrangler → Model Maker → AI Engineer → Researcher → AI Innovator |
| Collection | **Sticker album**: a sticker for every badge; empty slots show silhouettes | **Trophy case** plus a skill tree that lights up |
| Customisation | Unlock parts for Bit (colours, antennas, hats) and map themes. Cosmetic only. | Unlock profile themes, Bit 2.0 skins and a lab backdrop. Cosmetic only. |
| Certificates | Explorer Graduation, printable | Innovator Certificate, printable, listing the electives taken and the capstone |

**Badge categories**
- **Module badges**: one per World or Lab, 29 in total (12 + 16 + capstone).
- **Skill badges**: e.g. *Data Chef* (trained 3 models), *Bias Buster* (fixed a biased dataset), *Bug Squasher* (fixed a broken instruction list).
- **Curiosity badges**: e.g. *Curious Cat* (opened 10 "Did you know?" cards), *Word Collector* (25 Word Bank words).
- **Steady badges**: e.g. *Steady Learner* (learned on 5 different days). The days need not be in a row, so there is never anything to lose.
- **Surprise badges**: hidden until earned, e.g. *Rule Breaker* (found the reward loophole in Lab 10). Unexpected recognition does not undermine motivation.

**Deliberately excluded**: loss-based streaks · leaderboards · random loot · countdown pressure · "you'll lose…" messages · pay-to-unlock. **Included**: a gentle break reminder after 25 minutes (a grown-up can change it), and *"Show a grown-up!"* prompts.

---

## 8. Visual and interaction design

### 8.1 Direction
> **Updated December 2026:** the app now has a comic-book look: a Sunday comic for Explorers and a graphic novel for Innovators. [ART.md](ART.md) and `src/lib/design/tokens.css` describe the current artwork, colours and fonts. The notes below are the starting point.

- **Explorers: "Storybook Adventure".** A soft, rounded illustrated world. Every World is an island with its own colour. Big friendly shapes, a lot of white space, Bit on every screen.
- **Innovators: "Mission Control".** The same colour family, but cleaner: thin rules, cards, data visuals and monospace accents for numbers. Bit 2.0 appears in a small tip bubble.
- **Shared:** one design system with two skins, switched with `data-tier="1|2"`. Light and dark themes are switched with `data-theme`.

### 8.2 Theme tokens (starting values; every text pair is checked against WCAG AA in Phase 0)

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#FFF8EE` warm cream (now paper white, `#F8F9FD`) | `#0F1226` night navy (now ocean navy, `#0A1C38`) | App background |
| `--surface` | `#FFFFFF` | `#1A1F3D` | Cards |
| `--ink` | `#1E2245` | `#F3F1FF` | Text |
| `--ink-soft` | `#5A5F80` | `#B9B7D9` | Secondary text |
| `--primary` | `#5B5BD6` indigo | `#8F8CFF` | Buttons and focus (passes AA with white in light mode, and on `--bg` in dark) |
| `--coral` | `#FF7A59` | `#FF8F73` | Accent fills (never body text) |
| `--mint` | `#2BB673` | `#4ED39A` | Correct / success, always shown with ✓ |
| `--sun` | `#FFC23D` | `#FFD166` | Stars and Sparks |
| `--sky` | `#3FB8E8` | `#63C9F2` | Info and links |

Each World or Lab also gets its own accent colour for its island or node, headers and illustrations.
The theme follows the operating system by default. A sun/moon toggle sits in the header and the choice is saved per profile. The window's title bar is switched to match.

### 8.3 Typography (all fonts bundled locally under the SIL Open Font License)

| | Tier 1 | Tier 2 |
|---|---|---|
| Headings | **Fredoka** (rounded) | **Lexend** |
| Body | **Andika** (designed for beginning readers) | **Atkinson Hyperlegible** |
| Body size | 24 px | 18–20 px |
| Click targets | ≥ 64 px | ≥ 44 px |

Line length stays at or below 60 characters. Settings offer a **text size** choice (S, M, L, XL) and an **easy-read font** switch that applies Atkinson Hyperlegible everywhere.

### 8.4 Wireframes

**Tier 1 lesson screen**
```
┌──────────────────────────────────────────────────────────────────┐
│ ‹ World 5 · Teach the Robot          ● ● ◉ ○ ○ ○        ☾    ✕  │
│                                                                  │
│   ┌──────────────────────────────────┐                           │
│   │                                  │    ╭──────────────────╮   │
│   │     large illustration or        │    │ "The more apples │   │
│   │     the interactive area         │    │  I see, the      │   │
│   │                                  │ [Bit] better I guess!"│   │
│   │                                  │    ╰──────────[speak]─╯   │
│   └──────────────────────────────────┘                           │
│                                                                  │
│   AI learns from examples.                        [speak] Read   │
│                                                                  │
│                                              ┌──────────────┐    │
│                                              │   Next  →    │    │
│                                              └──────────────┘    │
└──────────────────────────────────────────────────────────────────┘
```

**Tier 1 home: adventure map**
```
 ✦ 120 Sparks · Robot Buddy                       [Stickers] [Me] [☾]
                                                                 
   (1)──(2)──(3)──(4)──(5)                 done   = gold island      
                        ├──(6)  (7)  (8)   now    = glowing island   
                        ├──(9)  (10) (11)  locked = soft grey        
                        └──────────────(12) ⚑ Graduation              
   [ Memory Boost: 3 quick questions ▸ ]                         
```

**Tier 2 home: mission control**
```
┌ Innovator · Lv 7 Model Maker · 2,340 XP ───────── [Trophies] [Projects] [☾] ┐
│ ▶ Continue: Lab 5 · Inside Neural Networks   (lesson 3 of 4)               │
│                                                                             │
│ CORE      [1 ✓]─[2 ✓]─[3 ✓]─[4 ✓]─[5 ◔]          [13]─[14]─[15]─[16]─[★]   │
│ ELECTIVES  [6 Vision] [7 Speech] [8 Language] [9 GenAI]                    │
│            [10 RL] [11 Robots] [12 Recommenders]      choose at least 3    │
│                                                                             │
│ Memory Boost · 3 questions due ▸            Latest badge: Data Wrangler     │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 8.5 Bit, the mascot
- An original, simple, rounded robot built from layered SVG. It has idle, talking, thinking, cheering and "oops" states, animated with CSS and Svelte.
- **Honest by design.** It says lines like *"I'm a pretend robot made of code and drawings. Real AI doesn't have feelings, but it can be really useful!"* It never claims to feel or want things.
- Bit upgrades to **Bit 2.0** at Explorer Graduation, which gives the tiers story continuity.
- A Rive state-machine version is an optional later upgrade if an animator joins.

### 8.6 Motion and sound
- Transitions are short (200–400 ms) and springy, with purpose: they confirm, guide or celebrate. Nothing flashes.
- The app follows the operating system's **reduced-motion** setting and offers its own in-app switch.
- Sound effects are soft (pop, chime, a short fanfare), with a mute switch. Narration has its own switch. Background music is optional and off by default.

### 8.7 Accessibility checklist
Full keyboard navigation with visible focus rings · ✓ and ✗ icons, never colour alone · WCAG AA contrast · captions for every narrated line · text size and easy-read font settings · reduced motion · Tier 1 works without reading.

### 8.8 Words we use
"Check my answer" (not "submit") · "Nickname" (not "username") · "Try again" (not "incorrect") · "Grown-ups" (the parent area).

---

## 9. Technical architecture

### 9.1 Stack

| Layer | Choice | Why |
|---|---|---|
| Shell | **Tauri 2.13+** | Small, fast native app with Rust behind a WebView2 front end on Windows. |
| Backend | **Rust** | Owns the content, rules, database and grading, so all data stays consistent. |
| Database | **SQLite via `rusqlite`** (bundled) + `rusqlite_migration`, WAL mode | The frontend never runs SQL; it calls typed commands instead. Simple and robust. |
| Frontend | **Svelte 5 + SvelteKit** (`adapter-static`, SSR off) + TypeScript + Vite | Small runtime and built-in transitions and springs suit many small interactive simulations. Tauri has an official guide for it. |
| Typed IPC | `tauri-specta` (or hand-written typed wrappers) | Rust types generate TypeScript bindings, so the two sides cannot drift apart. |
| Styling | Plain CSS with design tokens and scoped component styles | Theming and the two skins come from CSS variables, with no framework lock-in. |
| Simulations | TypeScript, drawn with SVG or Canvas | They must run at 60 fps in the page; round-trips to Rust would be too slow. |
| Camera / microphone ML | TensorFlow.js + MobileNet + k-NN, **bundled locally** and loaded only when needed | The Teachable Machine pattern, fully offline. |
| Narration | Pre-rendered Opus audio from Piper at build time; system voices as fallback | The same good voice everywhere, offline, without shipping a TTS engine. |
| Plugins | `single-instance`, `window-state`, `dialog` (backup and export), `updater` (optional, controlled by a parent) | The minimum needed. |

### 9.2 Architecture overview
```
┌────────────────────────── Svelte 5 UI (WebView2) ──────────────────────────┐
│  Routes: profiles · home map / mission control · module · lesson · quiz   │
│          badges · creations · grown-ups                                    │
│  Lesson player ── renders steps ──► Activity components (sims in TS)       │
│  Theme + tier skin (CSS tokens) · Narration player · Celebration layer     │
└───────────────▲───────────────────────────────────────────┬───────────────┘
                │ typed results (rewards, badges)            │ typed commands
┌───────────────┴──────────────── Rust core ─────────────────▼───────────────┐
│  content: embedded bundle → validated (serde) → served by id               │
│  engine:  progress · quiz grading · XP ledger · badge rules · review queue │
│  db:      rusqlite + migrations (app data folder) · backup / restore       │
│  parent:  PIN (Argon2 hash) · settings · reports                           │
└────────────────────────────────────────────────────────────────────────────┘
```
Rust is the authority for **content and rules**: lessons, correct answers, badge criteria and rewards. Svelte only presents and interacts. Activities report their outcomes (for example `{activity: "fruit-sorter", examples: 12, accuracy: 0.92}`) back to Rust.

### 9.3 Project layout
```
DiscoverAIKids/
├─ src-tauri/
│  ├─ src/
│  │  ├─ main.rs, lib.rs
│  │  ├─ commands/   profiles.rs · content.rs · progress.rs · quiz.rs · review.rs
│  │  │              badges.rs · creations.rs · settings.rs · parent.rs
│  │  ├─ engine/     xp.rs · badges.rs · grading.rs · review.rs · ranks.rs
│  │  ├─ content/    mod.rs (load + validate embedded bundle)
│  │  └─ db/         mod.rs · migrations/ · repo.rs
│  ├─ capabilities/  default.json (locked down)
│  └─ tauri.conf.json
├─ src/                          # SvelteKit app
│  ├─ lib/design/                tokens.css · themes.css · tier1.css · tier2.css
│  ├─ lib/components/            Button · Card · Mascot · ProgressDots · NarrateButton
│  │                             Celebration · Badge · StarRating · Modal
│  ├─ lib/lesson/                LessonPlayer + one component per step type
│  ├─ lib/quiz/                  QuizRunner + one component per question type
│  ├─ lib/activities/            SmartOrNot · MazeBlocks · PixelZoom · FruitSorter
│  │                             NextWordStory · RoverRescue · KnnPlayground
│  │                             NeuronLab · GridWorld · FeedbackLoopSim · …
│  ├─ lib/sims/                  knn.ts · perceptron.ts · mlp.ts · ngram.ts
│  │                             qlearn.ts · gradient.ts · loopsim.ts (unit-tested)
│  ├─ lib/api/                   generated bindings
│  └─ routes/
├─ content/                      # authored by educators and writers
│  ├─ tier1/w01-hello-ai/*.yaml
│  ├─ tier2/l01-what-is-ai/*.yaml
│  ├─ ai-today/                  # updatable pack with a last_updated date
│  ├─ badges.yaml · ranks.yaml · glossary.yaml · cosmetics.yaml
│  └─ schema/                    # JSON Schema for every file
├─ assets/                       fonts · illustrations (SVG) · audio · ml-models
├─ scripts/                      build-content · render-narration · check-content
└─ docs/                         PLAN.md · RESEARCH.md
```

### 9.4 Content system
Lessons are written in **YAML**, which educators can read and comment, and compiled by `scripts/build-content` into one JSON bundle that is embedded in the Rust binary. The compile step checks:
- the schema, and that every id is unique and every reference resolves;
- that every badge can actually be earned, and every quiz bank is large enough;
- **Tier 1 readability limits**: at most 2 sentences and about 20 words per `concept` step, with a readability score of grade 3 or below.

All text sits under keys so the app can be translated later.

```yaml
id: t1.w05.l02
title: Lots of Apples
world: t1.w05
minutes: 6
steps:
  - type: story
    scene: bit-empty-basket
    lines: ["I want to sort fruit, but I don't know what an apple looks like.",
            "Can you teach me?"]
  - type: concept
    text: AI learns from examples. The more examples it sees, the better it guesses.
    visual: apples-into-bit
  - type: activity
    component: FruitSorter
    props: { classes: [apple, banana], examples: 8, mysteryFruit: green-apple }
    complete_when: { labelled_at_least: 6 }
  - type: checkpoint
    question_id: t1.w05.q07
  - type: didYouKnow
    text: Some AIs learned from millions of pictures!
  - type: celebrate
grownups:
  summary: Machine learning means learning patterns from labelled examples…
  discuss: ["What else could you teach a computer by showing examples?"]
```

### 9.5 Data model (SQLite)
```sql
CREATE TABLE profile (
  id          INTEGER PRIMARY KEY,
  nickname    TEXT NOT NULL,
  avatar      TEXT NOT NULL,                    -- JSON: Bit parts and colours
  tier        INTEGER NOT NULL CHECK (tier IN (1, 2)),
  theme       TEXT NOT NULL DEFAULT 'system',   -- system | light | dark
  settings    TEXT NOT NULL DEFAULT '{}',       -- JSON: narration, text size, motion, font
  created_at  TEXT NOT NULL,
  archived    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE lesson_progress (
  profile_id   INTEGER NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
  lesson_id    TEXT NOT NULL,                   -- e.g. t1.w05.l02
  status       TEXT NOT NULL CHECK (status IN ('started', 'completed')),
  step_index   INTEGER NOT NULL DEFAULT 0,      -- where to resume
  started_at   TEXT NOT NULL,
  completed_at TEXT,
  PRIMARY KEY (profile_id, lesson_id)
);

CREATE TABLE quiz_attempt (
  id                INTEGER PRIMARY KEY,
  profile_id        INTEGER NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
  quiz_id           TEXT NOT NULL,
  first_try_correct INTEGER NOT NULL,
  total             INTEGER NOT NULL,
  stars             INTEGER NOT NULL CHECK (stars BETWEEN 0 AND 3),
  answers           TEXT NOT NULL,              -- JSON
  finished_at       TEXT NOT NULL
);

CREATE TABLE review_item (                      -- Memory Boost (Leitner boxes)
  profile_id  INTEGER NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  box         INTEGER NOT NULL DEFAULT 1,
  due_at      TEXT NOT NULL,
  seen        INTEGER NOT NULL DEFAULT 0,
  correct     INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (profile_id, question_id)
);

CREATE TABLE xp_event (                         -- append-only ledger
  id          INTEGER PRIMARY KEY,
  profile_id  INTEGER NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
  amount      INTEGER NOT NULL,
  reason      TEXT NOT NULL,                    -- lesson | activity | quiz_star | review | curiosity
  source_id   TEXT NOT NULL,                    -- e.g. quiz:t1.w05:star3
  created_at  TEXT NOT NULL,
  UNIQUE (profile_id, reason, source_id)        -- a reward can never be given twice
);

CREATE TABLE badge_earned (
  profile_id INTEGER NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
  badge_id   TEXT NOT NULL,
  earned_at  TEXT NOT NULL,
  seen       INTEGER NOT NULL DEFAULT 0,        -- celebration shown yet?
  PRIMARY KEY (profile_id, badge_id)
);

CREATE TABLE activity_result (                  -- feeds skill badges and reports
  id          INTEGER PRIMARY KEY,
  profile_id  INTEGER NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
  activity_id TEXT NOT NULL,
  lesson_id   TEXT NOT NULL,
  metrics     TEXT NOT NULL,                    -- JSON
  created_at  TEXT NOT NULL
);

CREATE TABLE cosmetic_unlock (
  profile_id  INTEGER NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
  item_id     TEXT NOT NULL,
  unlocked_at TEXT NOT NULL,
  PRIMARY KEY (profile_id, item_id)
);

CREATE TABLE creation (                         -- trained models, stories, capstone
  id         INTEGER PRIMARY KEY,
  profile_id INTEGER NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,
  title      TEXT NOT NULL,
  data       BLOB NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE play_session (                     -- break reminders and grown-up reports
  id             INTEGER PRIMARY KEY,
  profile_id     INTEGER NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
  started_at     TEXT NOT NULL,
  ended_at       TEXT,
  active_seconds INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE app_setting (                      -- parent PIN hash, camera/mic allowed,
  key   TEXT PRIMARY KEY,                       -- break minutes, updates enabled
  value TEXT NOT NULL
);
```
The database lives in the app data folder (`%APPDATA%\<app-id>\`). The grown-ups area offers backup and restore as a single file.

### 9.6 Rust commands (the whole API surface)

| Area | Commands |
|---|---|
| Profiles | `list_profiles` · `create_profile` · `update_profile` · `archive_profile` |
| Content | `get_tier_map(profile)` · `get_module(id)` · `get_lesson(id)` · `get_glossary(tier)` |
| Progress | `start_lesson` · `save_step` · `complete_lesson` → `Rewards` · `record_activity` → `Rewards` |
| Quiz | `start_quiz(quiz, profile)` (questions drawn from the bank) · `check_answer` · `finish_quiz` → `QuizResult + Rewards` |
| Review | `get_due_reviews(profile, n)` · `answer_review` → `Rewards` |
| Badges | `list_badges(profile)` · `mark_badges_seen` · `list_cosmetics` · `equip_cosmetic` |
| Creations | `save_creation` · `list_creations` · `delete_creation` |
| Grown-ups | `has_pin` · `set_pin` · `verify_pin` · `get_report(profile)` · `get_settings` · `set_setting` · `export_backup` · `import_backup` |
| Session | `session_heartbeat` → `{ break_due }` |

`Rewards = { xp_gained, total_xp, new_badges[], rank_up?, unlocks[] }`. Every action that earns something returns this, and the celebration layer animates it.

### 9.7 Badge and XP engine
- Badge rules are **declarative**, defined in `badges.yaml`. Examples: `{ module_complete: t1.w05 }`, `{ quiz_stars_at_least: 3, count: 5 }`, `{ activity_metric: fruit-sorter.examples, gte: 20 }`, `{ distinct_days: 5 }`, `{ curiosity_cards: 10 }`.
- After any event, the engine evaluates only the rules that event could affect, inside the same database transaction as the event itself. That makes rewards atomic and idempotent: the `UNIQUE` constraint on the ledger stops anything being awarded twice.
- Ranks come from total XP, using thresholds in `ranks.yaml`.

### 9.8 How the activities are built

| Activity type | Implementation |
|---|---|
| Sorting and matching games | Svelte drag-and-drop with big drop zones, keyboard alternatives and snap-to animation |
| Maze, Sandwich Bot, Rover Rescue | A small interpreter for command blocks running on a grid; step-by-step playback |
| Pixel Zoom, Filter Studio | Canvas image processing in TypeScript (down-sampling, convolution kernels) |
| Fruit Sorter (Tier 1) | k-NN on simple, explainable features (hue, roundness, length), shown as dots on a "pattern map" |
| Teachable Trainer (vision, sound) | TF.js MobileNet embeddings + k-NN; spectrogram features for sound. Frames and audio stay in memory and are never saved unless the child saves a creation. |
| Next-Word Story, Tiny Text Model | A word-pattern (n-gram) model in TypeScript, trained on a curated kid-safe text collection or the child's own writing |
| Noise to Picture, Denoise Stepper | **Pre-rendered** frames, clearly labelled "a picture-making demo" |
| Word Map, Attention Highlighter | Data computed ahead of time and bundled, so the app runs no model at all |
| k-NN, Neuron Lab, Mini Network, Downhill Ball | Small hand-written models in TypeScript (perceptron, 2-layer network, gradient descent), unit-tested |
| Grid-World Robot | Tabular Q-learning with a speed slider and a reward editor |
| Drive School | 2-D top-down simulation with ray-cast "sensors" |
| Build a Recommender | A small ratings grid with similarity scores |
| Bias Audit | A toy dataset with a built-in skew; results by group shown as bars |
| Agent Planner | A scripted, branching simulation, with no real model |
| Feedback Loop Simulator | A small difference equation with a cap and gates, drawn as a chart labelled "toy model" |

### 9.9 Security and privacy
- Strict content-security policy (`default-src 'self'`), no remote content, developer tools off in release builds, and Tauri capabilities limited to the app's own commands plus the few plugins listed above.
- **No network access at all** unless a grown-up turns on updates.
- The camera and microphone are **off until a grown-up enables them**, and every activity that uses them has a non-camera, non-mic alternative.
- The parent PIN is hashed with Argon2. It is a "kid speed bump", not real security, and the plan says so honestly.
- The app collects no names beyond a nickname, no birth dates and no photos unless the child chooses to save a creation.

### 9.10 Testing and quality

| What | How |
|---|---|
| Rust engine | `cargo test`: migrations, grading, XP idempotency, badge rules, review scheduling |
| Simulations | Vitest: the k-NN, network, Q-learning and n-gram code is deterministic with fixed random seeds |
| UI flows | Playwright against the Vite build with Tauri IPC mocks (`@tauri-apps/api/mocks`) |
| Content | `check-content`: schema, references, reachability, readability limits |
| Accessibility | axe-core in end-to-end tests, plus manual keyboard and screen-reader passes |
| Real kids | Usability sessions in every phase. Children aged 6–8 test in pairs, as NN/g recommends. Measure completion and confusion points, and ask "what was your favourite part?" |

### 9.11 Packaging and size
- **Windows first**: NSIS and MSI installers. WebView2 is already present on Windows 11. macOS and Linux follow later; this needs a cross-platform check of camera and microphone permissions.
- Code-signing certificate for release builds.
- Size budget, roughly: app ~15 MB + MobileNet (~10–15 MB, loaded on demand) + narration (~30–40 MB of Opus audio) + illustrations ≈ **60–80 MB** in total.

---

## 10. Roadmap

| Phase | Builds | Done when |
|---|---|---|
| **0 · Foundations** | Tauri + SvelteKit scaffold · design tokens · light/dark themes and both tier skins · SQLite and migrations · profile picker · content pipeline with validation · **spikes**: camera and mic in WebView2, offline TF.js, narration quality, typed IPC | The app launches, a profile can be created, the theme toggles, one sample lesson renders from YAML, and progress survives a restart |
| **1 · Vertical slice** | Lesson player (all step types) · quiz engine · rewards, badges and celebrations · Tier 1 map · Tier 2 mission control · basic grown-ups area · content: **Worlds 1, 5, 6** and **Labs 1, 4** | Playtests with 3–5 kids per tier show they can finish without adult help and want to continue |
| **2 · Tier 1 complete** | All 12 Worlds · narration audio · sticker album · Bit customiser · Word Bank · Memory Boost · Explorer Graduation | An educator has reviewed all Tier 1 content, and a second playtest round passes |
| **3 · Tier 2 complete** | Labs 2–16 · capstone · trophy case and skill tree · glossary · Innovator Certificate | An educator has reviewed all Tier 2 content, and the "AI Today" pack has been fact-checked |
| **4 · Polish & release** | Accessibility audit · performance · grown-up reports · backup and restore · signed installer · optional updater | Release candidate passes every check in §9.10 |

---

## 11. Risks

| Risk | Mitigation |
|---|---|
| **Writing the content is the biggest job** (about 90 lessons, 28 quiz banks) | Lock the lesson template and checks first. Build the vertical slice before scaling up. Have educators review each phase. |
| Art quality: code-made SVG is good, but a professional illustrator would be better | Build a consistent SVG style system now. Leave room to swap in illustrator or animator work later without code changes. |
| Camera or microphone fails in WebView2, or needs a secure context | Phase 0 spike. Non-camera, non-mic paths exist for every activity anyway. |
| Narration voice sounds robotic, or its license is restrictive | Compare voices in Phase 0. Fall back to recording a human voice. |
| Kids come to think AI is alive | The mascot's honesty lines, the "AI makes guesses" thread, and activities that show AI failing. |
| The "AI Today" module goes out of date | Separate content pack with a last-updated date, a refresh before every release, and no model names. |
| Frontier and jobs topics make kids anxious | Calm, hopeful framing focused on agency. Grown-ups corner notes for those modules. |
| Scope creep | Core and elective split in Tier 2. Phase gates with clear exit criteria. |

---

## 12. Decisions needed

| # | Decision | Recommendation |
|---|---|---|
| 1 | Tier split and names | **Explorers 7–10 / Innovators 11–14**, with a flexible boundary |
| 2 | Frontend framework | **Svelte 5**. React 19 is fine if you prefer it; the rest of the plan stays the same. |
| 3 | Webcam and microphone activities | **Include them, off by default, enabled by a grown-up.** The alternative is to leave them out entirely. |
| 4 | Narration voice | **Pre-rendered neural voice (Piper)**. A recorded human voice costs more but sounds warmer. |
| 5 | Platforms | **Windows first**, then macOS and Linux |
| 6 | Mascot | A robot named **"Bit"**, unless you have a character in mind |
| 7 | Language | **English** at launch, with all text ready for translation |
