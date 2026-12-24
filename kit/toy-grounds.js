/* toy-grounds.js：地面、遠景和夜空。用 toy-scene-kit.js 裡的做法組成幾種現成的選擇。 */
import * as K from './toy-scene-kit.js';
const { THREE, toyM, rand, V3, TAU } = K;

const seeded = (seed, f) => { const old = Math.random; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647; try { return f(); } finally { Math.random = old; } };   // 固定隨機數：同一個場景每次打開，花草都在同樣的位置
const field = (map, repeat, y = 0, color = 0xffffff) => {   // 大片地面。一定要切細格，遠處才不會消失
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(repeat, repeat); map.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(200, 200, 50, 50).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map, color })); m.position.y = y; m.receiveShadow = true; return m;
};
const scatter = (n, r0, r1, ok = () => true) => { const out = []; for (let i = 0; i < n * 4 && out.length < n; i++) { const a = rand(0, TAU), r = Math.sqrt(rand(r0 * r0, r1 * r1)), x = Math.cos(a) * r, z = Math.sin(a) * r; if (ok(x, z)) out.push([x, z]); } return out; };
function meadow(g, { tufts = 760, patches = 34, ok } = {}) {   // 草叢和野花
  const spots = scatter(tufts, .6, 36, ok), geo = K.tuftGeometry(), m = new THREE.InstancedMesh(geo, toyM(0x74b04a, { rough: 1, coat: 0 }), spots.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(); m.material.envMapIntensity = .15;
  spots.forEach(([x, z], i) => { const s = rand(.35, .85); M.compose(V3(x, -.02, z), q.setFromAxisAngle(V3(0, 1, 0), rand(0, TAU)), V3(s * 1.25, s, s * 1.25)); m.setMatrixAt(i, M); m.setColorAt(i, c.setHSL(.27 + rand(-.03, .02), .45, .62 + rand(0, .16))); }); m.castShadow = true; g.add(m);
  const flowers = []; scatter(patches, 2.5, 30, ok).forEach(([cx, cz], p) => { for (let i = 0; i < 7; i++) { const x = cx + rand(-.7, .7), z = cz + rand(-.6, .6); if (!ok || ok(x, z)) flowers.push([x, z, K.FLOWER_COLS[p % K.FLOWER_COLS.length]]); } }); K.wildflowers(g, flowers);
}
const earthTex = () => K.canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#dcbd8d'; x.fillRect(0, 0, w, h);   // 黃土：深淺色塊加小石子，左右上下接得起來
  const wrap = f => { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { x.save(); x.translate(dx, dy); f(); x.restore(); } };
  for (let i = 0; i < 30; i++) { const cx = rand(0, w), cy = rand(0, h), r = rand(40, 120), c = i % 2 ? 'rgba(200,162,110,.2)' : 'rgba(240,214,166,.36)'; wrap(() => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); }); }
  for (let i = 0; i < 170; i++) { const cx = rand(0, w), cy = rand(0, h), r = rand(1.5, 5), a = rand(0, 3), c = ['rgba(176,138,92,.7)', 'rgba(247,226,184,.85)', 'rgba(160,130,96,.55)'][i % 3]; wrap(() => { x.fillStyle = c; x.beginPath(); x.ellipse(cx, cy, r * 1.3, r * .8, a, 0, TAU); x.fill(); }); } });
const plankTex = () => K.canvasTex(1024, 1024, (x, w, h) => { const n = 8, p = h / n; x.fillStyle = '#b98f5e'; x.fillRect(0, 0, w, h);   // 木地板：一條一條的木板
  for (let r = 0; r < n; r++) { const off = r * 397 % w; for (const [a, b] of [[0, .46], [.46, 1]]) for (const dx of [0, -w]) { const X = a * w + off + dx, W = (b - a) * w; x.fillStyle = `hsl(${rand(31, 36)},${rand(44, 54)}%,${rand(70, 77)}%)`; x.fillRect(X + 2, r * p + 2, W - 4, p - 4);
    x.strokeStyle = 'rgba(140,96,52,.15)'; for (let i = 0; i < 9; i++) { const y = r * p + rand(8, p - 8), k = rand(-5, 5); x.lineWidth = rand(1, 3); x.beginPath(); x.moveTo(X + 6, y); x.bezierCurveTo(X + W * .3, y + k, X + W * .7, y - k, X + W - 6, y); x.stroke(); } } } });

