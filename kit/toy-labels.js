/* toy-labels.js：人物頭上的名牌、對話框和表情。
 * 畫在另外一層，不受光線和後製影響，截圖時也會一起存進圖片。 */
import * as THREE from 'three';
const FONT = '"PingFang TC","Microsoft JhengHei","Noto Sans TC","Noto Sans CJK TC",sans-serif', PX = 46, INK = '#3b2817';
const NO_START = '，。、！？；：」』）】》〉…—～,.!?;:)%', NO_END = '「『（【《〈(';
const pen = document.createElement('canvas').getContext('2d');

function wrap(text, max) {   // 中文一個字一個字換行，英文和數字不拆開；標點不放在行首
  pen.font = `600 ${PX}px ${FONT}`; const lines = [];
  for (const para of text.split('\n')) { let line = ''; const parts = para.match(/[\x21-\x7e\u00c0-\u024f]+|./gu) || ['']; for (const w of parts) { if (line && pen.measureText(line + w).width > max && !NO_START.includes(w)) { let carry = ''; while (line.length > 1 && NO_END.includes(line.at(-1))) { carry = line.at(-1) + carry; line = line.slice(0, -1); } lines.push(line.trimEnd()); line = carry + (w === ' ' ? '' : w); } else line += w; } lines.push(line); }
  return lines;
}
/** 畫一張標籤。name 名牌、say 對話、mood 表情圖（Image）、hint 是「點我」的小圓點 */
function draw({ name, say, mood, hint }) {
  const lines = say ? wrap(say, PX * 12.4) : [], pad = 30, lh = PX * 1.42; pen.font = `600 ${PX}px ${FONT}`; const tw = Math.max(0, ...lines.map(l => pen.measureText(l).width));
  pen.font = `700 ${PX * .84}px ${FONT}`; const nw = name ? pen.measureText(name).width + 44 : 0, nh = name ? PX * 1.42 : 0, bw = say ? Math.max(tw + pad * 2, nw + 56) : 0, bh = say ? lines.length * lh + pad * 1.35 : 0, tail = say ? 30 : 0, tab = say && name ? nh * .62 : 0;
  const ms = mood ? PX * 2.5 : 0, hw = hint ? PX * 1.9 : 0, w0 = Math.max(bw, say ? 0 : nw, hw, say ? 0 : ms), side = ms && say ? ms * .5 : 0, up = say ? side : name ? ms * .92 : ms, W = Math.ceil(w0 + 16 + side * 2), H = Math.ceil((say ? bh + tab + tail : name ? nh : hint ? PX * 1.6 : 0) + 16 + up), c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), cx = W / 2, top = 8 + up; x.lineJoin = 'round'; x.textBaseline = 'middle';
  const box = (l, t, w, h, r, fill, stroke, lw = 5) => { x.beginPath(); x.roundRect(l, t, w, h, r); x.fillStyle = fill; x.fill(); if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw; x.stroke(); } };
  if (say) { const l = cx - bw / 2, t = top + tab; x.beginPath(); x.roundRect(l, t, bw, bh, 26); x.fillStyle = '#fffdf6'; x.fill(); x.strokeStyle = INK; x.lineWidth = 5; x.stroke();   // 對話框和小尾巴
    x.beginPath(); x.moveTo(cx - 20, t + bh - 3); x.lineTo(cx, t + bh + tail); x.lineTo(cx + 20, t + bh - 3); x.fillStyle = '#fffdf6'; x.fill(); x.beginPath(); x.moveTo(cx - 20, t + bh); x.lineTo(cx, t + bh + tail); x.lineTo(cx + 20, t + bh); x.stroke();
    x.font = `600 ${PX}px ${FONT}`; x.fillStyle = INK; x.textAlign = 'left'; lines.forEach((s, i) => x.fillText(s, l + pad, t + pad * .72 + lh * (i + .5)));
    if (name) { box(l + 24, top, nw, nh, nh / 2, '#f47b20', INK); x.font = `700 ${PX * .84}px ${FONT}`; x.fillStyle = '#fff'; x.fillText(name, l + 46, top + nh / 2 + 2); } }
  else if (name) { box(cx - nw / 2, top, nw, nh, nh / 2, '#fffdf6', INK); x.font = `700 ${PX * .84}px ${FONT}`; x.fillStyle = INK; x.textAlign = 'center'; x.fillText(name, cx, top + nh / 2 + 2); }
  else if (hint) { box(cx - hw / 2, 8, hw, PX * 1.15, PX * .57, '#f47b20', INK); x.fillStyle = '#fff'; for (const k of [-1, 0, 1]) { x.beginPath(); x.arc(cx + k * PX * .42, 8 + PX * .575, PX * .12, 0, 7); x.fill(); } }
  if (mood) x.drawImage(mood, say ? cx + w0 / 2 - ms * .58 : cx - ms / 2, 4, ms, ms * (mood.naturalHeight / mood.naturalWidth || 1));   // 有對話時放在右上角，沒有對話時放在名牌上面
  return c;
}

