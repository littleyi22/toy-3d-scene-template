/* toy-props.js：用程式捏出來的玩具風道具（自然與生活類）
 *
 * 這個檔案有兩個用途：
 *   1. 這些道具都已經輸出成 models/props/ 裡的 GLB，可以直接用。
 *   2. 要捏新道具時，拿最像的一個當範例，照著寫在 my-props.js。
 *
 * 捏道具的規則：
 *   - 單位是公尺，人物高 1.4。底部放在 y=0，正面朝 +z。
 *   - 只用簡單的形狀：圓角方塊 rbox(寬,高,深,圓角,材質)、圓柱 cyl(上半徑,下半徑,高,材質)、球 sph(半徑,材質)。
 *   - 材質用 toyM(顏色,{rough})。rough 0.6～0.9 是霧面玩具的質感，不要做成發亮或金屬。
 *   - 比例寧可胖一點、短一點，邊角都要圓。同一種東西用兩三個相近的顏色，看起來才不會死板。
 *   - put(物件,x,y,z,放進哪裡) 會順便打開陰影。
 */
import * as K from './toy-scene-kit.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
const { THREE, toyM, put, rbox, cyl, sph, V3, TAU } = K;

/* ---------- 小工具 ---------- */
const random = seed => (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);   // 固定的隨機數，每次捏出來都一樣
const group = (...o) => { const g = new THREE.Group(); o.forEach(m => g.add(m)); return g; };
const tube = (pts, r, mat, seg = 16, sides = 8) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(...p))), seg, r, sides), mat);   // 沿著幾個點拉出一條管子
const blob = (r, mat, sx = 1, sy = 1, sz = 1) => { const m = r < .06 ? sph(r, mat, 10, 6) : sph(r, mat, 18, 12); m.scale.set(sx, sy, sz); return m; };   // 壓扁或拉長的球
const stick = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);   // 很細的木條，不用圓角，比較省面數
const instances = (geo, mat, list, parent) => {   // 大量相同的小東西：list 每筆是 {at:[x,y,z], turn:[x,y,z], size:數字或[x,y,z], color}
  const m = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  list.forEach((o, i) => { const s = [o.size ?? 1].flat(); M.compose(V3(...o.at), q.setFromEuler(new THREE.Euler(...(o.turn || [0, 0, 0]))), V3(s[0], s[1] ?? s[0], s[2] ?? s[0])); m.setMatrixAt(i, M); if (o.color != null) m.setColorAt(i, c.set(o.color)); });
  m.castShadow = m.receiveShadow = true; parent.add(m); return m;
};
const flatBottom = m => { m.updateMatrix(); const inv = m.matrix.clone().invert(), p = m.geometry.attributes.position, v = V3(0, 0, 0); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix); if (v.y < 0) { v.y = 0; v.applyMatrix4(inv); p.setXYZ(i, v.x, v.y, v.z); } } return m; };   // 低於地面的部分壓平，看起來才像坐在地上
const WHITE = () => toyM(0xffffff, { rough: .8 });   // 搭配 instances 的 color 使用

/* ---------- 樹木 ---------- */
// 樹冠：幾顆大球疊在一起。balls 每筆是 [x, y, z, 半徑, 顏色]
const canopy = (g, balls, flat = .88) => balls.forEach(([x, y, z, r, c]) => put(blob(r, toyM(c, { rough: .85 }), 1, flat, 1), x, y, z, g));

