/* toy-scene-kit.js — 〈張釋之執法〉遊戲的場景做法（2026-11-02 從 game.html 抽出的快照）
 *
 * 用法：新專案把本檔複製成專案裡的 scene-kit.js，頁面要有 importmap（three 0.160.0 與 three/addons/），然後
 *   import * as K from './scene-kit.js';
 * 全部函式都是 game.html 裡實際跑過的程式碼；預設參數 = 原專案的數值。要「一模一樣」就不要改結構，只改顏色與範圍。
 * 內容：基礎（toyM / rbox / put…）、滾動地平線、環景、石板地、草地與土路貼圖、自然水岸（地形＋水面）、圓木橋、農舍、野花與草叢、打光＋天空＋環境光＋後製調色（createLook）。
 * 說明與踩過的坑見 recipes.md。 */
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

export {THREE};
export const rand = (a, b) => a + Math.random() * (b - a);
export const TAU = Math.PI * 2;
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- 滾動地平線：離鏡頭很遠的幾何往下沉，世界看起來是小小圓圓的（陰影深度階段不套用） ---------- */
export function installRollingWorld(strength = 0.0045, startDist = 8.0) {
  if (THREE.ShaderChunk.__rolling) return;
  THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex.replace('gl_Position = projectionMatrix * mvPosition;',
    `#if !defined(DEPTH_PACKING) && !defined(DISTANCE)
  { float _d=max(-mvPosition.z-${startDist.toFixed(1)},0.0); mvPosition.y-=_d*_d*${strength}; }
  #endif
  gl_Position = projectionMatrix * mvPosition;`);
  THREE.ShaderChunk.__rolling = true;   // 必須在任何材質編譯之前呼叫
}

/* ---------- 基礎：材質與積木 ---------- */
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const MATC = new Map();
// 玩具塑膠：同色同參數共用一個材質；全部霧面，只有 coat>=.9 的才有一點光澤
export function toyM(color, o = {}) {
  const k = color + '|' + JSON.stringify(o), gloss = (o.coat ?? .5) >= .9;
  if (!MATC.has(k)) MATC.set(k, new THREE.MeshStandardMaterial({color, roughness: Math.max(o.rough ?? .42, gloss ? .3 : .74), metalness: 0, envMapIntensity: gloss ? .5 : .3,
    ...(o.emissive != null ? {emissive: o.emissive, emissiveIntensity: o.ei ?? 1} : {}), ...(o.side ? {side: o.side} : {}), ...(o.opacity != null ? {transparent: true, opacity: o.opacity, depthWrite: false} : {})}));
  return MATC.get(k);
}
export function put(m, x, y, z, parent, cast = true, recv = true) { m.position.set(x, y, z); m.traverse(o => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = recv; } }); parent.add(m); return m; }
export const rbox = (w, h, d, r, mat) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001)), mat);
export const cyl = (rt, rb, h, mat, seg = 24) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
export const sph = (r, mat, ws = 24, hs = 16) => new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), mat);

/* ---------- 程序材質（世界座標雜訊）：surface() 與木紋 ---------- */
export const NOISE = `
float qh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float qn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
 return mix(mix(qh(i),qh(i+vec2(1,0)),f.x),mix(qh(i+vec2(0,1)),qh(i+1.0),f.x),f.y);}
float qfbm(vec2 p){return qn(p)*.5+qn(p*2.03)*.27+qn(p*4.1)*.15+qn(p*8.3)*.08;}
`;
export function surface(name, glsl, params = {}) {
  const m = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 1, metalness: 0, envMapIntensity: .45, ...params});
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vWP; varying vec3 vWN; varying vec2 vOUV;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 _wp=vec4(transformed,1.0); vec3 _wn=objectNormal;
      #ifdef USE_INSTANCING
        _wp=instanceMatrix*_wp; _wn=mat3(instanceMatrix)*_wn;
      #endif
      vWP=(modelMatrix*_wp).xyz; vWN=normalize(mat3(modelMatrix)*_wn); vOUV=uv;`);
    s.fragmentShader = 'varying vec3 vWP; varying vec3 vWN; varying vec2 vOUV; float dH=0.0, dR=1.0;\n' + NOISE + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 an=abs(vWN); vec2 wuv = an.y>max(an.x,an.z) ? vWP.xz : (an.x>an.z ? vWP.zy : vWP.xy);
        vec2 ouv=vOUV; vec3 col=vec3(1.0); float rough=.9; float h=0.0;
        ${glsl}
        diffuseColor.rgb*=col; dR=rough; dH=h; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(dR,.05,1.0);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 qx=dFdx(-vViewPosition),qy=dFdy(-vViewPosition);
        vec3 rx=cross(qy,normal),ry=cross(normal,qx); float det=dot(qx,rx);
        vec3 grad=sign(det)*(dFdx(dH)*rx+dFdy(dH)*ry);
        normal=normalize(abs(det)*normal-grad); }`);
  };
  m.customProgramCacheKey = () => 'surf-' + name;
  return m;
}
let _wood; export const woodMat = () => _wood || (_wood = surface('wood', `
    float g=qn(vec2(wuv.x*3.,wuv.y*36.))*.6+qn(vec2(wuv.x*9.,wuv.y*110.))*.4;
    col=mix(vec3(.62,.40,.22),vec3(.80,.57,.34),g); rough=.5; h=g*.0015;`));

