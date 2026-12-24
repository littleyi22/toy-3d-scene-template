/* player.js：播放介面。場景標題、說明、音樂、環繞、全螢幕按鈕都在這裡。
 *
 *   import { play } from './kit/player.js';
 *   play(document.getElementById('scene'), { scene: 場景內容, base: './' });
 */
import { createToyScene } from './toy-scene.js';
import { packScene } from './scene-format.js';

const CSS = `
.toy{position:relative;overflow:hidden;background:linear-gradient(#bfe0ff,#f4f0e0);font-family:"PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif;color:#3b2817;line-height:1.7}
.toy *{box-sizing:border-box}
.toy-view{position:absolute;inset:0}
.toy-info{position:absolute;left:16px;top:16px;max-width:min(360px,calc(100% - 32px));background:rgba(255,253,246,.94);border:3px solid #3b2817;border-radius:18px;padding:10px 16px;pointer-events:auto}
.toy-info h1{font-size:clamp(17px,2.3vw,24px);line-height:1.4;margin:0;font-weight:800}
.toy-info p{margin:4px 0 0;font-size:clamp(14px,1.5vw,16px);white-space:pre-line;max-height:32vh;overflow:auto}
.toy-info summary{list-style:none;cursor:pointer;display:flex;gap:10px;align-items:center;justify-content:space-between}
.toy-info summary::-webkit-details-marker{display:none}
.toy-info summary svg{width:18px;height:18px;flex:none;transition:transform .2s}
.toy-info[open] summary svg{transform:rotate(180deg)}
.toy-bar{position:absolute;right:16px;bottom:16px;display:flex;gap:10px}
.toy-bar button{width:50px;height:50px;border-radius:50%;border:3px solid #3b2817;background:#fffdf6;color:#3b2817;display:grid;place-items:center;cursor:pointer;padding:0;touch-action:manipulation}
.toy-bar button:hover{background:#ffe9c7}
.toy-bar button[aria-pressed=true]{background:#f47b20;color:#fff}
.toy-bar svg{width:24px;height:24px}
.toy-bar a{height:50px;border-radius:25px;border:3px solid #3b2817;background:#fffdf6;color:#3b2817;display:flex;align-items:center;padding:0 18px;font-weight:800;text-decoration:none;white-space:nowrap}
.toy-bar a:hover{background:#ffe9c7}
.toy :focus-visible{outline:3px solid #1677c9;outline-offset:3px}
.toy-by{position:absolute;left:16px;bottom:14px;max-width:calc(100% - 390px);font-size:12px;line-height:1.5;color:#3b2817;background:rgba(255,253,246,.82);border-radius:8px;padding:2px 8px}
.toy-by a{color:inherit}
.toy-load{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:14px;text-align:center;background:linear-gradient(#cfe8ff,#fff6e2);font-weight:700;font-size:18px;padding:24px;transition:opacity .45s}
.toy-load.off{opacity:0;pointer-events:none}
.toy-load i{display:block;width:min(260px,70vw);height:16px;border:3px solid #3b2817;border-radius:10px;background:#fffdf6;overflow:hidden}
.toy-load i::after{content:"";display:block;height:100%;width:100%;background:#f47b20;transform-origin:left;transform:scaleX(var(--k,0));transition:transform .25s}
.toy-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);margin:0;padding:0}
.toy-note{position:absolute;left:50%;top:16px;transform:translateX(-50%);z-index:3;max-width:min(560px,calc(100% - 32px));max-height:50%;overflow:auto;background:#fff3d6;border:3px solid #b3501a;border-radius:14px;padding:10px 16px;font-size:14px}
.toy-note ul{margin:4px 0 0;padding-left:1.3em}
@media(max-width:600px){.toy-info{left:10px;top:10px;padding:8px 13px}.toy-bar{right:10px;bottom:10px;gap:8px}.toy-bar button{width:46px;height:46px}.toy-bar a{height:46px;padding:0 14px}.toy-by{left:10px;bottom:64px;max-width:calc(100% - 20px);font-size:11px}}
@media(prefers-reduced-motion:reduce){.toy *,.toy *::after{transition:none!important}}`;
const ICON = {
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>', spin: '<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v5h-5"/>',
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', down: '<path d="M5 9l7 7 7-7"/>' };
const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

/** box 要有固定的寬和高。check 為 true 時，會在畫面上列出場景裡寫錯的地方。edit 是製作器的網址，會多一個「拿來改」按鈕。 */
export async function play(box, { scene, base = './', fallback = [], props = {}, allowFiles = false, check = false, credit = true, edit = '' } = {}) {
  if (!document.getElementById('toy-css')) { const s = make('style'); s.id = 'toy-css'; s.textContent = CSS; document.head.append(s); }
  box.classList.add('toy'); box.replaceChildren(); const view = make('div', 'toy-view'), load = make('div', 'toy-load'), msg = make('div', '', '正在把場景擺出來…'), bar = make('i'); load.append(msg, bar); load.setAttribute('role', 'status'); box.append(view, load);
  const fail = t => { bar.remove(); msg.textContent = t; load.classList.remove('off'); };
  let toy, res; try { const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) { fail('這台裝置的瀏覽器不能顯示 3D，請換一台試試。'); return null; } gl.getExtension('WEBGL_lose_context')?.loseContext();
    toy = await createToyScene(view, { base, fallback, props, allowFiles }); res = await toy.load(scene, { onProgress: (a, b) => { bar.style.setProperty('--k', b ? a / b : 1); } }); } catch (e) { console.error(e); fail('場景沒有打開：' + e.message); return null; }
  const d = toy.data; toy.canvas.setAttribute('role', 'img'); toy.canvas.setAttribute('aria-label', `3D 場景${d.title ? '：' + d.title : ''}。可以拖曳旋轉、滾輪縮放。`);
  if (d.title || d.text) { const t = d.title || '場景說明'; if (d.text) { const i = make('details', 'toy-info'), s = make('summary'), h = make('h1', '', t); s.append(h); s.insertAdjacentHTML('beforeend', svg('down')); i.append(s, make('p', '', d.text)); i.open = box.clientWidth > 700; box.append(i); } else { const i = make('div', 'toy-info'); i.append(make('h1', '', t)); box.append(i); } }
  const says = toy.items.filter(i => i.d.say); if (says.length) { const u = make('ul', 'toy-sr'); u.setAttribute('aria-label', '場景裡的對話'); for (const i of says) u.append(make('li', '', `${i.d.name || toy.known.get(i.d.id)?.zh || ''}：${i.d.say}`)); box.append(u); }   // 給螢幕報讀軟體
  const bars = make('div', 'toy-bar'), button = (k, label, f) => { const b = make('button'); b.type = 'button'; b.innerHTML = svg(k); b.setAttribute('aria-label', label); b.title = label; b.onclick = () => f(b); bars.append(b); return b; };
  let song; if (d.music) button('music', '播放音樂', b => { if (!song) { song = new Audio(toy.base + toy.known.songs.get(d.music).file); song.loop = true; song.volume = .55; } const on = song.paused; on ? song.play().catch(() => b.setAttribute('aria-pressed', false)) : song.pause(); b.setAttribute('aria-pressed', on); b.title = on ? '關掉音樂' : '播放音樂'; b.setAttribute('aria-label', b.title); });
  const spin = button('spin', '自動環繞', () => { toy.controls.autoRotate = !toy.controls.autoRotate; }), home = d.camera; button('home', '回到開始的視角', () => { toy.controls.autoRotate = false; toy.setCamera(home); });
  const root = box.requestFullscreen ? 'requestFullscreen' : box.webkitRequestFullscreen ? 'webkitRequestFullscreen' : null; if (root) button('full', '全螢幕', () => { document.fullscreenElement || document.webkitFullscreenElement ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : box[root](); });
  if (edit) { const a = make('a', '', '拿來改'); a.href = edit; a.title = '用製作器打開這個場景，改成自己的'; if (window.top !== window) { a.target = '_blank'; a.rel = 'noopener'; } bars.prepend(a); packScene({ ...scene }).then(s => { a.href = `${edit}#s=${s}`; }, () => {}); }
  toy.tick = () => { const on = String(toy.controls.autoRotate); if (spin.getAttribute('aria-pressed') !== on) spin.setAttribute('aria-pressed', on); }; box.append(bars);
  if (credit) { const c = make('div', 'toy-by'), a = make('a', '', '奕鈞老師 玩具風 3D 素材'), l = make('a', '', 'CC BY-NC-SA 4.0'); a.href = 'https://github.com/littleyi22/toy-3d-scene-template'; l.href = 'https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hant'; for (const x of [a, l]) { x.target = '_blank'; x.rel = 'noopener'; } c.append(a, '，', l); box.append(c); }
  if (res.notes.length) { console.warn('場景裡有幾個地方要改：\n' + res.notes.join('\n')); if (check) { const n = make('div', 'toy-note', '場景裡有幾個地方要改：'), u = make('ul'); for (const t of res.notes) u.append(make('li', '', t)); n.append(u); box.append(n); } }
  requestAnimationFrame(() => load.classList.add('off')); setTimeout(() => load.remove(), 900); return toy;
}
