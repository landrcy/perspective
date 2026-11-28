/* ==========================================================================
   world-3d.js — Three.js Engine for Dimensions II, IV, and V
     - Dimension II (room): Sunlit minimalist 3D living room + LIVE CRT TV
       streaming Dimension I's 2D Pixel House CanvasTexture!
     - Dimension IV (corridor): Superliminal-style Forced-Perspective Hallway
       where holding & placing the Cube scales it by gaze distance!
     - Dimension V (horizon): Realistic sunlit 3D sky-terrace over a golden
       shimmering ocean with 4 live Perspective Monolith Windows!
   ========================================================================== */

import * as THREE from 'three';
import { playSfx } from './sfx.js';

export class World3D {
  constructor(canvas, pixelHouse) {
    this.canvas = canvas;
    this.pixelHouse = pixelHouse;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.08, 220);
    this.raycaster = new THREE.Raycaster();

    // Live CanvasTexture wired straight to Dimension I's 240x150 Pixel House!
    this.tvTexture = new THREE.CanvasTexture(pixelHouse.canvas);
    this.tvTexture.magFilter = THREE.NearestFilter;
    this.tvTexture.minFilter = THREE.NearestFilter;
    this.tvTexture.colorSpace = THREE.SRGBColorSpace;

    this.blueprintTexture = this.makeBlueprintTexture();

    this.scenes = {
      room: this.buildLivingRoom(),
      corridor: this.buildCorridor(),
      horizon: this.buildHorizon(),
    };

    this.activeKey = 'room';
    this.player = {
      pos: new THREE.Vector3(0, 1.62, 0.2),
      velY: 0,
      yaw: 0,
      pitch: 0,
      grounded: true,
      stepTimer: 0,
    };

    // Forced-perspective cube state (Dimension IV)
    this.heldCube = false;
    this.grabDist = 2.0;
    this.grabScale = 0.55;

