/* toy-scene.js：讀一份場景（scene.json 的內容），畫出整個玩具風 3D 場景。
 *
 *   import { createToyScene } from './kit/toy-scene.js';
 *   const toy = await createToyScene(document.getElementById('scene'), { base: './' });
 *   await toy.load(await (await fetch('scene.json')).json());
 *
 * 頁面要有 importmap（three 0.160.0），見 index.html。 */
import * as K from './toy-scene-kit.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { makeGround, makeBackdrop, nightSky, lookOf, PANO_TINT, LAMPS, glowMap } from './toy-grounds.js';
import { Labels } from './toy-labels.js';
import { cleanScene, indexCatalog, MOVES } from './scene-format.js';
const { THREE, V3 } = K, RAD = Math.PI / 180, SINK = .0045, NEAR = 8;
const PACE = { walk: .6, run: 2.4, gallop: 2.6 };                  // 每秒走幾公尺（目錄裡有寫 speed 的以目錄為準）
const BURY = { log_bridge: -.92 };                                 // 橋墩要埋進地裡，橋頭的階梯才會接到地面
const FLOAT = { boat: -.13, goose: -.24, lotus_pond: 0 };          // 放在水上時會浮著的東西：[離水面的高度]
/* 畫質分級：裝置跟不上時，一級一級往下降。smooth 是邊緣平滑的做法，k 是解析度的倍數 */
const GRADES = [{ smooth: 'fine', bloom: true, k: 1 }, { smooth: 'fast', bloom: true, k: 1 }, { smooth: 'fast', bloom: false, k: 1 }, { smooth: 'fast', bloom: false, k: .8 }, { smooth: 'fast', bloom: false, k: .64 }, { smooth: 'none', bloom: false, k: .5 }];
const WEAK = /SwiftShader|llvmpipe|Basic Render|Mali-[34T]|Adreno \(TM\) [345]|Intel(?!.*(Iris|Arc|Xe)).*Graphics/i;   // 較弱的顯示晶片，一開始就用第 2 級
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function createToyScene(box, { base = './', fallback = [], props = {}, allowFiles = false, steady = false } = {}) {
  /* ---------- 素材目錄：第一個網址讀不到時，改用備用網址 ---------- */
  let catalog; for (const b of [base, ...fallback]) { try { const r = await fetch(b + 'assets.json'); if (!r.ok) throw 0; catalog = await r.json(); base = b; break; } catch { /* 換下一個 */ } }
  if (!catalog) throw new Error('素材目錄讀不到，請檢查網路'); const known = indexCatalog(catalog);

  /* ---------- 畫布、鏡頭、光線 ---------- */
  K.installRollingWorld(SINK, NEAR);                               // 要在建立任何材質之前
  const touch = matchMedia('(pointer: coarse)').matches, R = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, .1, 600);
  let dpr = 1; R.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none'; box.append(R.domElement);
  K.LOOKS.now = lookOf('day', 'hills', 'grass'); const look = K.createLook(R, scene, camera, 'now');
  const chip = (() => { const g = R.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; })(), fxaa = new ShaderPass(FXAAShader); look.composer.insertPass(fxaa, 3); let grade = WEAK.test(chip) ? 2 : 0;
  if (touch) look.sun.shadow.mapSize.set(1024, 1024); Object.assign(look.sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17 }); look.sun.shadow.camera.updateProjectionMatrix();
  const controls = new OrbitControls(camera, R.domElement); Object.assign(controls, { enableDamping: true, dampingFactor: .09, minDistance: 1.6, maxPolarAngle: 1.53, screenSpacePanning: false, autoRotateSpeed: .5 });
  const labels = new Labels(camera), world = new THREE.Group(), marks = new THREE.Group(), stars = nightSky(), lights = Array.from({ length: 6 }, () => new THREE.PointLight(0xffa552, 0, 10, 1.6)), glow = new THREE.SpriteMaterial({ map: glowMap(), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), glows = []; scene.add(world, marks);
  let ground = null, backdrop = null, data = cleanScene({}, known).scene, time = 0, W = 1, H = 1, running = true, handle = { change: [], tap: [] };
  const items = [], emit = (k, ...a) => handle[k].forEach(f => f(...a));

  /* ---------- 模型：同一件只下載一次 ---------- */
  const loader = new GLTFLoader(), cache = new Map(), moods = new Map();
  const fetchModel = d => { const key = d.file || d.id; if (!cache.has(key)) cache.set(key, (async () => { if (props[d.id]) { const g = await props[d.id](K); return { scene: g, animations: [] }; } const g = await loader.loadAsync(d.file ? new URL(d.file, document.baseURI).href : base + known.get(d.id).file); return g; })().then(g => { const names = {}; g.scene.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; for (const m of [o.material].flat()) if (!props[d.id]) m.envMapIntensity = .3; if (o.isSkinnedMesh) names.rig = true; }); g.rig = !!names.rig; g.box = known.get(d.id)?.size ? boxOf(known.get(d.id).size) : new THREE.Box3().setFromObject(g.scene); return g; }).catch(e => { cache.delete(key); throw e; })); return cache.get(key); };
  const boxOf = ([w, h, d]) => new THREE.Box3(V3(-w / 2, 0, -d / 2), V3(w / 2, h, d / 2));
  const moodImage = async k => { if (!moods.has(k)) { const i = new Image(); i.crossOrigin = 'anonymous'; i.src = `${base}images/emotions/${k}.svg`; moods.set(k, i.decode().then(() => i, () => null)); } return moods.get(k); };

  /* ---------- 位置 ---------- */
  const floorAt = (x, z, id) => ground ? id in BURY ? BURY[id] : (id in FLOAT && ground.inWater?.(x, z) ? ground.water + FLOAT[id] : ground.height(x, z)) : 0;
  const sink = depth => SINK * Math.max(depth - NEAR, 0) ** 2, up = V3(0, 1, 0), depthOf = p => -p.clone().applyMatrix4(camera.matrixWorldInverse).z;
  const camUp = () => up.set(0, 1, 0).applyQuaternion(camera.quaternion);
  const shown = p => p.addScaledVector(camUp(), -sink(depthOf(p)));  // 遠處的東西畫出來會比較低，標籤要跟著往下
  function place(it) { const d = it.d; it.root.position.set(d.x, floorAt(d.x, d.z, d.id) + (d.y || 0), d.z); it.root.rotation.y = (d.turn || 0) * RAD; it.root.scale.setScalar(d.size || 1); it.path = null; }
  const topOf = o => { const k = known.get(o.d.id); return k ? (k.top || 0) * (o.d.size || 1) : o.g.box.max.y * (o.d.size || 1); };   // 上面可以放東西的高度，0 表示不行
  const rayDown = new THREE.Raycaster(V3(), V3(0, -1, 0)), AROUND = [[0, 0], [.13, .05], [-.13, -.05], [.05, -.13], [-.05, .13]];
  function down(x, z, skip, n = 5) {   // (x,z) 這一點由下往上有哪些可以站的面。多打幾條射線，才不會剛好穿過木頭的縫
    const out = [floorAt(x, z)]; for (const o of items) { if (o === skip || !o.model || o.g.rig || o.d.to) continue; const top = topOf(o), b = o.g.box, r = (o.d.size || 1) * Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) / 2 + .1; if (!top || Math.hypot(o.d.x - x, o.d.z - z) > r) continue; const grown = o.model.scale.x; o.model.scale.setScalar(1); o.root.updateMatrixWorld(true); const got = [];   // 剛加入的東西還在長大，要用長好的大小來量
      for (const [dx, dz] of AROUND.slice(0, n)) { rayDown.ray.origin.set(x + dx, 40, z + dz); for (const h of rayDown.intersectObject(o.model, true)) if (h.point.y < o.root.position.y + top + .06 && h.face.normal.clone().transformDirection(h.object.matrixWorld).y > .55) got.push(h.point.y); }
      if (grown !== 1) { o.model.scale.setScalar(grown); o.root.updateMatrixWorld(true); }
      for (const y of got.sort((a, b) => b - a)) { const k = out.findIndex(v => Math.abs(v - y) < .16); if (k < 0) out.push(y); else if (!k) out[0] = Math.max(out[0], y); } } return out.sort((a, b) => a - b); }   // 很薄的東西（地毯、棋盤）當成墊高的地面
  function route(it) {   // 來回走：沿路量高度，上橋、上臺階都會跟著走
    const d = it.d, [x1, z1] = d.to, L = Math.hypot(x1 - d.x, z1 - d.z), n = Math.min(80, Math.ceil(L / .25)), ys = []; let y = it.root.position.y; for (let i = 0; i <= n; i++) { const x = d.x + (x1 - d.x) * i / n, z = d.z + (z1 - d.z) * i / n, c = down(x, z, it, 3).map(h => d.id in FLOAT ? floorAt(x, z, d.id) : h).sort((a, b) => Math.abs(a - y) - Math.abs(b - y))[0]; if (Math.abs(c - y) < .75 || !i) y = i ? c : y; ys.push(y); }
    for (let i = 1; i < n; i++) ys[i] = (ys[i - 1] + ys[i] * 2 + ys[i + 1]) / 4; const a = it.clip, sp = (it.g.animations.length && known.get(d.id)?.animations.find(k => k.name === a)?.speed || PACE[a] || PACE.walk) * (d.size || 1); return { L, ys, n, go: L / sp, spin: .55, dir: Math.atan2(x1 - d.x, z1 - d.z) }; }
  function walk(it) {
    const p = it.path ||= route(it), cyc = (p.go + p.spin) * 2, t = (time - it.t0) % cyc, half = t > cyc / 2, u = t % (cyc / 2), k = Math.min(u / p.go, 1), f = half ? 1 - k : k, s = f * p.n, i = Math.min(Math.floor(s), p.n - 1), d = it.d; it.root.position.set(d.x + (d.to[0] - d.x) * f, p.ys[i] + (p.ys[i + 1] - p.ys[i]) * (s - i), d.z + (d.to[1] - d.z) * f);
    const e = u > p.go ? (u - p.go) / p.spin : 0; it.root.rotation.y = p.dir + (half ? Math.PI : 0) + Math.PI * e * e * (3 - 2 * e); }

  /* ---------- 動作 ---------- */
  function act(it, name, fade = .3) { const c = it.g.animations.find(a => a.name === name) || it.g.animations.find(a => a.name === 'idle'); if (!c) { it.clip = null; return; } if (it.clip === c.name && it.action) return; const n = it.mixer.clipAction(c); n.reset().play(); if (it.action && fade) it.action.crossFadeTo(n, fade, false); else n.time = c.duration * ((it.n * .37) % 1); it.action = n; it.clip = c.name; it.path = null; }
  const wanted = d => d.to && !MOVES.includes(d.action) ? 'walk' : d.action || 'idle';
  function parts(it) { const p = known.get(it.d.id)?.parts; if (!p || !it.model) return; for (const n of p.nodes) { const o = it.model.getObjectByName(n.node); if (o) o.rotation[n.axis] = n.deg * (it.d.part || 0) * RAD; } }
  async function tag(it) {   // 名牌和對話框
    const d = it.d, mood = d.mood ? await moodImage(d.mood) : null, quiet = data.bubbles === 'click' && d.say && !it.open && !api.editing; if (!items.includes(it)) return;
    labels.set(it.label, d.name || d.say || mood ? { name: d.name, say: quiet ? '' : d.say, mood, hint: quiet && !d.name && !mood } : null); }

  /* ---------- 加入、修改、移除 ---------- */
  let serial = 0;
  function add(raw, { at = items.length, pop = !still } = {}) {
    const d = cleanScene({ items: [raw] }, known, { allowFiles, extra: Object.keys(props) }).scene.items[0]; if (!d) return null;
    const it = { d, n: ++serial, root: new THREE.Group(), t0: time, open: false }; it.label = labels.add(v => { if (!it.model) return null; const h = (it.top ?? it.g.box.max.y) * (d.size || 1) + .1; return shown(v.copy(it.root.position).setY(it.root.position.y + h)); });
    items.splice(at, 0, it); world.add(it.root); place(it);
    it.ready = fetchModel(d).then(g => { if (!items.includes(it)) return it; it.g = g; it.model = g.rig ? cloneRig(g.scene) : g.scene.clone(true); it.root.add(it.model); if (g.animations.length) { it.mixer = new THREE.AnimationMixer(it.model); act(it, wanted(it.d), 0); it.mixer.update(0); } parts(it); tag(it); it.born = pop ? time : -9; if (pop) it.model.scale.setScalar(.01); settle(); return it; });
    return it;
  }
  /** 修改一件東西。whole 為 true 時，整份換掉；否則只改有寫的欄位（寫 undefined 就是拿掉） */
  function update(it, patch, whole = false) { const d = cleanScene({ items: [whole ? patch : { ...it.d, ...patch }] }, known, { allowFiles, extra: Object.keys(props) }).scene.items[0]; if (!d) return; for (const k of Object.keys(it.d)) delete it.d[k]; Object.assign(it.d, d); if (!d.to) it.t0 = time; place(it); if (it.model) { if (it.mixer) act(it, wanted(d)); parts(it); } tag(it); settle(); }
  function remove(it) { const i = items.indexOf(it); if (i < 0) return; items.splice(i, 1); world.remove(it.root); it.mixer?.stopAllAction(); labels.remove(it.label); settle(); }
  let later; function settle() { clearTimeout(later); later = setTimeout(() => { for (const it of items) { if (it.d.to) it.path = null; } ground?.hideUnder(items.filter(i => i.g && !i.d.to && !['boat', 'goose'].includes(i.d.id)).map(i => { const b = i.g.box, s = i.d.size || 1; return { x: i.d.x, z: i.d.z, turn: (i.d.turn || 0) * RAD, w: (b.max.x - b.min.x) * s * (i.g.rig ? .5 : .92), d: (b.max.z - b.min.z) * s * (i.g.rig ? .5 : .92) }; })); lamps(); emit('change'); }, 60); }

  /* ---------- 地面、遠景、光線 ---------- */
  function setGround(k) { if (ground) { world.remove(ground.group); ground.dispose(); } data.ground = k; ground = makeGround(k); world.add(ground.group); items.forEach(place); if (backdrop) setLight(data.light); settle(); }
  function setBackdrop(k) { if (backdrop) { world.remove(backdrop.group); backdrop.dispose(); } data.backdrop = k; backdrop = makeBackdrop(k, base); world.add(backdrop.group); controls.maxDistance = backdrop.reach; if (ground) setLight(data.light); }
  function setLight(k) { data.light = k; K.LOOKS.now = lookOf(k, data.backdrop, data.ground); look.set('now'); backdrop?.tint(PANO_TINT[k]); if (k === 'night') scene.add(stars.group, ...lights); else scene.remove(stars.group, ...lights); lamps(); }
  function lamps() { while (glows.length) world.remove(glows.pop()); if (data.light !== 'night') return;
    for (const i of items) { const l = i.model && LAMPS[i.d.id]; if (!l) continue; const s = new THREE.Sprite(glow); s.owner = i; s.scale.setScalar(l[2] * (i.d.size || 1)); glows.push(s); world.add(s); }
    const near = items.filter(i => i.model && LAMPS[i.d.id]).map(i => ({ i, r: i.root.position.distanceTo(controls.target) })).sort((a, b) => a.r - b.r); lights.forEach((l, n) => { const o = near[n]?.i; l.intensity = 0; if (!o) return; const [p, k] = LAMPS[o.d.id]; o.root.updateMatrixWorld(true); l.position.set(...p).applyMatrix4(o.root.matrixWorld); l.power1 = l.intensity = 9 * k; }); }

  /* ---------- 鏡頭 ---------- */
  function frame() {   // 沒有指定鏡頭時，自動把所有東西放進畫面
    const b = new THREE.Box3(); for (const i of items) { const s = i.d.size || 1, g = i.g?.box; if (!g) continue; const r = Math.min(Math.hypot(g.max.x, g.max.z) * s, 4); b.expandByPoint(V3(i.d.x - r, 0, i.d.z - r)); b.expandByPoint(V3(i.d.x + r, Math.min(g.max.y * s, 4), i.d.z + r)); } if (b.isEmpty()) return { from: [0, 3.4, 9.5], to: [0, 1, 0] };
    const c = b.getCenter(V3()), s = b.getSize(V3()), d = Math.min(15, Math.max(6, Math.max(s.x * .85, s.y * 1.7) + s.z * .5)); return { from: [c.x + d * .22, 1.2 + d * .3, c.z + d * .92], to: [c.x, Math.min(1.2, c.y), c.z] }; }
  function setCamera(c) { const { from, to } = c || frame(), t = V3(...to), v = V3(...from).sub(t), wide = Math.min(1, W / H / 1.45); v.multiplyScalar(1 / Math.max(.62, wide ** .55)); v.clampLength(1.6, controls.maxDistance); camera.position.copy(t).add(v); controls.target.copy(t); controls.update(); }   // 直式螢幕自動退後一點
  const getCamera = () => { const t = controls.target, v = camera.position.clone().sub(t).multiplyScalar(Math.max(.62, Math.min(1, W / H / 1.45) ** .55)).add(t); return { from: v.toArray().map(n => +n.toFixed(2)), to: t.toArray().map(n => +n.toFixed(2)) }; };
  function resize() { W = Math.max(1, box.clientWidth); H = Math.max(1, box.clientHeight); quality(grade); }
  function quality(n) {   // 換一級畫質。高解析度的螢幕本來就細，不必再做平滑
    grade = Math.min(n, GRADES.length - 1); const { smooth, bloom, k } = GRADES[grade], most = Math.min(devicePixelRatio || 1, touch ? 1.75 : 2, Math.max(1, Math.sqrt((WEAK.test(chip) ? 2.2e6 : 5e6) / (W * H)))); dpr = Math.max(.5, most * k); const samples = smooth === 'fine' && dpr < 1.5 && !touch ? 4 : 0;
    for (const t of [look.composer.renderTarget1, look.composer.renderTarget2]) if (t.samples !== samples) { t.samples = samples; t.dispose(); } fxaa.enabled = smooth !== 'none' && !samples && dpr < 1.7; look.composer.passes[1].enabled = bloom; view(W, H, dpr); }
  function view(w, h, ratio) { R.setPixelRatio(ratio); R.setSize(w, h, false); look.composer.setPixelRatio(ratio); look.resize(w, h); fxaa.uniforms.resolution.value.set(1 / (w * ratio), 1 / (h * ratio)); labels.resize(w, h); const a = w / h; camera.fov = a > 1.45 ? 40 : Math.min(56, 40 * (1.45 / a) ** .42); camera.aspect = a; camera.updateProjectionMatrix(); }

  /* ---------- 每一格 ---------- */
  let labelsOn = true; function draw() { look.render(); if (!labelsOn) return; labels.update(); R.autoClear = false; R.setRenderTarget(null); R.clearDepth(); R.render(labels.scene, camera); R.autoClear = true; }
  let last = 0, beat = false; const spent = [];
  function tick(now) { const raw = (now - last) / 1000; last = now; if (!running) return; const dt = Math.min(raw, .05); time += dt; controls.update(dt);
    for (const it of items) { if (!it.model) continue; if (it.d.to && it.g && !it.hold) walk(it); it.mixer?.update(dt); if (it.born > -9) { const k = Math.min((time - it.born) / .42, 1); it.model.scale.setScalar(k < 1 ? 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2 : 1); if (k === 1) it.born = -9; } }
    ground?.update(time); backdrop?.update(camera); if (data.light === 'night') { stars.update(time, dpr); lights.forEach((l, i) => { if (l.intensity) l.intensity = l.power1 * (1 + .07 * Math.sin(time * 9 + i * 2) + .05 * Math.sin(time * 23 + i)); });
      for (const s of glows) { const [p, , r] = LAMPS[s.owner.d.id], k = s.owner.d.size || 1; shown(s.position.set(...p).applyMatrix4(s.owner.root.matrixWorld)); s.position.addScaledVector(camera.getWorldDirection(V3()), -.45 * k); s.scale.setScalar(r * k * (1 + .05 * Math.sin(time * 7 + s.owner.n * 3))); } }
    const s = look.sun, t = controls.target, dir = K.LOOKS.now.sunD; s.target.position.set(Math.round(t.x), 0, Math.round(t.z)); s.position.set(...dir).normalize().multiplyScalar(60).add(s.target.position); s.target.updateMatrixWorld();
    if (grade > 1) { R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = beat = !beat; } else R.shadowMap.autoUpdate = true;   // 較慢的裝置，影子隔一格更新一次
    draw(); api.tick?.(dt);
    if (!steady && raw < .5 && spent.push(raw) === 24) { const mid = spent.sort((a, b) => a - b)[12]; spent.length = 0; if (mid > .036 && grade < GRADES.length - 1) quality(grade + (mid > .07 ? 2 : 1)); }   // 每秒不到 28 格就降一級
  }

  /* ---------- 點選（遠處的東西畫得比較低，射線要修正） ---------- */
  const rayAt = (cx, cy) => { const r = R.domElement.getBoundingClientRect(), c = new THREE.Raycaster(); c.setFromCamera(new THREE.Vector2((cx - r.left) / r.width * 2 - 1, 1 - (cy - r.top) / r.height * 2), camera); return c; };
  function pick(cx, cy) { camera.updateMatrixWorld(); const c = rayAt(cx, cy), o0 = c.ray.origin.clone(), u = camUp().clone(), inv = new THREE.Matrix4(), hit = V3(); let best = null, near = 1e9;
    for (const it of items) { if (!it.model) continue; it.root.updateMatrixWorld(true); let depth = depthOf(it.root.position), p = null; for (let k = 0; k < 4; k++) { c.ray.origin.copy(o0).addScaledVector(u, sink(depth)); const b = it.g.box.clone().expandByScalar(.06), local = c.ray.clone().applyMatrix4(inv.copy(it.root.matrixWorld).invert()), q = local.intersectBox(b, hit); if (!q) { p = null; break; } const big = b.max.x - b.min.x > 1.7 || b.max.z - b.min.z > 2.3; if (big && !it.g.rig) { const h = c.intersectObject(it.model, true)[0]; p = h ? h.point : null; } else p = q.applyMatrix4(it.root.matrixWorld); if (!p) break; const n = depthOf(p); if (Math.abs(n - depth) < .15) break; depth = n; } if (!p) continue; const m = p.distanceTo(o0) - (it.g.rig ? .3 : 0); if (m < near) { near = m; best = it; } } return best; }
  function groundAt(cx, cy, y = 0) { camera.updateMatrixWorld(); const c = rayAt(cx, cy), o0 = c.ray.origin.clone(), u = camUp().clone(), plane = new THREE.Plane(V3(0, 1, 0), -y), p = V3(); let depth = 10; for (let k = 0; k < 14; k++) { c.ray.origin.copy(o0).addScaledVector(u, sink(depth)); if (!c.ray.intersectPlane(plane, p)) return null; depth += (Math.min(depthOf(p), 45) - depth) * .7; } return p.length() < 60 ? p : null; }
  /** 畫面上這一點指到的位置：桌面、橋面這類可以放東西的面優先，不然就是地面。回傳 { x, z, y }，y 是離地高度 */
  function surfaceAt(cx, cy, skip) { camera.updateMatrixWorld(); const c = rayAt(cx, cy), o0 = c.ray.origin.clone(), u = camUp().clone(), g = groundAt(cx, cy); let best = g, near = g ? g.distanceTo(o0) + .02 : 1e9;
    for (const o of items) { if (o === skip || !o.model || o.g.rig || o.d.to || !topOf(o)) continue; o.root.updateMatrixWorld(true); let depth = depthOf(o.root.position), h = null; for (let k = 0; k < 4; k++) { c.ray.origin.copy(o0).addScaledVector(u, sink(depth)); const local = c.ray.clone().applyMatrix4(new THREE.Matrix4().copy(o.root.matrixWorld).invert()); if (!local.intersectBox(o.g.box, V3())) { h = null; break; } h = c.intersectObject(o.model, true)[0]; if (!h) break; const n = depthOf(h.point); if (Math.abs(n - depth) < .05) break; depth = n; }
      if (!h || h.point.y > o.root.position.y + topOf(o) + .06 || h.face.normal.clone().transformDirection(h.object.matrixWorld).y < .55) continue; const m = h.point.distanceTo(o0); if (m < near) { near = m; best = h.point; } }
    if (!best) return null; const lim = backdrop?.reach > 20 ? 34 : 21, k = Math.min(1, lim / Math.hypot(best.x, best.z)), x = +(best.x * k).toFixed(2), z = +(best.z * k).toFixed(2), id = skip?.d.id; if (best === g || k < 1) return { x, z, y: 0 }; const ys = down(x, z, skip); return { x, z, y: Math.max(0, +(ys.reduce((a, b) => Math.abs(b - best.y) < Math.abs(a - best.y) ? b : a) - floorAt(x, z, id)).toFixed(3)) }; }
  let press = null; const el = R.domElement; el.addEventListener('pointerdown', e => { press = e.isPrimary ? [e.clientX, e.clientY, performance.now()] : null; controls.autoRotate = false; }); el.addEventListener('pointerup', e => { if (!press || !e.isPrimary) return; const [x, y, t] = press; press = null; if (Math.hypot(e.clientX - x, e.clientY - y) < 7 && performance.now() - t < 600) { const it = pick(e.clientX, e.clientY); emit('tap', it, e); if (it && !api.editing && data.bubbles === 'click' && it.d.say) talk(it); } });
  function talk(it, open = !it.open) { for (const o of items) if (o !== it && o.open) { o.open = false; tag(o); if (o.mixer) act(o, wanted(o.d)); } it.open = open; tag(it); if (it.mixer && !it.d.to && (it.clip === 'idle' || it.clip === 'talk') && it.g.animations.some(a => a.name === 'talk')) act(it, open ? 'talk' : wanted(it.d)); }

  /* ---------- 對外的功能 ---------- */
  async function load(raw, { keepCamera = false, onProgress } = {}) {
    const { scene: s, notes } = cleanScene(raw, known, { allowFiles, extra: Object.keys(props) }); while (items.length) remove(items[0]); const g = data.ground, b = data.backdrop; data = s; api.data = s; if (!ground || g !== s.ground) setGround(s.ground); if (!backdrop || b !== s.backdrop) setBackdrop(s.backdrop); setLight(s.light); if (!keepCamera) setCamera(s.camera || { from: [2, 4, 11], to: [0, 1, 0] });
    let done = 0; const all = s.items.map(d => add(d)); s.items = []; onProgress?.(0, all.length); const res = await Promise.allSettled(all.map(i => i.ready.finally(() => onProgress?.(++done, all.length)))); res.forEach((r, i) => { if (r.status === 'rejected') { notes.push(`${known.get(all[i].d.id)?.zh || all[i].d.file || all[i].d.id} 沒有載入成功`); } }); for (const it of items) if (it.d.on) { delete it.d.on; if (!it.model) continue; const y = +(Math.max(...down(it.d.x, it.d.z, it)) - floorAt(it.d.x, it.d.z, it.d.id)).toFixed(3); if (y > .004) it.d.y = y; place(it); }   // on：放到下面的東西上，自動算高度
    if (!s.camera && !keepCamera) setCamera(null); return { notes }; }
  const toJSON = () => { const o = { title: data.title, text: data.text, ground: data.ground, backdrop: data.backdrop, light: data.light }; if (data.music) o.music = data.music; if (data.bubbles) o.bubbles = data.bubbles; if (!o.title) delete o.title; if (!o.text) delete o.text; o.camera = getCamera(); o.items = items.map(i => ({ ...i.d })); return o; };
  function snapshot(w = 1920, h = 1080, type = 'image/png', q) { const hide = marks.visible; marks.visible = false; for (const it of items) if (it.born > -9) { it.model.scale.setScalar(1); it.born = -9; } const g = grade; quality(1); fxaa.enabled = false; R.shadowMap.needsUpdate = true; view(w, h, 2); draw(); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(R.domElement, 0, 0, w, h); marks.visible = hide; quality(g); draw(); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('圖片存不下來')), type, q)); }
  const seen = new IntersectionObserver(e => { running = e.at(-1).isIntersecting && !document.hidden; }), sized = new ResizeObserver(resize), hidden = () => { running = !document.hidden; }; seen.observe(box); sized.observe(box); document.addEventListener('visibilitychange', hidden);
  const api = { data, items, known, catalog, base, camera, controls, scene, marks, look, lights, canvas: el, K, editing: false, load, add, update, remove, setGround, setBackdrop, setLight, setCamera, getCamera, toJSON, snapshot, pick, groundAt, surfaceAt, surfaces: down, floorAt, place, shown, talk, retag: () => items.forEach(tag), showLabels: v => { labelsOn = v; }, on: (k, f) => { handle[k].push(f); return api; }, get time() { return time; }, get size() { return [W, H]; }, get ratio() { return dpr; }, get grade() { return grade; }, quality,
    dispose() { R.setAnimationLoop(null); seen.disconnect(); sized.disconnect(); document.removeEventListener('visibilitychange', hidden); controls.dispose(); R.dispose(); el.remove(); } };
  resize(); R.setAnimationLoop(tick); return api;
}
