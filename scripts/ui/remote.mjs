// Talks to the real app's automation bridge (src-tauri/src/automation.rs), which debug
// builds open when started with DISCOVER_AI_AUTOMATION=<port>. It runs JavaScript inside
// the app's own WebKit web view on macOS and iOS, where there is no debugging port.
//
//   const app = await remote();                    // default port 9341
//   await app.evaluate('return document.title');  // the body of an async function
//   await app.invoke('list_profiles');            // a Rust command, through the app's own IPC
//
// `tauri dev` restarts the app when Rust files change; calls made while it restarts wait
// for it to come back (up to a minute) instead of failing.

import net from 'node:net';

export const AUTOMATION_PORT = Number(process.env.DISCOVER_AI_AUTOMATION ?? 9341);
const RECONNECT_MS = 60_000;

export async function remote(port = AUTOMATION_PORT, { retryForMs = 0 } = {}) {
  let socket = null;
  let connecting = null;
  const waiting = new Map();
  let nextId = 1;

  const open = () =>
    new Promise((resolve, reject) => {
      const s = net.connect({ host: '127.0.0.1', port }, () => resolve(s));
      s.once('error', reject);
    });

  async function connect(patienceMs) {
    const started = Date.now();
    for (;;) {
      try {
        const s = await open();
        attach(s);
        return s;
      } catch (err) {
        if (Date.now() - started >= patienceMs) {
          throw new Error(`no automation bridge on 127.0.0.1:${port} (${err.code ?? err.message}); start a debug build with DISCOVER_AI_AUTOMATION=${port}`);
        }
        await new Promise((r) => setTimeout(r, 500));
      }
    }
  }

  function attach(s) {
    socket = s;
    s.setEncoding('utf8');
    let buffer = '';
    s.on('data', (chunk) => {
      buffer += chunk;
      let nl;
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl);
        buffer = buffer.slice(nl + 1);
        if (!line.trim()) continue;
        const reply = JSON.parse(line);
        waiting.get(reply.id)?.(reply);
        waiting.delete(reply.id);
      }
    });
    s.on('error', () => {});
    s.on('close', () => {
      if (socket === s) socket = null;
      for (const done of waiting.values()) done({ ok: false, error: 'automation bridge closed (the app restarted?)' });
      waiting.clear();
    });
  }

  async function ready() {
    if (socket) return socket;
    connecting ??= connect(RECONNECT_MS).finally(() => (connecting = null));
    return connecting;
  }

  await connect(retryForMs);

  /** Sends one request; resolves to { ok, value } or { ok: false, error }. */
  const send = async (request) => {
    const s = await ready();
    return new Promise((resolve) => {
      const id = nextId++;
      waiting.set(id, resolve);
      s.write(JSON.stringify({ ...request, id }) + '\n');
    });
  };
  /** Runs `js` (an async function body) in the app. */
  const call = (js) => send({ js });

  return {
    call,
    /** Like call(), but returns the value and throws on failure. */
    async evaluate(js) {
      const r = await call(js);
      if (!r.ok) throw new Error(typeof r.error === 'string' ? r.error : JSON.stringify(r.error));
      return r.value;
    },
    /** Calls a Rust command the way the page does; resolves to { ok, value } or { ok: false, error }. */
    invoke: (cmd, args = {}) => call(`return await window.__TAURI_INTERNALS__.invoke(${JSON.stringify(cmd)}, ${JSON.stringify(args)});`),
    /** macOS only: { native: 'snapshot', path } saves the window's web view as PNG; 'sheet' / 'close-sheet'. */
    native: (action, extra = {}) => send({ native: action, ...extra }),
    close: () => socket?.end(),
  };
}
