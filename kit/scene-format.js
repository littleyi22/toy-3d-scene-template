/* scene-format.js：scene.json 的格式。
 * 檢查、整理和分享連結都在這裡。這個檔案不需要 three.js，網頁和 Node 都能用。 */

export const GROUNDS = { stone: '石板地', wood: '木地板', earth: '黃土地', grass: '草地', road: '鄉間小路', river: '水岸' };
export const BACKDROPS = { hills: '遠山', town: '民宅街景', court: '官署庭院', palace: '皇宮庭院', city: '長安城', room: '室內', none: '只有天空' };
export const LIGHTS = { day: '晴天', soft: '柔和', sunset: '夕陽', night: '夜晚' };
export const MOODS = { shock: '驚嚇', angry: '生氣', calm: '安心', happy: '大笑', sad: '大哭' };
export const BUBBLES = { always: '一直顯示', click: '點人物才出現' };
export const MOVES = ['walk', 'run', 'gallop'];          // 會移動位置的動作
export const LIMIT = { items: 150, far: 40, title: 40, text: 300, name: 16, say: 120 };
export const BLANK = { title: '', text: '', ground: 'grass', backdrop: 'hills', light: 'day', items: [] };

const num = (v, lo, hi, d = 2) => { const n = typeof v === 'string' ? parseFloat(v) : v; return Number.isFinite(n) ? +Math.min(hi, Math.max(lo, n)).toFixed(d) : null; };
const str = (v, n) => typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, n) : '';
const point = (v, n, lim) => Array.isArray(v) && v.length >= n && v.slice(0, n).every(k => num(k, -lim, lim) !== null) ? v.slice(0, n).map(k => num(k, -lim, lim)) : null;

/** 把目錄（assets.json）整理成用 id 查的表 */
export const indexCatalog = catalog => Object.assign(new Map([...catalog.characters, ...catalog.props].map(a => [a.id, a])), { songs: new Map((catalog.music || []).map(m => [m.id, m])) });

/** 整理一份場景：補上預設值、拿掉不合規定的內容。
 *  known：可以用的 id（Map 或 Set）。allowFiles：允許 items 用 file 指定自己的 GLB（分享連結一律不允許）。
 *  回傳 { scene, notes }，notes 是每個問題的說明。 */
export function cleanScene(data, known, { allowFiles = false, extra = [] } = {}) {
  const notes = [], s = {}, src = data && typeof data === 'object' && !Array.isArray(data) ? data : {}, has = id => known.has(id) || extra.includes(id), songs = known.songs;
  if (src !== data) notes.push('場景的最外層要是一個 { } 物件');
  s.title = str(src.title, LIMIT.title); s.text = str(src.text, LIMIT.text);
  const pick = (key, list, def) => { if (src[key] == null) return def; if (Object.hasOwn(list, src[key])) return src[key]; notes.push(`${key} 不能是「${str(src[key], 20)}」，可以用：${Object.keys(list).join('、')}`); return def; };
  s.ground = pick('ground', GROUNDS, BLANK.ground); s.backdrop = pick('backdrop', BACKDROPS, BLANK.backdrop); s.light = pick('light', LIGHTS, BLANK.light);
  if (pick('bubbles', BUBBLES, 'always') === 'click') s.bubbles = 'click';
  if (src.music) { if (!songs || songs.has(src.music)) s.music = str(src.music, 40); else notes.push(`music 沒有「${str(src.music, 30)}」這首，可以用：${[...songs.keys()].join('、')}`); }
  const c = src.camera; if (c) { const from = point(c.from, 3, 60), to = point(c.to, 3, 60); if (from && to && Math.hypot(...from.map((v, i) => v - to[i])) > .5) s.camera = { from, to }; else notes.push('camera 要寫成 {"from":[x,y,z],"to":[x,y,z]}'); }
  if (src.items != null && !Array.isArray(src.items)) notes.push('items 要是一個 [ ] 清單');
  const list = Array.isArray(src.items) ? src.items : []; if (list.length > LIMIT.items) notes.push(`最多放 ${LIMIT.items} 件，後面的 ${list.length - LIMIT.items} 件沒有放進來`);
  s.items = []; list.slice(0, LIMIT.items).forEach((it, i) => {
    const say = t => notes.push(`第 ${i + 1} 件（${str(it?.id ?? it?.file, 40) || '沒有 id'}）：${t}`); if (!it || typeof it !== 'object') return say('格式不對'); const o = {}, file = typeof it.file === 'string' && it.file;
    if (file) { if (!allowFiles) return say('這裡不能使用自己的模型檔'); if (/^([a-z]+:|\/\/)/i.test(file) || !/\.(glb|gltf)$/i.test(file)) return say('file 要是專案裡的 .glb 檔'); o.file = file; }
    else { if (!has(it.id)) return say('沒有這個 id'); o.id = it.id; }
    const x = num(it.x, -LIMIT.far, LIMIT.far), z = num(it.z, -LIMIT.far, LIMIT.far); if (x === null || z === null) say('要有 x 和 z'); o.x = x ?? 0; o.z = z ?? 0;
    const y = num(it.y, -2, 15), turn = num(it.turn, -3600, 3600, 0), size = num(it.size, .2, 5); if (it.on === true) o.on = true; else if (y) o.y = y; if (turn % 360) o.turn = ((turn % 360) + 540) % 360 - 180; if (size !== null && size !== 1) o.size = size;
    const a = known.get?.(it.id), acts = a?.animations?.map(k => k.name);
    if (it.action) { if (file || !acts || acts.includes(it.action)) { if (acts || file) o.action = str(it.action, 30); else say('這件沒有動作，action 不會有作用'); } else say(`沒有「${str(it.action, 20)}」這個動作，可以用：${acts.join('、')}`); }
    const to = it.to == null ? null : point(it.to, 2, LIMIT.far); if (it.to != null && !to) say('to 要寫成 [x, z]'); if (to && Math.hypot(to[0] - o.x, to[1] - o.z) > .3) o.to = to;
    const name = str(it.name, LIMIT.name), line = str(it.say, LIMIT.say); if (name) o.name = name; if (line) o.say = line;
    if (it.mood) { if (Object.hasOwn(MOODS, it.mood)) o.mood = it.mood; else say(`mood 可以用：${Object.keys(MOODS).join('、')}`); }
    if (it.part != null && a?.parts) { const p = num(it.part, a.parts.min, 1); if (p) o.part = p; }
    s.items.push(o); });
  return { scene: s, notes };
}

