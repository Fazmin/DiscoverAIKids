# Releasing Discover AI Kids

How to build the Windows installer, sign it, and check a release candidate. The checks follow [PLAN.md §9.10](PLAN.md).

## Build

```sh
npm run tauri build
```

This builds the content bundle and the web front end, compiles the Rust core in release mode, and writes two installers to `src-tauri/target/release/bundle/`:

| Installer | Path | Notes |
|---|---|---|
| NSIS (`.exe`) | `bundle/nsis/Discover AI Kids_<version>_x64-setup.exe` | Recommended. Installs for the current user, so no administrator password is needed. |
| MSI | `bundle/msi/Discover AI Kids_<version>_x64_en-US.msi` | For schools that deploy software centrally. |

Both install WebView2 if it's missing; it's already part of Windows 11. The first build downloads the NSIS and WiX tools.

Before a release, set the same version in `package.json`, `src-tauri/Cargo.toml` and `src-tauri/tauri.conf.json`.

## Sign

Windows SmartScreen warns about unsigned installers, so sign release builds with a code-signing certificate (OV or EV) installed in the Windows certificate store. Pass its thumbprint at build time, so it never needs to be committed:

```sh
npm run tauri build -- --config "{\"bundle\":{\"windows\":{\"certificateThumbprint\":\"<THUMBPRINT>\"}}}"
```

The config already sets SHA-256 and a timestamp server, so signatures stay valid after the certificate expires. For a cloud-held key, such as Azure Trusted Signing or a hardware token, use `bundle.windows.signCommand` instead. Check a signed installer with `signtool verify /pa <file>`.

## Release-candidate checks

| Check | How | Must be |
|---|---|---|
| Rust | `npm run test:rust` | All pass |
| Front end and content | `npm test`, `npm run check` | All pass, no warnings |
| Narration | `npm run narration -- --check` | 0 lines to record |
| Every lesson and quiz | `node scripts/ui/tour.mjs` against a fresh `DISCOVER_AI_DATA_DIR` | No page errors; the tour prints any narration line without a recording |
| Accessibility | `node scripts/ui/a11y.mjs` | 0 broken WCAG 2.2 A/AA rules and every control shows keyboard focus, on every screen and activity, light and dark |
| Install | Run both installers on a clean Windows 10 and Windows 11 user account | Installs without admin (NSIS), opens, survives a restart, uninstalls cleanly |
| Backup | Grown-ups → Save a backup, then Restore it on another computer | Profiles and progress come back |
| Screen reader | NVDA and Windows Narrator through a lesson and a quiz in each tier | Everything is announced; nothing needs a mouse |
| Children | Play-test sessions in each tier ([PLAN.md §9.10](PLAN.md)) | They finish a World or Lab without adult help |

The last four need people and real computers; the rest run in a few minutes.

## Performance (December 2026, release build, Windows 11)

| Measure | Result |
|---|---|
| Installer | 22 MB (NSIS), 23 MB (MSI), including 1,673 narration clips (23 MB of Opus audio) |
| App executable | 28 MB (content bundle and database engine included) |
| Launch to first screen | About 0.4 s |
| JavaScript | About 1 MB in all; each activity loads only when a lesson reaches it, so a lesson page starts at 53 KB |
| Memory at rest | Rust core 8 MB, page renderer 62 MB, JS heap 3.5 MB. WebView2's GPU process adds 200–350 MB depending on the graphics driver. |

To measure again, run `node scripts/perf.mjs` after a release build, or launch the app with `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9340` and read `performance` timings over the debugging port.

## Updates

The app doesn't check for updates: it never goes online. A new version installs over the old one and keeps every profile, because the data lives in the user's app-data folder (`%APPDATA%\com.discoveraikids.desktop`). Database migrations run on first launch. An automatic updater (Tauri's updater plugin) is possible later, but it would need an update server and a signing key, and would mean the app connects to the internet.
