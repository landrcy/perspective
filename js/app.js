/* ==========================================================================
   app.js — Perspective Master Controller (6-Act Linear Zero-Cut Journey)
     Title -> Live 2D Pixel House inside CRT TV 'E' -> Zoom straight in
     I     -> The House       (2D Pixel Art -> open doorway shows live 3D Street)
     II    -> The Street      (Real 3D house -> long street -> table with Blueprint)
     III   -> The Blueprint   (Pull up Blueprint -> crinkled top-down drafting world
                               -> slide wall B-2 -> pinned Mountaintop Photograph)
     IV    -> The Mountaintop (Photograph fills frame -> gravelly 360° alpine summit
                               -> Parachute first -> Goggles -> corner whiteout)
     V     -> The Laboratory  (Whiteout clears on Lab Coat -> pull back ->
                               put on Lab Coat -> Advanced Microscope)
     VI    -> The Atom        (Eyepiece iris closes -> glass cracks & shatters ->
                               fall onto orbiting Electron -> Roll Credits)
   Mouse Lock: Always stays locked across transitions (never calls exitPointerLock!)
   ========================================================================== */

import { PixelHouse } from './pixel-house.js';
import { BlueprintDimension } from './blueprint-dim.js';
import { World3D } from './world-3d.js';
import { playSfx, setDimensionMusic, setMuted, isMuted } from './sfx.js';

const stage = document.getElementById('stage');
const canvas3d = document.getElementById('canvas-3d');
const canvas2d = document.getElementById('canvas-2d');
const ctx2d = canvas2d.getContext('2d');
const titleTvCanvas = document.getElementById('title-tv-canvas');
const titleTvCtx = titleTvCanvas ? titleTvCanvas.getContext('2d') : null;
const crtFrame = document.getElementById('crt-frame-overlay');
const blueprintPortal = document.getElementById('blueprint-portal');
const bpPortalCanvas = document.getElementById('blueprint-portal-canvas');
const bpPortalCtx = bpPortalCanvas ? bpPortalCanvas.getContext('2d') : null;
const photoPortal = document.getElementById('photo-portal');
const gogglesOverlay = document.getElementById('goggles-overlay');
const whiteVeil = document.getElementById('white-veil');
const microscopeOverlay = document.getElementById('microscope-overlay');
const selectionEye = document.getElementById('selection-eye');
const creditsOverlay = document.getElementById('credits-overlay');
const crosshair = document.getElementById('crosshair');
const storyEl = document.getElementById('story-line');
const promptEl = document.getElementById('interact-prompt');
const controlsHint = document.getElementById('controls-hint');
const dimNumEl = document.getElementById('dim-num');
const dimNameEl = document.getElementById('dim-name');
const gearPill = document.getElementById('gear-pill');
const titleScreen = document.getElementById('title-screen');

const DIMENSIONS = {
  house:     { num: 'I',   name: 'The House',       mode: '2d', hint: 'A / D Move · E Interact' },
  street:    { num: 'II',  name: 'The Street',      mode: '3d', hint: 'WASD Move · Mouse Look · E / Click Interact' },
  blueprint: { num: 'III', name: 'The Blueprint',   mode: '2d', hint: 'WASD Move · E Interact' },
  mountain:  { num: 'IV',  name: 'The Mountaintop', mode: '3d', hint: 'WASD Walk to Edge · Mouse Look · E / Click Interact' },
  lab:       { num: 'V',   name: 'The Laboratory',  mode: '3d', hint: 'WASD Move · Mouse Look · E / Click Interact' },
  atom:      { num: 'VI',  name: 'The Atom',        mode: '3d', hint: 'WASD Walk the Electron · Mouse Look' },
};

const pixelHouse = new PixelHouse();
const blueprint = new BlueprintDimension();
const world3d = new World3D(canvas3d);

