#!/usr/bin/env node
// 在自己的電腦上看場景：node tools/serve.mjs [埠號]
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TYPE = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.woff': 'font/woff', '.woff2': 'font/woff2',
};

/** 只開給自己的電腦（127.0.0.1）。埠號被占用時，會自動換下一個 */
export async function serve(port = 8000, { missing } = {}) {
  const server = createServer(async (req, res) => {
    let path; try { path = normalize(decodeURIComponent(new URL(req.url, 'http://localhost').pathname)); } catch { path = '..'; }
    if (path.includes('..') || /(^|[\\/])\./.test(path)) { res.writeHead(403); return res.end(); }
    try {
      let file = join(ROOT, path), s = await stat(file); if (s.isDirectory()) { file = join(file, 'index.html'); s = await stat(file); }
      const head = { 'content-type': TYPE[extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache', 'accept-ranges': 'bytes' }, part = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
      if (part) {   // 音樂要能從中間開始讀，Safari 才播得出來
        const a = +part[1], b = part[2] ? Math.min(+part[2], s.size - 1) : s.size - 1; if (a > b) { res.writeHead(416, { 'content-range': `bytes */${s.size}` }); return res.end(); }
        res.writeHead(206, { ...head, 'content-range': `bytes ${a}-${b}/${s.size}`, 'content-length': b - a + 1 }); return createReadStream(file, { start: a, end: b }).pipe(res);
      }
      res.writeHead(200, { ...head, 'content-length': s.size }); createReadStream(file).pipe(res);
    } catch { if (!/favicon/.test(path)) missing?.(path); res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); res.end('找不到這個檔案'); }
  });
  for (let n = 0; ; n++) {
    try { await new Promise((ok, no) => { server.once('error', no); server.listen(port ? port + n : 0, '127.0.0.1', () => { server.off('error', no); ok(); }); }); break; }
    catch (e) { if (e.code !== 'EADDRINUSE' || n > 20) throw e; }
  }
  return { url: `http://localhost:${server.address().port}/`, close: () => { server.closeAllConnections?.(); server.close(); } };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { url } = await serve(Number(process.argv[2]) || 8000, { missing: p => console.log('找不到檔案：' + p) });
  console.log(`場景　　${url}\n製作器　${url}editor/\n素材　　${url}gallery.html\n\n改完 scene.json，重新整理網頁就會更新。按 Ctrl+C 結束。`);
}