    // Cinematic pull-out-of-TV animation state
    this.tvPullout = { active: false, t: 0 };

    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  makeBlueprintTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 176;
    const g = c.getContext('2d');
    g.fillStyle = '#0e2545';
    g.fillRect(0, 0, 256, 176);
    g.strokeStyle = 'rgba(220,238,255,0.22)';
    for (let x = 0; x < 256; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 176); g.stroke(); }
    for (let y = 0; y < 176; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
    g.strokeStyle = '#eef6ff';
    g.lineWidth = 3;
    g.strokeRect(24, 24, 208, 128);
    g.beginPath(); g.moveTo(132, 24); g.lineTo(132, 108); g.stroke();
    g.fillStyle = '#e8c783';
    g.fillRect(128, 110, 8, 22);
    g.font = 'bold 12px monospace';
    g.fillStyle = '#eef6ff';
    g.fillText('PLAN 03', 34, 44);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /* ========================================================================
     DIMENSION II: Minimalist Sunlit 3D Living Room + LIVE CRT Television
     ======================================================================== */
  buildLivingRoom() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#e8e2d5');
    scene.fog = new THREE.Fog('#e8e2d5', 8, 22);

    const hemi = new THREE.HemisphereLight('#fffaf0', '#8d806e', 0.92);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff2d6', 1.55);
    sun.position.set(-4.5, 6.5, 3.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    // Subtle phosphor glow coming from the CRT TV!
    const tvLight = new THREE.PointLight('#ffecc4', 1.15, 5.5);
    tvLight.position.set(0, 1.35, -2.55);
    scene.add(tvLight);

    const wallMat = new THREE.MeshStandardMaterial({ color: '#f2ece0', roughness: 0.92 });
    const floorMat = new THREE.MeshStandardMaterial({ color: '#b79873', roughness: 0.78 });
    const woodMat = new THREE.MeshStandardMaterial({ color: '#6b4e37', roughness: 0.65 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#242321', roughness: 0.55 });
    const sofaMat = new THREE.MeshStandardMaterial({ color: '#b85c42', roughness: 0.88 });

    // Floor & Ceiling
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 8), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(9, 8), wallMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = 3.8;
    scene.add(ceil);

    // 4 Walls
    const mkWall = (w, h, x, y, z, ry) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
      m.position.set(x, y, z);
      m.rotation.y = ry;
      m.receiveShadow = true;
      scene.add(m);
    };
    mkWall(9, 3.8, 0, 1.9, -4, 0);
    mkWall(9, 3.8, 0, 1.9, 4, Math.PI);
    mkWall(8, 3.8, -4.5, 1.9, 0, Math.PI / 2);
    mkWall(8, 3.8, 4.5, 1.9, 0, -Math.PI / 2);

    // Sunlit window on West wall
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.9, 2.2), darkMat);
    winFrame.position.set(-4.46, 2.0, -0.4);
    scene.add(winFrame);
    const winGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.04, 1.74),
      new THREE.MeshBasicMaterial({ color: '#dcebf2' })
    );
    winGlass.position.set(-4.41, 2.0, -0.4);
    winGlass.rotation.y = Math.PI / 2;
    scene.add(winGlass);

    // Mid-century TV Stand (North wall, z = -3.35)
    const stand = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.72, 0.82), woodMat);
    stand.position.set(0, 0.36, -3.35);
    stand.castShadow = true;
    stand.receiveShadow = true;
    scene.add(stand);

    // Retro CRT Television Housing
    const tvBody = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.06, 0.76), darkMat);
    tvBody.position.set(0, 1.25, -3.38);
    tvBody.castShadow = true;
    scene.add(tvBody);

    // LIVE 2D Pixel House Screen mounted on the front of the CRT TV!!
    const tvScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.24, 0.78),
      new THREE.MeshBasicMaterial({ map: this.tvTexture })
    );
    tvScreen.position.set(0, 1.27, -2.99);
    tvScreen.userData = { interact: 'tv', label: '[E] Look Closer at the TV' };
    scene.add(tvScreen);

    // Minimalist Rug + Coffee Table + Terracotta Sofa (echoing the 2D Pixel House!)
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 2.6),
      new THREE.MeshStandardMaterial({ color: '#ddd4c1', roughness: 0.95 })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.01, 0.4);
    rug.receiveShadow = true;
    scene.add(rug);

    const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.95), sofaMat);
    sofaBase.position.set(0, 0.28, 2.35);
    sofaBase.castShadow = true;
    sofaBase.receiveShadow = true;
    scene.add(sofaBase);
    const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 0.25), sofaMat);
    sofaBack.position.set(0, 0.72, 2.72);
    sofaBack.castShadow = true;
    scene.add(sofaBack);

    const table = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 0.65), woodMat);
    table.position.set(0, 0.44, 0.8);
    table.castShadow = true;
    table.receiveShadow = true;
    scene.add(table);

    // Framed Architectural Blueprint on East Wall (Gateway to Dimension III!)
    const bpFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.28, 1.82), darkMat);
    bpFrame.position.set(4.45, 1.68, -0.2);
    scene.add(bpFrame);
    const bpArt = new THREE.Mesh(
      new THREE.PlaneGeometry(1.66, 1.12),
      new THREE.MeshBasicMaterial({ map: this.blueprintTexture })
    );
    bpArt.position.set(4.40, 1.68, -0.2);
    bpArt.rotation.y = -Math.PI / 2;
    bpArt.userData = { interact: 'blueprint', label: '[E] Step Into Architectural Blueprint' };
    scene.add(bpArt);

    // Subtle brass lamp in corner
    const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.75, 10), darkMat);
    lampPole.position.set(-3.4, 0.88, -3.1);
    scene.add(lampPole);
    const lampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.28, 0.36, 14),
      new THREE.MeshStandardMaterial({ color: '#f3d58d', emissive: '#e5a957', emissiveIntensity: 0.45 })
    );
    lampShade.position.set(-3.4, 1.85, -3.1);
    scene.add(lampShade);

    const interactables = [tvScreen, bpArt];
    return {
      scene,
      interactables,
      bounds: { minX: -4.0, maxX: 4.0, minZ: -2.45, maxZ: 1.65 },
      colliders: [{ x: 0, z: 0.8, hw: 0.85, hd: 0.55 }],
    };
  }

  /* ========================================================================
     DIMENSION IV: Forced-Perspective Hallway (Superliminal Scaling Puzzle!)
     ======================================================================== */
  buildCorridor() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#dfe3e8');
    scene.fog = new THREE.Fog('#dfe3e8', 10, 32);

    const hemi = new THREE.HemisphereLight('#ffffff', '#7e8691', 0.95);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight('#fff5e4', 1.45);
    sun.position.set(4, 10, 4);
    sun.castShadow = true;
    scene.add(sun);

    const concrete = new THREE.MeshStandardMaterial({ color: '#eaedf0', roughness: 0.88 });
    const floorMat = new THREE.MeshStandardMaterial({ color: '#cfd5dc', roughness: 0.78 });
    const ledgeMat = new THREE.MeshStandardMaterial({ color: '#b9c2cc', roughness: 0.72 });

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 22), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(10, 22), concrete);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = 6.2;
    scene.add(ceil);

    const surfaces = [floor];
    const addWall = (w, h, x, y, z, ry) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), concrete);
      m.position.set(x, y, z);
      m.rotation.y = ry;
      m.receiveShadow = true;
      scene.add(m);
      surfaces.push(m);
    };
    addWall(10, 6.2, 0, 3.1, -11, 0);
    addWall(10, 6.2, 0, 3.1, 11, Math.PI);
    addWall(22, 6.2, -5, 3.1, 0, Math.PI / 2);
    addWall(22, 6.2, 5, 3.1, 0, -Math.PI / 2);

    // High Elevated Ledge at the far North end (y = 1.95m — requires scaling the Cube to climb!)
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(10, 1.95, 4.4), ledgeMat);
    ledge.position.set(0, 0.975, -8.8);
    ledge.receiveShadow = true;
    ledge.castShadow = true;
    scene.add(ledge);
    surfaces.push(ledge);

    // Sunlit Horizon Doorway atop the high ledge!
    const doorGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 2.75),
      new THREE.MeshBasicMaterial({ color: '#fff4d6' })
    );
    doorGlow.position.set(0, 1.95 + 1.38, -10.94);
    doorGlow.userData = { interact: 'horizon_door', label: '[E] Step Out to The Horizon' };
    scene.add(doorGlow);

    const doorLight = new THREE.PointLight('#ffdf9e', 2.2, 10);
    doorLight.position.set(0, 3.4, -10.2);
    scene.add(doorLight);

    // The Superliminal Forced-Perspective Cube!
    const cubeMat = new THREE.MeshStandardMaterial({
      color: '#d99a4e',
      roughness: 0.42,
      metalness: 0.08,
    });
    const cube = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), cubeMat);
    cube.scale.setScalar(0.55);
    cube.position.set(0, 0.275, 2.2);
    cube.castShadow = true;
    cube.receiveShadow = true;
    cube.userData = { interact: 'cube', label: '[E / Click] Pick Up Perspective Cube' };
    scene.add(cube);

    return {
      scene,
      cube,
      surfaces,
      ledgeY: 1.95,
      ledgeMinZ: -6.6,
      interactables: [cube, doorGlow],
      bounds: { minX: -4.4, maxX: 4.4, minZ: -10.3, maxZ: 9.8 },
    };
  }

  /* ========================================================================
     DIMENSION V: The Realistic Sunlit 3D Horizon (Gallery of All Perspectives)
     ======================================================================== */
  buildHorizon() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#d9c7ad');
    scene.fog = new THREE.FogExp2('#e4d2b7', 0.018);

    const hemi = new THREE.HemisphereLight('#fff5e0', '#6d7a88', 1.05);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#ffdca8', 2.1);
    sun.position.set(16, 12, -28);
    sun.castShadow = true;
    scene.add(sun);

    // Warm golden-hour sun sphere on the horizon
    const sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 24, 24),
      new THREE.MeshBasicMaterial({ color: '#fff3d1' })
    );
    sunOrb.position.set(22, 14, -90);
    scene.add(sunOrb);

    // Endless calm shimmering ocean below the terrace
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(320, 320),
      new THREE.MeshStandardMaterial({
        color: '#6e8c9e',
        roughness: 0.22,
        metalness: 0.35,
      })
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -0.35;
    scene.add(ocean);

    // Minimalist sunlit travertine stone terrace
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#efe8da', roughness: 0.72 });
    const terrace = new THREE.Mesh(new THREE.CylinderGeometry(11, 11.4, 0.7, 48), stoneMat);
    terrace.position.y = -0.35;
    terrace.receiveShadow = true;
    scene.add(terrace);

    // 4 Floating Perspective Monolith Windows looking back at previous worlds!
    const monolithSpecs = [
      { id: 'house',     x: -4.8, z: -4.8, ry: 0.55,  mat: new THREE.MeshBasicMaterial({ map: this.tvTexture }), label: '[E] Revisit I · The Pixel House' },
      { id: 'room',      x: -1.7, z: -6.4, ry: 0.18,  mat: new THREE.MeshStandardMaterial({ color: '#e3d5be', emissive: '#b85c42', emissiveIntensity: 0.22 }), label: '[E] Revisit II · The 3D Room' },
      { id: 'blueprint', x: 1.7,  z: -6.4, ry: -0.18, mat: new THREE.MeshBasicMaterial({ map: this.blueprintTexture }), label: '[E] Revisit III · The Blueprint' },
      { id: 'corridor',  x: 4.8,  z: -4.8, ry: -0.55, mat: new THREE.MeshStandardMaterial({ color: '#dfe3e8', emissive: '#d99a4e', emissiveIntensity: 0.28 }), label: '[E] Revisit IV · The Corridor' },
    ];

    const interactables = [];
    const monoliths = [];
    const frameMat = new THREE.MeshStandardMaterial({ color: '#262522', roughness: 0.45 });

    for (const m of monolithSpecs) {
      const grp = new THREE.Group();
      grp.position.set(m.x, 2.2, m.z);
      grp.rotation.y = m.ry;

      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 0.14), frameMat);
      frame.castShadow = true;
      grp.add(frame);

      const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.3), m.mat);
      pane.position.z = 0.08;
      pane.userData = { interact: 'revisit', targetDim: m.id, label: m.label };
      grp.add(pane);

      scene.add(grp);
      monoliths.push({ grp, baseY: 2.2, phase: m.x });
      interactables.push(pane);
    }

    return { scene, ocean, monoliths, interactables, radius: 10.2 };
  }

  /* ========================================================================
     Enter 3D Dimensions & Trigger Iconic Pull-Out-Of-CRT-TV Transition!
     ======================================================================== */
  enterDimension(key, { fromTV = false } = {}) {
    this.activeKey = key;
    this.heldCube = false;
    this.player.velY = 0;
    this.player.grounded = true;

    if (key === 'room') {
      if (fromTV) {
        // Start pressed right against the CRT TV screen & pull smoothly out into the room!
        this.player.pos.set(0, 1.28, -2.85);
        this.player.yaw = Math.PI; // Facing into the 3D room (away from TV so turning around reveals it!)
        this.player.pitch = 0;
        this.tvPullout = { active: true, t: 0 };
      } else {
        this.player.pos.set(0, 1.62, 0.2);
        this.player.yaw = 0; // Facing TV
        this.player.pitch = 0;
        this.tvPullout = { active: false, t: 1 };
      }
    } else if (key === 'corridor') {
      this.player.pos.set(0, 1.62, 7.6);
      this.player.yaw = 0;
      this.player.pitch = 0;
      const c = this.scenes.corridor.cube;
      c.scale.setScalar(0.55);
      c.position.set(0, 0.275, 2.2);
    } else if (key === 'horizon') {
      this.player.pos.set(0, 1.62, 5.2);
      this.player.yaw = 0;
      this.player.pitch = 0.05;
    }
  }

  rotateLook(dx, dy) {
    if (this.tvPullout.active) return;
    this.player.yaw -= dx * 0.0024;
    this.player.pitch = Math.max(-1.25, Math.min(1.25, this.player.pitch - dy * 0.0024));
  }

  update(dt, input, callbacks) {
    // Keep live CRT TV CanvasTexture synced with Dimension I's 2D Pixel House!
    this.tvTexture.needsUpdate = true;

    // 1. Iconic Pull-Out-Of-CRT-TV camera glide!
    if (this.activeKey === 'room' && this.tvPullout.active) {
      this.tvPullout.t = Math.min(1, this.tvPullout.t + dt * 0.65);
      const u = 1 - Math.pow(1 - this.tvPullout.t, 3);
      this.player.pos.set(0, 1.28 + u * 0.34, -2.85 + u * 2.55);
      this.player.yaw = Math.PI; // Emerge facing into the room — then player turns around to see the TV!
      this.player.pitch = 0;
      if (this.tvPullout.t >= 1) {
        this.tvPullout.active = false;
        callbacks.onStory('You stepped out of the screen. Turn around.');
      }
    } else {
      this.updateMovement(dt, input);
    }

    // Gentle floating monoliths in Dimension V
    if (this.activeKey === 'horizon') {
      const t = performance.now() * 0.001;
      for (const m of this.scenes.horizon.monoliths) {
        m.grp.position.y = m.baseY + Math.sin(t * 1.1 + m.phase) * 0.14;
      }
    }

    // Sync Three.js camera
    this.camera.position.copy(this.player.pos);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.player.yaw;
    this.camera.rotation.x = this.player.pitch;

    // Update held Superliminal Perspective Cube!
    if (this.activeKey === 'corridor' && this.heldCube) {
      this.updateHeldCube();
    }

    // Raycast interactables under crosshair
    const prompt = this.checkInteraction(input, callbacks);

    const activeScene = this.scenes[this.activeKey].scene;
    this.renderer.render(activeScene, this.camera);
    return { prompt };
  }

  updateMovement(dt, input) {
    // Keyboard turn fallback for trackpad users (Q / ArrowLeft / ArrowRight)
    if (input.has('ArrowLeft')) this.player.yaw += dt * 1.9;
    if (input.has('ArrowRight')) this.player.yaw -= dt * 1.9;

    const fwd = (input.has('KeyW') || input.has('ArrowUp') ? 1 : 0) - (input.has('KeyS') || input.has('ArrowDown') ? 1 : 0);
    const strafe = (input.has('KeyD') ? 1 : 0) - (input.has('KeyA') ? 1 : 0);

    const speed = 3.8;
    const sinY = Math.sin(this.player.yaw);
    const cosY = Math.cos(this.player.yaw);
    let vx = (-sinY * fwd + cosY * strafe);
    let vz = (-cosY * fwd - sinY * strafe);
    const len = Math.hypot(vx, vz);
    if (len > 0.001) {
      vx = (vx / len) * speed;
      vz = (vz / len) * speed;
      this.player.stepTimer -= dt;
      if (this.player.grounded && this.player.stepTimer <= 0) {
        this.player.stepTimer = 0.38;
        playSfx(this.activeKey === 'room' ? 'stepWood' : 'stepSoft', { volume: 0.22, pitchVar: 0.12 });
      }
    }

    // Jump & Gravity
    if (input.has('Space') && this.player.grounded) {
      this.player.velY = 5.4;
      this.player.grounded = false;
    }
    this.player.velY -= 14.5 * dt;

    let nx = this.player.pos.x + vx * dt;
    let nz = this.player.pos.z + vz * dt;
    let ny = this.player.pos.y + this.player.velY * dt;

    // Ground height (supports climbing the scaled Perspective Cube & high ledge in Dimension IV!)
    let groundY = 1.62;
    if (this.activeKey === 'corridor') {
      const cor = this.scenes.corridor;
      if (nz < cor.ledgeMinZ) {
        if (this.player.pos.y >= cor.ledgeY + 0.9) {
          groundY = cor.ledgeY + 1.62;
        } else {
          nz = Math.max(nz, cor.ledgeMinZ);
        }
      }
      // Check standing on top of the Perspective Cube!
      if (!this.heldCube) {
        const c = cor.cube;
        const half = c.scale.x * 0.5 + 0.22;
        if (Math.abs(nx - c.position.x) < half && Math.abs(nz - c.position.z) < half) {
          const cubeTop = c.position.y + c.scale.y * 0.5;
          if (this.player.pos.y >= cubeTop + 0.65) {
            groundY = Math.max(groundY, cubeTop + 1.62);
          }
        }
      }
    }

    if (ny <= groundY) {
      ny = groundY;
      this.player.velY = 0;
      this.player.grounded = true;
    }

    // Clamp to dimension bounds
    const dim = this.scenes[this.activeKey];
    if (dim.bounds) {
      nx = Math.max(dim.bounds.minX, Math.min(dim.bounds.maxX, nx));
      nz = Math.max(dim.bounds.minZ, Math.min(dim.bounds.maxZ, nz));
    } else if (dim.radius) {
      const r = Math.hypot(nx, nz);
      if (r > dim.radius) {
        nx = (nx / r) * dim.radius;
        nz = (nz / r) * dim.radius;
      }
    }

    this.player.pos.set(nx, ny, nz);
  }

  updateHeldCube() {
    const cor = this.scenes.corridor;
    const cube = cor.cube;
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const hits = this.raycaster.intersectObjects(cor.surfaces, false);
    const hitDist = hits.length > 0 ? Math.min(11.5, hits[0].distance) : 6.0;

    // REAL SUPERLIMINAL SCALING: Apparent size stays constant -> 3D size scales with surface distance!
    const ratio = hitDist / Math.max(0.8, this.grabDist);
    const newScale = Math.max(0.32, Math.min(2.15, this.grabScale * ratio));
    const placeDist = Math.max(1.0, hitDist - newScale * 0.65);

    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const targetPos = this.camera.position.clone().addScaledVector(dir, placeDist);
    targetPos.y = Math.max(newScale * 0.5, targetPos.y);
    targetPos.x = Math.max(-4.3 + newScale * 0.5, Math.min(4.3 - newScale * 0.5, targetPos.x));
    targetPos.z = Math.max(-10.1 + newScale * 0.5, Math.min(9.5 - newScale * 0.5, targetPos.z));

    cube.scale.lerp(new THREE.Vector3(newScale, newScale, newScale), 0.25);
    cube.position.lerp(targetPos, 0.28);
  }

  checkInteraction(input, callbacks) {
    const dim = this.scenes[this.activeKey];
    if (this.activeKey === 'corridor' && this.heldCube) {
      if (input.consumeInteract()) {
        this.heldCube = false;
        const cube = dim.cube;
        // Settle cleanly onto floor (or ledge if dropped on ledge)
        const floorY = cube.position.z < dim.ledgeMinZ ? dim.ledgeY : 0;
        cube.position.y = floorY + cube.scale.y * 0.5;
        playSfx('drop', { volume: 0.5 });
      }
      return '[E / Click] Release Cube — Look Far to Grow, Close to Shrink';
    }

    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const hits = this.raycaster.intersectObjects(dim.interactables || [], false);
    if (!hits.length || hits[0].distance > 6.5) return null;

    const obj = hits[0].object;
    const act = obj.userData?.interact;
    if (!act) return null;

    if (input.consumeInteract()) {
      if (act === 'tv') {
        playSfx('click', { volume: 0.35 });
        callbacks.onStory('The little pixel house is still running inside the glass. The door is still open.');
      } else if (act === 'blueprint') {
        callbacks.onEnterBlueprint();
      } else if (act === 'cube') {
        this.heldCube = true;
        this.grabDist = Math.max(1.0, hits[0].distance);
        this.grabScale = obj.scale.x;
        playSfx('pickup', { volume: 0.45 });
        callbacks.onStory('Perspective is reality. Look at the far wall to make it giant.');
      } else if (act === 'horizon_door') {
        callbacks.onEnterHorizon();
      } else if (act === 'revisit') {
        callbacks.onJumpDimension(obj.userData.targetDim);
      }
    }

    return obj.userData.label || null;
  }
}