export function peach_tree() {   // 桃花樹
  const g = group(), R = random(11), bark = toyM(0x8a5a3c, { rough: .85 }), pink = [0xf7a3b8, 0xf28ba4, 0xffc0d0];
  put(tube([[0, 0, 0], [.06, .5, 0], [-.04, 1, .03], [.02, 1.5, 0]], .13, bark, 14, 10), 0, 0, 0, g);
  put(new THREE.Mesh(new THREE.ConeGeometry(.3, .35, 12), bark), 0, .15, 0, g);
  put(tube([[0, 1, 0], [.35, 1.35, .1], [.62, 1.75, .12]], .07, bark), 0, 0, 0, g); put(tube([[0, .95, 0], [-.35, 1.3, -.05], [-.66, 1.65, -.05]], .07, bark), 0, 0, 0, g);
  const balls = [[0, 2.35, 0, .72, pink[0]], [.66, 2.0, .15, .55, pink[1]], [-.68, 1.98, -.02, .56, pink[2]], [.1, 1.95, .58, .5, pink[2]], [-.05, 2.0, -.6, .52, pink[1]], [.34, 2.72, .1, .42, pink[2]], [-.36, 2.62, .16, .42, pink[1]]];
  canopy(g, balls);
  const flowers = []; for (const [x, y, z, r] of balls) for (let i = 0; i < 9; i++) { const a = R(0, TAU), h = R(-.35, 1), k = Math.sqrt(1 - h * h); flowers.push({ at: [x + Math.cos(a) * k * r, y + h * r * .88, z + Math.sin(a) * k * r], size: R(.05, .085), color: i % 3 ? 0xffe3ea : 0xffffff }); }
  instances(new THREE.IcosahedronGeometry(1, 1), WHITE(), flowers, g);
  const petals = []; for (let i = 0; i < 26; i++) { const a = R(0, TAU), d = Math.sqrt(R(.05, 1)) * 1.15; petals.push({ at: [Math.cos(a) * d, .012, Math.sin(a) * d], turn: [0, R(0, 3), 0], size: [.07, .018, .045], color: pink[i % 3] }); }   // 落在地上的花瓣
  instances(new THREE.SphereGeometry(1, 8, 6), WHITE(), petals, g);
  return g;
}
export function willow() {   // 柳樹
  const g = group(), R = random(23), bark = toyM(0x8d6e4c, { rough: .9 });
  put(tube([[0, 0, 0], [.08, .7, 0], [0, 1.4, .04], [.06, 2.2, 0]], .17, bark, 16, 10), 0, 0, 0, g); put(new THREE.Mesh(new THREE.ConeGeometry(.36, .4, 12), bark), 0, .17, 0, g);
  canopy(g, [[0, 2.75, 0, .78, 0x9ccb5c], [.5, 2.6, .2, .55, 0x8abf52], [-.52, 2.62, -.05, .56, 0xaad56e], [0, 2.55, -.5, .52, 0x8abf52]], .62);
  const green = [0x9ccb5c, 0x86bb4e, 0xb2da78].map(c => toyM(c, { rough: .85 }));
  for (let i = 0; i < 38; i++) { const a = i / 38 * TAU + R(-.06, .06), r = i % 2 ? R(.95, 1.2) : R(.6, .85), y = R(2.55, 2.85), end = R(.55, 1.25), c = Math.cos(a), s = Math.sin(a);
    put(tube([[c * r * .55, y, s * r * .55], [c * r, y - .15, s * r], [c * r * 1.12, (y + end) / 2, s * r * 1.12], [c * r * 1.06, end, s * r * 1.06]], .034, green[i % 3], 10, 5), 0, 0, 0, g); }   // 垂下來的柳條
  return g;
}
export function pine() {   // 松樹
  const g = group(), bark = toyM(0x8a5c40, { rough: .9 }), c = [0x3f8056, 0x4d9063, 0x35714b];
  put(tube([[0, 0, 0], [.2, .7, 0], [.02, 1.5, .05], [.24, 2.3, 0], [.12, 2.9, 0]], .13, bark, 20, 10), 0, 0, 0, g); put(new THREE.Mesh(new THREE.ConeGeometry(.3, .4, 12), bark), 0, .17, 0, g);
  put(tube([[.08, 1.35, 0], [-.4, 1.5, .1], [-.75, 1.62, .1]], .06, bark), 0, 0, 0, g); put(tube([[.12, 1.85, 0], [.6, 1.95, -.05], [.9, 2.05, -.1]], .06, bark), 0, 0, 0, g);
  for (const [x, y, z, r, k] of [[-.8, 1.78, .1, .58, 0], [.95, 2.2, -.1, .56, 1], [-.3, 2.42, -.2, .55, 1], [.14, 3.05, 0, .66, 0], [.42, 2.62, .3, .42, 2], [-.42, 1.72, .42, .36, 2]]) { put(blob(r, toyM(c[k], { rough: .88 }), 1.25, .42, 1), x, y, z, g); put(blob(r * .62, toyM(c[(k + 1) % 3], { rough: .88 }), 1.2, .45, 1), x + .06, y + r * .27, z, g); }   // 一層一層的松葉
  return g;
}
export function bamboo() {   // 竹叢
  const g = group(), R = random(5), stem = [0x86b95a, 0x9cc96c, 0x74a94e], leaves = [];
  [[0, 0, 3.2], [.34, .12, 2.8], [-.32, .1, 2.95], [.16, -.32, 2.55], [-.18, -.3, 2.7], [.5, -.2, 2.2], [-.52, -.16, 2.3], [.08, .36, 2.35]].forEach(([x, z, h], i) => {
    const s = group(), n = Math.round(h / .42), mat = toyM(stem[i % 3], { rough: .6 }), ring = toyM(0xd3e5a5, { rough: .7 }); s.position.set(x, 0, z); s.rotation.set(R(-.07, .07), R(0, 3), R(-.08, .08)); g.add(s);
    for (let k = 0; k < n; k++) { put(cyl(.045, .05, h / n - .015, mat, 10), 0, (k + .5) * h / n, 0, s); put(cyl(.058, .058, .03, ring, 10), 0, (k + 1) * h / n, 0, s); }   // 一節一節的竹竿
    for (let k = 0; k < 20; k++) { const a = R(0, TAU), y = h * R(.5, 1.02), d = R(.12, .34); leaves.push({ at: [x + Math.cos(a) * d + s.rotation.z * -y, y, z + Math.sin(a) * d + s.rotation.x * y], turn: [0, -a, R(-.9, -.25)], size: [R(.17, .25), .018, .05], color: ['#7fb84f', '#94c862', '#6aa544'][k % 3] }); }
  });
  instances(new THREE.SphereGeometry(1, 8, 5), WHITE(), leaves, g);
  return g;
}

