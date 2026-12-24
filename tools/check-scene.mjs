#!/usr/bin/env node
// 檢查場景：node tools/check-scene.mjs [場景檔…]   沒有寫檔名，就檢查 scene.json
// 會檢查格式、素材代號、動作名稱、東西有沒有卡在一起、主角有沒有被擋住。有問題時以代碼 1 結束。
import { readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { cleanScene, indexCatalog } from '../kit/scene-format.js';
import { ROOT } from './serve.mjs';

const catalog = JSON.parse(await readFile(join(ROOT, 'assets.json'), 'utf8')), known = indexCatalog(catalog), people = new Set(catalog.characters.map(c => c.id)), rad = Math.PI / 180;
const code = (await readFile(join(ROOT, 'my-props.js'), 'utf8').catch(() => '')).replace(/\/\*[\s\S]*?\*\//g, '');
const own = [...code.slice(code.indexOf('export default')).matchAll(/^ {2}(?:async )?['"]?([\w-]+)['"]?\s*(?::|\()/gm)].map(m => m[1]);   // 自己捏的道具
const TREE = new Set(['tree_leafy', 'tree_round', 'peach_tree', 'willow', 'pine', 'bamboo', 'flower_bush']), FLAT = new Set(['log_bridge']), AFLOAT = new Set(['boat', 'goose']);
const THIN = new Set(['log_bridge', 'pavilion', 'bamboo_fence', 'street_lantern', 'lantern_stand', 'banner', 'bamboo', 'pillar']);   // 擋不住人的東西

const shape = it => {
  const a = known.get(it.id); if (!a) return null; const s = it.size || 1, k = TREE.has(a.id) ? .4 : people.has(a.id) ? .7 : .9, t = (it.turn || 0) * rad;
  return { a, x: it.x, z: it.z, w: a.size[0] * s * k / 2, d: a.size[2] * s * k / 2, h: a.size[1] * s, c: Math.cos(t), s: Math.sin(t) };
};
function depth(p, q) {   // 兩個轉過方向的長方形，重疊了多深（公尺）
  let least = Infinity;
  for (const [ax, az] of [[p.c, -p.s], [p.s, p.c], [q.c, -q.s], [q.s, q.c]]) {
    const reach = o => Math.abs(ax * o.c - az * o.s) * o.w + Math.abs(ax * o.s + az * o.c) * o.d, gap = reach(p) + reach(q) - Math.abs((p.x - q.x) * ax + (p.z - q.z) * az);
    if (gap <= 0) return 0; least = Math.min(least, gap);
  }
  return least;
}
const local = (o, x, z) => [(x - o.x) * o.c - (z - o.z) * o.s, (x - o.x) * o.s + (z - o.z) * o.c];
function blocks(o, from, to) {   // 從鏡頭看過去的線，有沒有穿過這件東西
  const [ax, az] = local(o, from[0], from[2]), [bx, bz] = local(o, to[0], to[2]), a = [ax, from[1], az], b = [bx, to[1], bz]; let t0 = 0, t1 = .97;
  for (const [i, lo, hi] of [[0, -o.w, o.w], [1, 0, o.h], [2, -o.d, o.d]]) {
    const v = b[i] - a[i]; if (Math.abs(v) < 1e-6) { if (a[i] < lo || a[i] > hi) return false; continue; }
    const p = (lo - a[i]) / v, q = (hi - a[i]) / v; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); if (t0 > t1) return false;
  }
  return true;
}

export async function check(file) {
  let data; try { data = JSON.parse(await readFile(file, 'utf8')); } catch (e) { return [e.code === 'ENOENT' ? '找不到這個檔案' : `JSON 格式有錯：${e.message}`]; }
  const { scene, notes } = cleanScene(data, known, { allowFiles: true, extra: own }), items = scene.items, say = t => notes.push(t);
  const name = i => `${i.name || known.get(i.id)?.zh || i.id || i.file}（x ${i.x}, z ${i.z}）`, all = items.map(i => ({ i, o: shape(i) })), solid = all.filter(({ i, o }) => o && !i.on && !(i.y > .05) && o.h > .12 && !FLAT.has(i.id));

  for (const i of items) if (i.file) await stat(resolve(ROOT, i.file)).catch(() => say(`找不到模型檔 ${i.file}`));
  const wide = ['hills', 'none'].includes(scene.backdrop);
  for (const { i } of all) {
    if (scene.backdrop === 'room') { if (Math.abs(i.x) > 7.6 || i.z < -5.7 || i.z > 6.3) say(`${name(i)} 在房間外面。房間的範圍是 x -7.5 到 7.5、z -5.5 到 6`); }
    else if (Math.hypot(i.x, i.z) > (wide ? 32 : 19)) say(`${name(i)} 離中間太遠，會跑到遠景外面`);
  }
  for (let p = 0; p < solid.length; p++) for (let q = p + 1; q < solid.length; q++) {
    const A = solid[p], B = solid[q], pa = people.has(A.i.id), pb = people.has(B.i.id); if (A.i.to || B.i.to || (pa && B.o.a.top) || (pb && A.o.a.top)) continue;
    const n = depth(A.o, B.o); if (n > .3) say(`${name(A.i)} 和 ${name(B.i)} 重疊了 ${n.toFixed(1)} 公尺`);
  }
  for (const { i } of all) if (i.on && !own.includes(i.id) && !all.some(({ i: j, o }) => { if (j === i || !o?.a.top) return false; const [u, v] = local(o, i.x, i.z); return Math.abs(u) < o.w * 1.15 && Math.abs(v) < o.d * 1.15; })) say(`${name(i)} 寫了 on，但下面沒有可以放東西的素材`);
  if (scene.ground === 'river') for (const { i, o } of all) if (o && !i.on && !(i.y > .2) && !AFLOAT.has(i.id) && !FLAT.has(i.id) && i.id !== 'lotus_pond' && i.z > -1.7 && i.z < 1.3) say(`${name(i)} 在河裡。河大約在 z -2.5 到 2 之間`);
  if (scene.camera) for (const { i, o } of all) {
    if (!o || !people.has(i.id) || !(i.say || i.name) || i.to) continue; const eye = [i.x, (i.y || 0) + o.h * .8, i.z], by = solid.find(b => b.i !== i && !THIN.has(b.i.id) && !people.has(b.i.id) && blocks(b.o, scene.camera.from, eye));
    if (by) say(`${name(i)} 被 ${name(by.i)} 擋住了，從開始的視角看不到`);
  }
  if (!items.length) say('場景裡沒有東西');
  return notes;
}

const files = process.argv.slice(2).length ? process.argv.slice(2) : [join(ROOT, 'scene.json')]; let bad = 0;
for (const f of files) {
  const notes = await check(resolve(f)); if (notes.length) bad++;
  console.log(notes.length ? `${f}：有 ${notes.length} 個地方要看\n${notes.map(n => '  - ' + n).join('\n')}` : `${f}：沒有問題`);
}
process.exitCode = bad ? 1 : 0;