/* ---------- 地面：每一種回傳 { height(x,z), update(秒), water } ---------- */
const flat = () => 0;
const MAKE = {
  stone: g => { g.add(field(K.stoneTex(), 50, 0, 0xe2d8c8)); return { height: flat }; },
  earth: g => { g.add(field(earthTex(), 34)); const spots = scatter(90, 3, 34), m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6), toyM(0xffffff, { rough: 1 }), spots.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(); spots.forEach(([x, z], i) => { const s = rand(.05, .16); M.compose(V3(x, s * .25, z), q.setFromAxisAngle(V3(0, 1, 0), rand(0, 3)), V3(s * 1.4, s * .7, s)); m.setMatrixAt(i, M); m.setColorAt(i, c.set(['#c9ad83', '#b79c78', '#dcc7a0'][i % 3])); }); m.castShadow = m.receiveShadow = true; g.add(m); return { height: flat }; },
  grass: g => { g.add(field(K.meadowTex(), 34)); meadow(g); return { height: flat }; },
  road: g => { g.add(field(K.meadowTex(), 34)); const t = K.dirtPathTex(); t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 6); const p = new THREE.Mesh(new THREE.PlaneGeometry(5, 120, 4, 120).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); p.position.y = .012; p.receiveShadow = true; g.add(p); meadow(g, { ok: x => Math.abs(x) > 2.25 }); return { height: flat }; },
  wood: g => { g.add(field(K.stoneTex(), 50, -.32, 0xe2d8c8)); const t = plankTex(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 3); t.anisotropy = 8; const top = new THREE.Mesh(new THREE.PlaneGeometry(16, 12, 16, 12).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: .72, envMapIntensity: .3 })); top.position.y = .001; top.receiveShadow = true; g.add(top);
    K.put(K.rbox(16.3, .32, 12.3, .08, toyM(0x9a6236, { rough: .75 })), 0, -.161, 0, g); return { height: (x, z) => Math.abs(x) < 8.15 && Math.abs(z) < 6.15 ? 0 : -.32 }; },
  river: g => { const shore = K.makeShoreline(), r = K.riverBanks(g, shore); K.shoreDecor(g, shore, { n: { tuft: 620, tuftShore: 320, flowerPatch: 44, bush: 0, stone: 44, pebble: 60, pad: 18 } }); return { height: shore.bankY, water: shore.waterY, inWater: (x, z) => shore.bankD(x, z) < -.1, update: r.update }; },
};
export function makeGround(kind) {
  const group = new THREE.Group(), made = seeded(20261223, () => MAKE[kind](group)), kept = new Map();
  // 東西底下的花草先收起來，才不會從地毯或屋子裡長出來。areas：[{x, z, turn, w, d}, …]
  const hideUnder = areas => group.traverse(o => { if (!o.isInstancedMesh) return; if (!kept.has(o)) kept.set(o, o.instanceMatrix.array.slice()); const src = kept.get(o), out = o.instanceMatrix.array; out.set(src);
    for (let i = 0; i < o.count; i++) { const x = src[i * 16 + 12], z = src[i * 16 + 14]; if (areas.some(a => { const c = Math.cos(a.turn), s = Math.sin(a.turn), dx = x - a.x, dz = z - a.z; return Math.abs(dx * c - dz * s) < a.w / 2 + .08 && Math.abs(dx * s + dz * c) < a.d / 2 + .08; })) for (let k = 0; k < 12; k++) out[i * 16 + k] = 0; } o.instanceMatrix.needsUpdate = true; });
  return { group, update() {}, ...made, hideUnder, dispose: () => group.traverse(o => { o.geometry?.dispose(); if (o.material?.map) { o.material.map.dispose(); o.material.dispose(); } }) };
}

