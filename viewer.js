// 玩具風素材包的 3D 檢視元件：載入 GLB、播放動作、自動取景。預覽頁和縮圖共用。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export class Stage {
  constructor(canvas, { controls = false, dpr = Math.min(devicePixelRatio || 1, 2) } = {}) {
    const R = this.R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !controls });
    R.setPixelRatio(dpr); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.NoToneMapping;
    const S = this.S = new THREE.Scene(); S.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(R), .04).texture;
    S.add(new THREE.HemisphereLight(0xfffaf0, 0xc9a77c, 1.15));
    this.key = new THREE.DirectionalLight(0xfff0d8, 2.15); this.key.castShadow = true; this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.radius = 5; this.key.shadow.normalBias = .02; S.add(this.key, this.key.target);
    const rim = new THREE.DirectionalLight(0xdfe9ff, .5); rim.position.set(3, 3, -4); S.add(rim);
    this.cam = new THREE.PerspectiveCamera(26, 1, .01, 400); this.loader = new GLTFLoader(); this.clock = new THREE.Clock(); this.yaw = .5; this.pitch = .2;
    if (controls) { this.ctl = new OrbitControls(this.cam, canvas); Object.assign(this.ctl, { enableDamping: true, enablePan: false, autoRotateSpeed: 1.6, maxPolarAngle: 1.62 }); this.ctl.addEventListener('start', () => { this.ctl.autoRotate = false; }); }
  }
  clear() { if (!this.root) return; this.S.remove(this.root, this.base); this.root.traverse(o => { if (o.isMesh) { o.geometry.dispose(); for (const m of [o.material].flat()) { m.map?.dispose(); m.dispose(); } } }); this.root = this.mixer = null; }
  async load(url, { base = true, onProgress } = {}) {
    const g = await this.loader.loadAsync(url, onProgress); this.clear(); this.root = g.scene; this.clips = g.animations; this.S.add(g.scene); this.nodes = {}; let faces = 0;
    g.scene.traverse(o => { if (o.name) this.nodes[o.name] = o; if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; faces += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; for (const m of [o.material].flat()) m.envMapIntensity = .3; });
    this.mixer = new THREE.AnimationMixer(g.scene); this.faces = Math.round(faces); this.act = null; if (this.clips.some(c => c.name === 'idle')) this.pose('idle', .2); const b = this.box = this.bounds(), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), r = Math.hypot(s.x, s.z) / 2, h = Math.max(s.y, r);
    this.base = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.12, r * 1.16, r * .05, 96), new THREE.MeshStandardMaterial({ color: 0xf0e2c4, roughness: 1, envMapIntensity: .2 })); this.base.position.set(c.x, b.min.y - r * .025 - .002, c.z); this.base.receiveShadow = true; this.base.visible = base; this.S.add(this.base);
    this.key.position.set(c.x - h * 1.1, c.y + h * 2.1, c.z + h * 1.7); this.key.target.position.copy(c); const k = Object.assign(this.key.shadow.camera, { left: -r * 1.4 - s.y / 2, right: r * 1.4 + s.y / 2, top: r * 1.4 + s.y / 2, bottom: -r * 1.4 - s.y / 2, near: .01, far: h * 8 }); k.updateProjectionMatrix();
    return this;
  }
  bounds() { const b = new THREE.Box3(), v = new THREE.Vector3(); this.root.updateMatrixWorld(true); this.root.traverse(o => { if (!o.isMesh) return; const n = o.geometry.attributes.position.count, st = o.isSkinnedMesh ? 3 : 1; for (let i = 0; i < n; i += st) b.expandByPoint(o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld)); }); return b; }
  play(name, fade = .25) { const c = this.clips.find(a => a.name === name), n = c && this.mixer.clipAction(c); if (n === this.act) return; if (n) { n.reset().play(); if (this.act && fade) this.act.crossFadeTo(n, fade, false); } else this.act?.fadeOut(fade); this.act = n; }
  pose(name, k = 0) { this.mixer.stopAllAction(); const c = this.clips.find(a => a.name === name); if (c) { const a = this.mixer.clipAction(c); a.reset().play(); a.time = c.duration * k; this.mixer.update(0); } this.root.updateMatrixWorld(true); }
  // 轉動零件：list 是 assets.json 裡的 parts.nodes，k 從 -1 到 1
  turn(list, k) { for (const n of list) this.nodes[n.node].rotation[n.axis] = n.deg * k * Math.PI / 180; }
  resize(w, h) { this.R.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  // 取景：讓整個外框（含底座）剛好放進畫面
  fit({ yaw = this.yaw, pitch = this.pitch, pad = 1.06, box = this.box } = {}) {
    const c = box.getCenter(new THREE.Vector3()), dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), up = new THREE.Vector3().crossVectors(dir, right).normalize(), t = Math.tan(this.cam.fov * Math.PI / 360) / pad;
    const pts = []; for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) pts.push(new THREE.Vector3(x, y, z)); if (this.base?.visible) { const r = this.base.geometry.parameters.radiusBottom, p = this.base.position; for (let i = 0; i < 16; i++) pts.push(new THREE.Vector3(p.x + Math.cos(i * Math.PI / 8) * r, p.y, p.z + Math.sin(i * Math.PI / 8) * r)); }
    const Y = pts.map(p => p.clone().sub(c).dot(up)), mid = (Math.max(...Y) + Math.min(...Y)) / 2; let d = .1; pts.forEach((p, i) => { const q = p.clone().sub(c), z = q.dot(dir); d = Math.max(d, z + Math.abs(q.dot(right)) / (t * this.cam.aspect), z + Math.abs(Y[i] - mid) / t); });
    const at = c.addScaledVector(up, mid); this.cam.position.copy(at).addScaledVector(dir, d); this.cam.near = d / 50; this.cam.far = d * 20; this.cam.updateProjectionMatrix(); this.cam.lookAt(at); if (this.ctl) { this.ctl.target.copy(at); this.ctl.minDistance = d * .3; this.ctl.maxDistance = d * 2; this.ctl.update(); }
  }
  render() { const dt = Math.min(this.clock.getDelta(), .1); this.mixer?.update(dt); this.tick?.(dt); this.ctl?.update(dt); this.R.render(this.S, this.cam); }
}