/* ---------- 環景：貼在圓柱內側，左右鏡像接合，景物不中斷 ----------
 * 圖要是「左右可鏡像」的橫幅（約 1.5～1.7:1）。aspect 填圖的 寬/高。tiles = 繞一圈重複幾次（鏡像）。
 * 不透明＋不吃霧＋不做色調映射；圓柱頂端留在視線外（H 由半徑與 aspect 算出，底邊 y0 = -0.4 剛好接地面下方）。 */
export function panorama(parent, src, {r = 26, cx = 0, cz = 0, y0 = -.4, tiles = 4, aspect = 1.6} = {}) {
  const t = new THREE.TextureLoader().load(src); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.MirroredRepeatWrapping; t.repeat.set(tiles, 1); t.anisotropy = 4;
  const H = 2 * Math.PI * r / tiles / aspect;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, H, 96, 1, true), new THREE.MeshBasicMaterial({map: t, side: THREE.BackSide, fog: false, toneMapped: false}));
  m.position.set(cx, y0 + H / 2, cz); parent.add(m); return m;
}

/* ---------- 石板地（廷尉府石板，書房、廷尉府、皇宮外面共用） ---------- */
export function stoneTex() { return canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#7d786f'; x.fillRect(0, 0, w, h);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const ox = c * 128 + (r % 2) * 64; for (const dx of [0, -512]) { x.fillStyle = `hsl(${rand(30, 42)},${rand(7, 12)}%,${rand(55, 64)}%)`; x.fillRect(ox + dx + 3, r * 128 + 3, 122, 122); }
    for (let i = 0; i < 10; i++) { x.fillStyle = `rgba(90,80,66,${rand(.04, .1)})`; x.beginPath(); x.ellipse(rand(0, w), r * 128 + rand(10, 118), rand(6, 22), rand(4, 12), rand(0, 3), 0, TAU); x.fill(); } } }); }
// Lambert（遠處石板不會被太陽反光洗成白色）；200×200 切成 50×50 格：兩個超大三角形在某些顯示卡的遠處會被丟掉，地面就消失。
export function outdoorStone({size = 200, cells = 50, repeat = 50, tint = 0xd9cfbf, y = -.32} = {}) {
  const t = stoneTex(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size, cells, cells).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({map: t, color: tint}));
  m.position.y = y; m.receiveShadow = true; return m;
}

/* ---------- 草地與土路貼圖 ---------- */
export function meadowTex() { return canvasTex(512, 512, (x, w, h) => {
  x.fillStyle = '#86c25c'; x.fillRect(0, 0, w, h);
  const wrap = f => { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { x.save(); x.translate(dx, dy); f(); x.restore(); } };
  for (let i = 0; i < 26; i++) { const cx = rand(0, w), cy = rand(0, h), r = rand(40, 110), c = Math.random() < .5 ? 'rgba(110,170,70,.35)' : 'rgba(160,210,110,.3)';
    wrap(() => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); }); }
  x.lineCap = 'round';
  for (let i = 0; i < 900; i++) { const cx = rand(0, w), cy = rand(0, h), l = rand(5, 11), a = rand(-.5, .5), c = ['#6aa847', '#9ad06a', '#78b452', '#a8d878'][i % 4];
    wrap(() => { x.strokeStyle = c; x.lineWidth = 2; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.sin(a) * l, cy - Math.cos(a) * l); x.stroke(); }); } }); }
// 土路（一塊貼圖＝一段路，邊緣用整數個正弦週期，上下接起來不會有縫）
export function dirtPathTex() { return canvasTex(256, 1024, (x, w, h) => {
  const edge = (v, ph) => .16 + .035 * Math.sin(v * TAU * 3 + ph) + .02 * Math.sin(v * TAU * 7 + ph * 2) + .012 * Math.sin(v * TAU * 13 + ph);
  x.fillStyle = '#b98a5a'; x.beginPath();
  for (let i = 0; i <= 64; i++) { const v = i / 64; x.lineTo(w * edge(v, 0), v * h); }
  for (let i = 64; i >= 0; i--) { const v = i / 64; x.lineTo(w * (1 - edge(v, 1.7)), v * h); }
  x.closePath(); x.fill(); x.save(); x.clip();
  for (let i = 0; i < 70; i++) { const cx = rand(0, w), cy = rand(0, h), r = rand(14, 34); x.fillStyle = Math.random() < .5 ? 'rgba(150,108,68,.35)' : 'rgba(205,160,110,.3)'; x.beginPath(); x.ellipse(cx, cy, r, r * .7, rand(0, 3), 0, TAU); x.fill(); }
  for (let i = 0; i < 260; i++) { const cx = rand(0, w), cy = rand(0, h); x.fillStyle = 'rgba(232,200,150,.75)'; x.save(); x.translate(cx, cy); x.rotate(rand(0, 3)); x.fillRect(-rand(2, 6), -1.5, rand(4, 12), 3); x.restore(); }
  x.restore(); }); }

