/* ==========================================================================
   app.js — Perspective Master Controller (ZERO-CUT Seamless Perspective Shifts)
   Orchestrates the 5-Act Surreal Perspective Journey:
     Title -> Live 2D Pixel House ALREADY playing inside CRT TV 'E' -> Zoom straight in
     I     -> Open 2D front door reveals LIVE 3D Street -> Zoom straight through doorway
     II    -> Real house porch -> Open street -> Table -> Lone mountaintop photograph
     III   -> Photograph fills entire frame -> Melts into live gravelly Mountaintop ->
              Parachute first -> Goggles -> Corner lens white reflection floods screen
     IV    -> Pure white dissolves into close-up white Lab Coat -> Camera pulls back ->
              Put on Lab Coat -> Advanced Microscope -> Eyepiece iris closes smoothly
     V     -> Live Atom inside lens -> Glass cracks & shatters -> Fall onto Electron!
   ========================================================================== */

import { PixelHouse } from './pixel-house.js';
import { World3D } from './world-3d.js';
import { playSfx, setDimensionMusic, setMuted, isMuted } from './sfx.js';

const canvas3d = document.getElementById('canvas-3d');
const canvas2d = document.getElementById('canvas-2d');
const ctx2d = canvas2d.getContext('2d');
const titleTvCanvas = document.getElementById('title-tv-canvas');
const titleTvCtx = titleTvCanvas ? titleTvCanvas.getContext('2d') : null;
const crtFrame = document.getElementById('crt-frame-overlay');
const photoPortal = document.getElementById('photo-portal');
const gogglesOverlay = document.getElementById('goggles-overlay');
const whiteVeil = document.getElementById('white-veil');
const microscopeOverlay = document.getElementById('microscope-overlay');
const veil = document.getElementById('transition-veil');
const crosshair = document.getElementById('crosshair');
const storyEl = document.getElementById('story-line');
const promptEl = document.getElementById('interact-prompt');
const controlsHint = document.getElementById('controls-hint');
const dimNumEl = document.getElementById('dim-num');
const dimNameEl = document.getElementById('dim-name');
const gearPill = document.getElementById('gear-pill');
const titleScreen = document.getElementById('title-screen');
const chaptersModal = document.getElementById('chapters-modal');

const DIMENSIONS = {
  house:    { num: 'I',   name: 'The House',       mode: '2d', hint: 'A / D Move · E Interact · Tab Perspectives' },
  street:   { num: 'II',  name: 'The Street',      mode: '3d', hint: 'WASD Move · Click/Drag Look · E Interact · Tab Perspectives' },
  mountain: { num: 'III', name: 'The Mountaintop', mode: '3d', hint: 'WASD Walk to Edge · Click/Drag Look · E Interact' },
  lab:      { num: 'IV',  name: 'The Laboratory',  mode: '3d', hint: 'WASD Move · Click/Drag Look · E Interact' },
  atom:     { num: 'V',   name: 'The Atom',        mode: '3d', hint: 'WASD Walk the Electron · Click/Drag Look Around · Tab Perspectives' },
};

const pixelHouse = new PixelHouse();
const world3d = new World3D(canvas3d);

let started = false;
let currentDim = 'house';
let transitioning = false;
let streetPreviewReady = false;
let storyTimer = null;
let lastBlitRect = { dx: 0, dy: 0, dw: 1280, dh: 720, scale: 4 };

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ==========================================================================
   Input Manager (Keyboard + Pointer Lock Mouse Look + Drag Fallback)
   ========================================================================== */
const keys = new Set();
let interactQueued = false;
let draggingLook = false;
let lastMouseX = 0;
let lastMouseY = 0;

const input = {
  has: (code) => keys.has(code),
  consumeInteract: () => {
    if (!interactQueued) return false;
    interactQueued = false;
    return true;
  },
};

