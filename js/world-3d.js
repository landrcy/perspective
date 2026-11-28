/* ==========================================================================
   world-3d.js — Perspective 3D World Engine (Acts II, III, IV, V)
   Acts:
     II  street   — Step out the front door of a real 3D house -> Long open
                    street -> Table with lone mountaintop photograph
     III mountain — Huge rough gravelly mountaintop -> Cliff edge ->
                    Parachute first -> Goggles -> Corner reflection whiteout
     IV  lab      — Camera pulls back from white light onto a Lab Coat ->
                    Put on Lab Coat -> Walk to Advanced Microscope -> Look in
     V   atom     — View Atom through microscope -> Glass cracks & shatters ->
                    Fall through quantum void -> Land & walk on an Electron!
   ========================================================================== */

import * as THREE from 'three';
import { playSfx, playFootstep } from './sfx.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/* ==========================================================================
   Procedural High-Res Canvas Textures (Consistent Tactile Minimalism)
   ========================================================================== */
function makeAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#383a3f';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 46 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Subtle center dashed warm-cream road stripe
  ctx.fillStyle = 'rgba(224, 206, 162, 0.55)';
  ctx.fillRect(250, 32, 12, 190);
  ctx.fillRect(250, 290, 12, 190);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGravelTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4e4c49';
  ctx.fillRect(0, 0, 512, 512);
  // Rough gravelly scree & pebbles
  for (let i = 0; i < 22000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 3.2;
    const base = 52 + Math.floor(Math.random() * 58);
    const warm = Math.floor(Math.random() * 10);
    ctx.fillStyle = `rgb(${base + warm},${base + Math.floor(warm * 0.6)},${base})`;
    ctx.fillRect(x, y, r, r * 0.8);
  }
  // Darker rock crevices
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = 'rgba(22, 21, 20, 0.35)';
    ctx.fillRect(x, y, 4 + Math.random() * 10, 2 + Math.random() * 5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLabTileTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#eceef0';
  ctx.fillRect(0, 0, 512, 512);
  // Subtle terrazzo speckle
  for (let i = 0; i < 4500; i++) {
    const v = 210 + Math.floor(Math.random() * 32);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  // Clean architectural tile grid
  ctx.strokeStyle = 'rgba(170, 178, 188, 0.45)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= 512; p += 128) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 7);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeElectronSurfaceTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#78e6ff');
  grad.addColorStop(0.5, '#2b88c9');
  grad.addColorStop(1, '#123e72');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = 'rgba(200, 248, 255, 0.32)';
  ctx.lineWidth = 2;
  for (let y = 16; y < 256; y += 22) {
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const wy = y + Math.sin(x * 0.045 + y) * 5;
      if (x === 0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLabDiagramTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 320;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f6f8fa';
  ctx.fillRect(0, 0, 512, 320);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 492, 300);

  // Subtle Bohr-style atomic orbital chart
  ctx.save();
  ctx.translate(256, 160);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  for (const ang of [0, Math.PI / 3, -Math.PI / 3]) {
    ctx.save();
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.ellipse(0, 0, 120, 42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath(); ctx.arc(105, -22, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-96, 30, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#64748b';
  ctx.font = '14px monospace';
  ctx.fillText('FIG. 04 — SUBATOMIC ORBITAL GEOMETRY', 26, 36);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.05, 450);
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

    // Act-specific interactive state
    this.photoPicked = false;
    this.hasParachute = false;
    this.hasGoggles = false;
    this.hasLabCoat = false;

    // Choreographed camera animations
    this.camAnim = null;
    this.atomState = null;

    this.textures = {
      asphalt: makeAsphaltTexture(),
      gravel: makeGravelTexture(),
      labTile: makeLabTileTexture(),
      electron: makeElectronSurfaceTexture(),
      labDiagram: makeLabDiagramTexture(),
      mountainPhoto: this.texLoader.load('assets/mountaintop_photo.jpg'),
    };
    this.textures.mountainPhoto.colorSpace = THREE.SRGBColorSpace;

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
    this.camera.fov = 64;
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

  /* ========================================================================
     ACT II: THE STREET — Stepping out the front door of a real 3D house
     ======================================================================== */
  buildStreetScene({ fromHouse = false } = {}) {
    this.photoPicked = false;
    this.surface = 'street';
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#dbe4ec');
    scene.fog = new THREE.FogExp2('#dde4ea', 0.0115);

    // Warm golden late-afternoon consistent lighting
    const hemi = new THREE.HemisphereLight('#f2f6ff', '#8b7f6e', 0.92);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff2d6', 2.15);
    sun.position.set(28, 36, -18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 120;
    const sc = 36;
    sun.shadow.camera.left = -sc; sun.shadow.camera.right = sc;
    sun.shadow.camera.top = sc; sun.shadow.camera.bottom = -sc;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    // 1. Long Open Street (asphalt road stretching to horizon)
    const roadMat = new THREE.MeshStandardMaterial({ map: this.textures.asphalt, roughness: 0.88, metalness: 0.04 });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(11, 210), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -90);
    road.receiveShadow = true;
    scene.add(road);

    // Sidewalks & curbs on both sides
    const concreteMat = new THREE.MeshStandardMaterial({ color: '#cbc6bc', roughness: 0.92 });
    const grassMat = new THREE.MeshStandardMaterial({ color: '#7d8c69', roughness: 0.95 });
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.16, 210), concreteMat);
      curb.position.set(side * 5.65, 0.08, -90);
      curb.receiveShadow = true;
      scene.add(curb);

      const walk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 210), concreteMat);
      walk.position.set(side * 7.1, 0.07, -90);
      walk.receiveShadow = true;
      scene.add(walk);

      const lawn = new THREE.Mesh(new THREE.PlaneGeometry(46, 210), grassMat);
      lawn.rotation.x = -Math.PI / 2;
      lawn.position.set(side * 31.4, 0.02, -90);
      lawn.receiveShadow = true;
      scene.add(lawn);
    }

    // 2. YOUR REAL 3D HOUSE directly behind you (at z = +6.5, facing -Z down the street!)
    const houseGroup = new THREE.Group();
    const sidingMat = new THREE.MeshStandardMaterial({ color: '#efe8d8', roughness: 0.86 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#faf7f0', roughness: 0.72 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#4c4945', roughness: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({ color: '#7d5b3e', roughness: 0.78 });
    const porchMat = new THREE.MeshStandardMaterial({ color: '#b59c7d', roughness: 0.85 });

    // Main house body
    const houseBody = new THREE.Mesh(new THREE.BoxGeometry(11, 5.4, 7), sidingMat);
    houseBody.position.set(0, 2.7, 9.6);
    houseBody.castShadow = true;
    houseBody.receiveShadow = true;
    houseGroup.add(houseBody);

    // Pitched roof
    const roofGeo = new THREE.ConeGeometry(8.6, 2.8, 4);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, 6.8, 9.6);
    roof.castShadow = true;
    houseGroup.add(roof);

    // Front Porch deck + steps down to walkway
    const porch = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.36, 3.2), porchMat);
    porch.position.set(0, 0.18, 4.6);
    porch.receiveShadow = true;
    houseGroup.add(porch);

    const step1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.55), porchMat);
    step1.position.set(0, 0.09, 2.75);
    step1.receiveShadow = true;
    houseGroup.add(step1);

    // Porch roof overhang & slender minimalist columns
    const overhang = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.22, 3.4), trimMat);
    overhang.position.set(0, 3.55, 4.6);
    overhang.castShadow = true;
    houseGroup.add(overhang);

    for (const px of [-3.0, -1.35, 1.35, 3.0]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.2, 0.18), trimMat);
      col.position.set(px, 1.95, 3.25);
      col.castShadow = true;
      houseGroup.add(col);
    }

    // Real House Open Front Doorway (warm glowing interior behind you!)
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.55, 0.18), trimMat);
    doorFrame.position.set(0, 1.62, 6.08);
    houseGroup.add(doorFrame);

    const warmInterior = new THREE.Mesh(
      new THREE.PlaneGeometry(1.32, 2.38),
      new THREE.MeshBasicMaterial({ color: '#f5e4bc' })
    );
    warmInterior.position.set(0, 1.56, 6.0);
    warmInterior.rotation.y = Math.PI;
    houseGroup.add(warmInterior);

    // Swung-open wooden front door leaf
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.36, 0.08), woodMat);
    doorLeaf.position.set(0.68, 1.56, 5.45);
    doorLeaf.rotation.y = 0.78;
    doorLeaf.castShadow = true;
    houseGroup.add(doorLeaf);

    // Front walkway connecting porch to the open street
    const walkway = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 5.0), concreteMat);
    walkway.rotation.x = -Math.PI / 2;
    walkway.position.set(0, 0.03, 0.2);
    walkway.receiveShadow = true;
    houseGroup.add(walkway);

    // Warm porch lantern light
    const porchLight = new THREE.PointLight('#ffe0a3', 1.6, 8);
    porchLight.position.set(0, 3.1, 4.9);
    houseGroup.add(porchLight);
    scene.add(houseGroup);

    // 3. Quiet Minimalist Streetscape (distant houses, streetlights, trees along the long open street)
    const pastelColors = ['#e8e1d5', '#dfe4e6', '#e6dcd4', '#e3e4dd'];
    const poleMat = new THREE.MeshStandardMaterial({ color: '#3b3f45', roughness: 0.5, metalness: 0.6 });
    const lampGlowMat = new THREE.MeshBasicMaterial({ color: '#fff3d4' });
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4b3c', roughness: 0.9 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: '#617a56', roughness: 0.9 });

    for (let z = -12; z >= -140; z -= 22) {
      for (const side of [-1, 1]) {
        // Minimalist silhouette house set back from the street
        const hW = 8 + ((Math.abs(z) * 7) % 4);
        const hH = 4.6 + ((Math.abs(z) * 3) % 2.4);
        const m = new THREE.MeshStandardMaterial({
          color: pastelColors[Math.abs(z + side * 3) % pastelColors.length],
          roughness: 0.88,
        });
        const hb = new THREE.Mesh(new THREE.BoxGeometry(hW, hH, 8.5), m);
        hb.position.set(side * 15.5, hH / 2, z);
        hb.castShadow = true;
        hb.receiveShadow = true;
        scene.add(hb);

        const hr = new THREE.Mesh(new THREE.ConeGeometry(hW * 0.78, 2.2, 4), roofMat);
        hr.rotation.y = Math.PI / 4;
        hr.position.set(side * 15.5, hH + 1.1, z);
        scene.add(hr);

        // Slender Streetlight along sidewalk
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 5.2, 8), poleMat);
        pole.position.set(side * 6.05, 2.6, z + 6);
        pole.castShadow = true;
        scene.add(pole);

        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.07, 0.07), poleMat);
        arm.position.set(side * 5.5, 5.15, z + 6);
        scene.add(arm);

        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), lampGlowMat);
        bulb.position.set(side * 4.95, 5.08, z + 6);
        scene.add(bulb);

        // Minimalist tree
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 2.2, 8), trunkMat);
        trunk.position.set(side * 9.6, 1.1, z - 5);
        trunk.castShadow = true;
        scene.add(trunk);

        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.55, 1), foliageMat);
        crown.position.set(side * 9.6, 3.1, z - 5);
        crown.castShadow = true;
        scene.add(crown);
      }
    }

    // 4. LONE WOODEN TABLE in the middle of the open street (at z = -22)
    const tableGroup = new THREE.Group();
    tableGroup.position.set(0, 0, -22);
    const walnutMat = new THREE.MeshStandardMaterial({ color: '#5c402c', roughness: 0.62, metalness: 0.05 });

    const top = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.07, 1.05), walnutMat);
    top.position.y = 0.84;
    top.castShadow = true;
    top.receiveShadow = true;
    tableGroup.add(top);

    for (const lx of [-0.66, 0.66]) {
      for (const lz of [-0.42, 0.42]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.84, 0.065), walnutMat);
        leg.position.set(lx, 0.42, lz);
        leg.castShadow = true;
        tableGroup.add(leg);
      }
    }

    // 5. THE LONE PHOTOGRAPH resting on the table (the ONLY object on it!)
    const photoGroup = new THREE.Group();
    photoGroup.position.set(0, 0.882, 0.02);
    photoGroup.rotation.y = 0.08;

    const photoBorder = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.008, 0.27),
      new THREE.MeshStandardMaterial({ color: '#f7f5f0', roughness: 0.45 })
    );
    photoBorder.castShadow = true;
    photoGroup.add(photoBorder);

    const photoPrint = new THREE.Mesh(
      new THREE.PlaneGeometry(0.37, 0.21),
      new THREE.MeshStandardMaterial({ map: this.textures.mountainPhoto, roughness: 0.35 })
    );
    photoPrint.rotation.x = -Math.PI / 2;
    photoPrint.position.y = 0.0055;
    photoGroup.add(photoPrint);

    // Invisible generous click/raycast hitbox around the photograph
    const photoHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.32, 0.50),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    photoHit.position.y = 0.12;
    photoGroup.add(photoHit);

    tableGroup.add(photoGroup);
    scene.add(tableGroup);

    this.interactables.push({
      mesh: photoHit,
      maxDist: 3.6,
      getPrompt: () => (this.photoPicked ? null : '[E] Pick Up Photograph'),
      onInteract: (cb) => {
        if (this.photoPicked) return;
        this.photoPicked = true;
        photoGroup.visible = false;
        playSfx('paperPickup', { volume: 0.65 });
        cb.onPickPhoto();
      },
    });

    this.scene = scene;
    this.bounds = { minX: -5.0, maxX: 5.0, minZ: -64, maxZ: 5.1 };
    this.eyeHeight = 1.68;
    this.yaw = 0; // Looking straight down the long open street (-Z)
    this.pitch = -0.04;

    if (fromHouse) {
      // Smoothly step forward out of the house doorway onto the porch!
      this.pos.set(0, this.eyeHeight, 5.4);
      this.camAnim = {
        t: 0,
        dur: 1.45,
        lockLook: true,
        fromPos: new THREE.Vector3(0, this.eyeHeight, 5.4),
        toPos: new THREE.Vector3(0, this.eyeHeight, 3.0),
        fromYaw: 0, toYaw: 0,
        fromPitch: -0.02, toPitch: -0.04,
      };
    } else {
      this.pos.set(0, this.eyeHeight, 3.0);
    }
  }

  /* ========================================================================
     ACT III: THE MOUNTAINTOP — Huge rough gravelly summit, Parachute & Goggles
     ======================================================================== */
  buildMountainScene() {
    this.hasParachute = false;
    this.hasGoggles = false;
    this.surface = 'gravel';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#c8d9e8');
    scene.fog = new THREE.FogExp2('#d7e1ea', 0.0052);

    // Crisp high-altitude golden afternoon lighting
    const hemi = new THREE.HemisphereLight('#d9ecff', '#5e564d', 0.95);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff0cf', 2.4);
    sun.position.set(45, 34, -30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 140;
    const sc = 28;
    sun.shadow.camera.left = -sc; sun.shadow.camera.right = sc;
    sun.shadow.camera.top = sc; sun.shadow.camera.bottom = -sc;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    // 1. Sculpted Rough Gravelly Mountaintop Summit Platform
    const summitGeo = new THREE.PlaneGeometry(34, 34, 68, 68);
    summitGeo.rotateX(-Math.PI / 2);
    const posAttr = summitGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const dist = Math.hypot(x * 0.95, (z + 2) * 0.9);
      let y = 0;
      if (z < -12.5) {
        // Dramatic sheer cliff drop-off on the north edge!
        const drop = -12.5 - z;
        y = -(drop * drop * 0.55 + drop * 1.4);
      } else if (dist > 10.5) {
        const edge = dist - 10.5;
        y = -(edge * edge * 0.25);
      }
      // Rough gravelly micro-undulations (gentle in walking zone, rugged at edges)
      const roughness = Math.min(1, dist / 9);
      const noise =
        Math.sin(x * 0.65) * Math.cos(z * 0.72) * (0.14 + roughness * 0.45) +
        Math.sin(x * 1.9 + z * 2.1) * 0.06;
      posAttr.setY(i, y + noise);
    }
    summitGeo.computeVertexNormals();

    const gravelMat = new THREE.MeshStandardMaterial({
      map: this.textures.gravel,
      roughness: 0.96,
      metalness: 0.03,
      flatShading: true,
    });
    const summit = new THREE.Mesh(summitGeo, gravelMat);
    summit.receiveShadow = true;
    summit.castShadow = true;
    scene.add(summit);

    // Lower sheer mountain cliff skirt dropping down into the clouds
    const cliffSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(13.5, 42, 48, 22, 6, true),
      new THREE.MeshStandardMaterial({ color: '#454341', roughness: 0.95, flatShading: true })
    );
    cliffSkirt.position.set(0, -26.5, -1);
    scene.add(cliffSkirt);

    // 2. Scattered Rugged Alpine Boulders & Stone Cairn
    const rockMat = new THREE.MeshStandardMaterial({ color: '#585652', roughness: 0.93, flatShading: true });
    const boulderCoords = [
      [-5.2, -3.5, 1.3], [6.0, -4.8, 1.5], [-4.4, -10.2, 1.1],
      [4.9, -9.8, 1.2], [-7.5, 2.0, 1.8], [7.2, 1.5, 1.6],
      [-2.8, -11.9, 0.7], [3.6, -11.6, 0.85], [-6.2, -7.2, 1.1],
    ];
    for (const [bx, bz, s] of boulderCoords) {
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 1), rockMat);
      b.scale.set(1.15, 0.68, 0.95);
      b.position.set(bx, s * 0.25, bz);
      b.rotation.set(bx, bz, bx * 0.5);
      b.castShadow = true;
      b.receiveShadow = true;
      scene.add(b);
    }

    // Small loose gravel stones across the ridge
    for (let i = 0; i < 65; i++) {
      const rx = (Math.random() - 0.5) * 18;
      const rz = -12 + Math.random() * 19;
      if (Math.abs(rx) < 1.8 && rz > -10 && rz < 4) continue; // Keep center walk path clear
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11 + Math.random() * 0.14, 0), rockMat);
      st.scale.set(1.2, 0.55, 1.0);
      st.position.set(rx, 0.04, rz);
      st.rotation.y = Math.random() * 6;
      scene.add(st);
    }

    // Stacked Alpine Cairn on the left ridge
    for (let i = 0; i < 5; i++) {
      const r = 0.52 - i * 0.085;
      const st = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, 0.22, 7), rockMat);
      st.position.set(-3.4, 0.12 + i * 0.21, -7.8);
      st.rotation.y = i * 0.9;
      st.castShadow = true;
      scene.add(st);
    }

    // 3. Vast Sunlit Sea of Clouds visible right below the cliff edge
    const cloudGroup = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({
      color: '#fcf7ee',
      roughness: 0.94,
      emissive: '#e6dbc8',
      emissiveIntensity: 0.22,
    });
    for (let i = 0; i < 90; i++) {
      const angle = (i / 90) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
      const radius = 22 + Math.random() * 130;
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(9 + Math.random() * 15, 10, 8),
        cloudMat
      );
      puff.scale.set(2.0, 0.36, 1.5);
      puff.position.set(
        Math.cos(angle) * radius,
        -12.5 - Math.random() * 7.5,
        Math.sin(angle) * radius - 26
      );
      cloudGroup.add(puff);
    }
    scene.add(cloudGroup);
    this.cloudGroup = cloudGroup;

    // 4. Majestic Distant Jagged Mountain Ridges Encircling the Horizon
    const peakMat = new THREE.MeshStandardMaterial({ color: '#6b7b8e', roughness: 0.92, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: '#f3f6fa', roughness: 0.85, flatShading: true });
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2;
      const dist = 128 + (i % 3) * 30;
      const h = 36 + ((i * 17) % 34);
      const r = 34 + ((i * 11) % 26);
      const pGeo = new THREE.ConeGeometry(r, h, 7, 3);
      const pPos = pGeo.attributes.position;
      for (let v = 0; v < pPos.count; v++) {
        const py = pPos.getY(v);
        if (py < h * 0.45) {
          const jitter = Math.sin(v * 3.7 + i) * 4.2;
          pPos.setX(v, pPos.getX(v) + jitter);
          pPos.setZ(v, pPos.getZ(v) + Math.cos(v * 2.9 + i) * 4.2);
        }
      }
      pGeo.computeVertexNormals();
      const peak = new THREE.Mesh(pGeo, peakMat);
      peak.position.set(Math.cos(ang) * dist, -18 + h * 0.5, Math.sin(ang) * dist - 18);
      peak.scale.set(1.35, 1, 0.85);
      peak.rotation.y = i * 1.1;
      scene.add(peak);

      // Jagged snow ridge cap
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.34, h * 0.34, 7), snowMat);
      cap.position.set(peak.position.x, peak.position.y + h * 0.33, peak.position.z);
      cap.scale.set(1.25, 1, 0.82);
      cap.rotation.y = i * 1.1;
      scene.add(cap);
    }

    // 5. FLAT EDGE BOULDER WITH PARACHUTE PACK & FLIGHT GOGGLES (right at the cliff edge!)
    const gearBoulder = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.65, 0.72, 9), rockMat);
    gearBoulder.position.set(1.45, 0.28, -11.3);
    gearBoulder.castShadow = true;
    gearBoulder.receiveShadow = true;
    scene.add(gearBoulder);

    // 5a. Parachute Pack (Pick up FIRST!)
    const parachuteGroup = new THREE.Group();
    parachuteGroup.position.set(1.12, 0.65, -11.25);
    parachuteGroup.rotation.y = -0.35;

    const packCanvasMat = new THREE.MeshStandardMaterial({ color: '#c48642', roughness: 0.82 });
    const strapMat = new THREE.MeshStandardMaterial({ color: '#2b2d30', roughness: 0.75 });
    const buckleMat = new THREE.MeshStandardMaterial({ color: '#d4c39a', roughness: 0.3, metalness: 0.85 });

    const packMain = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.62), packCanvasMat);
    packMain.position.y = 0.12;
    packMain.castShadow = true;
    parachuteGroup.add(packMain);

    const packTop = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.08, 0.52), packCanvasMat);
    packTop.position.y = 0.26;
    parachuteGroup.add(packTop);

    for (const sx of [-0.15, 0.15]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.27, 0.65), strapMat);
      strap.position.set(sx, 0.13, 0);
      parachuteGroup.add(strap);
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.06), buckleMat);
      buckle.position.set(sx, 0.27, 0.18);
      parachuteGroup.add(buckle);
    }
    // Red/orange ripcord handle
    const ripcord = new THREE.Mesh(
      new THREE.TorusGeometry(0.045, 0.012, 8, 16),
      new THREE.MeshStandardMaterial({ color: '#d94c38', roughness: 0.4, metalness: 0.3 })
    );
    ripcord.position.set(0.24, 0.22, 0.12);
    ripcord.rotation.y = Math.PI / 2;
    parachuteGroup.add(ripcord);

    const paraHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.55, 0.85),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    paraHit.position.y = 0.22;
    parachuteGroup.add(paraHit);
    scene.add(parachuteGroup);

    // 5b. Alpine Flight Goggles (Pick up SECOND — triggers corner reflection whiteout!)
    const gogglesGroup = new THREE.Group();
    gogglesGroup.position.set(1.92, 0.67, -11.38);
    gogglesGroup.rotation.y = -0.65;

    const rimMat = new THREE.MeshStandardMaterial({ color: '#a8b0b8', roughness: 0.25, metalness: 0.88 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: '#dceeff',
      emissive: '#ffffff',
      emissiveIntensity: 0.35,
      roughness: 0.05,
      metalness: 0.9,
    });
    for (const gx of [-0.075, 0.075]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.014, 10, 22), rimMat);
      rim.position.set(gx, 0.06, 0.04);
      gogglesGroup.add(rim);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.055, 20), lensMat);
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
    this.bounds = { minX: -7.5, maxX: 7.5, minZ: -11.4, maxZ: 6.5 };
    this.eyeHeight = 1.72;
    this.pos.set(0, this.eyeHeight, 2.5);
    this.yaw = 0; // Facing directly out toward the dramatic cliff edge & clouds
    this.pitch = -0.10;
  }

  /* ========================================================================
     ACT IV: THE LABORATORY — Camera zooms out from white -> Lab Coat -> Microscope
     ======================================================================== */
  buildLabScene({ fromWhiteout = false } = {}) {
    this.hasLabCoat = false;
    this.surface = 'tile';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#eef2f5');
    scene.fog = new THREE.Fog('#eef2f5', 14, 34);

    // Clean, sunlit modern scientific laboratory lighting
    const hemi = new THREE.HemisphereLight('#ffffff', '#cfd8e3', 1.15);
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#f8fbff', 1.55);
    key.position.set(6, 9, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0004;
    scene.add(key);

    const stageGlow = new THREE.PointLight('#5ce1ff', 1.5, 6);
    stageGlow.position.set(0, 1.45, -6.75);
    scene.add(stageGlow);

    // 1. Sleek Minimalist Laboratory Room
    const wallMat = new THREE.MeshStandardMaterial({ color: '#f3f5f7', roughness: 0.85 });
    const floorMat = new THREE.MeshStandardMaterial({ map: this.textures.labTile, roughness: 0.38, metalness: 0.08 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#cdd5de', roughness: 0.5, metalness: 0.25 });

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 18), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -2.5);
    floor.receiveShadow = true;
    scene.add(floor);

    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(14, 18), wallMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, 4.2, -2.5);
    scene.add(ceiling);

    // Recessed overhead linear LED panels
    const ledMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    for (const lz of [-7.5, -2.5, 2.5]) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 0.35), ledMat);
      strip.rotation.x = Math.PI / 2;
      strip.position.set(0, 4.18, lz);
      scene.add(strip);
    }

    // Walls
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
    }

    // Large Frosted Daylight Window on left wall
    const frostedWin = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 2.6),
      new THREE.MeshBasicMaterial({ color: '#f7fbff' })
    );
    frostedWin.rotation.y = Math.PI / 2;
    frostedWin.position.set(-6.96, 2.3, -3.5);
    scene.add(frostedWin);

    // Atomic Orbital Wall Diagram on back wall
    const diagram = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1.65),
      new THREE.MeshStandardMaterial({ map: this.textures.labDiagram, roughness: 0.6 })
    );
    diagram.position.set(-2.6, 2.25, -11.44);
    scene.add(diagram);

    // 2. LAB COAT STAND directly in front of you (z = -2.2) — Camera pulls back from its pure white fabric!
    const steelMat = new THREE.MeshStandardMaterial({ color: '#b9c2cc', roughness: 0.28, metalness: 0.85 });
    const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.06, 20), steelMat);
    standBase.position.set(0, 0.03, -2.2);
    scene.add(standBase);

    const standPole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 1.88, 12), steelMat);
    standPole.position.set(0, 0.96, -2.2);
    standPole.castShadow = true;
    scene.add(standPole);

    const hangerBar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.03, 0.04), steelMat);
    hangerBar.position.set(0, 1.86, -2.2);
    scene.add(hangerBar);

    // Detailed Sculpted White Lab Coat hanging on the stand
    const coatGroup = new THREE.Group();
    coatGroup.position.set(0, 0, -2.2);
    const coatMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#f5f8fc',
      emissiveIntensity: 0.14,
      roughness: 0.82,
    });
    const lapelMat = new THREE.MeshStandardMaterial({ color: '#edf1f6', roughness: 0.85 });

    // Coat torso panels
    const coatTorso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.18, 0.18), coatMat);
    coatTorso.position.set(0, 1.24, 0.02);
    coatTorso.castShadow = true;
    coatGroup.add(coatTorso);

    // Left & right sleeves
    for (const sx of [-0.36, 0.36]) {
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.72, 10), coatMat);
      sleeve.position.set(sx, 1.44, 0.02);
      sleeve.rotation.z = sx > 0 ? -0.14 : 0.14;
      sleeve.castShadow = true;
      coatGroup.add(sleeve);
    }

    // Crisp V-collar lapels + front pocket + buttons
    for (const lx of [-0.11, 0.11]) {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.03), lapelMat);
      lapel.position.set(lx, 1.66, 0.115);
      lapel.rotation.z = lx > 0 ? 0.24 : -0.24;
      coatGroup.add(lapel);
    }
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.02), lapelMat);
    pocket.position.set(0.16, 1.05, 0.115);
    coatGroup.add(pocket);

    const coatHit = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 1.55, 0.65),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    coatHit.position.set(0, 1.25, 0.05);
    coatGroup.add(coatHit);
    scene.add(coatGroup);

    // 3. CENTRAL RESEARCH BENCH & VERY ADVANCED SCIENTIFIC MICROSCOPE (z = -6.8)
    const benchTopMat = new THREE.MeshStandardMaterial({ color: '#272c33', roughness: 0.35, metalness: 0.15 });
    const benchBodyMat = new THREE.MeshStandardMaterial({ color: '#dde3ea', roughness: 0.6 });

    const bench = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.94, 1.35), benchBodyMat);
    bench.position.set(0, 0.47, -6.8);
    bench.castShadow = true;
    bench.receiveShadow = true;
    scene.add(bench);

    const benchTop = new THREE.Mesh(new THREE.BoxGeometry(3.92, 0.06, 1.44), benchTopMat);
    benchTop.position.set(0, 0.97, -6.8);
    benchTop.receiveShadow = true;
    scene.add(benchTop);

    // Glass beakers & flasks flanking the microscope
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#d9f2ff',
      transparent: true,
      opacity: 0.48,
      roughness: 0.08,
      metalness: 0.05,
    });
    for (const [fx, fz, h] of [[-1.3, -6.7, 0.26], [-1.02, -6.95, 0.34], [1.22, -6.8, 0.30]]) {
      const flask = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, h, 14), glassMat);
      flask.position.set(fx, 1.0 + h / 2, fz);
      scene.add(flask);
    }

    // VERY ADVANCED MICROSCOPE (center of bench at 0, 1.0, -6.8)
    const scopeGroup = new THREE.Group();
    scopeGroup.position.set(0, 1.0, -6.8);

    const chassisMat = new THREE.MeshStandardMaterial({ color: '#22272f', roughness: 0.32, metalness: 0.72 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: '#d8e0e8', roughness: 0.18, metalness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#d4b46a', roughness: 0.28, metalness: 0.85 });
    const glowStageMat = new THREE.MeshBasicMaterial({ color: '#8af0ff' });

    // Heavy precision base
    const sBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.11, 0.72), chassisMat);
    sBase.position.set(0, 0.055, 0);
    sBase.castShadow = true;
    scopeGroup.add(sBase);

    // Sweeping vertical optical column
    const sCol = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.78, 0.22), chassisMat);
    sCol.position.set(0, 0.48, -0.22);
    sCol.castShadow = true;
    scopeGroup.add(sCol);

    // Upper optical arm cantilever
    const sArm = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.16, 0.44), chassisMat);
    sArm.position.set(0, 0.84, -0.06);
    scopeGroup.add(sArm);

    // Illuminated precision glass specimen stage
    const sStage = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.40), chassisMat);
    sStage.position.set(0, 0.38, 0.06);
    scopeGroup.add(sStage);

    const slideGlow = new THREE.Mesh(new THREE.CircleGeometry(0.085, 24), glowStageMat);
    slideGlow.rotation.x = -Math.PI / 2;
    slideGlow.position.set(0, 0.404, 0.06);
    scopeGroup.add(slideGlow);

    // Rotating Multi-Objective Turret + 3 Precision Objective Lenses
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.06, 20), chromeMat);
    turret.position.set(0, 0.68, 0.06);
    scopeGroup.add(turret);

    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.18, 12), i === 0 ? brassMat : chromeMat);
      lens.position.set(Math.sin(ang) * 0.065, 0.57, 0.06 + Math.cos(ang) * 0.065);
      scopeGroup.add(lens);
    }

    // Dual Binocular Angled Eyepieces facing the player (+Z)
    for (const ex of [-0.055, 0.055]) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.28, 14), chromeMat);
      tube.position.set(ex, 0.96, 0.16);
      tube.rotation.x = 0.68;
      scopeGroup.add(tube);

      const cup = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 8, 16), chassisMat);
      cup.position.set(ex, 1.07, 0.25);
      cup.rotation.x = 0.68;
      scopeGroup.add(cup);
    }

    // Micrometer brass focus knobs on sides
    for (const kx of [-0.14, 0.14]) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 16), brassMat);
      knob.rotation.z = Math.PI / 2;
      knob.position.set(kx, 0.34, -0.20);
      scopeGroup.add(knob);
    }

    const scopeHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.25, 0.95),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    scopeHit.position.set(0, 0.62, 0);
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
        maxDist: 3.4,
        getPrompt: () => (this.hasLabCoat ? '[E] Look Into Microscope' : '[E] Inspect Microscope (Put on Lab Coat first)'),
        onInteract: (cb) => {
          if (!this.hasLabCoat) {
            playSfx('click', { volume: 0.35 });
            cb.onStory('Put on the lab coat first before using the microscope.');
            return;
          }
          playSfx('click', { volume: 0.42 });
          // Smoothly lean camera down into the binocular eyepieces
          this.camAnim = {
            t: 0,
            dur: 0.85,
            lockLook: true,
            fromPos: this.pos.clone(),
            toPos: new THREE.Vector3(0, 2.04, -6.22),
            fromYaw: this.yaw,
            toYaw: 0,
            fromPitch: this.pitch,
            toPitch: -0.45,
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
      // Start pressed close against the pure white lab coat fabric, then slowly zoom out!
      this.pos.set(0, 1.48, -1.72);
      this.camAnim = {
        t: 0,
        dur: 2.35,
        lockLook: true,
        fromPos: new THREE.Vector3(0, 1.48, -1.72),
        toPos: new THREE.Vector3(0, this.eyeHeight, 1.65),
        fromYaw: 0, toYaw: 0,
        fromPitch: -0.02, toPitch: -0.05,
      };
    } else {
      this.pos.set(0, this.eyeHeight, 1.65);
    }
  }

  /* ========================================================================
     ACT V: THE ATOM — Microscope View -> Glass Cracks -> Fall -> Land on Electron!
     ======================================================================== */
  buildAtomScene({ fromMicroscope = false } = {}) {
    this.surface = 'quantum';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#040712');
    scene.fog = new THREE.FogExp2('#040712', 0.0055);

    // Radiant quantum lighting from the central Atomic Nucleus
    const ambient = new THREE.AmbientLight('#486898', 0.72);
    scene.add(ambient);

    const nucleusLight = new THREE.PointLight('#ffcf78', 4.5, 140, 1.1);
    nucleusLight.position.set(0, 0, 0);
    scene.add(nucleusLight);

    const rimLight = new THREE.DirectionalLight('#6ae2ff', 1.25);
    rimLight.position.set(25, 35, 20);
    scene.add(rimLight);

    // 1. COLOSSAL PULSING ATOMIC NUCLEUS at (0, 0, 0)
    const nucleusGroup = new THREE.Group();
    const protonMat = new THREE.MeshStandardMaterial({
      color: '#ff944d',
      emissive: '#ff6a1a',
      emissiveIntensity: 0.95,
      roughness: 0.25,
      metalness: 0.2,
    });
    const neutronMat = new THREE.MeshStandardMaterial({
      color: '#6bb8ff',
      emissive: '#2266dd',
      emissiveIntensity: 0.75,
      roughness: 0.3,
      metalness: 0.3,
    });

    // Tightly packed spherical cluster of 28 protons & neutrons
    for (let i = 0; i < 28; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 28);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const rad = i < 6 ? 1.4 : 3.2;
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(1.75, 20, 20),
        i % 2 === 0 ? protonMat : neutronMat
      );
      orb.position.set(
        Math.sin(phi) * Math.cos(theta) * rad,
        Math.cos(phi) * rad,
        Math.sin(phi) * Math.sin(theta) * rad
      );
      nucleusGroup.add(orb);
    }

    // Soft glowing aura around the nucleus
    const aura = new THREE.Mesh(
      new THREE.SphereGeometry(6.8, 24, 24),
      new THREE.MeshBasicMaterial({
        color: '#ffbe6b',
        transparent: true,
        opacity: 0.14,
        side: THREE.BackSide,
      })
    );
    nucleusGroup.add(aura);
    scene.add(nucleusGroup);

    // 2. THREE MASSIVE GLOWING ORBITAL RINGS
    const orbitRadius = 26;
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#5ad8ff',
      transparent: true,
      opacity: 0.34,
    });

    // Primary horizontal orbital ring (YOUR electron orbits along this ring!)
    const mainRing = new THREE.Mesh(new THREE.TorusGeometry(orbitRadius, 0.11, 12, 128), ringMat);
    mainRing.rotation.x = Math.PI / 2;
    scene.add(mainRing);

    // Two dramatic tilted sibling orbital rings
    const siblingConfigs = [
      { rotX: Math.PI / 2 + 0.82, rotZ: 0.55, speed: 0.42, angle: 1.2 },
      { rotX: Math.PI / 2 - 0.78, rotZ: -0.62, speed: -0.35, angle: 3.7 },
    ];
    const siblingElectrons = [];

    for (const cfg of siblingConfigs) {
      const pivot = new THREE.Group();
      pivot.rotation.set(cfg.rotX, 0, cfg.rotZ);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(orbitRadius, 0.08, 10, 120), ringMat);
      pivot.add(ring);

      const eMesh = new THREE.Mesh(
        new THREE.SphereGeometry(1.6, 20, 20),
        new THREE.MeshStandardMaterial({
          color: '#9bf2ff',
          emissive: '#38c8ff',
          emissiveIntensity: 1.1,
          roughness: 0.2,
        })
      );
      pivot.add(eMesh);
      scene.add(pivot);
      siblingElectrons.push({ mesh: eMesh, angle: cfg.angle, speed: cfg.speed });
    }

    // 3. YOUR ORBITING ELECTRON SPHERE (curved, walkable, glowing cyan-silver world!)
    const electronRadius = 4.6;
    const playerElectron = new THREE.Group();
    const eSphere = new THREE.Mesh(
      new THREE.SphereGeometry(electronRadius, 40, 32),
      new THREE.MeshStandardMaterial({
        map: this.textures.electron,
        emissive: '#1e78b8',
        emissiveIntensity: 0.45,
        roughness: 0.32,
        metalness: 0.42,
      })
    );
    eSphere.receiveShadow = true;
    playerElectron.add(eSphere);

    // Subtle luminous equatorial energy ring around your electron
    const eHalo = new THREE.Mesh(
      new THREE.TorusGeometry(electronRadius + 0.28, 0.05, 8, 64),
      new THREE.MeshBasicMaterial({ color: '#9cf4ff', transparent: true, opacity: 0.55 })
    );
    eHalo.rotation.x = Math.PI / 2;
    playerElectron.add(eHalo);

    // Return-to-House Quantum Beacon on the far rim of the electron
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshStandardMaterial({
        color: '#fff4d4',
        emissive: '#ffd27a',
        emissiveIntensity: 1.1,
        roughness: 0.15,
      })
    );
    beacon.position.set(0, electronRadius + 0.72, -1.9);
    playerElectron.add(beacon);

    const beaconHit = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 10, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    beaconHit.position.copy(beacon.position);
    playerElectron.add(beaconHit);

    scene.add(playerElectron);

    this.interactables.push({
      mesh: beaconHit,
      maxDist: 4.0,
      getPrompt: () => (this.atomState && this.atomState.phase === 'landed' ? '[E] Shift Back to The House' : null),
      onInteract: (cb) => {
        playSfx('chime', { volume: 0.6 });
        cb.onRestartJourney();
      },
    });

    // 4. Shimmering Quantum Starfield / Subatomic Field Particles
    const starCount = 700;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 45 + Math.random() * 140;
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
      new THREE.PointsMaterial({ color: '#9ee8ff', size: 0.55, transparent: true, opacity: 0.72 })
    );
    scene.add(stars);

    this.scene = scene;
    this.atomState = {
      nucleusGroup,
      playerElectron,
      beacon,
      siblingElectrons,
      orbitRadius,
      electronRadius,
      orbitAngle: 0.25,
      orbitSpeed: 0.14,
      localX: 0,
      localZ: 0.6,
      phase: fromMicroscope ? 'microscope' : 'landed',
      fallT: 0,
      fallStartPos: new THREE.Vector3(0, 48, 22),
    };

    // Place electron at starting orbital angle
    playerElectron.position.set(
      Math.cos(this.atomState.orbitAngle) * orbitRadius,
      0,
      Math.sin(this.atomState.orbitAngle) * orbitRadius
    );

    if (fromMicroscope) {
      // Hovering high above the atom inside the circular microscope eyepiece!
      this.camera.position.set(0, 48, 22);
      this.camera.lookAt(0, 0, 0);
    } else {
      // Direct jump via Dimensions menu -> stand right on the orbiting electron facing the Nucleus!
      this.eyeHeight = 1.65;
      this.yaw = Math.atan2(playerElectron.position.x, playerElectron.position.z);
      this.pitch = -0.14;
    }
  }

  /** Triggered by app.js right as the microscope lens shatters open! */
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

    // Gentle cloud drift on the Mountaintop
    if (this.activeDim === 'mountain' && this.cloudGroup) {
      this.cloudGroup.rotation.y += dt * 0.008;
    }

    // Animate Atom & handle Microscope -> Falling -> Standing on Electron!
    if (this.activeDim === 'atom' && this.atomState) {
      return this.updateAtom(dt, input, callbacks);
    }

    // Handle choreographed camera animations (stepping out of house, pulling back from lab coat, leaning into microscope)
    if (this.camAnim) {
      const a = this.camAnim;
      a.t += dt;
      const u = clamp(a.t / a.dur, 0, 1);
      // Smooth cubic ease-in-out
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

    // Standard smooth first-person movement (Acts II, III, IV)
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

    // Subtle elevation adjustment on the Street porch steps
    let groundY = 0;
    if (this.activeDim === 'street' && this.pos.z > 2.95) {
      groundY = 0.36;
    } else if (this.activeDim === 'street' && this.pos.z > 2.45) {
      groundY = 0.18;
    }

    // Natural head bob & varied real surface footsteps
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

    const prompt = this.checkInteractables(input, callbacks);
    this.renderer.render(this.scene, this.camera);
    return { prompt };
  }

  updateAtom(dt, input, callbacks) {
    const st = this.atomState;

    // Spin nucleus & orbit sibling electrons
    st.nucleusGroup.rotation.y += dt * 0.42;
    st.nucleusGroup.rotation.x += dt * 0.18;
    const pulse = 1 + Math.sin(this.time * 2.6) * 0.035;
    st.nucleusGroup.scale.setScalar(pulse);
    st.beacon.rotation.y += dt * 1.4;

    for (const sib of st.siblingElectrons) {
      sib.angle += dt * sib.speed;
      sib.mesh.position.set(
        Math.cos(sib.angle) * st.orbitRadius,
        Math.sin(sib.angle) * st.orbitRadius,
        0
      );
    }

    // Orbit YOUR electron smoothly around the Nucleus
    st.orbitAngle += dt * st.orbitSpeed;
    const ex = Math.cos(st.orbitAngle) * st.orbitRadius;
    const ez = Math.sin(st.orbitAngle) * st.orbitRadius;
    st.playerElectron.position.set(ex, 0, ez);

    // Orient electron slightly toward the nucleus
    st.playerElectron.rotation.y = -st.orbitAngle;

    if (st.phase === 'microscope') {
      // Looking down into the glowing atom through the microscope lens
      const sway = Math.sin(this.time * 0.7) * 1.2;
      this.camera.position.set(sway, 46, 20);
      this.camera.lookAt(0, 0, 0);
      this.renderer.render(this.scene, this.camera);
      return { prompt: null };
    }

    if (st.phase === 'falling') {
      st.fallT += dt;
      const dur = 2.15;
      const u = clamp(st.fallT / dur, 0, 1);
      // Accelerating fall with smooth landing cushion at the very end
      const ease = u < 0.78 ? Math.pow(u / 0.78, 2.2) * 0.88 : 0.88 + (1 - Math.pow(1 - (u - 0.78) / 0.22, 3)) * 0.12;
      const landingPos = new THREE.Vector3(ex, st.electronRadius + 1.65, ez);
      this.camera.position.lerpVectors(st.fallStartPos, landingPos, ease);

      // Dramatic FOV stretch while falling!
      this.camera.fov = 64 + Math.sin(u * Math.PI) * 24;
      this.camera.updateProjectionMatrix();

      // Gaze smoothly transitions from looking down at the electron to looking out at the colossal Nucleus
      const lookTarget = new THREE.Vector3().lerpVectors(
        new THREE.Vector3(ex, st.electronRadius, ez),
        new THREE.Vector3(0, 2.5, 0),
        clamp((u - 0.55) / 0.45, 0, 1)
      );
      this.camera.lookAt(lookTarget);
      this.renderer.render(this.scene, this.camera);

      if (u >= 1) {
        st.phase = 'landed';
        this.camera.fov = 64;
        this.camera.updateProjectionMatrix();
        this.yaw = Math.atan2(ex, ez);
        this.pitch = -0.10;
        playFootstep('quantum', { volume: 0.48 });
        playSfx('chime', { volume: 0.52 });
        callbacks.onLandedOnElectron();
      }
      return { prompt: null };
    }

    // PHASE: 'landed' — Walk freely across the curved top surface of the orbiting Electron!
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
      // Keep player safely on the curved upper cap of the electron sphere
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

    const prompt = this.checkInteractables(input, callbacks);
    this.renderer.render(this.scene, this.camera);
    return { prompt };
  }

  checkInteractables(input, callbacks) {
    if (!this.interactables.length) return null;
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

      // Generous proximity fallback when facing generally toward the object
      const worldPos = new THREE.Vector3();
      item.mesh.getWorldPosition(worldPos);
      const d = camPos.distanceTo(worldPos);
      if (d <= item.maxDist * 0.85 && d < bestDist) {
        const dir = worldPos.sub(camPos).normalize();
        const look = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
        if (dir.dot(look) > 0.72) {
          best = { item, prompt };
          bestDist = d;
        }
      }
    }

    if (best && input.consumeInteract()) {
      best.item.onInteract(callbacks);
    }
    return best ? best.prompt : null;
  }
}
