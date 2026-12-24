#!/usr/bin/env node
// 拍下場景的畫面：node tools/screenshot.mjs [場景檔] [輸出的圖片]
// 例：node tools/screenshot.mjs scene.json preview.png
// 需要 Node 22 以上，還有 Chrome 或 Edge。瀏覽器裝在別的地方時，用環境變數 CHROME_PATH 指定。
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve } from './serve.mjs';

if (typeof WebSocket === 'undefined') { console.error('需要 Node 22 以上的版本'); process.exit(1); }
const [scene = 'scene.json', out = 'preview.png'] = process.argv.slice(2), wait = ms => new Promise(r => setTimeout(r, ms));
const windows = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean).flatMap(p => [join(p, 'Google/Chrome/Application/chrome.exe'), join(p, 'Microsoft/Edge/Application/msedge.exe')]);
const mac = ['Google Chrome', 'Microsoft Edge', 'Chromium'].map(n => `/Applications/${n}.app/Contents/MacOS/${n}`), linux = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium'];
const browser = [process.env.CHROME_PATH, ...mac, ...windows, ...linux].find(p => p && existsSync(p));
if (!browser) { console.error('找不到 Chrome 或 Edge，請用環境變數 CHROME_PATH 指定位置'); process.exit(1); }

const site = await serve(0, { missing: p => console.log('找不到檔案：' + p) }), profile = await mkdtemp(join(tmpdir(), 'toy-shot-'));
const app = spawn(browser, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--disable-extensions', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--window-size=1280,720', `--user-data-dir=${profile}`, ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []), 'about:blank'], { stdio: 'ignore' });
try {
  let port, end = Date.now() + 20000;
  while (!port) { port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '')).split('\n')[0]; if (Date.now() > end) throw new Error('瀏覽器沒有啟動'); if (!port) await wait(100); }
  const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page'), ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let n = 0; const jobs = new Map(), notes = [];
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data), p = m.params; if (m.id) { const j = jobs.get(m.id); jobs.delete(m.id); return m.error ? j.no(new Error(m.error.message)) : j.ok(m.result); }
    if (m.method === 'Runtime.exceptionThrown') notes.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(p.type)) notes.push(p.args.map(a => a.value ?? a.description ?? '').join(' '));
  };
  const send = (method, params = {}) => new Promise((ok, no) => { jobs.set(++n, { ok, no }); ws.send(JSON.stringify({ id: n, method, params })); }), ask = async e => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result.value;
  await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${site.url}?scene=${encodeURIComponent(scene)}` }); end = Date.now() + 60000;
  while (!(await ask(`!!document.querySelector('.toy-bar') && !document.querySelector('.toy-load')`).catch(() => false))) { if (Date.now() > end) throw new Error(`場景沒有打開：${await ask('document.body.innerText')}\n${notes.join('\n')}`); await wait(200); }
  await wait(1500); const format = /\.jpe?g$/i.test(out) ? 'jpeg' : /\.webp$/i.test(out) ? 'webp' : 'png';
  await writeFile(out, Buffer.from((await send('Page.captureScreenshot', { format })).data, 'base64')); console.log(`存好了：${out}`);
  if (notes.length) { console.log('網頁有訊息要看：\n' + notes.join('\n')); process.exitCode = 1; } ws.close();
} catch (e) { console.error(e.message); process.exitCode = 1; } finally { app.kill(); site.close(); await wait(300); await rm(profile, { recursive: true, force: true }).catch(() => {}); }