/* ---------- 花草與水石 ---------- */
export function rocks() {   // 石頭
  const g = group(), rockM = toyM(0xffffff, { rough: .95 }).clone(), smooth = THREE.MathUtils.smoothstep; rockM.vertexColors = true;
  const rock = (x, z, r, flat, color, t, moss) => { const raw = new THREE.SphereGeometry(r, 26, 18); raw.deleteAttribute('uv'); raw.deleteAttribute('normal'); const geo = mergeVertices(raw), p = geo.attributes.position, col = new Float32Array(p.count * 3), stone = new THREE.Color(color), green = new THREE.Color(0x86b55c), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const a = p.getX(i) / r, b = p.getY(i) / r, d = p.getZ(i) / r, k = 1 + .1 * Math.sin(a * 3 + t) * Math.cos(d * 2.6 + t) + .05 * Math.sin(b * 5 + t * 2);   // 讓球面微微凹凸
      p.setXYZ(i, a * r * k, b * r * k, d * r * k); c.copy(stone).lerp(green, moss ? smooth(b + .1 * Math.sin(Math.atan2(d, a) * 4 + t), .5, .66) : 0); c.toArray(col, i * 3); }   // 青苔只長在石頭頂上
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); const m = new THREE.Mesh(geo, rockM); m.scale.set(1.15, flat, 1); m.rotation.y = t; put(m, x, r * flat * .62, z, g); flatBottom(m); geo.computeVertexNormals(); };
  rock(-.15, 0, .52, .85, 0xb0aa9c, .4, true); rock(.52, .16, .34, .75, 0xc2bbac, 1.9, true); rock(-.7, .26, .26, .7, 0x9f998c, 3); rock(.24, .5, .17, .7, 0xcbc4b5, 4.4);
  return g;
}
export function flower_bush() {   // 花叢
  const g = group(), R = random(31), balls = [[0, .32, 0, .4, 0x6fb04e], [.4, .24, .1, .3, 0x7dbd5a], [-.42, .25, .05, .31, 0x62a245], [.05, .22, .36, .27, 0x7dbd5a]], petals = [], hearts = [], col = [0xffffff, 0xffd34d, 0xf28fa0, 0xb79bf0, 0xff9a7a];
  canopy(g, balls, .85); g.children.forEach(flatBottom);
  for (const [bx, by, bz, r] of balls) for (let i = 0; i < 9; i++) { const a = i * 2.4 + bx * 9, h = 1 - (i + .5) / 9 * .95 + R(-.03, .03), k = Math.sqrt(1 - h * h), out = V3(Math.cos(a) * k, h, Math.sin(a) * k), at = V3(bx + out.x * r, by + h * r * .85, bz + out.z * r); if (balls.some(b => b[0] !== bx && Math.hypot(at.x - b[0], (at.y - b[1]) / .85, at.z - b[2]) < b[3])) continue;   // 被別顆球蓋住的不放
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), out), e = new THREE.Euler().setFromQuaternion(q), turn = [e.x, e.y, e.z];
    for (let p = 0; p < 5; p++) { const t = p / 5 * TAU, d = V3(Math.cos(t) * .045, .012, Math.sin(t) * .045).applyQuaternion(q).add(at); petals.push({ at: [d.x, d.y, d.z], turn, size: [.036, .014, .036], color: col[i % 5] }); }
    const c = V3(0, .02, 0).applyQuaternion(q).add(at); hearts.push({ at: [c.x, c.y, c.z], size: .024, color: i % 5 === 1 ? 0xf08a24 : 0xffd34d }); }
  instances(new THREE.SphereGeometry(1, 7, 5), WHITE(), petals, g); instances(new THREE.SphereGeometry(1, 7, 5), WHITE(), hearts, g);
  return g;
}
export function lotus_pond() {   // 荷花池
  const g = group(), R = random(17), stones = [], leaf = [0x5fae5a, 0x74bf66, 0x4f9c50], stem = toyM(0x6aa758, { rough: .8 });
  put(cyl(1.5, 1.5, .1, toyM(0x4b9fb0, { rough: .35 }), 48), 0, .05, 0, g, false);
  for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; stones.push({ at: [Math.cos(a) * 1.55, .09, Math.sin(a) * 1.55], turn: [0, -a, 0], size: [R(.15, .2), R(.11, .16), R(.17, .21)], color: ['#c9c1b1', '#b5ad9d', '#d8d1c1'][i % 3] }); }
  instances(new THREE.SphereGeometry(1, 10, 6), toyM(0xffffff, { rough: .95 }), stones, g);
  const pad = (x, z, r, y, i) => { const m = cyl(r, r * .9, .035, toyM(leaf[i % 3], { rough: .8 }), 24); m.rotation.set(R(-.1, .1), R(0, 6), R(-.1, .1)); put(m, x, y, z, g); if (y > .2) put(cyl(.018, .02, y, stem, 6), x, y / 2, z, g); };
  [[-.8, .5, .34, .12], [.1, .95, .3, .12], [.92, .25, .32, .12], [-.35, -.9, .33, .12], [.75, -.75, .28, .12], [-1.0, -.35, .26, .12], [-.42, .15, .36, .5], [.5, -.3, .33, .42], [.25, .5, .27, .34]].forEach((p, i) => pad(...p, i));   // 荷葉：貼水面的和挺出水面的
  const lotus = (x, z, h, r, c) => { put(cyl(.022, .024, h, stem, 6), x, h / 2, z, g); const f = group(), M = toyM(c, { rough: .75 }), M2 = toyM(0xffd9e3, { rough: .75 }); put(f, x, h, z, g);
    for (const [n, tilt, len, mat] of [[8, .92, 1, M], [7, .45, 1, M2]]) for (let i = 0; i < n; i++) { const a = (i + (n === 7 ? .5 : 0)) / n * TAU, p = group(), q = sph(r, mat, 9, 6); q.scale.set(.44, .2, 1); q.rotation.x = -(Math.PI / 2 - tilt); q.position.set(0, r * Math.cos(tilt) * .9, r * Math.sin(tilt) * .9); p.rotation.y = a; p.add(q); f.add(p); }
    put(cyl(r * .32, r * .24, r * .4, toyM(0xf2cf4e, { rough: .7 }), 14), 0, r * .35, 0, f); };   // 荷花：兩層花瓣加蓮蓬
  lotus(-.15, -.35, .72, .2, 0xf6a3ba); lotus(.62, .3, .6, .17, 0xf28fb0); lotus(-.62, .72, .5, .15, 0xf6a3ba); put(cyl(.018, .02, .62, stem, 6), .2, .31, -.72, g); put(blob(.1, toyM(0xf28fb0, { rough: .75 }), .75, 1.35, .75), .2, .68, -.72, g);
  return g;
}
export function goose() {   // 白鵝
  const g = group(), white = toyM(0xfffdf6, { rough: .8 }), wing = toyM(0xf1ece0, { rough: .85 }), beak = toyM(0xf39a2b, { rough: .6 }), black = toyM(0x33281f, { rough: .5 });
  put(blob(.2, white, .86, .82, 1.3), 0, .3, 0, g); put(blob(.1, white, .8, .55, 1.5), 0, .39, -.26, g).rotation.x = .55;
  put(tube([[0, .34, .16], [0, .5, .24], [0, .66, .2], [0, .74, .22]], .055, white, 14, 10), 0, 0, 0, g); put(blob(.082, white, .95, .95, 1.12), 0, .76, .24, g);
  put(blob(.045, beak, .85, .55, 1.6), 0, .745, .35, g); put(blob(.032, beak), 0, .8, .31, g);
  for (const s of [-1, 1]) { put(blob(.15, wing, .3, .62, 1.25), s * .155, .33, -.03, g); put(sph(.013, black, 8, 6), s * .068, .78, .285, g); put(cyl(.016, .016, .15, beak, 6), s * .07, .08, .02, g); put(rbox(.09, .022, .13, .01, beak), s * .07, .011, .05, g); }
  return g;
}

