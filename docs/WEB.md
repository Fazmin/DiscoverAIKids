# The website and the web edition

The website has two parts, published together:

| Address | What it is | Source |
|---|---|---|
| `/DiscoverAIKids/` | The front page: what the app is, a small game to try, the course list, questions grown-ups ask | [site/](../site/) |
| `/DiscoverAIKids/play/` | The whole app, in the browser | the same [src/](../src/) and [src-tauri/](../src-tauri/) as the desktop app |

There is no server behind it, only files, so GitHub Pages can host it.

## Putting it online

1. On GitHub, open **Settings › Pages** and set **Source** to **GitHub Actions**. This is needed once.
2. Push to `main`. [website.yml](../.github/workflows/website.yml) builds the engine, runs the type checks and unit tests, builds the site and publishes it. It can also be started by hand from the **Actions** tab.

GitHub Pages works for public repositories on every plan. For a private repository it needs a paid plan. The published site is public either way.

**A domain of its own.** Set the domain in **Settings › Pages**, then add two repository variables under **Settings › Secrets and variables › Actions › Variables**: `BASE_PATH` = `/` and `SITE_URL` = `https://your-domain`.

**Another host.** Run the build below and upload `site-dist/`. The host must answer unknown addresses with `404.html`.

## Working on it

```sh
npm run engine        # compile the Rust core for browsers (once, and after Rust or content changes)
npm run dev:web       # the app in a browser      http://localhost:1430
npm run dev:site      # the front page            http://localhost:1440
npm run build:web     # the finished website, in site-dist/
npm run preview:web   # serve site-dist/ as GitHub Pages would
                      #                           http://localhost:4173/DiscoverAIKids/
```

`npm run engine` needs the Rust target `wasm32-unknown-unknown` and a clang that can target WebAssembly. Apple's can't, so on a Mac run `brew install llvm`. On Linux install `clang` and `llvm`. The result goes to `src/lib/engine/`, which git ignores.

## How it works

- **One set of rules.** Lessons, grading, badges and unlocks live in Rust. The desktop app calls that code through Tauri; the web edition runs the same code compiled to WebAssembly. Nothing is written twice, so the two can't drift apart.
- **Two back ends, one interface.** Pages import `$lib/api`. `$backend` points it at `src/lib/api/tauri.ts` or `src/lib/api/web.ts`, chosen by `VITE_EDITION` when the app is built.
- **Progress** is the same SQLite database, kept in the browser's IndexedDB.
- **Offline.** After the first visit, [the service worker](../src/service-worker/index.ts) opens the app without a connection. Narration is saved as it is played, because all of it together is about 50 MB.
- **Addresses.** The site lives in a folder, so links inside the app go through [nav.ts](../src/lib/nav.ts) or `base` from `$app/paths`. A plain `href="/home"` breaks on GitHub Pages.

## What is different from the desktop app

- Progress belongs to one browser on one device. Clearing the browser's data deletes it, and some browsers clear sites that haven't been opened for a while. The grown-ups area says so and offers a backup file, which also moves progress to another device or to the desktop app.
- Opening the website asks GitHub for its files, so GitHub sees the visit as any web host would. What a child does in the app stays in the browser: no accounts, analytics, cookies or outside requests.
- Narration is recorded as Ogg Opus. A Safari too old to play it uses the device's own voice.

## Phones

The desktop and iPad layouts come first; phone rules are added at the end of a component's styles:

```css
/* Phones. */
@media (max-width: 640px) { … }
```

A board with a fixed width (a maze, a pixel grid) goes inside [Fit](../src/lib/components/Fit.svelte), which shrinks it to the screen. Check at 390 px and 360 px wide.

## Checks

```sh
npm run dev:web                                  # in one terminal, then:
node scripts/ui/web-play.mjs                     # finishes every lesson and quiz, answering as a child would
node scripts/ui/web-play.mjs --size phone        # the same on a phone
node scripts/ui/web-play.mjs --shard 1/2         # half of it, to run two halves side by side
node scripts/ui/web-a11y.mjs --size phone --theme dark   # WCAG 2.2 AA, and nothing past the screen's edge

npm run build:web && npm run preview:web         # in one terminal, then:
node scripts/ui/web-journey.mjs                  # front page, new child, lesson, reopen, backup, offline, restore, 404
UI_ENGINE=webkit node scripts/ui/web-journey.mjs # the same in Safari's engine (without the offline step)
```

The sizes are `desktop`, `tablet`, `phone` (390 px), `small` (360 px) and `sideways`.

Don't edit files while `web-play` runs: the dev server reloads the page under it.
