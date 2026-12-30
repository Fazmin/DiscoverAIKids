// The app's version, which has to match in every file below.
//   npm run version:check          prints it, or fails if the files disagree
//   npm run version:set 0.1.45     changes it everywhere (and the release date in CITATION.cff)

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const V = String.raw`(\d+\.\d+\.\d+)`;
// Each pattern: what comes before the version, then the version itself.
const PLACES = [
  ['package.json', String.raw`^(  "version": ")${V}`],
  ['package-lock.json', String.raw`^(  "version": ")${V}`],
  ['package-lock.json', String.raw`^(    "": \{\n      "name": "discover-ai-kids",\n      "version": ")${V}`],
  ['src-tauri/tauri.conf.json', String.raw`^(  "version": ")${V}`],
  ['src-tauri/Cargo.toml', String.raw`^(name = "discover-ai-kids"\nversion = ")${V}`],
  ['src-tauri/Cargo.lock', String.raw`^(name = "discover-ai-kids"\nversion = ")${V}`],
  ['src-tauri/gen/apple/project.yml', String.raw`(CFBundleShortVersionString: )${V}`],
  ['src-tauri/gen/apple/project.yml', String.raw`(CFBundleVersion: ")${V}`],
  ['src-tauri/gen/apple/discover-ai-kids_iOS/Info.plist', String.raw`(<key>CFBundleShortVersionString</key>\s*<string>)${V}`],
  ['src-tauri/gen/apple/discover-ai-kids_iOS/Info.plist', String.raw`(<key>CFBundleVersion</key>\s*<string>)${V}`],
  ['CITATION.cff', String.raw`^(version: )${V}`],
  ['README.md', String.raw`(\(Version )${V}(?=\) \[Computer software\])`],
  ['README.md', String.raw`^(  version = \{)${V}`],
];

const next = process.argv[2];
if (next && !/^\d+\.\d+\.\d+$/.test(next)) {
  console.error(`"${next}" isn't a version like 0.1.45`);
  process.exit(1);
}

const texts = new Map();
const found = PLACES.map(([file, pattern]) => {
  if (!texts.has(file)) texts.set(file, readFileSync(join(root, file), 'utf8'));
  const re = new RegExp(pattern, 'm');
  const was = texts.get(file).match(re)?.[2];
  if (!was) {
    console.error(`No version found in ${file}`);
    process.exit(1);
  }
  if (next) texts.set(file, texts.get(file).replace(re, (_, before) => before + next));
  return { file, was };
});

if (next) {
  const today = new Date().toLocaleDateString('sv'); // 2026-12-29
  texts.set('CITATION.cff', texts.get('CITATION.cff').replace(/^(date-released: ").*(")$/m, `$1${today}$2`));
  for (const [file, text] of texts) writeFileSync(join(root, file), text);
  console.log(`${found[0].was} → ${next} in ${texts.size} files`);
} else if (new Set(found.map((f) => f.was)).size > 1) {
  for (const f of found) console.error(`${f.was}  ${f.file}`);
  console.error('The versions differ. Run: npm run version:set <version>');
  process.exit(1);
} else {
  console.log(found[0].was);
}