/* ---------- 草叢與野花 ---------- */
export function tuftGeometry() { const blade = a => { const b = new THREE.ConeGeometry(.05, .5, 4); b.translate(0, .25, 0); b.rotateZ(a); return b; };
  return mergeGeometries([blade(0), blade(.45), blade(-.45)].map((b, j) => { b.rotateY(j * 2.1); return b; })); }
export const FLOWER_COLS = [0xf28fa0, 0xffffff, 0xb79bf0, 0xffd34d, 0xff9a7a, 0xffc0d8];
// list: [[x, z, 顏色], …] → 莖、圓花頭、黃花心（三個 InstancedMesh）
export function wildflowers(parent, list) { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), n = list.length;
  const stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(.012, .016, 1, 4), toyM(0x5d9e3c, {rough: .8, coat: 0}), n), head = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.07, 1), toyM(0xffffff, {rough: .55}), n);
  const eye = new THREE.InstancedMesh(new THREE.SphereGeometry(.03, 6, 4), toyM(0xffd34d, {rough: .5}), n);
  list.forEach(([x, z, col], i) => { const h = rand(.16, .3); e.set(rand(-.15, .15), 0, rand(-.15, .15)); q.setFromEuler(e);
    m.compose(V3(x, h / 2, z), q, V3(1, h, 1)); stem.setMatrixAt(i, m); m.compose(V3(x, h, z), q, V3(1, .55, 1)); head.setMatrixAt(i, m); head.setColorAt(i, c.setHex(col));
    m.compose(V3(x, h + .035, z), q, V3(1, .6, 1)); eye.setMatrixAt(i, m); });
  [stem, head, eye].forEach(o => { o.castShadow = true; parent.add(o); }); }

/* ---------- 自然水岸 ----------
 * 岸線 = 基準 + 幾個正弦波（z>0 的 p 岸與 z<0 的 m 岸各一條）。同一份參數同時產生 JS 與 GLSL，
 * 所以草地地形、水面浪花、岸邊裝飾對得上。換一條河只要換 SHORE_SPEC 的數字。 */
export const SHORE_SPEC = {p: {base: 2.45, terms: [[.3, .29, .6], [.18, .77, 2.1], [.08, 1.9, 0]]},
                           m: {base: 3.0, terms: [[.6, .23, 1.3], [.35, .61, 0], [.15, 1.7, .4]]}};
export function makeShoreline(spec = SHORE_SPEC, waterY = -.32) {
  const fn = s => x => s.base + s.terms.reduce((a, [amp, f, ph]) => a + amp * Math.sin(x * f + ph), 0);
  const shoreP = fn(spec.p), shoreM = fn(spec.m), sm = THREE.MathUtils.smoothstep;
  const shoreAt = (x, z) => z > 0 ? shoreP(x) : shoreM(x), bankD = (x, z) => Math.abs(z) - shoreAt(x, z);   // bankD>0：在岸上；<0：在水裡
  // 地面高度：岸上 0.7 公尺內緩緩降到水面，水裡再斜斜沉下去
  const bankY = (x, z) => { const d = bankD(x, z); return d >= 0 ? waterY * (1 - sm(d, 0, .7)) : waterY - .6 * sm(-d, 0, 1.4); };
  const g = n => Number.isInteger(n) ? n + '.0' : String(n);
  const glsl1 = (name, s) => `float ${name}(float x){return ${g(s.base)}${s.terms.map(([a, f, p]) => `+${g(a)}*sin(x*${g(f)}${p ? '+' + g(p) : ''})`).join('')};}\n`;
  return {shoreP, shoreM, shoreAt, bankD, bankY, waterY, glsl: glsl1('shP', spec.p) + glsl1('shM', spec.m)};
}
/* 地形（草地斜入水、近水變濕沙）＋水面（深淺漸層、岸邊浪花、流動波光）。
 * 回傳 {terrain, water, update(t)}；每格動畫呼叫 update(秒)。 */
