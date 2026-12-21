# DiscoverAIKids — Research Summary

_Compiled 20 December 2026. Companion to [PLAN.md](PLAN.md)._

This document records what the research found and how each finding shapes the app. Every design decision in the plan traces back to a section here.

---

## 1. How to split ages 7–14 into two tiers

Several independent signals change between ages **10 and 11**. That is where the split goes.

| Signal | Ages 7–10 | Ages 11–14 |
|---|---|---|
| **Cognitive stage** (Piaget) | Concrete operational (~7–11). Learns best through hands-on, visible examples. Abstraction is the main limit. | Formal operational emerging (~11+). Can reason about hypotheticals, abstract rules and "what if" scenarios. |
| **Reading** (Chall's stages, established literature) | Ages 7–9 are still *learning to read*; around 9–10 they shift to *reading to learn*. A 7-year-old cannot be expected to read paragraphs. | *Reading to learn*. Handles short paragraphs, labels, charts and diagrams. |
| **School structure** | US grades 2–5 / UK Years 3–6 (primary). | US grades 6–8 (middle school) / UK Years 7–9 (KS3). |
| **AI curricula** | AI4K12 **3–5** band (plus K–2 basics for the youngest). | AI4K12 **6–8** band; Experience AI's **11–14** units. |
| **Computer use** (NN/g) | Ages 6–8 can do simple clicks and basic typing. Dragging, scrolling and clicking small things with a mouse or trackpad is hard. | From about 9, more advanced interactions are possible. Interfaces still need to be simpler than for adults. |
| **Identity** | Likes characters, stories and playful visuals. | Strongly rejects anything that looks "for little kids". The second tier needs a different, more grown-up visual style, not just harder content. |

**Recommendation**

- **Tier 1 — "Explorers", ages 7–10**
- **Tier 2 — "Innovators", ages 11–14** (up to the start of high school)

**Caveats that shape the design**
- Piaget's ages are approximate and his stage theory has critics. Individual children vary a lot. The boundary must be flexible: a 10–11-year-old can pick either tier, a parent can switch tiers, and Explorers who finish Tier 1 "graduate" into Tier 2.
- A 7-year-old and a 10-year-old read very differently. Tier 1 must work with **narration and pictures alone**, with text as a support. Optional "challenge" cards keep older Explorers engaged.

---

## 2. What to teach: curriculum frameworks

Three frameworks and two leading free programs agree closely, which gives a solid basis for the curriculum.

| Source | What it contributes |
|---|---|
| **AI4K12 "Five Big Ideas"** (US, CSTA/AAAI) | The content backbone: **1 Perception · 2 Representation & Reasoning · 3 Learning · 4 Natural Interaction · 5 Societal Impact.** Progression charts for grade bands K–2, 3–5, 6–8 and 9–12. |
| **UNESCO AI Competency Framework for Students** (2024) | 12 competencies in four dimensions: **human-centred mindset, ethics of AI, AI techniques & applications, AI system design.** Three levels: **Understand → Apply → Create.** |
| **OECD / European Commission AILit framework** — *Empowering Learners for the Age of AI* (final, 18 June 2026) | Four domains for primary and secondary students: **engaging with, creating with, managing, and designing/shaping AI.** Stresses using AI critically, not only knowing how it works. |
| **MIT RAISE — Day of AI** | Free K–12 lessons (30–60 min) built as a **spiral curriculum**: the same ideas return at each grade band with more depth. Licensed under Creative Commons; check the license terms before adapting anything. |
| **Experience AI** (Raspberry Pi Foundation + Google DeepMind) | Units for ages 11–14 (Foundations of AI, Understanding AI, Solving problems with AI), an LLM lesson, and AI-safety lessons in development. Lessons are taught in order and each builds on the last. |

Well-known interactive tools such as Teachable Machine, TensorFlow Playground and Quick, Draw! all teach through one hands-on pattern: **you train it and watch it learn.**

**Takeaways for the app**
1. **Spiral, don't silo.** Both tiers cover all five Big Ideas. Tier 2 revisits each one more deeply.
2. **Ethics belongs in every module**, not only one module at the end. Bias appears as soon as kids train their first model.
3. **"Train your own model" is the signature activity.** Every framework and program uses it.
4. **Understand → Apply → Create** becomes *Learn → Play → Build* inside every lesson. Tier 2 ends with a capstone "Create" project.

---

## 3. What kids get wrong about AI

- **Edinburgh study (166 children aged 6–11):** about 3 in 10 believed a smart speaker could think for itself, and 4 in 10 were unsure. Most knew it was a machine, but about two-thirds thought it might think like a human.
- **Finnish 5th and 6th graders:** a common misconception was that AI has its own emotions or personality, or is a "lifeform". The researchers warn that **"humanizing" AI makes these misconceptions worse.**
- **Children aged 7–11** place robots in a category between people and computers, even after being told what robots can and cannot do.

**Implications**
- The mascot must be **honest about being a program.** It is a friendly guide that regularly says it is "made of code and drawings" and has no real feelings. It should never pretend to be a person.
- Tier 1 repeats three core messages: **AI is a tool made by people · AI learns patterns from examples · AI makes guesses and can be wrong.**
- **Show AI failing**, with the child fixing it. That corrects the idea that AI is magic or never makes mistakes.
- There is **no live chatbot** in v1. Kids learn how chatbots work through simulations, which avoids unsafe output and makes the "it's guessing the next word" lesson concrete.

---

## 4. Designing screens for kids

- **NN/g** studies children in three age bands (3–5, 6–8, 9–12). Its key findings: young children struggle with fine mouse control; kids judge sharply whether something looks "for my age"; and even 11-year-olds need simpler screens than adults.
- **Words:** kids' UX guidance reports that words like "submit" and "username" confuse young children. Use **"Check my answer"** and **"Nickname"** instead.
- **Typography:** sans-serif type, open letter spacing, and no condensed or decorative fonts.
  - **Andika** (SIL) was designed for beginning readers. It has clear single-storey *a* and *g*, the shapes children learn to write.
  - **Atkinson Hyperlegible** (Braille Institute) makes easily confused characters look clearly different.
  - **Lexend** is designed for reading comfort, but the evidence for early readers is weaker.
  - OpenDyslexic has mixed evidence. Every source says to test fonts with real kids.
- **Screens and controls:** large targets, one idea per screen, audio for young readers, and no reliance on colour alone (colour-blind safety).

---

## 5. Rewards, badges and motivation

| Finding | Source | Design consequence |
|---|---|---|
| Gamification has **small-to-medium positive effects** on learning, and works better when tailored to children's development. | Sailer & Homner (2020) meta-analysis; 2025 early-childhood meta-analysis | Rewards are worth having, but the content and interactions carry the learning. |
| **Expected, tangible rewards for doing a task can undermine intrinsic motivation, and more strongly in children.** Verbal and informational feedback *increases* motivation. | Deci, Koestner & Ryan (1999), *Psychological Bulletin* 125(6) (established literature) | Badges **recognise mastery and curiosity**; they are not bribes. Many badges are surprises. The main reward is the specific "you figured it out" feedback. |
| Motivation grows from **competence, autonomy and relatedness** (Self-Determination Theory). | SDT literature; 2023 meta-analysis on gamification and intrinsic motivation | Visible mastery (competence). Choice of path and robot customisation (autonomy). "Show a grown-up" prompts and family discussion cards (relatedness). |
| **Retrieval practice works in real primary classrooms**; the benefit of spacing was less clear there. | Franzoi et al. (2025), *Frontiers in Psychology* | A quiz after every module. Feedback on every answer and retry until correct. Optional short "Memory Boost" reviews, without promising that spacing helps. |
| Praising effort and strategy builds persistence; praising "being smart" does the opposite. | Mueller & Dweck (1998) (established literature) | Feedback praises the method: "You added more examples, just like a real AI scientist!" |
| The UK **Children's Code** (standard 13) prohibits harmful nudge techniques and encourages nudges towards wellbeing, such as taking breaks. | ICO Age Appropriate Design Code | **No loss-based streaks, loot boxes, leaderboards or guilt messages.** Gentle break reminders, with a time setting parents can change. |

---

## 6. Where AI stands now (for the "AI Today" module)

The curriculum covers the whole field: what AI is, data, machine learning, neural networks, vision, speech, language, generative AI, robots, recommendations, agents, ethics, safety and careers ([PLAN.md §4](PLAN.md#4-curriculum)). This section supports only the one module near the end about where AI is today. RSI is one topic in that module, not the endpoint of the course.

**Recursive self-improvement (RSI)** means AI systems helping to build better AI systems. Those better systems can then help build even better ones, creating a feedback loop.

**Status as of late 2026** (sources are think-tank reports, preprints and lab self-reports; key figures are not independently verified):
- RAND and the Forecasting Research Institute have both published reviews asking **how close RSI is**. The common picture: AI now does a large and growing share of the coding and some research tasks at frontier labs, such as debugging training runs. However, humans still set direction and check results. No one has shown unrestricted self-improvement.
- Frontier labs' safety frameworks (OpenAI, Anthropic, Google DeepMind) all track **automated AI R&D** as a risk category with thresholds. As of early November 2026, OpenAI and Anthropic reportedly had not said they had crossed theirs.
- **Experts disagree.** Some think the loop mainly speeds up progress within today's limits. Others think it could unlock new capabilities. Many call for more transparency.
- The broader trend is **AI agents**. By late 2026, agent-driven requests dominated traffic on major model platforms (OpenRouter's *State of AI 2026*).

**How to teach it to kids**
- The loop is **partly real today**. Humans still steer it and check its work. Whether and how fast it speeds up is an **open debate**, and kids are invited to form their own view.
- Use a **calm, hopeful, agency-focused tone.** People are working on AI safety, and kids could become those people. No doom framing.
- **This content goes stale fast.** It lives in a separate, updatable "AI Today" content pack with a visible *last updated* date and is re-checked before every release. **No specific model names in kid-facing content**: sources already disagree about them and they change monthly.

---

## 7. Technology findings

| Topic | Finding | Consequence |
|---|---|---|
| **Tauri** | v2 has been stable since Oct 2024. The latest release is **2.13.1 (12 Dec 2026)**, which fixes Windows release-build stack overflows when many commands are registered. | Use Tauri 2.13+. Keep commands grouped into modules. |
| **SQLite** | The official `tauri-plugin-sql` is **sqlx-based and lets the frontend run SQL**. Rusqlite-based community forks exist. | Use **`rusqlite` inside Rust commands** instead. The frontend never touches SQL, and data rules (XP, badges) are enforced in one place. |
| **Frontend** | Tauri's official SvelteKit guide uses `adapter-static` with SSR off. Svelte 5 has a smaller runtime than React; inside Tauri, the IPC cost matters more than the framework choice. | Svelte 5 + SvelteKit (static build). Keep IPC calls coarse: load a lesson in one call, not one call per step. |
| **Camera** | In WebView2, `getUserMedia` triggers a permission prompt that the host app can handle. Older reports say it needs a secure context. | The webcam activity is **optional, parent-enabled, and gets a technical spike in Phase 0**. Every camera activity has a non-camera alternative. |
| **In-app ML** | The standard Teachable Machine pattern is a **MobileNet feature extractor plus a k-NN classifier** in TensorFlow.js. Works offline if library and model files are self-hosted, not loaded from a CDN. | Bundle TF.js and MobileNet locally and load them only when that activity opens. |
| **Narration** | **Piper** (offline neural TTS on ONNX Runtime) has several Rust crates. It needs espeak-ng for phonemes, and voice licenses vary. | **Pre-render narration audio at build time** so the app does not ship a TTS engine. Choose a voice with a permissive license. System TTS is the fallback. |
| **Animation** | **Rive** suits interactive characters (built-in state machines, small files). **Lottie** suits simple playback and has a larger ecosystem. | v1 uses code-native SVG and CSS animation, which can be built without a designer. The mascot can move to Rive later if an animator joins. |
| **Privacy law** | The amended COPPA rule took effect 23 Jun 2025, with compliance required by **22 Apr 2026**. It covers *online* services that collect children's data. | **Fully offline, no accounts, no telemetry** keeps the app outside that scope. Any future online feature (cloud sync, live AI) would need a COPPA/GDPR review first. |

---

## Sources

**Curriculum frameworks and programs**
- AI4K12 grade-band progression charts — https://ai4k12.org/gradeband-progression-charts/
- UNESCO, *AI Competency Framework for Students* (2024) — https://doi.org/10.54675/JKJB9835 · copy: https://raise.mit.edu/wp-content/uploads/2025/04/391105eng.pdf
- OECD/European Commission, *Empowering Learners for the Age of AI* (2026) — https://www.oecd.org/en/publications/empowering-learners-for-the-age-of-ai_65cd27d4-en.html · review draft: https://ailiteracyframework.org/wp-content/uploads/2025/05/AILitFramework_ReviewDraft-4.pdf
- MIT RAISE, Day of AI curriculum — https://raise.mit.edu/resources/curricula/day-of-ai/
- Experience AI, Foundations of AI (11–14) — https://experience-ai.org/en/units/foundations-of-ai · https://experience-ai.org/

**Child development and misconceptions**
- Piaget's stages overview — https://www.simplypsychology.org/piaget.html
- "AI from concrete to abstract" (arXiv 2006.04013) — https://arxiv.org/pdf/2006.04013
- University of Edinburgh, children and smart speakers (2024) — https://www.ed.ac.uk/news/2024/children-may-overestimate-smart-speakers-abilities
- Finnish 5th/6th graders' misconceptions about AI (arXiv 2311.16644) — https://arxiv.org/pdf/2311.16644

**Kids' UX and typography**
- NN/g, Kids' cognition — https://www.nngroup.com/articles/kids-cognition/
- NN/g, Children's UX: physical development — https://www.nngroup.com/articles/children-ux-physical-development/
- NN/g, Children's websites: usability issues — https://nngroup.com/articles/childrens-websites-usability-issues
- Smashing Magazine, A practical guide to designing for children — https://www.smashingmagazine.com/2024/02/practical-guide-design-children/
- Typography in digital products for kids — https://medium.com/ux-of-edtech/typography-in-digital-products-for-kids-f10ce0588555
- Atkinson Hyperlegible overview — https://www.adobe.com/express/learn/blog/atkinson-hyperlegible-font

**Motivation, rewards and assessment**
- Sailer & Homner (2020), gamification meta-analysis — https://link.springer.com/article/10.1007/s10648-019-09498-w
- Gamification and intrinsic motivation meta-analysis (2023) — https://link.springer.com/article/10.1007/s11423-023-10337-7
- Gamification in early childhood education, meta-analysis (2025) — https://scitepress.org/publishedPapers/2025/140690/pdf/index.html
- Franzoi et al. (2025), retrieval practice in primary schools — https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12372469/
- Deci, Koestner & Ryan (1999), *Psychological Bulletin* 125(6), 627–668 (established literature, not re-fetched)
- Mueller & Dweck (1998), *Journal of Personality and Social Psychology* 75(1) (established literature, not re-fetched)
- ICO Children's Code, standard 13: nudge techniques — https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/13-nudge-techniques/
- FTC amended COPPA Rule (Federal Register, 22 Apr 2025) — https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule

**State of AI and RSI**
- RAND, *Recursive Self-Improvement and Automated AI R&D* — https://www.rand.org/pubs/perspectives/PEA5068-1.html
- Forecasting Research Institute, *How Close is Recursive Self-Improvement?* — https://forecastingresearch.org/research/recursive-self-improvement-v1
- Communications of the ACM, "Is Recursive Self-Improvement Really Here?" — https://cacm.acm.org/news/is-recursive-self-improvement-really-here/
- OpenRouter, *State of AI 2026* — https://openrouter.ai/state-of-ai/2026

**Technology**
- Tauri releases — https://v2.tauri.app/release/ · SvelteKit guide: https://v2.tauri.app/start/frontend/sveltekit/
- tauri-plugin-sql — https://lib.rs/crates/tauri-plugin-sql
- TensorFlow.js k-NN classifier — https://www.npmjs.com/package/@tensorflow-models/knn-classifier · Teachable Machine boilerplate: https://github.com/googlecreativelab/teachable-machine-boilerplate
- piper-rs — https://docs.rs/crate/piper-rs/0.2.0/source/README.md
- Rive vs Lottie — https://lottiefiles.com/blog/lottie-animations/lottiefiles-or-rive · https://rive.app/blog/rive-as-a-lottie-alternative
