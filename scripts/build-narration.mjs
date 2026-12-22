#!/usr/bin/env node
// Records narration for every line Explorers can hear into static/narration/<key>.ogg,
// with one of two engines:
//   - Piper: an offline neural voice, free (voice names like en_US-kristin-medium)
//   - ElevenLabs: a cloud voice service; needs a paid plan for commercial use
//     (voice names like elevenlabs:<voice id>)
// Only new or changed lines are rendered; clips for lines that no longer exist are
// removed. Lines without a clip fall back to the computer's own voice, so the app
// works before this has run. Rendering happens on a build machine; the app itself
// never goes online.
//
// Bit has two voices, and each child picks one in Settings: British (static/narration,
// src/lib/narration-manifest.json) and American (static/narration-us,
// src/lib/narration-manifest-us.json).
//
//   npm run narration                          render what's missing, in every voice recorded so far
//   npm run narration -- --check               report what's missing (and the characters it would send)
//   npm run narration -- --set american        only one voice: british or american
//   npm run narration -- --set american --voice <name>
//                                              switch that voice (re-renders all its lines;
//                                              --voice without --set means british)
//   npm run narration -- --list-voices         list the ElevenLabs voices on the account
//   npm run narration -- --lines               every spoken line and its clip key, as JSON
//   npm run narration -- --model <id>          ElevenLabs model (default eleven_multilingual_v2)
//
// Piper setup (build machines only; nothing here ships in the app):
//   python -m venv .tools/piper
//   .tools/piper/Scripts/python -m pip install piper-tts
//   .tools/piper/Scripts/python -m piper.download_voices --data-dir .tools/voices en_US-kristin-medium
// ElevenLabs setup: put the API key in the ELEVENLABS_API_KEY environment variable, or
// in .tools/elevenlabs.key (git-ignored). It is never printed or written anywhere else.
// See docs/NARRATION.md for the voice licence rules.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { speechKey, spokenLines } from '../src/lib/narration-key.js';
import { activityVariants } from '../src/lib/voice/variants.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const argValue = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const voiceArg = argValue('--voice');
const modelArg = argValue('--model');
const setArg = argValue('--set');

/** Bit's two voices: each has its own clips and manifest (see src/lib/narration.svelte.ts). */
const SETS = {
  british: { dir: join(root, 'static', 'narration'), manifest: join(root, 'src', 'lib', 'narration-manifest.json') },
  american: { dir: join(root, 'static', 'narration-us'), manifest: join(root, 'src', 'lib', 'narration-manifest-us.json') },
};
if (setArg && !SETS[setArg]) {
  console.error(`--set must be one of: ${Object.keys(SETS).join(', ')}`);
  process.exit(1);
}
const readManifest = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { voice: null, keys: [] });
const bundle = JSON.parse(readFileSync(join(root, 'content-dist', 'content.json'), 'utf8'));

if (args.includes('--list-voices')) {
  await listVoices();
  process.exit(0);
}