/* ---------- 遠景 ---------- */
const PANO = { town: ['study_pano', 1536 / 945, 4, -.4], court: ['court_pano', 1536 / 862, 4, -.4], palace: ['palace_pano', 1536 / 905, 4, -.4], city: ['city_pano', 3686 / 1024, 2, null] };
function hills(g) {   // 三圈圓圓的山，越遠越藍，前面一圈小樹
  const ring = (n, r, h, w, cols, jitter) => { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 28, 14, 0, TAU, 0, Math.PI / 2), toyM(0xffffff, { rough: 1 }), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(); for (let i = 0; i < n; i++) { const a = (i + rand(-jitter, jitter)) / n * TAU, k = rand(.84, 1.16), R = r * rand(.96, 1.05); M.compose(V3(Math.sin(a) * R, -.6, -Math.cos(a) * R), q.setFromAxisAngle(V3(0, 1, 0), -a), V3(w * rand(.9, 1.2), h * k, w * .6)); m.setMatrixAt(i, M); m.setColorAt(i, c.set(cols[i % cols.length])); } m.frustumCulled = false; g.add(m); };
  ring(17, 84, 34, 22, [0x7fb6e0, 0x92c3e8, 0x74abd8], .3); ring(17, 64, 18.5, 16, [0x62b494, 0x76c2a0, 0x58a88a], .3); ring(16, 45, 8.4, 11.5, [0x74bf4e, 0x88cc5e, 0x68b246], .3);
  const spots = []; for (let i = 0; i < 70; i++) { const a = rand(0, TAU), r = rand(27, 37); spots.push([Math.sin(a) * r, -Math.cos(a) * r, rand(.8, 1.5)]); } const M = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  for (const [geo, y, s, cols] of [[new THREE.CylinderGeometry(.13, .18, 1, 8), .5, [1, 1, 1], [0x9a6b45]], [new THREE.SphereGeometry(.85, 16, 12), 1.65, [1, 1, 1], [0x5cae55, 0x6dbb5f, 0x4f9f52]], [new THREE.SphereGeometry(.6, 14, 10), 2.45, [1, .95, 1], [0x6dbb5f, 0x7cc76b, 0x5cae55]]]) { const m = new THREE.InstancedMesh(geo, toyM(0xffffff, { rough: .9 }), spots.length); spots.forEach(([x, z, k], i) => { M.compose(V3(x, y * k, z), q.identity(), V3(s[0] * k, s[1] * k, s[2] * k)); m.setMatrixAt(i, M); m.setColorAt(i, c.set(cols[i % cols.length])); }); m.frustumCulled = false; g.add(m); }
}
function room(g) {   // 室內：三面白牆、紅漆柱，正面打開，像娃娃屋。配合 16×12 公尺的木地板
  const H = 4.4, plaster = toyM(0xf3ead6, { rough: 1, coat: 0 }), red = toyM(0xbb4a30, { rough: .7 }), dark = toyM(0x7e3322, { rough: .7 }), stone = toyM(0xd9d0be, { rough: .9 }), walls = [];
  for (const [w, x, z, turn] of [[16, 0, -6, 0], [12, -8, 0, Math.PI / 2], [12, 8, 0, -Math.PI / 2]]) { const k = new THREE.Group(), p = new THREE.Mesh(new THREE.PlaneGeometry(w, H, w, 4), plaster); p.position.y = H / 2; p.castShadow = p.receiveShadow = true; k.add(p);
    K.put(K.rbox(w, 1, .1, .03, red), 0, .5, .05, k); K.put(K.rbox(w, .09, .17, .03, dark), 0, 1.04, .07, k); K.put(K.rbox(w + .3, .36, .36, .05, dark), 0, H, .1, k);
    for (let i = 0, n = w / 4; i <= n; i++) { const px = -w / 2 + i * 4; K.put(K.cyl(.17, .18, H, red, 24), px, H / 2, .2, k); K.put(K.cyl(.26, .3, .16, stone, 24), px, .08, .2, k); }
    k.position.set(x, 0, z); k.rotation.y = turn; k.facing = V3(Math.sin(turn), 0, Math.cos(turn)); g.add(k); walls.push(k); }
  return camera => { for (const k of walls) k.visible = V3().subVectors(camera.position, k.position).dot(k.facing) > -.1; };   // 鏡頭轉到牆的外面時，把那面牆收起來
}
export function makeBackdrop(kind, base) {
  const group = new THREE.Group(); let pano = null, update = () => {};
  if (kind === 'room') { update = room(group); kind = 'town'; }
  if (kind === 'hills') seeded(77, () => hills(group));
  else if (PANO[kind]) { const [file, aspect, tiles, y0] = PANO[kind], r = kind === 'city' ? 30 : 26, H = TAU * r / tiles / aspect; pano = K.panorama(group, `${base}images/panorama/${file}.jpg`, { r, cz: 0, aspect, tiles, y0: y0 ?? -H * .37 }); }
  return { group, update, reach: pano ? 17 : 34, tint: c => pano?.material.color.set(c), dispose: () => group.traverse(o => { o.geometry?.dispose(); if (o === pano) { o.material.map?.dispose(); o.material.dispose(); } }) };
}

