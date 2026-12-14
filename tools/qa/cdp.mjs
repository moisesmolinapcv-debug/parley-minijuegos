// cdp.mjs — Cliente mínimo del Chrome DevTools Protocol (sin dependencias: WebSocket y fetch de Node).
// Lanza Chrome headless con un perfil temporal y devuelve una sesión sobre una pestaña.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function waitForHttp(url, timeoutMs = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch { /* aún no */ }
    await sleep(200);
  }
  throw new Error(`No responde ${url}`);
}

export async function launchChrome({ port = 9333 } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'mj-qa-chrome-'));
  const proc = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync',
    '--disable-background-networking', '--disable-component-update', '--disable-default-apps',
    '--metrics-recording-only', '--no-pings', '--hide-scrollbars', '--mute-audio', 'about:blank',
  ], { stdio: 'ignore' });
  await waitForHttp(`http://127.0.0.1:${port}/json/version`);
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = list.find((t) => t.type === 'page');
  const session = await connect(page.webSocketDebuggerUrl);
  return {
    session,
    async close() {
      try { session.close(); } catch { /* nada */ }
      proc.kill();
      await sleep(400);
      try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome puede tardar en soltar archivos */ }
    },
  };
}

export function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let id = 0;
    const pending = new Map();
    const listeners = new Map();
    ws.onmessage = (msg) => {
      const data = JSON.parse(msg.data);
      if (data.id && pending.has(data.id)) {
        const { res, rej } = pending.get(data.id);
        pending.delete(data.id);
        if (data.error) rej(new Error(`${data.error.message} (${data.error.code})`));
        else res(data.result);
      } else if (data.method) {
        for (const fn of listeners.get(data.method) ?? []) fn(data.params);
      }
    };
    ws.onerror = (e) => reject(e);
    ws.onopen = () => resolve({
      send(method, params = {}) {
        const myId = ++id;
        ws.send(JSON.stringify({ id: myId, method, params }));
        return new Promise((res, rej) => pending.set(myId, { res, rej }));
      },
      on(method, fn) {
        if (!listeners.has(method)) listeners.set(method, []);
        listeners.get(method).push(fn);
      },
      once(method, timeoutMs = 15000) {
        return new Promise((res, rej) => {
          const t = setTimeout(() => rej(new Error(`Timeout esperando ${method}`)), timeoutMs);
          const fn = (p) => {
            clearTimeout(t);
            listeners.set(method, (listeners.get(method) ?? []).filter((x) => x !== fn));
            res(p);
          };
          this.on(method, fn);
        });
      },
      close() { ws.close(); },
    });
  });
}
