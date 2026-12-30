# Releasing Discover AI Kids

How to build the Windows installers, the Mac app and the iPad app, sign them, and check a release candidate. The checks follow [PLAN.md §9.10](PLAN.md). How the Mac and iPad versions differ from Windows is in [APPLE.md](APPLE.md).

## Publish a release

GitHub builds the Windows and Mac apps and puts them on the [Releases page](https://github.com/Fazmin/DiscoverAIKids/releases) (`.github/workflows/release.yml`).

1. Set the version: `npm run version:set 0.1.45`. It changes every file that states it. Then commit and push to `main`.
2. On GitHub, open **Actions › Release › Run workflow**. Leave **Publish it for everyone to download** off for a trial: the installers are attached to the finished run for 14 days.
3. Try them, then run it again with **Publish** on. It tests and builds both apps, and publishes only if both succeed.

From a terminal: `gh workflow run release.yml` for a trial, `gh workflow run release.yml -f publish=true` to publish.

The downloads have the same names in every release, so links such as `releases/latest/download/Discover-AI-Kids-Mac.dmg` always give the newest one. A version can only be published once. The text on each release comes from `.github/release-notes.md`; what changed can be added on GitHub with **Edit release**.

These builds aren't signed with a paid certificate, so Windows and macOS warn people the first time. The release text explains what to do, and the signing sections below remove the warning.

The iPad app isn't part of this: Apple only allows it through TestFlight or the App Store.

The rest of this page is about building by hand.

## Windows

```sh
npm run tauri build
```

This builds the content bundle and the web front end, compiles the Rust core in release mode, and writes two installers to `src-tauri/target/release/bundle/`:

| Installer | Path | Notes |
|---|---|---|
| NSIS (`.exe`) | `bundle/nsis/Discover AI Kids_<version>_x64-setup.exe` | Recommended. Installs for the current user, so no administrator password is needed. |
| MSI | `bundle/msi/Discover AI Kids_<version>_x64_en-US.msi` | For schools that deploy software centrally. |

Both install WebView2 if it's missing; it's already part of Windows 11. The first build downloads the NSIS and WiX tools.

Before a release, set the version with `npm run version:set <version>`.

### Sign

Windows SmartScreen warns about unsigned installers, so sign release builds with a code-signing certificate (OV or EV) installed in the Windows certificate store. Pass its thumbprint at build time, so it never needs to be committed:

```sh
npm run tauri build -- --config "{\"bundle\":{\"windows\":{\"certificateThumbprint\":\"<THUMBPRINT>\"}}}"
```

The config already sets SHA-256 and a timestamp server, so signatures stay valid after the certificate expires. For a cloud-held key, such as Azure Trusted Signing or a hardware token, use `bundle.windows.signCommand` instead. Check a signed installer with `signtool verify /pa <file>`.

## macOS

```sh
npm run tauri build -- --target universal-apple-darwin
```

This writes a universal app (Apple silicon and Intel) and a disk image to `src-tauri/target/universal-apple-darwin/release/bundle/`:

| Package | Path | Notes |
|---|---|---|
| App | `bundle/macos/Discover AI Kids.app` | About 91 MB. Needs macOS 14 or later. |
| Disk image | `bundle/dmg/Discover AI Kids_<version>_universal.dmg` | About 82 MB. What people download: open it and drag the app to Applications. |

The Mac settings are in `src-tauri/tauri.macos.conf.json` (merged over `tauri.conf.json` on macOS), with `Info.plist` and `Entitlements.plist` beside it. The version is set the same way as on Windows.

### Sign and notarise

macOS blocks apps from the internet unless they are signed with a Developer ID and notarised by Apple. The config signs the app ad hoc (`"signingIdentity": "-"`), which costs nothing: people can still open it, but only by allowing it in System Settings. To release, install a **Developer ID Application** certificate in the login keychain, then set these before building, so nothing secret is committed:

```sh
export APPLE_SIGNING_IDENTITY="Developer ID Application: <Name> (<TEAMID>)"
# notarisation, either with an Apple ID and an app-specific password…
export APPLE_ID="<apple id>" APPLE_PASSWORD="<app-specific password>" APPLE_TEAM_ID="<TEAMID>"
# …or with an App Store Connect API key
export APPLE_API_ISSUER="<issuer id>" APPLE_API_KEY="<key id>" APPLE_API_KEY_PATH="<path to AuthKey_<key id>.p8>"
npm run tauri build -- --target universal-apple-darwin
```

Tauri then signs with the hardened runtime and the entitlements (camera and microphone), submits the app for notarisation, and staples the ticket. Check the result with `spctl -a -vv "Discover AI Kids.app"` (should say *accepted, source=Notarized Developer ID*) and `xcrun stapler validate` on the app and the disk image.

## iPad

```sh
npm run tauri ios build -- --export-method app-store-connect     # or release-testing for TestFlight
```

This needs Xcode selected (`sudo xcode-select -s /Applications/Xcode.app/Contents/Developer`) and an Apple Developer team in `bundle.iOS.developmentTeam` (`src-tauri/tauri.ios.conf.json`). Xcode then manages the signing certificate and provisioning profile. The `.ipa` is written under `src-tauri/gen/apple/build/`. Upload it with Apple's Transporter app, or archive and upload from Xcode (`npm run tauri ios build -- --open`).

For App Store Connect:

- **Category:** Education. Apple's Kids category stops at age 11 (bands 6–8 and 9–11), so decide whether to list it there for the Explorers. Kids apps may not contain third-party analytics or ads, and need a parental gate before links out of the app or purchases. Discover AI Kids has none of these, and the grown-ups area is already behind a PIN.
- **App privacy:** *Data Not Collected*. Nothing leaves the iPad.
- **Screenshots:** take them from the iPad simulator (`xcrun simctl io booted screenshot`) at the sizes App Store Connect asks for.

## Release-candidate checks

| Check | How | Must be |
|---|---|---|
| Rust | `npm run test:rust` | All pass |
| Front end and content | `npm test`, `npm run check` | All pass, no warnings |
| Narration | `npm run narration -- --check` | 0 lines to record |
| Every lesson and quiz | `node scripts/ui/tour.mjs` against a fresh `DISCOVER_AI_DATA_DIR` | No page errors; the tour prints any narration line without a recording |
| Accessibility | `node scripts/ui/a11y.mjs` | 0 broken WCAG 2.2 A/AA rules and every control shows keyboard focus, on every screen and activity, light and dark |
| Install | Run both installers on a clean Windows 10 and Windows 11 user account | Installs without admin (NSIS), opens, survives a restart, uninstalls cleanly |
| Mac | `UI_ENGINE=webkit` tour and audit (see [APPLE.md](APPLE.md#testing-on-a-mac)); then the signed disk image on a Mac that has never run the app | No page errors; Gatekeeper opens it without a warning; it survives a restart; printing opens the print sheet |
| iPad | The tour with `UI_DEVICE="iPad (gen 7)"`; then a TestFlight build on a real iPad, upright and sideways | No page errors or layout problems; narration plays; printing, backup and restore work; every activity works by finger |
| Backup | Grown-ups → Save a backup, then Restore it on another computer | Profiles and progress come back |
| Screen reader | NVDA and Windows Narrator, and VoiceOver on Mac and iPad, through a lesson and a quiz in each tier | Everything is announced; nothing needs a mouse |
| Children | Play-test sessions in each tier ([PLAN.md §9.10](PLAN.md)) | They finish a World or Lab without adult help |

The rows after Accessibility need people and real devices. The rest run in a few minutes each, except the full UI tours, which take longer.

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

The app doesn't check for updates: it never goes online. A new version installs over the old one and keeps every profile, because the data lives in the user's app-data folder (`%APPDATA%\com.discoveraikids.desktop` on Windows, `~/Library/Application Support/com.discoveraikids.desktop` on a Mac; on iPad the App Store update keeps the app's data). Database migrations run on first launch. An automatic updater (Tauri's updater plugin) is possible later, but it would need an update server and a signing key, and would mean the app connects to the internet.