let started = false;
let currentDim = 'house';
let transitioning = false;
let streetPreviewReady = false;
let creditsRolling = false;
let storyTimer = null;
let lastBlitRect = { dx: 0, dy: 0, dw: 1280, dh: 720, scale: 4 };

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ==========================================================================
   Persistent Pointer Lock & Input Manager (Mouse ALWAYS stays locked!)
   ========================================================================== */
const keys = new Set();
let interactQueued = false;

const input = {
  has: (code) => keys.has(code),
  consumeInteract: () => {
    if (!interactQueued) return false;
    interactQueued = false;
    return true;
  },
};

function requestMouseLock() {
  if (creditsRolling) return;
  if (document.pointerLockElement === stage) return;
  try {
    const p = stage.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (_) {}
}

window.addEventListener('keydown', (e) => {
  if (!started && (e.code === 'Space' || e.code === 'Enter')) {
    startGame();
    return;
  }
  if (e.code === 'KeyE' && !e.repeat) {
    interactQueued = true;
  }
  keys.add(e.code);
});

window.addEventListener('keyup', (e) => keys.delete(e.code));

// Clicking anywhere on the stage locks the mouse (and interacts when already locked!)
stage.addEventListener('pointerdown', (e) => {
  if (!started || creditsRolling) return;
  if (e.target.closest('button')) return;

  if (document.pointerLockElement !== stage) {
    requestMouseLock();
    // Still allow immediate interaction if clicking in 3D while hovering an object
    if (!transitioning && DIMENSIONS[currentDim].mode === '3d') {
      interactQueued = true;
    }
    return;
  }

  if (!transitioning) {
    interactQueued = true;
  }
});

window.addEventListener('pointermove', (e) => {
  if (!started || creditsRolling || DIMENSIONS[currentDim].mode !== '3d') return;
  if (document.pointerLockElement === stage) {
    world3d.rotateLook(e.movementX, e.movementY);
  }
});

/* ==========================================================================
   HUD, Gray Animated Eye Outline & Zero-Cut Perspective Transitions
   ========================================================================== */
function showStory(text, durationMs = 5200) {
  clearTimeout(storyTimer);
  storyEl.textContent = text;
  storyEl.classList.add('visible');
  storyTimer = setTimeout(() => storyEl.classList.remove('visible'), durationMs);
}

function setGearBadge(label) {
  if (!label) {
    gearPill.hidden = true;
    gearPill.textContent = '';
  } else {
    gearPill.textContent = label;
    gearPill.hidden = false;
  }
}

function updateHudForDim(dimKey) {
  const info = DIMENSIONS[dimKey];
  dimNumEl.textContent = info.num;
  dimNameEl.textContent = info.name;
  controlsHint.textContent = info.hint;
  crosshair.hidden = info.mode !== '3d' || creditsRolling;
  canvas2d.hidden = info.mode !== '2d';
  canvas2d.style.opacity = info.mode === '2d' ? '1' : '0';
  crtFrame.classList.toggle('active', dimKey === 'house');
}

function updateSelectionEye(targetScreen, active) {
  if (!active || !targetScreen || transitioning || creditsRolling) {
    selectionEye.classList.remove('active');
    return;
  }
  const cx = Math.max(64, Math.min(window.innerWidth - 64, targetScreen.x));
  const cy = Math.max(48, Math.min(window.innerHeight - 48, targetScreen.y));
  selectionEye.style.left = `${cx.toFixed(1)}px`;
  selectionEye.style.top = `${cy.toFixed(1)}px`;
  selectionEye.classList.add('active');
}

/* ZERO-CUT Transition I -> II: Zoom straight through the transparent open 2D doorway onto the 3D porch */
async function transitionHouseToStreet() {
  if (transitioning) return;
  transitioning = true;
  selectionEye.classList.remove('active');
  playSfx('shift', { volume: 0.36 });

  if (!streetPreviewReady) {
    world3d.enterDimension('street', { fromHouse: true });
    streetPreviewReady = true;
  }

  const doorCenterX = lastBlitRect.dx + 212 * lastBlitRect.scale;
  const doorCenterY = lastBlitRect.dy + 97 * lastBlitRect.scale;
  canvas2d.style.transformOrigin = `${doorCenterX.toFixed(1)}px ${doorCenterY.toFixed(1)}px`;

  currentDim = 'street';
  setGearBadge(null);
  setDimensionMusic('street');
  crtFrame.classList.remove('active');

  canvas2d.classList.add('door-zoom');
  await wait(1480);

  canvas2d.hidden = true;
  canvas2d.classList.remove('door-zoom');
  canvas2d.style.transformOrigin = '50% 50%';
  streetPreviewReady = false;

  updateHudForDim('street');
  transitioning = false;
  showStory('You step out onto the porch. Ahead, a long quiet street stretches toward a lone table.', 5800);
}

/* ZERO-CUT Transition II -> III: Pull up the Blueprint from the table -> unfolds to fill screen -> Crinkled Blueprint World */
async function transitionStreetToBlueprint() {
  if (transitioning) return;
  transitioning = true;
  selectionEye.classList.remove('active');

  // Render live snapshot of the crinkled Blueprint onto the rising portal card
  blueprint.reset();
  if (bpPortalCtx) {
    blueprint.render(bpPortalCtx, bpPortalCanvas.width, bpPortalCanvas.height);
  }

  blueprintPortal.classList.remove('expand', 'melt');
  blueprintPortal.classList.add('visible');
  await wait(60);

  playSfx('shift', { volume: 0.38 });
  blueprintPortal.classList.add('expand');
  await wait(2200);

  // Swap seamlessly into the live interactive crinkled Blueprint!
  currentDim = 'blueprint';
  setGearBadge(null);
  updateHudForDim('blueprint');
  setDimensionMusic('blueprint');

  blueprintPortal.classList.add('melt');
  await wait(900);
  blueprintPortal.classList.remove('visible', 'expand', 'melt');

  transitioning = false;
  showStory('The street flattens into crinkled blueprint paper. Slide partition B-2 to reach the pinned photograph.', 6000);
}

/* ZERO-CUT Transition III -> IV: Pinned Photograph lifts off the blueprint & fills frame -> Mountaintop */
async function transitionBlueprintToMountain() {
  if (transitioning) return;
  transitioning = true;
  selectionEye.classList.remove('active');

  photoPortal.classList.remove('expand', 'melt');
  photoPortal.classList.add('visible');
  await wait(80);

  playSfx('shift', { volume: 0.42 });
  photoPortal.classList.add('expand');
  setDimensionMusic('mountain'); // Dramatic piano shift for huge perspective moment!
  await wait(2450);

  currentDim = 'mountain';
  setGearBadge(null);
  world3d.enterDimension('mountain');
  updateHudForDim('mountain');

  photoPortal.classList.add('melt');
  await wait(1150);
  photoPortal.classList.remove('visible', 'expand', 'melt');

  transitioning = false;
  showStory('Loose gravel crunches beneath your boots. Walk to the cliff edge.', 5600);
}

/* ZERO-CUT Transition IV -> V: Goggles corner lens reflection floods white -> Camera pulls back from Lab Coat */
async function transitionMountainToLab() {
  if (transitioning) return;
  transitioning = true;
  selectionEye.classList.remove('active');

  gogglesOverlay.classList.remove('glint');
  gogglesOverlay.classList.add('lift');
  await wait(920);

  playSfx('shift', { volume: 0.40 });
  gogglesOverlay.classList.add('glint');
  await wait(1450);

  whiteVeil.classList.remove('slow-clear');
  whiteVeil.classList.add('active');
  await wait(650);

  gogglesOverlay.classList.remove('lift', 'glint');
  currentDim = 'lab';
  setGearBadge(null);
  world3d.enterDimension('lab', { fromWhiteout: true });
  updateHudForDim('lab');
  setDimensionMusic('lab');

  await wait(140);
  whiteVeil.classList.add('slow-clear');
  whiteVeil.classList.remove('active');
  await wait(1800);
  whiteVeil.classList.remove('slow-clear');

  transitioning = false;
  showStory('The white light resolves into crisp cotton. Take the lab coat.', 5500);
}

/* ZERO-CUT Transition V -> VI: Microscope eyepiece closes onto Atom -> Glass cracks & shatters -> Fall onto Electron! */
async function transitionLabToAtom() {
  if (transitioning) return;
  transitioning = true;
  selectionEye.classList.remove('active');

  crosshair.hidden = true;
  microscopeOverlay.classList.remove('crack-1', 'crack-2', 'shatter');
  microscopeOverlay.classList.add('active');
  await wait(320);

  currentDim = 'atom';
  setGearBadge(null);
  world3d.enterDimension('atom', { fromMicroscope: true });
  updateHudForDim('atom');
  crosshair.hidden = true;
  setDimensionMusic('atom'); // Dramatic piano swell as you peer into the Atom!
  showStory('Deep beneath the lens, a single atom spins in silence.', 3200);

  await wait(2000);
  playSfx('glassCrack', { volume: 0.72, pitchVar: 0.02 });
  microscopeOverlay.classList.add('crack-1');

  await wait(720);
  playSfx('glassCrack', { volume: 0.85, pitchVar: 0.08 });
  microscopeOverlay.classList.add('crack-2');
  await wait(380);

  playSfx('windFall', { volume: 0.72, pitchVar: 0 });
  microscopeOverlay.classList.add('shatter');
  world3d.triggerAtomFall();

  await wait(650);
  microscopeOverlay.classList.remove('active', 'crack-1', 'crack-2', 'shatter');
}

/* End Credits Roll over the live orbiting Atom! */
function rollEndCredits() {
  if (creditsRolling) return;
  creditsRolling = true;
  crosshair.hidden = true;
  selectionEye.classList.remove('active');
  document.getElementById('bottom-hud').hidden = true;
  creditsOverlay.classList.add('rolling');
}

/* ==========================================================================
   ZERO-CUT Title Screen Start (Locks mouse immediately & zooms into live CRT TV!)
   ========================================================================== */
let starting = false;

function startGame() {
  if (started || starting) return;
  starting = true;

  // Lock mouse right on the opening click so it stays locked through every transition!
  requestMouseLock();

  const wrap = document.getElementById('title-zoom-wrap');
  const tvEl = document.getElementById('title-crt-e');
  if (wrap && tvEl) {
    const wr = wrap.getBoundingClientRect();
    const tr = tvEl.getBoundingClientRect();
    const ox = ((tr.left + tr.width * 0.5 - wr.left) / wr.width) * 100;
    const oy = ((tr.top + tr.height * 0.5 - wr.top) / wr.height) * 100;
    wrap.style.transformOrigin = `${ox.toFixed(2)}% ${oy.toFixed(2)}%`;
  }

  setDimensionMusic('house');
  titleScreen.classList.add('zooming');

  setTimeout(() => {
    titleScreen.classList.add('crackling');
    playSfx('crtCrackle', { volume: 0.44, pitchVar: 0 });
  }, 1100);

  setTimeout(() => {
    started = true;
    titleScreen.classList.add('fade-out');
    document.getElementById('hud-top').hidden = false;
    document.getElementById('bottom-hud').hidden = false;
    updateHudForDim('house');
    showStory('Inside the quiet house. Walk toward the front door.');
  }, 1950);

  setTimeout(() => {
    titleScreen.hidden = true;
  }, 2650);
}

titleScreen.addEventListener('click', startGame);

document.getElementById('btn-mute').addEventListener('click', (e) => {
  e.stopPropagation();
  setMuted(!isMuted());
  document.getElementById('btn-mute').textContent = isMuted() ? '🔇' : '🔊';
});

/* ==========================================================================
   2D Canvas Resize & Crisp Pixel Blit (preserving transparent open doorway!)
   ========================================================================== */
function resize2D() {
  canvas2d.width = window.innerWidth;
  canvas2d.height = window.innerHeight;
}
window.addEventListener('resize', resize2D);
resize2D();

function blitPixelHouse() {
  const W = canvas2d.width;
  const H = canvas2d.height;
  ctx2d.imageSmoothingEnabled = false;
  ctx2d.clearRect(0, 0, W, H);

  const scale = Math.min(W / pixelHouse.w, H / pixelHouse.h);
  const dw = Math.floor(pixelHouse.w * scale);
  const dh = Math.floor(pixelHouse.h * scale);
  const dx = Math.floor((W - dw) / 2);
  const dy = Math.floor((H - dh) / 2);
  lastBlitRect = { dx, dy, dw, dh, scale };

  ctx2d.fillStyle = '#090a0c';
  if (dx > 0) {
    ctx2d.fillRect(0, 0, dx, H);
    ctx2d.fillRect(dx + dw, 0, W - (dx + dw), H);
  }
  if (dy > 0) {
    ctx2d.fillRect(0, 0, W, dy);
    ctx2d.fillRect(0, dy + dh, W, H - (dy + dh));
  }

  ctx2d.drawImage(pixelHouse.canvas, dx, dy, dw, dh);
}

/* ==========================================================================
   Main Animation Loop
   ========================================================================== */
let lastNow = performance.now();

const callbacks = {
  onStory: (msg) => showStory(msg),
  onDoorOpened: () => {
    world3d.enterDimension('street', { fromHouse: true });
    streetPreviewReady = true;
  },
  onExitDoor: () => transitionHouseToStreet(),
  onPickBlueprint: () => transitionStreetToBlueprint(),
  onPickPhoto: () => transitionBlueprintToMountain(),
  onEquip: (item) => {
    if (item === 'parachute') setGearBadge('Parachute Equipped');
    if (item === 'labcoat') setGearBadge('Lab Coat Equipped');
  },
  onPickGoggles: () => transitionMountainToLab(),
  onLookMicroscope: () => transitionLabToAtom(),
  onLandedOnElectron: () => {
    transitioning = false;
    crosshair.hidden = false;
    showStory('You land on a glowing electron, carried in silent orbit around the nucleus.', 6000);
  },
  onRollCredits: () => rollEndCredits(),
};

function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;

  let activePrompt = null;
  let targetScreen = null;

  if (currentDim === 'house' || !titleScreen.hidden) {
    const houseRes = pixelHouse.update(
      dt,
      input,
      started && currentDim === 'house' && !transitioning,
      callbacks
    );

    if (!titleScreen.hidden && titleTvCtx) {
      titleTvCtx.imageSmoothingEnabled = false;
      titleTvCtx.drawImage(pixelHouse.canvas, 0, 0, titleTvCanvas.width, titleTvCanvas.height);
    }

    if (currentDim === 'house') {
      if (streetPreviewReady) {
        world3d.renderPreview();
      }
      blitPixelHouse();
      activePrompt = houseRes.prompt;
      if (houseRes.targetPixel) {
        targetScreen = {
          x: lastBlitRect.dx + houseRes.targetPixel.x * lastBlitRect.scale,
          y: lastBlitRect.dy + houseRes.targetPixel.y * lastBlitRect.scale,
        };
      }
    }
  } else if (currentDim === 'blueprint') {
    const bpRes = blueprint.update(dt, input, callbacks);
    blueprint.render(ctx2d, canvas2d.width, canvas2d.height);
    activePrompt = transitioning ? null : bpRes.prompt;
    targetScreen = bpRes.targetScreen;
  } else {
    const res3d = world3d.update(dt, input, callbacks);
    activePrompt = transitioning ? null : res3d.prompt;
    targetScreen = res3d.targetScreen;
  }

  // Update interaction prompt, crosshair & gray animated eye outline!
  if (started && activePrompt && !transitioning && !creditsRolling) {
    promptEl.textContent = activePrompt;
    promptEl.hidden = false;
    crosshair.classList.add('active');
    updateSelectionEye(targetScreen, true);
  } else {
    promptEl.hidden = true;
    crosshair.classList.remove('active');
    updateSelectionEye(null, false);
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