/* ---------- 分享連結：整個場景壓縮後放在網址 # 後面，不需要伺服器 ---------- */
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
export async function packScene(scene) { const b = await pipe(new TextEncoder().encode(JSON.stringify(scene)), new CompressionStream('deflate-raw')); let s = ''; for (const v of b) s += String.fromCharCode(v); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
export async function unpackScene(code) { if (code.length > 60000) throw new Error('連結太長'); try { return await unpack(code); } catch { throw new Error('連結不完整，請回到原本的地方重新複製一次'); } }
async function unpack(code) { const b = Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), out = await pipe(b, new DecompressionStream('deflate-raw')); if (out.length > 400000) throw new Error('內容太大'); return JSON.parse(new TextDecoder().decode(out)); }

/** 從 AI 的回答裡找出場景。會略過前後的說明文字、``` 符號、註解和多餘的逗號。 */
export function findScene(text) {
  const t = String(text).replace(/^\uFEFF/, ''), from = t.indexOf('{'); if (from < 0) throw new Error('找不到 { } 開頭的場景內容');
  let depth = 0, quote = false, end = -1; for (let i = from; i < t.length; i++) { const c = t[i]; if (quote) { if (c === '\\') i++; else if (c === '"') quote = false; } else if (c === '"') quote = true; else if (c === '{') depth++; else if (c === '}' && !--depth) { end = i + 1; break; } }
  if (end < 0) throw new Error('場景內容不完整，後面被截斷了'); const raw = t.slice(from, end); try { return JSON.parse(raw); } catch { /* 再試一次：整理常見的小錯誤 */ }
  let out = ''; for (let i = 0, q = false; i < raw.length; i++) { const c = raw[i]; if (q) { if (c === '\\') { out += c + raw[++i]; continue; } if (c === '\n') { out += '\\n'; continue; } if (c === '"') q = false; out += c; continue; } if (c === '"') { q = true; out += c; } else if (c === '/' && raw[i + 1] === '/') { while (i < raw.length && raw[i + 1] !== '\n') i++; } else if (c === '/' && raw[i + 1] === '*') { i = raw.indexOf('*/', i) + 1 || raw.length; } else out += c === '，' ? ',' : c === '：' ? ':' : c; }
  try { return JSON.parse(out.replace(/,(\s*[}\]])/g, '$1')); } catch (e) { throw new Error('場景內容的格式有錯：' + e.message); }
}