export function riverBanks(parent, shore = makeShoreline(), {xr = 85, zr = 63.5, grass = meadowTex(), wetColor = [.66, .53, .34], deep = [.05, .24, .36], shallow = [.22, .50, .52], waterLen = 170, waterWidth = 10} = {}) {
  const {bankY, bankD} = shore, xs = [], half = [];
  for (let x = -xr; x < -45; x += 2.5) xs.push(x); for (let x = -45; x < 45; x += .5) xs.push(x); for (let x = 45; x <= xr + .01; x += 2.5) xs.push(x);   // 中間 90 公尺格子細（0.5）
  for (let z = 0; z < 5; z += .15) half.push(z); for (let z = 5; z < 9; z += .5) half.push(z); for (let z = 9; z <= zr; z += 3) half.push(z);   // 河邊格子最細
  const zs = [...half.filter(z => z > 0).map(z => -z).reverse(), ...half], nx = xs.length, nz = zs.length;
  const pos = new Float32Array(nx * nz * 3), tuv = new Float32Array(nx * nz * 2), wet = new Float32Array(nx * nz), idx = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, x = xs[i], z = zs[j];
    pos[k * 3] = x; pos[k * 3 + 1] = bankY(x, z); pos[k * 3 + 2] = z; tuv[k * 2] = x / 6; tuv[k * 2 + 1] = -z / 6;
    wet[k] = 1 - THREE.MathUtils.smoothstep(bankD(x, z), .12 + .1 * Math.sin(x * 1.7 + z), .5 + .12 * Math.sin(x * .9)); }   // 濕沙邊界微微起伏
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.push(a, c, b, b, c, d); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tg.setAttribute('uv', new THREE.BufferAttribute(tuv, 2));
  tg.setAttribute('wet', new THREE.BufferAttribute(wet, 1)); tg.setIndex(idx); tg.computeVertexNormals();
  grass.wrapS = grass.wrapT = THREE.RepeatWrapping;
  const w3 = a => `vec3(${a.map(v => v.toFixed(2)).join(',')})`;
  const tm = new THREE.MeshStandardMaterial({map: grass, roughness: .95, envMapIntensity: .2});
  tm.onBeforeCompile = sh => { sh.vertexShader = 'attribute float wet; varying float vWet; varying float vY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWet=wet; vY=position.y;');
    sh.fragmentShader = 'varying float vWet; varying float vY;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,${w3(wetColor)}*mix(1.,.72,smoothstep(-.3,-.8,vY)),vWet);`); };
  const terrain = new THREE.Mesh(tg, tm); terrain.receiveShadow = true; parent.add(terrain);
  const uT = {value: 0};
  const wm = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: .22, metalness: 0, envMapIntensity: .45, transparent: true});
  wm.onBeforeCompile = sh => { sh.uniforms.uT = uT;
    sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = 'uniform float uT; varying vec3 vWP;\n' + shore.glsl + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 p=vWP.xz; float e=(p.y>0.?shP(p.x):shM(p.x))-abs(p.y), sh=1.-smoothstep(0.,1.4,e);
        float a=sin(p.x*1.9+sin(p.y*1.2+uT*.45))*sin(p.y*2.1-uT*.6), b=sin(p.x*.47+p.y*.65+uT*.7), lines=pow(max(0.,a*.65+b*.35),10.);
        vec3 c=mix(${w3(deep)},${w3(shallow)},sh)*(.92+.08*a)+vec3(1.,.95,.8)*lines*.35;
        float foam=(1.-smoothstep(0.,.16,e))*(.55+.45*sin(p.x*3.+uT*1.3));
        diffuseColor.rgb=mix(c,vec3(.95,.98,1.),foam*.55); diffuseColor.a=min(1.,mix(.92,.5,sh*sh)+foam*.3); }`); };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(waterLen, waterWidth, waterLen / 2, waterWidth / 2).rotateX(-Math.PI / 2), wm);
  water.position.y = shore.waterY; water.receiveShadow = true; water.renderOrder = 1; parent.add(water);
  return {terrain, water, update: t => { uT.value = t; }};
}
/* 岸邊裝飾：草叢（沿岸加密）、野花、灌木、岸上與半泡水的石頭、卵石、荷葉與荷花。
 * clear(x,z)=true 的地方不放（留給橋下、路徑）。數量用 n 調。 */
export function shoreDecor(parent, shore, {clear = () => false, n = {}, xr = 45} = {}) {
  const {shoreAt, bankD, bankY} = shore, N = {tuft: 900, tuftShore: 420, flowerPatch: 70, bush: 40, stone: 60, pebble: 70, pad: 26, ...n};
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), tc = new THREE.Color(), out = {};
  const tufts = []; for (let i = 0; i < N.tuft; i++) { const sd = Math.random() < .5 ? 1 : -1, x = rand(-xr, xr), z = sd * rand(3.4, 30); if (!clear(x, z) && bankD(x, z) > .75) tufts.push([x, z, rand(.6, 1.25)]); }
  for (let i = 0; i < N.tuftShore; i++) { const sd = Math.random() < .5 ? 1 : -1, x = rand(-xr, xr), z = sd * (shoreAt(x, sd) + rand(.12, 1.3)); if (!clear(x, z)) tufts.push([x, z, rand(.7, 1.4)]); }
  const tuft = new THREE.InstancedMesh(tuftGeometry(), toyM(0x5d9e3c, {rough: .8, coat: 0}), tufts.length);
  tufts.forEach(([x, z, sc], i) => { m.compose(V3(x, bankY(x, z) - .02, z), q.setFromEuler(e.set(0, x * 5 + z, 0)), V3(sc, sc, sc)); tuft.setMatrixAt(i, m); tuft.setColorAt(i, tc.setHSL(.27 + rand(-.03, .03), .45, .38 + rand(0, .12))); });
  tuft.castShadow = true; parent.add(tuft); out.tuft = tuft;
  const fls = []; for (let p = 0; p < N.flowerPatch; p++) { const sd = Math.random() < .5 ? 1 : -1, cx = rand(-40, 40), cz = sd * rand(3.6, 24), col = FLOWER_COLS[p % FLOWER_COLS.length]; if (clear(cx, cz) || bankD(cx, cz) < 1.6) continue;
    for (let i = 0; i < 10; i++) fls.push([cx + rand(-.8, .8), cz + rand(-.6, .6), col]); }
  wildflowers(parent, fls);
  const bush = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), toyM(0x5fa043, {rough: .8, coat: .1}), N.bush); let bi = 0;
  for (let i = 0; i < 60 && bi < N.bush; i++) { const sd = Math.random() < .5 ? 1 : -1, x = rand(-40, 40), z = sd * rand(5, 26), sc = rand(.35, .7); if (clear(x, z) || bankD(x, z) < 1.2) continue;
    m.compose(V3(x, sc * .5, z), q.setFromEuler(e.set(0, rand(0, 3), 0)), V3(sc * 1.3, sc, sc * 1.1)); bush.setMatrixAt(bi, m); bush.setColorAt(bi++, tc.setHSL(.29 + rand(-.03, .03), .42, .36 + rand(0, .08))); }
  bush.count = bi; bush.castShadow = bush.receiveShadow = true; parent.add(bush);
  const stone = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), toyM(0xa8a397, {rough: .9}), N.stone);
  for (let i = 0; i < N.stone; i++) { const sd = Math.random() < .5 ? 1 : -1, x = rand(-38, 38) + (Math.random() < .5 ? -4 : 4), z = i < 26 ? sd * rand(5, 22) : sd * (shoreAt(x, sd) + rand(-.45, .15)), sc = i < 26 ? rand(.2, .55) : rand(.15, .42);
    m.compose(V3(x, bankY(x, z) + sc * .25, z), q.setFromEuler(e.set(rand(0, 3), rand(0, 3), 0)), V3(sc * 1.3, sc * .7, sc)); stone.setMatrixAt(i, m); }
  stone.castShadow = stone.receiveShadow = true; parent.add(stone);
  const pebble = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), toyM(0xcbc3b6, {rough: .95}), N.pebble);
  for (let i = 0; i < N.pebble; i++) { const sd = Math.random() < .5 ? 1 : -1, s = rand(.12, .32), x = rand(-35, 35), z = sd * (shoreAt(x, sd) + rand(-.15, .5)); m.compose(V3(x, bankY(x, z) - .03, z), q.identity(), V3(s * 1.3, s * .6, s)); pebble.setMatrixAt(i, m); }
  pebble.receiveShadow = true; parent.add(pebble);
  const pad = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, .04, 20, 1, false, .4, TAU - .8), toyM(0x6fbf5a), N.pad), bloom = new THREE.InstancedMesh(new THREE.SphereGeometry(.12, 10, 8), toyM(0xf5a6b8), 9);
  for (let i = 0; i < N.pad; i++) { const x = rand(-30, 30) + (Math.random() < .5 ? -9 : 9), sd = Math.random() < .5 ? -1 : 1, z = sd * (shoreAt(x, sd) - rand(.35, 1.1)), s = rand(.35, .6);
    e.set(0, rand(0, TAU), 0); q.setFromEuler(e); m.compose(V3(x, shore.waterY + .02, z), q, V3(s, 1, s)); pad.setMatrixAt(i, m); if (i < 9) { m.compose(V3(x, shore.waterY + .12, z), q, V3(1, 1, 1)); bloom.setMatrixAt(i, m); } }
  parent.add(pad); parent.add(bloom); out.pad = pad;
  return out;
}

/* ---------- 圓木橋：橫鋪圓木橋面＋兩根圓木樑＋圓木欄杆與立柱＋圓木橋墩，沒有油漆也沒有金屬 ----------
 * 橋沿著 z 軸，中央平橋長 2*half，兩端各一段斜坡 ramp 長，橋面寬 w，最高 deckY。 */
export const BRIDGE = {deckY: 2.3, half: 8.5, ramp: 4.8, w: 4.6};
export const makeDeckY = (B = BRIDGE) => z => { const a = Math.abs(z); return a <= B.half ? B.deckY : Math.max(0, B.deckY * (1 - (a - B.half) / B.ramp)); };
export function logBridge(parent, B = BRIDGE, {piers = [-6, 0, 6]} = {}) {
  const deckY = makeDeckY(B), D = B.deckY, H = B.half;
  const LR = .16, step = .33, ang = Math.atan(D / B.ramp), hyp = Math.hypot(D, B.ramp), logM = toyM(0xffffff, {rough: .8}), bark = toyM(0x8a6440, {rough: .85});
  const deckLogs = []; for (let z = -H - B.ramp + step / 2; z <= H + B.ramp - step / 2 + 1e-6; z += step) deckLogs.push([z, deckY(z)]);
  const logs = new THREE.InstancedMesh(new THREE.CylinderGeometry(LR, LR, B.w, 14).rotateZ(Math.PI / 2), logM, deckLogs.length);
  { const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), c4 = new THREE.Color();
    deckLogs.forEach(([z, y], i) => { m4.compose(V3(rand(-.07, .07), y - LR, z), q4.setFromEuler(e4.set(rand(0, TAU), 0, 0)), V3(1, 1, 1)); logs.setMatrixAt(i, m4); logs.setColorAt(i, c4.setHSL(.075 + rand(-.012, .012), .45, .52 + rand(-.07, .06))); }); }   // 每根圓木顏色與位置微微不同
  logs.castShadow = logs.receiveShadow = true; parent.add(logs);
  const logAlongZ = (r, len, m) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12).rotateX(Math.PI / 2), m);
  for (const sx of [-1, 1]) { const xs0 = sx * (B.w / 2 - .45), xr = sx * (B.w / 2 - .1);
    put(logAlongZ(.15, 2 * H, bark), xs0, D - 2 * LR - .12, 0, parent);                                    // 橋面下的圓木樑
    for (const yy of [.45, .86]) put(logAlongZ(yy > .5 ? .075 : .06, 2 * H + .2, bark), xr, D + yy, 0, parent);   // 上欄與中欄
    for (const sd of [1, -1]) { put(logAlongZ(.15, hyp, bark), xs0, D / 2 - 2 * LR - .12, sd * (H + B.ramp / 2), parent).rotation.x = sd * ang;
      for (const yy of [.45, .86]) put(logAlongZ(yy > .5 ? .075 : .06, hyp, bark), xr, D / 2 + yy, sd * (H + B.ramp / 2), parent).rotation.x = sd * ang; } }
  for (let z = -H - B.ramp + .5; z <= H + B.ramp - .4; z += 2.1) { const base = deckY(z);   // 欄杆立柱，頂端露出年輪
    for (const sx of [-1, 1]) { put(cyl(.085, .095, 1.0, bark, 10), sx * (B.w / 2 - .1), base + .45, z, parent); put(cyl(.088, .088, .04, toyM(0xd9b27c, {rough: .7}), 10), sx * (B.w / 2 - .1), base + .97, z, parent, false); } }
  for (const z of piers) { for (const sx of [-1, 1]) put(cyl(.3, .36, D + .7, woodMat(), 16), sx * 1.7, (D - .36 - 1.06) / 2, z, parent);   // 橋墩用程序木紋
    put(new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, B.w + .5, 12).rotateZ(Math.PI / 2), bark), 0, D - 2 * LR - .3, z, parent); }
  return deckY;
}

/* ---------- 農舍：石台基、米白牆、木柱木門、直櫺窗、灰綠瓦片兩坡屋頂與山牆 ---------- */
export function cottage(parent, x, z, rot = 0, w = 3.4, d = 2.6) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; parent.add(g);
  const wood = toyM(0x9a6a3e, {rough: .6}), door = toyM(0xd6a468, {rough: .6}), wall = toyM(0xf6ead0, {rough: .7}), stone = toyM(0xd8d2c2, {rough: .8}),
        roof = toyM(0x8fb7a2, {rough: .55}), rib = toyM(0xa8ccb8, {rough: .5}), ridge = toyM(0x5f8c78, {rough: .5}), dark = toyM(0x4a3a2c, {rough: .9});
  const H = 1.55, P = .28, top = P + H;
  put(rbox(w + .5, P, d + .5, .06, stone), 0, P / 2, 0, g); put(rbox(1.0, .12, .5, .04, stone), 0, .06, d / 2 + .45, g);
  put(rbox(w, H, d, .05, wall), 0, P + H / 2, 0, g);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(rbox(.2, H + .04, .2, .05, wood), sx * (w / 2 - .02), P + H / 2, sz * (d / 2 - .02), g);
  for (const sz of [-1, 1]) put(rbox(w + .12, .16, .2, .05, wood), 0, top - .06, sz * d / 2, g);
  put(rbox(.92, 1.2, .08, .03, wood), 0, P + .6, d / 2 + .02, g); put(rbox(.76, 1.1, .06, .02, door), 0, P + .56, d / 2 + .06, g); put(rbox(.04, 1.02, .03, .01, wood), 0, P + .56, d / 2 + .1, g, false);
  put(rbox(.5, .2, .04, .02, toyM(0xf3e7c9)), 0, P + 1.36, d / 2 + .04, g, false);
  for (const sx of [-1, 1]) { const wx = sx * w * .3; put(rbox(.72, .66, .06, .03, wood), wx, P + .9, d / 2 + .02, g); put(rbox(.6, .54, .04, .01, dark), wx, P + .9, d / 2 + .05, g, false);
    for (let i = -2; i <= 2; i++) put(rbox(.055, .54, .05, .02, door), wx + i * .12, P + .9, d / 2 + .07, g, false); }
  const rise = 1.05, half = d / 2 + .45, sl = Math.hypot(half, rise), ang = Math.atan2(rise, half), L = w + .7, n = Math.round(L / .24);
  for (const sz of [-1, 1]) { const pn = new THREE.Group(); pn.position.set(0, top + rise / 2 + .05, sz * half / 2); pn.rotation.x = sz * ang; g.add(pn);
    put(rbox(L, .1, sl, .04, roof), 0, 0, 0, pn);
    for (let i = 0; i <= n; i++) put(cyl(.045, .045, sl, rib, 8), -L / 2 + i * L / n, .07, 0, pn).rotation.x = Math.PI / 2;
    put(rbox(L + .04, .08, .12, .03, ridge), 0, .03, sz * sl / 2, pn); }
  put(cyl(.11, .11, L + .1, ridge, 12), 0, top + rise + .08, 0, g).rotation.z = Math.PI / 2;
  for (const sx of [-1, 1]) put(sph(.13, ridge, 12, 8), sx * (L / 2 + .05), top + rise + .1, 0, g);
  const tri = new THREE.Shape(); tri.moveTo(-d / 2, 0); tri.lineTo(d / 2, 0); tri.lineTo(0, rise - .04); tri.closePath();
  const gab = new THREE.ExtrudeGeometry(tri, {depth: .06, bevelEnabled: false});
  for (const sx of [-1, 1]) { const m = put(new THREE.Mesh(gab, wall), sx > 0 ? w / 2 - .03 : -w / 2 - .03, top, 0, g); m.rotation.y = Math.PI / 2; }
  return g;
}

/* ---------- 整體「療癒小鎮」畫面：打光預設＋天空＋環境光＋後製調色 ----------
 * 遊戲的味道有一半來自這裡：ACES 色調映射、柔和陰影、天空穹頂（漸層＋雲＋太陽）、用天空做出來的環境反射、
 * 輕微 bloom、調色（頂端柔焦、暖色提亮暗部、暈邊、飽和度 1.14、偏暖）。只用 renderer.render 畫出來會比較暗、比較冷、比較硬。 */
export const LOOKS = {   // hz/zn：地平線與天頂顏色；cloud：雲量
  study:  {hz: [.72, .87, 1], zn: [.30, .60, .95], cloud: .75, sunC: 0xfff3dc, sunI: 2.5, sunD: [-.55, .78, .32], hemiS: 0xfff6e6, hemiG: 0xb89e78, hemiI: .9,  fog: 0xc8e2f6, fogD: .0016, exp: .88},
  city:   {hz: [.72, .87, 1], zn: [.30, .60, .95], cloud: .8,  sunC: 0xfff3dc, sunI: 2.6, sunD: [-.45, .75, .45], hemiS: 0xeaf4ff, hemiG: 0xa8b07a, hemiI: .95, fog: 0xc8e2f6, fogD: .0018, exp: .9},
  court:  {hz: [.74, .86, .98], zn: [.32, .55, .85], cloud: .6, sunC: 0xf6f4ff, sunI: 2.3, sunD: [-.35, .82, .42], hemiS: 0xf2f4ff, hemiG: 0x9a8f80, hemiI: .95, fog: 0xd8e2ee, fogD: .0016, exp: .9},
  palace: {hz: [.74, .87, 1], zn: [.32, .58, .95], cloud: .7,  sunC: 0xfff1d8, sunI: 2.4, sunD: [-.35, .8, .45],  hemiS: 0xfff6e8, hemiG: 0xb09a78, hemiI: .95, fog: 0xd8e6f4, fogD: .0015, exp: .9},
  sunset: {hz: [1, .74, .52], zn: [.42, .42, .72], cloud: .7,   sunC: 0xffb27a, sunI: 2.1, sunD: [-.85, .32, .3],  hemiS: 0xffdcc0, hemiG: 0x8a6a50, hemiI: .8,  fog: 0xf2c8a8, fogD: .002,  exp: .88},
};
const GRADE = {   // 調色 pass（原樣）
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float time;uniform vec2 px;varying vec2 vUv;
  void main(){vec4 c=texture2D(tDiffuse,vUv); float b=smoothstep(.7,1.,vUv.y)*2.6;
    if(b>.05){ vec4 s=c; for(int i=0;i<8;i++){ float a=float(i)*.785; s+=texture2D(tDiffuse,vUv+vec2(cos(a),sin(a))*px*b*(1.+mod(float(i),2.))); } c=s/9.; }
    vec2 d=vUv-.5; c.rgb*=mix(.93,1.,smoothstep(.95,.45,length(d*vec2(1.1,1.))));
    c.rgb=c.rgb*.96+vec3(.03,.024,.012);
    float l=dot(c.rgb,vec3(.299,.587,.114)); c.rgb=mix(vec3(l),c.rgb,1.14); c.rgb*=vec3(1.02,1.0,.97); gl_FragColor=c;}`};
