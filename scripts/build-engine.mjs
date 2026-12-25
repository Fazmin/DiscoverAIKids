// Compiles the Rust core (src-tauri, see src/web.rs) to WebAssembly for the web edition,
// into src/lib/engine/ (git-ignored): `npm run engine`.
//
// Needs, besides Node:
//   - Rust's wasm target:  rustup target add wasm32-unknown-unknown
//   - clang and llvm-ar that know WebAssembly (SQLite is C). Linux packages do; on a Mac,
//     `brew install llvm`, because Apple's own archiver can't index WebAssembly files.
// The matching wasm-bindgen tool is installed into .tools/ the first time.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const ROOT = join(import.meta.dirname, '..');
const TARGET = 'wasm32-unknown-unknown';
const OUT = join(ROOT, 'src/lib/engine');

function run(cmd, args, env = {}) {
  const r = spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit', env: { ...process.env, ...env } });
  if (r.error) throw r.error;
  if (r.status !== 0) process.exit(r.status ?? 1);
}
const works = (cmd, args = ['--version']) => spawnSync(cmd, args, { encoding: 'utf8' });

/** LLVM's own tools: from the environment, Homebrew, or the PATH. */
function llvm(tool, variable) {
  if (process.env[variable]) return process.env[variable];
  for (const dir of ['/opt/homebrew/opt/llvm/bin', '/usr/local/opt/llvm/bin']) if (existsSync(join(dir, tool))) return join(dir, tool);
  if (!works(tool).error) return tool;
  // Debian and Ubuntu add the version to the name.
  for (let v = 24; v >= 14; v--) if (!works(`${tool}-${v}`).error) return `${tool}-${v}`;
  throw new Error(`${tool} not found: install LLVM (on a Mac, \`brew install llvm\`)`);
}

/** The wasm-bindgen tool must be exactly the version the crate uses. */
function bindgen() {
  const lock = readFileSync(join(ROOT, 'src-tauri/Cargo.lock'), 'utf8');
  const version = lock.match(/name = "wasm-bindgen"\r?\nversion = "([^"]+)"/)?.[1];
  if (!version) throw new Error('wasm-bindgen is missing from Cargo.lock');
  const root = join(ROOT, '.tools/wasm-bindgen');
  const bin = join(root, 'bin', process.platform === 'win32' ? 'wasm-bindgen.exe' : 'wasm-bindgen');
  if (!existsSync(bin) || !works(bin).stdout?.includes(version)) {
    console.log(`Installing wasm-bindgen ${version} into .tools/ (once)`);
    run('cargo', ['install', 'wasm-bindgen-cli', '--version', version, '--locked', '--root', root, '--force']);
  }
  return bin;
}

const args = ['rustc', '--manifest-path', 'src-tauri/Cargo.toml', '--locked', '--lib', '--crate-type', 'cdylib', '--target', TARGET, '--profile', 'web'];
run('cargo', args, {
  CC_wasm32_unknown_unknown: llvm('clang', 'CC_wasm32_unknown_unknown'),
  AR_wasm32_unknown_unknown: llvm('llvm-ar', 'AR_wasm32_unknown_unknown'),
  // Parts of SQLite the app never uses.
  SQLITE_WASM_RS_FLAGS: ['FTS5', 'RTREE', 'SESSION', 'PREUPDATE_HOOK', 'MATH_FUNCTIONS', 'BYTECODE_VTAB', 'DBPAGE_VTAB', 'DBSTAT_VTAB', 'STMTVTAB', 'OFFSET_SQL_FUNC']
    .map((f) => `-USQLITE_ENABLE_${f}`)
    .join(' '),
});

mkdirSync(OUT, { recursive: true });
run(bindgen(), ['--target', 'web', '--remove-name-section', '--out-dir', OUT, '--out-name', 'engine', join(ROOT, 'src-tauri/target', TARGET, 'web/discover_ai_kids_lib.wasm')]);

const wasm = join(OUT, 'engine_bg.wasm');
console.log(`engine: ${(statSync(wasm).size / 1e6).toFixed(2)} MB, ${(gzipSync(readFileSync(wasm)).length / 1e6).toFixed(2)} MB compressed`);
