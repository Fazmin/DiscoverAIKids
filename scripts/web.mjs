// The web edition and the website around it (docs/WEB.md):
//   node scripts/web.mjs dev       the app in a browser, at http://localhost:1430
//   node scripts/web.mjs build     the finished website, in site-dist/
//   node scripts/web.mjs site      only the page around the app, at http://localhost:1440
//   node scripts/web.mjs preview   serves site-dist/ the way GitHub Pages does
//
// BASE_PATH is the folder the website lives in: "/DiscoverAIKids" on GitHub Pages (the
// default), or "" for a domain of its own.

import { spawnSync } from 'node:child_process';
import { cpSync, createReadStream, existsSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const OUT = join(ROOT, 'site-dist');
const BASE = (process.env.BASE_PATH ?? '/DiscoverAIKids').replace(/\/$/, '');
const mode = process.argv[2];

function vite(args, env, cwd = ROOT) {
  const bin = join(ROOT, 'node_modules/vite/bin/vite.js');
  const r = spawnSync(process.execPath, [bin, ...args], { cwd, stdio: 'inherit', env: { ...process.env, VITE_EDITION: 'web', ...env } });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

function needEngine() {
  if (existsSync(join(ROOT, 'src/lib/engine/engine_bg.wasm'))) return;
  console.error('Build the engine first: npm run engine');
  process.exit(1);
}

function build() {
  needEngine();
  rmSync(OUT, { recursive: true, force: true });
  vite(['build'], { BASE_PATH: `${BASE}/play` });
  vite(['build'], { BASE_PATH: BASE }, join(ROOT, 'site'));
  cpSync(join(ROOT, 'site/build'), OUT, { recursive: true });
  // GitHub Pages answers unknown addresses with 404.html. Inside the app every address is the
  // same page, so a reload or a shared link (…/play/home) opens it; anything else gets the
  // website's own "not found" page.
  const play = readFileSync(join(OUT, 'play/index.html'), 'utf8');
  const lost = readFileSync(join(OUT, '404.html'), 'utf8');
  const hop = `<script>if(location.pathname.startsWith(${JSON.stringify(`${BASE}/play/`)})){sessionStorage.setItem('deep-link',location.pathname.slice(${`${BASE}/play`.length})+location.search);location.replace(${JSON.stringify(`${BASE}/play/`)})}</script>`;
  writeFileSync(join(OUT, '404.html'), lost.replace('<head>', `<head>${hop}`));
  if (!play.includes(`${BASE}/play/_app/`)) throw new Error('the app was built for another folder');
  // …and the app puts the address back before it starts.
  const back = `<script>try{const d=sessionStorage.getItem('deep-link');if(d){sessionStorage.removeItem('deep-link');history.replaceState(null,'',${JSON.stringify(`${BASE}/play`)}+d)}}catch{}</script>`;
  // On a phone or tablet it can be added to the home screen, where it opens like an app.
  const app = {
    name: 'Discover AI Kids', short_name: 'AI Kids', description: 'Learn how AI works by teaching a robot. For ages 7 to 14.',
    id: `${BASE}/play/`, start_url: `${BASE}/play/`, scope: `${BASE}/play/`, display: 'standalone', background_color: '#f8f9fd', theme_color: '#f8f9fd', lang: 'en',
    icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }],
  };
  writeFileSync(join(OUT, 'play/manifest.webmanifest'), JSON.stringify(app));
  for (const size of [192, 512]) cpSync(join(ROOT, `site/icons/icon-${size}.png`), join(OUT, `play/icon-${size}.png`));
  const head = `${back}<link rel="manifest" href="${BASE}/play/manifest.webmanifest"><link rel="apple-touch-icon" href="${BASE}/icon-180.png"><meta name="description" content="${app.description}">`;
  writeFileSync(join(OUT, 'play/index.html'), play.replace('<head>', `<head>${head}`));
  writeFileSync(join(OUT, '.nojekyll'), ''); // or Pages would drop the _app folders
  console.log(`site-dist/ is ready (for ${BASE || '/'})`);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm',
  '.ogg': 'audio/ogg', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4',
  '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain', '.webp': 'image/webp',
};

function preview() {
  const port = Number(process.env.PORT ?? 4173);
  createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = path.startsWith(`${BASE}/`) || path === BASE ? normalize(join(OUT, path.slice(BASE.length))) : null;
    if (file && !file.startsWith(OUT)) file = null;
    if (file && existsSync(file) && statSync(file).isDirectory()) {
      if (!path.endsWith('/')) return void res.writeHead(301, { Location: `${path}/` }).end();
      file = join(file, 'index.html');
    }
    const found = !!file && existsSync(file);
    const send = found ? file : join(OUT, '404.html');
    const size = statSync(send).size;
    const headers = { 'Content-Type': TYPES[extname(send)] ?? 'application/octet-stream', 'Accept-Ranges': 'bytes' };
    const range = found && req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    if (range) {
      const start = Number(range[1]);
      const end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
      res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
      return void createReadStream(send, { start, end }).pipe(res);
    }
    res.writeHead(found ? 200 : 404, { ...headers, 'Content-Length': size });
    createReadStream(send).pipe(res);
  }).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}${BASE}/`));
}

if (mode === 'dev') {
  needEngine();
  vite(['dev'], {});
} else if (mode === 'site') vite(['dev'], {}, join(ROOT, 'site'));
else if (mode === 'build') build();
else if (mode === 'preview') preview();
else {
  console.error('usage: node scripts/web.mjs dev | site | build | preview');
  process.exit(1);
}
