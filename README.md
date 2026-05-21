# Discover AI Kids

An offline desktop app that teaches children aged 7–14 how AI works, through short narrated lessons, hands-on "train it yourself" activities, quizzes and badges.

- **Explorers (7–10):** 12 Worlds on an adventure map, guided by Bit the robot.
- **Innovators (11–14):** 16 Labs and a capstone in a "mission control" skill tree.
- Light and dark themes, read-aloud narration, text-size and easy-read settings.
- No accounts, no internet, no telemetry: everything stays on the computer.

The research behind it is in [docs/RESEARCH.md](docs/RESEARCH.md); the product and build plan is in [docs/PLAN.md](docs/PLAN.md).

**Status:** roadmap Phases 0 (foundations) and 1 (vertical slice) are done. Playable now: Worlds 1, 5 and 6 for Explorers and Labs 1 and 4 for Innovators, with quizzes, badges, ranks, the sticker album / trophy case, settings and the grown-ups area. The other Worlds and Labs appear on the map as "coming soon".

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
npm run check           # svelte-check (types + accessibility)
npm run content         # validate and build content only
npm run bindings        # regenerate TypeScript types from Rust
```

## Writing lessons

Lessons are YAML in [content/](content/): one file per World or Lab, plus `_modules.yaml` per tier for the map. `npm run content` (also run automatically by every build) validates everything — references, quiz banks, badge reachability, and reading-length limits for Explorers — and compiles `content-dist/content.json`, which Rust embeds.

## UI tour (screenshots)

`scripts/ui/` drives the real app over WebView2's debugging port and captures screenshots into `.verify/shots/`. See the header of [scripts/ui/cdp.mjs](scripts/ui/cdp.mjs). Use a scratch data folder (`DISCOVER_AI_DATA_DIR`, debug builds only) so tours never touch real profiles.

## Layout

```
src-tauri/src/   Rust core: commands/, engine/ (rules), content/, db/ (SQLite + migrations)
src/lib/         Svelte: design/ (tokens, themes), components/, lesson/, quiz/, activities/
src/routes/      Pages: profile picker, map, module, lesson, quiz, badges, me, grown-ups
content/         Lessons, quizzes, badges and ranks (YAML)
scripts/         Content compiler, type barrel, UI tour
docs/            Research and plan
```