window.addEventListener('keydown', (e) => {
  if (!started && (e.code === 'Space' || e.code === 'Enter')) {
    startGame();
    return;
  }
  if (e.code === 'Tab') {
    e.preventDefault();
    if (started && !transitioning) toggleChaptersModal();
    return;
  }
  if (e.code === 'Escape' && !chaptersModal.hidden) {
    toggleChaptersModal(false);
    return;
  }
  if (e.code === 'KeyE' && !e.repeat) {
    interactQueued = true;
  }
  keys.add(e.code);
});

window.addEventListener('keyup', (e) => keys.delete(e.code));

canvas3d.addEventListener('pointerdown', (e) => {
  if (!started || transitioning || !chaptersModal.hidden || DIMENSIONS[currentDim].mode !== '3d') return;
  if (document.pointerLockElement === canvas3d) {
    interactQueued = true;
    return;
  }
  draggingLook = true;
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
  try { canvas3d.requestPointerLock(); } catch (_) {}
});

window.addEventListener('pointermove', (e) => {
  if (!started || !chaptersModal.hidden || DIMENSIONS[currentDim].mode !== '3d') return;
  if (document.pointerLockElement === canvas3d) {
    world3d.rotateLook(e.movementX, e.movementY);
  } else if (draggingLook) {
    world3d.rotateLook(e.clientX - lastMouseX, e.clientY - lastMouseY);
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  }
});

window.addEventListener('pointerup', () => { draggingLook = false; });

/* ==========================================================================
   HUD & Zero-Cut Perspective Transitions
   ========================================================================== */
function showStory(text, durationMs = 5000) {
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
  crosshair.hidden = info.mode !== '3d';
  canvas2d.hidden = info.mode !== '2d';
  canvas2d.style.opacity = info.mode === '2d' ? '1' : '0';
  crtFrame.classList.toggle('active', dimKey === 'house');

  document.querySelectorAll('.chapter-item').forEach((btn) => {
    btn.classList.toggle('current', btn.dataset.dim === dimKey);
  });
}

function resetAllOverlays() {
  canvas2d.classList.remove('door-zoom');
  canvas2d.style.transformOrigin = '50% 50%';
  photoPortal.classList.remove('visible', 'expand', 'melt');
  gogglesOverlay.classList.remove('lift', 'glint');
  whiteVeil.classList.remove('active', 'slow-clear');
  microscopeOverlay.classList.remove('active', 'crack-1', 'crack-2', 'shatter');
}

/* Direct jump (Tab menu or Restart) */
async function switchDimensionDirect(targetKey, story = '') {
  if (transitioning) return;
  transitioning = true;
  interactQueued = false;
  streetPreviewReady = false;
  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch (_) {}
  }

  veil.classList.add('active');
  await wait(450);

  resetAllOverlays();
  setGearBadge(null);
  currentDim = targetKey;
  if (targetKey === 'house') {
    pixelHouse.reset();
  } else {
    world3d.enterDimension(targetKey, {});
  }

  updateHudForDim(targetKey);
  setDimensionMusic(targetKey);
  veil.classList.remove('active');
  transitioning = false;

  if (story) showStory(story);
}

/* ZERO-CUT Transition I -> II:
   The live 3D Street is ALREADY visible through the open 2D doorway!
   Zooming canvas-2d straight through the doorway opening steps you onto the porch with ZERO cut! */
