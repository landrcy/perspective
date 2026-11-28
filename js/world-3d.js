/* ==========================================================================
   world-3d.js — Perspective Realistic PBR 3D World Engine (Acts II, III, IV, V)
   Features:
     - Three.js PMREMGenerator + RoomEnvironment for true PBR specular reflections
     - Procedural high-res albedo + bump maps (clapboard, shingles, wood grain,
       asphalt aggregate, rugged alpine gravel, terrazzo tile, woven cotton)
     - Photorealistic 360° alpine mountain & cloud-sea panorama (Act III)
     - Zero-cut live transitions across all 5 acts!
   ========================================================================== */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { playSfx, playFootstep } from './sfx.js';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }

/* ==========================================================================
   High-Res Procedural PBR Texture & Bump Map Generators
   ========================================================================== */
function makeAsphaltTextures() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2d3035';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle darker tire-track wear bands
  ctx.fillStyle = 'rgba(18, 20, 24, 0.28)';
  ctx.fillRect(108, 0, 74, 512);
  ctx.fillRect(330, 0, 74, 512);

  // Fine mineral aggregate noise
  for (let i = 0; i < 26000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 34 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Subtle weathered road cracks
  ctx.strokeStyle = 'rgba(16, 17, 20, 0.45)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    let cx = Math.random() * 512, cy = Math.random() * 512;
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (Math.random() - 0.5) * 44;
      cy += Math.random() * 36;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  // Warm weathered dashed road stripe
  ctx.fillStyle = 'rgba(218, 195, 138, 0.72)';
  ctx.fillRect(250, 28, 12, 185);
  ctx.fillRect(250, 286, 12, 185);

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 24);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bump = new THREE.CanvasTexture(c);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(1, 24);
  return { map, bump };
}

function makeClapboardTexture(baseHex = '#ede6d8') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.11)';
    ctx.fillRect(0, y + 14, 256, 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeShingleTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3e3d3b';
  ctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 16; row++) {
    const y = row * 16;
    const off = (row % 2) * 16;
    for (let x = -16; x < 256; x += 32) {
      const shade = 52 + ((row * 13 + x * 7) % 18);
      ctx.fillStyle = `rgb(${shade},${shade - 1},${shade - 2})`;
      ctx.fillRect(x + off + 1, y + 1, 30, 14);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWoodGrainTexture(baseA = '#63432c', baseB = '#4e331f') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseA;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = baseB;
  for (let y = 0; y < 256; y += 3) {
    ctx.globalAlpha = 0.22 + Math.random() * 0.25;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + Math.sin(y * 0.08) * 4, 170, y - Math.cos(y * 0.06) * 4, 256, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGravelTextures() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#474542';
  ctx.fillRect(0, 0, 512, 512);

  // Layered mineral scree, granite chips & pebbles
  for (let i = 0; i < 32000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 3.8;
    const base = 44 + Math.floor(Math.random() * 76);
    const warm = Math.floor(Math.random() * 14);
    ctx.fillStyle = `rgb(${base + warm},${base + Math.floor(warm * 0.65)},${base})`;
    ctx.fillRect(x, y, r, r * (0.65 + Math.random() * 0.5));
  }
  // Darker crevice shadows for sharp bump relief
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = 'rgba(18, 17, 16, 0.42)';
    ctx.fillRect(x, y, 4 + Math.random() * 11, 2 + Math.random() * 6);
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 9);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bump = new THREE.CanvasTexture(c);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(9, 9);
  return { map, bump };
}

function makeLabTileTextures() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#eaeef2';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 7000; i++) {
    const v = 204 + Math.floor(Math.random() * 40);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  ctx.strokeStyle = 'rgba(148, 158, 172, 0.55)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= 512; p += 128) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 7);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bump = new THREE.CanvasTexture(c);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(6, 7);
  return { map, bump };
}

function makeCottonBumpTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d8d8d8';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(180,180,180,0.45)';
  for (let i = 0; i < 256; i += 3) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 8);
  return tex;
}

function makeElectronSurfaceTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#96f2ff');
  grad.addColorStop(0.45, '#2b90d9');
  grad.addColorStop(1, '#0e3468');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Glowing luminous electric plasma lines
  for (let y = 10; y < 256; y += 16) {
    ctx.strokeStyle = y % 32 === 0 ? 'rgba(225, 252, 255, 0.55)' : 'rgba(140, 230, 255, 0.28)';
    ctx.lineWidth = y % 32 === 0 ? 2.4 : 1.3;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 12) {
      const wy = y + Math.sin(x * 0.04 + y * 0.3) * 6 + Math.cos(x * 0.09) * 2;
      if (x === 0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRadialGlowTexture(inner = 'rgba(255,220,150,1)', mid = 'rgba(255,150,60,0.35)') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
  g.addColorStop(0, inner);
  g.addColorStop(0.32, mid);
  g.addColorStop(0.7, 'rgba(255,130,40,0.06)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLabMonitorTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 320;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0c1622';
  ctx.fillRect(0, 0, 512, 320);

  // Subtle oscilloscope & orbital telemetry UI
  ctx.strokeStyle = 'rgba(90, 210, 255, 0.22)';
  ctx.lineWidth = 1;
  for (let x = 24; x < 488; x += 32) {
    ctx.beginPath(); ctx.moveTo(x, 24); ctx.lineTo(x, 296); ctx.stroke();
  }
  for (let y = 24; y < 296; y += 32) {
    ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(488, y); ctx.stroke();
  }
  ctx.save();
  ctx.translate(180, 165);
  ctx.strokeStyle = '#6ce2ff';
  ctx.lineWidth = 2;
  for (const ang of [0, Math.PI / 3, -Math.PI / 3]) {
    ctx.save(); ctx.rotate(ang);
    ctx.beginPath(); ctx.ellipse(0, 0, 92, 32, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#ffaa44';
  ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#8ce4ff';
  ctx.font = '14px monospace';
  ctx.fillText('OPTICAL MAGNIFICATION: 10,000,000x', 28, 42);
  ctx.fillText('ELECTRON SHELL: STABLE', 310, 118);
  ctx.fillText('SPECIMEN: ATOMIC CORE', 310, 144);
  ctx.fillText('LENS PRESSURE: NOMINAL', 310, 170);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGoldenSkyDome(topHex = '#7fa7d0', midHex = '#d5dfe8', horizonHex = '#f5dec2') {
  const geo = new THREE.SphereGeometry(260, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(topHex) },
      uMid: { value: new THREE.Color(midHex) },
      uHor: { value: new THREE.Color(horizonHex) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHor;
      varying vec3 vPos;
      void main() {
        float h = normalize(vPos).y;
        vec3 col = mix(uHor, uMid, smoothstep(-0.04, 0.24, h));
        col = mix(col, uTop, smoothstep(0.22, 0.78, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

/* ==========================================================================
   Main World3D Class
   ========================================================================== */
export class World3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Real Physically-Based Environment Lighting (gives chrome, glass, tiles & goggles realistic reflections!)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.05, 520);
    this.raycaster = new THREE.Raycaster();
    this.texLoader = new THREE.TextureLoader();

    this.activeDim = null;
    this.scene = null;
    this.interactables = [];
    this.time = 0;

    // Player state
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.eyeHeight = 1.68;
    this.bobPhase = 0;
    this.stepTimer = 0;
    this.bounds = { minX: -10, maxX: 10, minZ: -10, maxZ: 10 };
    this.surface = 'street';

    // Act-specific state
    this.photoPicked = false;
    this.hasParachute = false;
    this.hasGoggles = false;
    this.hasLabCoat = false;

    this.camAnim = null;
    this.atomState = null;

    const asphalt = makeAsphaltTextures();
    const gravel = makeGravelTextures();
    const labTile = makeLabTileTextures();

    this.textures = {
      asphaltMap: asphalt.map,
      asphaltBump: asphalt.bump,
      gravelMap: gravel.map,
      gravelBump: gravel.bump,
      labTileMap: labTile.map,
      labTileBump: labTile.bump,
      shingles: makeShingleTexture(),
      woodWalnut: makeWoodGrainTexture('#5a3b25', '#3d2515'),
      woodPorch: makeWoodGrainTexture('#a58b6b', '#7f6649'),
      cottonBump: makeCottonBumpTexture(),
      electron: makeElectronSurfaceTexture(),
      labMonitor: makeLabMonitorTexture(),
      glowWarm: makeRadialGlowTexture('rgba(255,226,162,1)', 'rgba(255,152,62,0.42)'),
      glowCyan: makeRadialGlowTexture('rgba(195,248,255,1)', 'rgba(64,205,255,0.42)'),
      mountainPhoto: this.texLoader.load('assets/mountaintop_photo.jpg'),
      mountainHorizon: this.texLoader.load('assets/mountain_horizon.jpg'),
      blueprintSheet: (() => {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 340;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#11325e';
        ctx.fillRect(0, 0, 512, 340);
        ctx.strokeStyle = 'rgba(205, 232, 255, 0.22)';
        for (let x = 0; x < 512; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 340); ctx.stroke(); }
        for (let y = 0; y < 340; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke(); }
        ctx.strokeStyle = 'rgba(240, 248, 255, 0.92)';
        ctx.lineWidth = 4;
        ctx.strokeRect(42, 46, 428, 248);
        ctx.beginPath(); ctx.moveTo(256, 46); ctx.lineTo(256, 198); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(256, 242); ctx.lineTo(256, 294); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(350, 114); ctx.lineTo(350, 294); ctx.stroke();
        ctx.fillStyle = '#e8c783';
        ctx.fillRect(252, 198, 8, 44);
        ctx.fillStyle = 'rgba(235, 245, 255, 0.72)';
        ctx.font = '13px monospace';
        ctx.fillText('SHEET 03 — RESIDENCE PLAN', 48, 34);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
      })(),
    };
    this.textures.mountainPhoto.colorSpace = THREE.SRGBColorSpace;
    this.textures.mountainHorizon.colorSpace = THREE.SRGBColorSpace;
    this.textures.mountainHorizon.wrapS = THREE.RepeatWrapping;

    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  rotateLook(dx, dy) {
    if (this.camAnim && this.camAnim.lockLook) return;
    if (this.activeDim === 'atom' && this.atomState && this.atomState.phase !== 'landed') return;
    const sens = 0.0023;
    this.yaw -= dx * sens;
    this.pitch = clamp(this.pitch - dy * sens, -1.32, 1.32);
  }

  enterDimension(dimKey, opts = {}) {
    this.activeDim = dimKey;
    this.interactables = [];
    this.camAnim = null;
    this.atomState = null;
    this.vel.set(0, 0, 0);
    this.camera.fov = 62;
    this.camera.updateProjectionMatrix();

    if (dimKey === 'street') {
      this.buildStreetScene(opts);
    } else if (dimKey === 'mountain') {
      this.buildMountainScene();
    } else if (dimKey === 'lab') {
      this.buildLabScene(opts);
    } else if (dimKey === 'atom') {
      this.buildAtomScene(opts);
    }
  }

  /** Renders current 3D scene passively (used when live 3D Street is seen through the open 2D pixel doorway!) */
  renderPreview() {
    if (!this.scene) return;
    this.camera.position.copy(this.pos);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    this.renderer.render(this.scene, this.camera);
  }

  /** Helper: Realistic multi-paned architectural house window with warm lit interior */
  createDetailedWindow(w, h) {
    const g = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({ color: '#f6f3ec', roughness: 0.55 });
    const shutterMat = new THREE.MeshStandardMaterial({ color: '#39464d', roughness: 0.72 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#ffdca6',
      emissive: '#e8b670',
      emissiveIntensity: 0.25,
      roughness: 0.12,
      metalness: 0.1,
      clearcoat: 1.0,
    });
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat);
    g.add(pane);

    // Outer frame + center mullions
    const bars = [
      [w + 0.12, 0.07, 0, h / 2],
      [w + 0.12, 0.09, 0, -h / 2],
      [0.07, h, -w / 2, 0],
      [0.07, h, w / 2, 0],
      [w, 0.04, 0, 0],
      [0.04, h, 0, 0],
    ];
    for (const [bw, bh, bx, by] of bars) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.06), frameMat);
      m.position.set(bx, by, 0.02);
      g.add(m);
    }
    // Flanking shutters
    for (const side of [-1, 1]) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, h + 0.04, 0.04), shutterMat);
      sh.position.set(side * (w * 0.5 + w * 0.2), 0, 0.01);
      g.add(sh);
    }
    return g;
  }

  /** Helper: Organic multi-cluster realistic tree */
  createRealisticTree(seed) {
    const g = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ map: this.textures.woodWalnut, roughness: 0.92 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.24, 2.6, 10), trunkMat);
    trunk.position.y = 1.3;
    trunk.castShadow = true;
    g.add(trunk);

    const greens = ['#4b6642', '#58744c', '#3f5737', '#627d52'];
    const clusters = [
      [0, 3.4, 0, 1.45],
      [-0.75, 2.95, 0.45, 1.05],
      [0.72, 3.05, -0.38, 1.1],
      [0.25, 3.95, 0.35, 0.95],
      [-0.45, 3.65, -0.55, 0.9],
    ];
    clusters.forEach(([cx, cy, cz, r], i) => {
      const mat = new THREE.MeshStandardMaterial({
        color: greens[(seed + i) % greens.length],
        roughness: 0.9,
      });
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 2), mat);
      leaf.position.set(cx, cy, cz);
      leaf.scale.set(1.08, 0.86, 1.04);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      g.add(leaf);
    });
    return g;
  }

  /* ========================================================================
     ACT II: THE STREET — Realistic Golden-Hour House -> Open Street -> Table & Photo
     ======================================================================== */
  buildStreetScene({ fromHouse = false } = {}) {
    this.photoPicked = false;
    this.surface = 'street';
    const scene = new THREE.Scene();
    scene.environment = this.envTex;
    scene.environmentIntensity = 0.52;
    scene.fog = new THREE.FogExp2('#e4dfd5', 0.0095);
    scene.add(makeGoldenSkyDome('#6d97c4', '#cedbe5', '#f3dec2'));

    // Warm golden-hour directional sunlight + sky/ground fill
    const hemi = new THREE.HemisphereLight('#dce9f7', '#786e60', 0.85);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#ffedd0', 2.35);
    sun.position.set(34, 28, -26);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 140;
    const sc = 42;
    sun.shadow.camera.left = -sc; sun.shadow.camera.right = sc;
    sun.shadow.camera.top = sc; sun.shadow.camera.bottom = -sc;
    sun.shadow.bias = -0.0004;
    scene.add(sun);

    // 1. Realistic Asphalt Street with aggregate bump & subtle sheen
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.asphaltMap,
      bumpMap: this.textures.asphaltBump,
      bumpScale: 0.025,
      roughness: 0.78,
      metalness: 0.08,
    });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(11, 220), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -95);
    road.receiveShadow = true;
    scene.add(road);

    const concreteMat = new THREE.MeshStandardMaterial({ color: '#cac4b9', roughness: 0.88 });
    const grassMat = new THREE.MeshStandardMaterial({ color: '#697a54', roughness: 0.95 });
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 220), concreteMat);
      curb.position.set(side * 5.64, 0.08, -95);
      curb.receiveShadow = true;
      scene.add(curb);

      const walk = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.13, 220), concreteMat);
      walk.position.set(side * 7.05, 0.065, -95);
      walk.receiveShadow = true;
      scene.add(walk);

      const lawn = new THREE.Mesh(new THREE.PlaneGeometry(54, 220), grassMat);
      lawn.rotation.x = -Math.PI / 2;
      lawn.position.set(side * 35.3, 0.02, -95);
      lawn.receiveShadow = true;
      scene.add(lawn);
    }

    // 2. YOUR REAL 3D HOUSE directly behind you (clapboard siding, shingled roof, real front porch & door)
    const houseGroup = new THREE.Group();
    const yourSiding = new THREE.MeshStandardMaterial({ map: makeClapboardTexture('#eee7d8'), roughness: 0.82 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#faf7f1', roughness: 0.65 });
    const roofMat = new THREE.MeshStandardMaterial({ map: this.textures.shingles, roughness: 0.85 });
    const woodDoorMat = new THREE.MeshStandardMaterial({ map: this.textures.woodWalnut, roughness: 0.62 });
    const porchWoodMat = new THREE.MeshStandardMaterial({ map: this.textures.woodPorch, roughness: 0.78 });

    const houseBody = new THREE.Mesh(new THREE.BoxGeometry(11.6, 5.6, 7.4), yourSiding);
    houseBody.position.set(0, 2.8, 9.8);
    houseBody.castShadow = true;
    houseBody.receiveShadow = true;
    houseGroup.add(houseBody);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(9.2, 3.0, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, 7.05, 9.8);
    roof.castShadow = true;
    houseGroup.add(roof);

    // Front Porch deck, steps, columns & railings
    const porch = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.36, 3.4), porchWoodMat);
    porch.position.set(0, 0.18, 4.5);
    porch.receiveShadow = true;
    houseGroup.add(porch);

    const step1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.56), porchWoodMat);
    step1.position.set(0, 0.09, 2.6);
    step1.receiveShadow = true;
    houseGroup.add(step1);

    const overhang = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.24, 3.6), trimMat);
    overhang.position.set(0, 3.6, 4.5);
    overhang.castShadow = true;
    houseGroup.add(overhang);

    for (const px of [-3.2, -1.35, 1.35, 3.2]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.25, 0.18), trimMat);
      col.position.set(px, 1.98, 3.05);
      col.castShadow = true;
      houseGroup.add(col);
    }

    // Open front doorway behind you
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.56, 2.58, 0.2), trimMat);
    doorFrame.position.set(0, 1.64, 6.1);
    houseGroup.add(doorFrame);

    const warmInterior = new THREE.Mesh(
      new THREE.PlaneGeometry(1.34, 2.40),
      new THREE.MeshBasicMaterial({ color: '#f7e6bf' })
    );
    warmInterior.position.set(0, 1.58, 6.01);
    warmInterior.rotation.y = Math.PI;
    houseGroup.add(warmInterior);

    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.26, 2.38, 0.08), woodDoorMat);
    doorLeaf.position.set(0.68, 1.58, 5.42);
    doorLeaf.rotation.y = 0.82;
    doorLeaf.castShadow = true;
    houseGroup.add(doorLeaf);

    // Windows on your house facade
    for (const wx of [-3.6, 3.6]) {
      const win = this.createDetailedWindow(1.35, 1.55);
      win.position.set(wx, 2.15, 6.06);
      win.rotation.y = Math.PI;
      houseGroup.add(win);
    }

    const walkway = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 5.2), concreteMat);
    walkway.rotation.x = -Math.PI / 2;
    walkway.position.set(0, 0.03, 0.1);
    walkway.receiveShadow = true;
    houseGroup.add(walkway);

    scene.add(houseGroup);

    // 3. Detailed Architectural Neighborhood Lining the Long Open Street
    const sidingPalettes = ['#e8e1d3', '#dde2e5', '#e6dbd0', '#dfe2da'];
    const sidingMats = sidingPalettes.map((hex) => new THREE.MeshStandardMaterial({
      map: makeClapboardTexture(hex),
      roughness: 0.84,
    }));
    const poleMat = new THREE.MeshStandardMaterial({ color: '#2b3036', roughness: 0.35, metalness: 0.82 });
    const brickMat = new THREE.MeshStandardMaterial({ color: '#7d4b3d', roughness: 0.9 });

    for (let idx = 0, z = -12; z >= -145; z -= 22, idx++) {
      for (const side of [-1, 1]) {
        const hW = 8.4 + ((idx * 3 + (side > 0 ? 1 : 0)) % 3) * 1.1;
        const hH = 5.2 + ((idx * 2) % 3) * 0.7;
        const hD = 8.8;
        const hx = side * 15.8;

        const hg = new THREE.Group();
        hg.position.set(hx, 0, z);

        const body = new THREE.Mesh(new THREE.BoxGeometry(hW, hH, hD), sidingMats[(idx + (side > 0 ? 1 : 0)) % sidingMats.length]);
        body.position.y = hH / 2;
        body.castShadow = true;
        body.receiveShadow = true;
        hg.add(body);

        const hRoof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(hW, hD) * 0.76, 2.6, 4), roofMat);
        hRoof.rotation.y = Math.PI / 4;
        hRoof.position.y = hH + 1.3;
        hRoof.castShadow = true;
        hg.add(hRoof);

        // Chimney
        const chim = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.2, 0.8), brickMat);
        chim.position.set(side * 1.4, hH + 1.4, -1.6);
        hg.add(chim);

        // Street-facing detailed windows + front door
        const faceX = -side * (hW / 2 + 0.03);
        const faceRotY = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        for (const wz of [-2.4, 2.4]) {
          const w1 = this.createDetailedWindow(1.15, 1.35);
          w1.position.set(faceX, 2.2, wz);
          w1.rotation.y = faceRotY;
          hg.add(w1);
        }
        const fDoor = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.25, 1.1), woodDoorMat);
        fDoor.position.set(faceX, 1.15, 0);
        hg.add(fDoor);

        scene.add(hg);

        // Detailed Streetlamp with warm volumetric halo sprite
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.095, 5.4, 10), poleMat);
        pole.position.set(side * 6.05, 2.7, z + 6);
        pole.castShadow = true;
        scene.add(pole);

        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.06), poleMat);
        arm.position.set(side * 5.45, 5.32, z + 6);
        scene.add(arm);

        const globe = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 12, 12),
          new THREE.MeshBasicMaterial({ color: '#fff4d6' })
        );
        globe.position.set(side * 4.86, 5.22, z + 6);
        scene.add(globe);

        const halo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.textures.glowWarm,
            transparent: true,
            opacity: 0.42,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        halo.scale.set(2.2, 2.2, 1);
        halo.position.copy(globe.position);
        scene.add(halo);

        // Organic Multi-Cluster Tree
        const tree = this.createRealisticTree(idx * 3 + (side > 0 ? 1 : 0));
        tree.position.set(side * 9.8, 0, z - 5);
        scene.add(tree);
      }
    }

    // 4. LONE FINELY-CRAFTED WALNUT TABLE in the middle of the street (z = -22)
    const tableGroup = new THREE.Group();
    tableGroup.position.set(0, 0, -22);
    const walnutMat = new THREE.MeshStandardMaterial({
      map: this.textures.woodWalnut,
      roughness: 0.44,
      metalness: 0.06,
    });

    const top = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.065, 1.08), walnutMat);
    top.position.y = 0.85;
    top.castShadow = true;
    top.receiveShadow = true;
    tableGroup.add(top);

    // Table apron rails under tabletop
    const apron = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.09, 0.90), walnutMat);
    apron.position.y = 0.78;
    tableGroup.add(apron);

    for (const lx of [-0.68, 0.68]) {
      for (const lz of [-0.42, 0.42]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.024, 0.84, 10), walnutMat);
        leg.position.set(lx, 0.42, lz);
        leg.castShadow = true;
        tableGroup.add(leg);
      }
    }

    // 5. THE LONE ARCHITECTURAL BLUEPRINT resting on the table
    const blueprintGroup = new THREE.Group();
    blueprintGroup.position.set(0, 0.888, 0.02);
    blueprintGroup.rotation.y = 0.08;

    const bpBacking = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.008, 0.38),
      new THREE.MeshStandardMaterial({ color: '#eaf2fa', roughness: 0.55 })
    );
    bpBacking.castShadow = true;
    blueprintGroup.add(bpBacking);

    const bpSheet = new THREE.Mesh(
      new THREE.PlaneGeometry(0.54, 0.34),
      new THREE.MeshStandardMaterial({
        map: this.textures.blueprintSheet,
        bumpMap: this.textures.cottonBump,
        bumpScale: 0.015,
        roughness: 0.72,
      })
    );
    bpSheet.rotation.x = -Math.PI / 2;
    bpSheet.position.y = 0.005;
    blueprintGroup.add(bpSheet);

    const bpHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.34, 0.56),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    bpHit.position.y = 0.12;
    blueprintGroup.add(bpHit);

    tableGroup.add(blueprintGroup);
    scene.add(tableGroup);

    this.interactables.push({
      mesh: bpHit,
      maxDist: 3.9,
      getPrompt: () => (this.photoPicked ? null : '[E] Pull Up Blueprint'),
      onInteract: (cb) => {
        if (this.photoPicked) return;
        this.photoPicked = true;
        blueprintGroup.visible = false;
        playSfx('paperPickup', { volume: 0.68 });
        cb.onPickBlueprint();
      },
    });

    this.scene = scene;
    this.bounds = { minX: -5.0, maxX: 5.0, minZ: -64, maxZ: 5.1 };
    this.eyeHeight = 1.68;
    this.yaw = 0;
    this.pitch = -0.04;

    if (fromHouse) {
      this.pos.set(0, this.eyeHeight, 5.2);
      this.camAnim = {
        t: 0,
        dur: 1.55,
        lockLook: true,
        fromPos: new THREE.Vector3(0, this.eyeHeight, 5.2),
        toPos: new THREE.Vector3(0, this.eyeHeight, 2.7),
        fromYaw: 0, toYaw: 0,
        fromPitch: -0.02, toPitch: -0.04,
      };
    } else {
      this.pos.set(0, this.eyeHeight, 2.7);
    }
  }

  /* ========================================================================
     ACT III: THE MOUNTAINTOP — Photorealistic 360° Alpine Panorama + Rough Gravel Summit
     ======================================================================== */
  buildMountainScene() {
    this.hasParachute = false;
    this.hasGoggles = false;
    this.surface = 'gravel';

    const scene = new THREE.Scene();
    scene.environment = this.envTex;
    scene.environmentIntensity = 0.62;
    scene.fog = new THREE.FogExp2('#d5e2ee', 0.0022);

    // Crisp alpine sky dome + Photorealistic 360° Alpine Mountain & Cloud-Sea Panorama!
    scene.add(makeGoldenSkyDome('#6e9bc4', '#b4cde4', '#f2e4ce'));

    const panoGeo = new THREE.CylinderGeometry(210, 210, 235, 64, 1, true);
    const panoMat = new THREE.MeshBasicMaterial({
      map: this.textures.mountainHorizon,
      side: THREE.BackSide,
      fog: false,
    });
    const pano = new THREE.Mesh(panoGeo, panoMat);
    pano.position.set(0, 42, 0);
    pano.rotation.y = Math.PI * 0.5;
    scene.add(pano);

    // Crisp alpine golden sunlight
    const hemi = new THREE.HemisphereLight('#d9ecff', '#58524a', 0.92);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff0cf', 2.5);
    sun.position.set(48, 36, -28);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 120;
    const sc = 26;
    sun.shadow.camera.left = -sc; sun.shadow.camera.right = sc;
    sun.shadow.camera.top = sc; sun.shadow.camera.bottom = -sc;
    sun.shadow.bias = -0.0004;
    scene.add(sun);

    // 1. High-Resolution Bump-Mapped Rough Gravelly Mountaintop Summit
    const summitGeo = new THREE.PlaneGeometry(34, 34, 96, 96);
    summitGeo.rotateX(-Math.PI / 2);
    const posAttr = summitGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const dist = Math.hypot(x * 0.95, (z + 2) * 0.9);
      let y = 0;
      if (z < -12.4) {
        const drop = -12.4 - z;
        y = -(drop * drop * 0.62 + drop * 1.6);
      } else if (dist > 10.6) {
        const edge = dist - 10.6;
        y = -(edge * edge * 0.28);
      }
      const roughness = Math.min(1, dist / 9);
      const noise =
        Math.sin(x * 0.65) * Math.cos(z * 0.72) * (0.14 + roughness * 0.42) +
        Math.sin(x * 2.3 + z * 2.5) * 0.055 +
        Math.cos(x * 4.8 - z * 4.1) * 0.025;
      posAttr.setY(i, y + noise);
    }
    summitGeo.computeVertexNormals();

    const gravelMat = new THREE.MeshStandardMaterial({
      map: this.textures.gravelMap,
      bumpMap: this.textures.gravelBump,
      bumpScale: 0.18,
      roughness: 0.94,
      metalness: 0.04,
    });
    const summit = new THREE.Mesh(summitGeo, gravelMat);
    summit.receiveShadow = true;
    summit.castShadow = true;
    scene.add(summit);

    // Lower sheer rocky cliff wall dropping away beneath the summit
    const cliffSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(13.2, 34, 42, 28, 6, true),
      new THREE.MeshStandardMaterial({
        map: this.textures.gravelMap,
        bumpMap: this.textures.gravelBump,
        bumpScale: 0.25,
        color: '#6e6a64',
        roughness: 0.95,
      })
    );
    cliffSkirt.position.set(0, -23.5, -1);
    scene.add(cliffSkirt);

    // 2. Weathered Alpine Granite Boulders, Scree & Stone Trail Cairn
    const rockMat = new THREE.MeshStandardMaterial({
      map: this.textures.gravelMap,
      bumpMap: this.textures.gravelBump,
      bumpScale: 0.14,
      color: '#7a7772',
      roughness: 0.92,
    });
    const boulderCoords = [
      [-5.2, -3.5, 1.3], [6.0, -4.8, 1.45], [-4.4, -10.2, 1.05],
      [4.9, -9.8, 1.2], [-7.5, 2.0, 1.75], [7.2, 1.5, 1.55],
      [-2.8, -11.9, 0.72], [3.6, -11.6, 0.85], [-6.2, -7.2, 1.1],
    ];
    for (const [bx, bz, s] of boulderCoords) {
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 2), rockMat);
      b.scale.set(1.18, 0.62, 0.94);
      b.position.set(bx, s * 0.22, bz);
      b.rotation.set(bx, bz, bx * 0.5);
      b.castShadow = true;
      b.receiveShadow = true;
      scene.add(b);
    }

    // Scattered scree pebbles & dry alpine grass tufts
    const tuftMat = new THREE.MeshStandardMaterial({ color: '#7a7452', roughness: 0.95 });
    for (let i = 0; i < 85; i++) {
      const rx = (Math.random() - 0.5) * 18;
      const rz = -12 + Math.random() * 19;
      if (Math.abs(rx) < 1.8 && rz > -10 && rz < 4) continue;
      if (i % 5 === 0) {
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 5), tuftMat);
        tuft.position.set(rx, 0.10, rz);
        tuft.rotation.z = (Math.random() - 0.5) * 0.3;
        scene.add(tuft);
      } else {
        const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09 + Math.random() * 0.13, 1), rockMat);
        st.scale.set(1.25, 0.52, 1.0);
        st.position.set(rx, 0.04, rz);
        st.rotation.y = Math.random() * 6;
        scene.add(st);
      }
    }

    // Stacked Alpine Stone Cairn
    for (let i = 0; i < 5; i++) {
      const r = 0.50 - i * 0.08;
      const st = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.86, r, 0.21, 9), rockMat);
      st.position.set(-3.4, 0.12 + i * 0.20, -7.8);
      st.rotation.y = i * 0.9;
      st.castShadow = true;
      scene.add(st);
    }

    // 3. FLAT CLIFF-EDGE BOULDER WITH REALISTIC PARACHUTE PACK & FLIGHT GOGGLES
    const gearBoulder = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.68, 0.72, 14), rockMat);
    gearBoulder.position.set(1.45, 0.28, -11.2);
    gearBoulder.castShadow = true;
    gearBoulder.receiveShadow = true;
    scene.add(gearBoulder);

    // 3a. Parachute Pack (Pick up FIRST!)
    const parachuteGroup = new THREE.Group();
    parachuteGroup.position.set(1.12, 0.65, -11.15);
    parachuteGroup.rotation.y = -0.35;

    const packCanvasMat = new THREE.MeshStandardMaterial({
      color: '#ba7e3d',
      bumpMap: this.textures.cottonBump,
      bumpScale: 0.03,
      roughness: 0.82,
    });
    const strapMat = new THREE.MeshStandardMaterial({ color: '#24272b', roughness: 0.72 });
    const buckleMat = new THREE.MeshStandardMaterial({ color: '#d8c89c', roughness: 0.22, metalness: 0.92 });

    const packMain = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.62), packCanvasMat);
    packMain.position.y = 0.12;
    packMain.castShadow = true;
    parachuteGroup.add(packMain);

    const packTop = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.09, 0.52), packCanvasMat);
    packTop.position.y = 0.26;
    parachuteGroup.add(packTop);

    for (const sx of [-0.15, 0.15]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.65), strapMat);
      strap.position.set(sx, 0.13, 0);
      parachuteGroup.add(strap);
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.06), buckleMat);
      buckle.position.set(sx, 0.27, 0.18);
      parachuteGroup.add(buckle);
    }
    const ripcord = new THREE.Mesh(
      new THREE.TorusGeometry(0.045, 0.012, 8, 16),
      new THREE.MeshStandardMaterial({ color: '#d94c38', roughness: 0.35, metalness: 0.4 })
    );
    ripcord.position.set(0.24, 0.22, 0.12);
    ripcord.rotation.y = Math.PI / 2;
    parachuteGroup.add(ripcord);

    const paraHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.55, 0.86),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    paraHit.position.y = 0.22;
    parachuteGroup.add(paraHit);
    scene.add(parachuteGroup);

    // 3b. Reflective Chrome & Leather Flight Goggles (Pick up SECOND!)
    const gogglesGroup = new THREE.Group();
    gogglesGroup.position.set(1.92, 0.67, -11.28);
    gogglesGroup.rotation.y = -0.65;

    const rimMat = new THREE.MeshStandardMaterial({ color: '#cfd6de', roughness: 0.16, metalness: 0.94 });
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: '#e6f4ff',
      emissive: '#ffffff',
      emissiveIntensity: 0.22,
      roughness: 0.04,
      metalness: 0.85,
      clearcoat: 1.0,
    });
    for (const gx of [-0.075, 0.075]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.014, 12, 24), rimMat);
      rim.position.set(gx, 0.06, 0.04);
      gogglesGroup.add(rim);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.056, 22), lensMat);
      lens.position.set(gx, 0.06, 0.045);
      gogglesGroup.add(lens);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.02), rimMat);
    bridge.position.set(0, 0.065, 0.04);
    gogglesGroup.add(bridge);

    const gStrap = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.015, 8, 22, Math.PI * 1.45), strapMat);
    gStrap.rotation.x = Math.PI / 2;
    gStrap.rotation.z = -0.7;
    gStrap.position.set(0, 0.05, -0.05);
    gogglesGroup.add(gStrap);

    const gogHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.50, 0.40, 0.50),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    gogHit.position.y = 0.14;
    gogglesGroup.add(gogHit);
    scene.add(gogglesGroup);

    this.interactables.push(
      {
        mesh: paraHit,
        maxDist: 3.8,
        getPrompt: () => (this.hasParachute ? null : '[E] Put On Parachute'),
        onInteract: (cb) => {
          if (this.hasParachute) return;
          this.hasParachute = true;
          parachuteGroup.visible = false;
          playSfx('clothEquip', { volume: 0.65 });
          cb.onEquip('parachute');
          cb.onStory('Harness buckled tight. Now pick up the goggles.');
        },
      },
      {
        mesh: gogHit,
        maxDist: 3.8,
        getPrompt: () => {
          if (this.hasGoggles) return null;
          return this.hasParachute ? '[E] Pick Up Goggles' : '[E] Inspect Goggles (Put on Parachute first)';
        },
        onInteract: (cb) => {
          if (this.hasGoggles) return;
          if (!this.hasParachute) {
            playSfx('click', { volume: 0.35 });
            cb.onStory('Put on the parachute first before picking up the goggles.');
            return;
          }
          this.hasGoggles = true;
          gogglesGroup.visible = false;
          playSfx('gogglesClink', { volume: 0.65 });
          cb.onPickGoggles();
        },
      }
    );

    this.scene = scene;
    this.bounds = { minX: -7.5, maxX: 7.5, minZ: -11.2, maxZ: 6.5 };
    this.eyeHeight = 1.72;
    this.pos.set(0, this.eyeHeight, 2.5);
    this.yaw = 0;
    this.pitch = -0.09;
  }

  /* ========================================================================
     ACT IV: THE LABORATORY — PBR Realistic Modern Research Lab, Lab Coat & Microscope
     ======================================================================== */
  buildLabScene({ fromWhiteout = false } = {}) {
    this.hasLabCoat = false;
    this.surface = 'tile';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#eaeff3');
    scene.environment = this.envTex;
    scene.environmentIntensity = 0.78;
    scene.fog = new THREE.Fog('#eaeff3', 14, 34);

    const hemi = new THREE.HemisphereLight('#ffffff', '#c5d0dc', 0.95);
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#f8fbff', 1.45);
    key.position.set(5, 9, 3);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0004;
    scene.add(key);

    const stageGlow = new THREE.PointLight('#5ce1ff', 1.8, 6.5);
    stageGlow.position.set(0, 1.55, -6.75);
    scene.add(stageGlow);

    // 1. Sleek Realistic Laboratory Architecture (Polished Terrazzo Tile, Architectural Wall Panels, Mullioned Frosted Windows)
    const wallMat = new THREE.MeshStandardMaterial({ color: '#f2f5f8', roughness: 0.78 });
    const panelMat = new THREE.MeshStandardMaterial({ color: '#e4e9ef', roughness: 0.68 });
    const floorMat = new THREE.MeshStandardMaterial({
      map: this.textures.labTileMap,
      bumpMap: this.textures.labTileBump,
      bumpScale: 0.015,
      roughness: 0.24,
      metalness: 0.08,
    });
    const metalFrameMat = new THREE.MeshStandardMaterial({ color: '#39414a', roughness: 0.32, metalness: 0.8 });

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 18), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -2.5);
    floor.receiveShadow = true;
    scene.add(floor);

    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(14, 18), wallMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, 4.2, -2.5);
    scene.add(ceiling);

    // Recessed overhead linear architectural light troffers
    const ledMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    for (const lz of [-7.5, -2.5, 2.5]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.06, 0.46), metalFrameMat);
      frame.position.set(0, 4.18, lz);
      scene.add(frame);
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 0.34), ledMat);
      strip.rotation.x = Math.PI / 2;
      strip.position.set(0, 4.145, lz);
      scene.add(strip);
    }

    // Walls + recessed architectural wainscot & baseboards
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.2), wallMat);
    backWall.position.set(0, 2.1, -11.5);
    backWall.receiveShadow = true;
    scene.add(backWall);

    const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.2), wallMat);
    frontWall.rotation.y = Math.PI;
    frontWall.position.set(0, 2.1, 6.5);
    scene.add(frontWall);

    for (const side of [-1, 1]) {
      const sideWall = new THREE.Mesh(new THREE.PlaneGeometry(18, 4.2), wallMat);
      sideWall.rotation.y = -side * Math.PI / 2;
      sideWall.position.set(side * 7, 2.1, -2.5);
      sideWall.receiveShadow = true;
      scene.add(sideWall);

      const base = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 18), metalFrameMat);
      base.position.set(side * 6.96, 0.09, -2.5);
      scene.add(base);
    }

    // Large Sunlit Architectural Frosted Window on left wall with aluminum mullions
    const frostedWin = new THREE.Mesh(
      new THREE.PlaneGeometry(9.2, 2.7),
      new THREE.MeshBasicMaterial({ color: '#fafdff' })
    );
    frostedWin.rotation.y = Math.PI / 2;
    frostedWin.position.set(-6.95, 2.35, -3.5);
    scene.add(frostedWin);
    for (let mz = -8.1; mz <= 1.2; mz += 2.3) {
      const mull = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.75, 0.07), metalFrameMat);
      mull.position.set(-6.92, 2.35, mz);
      scene.add(mull);
    }

    // Wall-mounted Steel Reagent Shelves on right wall with colored glass chemical bottles
    const bottleGlassAmber = new THREE.MeshPhysicalMaterial({ color: '#c46a20', transparent: true, opacity: 0.78, roughness: 0.08, clearcoat: 1 });
    const bottleGlassBlue = new THREE.MeshPhysicalMaterial({ color: '#2b82c4', transparent: true, opacity: 0.72, roughness: 0.08, clearcoat: 1 });
    for (const sy of [1.65, 2.35]) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 5.2), panelMat);
      shelf.position.set(6.75, sy, -5.2);
      shelf.castShadow = true;
      scene.add(shelf);
      for (let bz = -7.2; bz <= -3.2; bz += 0.65) {
        const bH = 0.24 + ((Math.abs(bz * 10) % 3) * 0.06);
        const bottle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.065, bH, 12),
          (Math.round(bz * 2) % 2 === 0) ? bottleGlassAmber : bottleGlassBlue
        );
        bottle.position.set(6.72, sy + 0.025 + bH / 2, bz);
        scene.add(bottle);
      }
    }

    // Backlit Atomic Analysis Monitor on back wall
    const monFrame = new THREE.Mesh(new THREE.BoxGeometry(2.65, 1.68, 0.09), metalFrameMat);
    monFrame.position.set(-2.7, 2.25, -11.44);
    scene.add(monFrame);
    const monScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.48, 1.52),
      new THREE.MeshBasicMaterial({ map: this.textures.labMonitor })
    );
    monScreen.position.set(-2.7, 2.25, -11.39);
    scene.add(monScreen);

    // 2. REALISTICALLY DRAPED WHITE LAB COAT ON STAINLESS-STEEL STAND (z = -2.2)
    const steelMat = new THREE.MeshStandardMaterial({ color: '#c6cfd8', roughness: 0.22, metalness: 0.90 });
    const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.06, 24), steelMat);
    standBase.position.set(0, 0.03, -2.2);
    scene.add(standBase);

    const standPole = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.036, 1.92, 16), steelMat);
    standPole.position.set(0, 0.98, -2.2);
    standPole.castShadow = true;
    scene.add(standPole);

    const hangerBar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.66, 12), steelMat);
    hangerBar.rotation.z = Math.PI / 2;
    hangerBar.position.set(0, 1.88, -2.2);
    scene.add(hangerBar);

    const coatGroup = new THREE.Group();
    coatGroup.position.set(0, 0, -2.2);
    const coatMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      bumpMap: this.textures.cottonBump,
      bumpScale: 0.012,
      roughness: 0.78,
      metalness: 0.02,
    });
    const seamMat = new THREE.MeshStandardMaterial({ color: '#dfe5ec', roughness: 0.82 });
    const btnMat = new THREE.MeshStandardMaterial({ color: '#cfd6df', roughness: 0.25, metalness: 0.4 });

    // Contoured tapered coat body (wider at hem, natural drape!)
    const coatTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.24, 24), coatMat);
    coatTorso.scale.set(1.18, 1, 0.44);
    coatTorso.position.set(0, 1.24, 0.02);
    coatTorso.castShadow = true;
    coatGroup.add(coatTorso);

    // Sculpted shoulders
    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 12), coatMat);
    shoulders.scale.set(1.16, 0.34, 0.44);
    shoulders.position.set(0, 1.84, 0.02);
    coatGroup.add(shoulders);

    // Draped sleeves
    for (const sx of [-0.36, 0.36]) {
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.76, 14), coatMat);
      sleeve.position.set(sx, 1.44, 0.02);
      sleeve.rotation.z = sx > 0 ? -0.11 : 0.11;
      sleeve.castShadow = true;
      coatGroup.add(sleeve);
    }

    // Crisp notched lapels, center placket seam, 3 buttons & side pockets
    for (const lx of [-0.10, 0.10]) {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.025), seamMat);
      lapel.position.set(lx, 1.66, 0.14);
      lapel.rotation.z = lx > 0 ? 0.22 : -0.22;
      coatGroup.add(lapel);
    }
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.88, 0.015), seamMat);
    placket.position.set(0, 1.12, 0.155);
    coatGroup.add(placket);
    for (const by of [1.42, 1.24, 1.06]) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 10), btnMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0.025, by, 0.16);
      coatGroup.add(btn);
    }
    for (const px of [-0.18, 0.18]) {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.19, 0.02), seamMat);
      pocket.position.set(px, 0.98, 0.15);
      coatGroup.add(pocket);
    }

    const coatHit = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 1.55, 0.65),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    coatHit.position.set(0, 1.25, 0.05);
    coatGroup.add(coatHit);
    scene.add(coatGroup);

    // 3. SLEEK BLACK-GRANITE LAB BENCH & ZEISS-STYLE ADVANCED MICROSCOPE (z = -6.8)
    const graniteMat = new THREE.MeshStandardMaterial({ color: '#1e2329', roughness: 0.22, metalness: 0.18 });
    const benchBodyMat = new THREE.MeshStandardMaterial({ color: '#dce2e9', roughness: 0.55 });

    const bench = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.94, 1.4), benchBodyMat);
    bench.position.set(0, 0.47, -6.8);
    bench.castShadow = true;
    bench.receiveShadow = true;
    scene.add(bench);

    const benchTop = new THREE.Mesh(new THREE.BoxGeometry(4.32, 0.06, 1.48), graniteMat);
    benchTop.position.set(0, 0.97, -6.8);
    benchTop.receiveShadow = true;
    scene.add(benchTop);

    // Realistic Glassware (Erlenmeyer flasks with glowing liquid + Petri dishes)
    const clearGlass = new THREE.MeshPhysicalMaterial({
      color: '#e2f5ff',
      transparent: true,
      opacity: 0.42,
      roughness: 0.05,
      metalness: 0.05,
      clearcoat: 1.0,
    });
    for (const [fx, fz, h] of [[-1.45, -6.7, 0.28], [-1.12, -6.95, 0.36], [1.32, -6.75, 0.30]]) {
      const flask = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.115, h, 18), clearGlass);
      flask.position.set(fx, 1.0 + h / 2, fz);
      scene.add(flask);
      const liq = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.105, h * 0.36, 16),
        new THREE.MeshStandardMaterial({ color: fx < 0 ? '#38bdf8' : '#34d399', roughness: 0.2 })
      );
      liq.position.set(fx, 1.0 + h * 0.19, fz);
      scene.add(liq);
    }

    // VERY ADVANCED SCIENTIFIC MICROSCOPE (centered on bench at 0, 1.0, -6.8)
    const scopeGroup = new THREE.Group();
    scopeGroup.position.set(0, 1.0, -6.8);

    const chassisMat = new THREE.MeshStandardMaterial({ color: '#1d2229', roughness: 0.28, metalness: 0.78 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: '#e2e9f0', roughness: 0.12, metalness: 0.95 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#dbb868', roughness: 0.22, metalness: 0.90 });
    const glowStageMat = new THREE.MeshBasicMaterial({ color: '#9af4ff' });

    const sBase = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.11, 0.74), chassisMat);
    sBase.position.set(0, 0.055, 0);
    sBase.castShadow = true;
    scopeGroup.add(sBase);

    const sCol = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.84, 0.22), chassisMat);
    sCol.position.set(0, 0.50, -0.22);
    sCol.castShadow = true;
    scopeGroup.add(sCol);

    const sArm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.46), chassisMat);
    sArm.position.set(0, 0.88, -0.05);
    scopeGroup.add(sArm);

    const sStage = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.04, 0.42), chassisMat);
    sStage.position.set(0, 0.40, 0.06);
    scopeGroup.add(sStage);

    const slideGlow = new THREE.Mesh(new THREE.CircleGeometry(0.09, 28), glowStageMat);
    slideGlow.rotation.x = -Math.PI / 2;
    slideGlow.position.set(0, 0.424, 0.06);
    scopeGroup.add(slideGlow);

    // Subtle vertical optical cyan light beam above specimen stage
    const optBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.08, 0.24, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: '#78ebff', transparent: true, opacity: 0.22, side: THREE.DoubleSide })
    );
    optBeam.position.set(0, 0.54, 0.06);
    scopeGroup.add(optBeam);

    // Rotating Multi-Objective Turret + 3 Precision Objectives
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.145, 0.06, 24), chromeMat);
    turret.position.set(0, 0.72, 0.06);
    scopeGroup.add(turret);

    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.18, 14), i === 0 ? brassMat : chromeMat);
      lens.position.set(Math.sin(ang) * 0.065, 0.61, 0.06 + Math.cos(ang) * 0.065);
      scopeGroup.add(lens);
    }

    // Dual Binocular Angled Eyepieces
    for (const ex of [-0.055, 0.055]) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.30, 16), chromeMat);
      tube.position.set(ex, 1.01, 0.17);
      tube.rotation.x = 0.66;
      scopeGroup.add(tube);

      const cup = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 10, 18), chassisMat);
      cup.position.set(ex, 1.12, 0.26);
      cup.rotation.x = 0.66;
      scopeGroup.add(cup);
    }

    for (const kx of [-0.14, 0.14]) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.05, 18), brassMat);
      knob.rotation.z = Math.PI / 2;
      knob.position.set(kx, 0.35, -0.20);
      scopeGroup.add(knob);
    }

    const scopeHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.30, 0.95),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    scopeHit.position.set(0, 0.65, 0);
    scopeGroup.add(scopeHit);
    scene.add(scopeGroup);

    this.interactables.push(
      {
        mesh: coatHit,
        maxDist: 3.6,
        getPrompt: () => (this.hasLabCoat ? null : '[E] Put On Lab Coat'),
        onInteract: (cb) => {
          if (this.hasLabCoat) return;
          this.hasLabCoat = true;
          coatGroup.visible = false;
          playSfx('clothEquip', { volume: 0.65 });
          cb.onEquip('labcoat');
          cb.onStory('Crisp cotton over your shoulders. Walk over to the microscope.');
        },
      },
      {
        mesh: scopeHit,
        maxDist: 3.5,
        getPrompt: () => (this.hasLabCoat ? '[E] Look Into Microscope' : '[E] Inspect Microscope (Put on Lab Coat first)'),
        onInteract: (cb) => {
          if (!this.hasLabCoat) {
            playSfx('click', { volume: 0.35 });
            cb.onStory('Put on the lab coat first before using the microscope.');
            return;
          }
          playSfx('click', { volume: 0.42 });
          this.camAnim = {
            t: 0,
            dur: 0.9,
            lockLook: true,
            fromPos: this.pos.clone(),
            toPos: new THREE.Vector3(0, 2.08, -6.24),
            fromYaw: this.yaw,
            toYaw: 0,
            fromPitch: this.pitch,
            toPitch: -0.46,
            onDone: () => cb.onLookMicroscope(),
          };
        },
      }
    );

    this.scene = scene;
    this.bounds = { minX: -5.8, maxX: 5.8, minZ: -5.5, maxZ: 4.8 };
    this.eyeHeight = 1.68;
    this.yaw = 0;
    this.pitch = -0.04;

    if (fromWhiteout) {
      this.pos.set(0, 1.48, -1.78);
      this.camAnim = {
        t: 0,
        dur: 2.35,
        lockLook: true,
        fromPos: new THREE.Vector3(0, 1.48, -1.78),
        toPos: new THREE.Vector3(0, this.eyeHeight, 1.65),
        fromYaw: 0, toYaw: 0,
        fromPitch: -0.02, toPitch: -0.05,
      };
    } else {
      this.pos.set(0, this.eyeHeight, 1.65);
    }
  }

  /* ========================================================================
     ACT V: THE ATOM — Volumetric Luminous Nucleus + Orbiting Walkable Electron
     ======================================================================== */
  buildAtomScene({ fromMicroscope = false } = {}) {
    this.surface = 'quantum';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#030610');
    scene.environment = this.envTex;
    scene.environmentIntensity = 0.35;
    scene.fog = new THREE.FogExp2('#030610', 0.0045);

    const ambient = new THREE.AmbientLight('#46689c', 0.72);
    scene.add(ambient);

    const nucleusLight = new THREE.PointLight('#ffcf78', 5.2, 160, 1.05);
    nucleusLight.position.set(0, 0, 0);
    scene.add(nucleusLight);

    const rimLight = new THREE.DirectionalLight('#6ae2ff', 1.3);
    rimLight.position.set(25, 35, 20);
    scene.add(rimLight);

    // 1. COLOSSAL PULSING ATOMIC NUCLEUS WITH ADDITIVE VOLUMETRIC CORONA SPRITE
    const nucleusGroup = new THREE.Group();
    const protonMat = new THREE.MeshPhysicalMaterial({
      color: '#ff9648',
      emissive: '#ff6414',
      emissiveIntensity: 1.05,
      roughness: 0.18,
      metalness: 0.15,
      clearcoat: 0.9,
    });
    const neutronMat = new THREE.MeshPhysicalMaterial({
      color: '#6ec0ff',
      emissive: '#1e66e6',
      emissiveIntensity: 0.85,
      roughness: 0.22,
      metalness: 0.25,
      clearcoat: 0.9,
    });

    for (let i = 0; i < 30; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 30);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const rad = i < 6 ? 1.4 : 3.25;
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(1.75, 22, 22),
        i % 2 === 0 ? protonMat : neutronMat
      );
      orb.position.set(
        Math.sin(phi) * Math.cos(theta) * rad,
        Math.cos(phi) * rad,
        Math.sin(phi) * Math.sin(theta) * rad
      );
      nucleusGroup.add(orb);
    }

    // Soft additive volumetric corona glow (NO flat dark circle!)
    const corona = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.glowWarm,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    corona.scale.set(24, 24, 1);
    nucleusGroup.add(corona);
    scene.add(nucleusGroup);

    // 2. THREE LUMINOUS QUANTUM ORBITAL RINGS + GLOWING SIBLING ELECTRONS
    const orbitRadius = 26;
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#5cdcff',
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const mainRing = new THREE.Mesh(new THREE.TorusGeometry(orbitRadius, 0.10, 12, 140), ringMat);
    mainRing.rotation.x = Math.PI / 2;
    scene.add(mainRing);

    const siblingConfigs = [
      { rotX: Math.PI / 2 + 0.82, rotZ: 0.55, speed: 0.42, angle: 1.2 },
      { rotX: Math.PI / 2 - 0.78, rotZ: -0.62, speed: -0.35, angle: 3.7 },
    ];
    const siblingElectrons = [];

    for (const cfg of siblingConfigs) {
      const pivot = new THREE.Group();
      pivot.rotation.set(cfg.rotX, 0, cfg.rotZ);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(orbitRadius, 0.08, 10, 128), ringMat);
      pivot.add(ring);

      const eWrap = new THREE.Group();
      const eMesh = new THREE.Mesh(
        new THREE.SphereGeometry(1.55, 22, 22),
        new THREE.MeshPhysicalMaterial({
          color: '#aaf6ff',
          emissive: '#38c8ff',
          emissiveIntensity: 1.2,
          roughness: 0.12,
          clearcoat: 1.0,
        })
      );
      eWrap.add(eMesh);
      const eGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.glowCyan,
          transparent: true,
          opacity: 0.75,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      eGlow.scale.set(7.5, 7.5, 1);
      eWrap.add(eGlow);

      pivot.add(eWrap);
      scene.add(pivot);
      siblingElectrons.push({ mesh: eWrap, angle: cfg.angle, speed: cfg.speed });
    }

    // 3. YOUR ORBITING WALKABLE ELECTRON SPHERE
    const electronRadius = 4.6;
    const playerElectron = new THREE.Group();
    const eSphere = new THREE.Mesh(
      new THREE.SphereGeometry(electronRadius, 48, 36),
      new THREE.MeshPhysicalMaterial({
        map: this.textures.electron,
        emissive: '#1e78b8',
        emissiveIntensity: 0.5,
        roughness: 0.24,
        metalness: 0.42,
        clearcoat: 0.85,
      })
    );
    playerElectron.add(eSphere);

    const eHalo = new THREE.Mesh(
      new THREE.TorusGeometry(electronRadius + 0.30, 0.055, 10, 72),
      new THREE.MeshBasicMaterial({
        color: '#a2f6ff',
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    eHalo.rotation.x = Math.PI / 2;
    playerElectron.add(eHalo);

    scene.add(playerElectron);

    // 4. Soft Bokeh Quantum Field Particles
    const starCount = 750;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 42 + Math.random() * 145;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      starPositions[i * 3] = r * Math.sin(ph) * Math.cos(th);
      starPositions[i * 3 + 1] = r * Math.cos(ph);
      starPositions[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        map: this.textures.glowCyan,
        color: '#b8f0ff',
        size: 1.4,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    scene.add(stars);

    this.scene = scene;
    this.atomState = {
      nucleusGroup,
      playerElectron,
      siblingElectrons,
      orbitRadius,
      electronRadius,
      orbitAngle: 0.25,
      orbitSpeed: 0.14,
      localX: 0,
      localZ: 0.6,
      phase: fromMicroscope ? 'microscope' : 'landed',
      fallT: 0,
      landedTimer: 0,
      creditsRolled: false,
      fallStartPos: new THREE.Vector3(0, 48, 22),
    };

    playerElectron.position.set(
      Math.cos(this.atomState.orbitAngle) * orbitRadius,
      0,
      Math.sin(this.atomState.orbitAngle) * orbitRadius
    );

    if (fromMicroscope) {
      this.camera.position.set(0, 48, 22);
      this.camera.lookAt(0, 0, 0);
    } else {
      this.eyeHeight = 1.65;
      this.yaw = Math.atan2(playerElectron.position.x, playerElectron.position.z);
      this.pitch = -0.14;
    }
  }

  triggerAtomFall() {
    if (!this.atomState) return;
    this.atomState.phase = 'falling';
    this.atomState.fallT = 0;
    this.atomState.fallStartPos.copy(this.camera.position);
  }

  /* ========================================================================
     Per-Frame Update & Rendering
     ======================================================================== */
  update(dt, input, callbacks) {
    this.time += dt;
    if (!this.scene) return { prompt: null };

    if (this.activeDim === 'atom' && this.atomState) {
      return this.updateAtom(dt, input, callbacks);
    }

    if (this.camAnim) {
      const a = this.camAnim;
      a.t += dt;
      const u = clamp(a.t / a.dur, 0, 1);
      const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      this.pos.lerpVectors(a.fromPos, a.toPos, ease);
      this.yaw = lerp(a.fromYaw, a.toYaw, ease);
      this.pitch = lerp(a.fromPitch, a.toPitch, ease);
      this.camera.position.copy(this.pos);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
      this.renderer.render(this.scene, this.camera);
      if (u >= 1) {
        const done = a.onDone;
        this.camAnim = null;
        if (done) done();
      }
      return { prompt: null };
    }

    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const move = new THREE.Vector3();
    if (input.has('KeyW') || input.has('ArrowUp')) move.add(forward);
    if (input.has('KeyS') || input.has('ArrowDown')) move.sub(forward);
    if (input.has('KeyD') || input.has('ArrowRight')) move.add(right);
    if (input.has('KeyA') || input.has('ArrowLeft')) move.sub(right);

    const speed = this.activeDim === 'street' ? 5.6 : 4.2;
    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(speed);
      this.vel.lerp(move, clamp(dt * 12, 0, 1));
    } else {
      this.vel.lerp(new THREE.Vector3(0, 0, 0), clamp(dt * 10, 0, 1));
    }

    this.pos.x = clamp(this.pos.x + this.vel.x * dt, this.bounds.minX, this.bounds.maxX);
    this.pos.z = clamp(this.pos.z + this.vel.z * dt, this.bounds.minZ, this.bounds.maxZ);

    let groundY = 0;
    if (this.activeDim === 'street' && this.pos.z > 2.95) {
      groundY = 0.36;
    } else if (this.activeDim === 'street' && this.pos.z > 2.45) {
      groundY = 0.18;
    }

    const horizSpeed = Math.hypot(this.vel.x, this.vel.z);
    let bobY = 0;
    if (horizSpeed > 0.35) {
      this.bobPhase += dt * (7.2 + horizSpeed * 0.65);
      bobY = Math.sin(this.bobPhase) * 0.042;
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = this.activeDim === 'street' ? 0.42 : 0.46;
        playFootstep(this.surface, { volume: this.surface === 'gravel' ? 0.34 : 0.28 });
      }
    } else {
      this.stepTimer = Math.min(this.stepTimer, 0.12);
    }

    this.camera.position.set(this.pos.x, groundY + this.eyeHeight + bobY, this.pos.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;

    const res = this.checkInteractables(input, callbacks);
    this.renderer.render(this.scene, this.camera);
    return res;
  }

  updateAtom(dt, input, callbacks) {
    const st = this.atomState;

    st.nucleusGroup.rotation.y += dt * 0.42;
    st.nucleusGroup.rotation.x += dt * 0.18;
    const pulse = 1 + Math.sin(this.time * 2.6) * 0.035;
    st.nucleusGroup.scale.setScalar(pulse);

    for (const sib of st.siblingElectrons) {
      sib.angle += dt * sib.speed;
      sib.mesh.position.set(
        Math.cos(sib.angle) * st.orbitRadius,
        Math.sin(sib.angle) * st.orbitRadius,
        0
      );
    }

    st.orbitAngle += dt * st.orbitSpeed;
    const ex = Math.cos(st.orbitAngle) * st.orbitRadius;
    const ez = Math.sin(st.orbitAngle) * st.orbitRadius;
    st.playerElectron.position.set(ex, 0, ez);
    st.playerElectron.rotation.y = -st.orbitAngle;

    if (st.phase === 'microscope') {
      const sway = Math.sin(this.time * 0.7) * 1.2;
      this.camera.position.set(sway, 46, 20);
      this.camera.lookAt(0, 0, 0);
      this.renderer.render(this.scene, this.camera);
      return { prompt: null, targetScreen: null };
    }

    if (st.phase === 'falling') {
      st.fallT += dt;
      const dur = 2.15;
      const u = clamp(st.fallT / dur, 0, 1);
      const ease = u < 0.78 ? Math.pow(u / 0.78, 2.2) * 0.88 : 0.88 + (1 - Math.pow(1 - (u - 0.78) / 0.22, 3)) * 0.12;
      const landingPos = new THREE.Vector3(ex, st.electronRadius + 1.65, ez);
      this.camera.position.lerpVectors(st.fallStartPos, landingPos, ease);

      this.camera.fov = 62 + Math.sin(u * Math.PI) * 26;
      this.camera.updateProjectionMatrix();

      const lookTarget = new THREE.Vector3().lerpVectors(
        new THREE.Vector3(ex, st.electronRadius, ez),
        new THREE.Vector3(0, 2.5, 0),
        clamp((u - 0.55) / 0.45, 0, 1)
      );
      this.camera.lookAt(lookTarget);
      this.renderer.render(this.scene, this.camera);

      if (u >= 1) {
        st.phase = 'landed';
        this.camera.fov = 62;
        this.camera.updateProjectionMatrix();
        this.yaw = Math.atan2(ex, ez);
        this.pitch = -0.10;
        playFootstep('quantum', { volume: 0.48 });
        playSfx('chime', { volume: 0.52 });
        callbacks.onLandedOnElectron();
      }
      return { prompt: null, targetScreen: null };
    }

    // After ~6.5 seconds of standing on the orbiting Electron, roll the end credits!
    st.landedTimer += dt;
    if (!st.creditsRolled && st.landedTimer >= 6.5) {
      st.creditsRolled = true;
      if (callbacks.onRollCredits) callbacks.onRollCredits();
    }

    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const move = new THREE.Vector3();
    if (input.has('KeyW') || input.has('ArrowUp')) move.add(forward);
    if (input.has('KeyS') || input.has('ArrowDown')) move.sub(forward);
    if (input.has('KeyD') || input.has('ArrowRight')) move.add(right);
    if (input.has('KeyA') || input.has('ArrowLeft')) move.sub(right);

    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(2.6);
      st.localX += move.x * dt;
      st.localZ += move.z * dt;
      const r2 = Math.hypot(st.localX, st.localZ);
      const maxCap = 2.35;
      if (r2 > maxCap) {
        st.localX = (st.localX / r2) * maxCap;
        st.localZ = (st.localZ / r2) * maxCap;
      }
      this.bobPhase += dt * 7.5;
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = 0.48;
        playFootstep('quantum', { volume: 0.30 });
      }
    }

    const rSq = st.localX * st.localX + st.localZ * st.localZ;
    const capY = Math.sqrt(Math.max(1, st.electronRadius * st.electronRadius - rSq));
    const bob = move.lengthSq() > 0 ? Math.sin(this.bobPhase) * 0.035 : 0;

    this.camera.position.set(ex + st.localX, capY + 1.62 + bob, ez + st.localZ);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;

    this.renderer.render(this.scene, this.camera);
    return { prompt: null, targetScreen: null };
  }

  checkInteractables(input, callbacks) {
    if (!this.interactables.length) return { prompt: null, targetScreen: null };
    this.raycaster.setFromCamera({ x: 0, y: 0 }, this.camera);

    let best = null;
    let bestDist = Infinity;
    const camPos = this.camera.position;

    for (const item of this.interactables) {
      const prompt = item.getPrompt();
      if (!prompt) continue;

      const hits = this.raycaster.intersectObject(item.mesh, false);
      if (hits.length && hits[0].distance <= item.maxDist && hits[0].distance < bestDist) {
        best = { item, prompt };
        bestDist = hits[0].distance;
        continue;
      }

      const worldPos = new THREE.Vector3();
      item.mesh.getWorldPosition(worldPos);
      const d = camPos.distanceTo(worldPos);
      if (d <= item.maxDist * 0.88 && d < bestDist) {
        const dir = worldPos.sub(camPos).normalize();
        const look = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
        if (dir.dot(look) > 0.72) {
          best = { item, prompt };
          bestDist = d;
        }
      }
    }

    if (!best) return { prompt: null, targetScreen: null };

    // Project selected 3D object's world position onto 2D viewport for the gray animated eye outline!
    const proj = new THREE.Vector3();
    best.item.mesh.getWorldPosition(proj);
    proj.project(this.camera);
    const targetScreen = {
      x: (proj.x * 0.5 + 0.5) * window.innerWidth,
      y: (-proj.y * 0.5 + 0.5) * window.innerHeight,
    };

    if (input.consumeInteract()) {
      best.item.onInteract(callbacks);
    }
    return { prompt: best.prompt, targetScreen };
  }
}
