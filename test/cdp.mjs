// Minimal CDP driver for testing the app in headless Chrome
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const PORT = 9222;
const APP = 'http://127.0.0.1:8099/index.html';
const OUT = process.env.OUT || '/tmp/shots';
fs.mkdirSync(OUT, { recursive: true });

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function getWs() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await r.json();
      const page = list.find(t => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch (e) { }
    await sleep(250);
  }
  throw new Error('chrome not ready');
}

class CDP {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.logs = []; this.errors = []; }
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    const c = new CDP(ws);
    ws.onmessage = ev => { try {
      const msg = JSON.parse(ev.data);
      if (msg.id && c.pending.has(msg.id)) {
        const { res, rej } = c.pending.get(msg.id);
        c.pending.delete(msg.id);
        msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
      } else if (msg.method === 'Runtime.executionContextCreated') {
        c.contexts.push(msg.params.context);
      } else if (msg.method === 'Runtime.consoleAPICalled') {
        c.logs.push(msg.params.type + ': ' + msg.params.args.map(a => a.value ?? a.description ?? '').join(' '));
      } else if (msg.method === 'Runtime.exceptionThrown') {
        c.errors.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''));
      } else if (msg.method === 'Log.entryAdded') {
        const e = msg.params.entry;
        if (e.level === 'error') c.errors.push(e.text + ' ' + (e.url || ''));
      }
    } catch (err) { /* ignore oversized frames */ } };
    return c;
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
      setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); rej(new Error('timeout ' + method)); } }, 45000);
    });
  }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error('eval: ' + r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || ''));
    return r.result.value;
  }
  async evalIn(match, expr) {
    const ctx = this.contexts.filter(c => (c.origin || '').includes(match) || (c.name || '').includes(match)).pop();
    if (!ctx) throw new Error('no context for ' + match + ' have: ' + this.contexts.map(c => c.origin).join(','));
    const r = await this.send('Runtime.evaluate', { expression: expr, contextId: ctx.id, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error('eval: ' + r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || ''));
    return r.result.value;
  }
  async shot(name) {
    const r = await this.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.writeFileSync(`${OUT}/${name}.png`, Buffer.from(r.data, 'base64'));
    return `${OUT}/${name}.png`;
  }
  async setSize(w, h) {
    await this.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true });
  }
}

export async function run(tests) {
  const chrome = spawn('google-chrome', [
    '--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/badr-prof',
    '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars',
    '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required', 'about:blank'
  ], { stdio: 'ignore', detached: false });
  let cdp;
  try {
    const ws = await getWs();
    cdp = await CDP.connect(ws);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.setSize(390, 844);
    await tests(cdp, { APP, sleep });
  } finally {
    try { cdp && cdp.ws.close(); } catch (e) { }
    chrome.kill('SIGKILL');
  }
}