export class Labels {
  constructor(camera) { this.camera = camera; this.scene = new THREE.Scene(); this.list = new Set(); this.w = this.h = 1; }
  resize(w, h) { this.w = w; this.h = h; }
  /** 每個物件一張標籤。anchor() 要回傳標籤底部要對準的世界座標 */
  add(anchor) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, sizeAttenuation: false })); s.visible = false; this.scene.add(s); const l = { sprite: s, anchor, key: '', full: null, tag: null }; this.list.add(l); return l; }
  set(l, content) { const key = content ? JSON.stringify([content.name, content.say, content.mood?.src, content.hint]) : ''; if (key === l.key) return; l.key = key; this.clear(l); l.on = !!content; if (!content) return; l.full = this.paint(content); if (content.say) l.tag = this.paint(content.name || content.mood ? { name: content.name, mood: content.mood } : { hint: true }); }
  paint(content) { const c = draw(content), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return { map: t, w: c.width, h: c.height }; }
  clear(l) { for (const k of ['full', 'tag']) { l[k]?.map.dispose(); l[k] = null; } l.sprite.material.map = null; }
  remove(l) { this.clear(l); l.sprite.material.dispose(); this.scene.remove(l.sprite); this.list.delete(l); }
  /** 每一格更新位置：大小固定、不超出畫面、互相不重疊（遠的往上讓，讓到沒位置時只留名牌） */
  update() {
    const font = Math.min(30, Math.max(13.5, Math.min(this.h * .027, this.w * .037))), k = font / PX, tan = Math.tan(this.camera.fov * Math.PI / 360) * 2 / this.h, v = new THREE.Vector3(), shown = [];
    for (const l of this.list) { l.sprite.visible = false; if (!l.on || !l.full) continue; const p = l.anchor(v); if (!p) continue; l.sprite.position.copy(p); const depth = -v.clone().applyMatrix4(this.camera.matrixWorldInverse).z; if (depth < .3) continue; const n = v.project(this.camera); if (Math.abs(n.x) > 1.25 || Math.abs(n.y) > 1.4) continue; shown.push({ l, depth, x: (n.x + 1) / 2 * this.w, y: (1 - n.y) / 2 * this.h }); }
    shown.sort((a, b) => a.depth - b.depth); const placed = [];
    const fit = (s, p, last) => { const w = p.w * k, h = p.h * k, x = Math.min(Math.max(s.x, w / 2 + 6), this.w - w / 2 - 6); let y = Math.min(s.y, this.h - 6); for (let i = 0; i < 12; i++) { const hit = placed.find(q => Math.abs(q.x - x) < (q.w + w) / 2 - 4 && y > q.y - q.h - 2 && y - h < q.y - 4); if (!hit) break; y = hit.y - hit.h - 3; } const top = y < h + 6; return top && !last && s.y - y > 4 ? null : { x, y: Math.max(y, h + 6), w, h, p }; };
    for (const s of shown) { const l = s.l, f = fit(s, l.full, !l.tag) || fit(s, l.tag, true), o = l.sprite; placed.push(f); if (o.material.map !== f.p.map) { o.material.map = f.p.map; o.material.needsUpdate = true; } o.visible = true; o.scale.set(f.w * tan, f.h * tan, 1); o.center.set(.5 - (f.x - s.x) / f.w, -(s.y - f.y) / f.h); o.renderOrder = 1000 - s.depth; }
  }
}
