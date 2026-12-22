# Mac and iPad

How Discover AI Kids runs on macOS and iPadOS: what differs from Windows and how the app handles it, how to build and test on a Mac, and what is still to do. Releasing is in [RELEASE.md](RELEASE.md).

The same code runs everywhere. On Apple platforms the page runs in WebKit (Safari's engine) instead of WebView2, and a few native pieces (printing, the iPad status bar, saving backups on iPad) need their own code.

| | macOS | iPad |
|---|---|---|
| Minimum | macOS 14 Sonoma | iPadOS 26 |
| Devices | Apple silicon and Intel (one universal app) | iPad only, upright or sideways. Not iPhone: the screens need a page at least 744 points wide. |
| Package | `.app` and `.dmg` | Xcode project in `src-tauri/gen/apple`, `.ipa` for the App Store |
| Data | `~/Library/Application Support/com.discoveraikids.desktop/` | The app's own sandbox. Backups go to the app's Documents folder, which the Files app shows under On My iPad › Discover AI Kids. |

## What differs from Windows

| Area | Windows | macOS | iPad | How the app handles it |
|---|---|---|---|---|
| Printing (certificates, poster, skill map, reports) | `window.print()` | WebKit ignores `window.print()` | Same | Print buttons call `printPage()` ([src/lib/print.ts](../src/lib/print.ts)), which asks Rust first ([print.rs](../src-tauri/src/commands/print.rs)). macOS opens the native print sheet. iPad opens the share sheet next to the button: **Print** (the system print panel) or **Markup** (saves a PDF). Windows still uses `window.print()`. |
| Bit's recorded voice (Ogg Opus clips) | Plays | Plays where Safari is version 26 or later. On macOS 14–15 without that Safari update, the app falls back to the computer's own voice, as it already did for any clip that won't play. | Plays (iPadOS 26 is the minimum for this reason) | Nothing to do on iPad. To give older Macs the recorded voice too, the clips could also be shipped as WebM Opus (Safari 17.4+), which doubles the narration's size. |
| Narration starting on its own | Allowed | Allowed | Allowed | Tauri's web view allows autoplay on Apple platforms too. Checked on the iPad simulator: narration plays on the welcome screen before any tap. |
| Camera and microphone (off until a grown-up allows them) | WebView2 asks | macOS asks once | iPadOS asks once | The sentences macOS and iPadOS show are in [src-tauri/Info.plist](../src-tauri/Info.plist) and [src-tauri/Info.ios.plist](../src-tauri/Info.ios.plist). Signed Mac builds use the hardened runtime, which also needs [Entitlements.plist](../src-tauri/Entitlements.plist). |
| Save and restore a backup | Save and open dialogs | Same | iOS can't give the app a place to write, only export a file that exists. So the backup is written to Documents first, then **Save as** lets the grown-up copy it to iCloud Drive or elsewhere. Restore uses the Files picker. | [commands/backup.rs](../src-tauri/src/commands/backup.rs) |
| Window | One window. A second launch focuses it, and its size is remembered. | Same | One full-screen window | `single-instance` and `window-state` are desktop-only plugins ([Cargo.toml](../src-tauri/Cargo.toml), [lib.rs](../src-tauri/src/lib.rs)). |
| Title bar or status bar follows light and dark | Title bar | Title bar | The status bar strip and its text follow the app's own light or dark look | iPad: `set_native_appearance` ([appearance.rs](../src-tauri/src/commands/appearance.rs)), called with every look change. |
| Upright iPads | The window is at least 1024 px wide | Same | Upright iPads are 744–1032 points wide, sideways 1133–1376 | Below 1000 px (only ever an upright iPad), screens and activities rearrange for the tall screen at full size: the header's tabs get their own row, and pictures sit above their controls instead of beside them. Each is a `@media (max-width: 1000px)` rule in the component, so the desktop layout never changes. Sideways, every iPad is wider than the desktop minimum and gets the desktop layout. For anything narrower than the smallest iPad (744 points, e.g. a small window in iPadOS windowing), the page is laid out at 744 px and scaled down to fit ([src/lib/state/viewport.ts](../src/lib/state/viewport.ts)), so nothing is ever cut off. |
| Tab key | Reaches every control | Reaches text fields only, unless **System Settings › Keyboard › Keyboard navigation** is on (Option-Tab works either way). That is how every Mac app behaves. | Hardware keyboards follow the iPad's own setting | Mention it to anyone testing keyboard access on a Mac. |

Production builds add the `-webkit-` prefixes Safari still needs (for example `-webkit-user-select`). The dev server doesn't, which only matters in development.

## Developing on a Mac

Requirements: Rust, Node 22+, and Xcode (the Command Line Tools are enough for the Mac app; the iPad app needs Xcode itself).

```sh
npm install
npm run tauri dev                                    # the Mac app
npm run tauri build -- --target universal-apple-darwin   # .app and .dmg for Apple silicon and Intel
```

### iPad

One-time setup:

```sh
sudo xcode-select -s /Applications/Xcode.app/Contents/Developer   # Tauri runs xcodebuild, which needs Xcode selected
rustup target add aarch64-apple-ios aarch64-apple-ios-sim
brew install cocoapods     # `tauri ios init` also installs xcodegen and libimobiledevice if they're missing
```

Run and build:

```sh
npm run tauri ios dev -- "iPad Air 11-inch (M4)"            # simulator, reloads as you edit
npm run tauri ios build -- --debug --target aarch64-sim     # a simulator build, without the dev server
npm run tauri ios dev -- --open                             # opens Xcode, e.g. to run on a real iPad
```

The Xcode project in `src-tauri/gen/apple` is committed. Change `project.yml` there (Xcode's project file is generated from it with `xcodegen`), and keep `TARGETED_DEVICE_FAMILY: 2` (iPad only). Settings that only iPad needs go in `src-tauri/Info.ios.plist`, which Tauri merges into the app's Info.plist on every build. A real iPad also needs an Apple Developer team, set as `bundle.iOS.developmentTeam` in `src-tauri/tauri.ios.conf.json`, and that team signed in to Xcode (Xcode › Settings › Accounts).

## Testing on a Mac

The Rust tests, Vitest and svelte-check run on a Mac as they do on Windows (`npm run test:rust`, `npm test`, `npm run check`).

The UI tour and accessibility audit drive the real app. On Windows they use WebView2's debugging port, and WebKit has none. So debug builds include a small automation bridge ([automation.rs](../src-tauri/src/automation.rs)). It is off unless `DISCOVER_AI_AUTOMATION=<port>` is set, it listens on 127.0.0.1 only, and release builds don't contain it. With `UI_ENGINE=webkit`, the scripts open the pages in Playwright's WebKit (the engine behind the Mac and iPad web views) and send every Rust command to the real app through the bridge:

```sh
npx playwright-core install webkit       # once
DISCOVER_AI_DATA_DIR=/tmp/daik-ui DISCOVER_AI_AUTOMATION=9341 npm run tauri dev

UI_ENGINE=webkit node scripts/ui/tour.mjs                            # Mac window size
UI_ENGINE=webkit node scripts/ui/a11y.mjs
UI_ENGINE=webkit UI_DEVICE="iPad (gen 7)" node scripts/ui/tour.mjs   # upright iPad size, with the layout check
```

With `UI_DEVICE` (a Playwright device name, or `<width>x<height>` for a tablet of that size, such as `744x1133`), the page gets the tablet's size, touch and scaling, and every screenshot also checks the layout. It reports controls that run off the edge or sit on top of each other, content cut off inside a box, sentences squeezed into a narrow column, and pages pushed sideways, and saves them in `.verify/layout-<device>.json`. Screenshots go to `.verify/shots-webkit…/`.

`scripts/ui/layout.mjs` runs the same check much faster: it opens every main screen and every activity, rather than playing through them, at the given size. Run it at the iPad sizes after changing a screen or an activity:

```sh
for d in 744x1133 834x1194 1032x1376 1133x744 1376x1032; do UI_ENGINE=webkit UI_DEVICE=$d node scripts/ui/layout.mjs; done
```

The bridge works in the iPad simulator too, and its database is separate from the Mac app's:

```sh
SIMCTL_CHILD_DISCOVER_AI_AUTOMATION=9342 xcrun simctl launch booted com.discoveraikids.desktop
DISCOVER_AI_AUTOMATION=9342 UI_ENGINE=webkit UI_DEVICE="iPad (gen 7)" node scripts/ui/tour.mjs
```

[scripts/ui/remote.mjs](../scripts/ui/remote.mjs) runs JavaScript in the real web view directly (`remote().evaluate(…)`). On macOS it can also save what the web view shows as a PNG, with no screen-recording permission (`native('snapshot', { path })`). For the simulator, use `xcrun simctl io booted screenshot`. iPadOS 26 doesn't let an app turn itself, so check sideways layouts with `layout.mjs` at a landscape size, or turn the simulator by hand (Device › Rotate).

While a tour runs, don't build the iPad app or change Rust files. `tauri dev` restarts the Mac app when anything under `src-tauri` changes. The bridge reconnects, but a step that was in progress can fail.

## Verified

21 December 2026, on macOS 27.0.1 (Apple silicon) with Xcode 27.0, the iPadOS 27 simulator, Playwright's WebKit 27.2, and a real iPad Pro 12.9-inch (6th generation) on iPadOS 26.7.

| Check | Result |
|---|---|
| Rust tests, Vitest, svelte-check (on macOS) | 92 and 347 pass; 0 errors, 0 warnings |
| Mac build | Universal `.app` (54 MB) and `.dmg` (45 MB). The Info.plist has both camera and microphone sentences and the macOS 14 minimum. Signed with the hardened runtime and the entitlements, `codesign --verify --strict` passes (ad hoc: no Developer ID on the test Mac). |
| The Mac app itself (WKWebView, bundled files) | Opens and draws correctly. Recorded narration plays with no tap. Print buttons open the macOS print sheet. The title bar follows the sun/moon switch. |
| UI tour at Mac window size (WebKit, real macOS Rust core) | Every World, Lab and quiz, the capstone, the extras, grown-ups and diagnostics. No page errors; every Explorer line has a recording. |
| Accessibility audit (WebKit) | 180 audits on every screen, activity and kind of step, light and dark. Every control shows keyboard focus. One WCAG rule broken, also on Windows: the grown-ups break-reminder menu had no accessible name (fixed; it now has none broken). |
| Layout audit at five iPad sizes | 744×1133, 834×1194 and 1032×1376 upright, 1133×744 and 1376×1032 sideways: all 92 screens and activities, no problems. |
| UI tour with an upright iPad mini's size (744×1133) | Every World, Lab and quiz, the capstone, the extras, grown-ups and diagnostics, with no page errors. The layout check found four end states that only appear part-way through (a grown decision tree, face detection, four sorting baskets, the capstone's data lists); all fixed or confirmed and replayed clean. |
| iPad simulator (iPadOS 27) | Builds and runs. Narration plays with no tap. Printing opens the share sheet (Print, Markup). Save a backup writes to Documents, then opens Save as. The status bar matches light and dark. |
| Real iPad (iPad Pro 12.9-inch, iPadOS 26.7) | Installs with development signing and opens. |

## Still to do

- **Words for iPad.** The app says "this computer" in a few places: the welcome page, the grown-ups area, the report footer, and two Lab texts (`l13-ai-and-society.yaml`, `cap-build-your-own-ai.yaml`). On iPad, "this iPad" or "this device" would read better.
- **On a real iPad, by hand:** turning it between upright and sideways in a few lessons, dragging with a finger in every activity that drags, the print panel and saving as PDF from the share sheet, restoring a backup from Files, and the camera and microphone activities. The automated checks stop where a system sheet or permission prompt opens, and iPadOS 26 doesn't let a script turn the screen.
- **Windows after these changes.** Every change for Apple platforms is gated so Windows keeps its old paths (printing still uses `window.print()`; the upright-iPad layout rules only apply below 1000 px, or upright below 1100 px, which a desktop window never is), but the Rust code hasn't been compiled for Windows since. Run `npm run test:rust`, `npm test` and the UI tour on Windows once before merging.
- **VoiceOver** on Mac and iPad, alongside the NVDA and Narrator passes in RELEASE.md.
- **Signing.** Developer ID signing and notarisation for the Mac, and App Store signing for iPad, need an Apple Developer account (see RELEASE.md).
- **Bundle identifier.** `com.discoveraikids.desktop` is used on every platform, so the Mac keeps the same data folder. It can still be changed for iPad before the first App Store upload, if a different name is wanted there.
