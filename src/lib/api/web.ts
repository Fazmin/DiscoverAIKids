// The web edition's stand-in for Tauri. The same Rust core runs here as WebAssembly
// (src-tauri/src/web.rs, built by `npm run engine`), so grading, rewards and unlocks can't
// differ from the app. Its database is kept in this browser (IndexedDB) and sent nowhere.

import wasmUrl from '$lib/engine/engine_bg.wasm?url';
import init, { Engine } from '$lib/engine/engine.js';
import type { BackupSummary } from './bindings/BackupSummary';

const DB = 'discover-ai-kids';
const STORE = 'files';
const DATA = 'progress';
const REVISION = 'revision';

/** False when the browser won't keep anything (some private windows): playing still works. */
export const webStorage = { saves: true };

let store: Promise<IDBDatabase | null> | null = null;
function openStore(): Promise<IDBDatabase | null> {
  store ??= new Promise((resolve) => {
    const give = (db: IDBDatabase | null) => {
      if (!db) webStorage.saves = false;
      resolve(db);
    };
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => give(req.result);
      req.onerror = () => give(null);
      req.onblocked = () => give(null);
    } catch {
      give(null);
    }
  });
  return store;
}

async function read<T>(key: string): Promise<T | undefined> {
  const db = await openStore();
  if (!db) return undefined;
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE).objectStore(STORE).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

/** Saves the data and its revision together, so a half-finished save can't be read. */
async function write(data: Uint8Array, revision: number): Promise<void> {
  const db = await openStore();
  if (!db) return;
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(data, DATA);
    tx.objectStore(STORE).put(revision, REVISION);
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

let revision = 0;
let engine: Promise<Engine> | null = null;
function start(): Promise<Engine> {
  engine ??= (async () => {
    const [saved, rev] = await Promise.all([read<Uint8Array>(DATA), read<number>(REVISION), init({ module_or_path: wasmUrl })]);
    revision = rev ?? 0;
    return new Engine(saved);
  })().catch((e) => {
    engine = null; // a dropped connection: the next call tries again
    throw e;
  });
  return engine;
}

/** One command at a time, in every open tab, so two tabs can't overwrite each other. */
let line: Promise<unknown> = Promise.resolve();
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const locked = async (): Promise<T> => (navigator.locks ? await navigator.locks.request(DB, work) : await work());
  const next = line.then(locked, locked);
  line = next.catch(() => {});
  return next;
}

async function save(e: Engine) {
  const next = revision + 1;
  try {
    await write(e.export(), next);
    revision = next;
  } catch {
    webStorage.saves = false; // out of space, or not allowed: keep playing
  }
}

/** Runs `work` on up-to-date data and saves what it changed. */
function withEngine<T>(work: (e: Engine) => T): Promise<T> {
  return inTurn(async () => {
    const e = await start();
    const stored = (await read<number>(REVISION)) ?? 0;
    if (stored > revision) {
      const data = await read<Uint8Array>(DATA);
      if (data) e.load(data);
      revision = stored;
    }
    const before = e.changes();
    try {
      return work(e);
    } finally {
      if (e.changes() !== before) await save(e);
    }
  });
}

/** The backup a grown-up has chosen and been shown, waiting to be confirmed. */
let pending: { name: string; bytes: Uint8Array } | null = null;

function pickFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.daik,.db,application/octet-stream';
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}

async function saveBackup(): Promise<string> {
  const unlocked = await invoke<boolean>('grownups_unlocked');
  if (!unlocked) throw 'a grown-up needs to unlock this first';
  const bytes = await withEngine((e) => e.export());
  const now = new Date();
  const day = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
  const name = `Discover AI Kids backup ${day}.daik`;
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return name;
}

async function chooseBackup(): Promise<BackupSummary | null> {
  const file = await pickFile();
  if (!file) return null;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const summary = JSON.parse(await withEngine((e) => e.inspect(file.name, bytes))) as BackupSummary;
  pending = { name: file.name, bytes };
  return summary;
}

async function restoreBackup(): Promise<BackupSummary> {
  if (!pending) throw 'Choose a backup first.';
  const { name, bytes } = pending;
  const summary = await inTurn(async () => {
    const e = await start();
    const s = JSON.parse(e.restore(name, bytes)) as BackupSummary;
    revision = Math.max(revision, (await read<number>(REVISION)) ?? 0);
    await save(e);
    return s;
  });
  pending = null;
  return summary;
}

export async function invoke<T>(command: string, args: Record<string, unknown> = {}): Promise<T> {
  switch (command) {
    case 'save_backup':
      return (await saveBackup()) as T;
    case 'choose_backup':
      return (await chooseBackup()) as T;
    case 'restore_backup':
      return (await restoreBackup()) as T;
    case 'print_page': // the browser prints by itself
      return false as T;
    case 'set_native_appearance':
      return null as T;
  }
  return JSON.parse(await withEngine((e) => e.invoke(command, JSON.stringify(args)))) as T;
}

/** Asks the browser not to clear progress when it needs space. Call after a child has started. */
export async function keepProgress() {
  try {
    await navigator.storage?.persist?.();
  } catch {
    /* not offered here */
  }
}
