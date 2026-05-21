# Discover AI Kids

An offline desktop app that teaches children aged 7–14 how AI works, through short narrated lessons, hands-on "train it yourself" activities, quizzes and badges.

- **Explorers (7–10):** 12 Worlds on an adventure map, guided by Bit the robot.
- **Innovators (11–14):** 16 Labs and a capstone in a "mission control" skill tree.
- Light and dark themes, read-aloud narration, text-size and easy-read settings.
- No accounts, no internet, no telemetry: everything stays on the computer.

The research behind it is in [docs/RESEARCH.md](docs/RESEARCH.md); the product and build plan is in [docs/PLAN.md](docs/PLAN.md).

**Status:** roadmap Phases 0–3 are done: every module is playable. **Explorers** have all 12 Worlds with recorded narration, the sticker album, Word Bank, Memory Boost, Bit's workshop and Explorer Graduation. **Innovators** have all 16 Labs (9 core, 7 electives, choose at least 3) and the capstone, where students build, test for fairness and document their own text classifier and print a project poster; plus the skill tree, glossary, trophy case and the Innovator Certificate. Every World and Lab has a "Fair and safe?" moment. Explorers hear Bit (an ElevenLabs voice) read every screen and talk them through each activity, so the app works for children who can't read yet. Phase 4 (polish and release) is under way: the accessibility audit passes on every screen and activity, grown-ups get a printable report per child and backup and restore, and the Windows installers build; see [docs/RELEASE.md](docs/RELEASE.md).

## Stack

Tauri 2 · Rust · SQLite (`rusqlite`) · Svelte 5 + SvelteKit (static) · TypeScript. Rust owns the content, the rules (grading, XP, badges, unlocks) and the database; the Svelte UI presents and interacts. Rust types are exported to TypeScript with `ts-rs`, so both sides share one definition.

## Getting started

Requirements: Rust (MSVC toolchain on Windows), Node 22+, WebView2 (built into Windows 11).

```sh
npm install
npm run tauri dev       # run the app
```

## Checks

```sh
npm run test:rust       # Rust unit tests (database, grading, rewards, unlock rules)
npm test                # builds content, then Vitest (content ↔ app, simulations)
                        # use this (or `node scripts/vitest.mjs`) rather than bare `npx vitest`:
                        # on Windows a lowercase drive letter in the working folder breaks Vitest
npm run check           # svelte-check (types + accessibility)
npm run content         # validate and build content only
npm run bindings        # regenerate TypeScript types from Rust
npm run narration       # record narration for new or changed Explorer lines (see docs/NARRATION.md)
npm run tauri build     # Windows installers (see docs/RELEASE.md)
```

With the app running (see UI tour below), `node scripts/ui/a11y.mjs` checks WCAG 2.2 A/AA rules and keyboard focus on every screen and activity, in light and dark.

## Writing lessons

Lessons are YAML in [content/](content/): one file per World or Lab, plus `_modules.yaml` per tier for the map, `badges.yaml` and `cosmetics.yaml` (Bit's unlockable parts). `npm run content` (also run automatically by every build) validates everything — references, quiz banks, badge reachability, and reading-length limits for Explorers — and compiles `content-dist/content.json`, which Rust embeds. [docs/CONTENT-GUIDE.md](docs/CONTENT-GUIDE.md) explains how to write a module and build its activities.

## UI tour (screenshots)

`scripts/ui/` drives the real app over WebView2's debugging port and captures screenshots into `.verify/shots/`. See the header of [scripts/ui/cdp.mjs](scripts/ui/cdp.mjs). Use a scratch data folder (`DISCOVER_AI_DATA_DIR`, debug builds only) so tours never touch real profiles.

## Layout

```
src-tauri/src/   Rust core: commands/, engine/ (rules), content/, db/ (SQLite + migrations)
src/lib/         Svelte: design/ (tokens, themes), components/, lesson/, quiz/, activities/, sims/ (tested models), capstone/
src/routes/      Pages: profile picker, map, module, lesson, quiz, review, badges, words, bit, graduation, project, me, grown-ups
content/         Lessons, quizzes, badges and ranks (YAML)
scripts/         Content compiler, narration recorder, type barrel, UI tour
static/narration/ Recorded narration clips (generated; see docs/NARRATION.md)
docs/            Research, plan, content guide, narration
```