// Tier 1 (Explorers, ages 7–10) is fully narrated. Innovators use the system voice.
const lines = spokenLines(bundle, 1, extraLines());
const wanted = new Map(lines.map((text) => [speechKey(text), text]));
if (args.includes('--lines')) {
  // Every spoken line with its clip key, as JSON (for checking recordings).
  console.log(JSON.stringify([...wanted]));
  process.exit(0);
}
const clipsIn = (dir) => new Set(existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.ogg')).map((f) => f.slice(0, -4)) : []);

// The voice named with --set (British when only --voice is given), or else every voice
// recorded so far, so a content change gets its new lines in both.
const recordedSets = Object.keys(SETS).filter((name) => readManifest(SETS[name].manifest).voice);
const setNames = setArg ? [setArg] : voiceArg ? ['british'] : recordedSets.length ? recordedSets : ['british'];
let complete = true;
for (const name of setNames) if (!(await record(name))) complete = false;
process.exit(complete ? 0 : 1);

/** Records whatever one voice is missing. Returns false if lines are still missing afterwards. */
async function record(name) {
  const { dir: audioDir, manifest: manifestFile } = SETS[name];
  const old = readManifest(manifestFile);
  const voice = voiceArg ?? old.voice ?? 'en_US-kristin-medium';
  const model = voice.startsWith('elevenlabs:') ? (modelArg ?? old.model ?? 'eleven_multilingual_v2') : null;
  // A new voice is rendered into a staging folder and only replaces the old clips once
  // every line is done, so an interrupted run never leaves two voices mixed. Running the
  // same command again continues where it stopped.
  const sameVoice = old.voice === voice && (old.model ?? null) === model;
  const staging = join(root, '.tools', 'tmp', `staging-${name}-${voice.replace(/[^a-z0-9_-]+/gi, '_')}${model ? `-${model}` : ''}`);
  const outDir = sameVoice ? audioDir : staging;
  const have = clipsIn(outDir);
  const missing = [...wanted].filter(([key]) => !have.has(key));

  console.log(`narration (${name}): ${wanted.size} lines, voice ${voice}${model ? ` (${model})` : ''}; ${missing.length} to record${sameVoice ? '' : ' (new voice)'}`);
  if (model) {
    const chars = missing.reduce((n, [, text]) => n + spoken(text).length, 0);
    console.log(`narration (${name}): that sends ${chars.toLocaleString('en')} characters of lesson text to ElevenLabs`);
  }
  if (checkOnly) return missing.length === 0;

  const ctx = { name, voice, model, outDir, sameVoice, audioDir, manifestFile };
  if (missing.length && model) {
    if (!(await renderElevenLabs(missing, ctx))) return false;
  } else if (missing.length) {
    const python = join(root, '.tools', 'piper', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
    const onnx = join(root, '.tools', 'voices', `${voice}.onnx`);
    if (!existsSync(python) || !existsSync(onnx)) {
      console.error(`Piper or the voice "${voice}" isn't set up; see the top of scripts/build-narration.mjs.`);
      return false;
    }
    mkdirSync(join(root, '.tools', 'tmp'), { recursive: true });
    const jobs = join(root, '.tools', 'tmp', 'narration-jobs.jsonl');
    writeFileSync(jobs, missing.map(([key, text]) => JSON.stringify({ key, text })).join('\n'));
    const run = spawnSync(python, [join(root, 'scripts', 'narration', 'synth.py'), onnx, jobs, outDir], { stdio: 'inherit' });
    if (run.status !== 0) return false;
  }
  if (!sameVoice) {
    // Every line is recorded in the new voice: swap it in.
    for (const key of clipsIn(audioDir)) rmSync(join(audioDir, `${key}.ogg`));
    mkdirSync(audioDir, { recursive: true });
    for (const key of clipsIn(staging)) renameSync(join(staging, `${key}.ogg`), join(audioDir, `${key}.ogg`));
    rmSync(staging, { recursive: true, force: true });
  }
  for (const key of clipsIn(audioDir)) if (!wanted.has(key)) rmSync(join(audioDir, `${key}.ogg`));

  writeManifest(ctx);
  console.log(`narration (${name}): ${readManifest(manifestFile).keys.length} clips ready`);
  return true;
}

function writeManifest({ voice, model, audioDir, manifestFile }) {
  const keys = [...wanted.keys()].filter((k) => existsSync(join(audioDir, `${k}.ogg`))).sort();
  writeFileSync(manifestFile, JSON.stringify(model ? { voice, model, keys } : { voice, keys }, null, 0) + '\n');
}

// ---------------------------------------------------------------- extra lines

/**
 * Lines that don't come from lesson content: spoken guidance (src/lib/voice/lines.json),
 * lines heard during a full UI tour (src/lib/voice/harvested.json, refreshed by
 * scripts/ui/harvest-narration.mjs), and Bit's sentences written inside the Explorer
 * activities themselves (found in their source, so even rarely-seen replies get a clip).
 * Replies built from templates ("Up! That's block 3.") come from src/lib/voice/variants.js,
 * which lists every form each one can take. spokenLines() cleans and de-duplicates them all.
 */
function extraLines() {
  const out = [...activityVariants(bundle)];
  const flat = (v) => (Array.isArray(v) ? v.forEach(flat) : typeof v === 'string' ? out.push(v) : v && typeof v === 'object' ? Object.values(v).forEach(flat) : null);
  flat(JSON.parse(readFileSync(join(root, 'src', 'lib', 'voice', 'lines.json'), 'utf8')));
  const harvested = join(root, 'src', 'lib', 'voice', 'harvested.json');
  if (existsSync(harvested)) flat(JSON.parse(readFileSync(harvested, 'utf8')));
  const t1 = new Set(bundle.modules.filter((m) => m.tier === 1).map((m) => m.id));
  const components = new Set(bundle.lessons.filter((l) => t1.has(l.moduleId)).flatMap((l) => l.steps.filter((s) => s.type === 'activity').map((s) => s.component)));
  for (const c of components) {
    const file = join(root, 'src', 'lib', 'activities', `${c}.svelte`);
    if (!existsSync(file)) continue;
    const src = readFileSync(file, 'utf8').replace(/<style[\s\S]*?<\/style>/, '');
    // Whole sentences in quotes (no ${…} placeholders): what Bit says in this activity.
    for (const m of src.matchAll(/(['"`])((?:(?!\1)[^\\\n$]|\\.){12,200}?)\1/g)) {
      const text = m[2].replace(/\\(['"`])/g, '$1');
      if (/^[A-Z"“]/.test(text) && /\s/.test(text) && /[.!?]["”’)]?$/.test(text) && !/[<>{}=]|https?:/.test(text)) out.push(text);
    }
  }
  return out;
}

// ---------------------------------------------------------------- ElevenLabs

/** Spoken-only fixes (the key comes from the display text, so these never change it). */
function spoken(text) {
  return text.replace(/\bAIs\b/g, "A I's").replace(/\bk-NN\b/g, 'K N N').replace(/\bBit 2\.0\b/g, 'Bit two point oh');
}

/**
 * The key comes from ELEVENLABS_API_KEY, or from a .env file named by ELEVENLABS_ENV_FILE
 * (so it can stay in one place), or from .tools/elevenlabs.key. It is never printed.
 */
function apiKey() {
  const fromEnvFile = (path) => {
    if (!path || !existsSync(path)) return '';
    const m = readFileSync(path, 'utf8').match(/^\s*(?:ELEVENLABS_API_KEY|ELEVEVENLAB_API_KEY|XI_API_KEY)\s*=\s*["']?([^"'\r\n]+)/m);
    return m?.[1]?.trim() ?? '';
  };
  const file = join(root, '.tools', 'elevenlabs.key');
  const key =
    process.env.ELEVENLABS_API_KEY?.trim() ||
    fromEnvFile(process.env.ELEVENLABS_ENV_FILE) ||
    (existsSync(file) ? readFileSync(file, 'utf8').trim() : '');
  if (!key) {
    console.error('No ElevenLabs API key: set ELEVENLABS_API_KEY or ELEVENLABS_ENV_FILE, or put it in .tools/elevenlabs.key');
    process.exit(1);
  }
  return key;
}

async function listVoices() {
  const res = await fetch('https://api.elevenlabs.io/v2/voices?page_size=100', { headers: { 'xi-api-key': apiKey() } });
  if (!res.ok) {
    console.error(`ElevenLabs said ${res.status}: ${(await res.text()).slice(0, 300)}`);
    process.exit(1);
  }
  const { voices } = await res.json();
  for (const v of voices) {
    const labels = Object.values(v.labels ?? {}).join(', ');
    console.log(`elevenlabs:${v.voice_id}  ${v.name}  [${v.category}]  ${labels}`);
  }
}

/** Renders lines with ElevenLabs into ctx.outDir. Returns false if it had to stop. */
async function renderElevenLabs(jobs, ctx) {
  const { model, outDir } = ctx;
  const key = apiKey();
  const voiceId = ctx.voice.slice('elevenlabs:'.length);
  const tmp = join(root, '.tools', 'tmp', 'eleven');
  mkdirSync(tmp, { recursive: true });
  mkdirSync(outDir, { recursive: true });
  let done = 0;
  const one = async ([k, text]) => {
    for (let attempt = 1; ; attempt++) {
      const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
        method: 'POST',
        headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' },
        body: JSON.stringify({
          text: spoken(text),
          model_id: model,
          // Warm and steady, a little slower than normal for early readers (the settings the
          // voice was auditioned with). A fixed seed keeps the delivery even from line to line.
          voice_settings: { stability: 0.6, similarity_boost: 0.8, style: 0.1, use_speaker_boost: true, speed: 0.92 },
          seed: 7,
        }),
      });
      if (res.ok) {
        const mp3 = join(tmp, `${k}.mp3`);
        writeFileSync(mp3, Buffer.from(await res.arrayBuffer()));
        // Trim the silence ElevenLabs leaves, then start every clip with the same 0.12 s of
        // quiet, so speakers that are just waking up (Bluetooth ones especially) don't
        // swallow the first sound.
        const af = 'silenceremove=start_periods=1:start_threshold=-50dB,adelay=120:all=1,apad=pad_dur=0.15';
        const enc = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp3, '-af', af, '-ac', '1', '-c:a', 'libopus', '-b:a', '24k', join(outDir, `${k}.ogg`)], { stdio: 'inherit' });
        rmSync(mp3);
        if (enc.status !== 0) throw new Error('ffmpeg failed');
        done += 1;
        if (done % 50 === 0 || done === jobs.length) console.log(`  ${done}/${jobs.length}`);
        return;
      }
      const body = (await res.text()).slice(0, 300);
      // Busy or rate-limited: wait and retry. Anything else (bad key, no credits) stops the run.
      if ((res.status === 429 || res.status >= 500) && attempt < 6) {
        await new Promise((r) => setTimeout(r, 1500 * attempt));
        continue;
      }
      throw new Error(`ElevenLabs said ${res.status}: ${body}`);
    }
  };
  // A couple of requests at a time stays inside every plan's concurrency limit.
  const queue = [...jobs];
  const workers = Array.from({ length: 2 }, async () => {
    while (queue.length) await one(queue.shift());
  });
  try {
    await Promise.all(workers);
    return true;
  } catch (e) {
    // Keep what was rendered; running the same command again continues from there.
    console.error(String(e.message ?? e));
    if (ctx.sameVoice) writeManifest(ctx);
    console.error(`stopped after ${done} of ${jobs.length}; the app keeps its current ${ctx.name} voice until every line is done`);
    return false;
  }
}