/* ---------- 田園與生活 ---------- */
export function vegetable_field() {   // 菜園
  const g = group(), R = random(41), s = [], soil = toyM(0x9c6d45, { rough: 1 });
  put(rbox(3, .08, 2.1, .04, toyM(0x87593a, { rough: 1 })), 0, .04, 0, g);
  for (let r = 0; r < 4; r++) { const z = -.75 + r * .5; const m = new THREE.Mesh(new THREE.CapsuleGeometry(.14, 2.5, 6, 14).rotateZ(Math.PI / 2), soil); m.scale.y = .75; put(m, 0, .08, z, g);
    for (let i = 0; i < 8; i++) { const x = -1.2 + i * .343 + R(-.03, .03); if (r % 2) for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; s.push({ at: [x + Math.cos(a) * .055, .25, z + Math.sin(a) * .055], turn: [Math.sin(a) * .5, 0, -Math.cos(a) * .5], size: [.045, .1, .03], color: k % 2 ? 0x79bd55 : 0x8fce68 }); }   // 菜苗
      else { s.push({ at: [x, .27, z], size: [.125, .105, .125], color: 0x9bd16f }, { at: [x, .3, z], size: [.085, .09, .085], color: 0xb9e08e }); } } }   // 高麗菜
  instances(new THREE.SphereGeometry(1, 8, 5), WHITE(), s, g);
  return g;
}
export function bamboo_fence() {   // 竹籬笆，一段 3 公尺，可以左右相接
  const g = group(), R = random(8), c = [0xcfa95f, 0xdcbb78, 0xbf9850].map(v => toyM(v, { rough: .75 }));
  for (let i = 0; i < 13; i++) { const h = R(.72, .88), x = -1.44 + i * .24; put(cyl(.045, .048, h, c[i % 3], 10), x, h / 2, 0, g); put(blob(.045, c[i % 3], 1, .5, 1), x, h, 0, g); }
  for (const y of [.25, .58]) { const m = cyl(.035, .035, 3, c[2], 10); m.rotation.z = Math.PI / 2; put(m, 0, y, .06, g); }
  for (const x of [-1.2, 0, 1.2]) for (const y of [.25, .58]) put(rbox(.09, .1, .12, .03, toyM(0x8a6440, { rough: .9 })), x, y, .04, g);   // 綁繩
  return g;
}
export function well() {   // 水井
  const g = group(), wood = toyM(0x9a6a3e, { rough: .7 }), dark = toyM(0x7c5230, { rough: .75 }), roof = toyM(0x6b8f86, { rough: .7 }), s = [];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) { const a = (i + r % 2 * .5) / 12 * TAU; s.push({ at: [Math.cos(a) * .56, .13 + r * .22, Math.sin(a) * .56], turn: [0, -a, 0], size: [.11, .115, .155], color: ['#c9c2b3', '#b7b0a1', '#d6d0c2'][(i + r) % 3] }); }
  instances(new THREE.SphereGeometry(1, 12, 8), toyM(0xffffff, { rough: .95 }), s, g);
  put(cyl(.5, .5, .5, toyM(0x8f8778, { rough: 1 }), 24), 0, .25, 0, g); put(cyl(.44, .44, .02, toyM(0x2f5f70, { rough: .3 }), 24), 0, .51, 0, g, false); put(new THREE.Mesh(new THREE.TorusGeometry(.55, .07, 8, 28).rotateX(Math.PI / 2), toyM(0xddd6c8, { rough: .9 })), 0, .72, 0, g);
  for (const x of [-.68, .68]) put(cyl(.055, .06, 1.7, wood, 10), x, .85, 0, g);
  const bar = cyl(.05, .05, 1.5, dark, 10); bar.rotation.z = Math.PI / 2; put(bar, 0, 1.35, 0, g); const roll = cyl(.1, .1, .5, toyM(0xd9b27c, { rough: .8 }), 14); roll.rotation.z = Math.PI / 2; put(roll, 0, 1.35, 0, g);
  put(cyl(.012, .012, .36, toyM(0xe6d3a8, { rough: 1 }), 6), 0, 1.12, .1, g); put(cyl(.13, .1, .2, wood, 16), 0, .85, .1, g); put(cyl(.135, .135, .03, dark, 16), 0, .93, .1, g);   // 繩子和水桶
  for (const k of [-1, 1]) { const p = rbox(1.8, .07, .62, .03, roof); p.rotation.x = k * .6; put(p, 0, 1.79, k * .24, g); } const ridge = cyl(.06, .06, 1.86, toyM(0x54756d, { rough: .7 }), 10); ridge.rotation.z = Math.PI / 2; put(ridge, 0, 1.98, 0, g);
  return g;
}
export function boat() {   // 小船（有篷）
  const g = group(), wood = toyM(0xa8713f, { rough: .75 }), inside = toyM(0xc78f57, { rough: .8 }), rim = toyM(0x7f5330, { rough: .75 }), mat = toyM(0xd9b874, { rough: .9 }), rib = toyM(0xb18f4e, { rough: .85 });
  const lift = z => .3 * Math.pow(Math.abs(z) / 1.9, 2.4), bend = geo => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + lift(p.getZ(i))); geo.computeVertexNormals(); return geo; };   // 兩頭翹起來
  put(new THREE.Mesh(bend(new THREE.SphereGeometry(1, 32, 12, 0, TAU, Math.PI / 2, Math.PI / 2).scale(.62, .42, 1.9)), wood), 0, .42, 0, g);
  put(new THREE.Mesh(bend(new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2).scale(.58, 1, 1.82)), inside), 0, .33, 0, g);
  put(new THREE.Mesh(bend(new THREE.TorusGeometry(1, .05, 8, 48).rotateX(Math.PI / 2).scale(.62, 1, 1.9)), rim), 0, .42, 0, g);
  for (const z of [-1.05, 1.1]) put(rbox(.86, .06, .22, .025, rim), 0, .46, z, g);
  const arch = (r, len, m) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 24, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), m);
  const cover = toyM(0xd9b874, { rough: .9, side: THREE.DoubleSide }); put(arch(.56, 1.25, cover), 0, .5, -.05, g); for (const z of [-.66, -.05, .56]) put(new THREE.Mesh(new THREE.TorusGeometry(.565, .03, 6, 24, Math.PI), rib), 0, .5, z, g);   // 船篷
  const oar = group(), from = V3(-.05, 1.02, .78), to = V3(1.2, .14, 1.4); put(cyl(.025, .025, 1.35, rim, 8), 0, 0, 0, oar); put(rbox(.13, .42, .03, .015, mat), 0, -.72, 0, oar); oar.position.copy(from).lerp(to, .5); oar.quaternion.setFromUnitVectors(V3(0, -1, 0), to.clone().sub(from).normalize()); g.add(oar);   // 船槳靠在船舷上
  return g;
}
export function pavilion() {   // 六角涼亭
  const g = group(), red = toyM(0xc2452f, { rough: .6 }), stone = toyM(0xdcd5c6, { rough: .9 }), stone2 = toyM(0xc6beae, { rough: .9 }), tile = toyM(0x5f8c78, { rough: .7 }), ridge = toyM(0x47705f, { rough: .7 }), gold = toyM(0xf2b63c, { rough: .5 }), wood = toyM(0xe0a25a, { rough: .7 });
  const hex = (r, h, m) => { const c = cyl(r, r, h, m, 6); c.geometry = c.geometry.toNonIndexed(); c.geometry.computeVertexNormals(); return c; }, corner = (i, r) => [Math.sin(i / 6 * TAU) * r, Math.cos(i / 6 * TAU) * r];
  put(hex(2.15, .16, stone2), 0, .08, 0, g); put(hex(1.95, .18, stone), 0, .23, 0, g); g.children.slice(-2).forEach(m => { m.rotation.y = TAU / 12; }); put(rbox(1.0, .16, .5, .04, stone2), 0, .08, 2.05, g);   // 臺基和臺階，正面朝 +z
  const P = [0, 1, 2, 3, 4, 5].map(i => corner(i + .5, 1.62));
  P.forEach(([x, z]) => { put(cyl(.1, .11, 2.05, red, 16), x, 1.33, z, g); put(cyl(.16, .18, .1, stone2, 16), x, .37, z, g); });
  for (let i = 0; i < 6; i++) { const a = P[i], b = P[(i + 1) % 6], len = Math.hypot(b[0] - a[0], b[1] - a[1]), side = group(); side.position.set((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2); side.rotation.y = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); g.add(side);
    put(rbox(len, .16, .12, .04, red), 0, 2.24, 0, side); put(stick(len - .3, .07, .05, gold), 0, 2.1, 0, side); if (i === 5) continue;   // i=5 是正面，不放欄杆
    put(rbox(len - .16, .08, .34, .03, wood), 0, .72, 0, side); for (const x of [-.45, 0, .45]) put(stick(.08, .38, .12, red), x, .5, 0, side); put(stick(len - .16, .07, .07, red), 0, 1.02, 0, side); for (let k = -3; k <= 3; k++) put(stick(.035, .24, .035, red), k * .2, .88, 0, side); }   // 坐凳欄杆
  const prof = k => [2.35 * Math.pow(1 - k, 1.0) + .1, 2.3 + 1.25 * Math.pow(k, 1.55)], N = 12, roof = [];   // 屋頂的弧線：k=0 是屋簷，k=1 是尖頂
  const pt = (i, k) => { const [r, y] = prof(k), [x, z] = corner(i + .5, r); return V3(x, y + .22 * Math.pow(1 - k, 5), z); }, mid = (a, b, t, k) => a.clone().lerp(b, t).setY(THREE.MathUtils.lerp(a.y, b.y, t) - .2 * Math.pow(1 - k, 5) * (1 - Math.abs(t * 2 - 1)));   // 六個角往上翹
  for (let i = 0; i < 6; i++) for (let j = 0; j < N; j++) for (let s = 0; s < 6; s++) { const k0 = j / N, k1 = (j + 1) / N, q = (k, t) => mid(pt(i, k), pt(i + 1, k), t, k), a = q(k0, s / 6), b = q(k0, (s + 1) / 6), c = q(k1, s / 6), d = q(k1, (s + 1) / 6); roof.push(a, b, d, a, d, c); }
  const rg = new THREE.BufferGeometry().setFromPoints(roof); rg.computeVertexNormals(); put(new THREE.Mesh(rg, toyM(0x5f8c78, { rough: .7, side: THREE.DoubleSide })), 0, 0, 0, g);
  for (let i = 0; i < 6; i++) { put(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, .15, .35, .6, .85, 1].map(k => pt(i, k).add(V3(0, .03, 0)))), 18, .055, 8), ridge), 0, 0, 0, g); const e = pt(i, 0); put(sph(.085, ridge, 12, 8), e.x, e.y + .04, e.z, g); }
  put(cyl(.1, .16, .16, ridge, 14), 0, 3.6, 0, g); put(sph(.17, gold, 18, 12), 0, 3.8, 0, g); put(new THREE.Mesh(new THREE.ConeGeometry(.06, .2, 12), gold), 0, 4.03, 0, g);
  return g;
}
export function banquet_table() {   // 矮桌、酒菜和兩個坐墊
  const g = group(), wood = toyM(0x8f4f36, { rough: .65 }), top = toyM(0xa95f41, { rough: .6 }), jar = toyM(0x5c7f8f, { rough: .6 }), cup = toyM(0xf3e6c8, { rough: .6 });
  put(rbox(1.5, .08, .72, .035, top), 0, .4, 0, g); for (const x of [-.62, .62]) { put(rbox(.09, .36, .56, .03, wood), x, .18, 0, g); put(rbox(.16, .05, .66, .02, wood), x, .03, 0, g); } put(rbox(1.2, .05, .06, .02, wood), 0, .22, 0, g);
  put(blob(.12, jar, 1, 1.05, 1), -.42, .555, -.04, g); put(cyl(.05, .065, .07, jar, 14), -.42, .69, -.04, g); put(blob(.045, toyM(0xd8503a, { rough: .8 }), 1, .7, 1), -.42, .74, -.04, g);   // 酒壺
  for (const x of [-.14, .5]) { put(cyl(.05, .035, .075, cup, 14), x, .478, .16, g); } put(cyl(.17, .12, .04, cup, 22), .2, .46, -.08, g); for (const [x, z, c] of [[.14, -.1, 0xf08a3c], [.26, -.12, 0xf5a04a], [.2, -.01, 0xe8743a], [.2, -.08, 0xf5a04a]]) put(sph(.062, toyM(c, { rough: .7 }), 12, 8), x, c === 0xf5a04a && z === -.08 ? .6 : .52, z, g);   // 一盤橘子
  for (const [x, c] of [[-.45, 0xd8503a], [.45, 0x3f8a7a]]) { const m = blob(.26, toyM(c, { rough: .9 }), 1, .28, 1); put(m, x, .075, .72, g); put(sph(.03, toyM(0xf2c04a, { rough: .7 }), 10, 8), x, .145, .72, g); }   // 坐墊
  return g;
}
export function stone_table() {   // 石桌石凳
  const g = group(), a = toyM(0xcfc8b9, { rough: .92 }), b = toyM(0xb9b1a1, { rough: .92 });
  put(cyl(.62, .62, .1, a, 36), 0, .7, 0, g); put(new THREE.Mesh(new THREE.TorusGeometry(.62, .05, 8, 40).rotateX(Math.PI / 2), a), 0, .7, 0, g); put(cyl(.2, .3, .6, b, 20), 0, .34, 0, g); put(cyl(.36, .4, .08, a, 24), 0, .04, 0, g);
  for (let i = 0; i < 4; i++) { const t = (i + .5) / 4 * TAU, x = Math.sin(t) * 1.05, z = Math.cos(t) * 1.05, s = blob(.22, b, 1, .95, 1); put(s, x, .21, z, g); put(cyl(.19, .19, .05, a, 20), x, .41, z, g); put(cyl(.17, .18, .04, a, 20), x, .02, z, g); }
  put(rbox(.46, .035, .46, .01, toyM(0xe2bd80, { rough: .7 })), 0, .77, 0, g); for (const [x, z, c] of [[-.1, .08, 0x2f2a26], [.06, .02, 0xfaf6ec], [.12, -.12, 0x2f2a26], [-.04, -.1, 0xfaf6ec], [.02, .15, 0xfaf6ec], [-.15, -.03, 0x2f2a26]]) put(blob(.028, toyM(c, { rough: .5 }), 1, .5, 1), x, .797, z, g);   // 棋盤和棋子
  return g;
}
export function tent() {   // 營帳
  const g = group(), cloth = toyM(0xf4e4c4, { rough: .95 }), red = toyM(0xc4472f, { rough: .85 }), wood = toyM(0x8a5c38, { rough: .8 }), dark = toyM(0x4a3426, { rough: 1 });
  put(cyl(1.55, 1.65, 1.25, cloth, 40), 0, .625, 0, g); const roof = new THREE.Mesh(new THREE.LatheGeometry([[1.82, 0], [1.75, .06], [1.2, .42], [.6, .86], [.16, 1.3], [0, 1.36]].map(p => new THREE.Vector2(...p)), 40), toyM(0xf4e4c4, { rough: .95, side: THREE.DoubleSide })); put(roof, 0, 1.2, 0, g);
  put(new THREE.Mesh(new THREE.TorusGeometry(1.8, .055, 8, 48).rotateX(Math.PI / 2), red), 0, 1.22, 0, g); put(cyl(1.665, 1.67, .12, red, 40), 0, .1, 0, g);
  for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU, s = tube([[Math.sin(a) * 1.8, 1.24, Math.cos(a) * 1.8], [Math.sin(a) * 1.22, 1.64, Math.cos(a) * 1.22], [Math.sin(a) * .62, 2.08, Math.cos(a) * .62], [Math.sin(a) * .14, 2.54, Math.cos(a) * .14]], .028, red, 14, 6); put(s, 0, 0, 0, g); }   // 帳頂的紅繩
  put(rbox(.82, 1.08, .1, .05, dark), 0, .58, 1.6, g); for (const k of [-1, 1]) { const f = new THREE.Mesh(new THREE.ConeGeometry(.3, 1.12, 4, 1).scale(1, 1, .25), cloth); f.rotation.y = k * .25; put(f, k * .42, .57, 1.68, g); put(rbox(.09, .06, .1, .02, red), k * .44, .5, 1.76, g); } put(rbox(1.0, .1, .16, .03, red), 0, 1.14, 1.62, g);   // 門和掀開的門簾
  put(cyl(.035, .035, .75, wood, 8), 0, 2.85, 0, g); const flag = new THREE.Shape(); flag.moveTo(0, 0); flag.lineTo(.55, .15); flag.lineTo(0, .32); put(new THREE.Mesh(new THREE.ExtrudeGeometry(flag, { depth: .03, bevelEnabled: false }), red), .02, 2.86, -.015, g); put(sph(.055, toyM(0xf2b63c, { rough: .5 }), 12, 8), 0, 3.24, 0, g);
  return g;
}
export function campfire() {   // 營火
  const g = group(), R = random(3), s = [], bark = toyM(0x7a4e30, { rough: .95 }), cut = toyM(0xdcb27a, { rough: .85 });
  for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; s.push({ at: [Math.cos(a) * .46, .06, Math.sin(a) * .46], turn: [0, -a, 0], size: [R(.08, .11), R(.07, .1), R(.1, .13)], color: ['#a9a294', '#958e80', '#bcb5a6'][i % 3] }); }
  instances(new THREE.SphereGeometry(1, 12, 8), toyM(0xffffff, { rough: 1 }), s, g);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, l = group(); put(cyl(.05, .055, .62, bark, 10), 0, 0, 0, l); put(cyl(.044, .044, .012, cut, 10), 0, .314, 0, l); l.rotation.set(.95, a, 0, 'YXZ'); l.position.set(-Math.sin(a) * .13, .18, -Math.cos(a) * .13); g.add(l); }   // 交叉的木柴
  const flame = (r, h, c, e, x, z, t) => { const pts = [[0, 0], [.62, .06], [1, .26], [.86, .48], [.46, .74], [.12, .94], [0, 1]].map(([a, b]) => new THREE.Vector2(a * r, b * h)), m = new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(18).map(p => new THREE.Vector2(Math.max(p.x, 0), p.y)), 16), toyM(c, { rough: 1, emissive: e, ei: 1.5 })); m.rotation.z = t; put(m, x, .14, z, g, false); };
  flame(.2, .62, 0xff8a2a, 0xff5a10, 0, 0, 0); flame(.12, .42, 0xff8a2a, 0xff5a10, .15, .04, -.22); flame(.11, .38, 0xff8a2a, 0xff5a10, -.14, .05, .25); flame(.12, .4, 0xffd35a, 0xffb52a, .02, .12, 0);   // 火焰會自己發光
  return g;
}