/* createLook(renderer, scene, camera, 'study') → {hemi, sun, sky, set(name), render(), resize(w,h)}
 * 用 look.render() 取代 renderer.render(scene,camera)；視窗大小改變時呼叫 look.resize(w,h)。 */
export function createLook(renderer, scene, camera, name = 'study') {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .95;
  scene.fog = new THREE.FogExp2(0xcfe6ff, .006);
  const hemi = new THREE.HemisphereLight(0xe6f2ff, 0x8fae6a, .9), sun = new THREE.DirectionalLight(0xfff1d6, 2.8);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0003; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, {left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 140}); sun.shadow.radius = 2;
  scene.add(hemi, sun, sun.target);
  const sunDir = new THREE.Vector3(-.45, .75, .45).normalize();
  const skyMat = new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {sunDir: {value: sunDir}, hz: {value: V3(.82, .92, 1)}, zn: {value: V3(.36, .62, .95)}, sunCol: {value: new THREE.Color(1, .95, .85)}, cloud: {value: .8}},
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position.z=gl_Position.w;}',
    fragmentShader: NOISE + `varying vec3 vD;uniform vec3 sunDir,hz,zn,sunCol;uniform float cloud;
  void main(){vec3 d=normalize(vD);float h=max(d.y,0.);
    vec3 c=mix(hz,zn,pow(h,.55)); c=mix(c,hz*.95,smoothstep(.0,-.2,d.y));
    vec2 p=d.xz/(.2+h)*1.6; float n=qfbm(p+vec2(0.,1.3));
    float cl=smoothstep(.52,.62,n)*smoothstep(.03,.22,h)*cloud;
    c=mix(c,vec3(1.,.99,.97),cl*.95);
    float s=max(dot(d,sunDir),0.); c+=sunCol*(pow(s,10.)*.25+smoothstep(.9994,.9997,s)*2.);
    gl_FragColor=vec4(c,1.);}`});
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), skyMat); scene.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(sky.geometry, skyMat));
  const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .08, .4, .95); composer.addPass(bloom); composer.addPass(new OutputPass());
  const grade = new ShaderPass({uniforms: {tDiffuse: {value: null}, time: {value: 0}, px: {value: new THREE.Vector2(1 / innerWidth, 1 / innerHeight)}}, ...GRADE}); composer.addPass(grade);
  const set = n => { const e = LOOKS[n]; sunDir.set(...e.sunD).normalize(); skyMat.uniforms.hz.value.set(...e.hz); skyMat.uniforms.zn.value.set(...e.zn); skyMat.uniforms.sunCol.value.set(e.sunC); skyMat.uniforms.cloud.value = e.cloud;
    sun.color.set(e.sunC); sun.intensity = e.sunI; sun.position.copy(sunDir).multiplyScalar(60); hemi.color.set(e.hemiS); hemi.groundColor.set(e.hemiG); hemi.intensity = e.hemiI;
    scene.fog.color.set(e.fog); scene.fog.density = e.fogD; renderer.toneMappingExposure = e.exp;
    const old = scene.environment; scene.environment = pmrem.fromScene(envScene, .04).texture; old?.dispose(); };
  const resize = (w, h) => { composer.setSize(w, h); bloom.setSize(w, h); grade.uniforms.px.value.set(1 / w, 1 / h); };
  set(name); return {hemi, sun, sky, set, render: () => composer.render(), resize, composer};
}