async function transitionHouseToStreet() {
  if (transitioning) return;
  transitioning = true;
  playSfx('shift', { volume: 0.36 });

  if (!streetPreviewReady) {
    world3d.enterDimension('street', { fromHouse: true });
    streetPreviewReady = true;
  }

  // Lock transform-origin directly to the center of the open pixel doorway (x=212, y=97 in 256x160 space)
  const doorCenterX = lastBlitRect.dx + 212 * lastBlitRect.scale;
  const doorCenterY = lastBlitRect.dy + 97 * lastBlitRect.scale;
  canvas2d.style.transformOrigin = `${doorCenterX.toFixed(1)}px ${doorCenterY.toFixed(1)}px`;

  // Activate 3D Street immediately behind the zooming doorway so the camera steps smoothly onto the porch!
  currentDim = 'street';
  setGearBadge(null);
  setDimensionMusic('street');
  crtFrame.classList.remove('active');

  // Zoom straight through the open 2D doorway!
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

/* ZERO-CUT Transition II -> III:
   Photograph rises and slowly fills the entire frame -> melts seamlessly into the live 3D Mountaintop */
async function transitionStreetToMountain() {
  if (transitioning) return;
  transitioning = true;
  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch (_) {}
  }

  photoPortal.classList.remove('expand', 'melt');
  photoPortal.classList.add('visible');
  await wait(80);

  playSfx('shift', { volume: 0.42 });
  photoPortal.classList.add('expand');
  setDimensionMusic('mountain'); // Subtle piano shifts to dramatic climax for this huge moment!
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

/* ZERO-CUT Transition III -> IV:
   Goggles lift -> Corner lens reflection blooms pure white -> Dissolves into close-up Lab Coat as camera pulls back */
async function transitionMountainToLab() {
  if (transitioning) return;
  transitioning = true;
  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch (_) {}
  }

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

/* ZERO-CUT Transition IV -> V:
   Camera leans straight into microscope eyepiece -> Optical iris closes directly onto the live 3D Atom ->
   Glass cracks twice -> Shatters open -> Fall straight onto orbiting Electron! */
async function transitionLabToAtom() {
  if (transitioning) return;
  transitioning = true;
  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch (_) {}
  }

  // Smoothly close the circular optical eyepiece iris right over the leaned-in camera (ZERO black cut!)
  crosshair.hidden = true;
  microscopeOverlay.classList.remove('crack-1', 'crack-2', 'shatter');
  microscopeOverlay.classList.add('active');
  await wait(320);

  currentDim = 'atom';
  setGearBadge(null);
  world3d.enterDimension('atom', { fromMicroscope: true });
  updateHudForDim('atom');
  crosshair.hidden = true;
  setDimensionMusic('atom'); // Dramatic piano swell as you peer into the atomic world!
  showStory('Deep beneath the lens, a single atom spins in silence.', 3200);

  // First glass fracture
  await wait(2000);
  playSfx('glassCrack', { volume: 0.72, pitchVar: 0.02 });
  microscopeOverlay.classList.add('crack-1');

  // Second spiderweb fracture -> shatter open -> plummet onto the orbiting electron!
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

/* ==========================================================================
   ZERO-CUT Title Screen Start (Live Pixel House is ALREADY inside CRT TV 'E'!)
   ========================================================================== */
let starting = false;

function startGame() {
  if (started || starting) return;
  starting = true;

  const wrap = document.getElementById('title-zoom-wrap');
  const tvEl = document.getElementById('title-crt-e');
  if (wrap && tvEl) {
    const wr = wrap.getBoundingClientRect();
    const tr = tvEl.getBoundingClientRect();
    const ox = ((tr.left + tr.width * 0.5 - wr.left) / wr.width) * 100;
    const oy = ((tr.top + tr.height * 0.5 - wr.top) / wr.height) * 100;
    wrap.style.transformOrigin = `${ox.toFixed(2)}% ${oy.toFixed(2)}%`;
  }

  // Start subtle felt piano gently as you enter the TV
  setDimensionMusic('house');
  titleScreen.classList.add('zooming');

  setTimeout(() => {
    titleScreen.classList.add('crackling');
    playSfx('crtCrackle', { volume: 0.44, pitchVar: 0 });
  }, 1100);

  // Seamless dissolve from the zoomed-in live TV screen directly into the full-screen 2D Pixel House!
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

/* ==========================================================================
   Perspectives Modal & Mute Button
   ========================================================================== */
function toggleChaptersModal(force) {
  const show = typeof force === 'boolean' ? force : chaptersModal.hidden;
  chaptersModal.hidden = !show;
  playSfx('click', { volume: 0.28 });
  if (show && document.pointerLockElement) {
    try { document.exitPointerLock(); } catch (_) {}
  }
}

document.getElementById('btn-chapters').addEventListener('click', () => toggleChaptersModal(true));
document.getElementById('btn-close-chapters').addEventListener('click', () => toggleChaptersModal(false));

document.querySelectorAll('.chapter-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    const dim = btn.dataset.dim;
    toggleChaptersModal(false);
    const intros = {
      house: 'Inside the quiet pixel house. Walk toward the front door.',
      street: 'A real house behind you, a long open street ahead, and a lone table.',
      mountain: 'High on the gravelly summit. Parachute first, then goggles.',
      lab: 'A sunlit research lab. Put on the lab coat, then look into the microscope.',
      atom: 'Standing on an orbiting electron as the nucleus glows across the void.',
    };
    switchDimensionDirect(dim, intros[dim] || '');
  });
});

