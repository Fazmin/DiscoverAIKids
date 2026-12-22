# Narration

Explorers (ages 7–10) hear every lesson screen, question, hint, explanation and Word Bank word read aloud, so the app works without reading. Bit also talks them through the app: what to tap next, a reaction to each answer, encouragement when an activity or quiz is done, and what each page is for. Innovators use the computer's own offline voice, and only when they turn on "Read aloud to me".

Bit has two recorded voices, and each child picks one in **Me › Bit's voice**: **British** (Alice, the default) or **American** (Jessica). The computer's own voice, used for Innovators and for any line without a recording, follows the same choice of accent.

## What gets spoken

| Where | What Bit says | Source |
|---|---|---|
| Lessons and quizzes | Every screen and question, and after each answer a reaction plus the hint or explanation (lesson checkpoints, quizzes and Memory Boost) | Content (`spokenLines`) |
| Activities | Bit's first words (after the step's instructions), then each reply as it changes. Replies sit in `aria-live` regions, read by `ActivityStep.svelte` | `src/lib/voice/variants.js` (every form of every reply, templated ones included), plus sentences scanned from the activity source |
| Guidance | "Tap the glowing island", "Tap Next to keep going", picker and new-profile steps, page introductions | `src/lib/voice/lines.json` |
| Encouragement | Reactions to answers, activity done, quiz stars, stickers, rank-ups, unlocks, graduation | `src/lib/voice/lines.json` and `lineFor` in `narration-key.js` |
| Anything else | Lines the UI tour heard without a recording | `src/lib/voice/harvested.json` |

Spoken lines never include the child's nickname, so every line can be recorded ahead of time; the screen still shows the name. Guidance waits for whatever is being read to finish (`say(..., { after: true })`) rather than talking over it. An Explorer who turns read-aloud off in Settings hears none of it.

Each new line starts after a 0.3 s pause (`LEAD_IN_MS` in `src/lib/narration.svelte.ts`), so its first sound isn't lost to the screen changing, a sound effect at the same moment, or speakers waking up; lines queued after it follow straight on. Clips recorded since December 2026 also begin with 0.12 s of silence, for speakers (Bluetooth ones especially) that take a moment to wake.

Bit's mouth follows the voice: recorded clips go through a Web Audio analyser (`narration.level`), and the system voice gets a speech-like rhythm. Sound effects are synthesised in `src/lib/sound.ts` (no audio files).