/* 目錄：名稱、分類、說明（素材總表和製作器用） */
export const LIST = [
  ['peach_tree', '自然', '桃花樹', '樹下有落花。適合〈桃花源記〉。'], ['willow', '自然', '柳樹', '適合送別、水邊的場景。'], ['pine', '自然', '松樹', ''], ['bamboo', '自然', '竹叢', '適合〈記承天寺夜遊〉〈竹里館〉。'],
  ['rocks', '自然', '石頭', ''], ['flower_bush', '自然', '花叢', ''], ['lotus_pond', '自然', '荷花池', '適合〈愛蓮說〉。'], ['goose', '自然', '白鵝', ''],
  ['vegetable_field', '田園與生活', '菜園', '適合〈歸園田居〉。'], ['bamboo_fence', '田園與生活', '竹籬笆', '一段 3 公尺，左右相接就是長籬笆。'], ['well', '田園與生活', '水井', ''], ['boat', '田園與生活', '小船', '有船篷和船槳。'],
  ['pavilion', '田園與生活', '涼亭', '六角亭，正面沒有欄杆，人物可以走進去。適合〈醉翁亭記〉。'], ['banquet_table', '田園與生活', '矮桌和坐墊', '桌上有酒壺、酒杯和橘子。適合〈鴻門宴〉。'], ['stone_table', '田園與生活', '石桌石凳', '桌上有一盤棋。'],
  ['tent', '田園與生活', '營帳', '適合軍營、〈鴻門宴〉。'], ['campfire', '田園與生活', '營火', '夜晚會發光。'],
];