document.getElementById('btn-mute').addEventListener('click', () => {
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

  // Clear entire canvas so transparent doorway pixels reveal canvas-3d underneath!
  ctx2d.clearRect(0, 0, W, H);

  const scale = Math.min(W / pixelHouse.w, H / pixelHouse.h);
  const dw = Math.floor(pixelHouse.w * scale);
  const dh = Math.floor(pixelHouse.h * scale);
  const dx = Math.floor((W - dw) / 2);
  const dy = Math.floor((H - dh) / 2);
  lastBlitRect = { dx, dy, dw, dh, scale };

  // Draw black letterbox bars ONLY outside the pixel house frame (leaving the open doorway transparent!)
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
    // Immediately render the LIVE 3D Street & Porch right behind the open 2D doorway!
    world3d.enterDimension('street', { fromHouse: true });
    streetPreviewReady = true;
  },
  onExitDoor: () => transitionHouseToStreet(),
  onPickPhoto: () => transitionStreetToMountain(),
  onEquip: (item) => {
    if (item === 'parachute') setGearBadge('Parachute Equipped');
    if (item === 'labcoat') setGearBadge('Lab Coat Equipped');
  },
  onPickGoggles: () => transitionMountainToLab(),
  onLookMicroscope: () => transitionLabToAtom(),
  onLandedOnElectron: () => {
    transitioning = false;
    crosshair.hidden = false;
    showStory('You land on a glowing electron, carried in silent orbit around the nucleus.', 6500);
  },
  onRestartJourney: () => switchDimensionDirect('house', 'Back inside the quiet house.'),
};

function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;

  let activePrompt = null;

  if (currentDim === 'house' || !titleScreen.hidden) {
    const houseRes = pixelHouse.update(
      dt,
      input,
      started && currentDim === 'house' && !transitioning && chaptersModal.hidden,
      callbacks
    );

    // Keep the LIVE 2D Pixel House playing right inside the CRT TV 'E' on the title screen!
    if (!titleScreen.hidden && titleTvCtx) {
      titleTvCtx.imageSmoothingEnabled = false;
      titleTvCtx.drawImage(pixelHouse.canvas, 0, 0, titleTvCanvas.width, titleTvCanvas.height);
    }

    if (currentDim === 'house') {
      // If the front door is open, render the live 3D Street behind canvas-2d so it shines through!
      if (streetPreviewReady) {
        world3d.renderPreview();
      }
      blitPixelHouse();
      activePrompt = houseRes.prompt;
    }
  }

  if (currentDim !== 'house') {
    const res3d = world3d.update(dt, input, callbacks);
    activePrompt = transitioning ? null : res3d.prompt;
  }

  if (started && activePrompt && !transitioning && chaptersModal.hidden) {
    promptEl.textContent = activePrompt;
    promptEl.hidden = false;
    crosshair.classList.add('active');
  } else {
    promptEl.hidden = true;
    crosshair.classList.remove('active');
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
