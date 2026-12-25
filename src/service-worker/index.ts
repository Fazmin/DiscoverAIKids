/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
/// <reference types="@sveltejs/kit" />
// Web edition only: keeps the app in the browser, so it opens quickly and keeps working
// without a connection. The app itself is stored on the first visit; Bit's recorded lines
// (over 40 MB) are stored one by one, as they are heard.

import { base, build, files, version } from '$service-worker';

const sw = self as unknown as ServiceWorkerGlobalScope;
const APP = `app-${version}`;
const VOICE = 'voice-v1';
const PAGE = `${base}/`;
const isVoice = (path: string) => path.startsWith(`${base}/narration`);
const shell = [PAGE, ...build, ...files.filter((f) => !isVoice(f))];
const known = new Set(shell);

sw.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(APP)
      .then((cache) => cache.addAll(shell))
      .then(() => sw.skipWaiting()),
  );
});

sw.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // A page still open from the last version may ask for its old files, so keep that one.
      const old = (await caches.keys()).filter((k) => k.startsWith('app-') && k !== APP);
      for (const key of old.slice(0, -1)) await caches.delete(key);
      await sw.clients.claim();
    })(),
  );
});

/** Audio players ask for part of a file; a stored clip has to answer the same way. */
async function part(request: Request, response: Response): Promise<Response> {
  const range = request.headers.get('range')?.match(/^bytes=(\d+)-(\d*)$/);
  if (!range) return response;
  const body = await response.arrayBuffer();
  const start = Number(range[1]);
  const end = Math.min(range[2] ? Number(range[2]) : body.byteLength - 1, body.byteLength - 1);
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${body.byteLength}` } });
  return new Response(body.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': response.headers.get('Content-Type') ?? 'audio/ogg',
      'Content-Range': `bytes ${start}-${end}/${body.byteLength}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

async function voice(request: Request, path: string): Promise<Response> {
  const cache = await caches.open(VOICE);
  let clip = await cache.match(path);
  if (!clip) {
    const fresh = await fetch(path); // the whole clip, whatever part was asked for
    if (!fresh.ok) return fresh;
    clip = fresh.clone();
    void cache.put(path, fresh).catch(() => {}); // no room left: just play it
  }
  return part(request, clip);
}

async function page(request: Request): Promise<Response> {
  // Every address in the app is the same page. A fresh one if there's a connection, so a new
  // version arrives; the stored one if there isn't, or if it's slow.
  const stored = await caches.match(PAGE, { ignoreSearch: true });
  try {
    const fresh = await fetch(PAGE, { signal: stored ? AbortSignal.timeout(3000) : request.signal });
    if (fresh.ok) return fresh;
  } catch {
    /* offline */
  }
  return stored ?? Response.error();
}

sw.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(PAGE)) return;
  if (request.mode === 'navigate') return event.respondWith(page(request));
  if (isVoice(url.pathname)) return event.respondWith(voice(request, url.pathname));
  if (known.has(url.pathname) || url.pathname.startsWith(`${base}/_app/`))
    event.respondWith(caches.match(url.pathname).then((r) => r ?? fetch(request)));
});