## How it works
- `scripts/build-narration.mjs` lists every spoken line: the compiled content (`spokenLines` in `src/lib/narration-key.js`, which mirrors what the screens pass to `speak()`), `src/lib/voice/lines.json`, every reply the Explorer activities can show (`activityVariants` in `src/lib/voice/variants.js`), quoted sentences in the Explorer activities' source, and `src/lib/voice/harvested.json`.
- `variants.js` mirrors each Explorer activity's replies, one function per activity, filling in every template (`Up! That's block 3.`) from the lesson's props. When you change what Bit says in an activity, change it there too: `variants.test.ts` fails until the wording matches.
- `node scripts/ui/tour.mjs explorer` plays every World and writes any line it heard without a recording to `harvested.json`. Run it, then `npm run narration`, after adding activities.
- Each line is keyed by a hash of its text, and is rendered once per voice: British clips in `static/narration/<key>.ogg` (listed in `src/lib/narration-manifest.json`), American ones in `static/narration-us/<key>.ogg` (listed in `src/lib/narration-manifest-us.json`). Clips are mono Opus. Clips for lines that no longer exist are deleted.
- At run time `speak()` plays the clip in the child's chosen voice, or the other voice's clip if only that one exists, or else the system voice. Editing a sentence therefore never plays stale audio. In development builds, lines without a clip are collected in `window.__narrationMisses`, and the UI tour reports them.
- Spoken-only fixes (for example "AI" is said as "A I") live in `scripts/narration/synth.py` and don't change the keys.

Run `npm run narration` after changing Tier 1 content: it records the new lines in every voice recorded so far. `npm run narration -- --check` reports what's missing in each. Setup instructions are at the top of the script. Piper and the voice files live in the git-ignored `.tools/` folder and are **not** shipped: only the rendered clips are.

## Voices and licence

| | British (default) | American |
|---|---|---|
| Voice | **Alice** ("Clear, Engaging Educator", British English), one of ElevenLabs' own default voices | **Jessica** ("Playful, Bright, Warm", American English), one of ElevenLabs' own default voices |
| Voice id | `elevenlabs:Xb7hH8MSUJpSbSDYk0k2` | `elevenlabs:cgSgspJ2msm6clMCkdW9` |
| Clips | `static/narration/` (22 MB) | `static/narration-us/` (21 MB) |
| Chosen | By ear in December 2026, from six calm female voices that each read the same sample line | December 2026, at the owner's request, so families can pick an American accent |

Both use the model `eleven_multilingual_v2` with stability 0.6, similarity 0.8, style 0.1, speed 0.92 and seed 7, and are recorded on the owner's paid ElevenLabs subscription, which gives commercial rights to the audio. A full recording of one voice is about 88,000 characters for all 1,674 Explorer lines; later runs send only new or changed lines. Jessica's clips begin with 0.12 s of silence and are about 1.5–2 dB quieter on average than Alice's.

### Free fallback voice

If the ElevenLabs voice can't be used, Piper renders the same lines offline at no cost: `npm run narration -- --voice en_US-kristin-medium`.

| | |
|---|---|
| Voice | `en_US-kristin-medium` (Piper voice by the Rhasspy project) |
| Training data | About 11.5 hours of LibriVox recordings. The model card lists the licence as **public domain**. |
| Training | Trained from scratch (not fine-tuned from another voice) |
| Tool | Piper (`piper-tts` on PyPI, GPL-3.0), used only on build machines to render audio. The app does not include or link Piper. |

Voices were chosen by checking each model card, December 2026:
- `en_US-ljspeech-medium` is also public domain and trained from scratch; it is the alternative (`npm run narration -- --voice en_US-ljspeech-medium`). In a quick automatic-transcription check, Kristin's sample was recognised more accurately.
- Rejected: `lessac` (Blizzard 2013 data, non-commercial terms), and voices fine-tuned from it, such as `amy` and `libritts_r`, because they may carry the same terms; `hfc_female` (CC BY-NC-SA).

## Recording with ElevenLabs

The recorder uses the ElevenLabs voice named in the manifest. Rendering still happens once, on a build machine, and the clips ship inside the app, so the app never goes online. Only lesson text is sent to ElevenLabs (`--check` shows the total, and only changed lines are sent after the first render), never anything about a child.

1. Put the API key in the `ELEVENLABS_API_KEY` environment variable, in `.tools/elevenlabs.key` (git-ignored), or point `ELEVENLABS_ENV_FILE` at a `.env` file that holds it. The script never prints it. The key needs the Text to Speech permission; Voices (read) is needed only for `--list-voices`.
2. `npm run narration -- --list-voices` lists the voices on the account. Pick a warm, clear, friendly one. Voices from the Voice Library can carry their own terms, so prefer ElevenLabs' own default voices or one you have clearly licensed.
3. `npm run narration -- --check --set <british|american> --voice elevenlabs:<voice id>` shows how many characters a full render would use.
4. `npm run narration -- --set <british|american> --voice elevenlabs:<voice id>` renders every line in that voice (model `eleven_multilingual_v2` unless `--model` is given). The new voice is built in a staging folder and replaces the old clips only when every line is done. If the run stops (for example, credits run out), run the same command again to continue. For example, the American voice: `npm run narration -- --set american --voice elevenlabs:cgSgspJ2msm6clMCkdW9`.

Licence: audio generated on a **paid** ElevenLabs plan comes with commercial rights; the free plan's does not. Record the plan and voice used above when switching.

`npm run narration` with no `--voice` keeps each manifest's voice, so after a content change it records only the new lines, in Alice's and Jessica's voices.

The voice has not yet been reviewed by a person listening to every clip. Before release, someone should listen to a sample from each World, especially names and new words, and add spoken-only fixes where needed.
