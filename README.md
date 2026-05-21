# Discover AI Kids

An offline desktop app that teaches children aged 7–14 how AI works, through short narrated lessons, hands-on "train it yourself" activities, quizzes and badges.

- **Explorers (7–10):** 12 Worlds on an adventure map, guided by Bit the robot.
- **Innovators (11–14):** 16 Labs and a capstone in a "mission control" skill tree.
- Light and dark themes, read-aloud narration, text-size and easy-read settings.
- No accounts, no internet, no telemetry: everything stays on the computer.

The research behind it is in [docs/RESEARCH.md](docs/RESEARCH.md); the product and build plan is in [docs/PLAN.md](docs/PLAN.md).

**Status:** roadmap Phases 0–2 are done. **Explorers** have all 12 Worlds, recorded narration, the sticker album, the Word Bank, Memory Boost reviews, Bit's workshop (hats, antennas, colours and map themes) and Explorer Graduation with a printable certificate. **Innovators** have Labs 1 and 4 so far (Phase 3 adds the rest), with the glossary, Memory Boost and trophy case. The remaining Labs appear as "coming soon".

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
npm run narration       # record narration for new or changed Explorer lines (needs Piper; see docs/NARRATION.md)
```

## Writing lessons

Lessons are YAML in [content/](content/): one file per World or Lab, plus `_modules.yaml` per tier for the map, `badges.yaml` and `cosmetics.yaml` (Bit's unlockable parts). `npm run content` (also run automatically by every build) validates everything — references, quiz banks, badge reachability, and reading-length limits for Explorers — and compiles `content-dist/content.json`, which Rust embeds. [docs/CONTENT-GUIDE.md](docs/CONTENT-GUIDE.md) explains how to write a module and build its activities.

## UI tour (screenshots)

`scripts/ui/` drives the real app over WebView2's debugging port and captures screenshots into `.verify/shots/`. See the header of [scripts/ui/cdp.mjs](scripts/ui/cdp.mjs). Use a scratch data folder (`DISCOVER_AI_DATA_DIR`, debug builds only) so tours never touch real profiles.

## Layout

```
src-tauri/src/   Rust core: commands/, engine/ (rules), content/, db/ (SQLite + migrations)
src/lib/         Svelte: design/ (tokens, themes), components/, lesson/, quiz/, activities/
src/routes/      Pages: profile picker, map, module, lesson, quiz, badges, me, grown-ups
content/         Lessons, quizzes, badges and ranks (YAML)
scripts/         Content compiler, narration recorder, type barrel, UI tour
static/narration/ Recorded narration clips (generated; see docs/NARRATION.md)
docs/            Research, plan, content guide, narration
```