/* ---------- 光線 ---------- */
const { city, court, sunset } = K.LOOKS, LOOK = {
  day: city, soft: { ...court, sunI: 1.9, hemiI: 1.15 },
  sunset: { ...sunset, sunC: 0xffbd88, sunI: 2.5, sunD: [-.8, .5, .5], hemiS: 0xffe2d0, hemiG: 0xa98c7a, hemiI: 1.15, exp: .98 },
  night: { hz: [.05, .1, .29], zn: [.01, .02, .09], cloud: .03, sunC: 0xa9c1ff, sunI: 1.25, sunD: [.45, .72, .48], hemiS: 0x86a4ea, hemiG: 0x46507c, hemiI: 1.05, fog: 0x1c2b52, fogD: .003, exp: 1 },
};
const OPEN = { day: { hz: [.33, .67, 1], zn: [.05, .33, .9], cloud: .55 }, soft: { hz: [.5, .74, .94], zn: [.2, .48, .82], cloud: .7 }, sunset: { hz: [1, .66, .42], zn: [.36, .4, .78], cloud: .75 } };   // 看得到天空時用的天空顏色
const WARM = { day: 0xb89e78, soft: 0xa89684, sunset: 0xb08a70, night: 0x4c5078 };   // 不是草地時，地面反射的顏色
/** 光線＝時間 × 遠景 × 地面 */
export const lookOf = (light, backdrop, ground) => ({ ...LOOK[light], ...(PANO[backdrop] || backdrop === 'room' ? {} : OPEN[light]), ...(['grass', 'road', 'river'].includes(ground) ? {} : { hemiG: WARM[light] }) });
export const PANO_TINT = { day: 0xffffff, soft: 0xf4f6fb, sunset: 0xffc79c, night: 0x34487c };
export function nightSky() {   // 月亮和星星
  const g = new THREE.Group(), n = 900, pos = new Float32Array(n * 3), size = new Float32Array(n);
  seeded(9, () => { for (let i = 0; i < n; i++) { const a = rand(0, TAU), h = Math.pow(rand(0, 1), 1.5) * .98 + .015, k = Math.sqrt(1 - h * h); pos.set([Math.cos(a) * k, h, Math.sin(a) * k], i * 3); size[i] = rand(1.2, 3.4); } });
  // 畫面上緣有景深模糊，所以越靠上緣的星星畫得越大、越淡，不然會散成一圈小點
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('size', new THREE.BufferAttribute(size, 1)); const time = { value: 0 }, scale = { value: 1 };
  const stars = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { time, scale }, vertexShader: 'attribute float size;uniform float time,scale;varying float a;void main(){a=.55+.45*sin(time*(.6+size*.4)+size*40.);vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position*100.,1.);gl_Position=p.xyww;float b=smoothstep(.5,.8,p.y/p.w);a*=1.-.62*b;gl_PointSize=size*scale*(1.+3.*b);}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.96,.85,a*(1.-smoothstep(.12,.5,d)));}' })); stars.frustumCulled = false; g.add(stars);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.canvasTex(256, 256, x => { const r = x.createRadialGradient(128, 128, 44, 128, 128, 126); r.addColorStop(0, 'rgba(255,240,190,.55)'); r.addColorStop(1, 'rgba(255,240,190,0)'); x.fillStyle = r; x.fillRect(0, 0, 256, 256); x.fillStyle = '#fff4cf'; x.beginPath(); x.arc(128, 128, 54, 0, TAU); x.fill(); x.fillStyle = 'rgba(236,212,150,.55)'; for (const [a, b, c] of [[110, 112, 11], [146, 138, 15], [118, 152, 8], [150, 104, 7]]) { x.beginPath(); x.arc(a, b, c, 0, TAU); x.fill(); } }), fog: false, depthWrite: false, toneMapped: false })); moon.scale.setScalar(64); moon.position.set(78, 47, -284); g.add(moon);
  return { group: g, update: (t, ratio) => { time.value = t; scale.value = ratio; } };
}
/* 夜晚會發光的東西：[燈的位置, 亮度, 光暈大小] */
export const LAMPS = { street_lantern: [[0, 2.2, 0], 2.6, 1.9], lantern_stand: [[0, 2.05, 0], 2.4, 1.9], lantern: [[0, .37, 0], 1.3, 1.5], candle: [[0, .5, .05], 1.1, .8], candlestick: [[0, 1.5, 0], 1.9, 1.1], campfire: [[0, .95, 0], 1.7, 1.7], house_1: [[.2, 1.3, 1.5], 1, 1], house_3: [[.2, 1.3, 1.5], 1, 1], house_5: [[.2, 1.3, 1.6], 1, 1] };
export const glowMap = () => K.canvasTex(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(255,${200 - i * 7},${120 - i * 8},${(.75 * (1 - i / 10) ** 2.6).toFixed(3)})`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
