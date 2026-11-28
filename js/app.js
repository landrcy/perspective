/* ==========================================================================
   app.js — Perspective Master Controller
   Orchestrates the 5-Act Surreal Perspective Journey:
     I   The House       (Inside the CRT TV · 2D Pixel Art Stickman)
     II  The Street      (Walk out the front door of a real 3D house ->
                          Long open street -> Table -> Lone Photograph)
     III The Mountaintop (Photograph fills the frame -> Gravelly summit ->
                          Parachute first -> Goggles -> Corner white reflection)
     IV  The Laboratory  (Zoom out from white light -> Put on Lab Coat ->
                          Walk to Advanced Microscope -> Look in)
     V   The Atom        (Microscope view of Atom -> Glass cracks & shatters ->
                          Fall through void -> Land on an orbiting Electron!)
   ========================================================================== */

import { PixelHouse } from './pixel-house.js';
import { World3D } from './world-3d.js';
import { playSfx, setDimensionMusic, setMuted, isMuted } from './sfx.js';

const canvas3d = document.getElementById('canvas-3d');
const canvas2d = document.getElementById('canvas-2d');
const ctx2d = canvas2d.getContext('2d');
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
let storyTimer = null;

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
   HUD & Deliberate Choreographed Transitions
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
  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch (_) {}
  }

  veil.classList.add('active');
  await wait(550);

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

/* Transition I -> II: Walking out the pixel door into the front door of a real 3D house */
async function transitionHouseToStreet() {
  if (transitioning) return;
  transitioning = true;
  playSfx('shift', { volume: 0.42 });

  veil.classList.add('active');
  await wait(620);

  currentDim = 'street';
  setGearBadge(null);
  world3d.enterDimension('street', { fromHouse: true });
  updateHudForDim('street');
  setDimensionMusic('street');

  veil.classList.remove('active');
  await wait(1400);
  transitioning = false;
  showStory('You step out onto the porch. Ahead, a long quiet street stretches out toward a lone table.', 5800);
}

/* Transition II -> III: Picking up the photograph -> Photograph slowly fills the entire frame -> Mountaintop */
async function transitionStreetToMountain() {
  if (transitioning) return;
  transitioning = true;
  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch (_) {}
  }

  // 1. Photograph lifts up from the table
  photoPortal.classList.remove('expand', 'melt');
  photoPortal.classList.add('visible');
  await wait(80);

  // 2. Slowly expands until the mountaintop photograph fills the entire viewport
  playSfx('shift', { volume: 0.45 });
  photoPortal.classList.add('expand');
  setDimensionMusic('mountain');
  await wait(2450);

  // 3. Swap 3D world seamlessly behind the full-screen photograph
  currentDim = 'mountain';
  setGearBadge(null);
  world3d.enterDimension('mountain');
  updateHudForDim('mountain');

  // 4. Melt the photograph into the live 3D gravelly mountaintop
  photoPortal.classList.add('melt');
  await wait(1150);
  photoPortal.classList.remove('visible', 'expand', 'melt');

  transitioning = false;
  showStory('Loose gravel crunches beneath your boots. Walk to the cliff edge.', 5600);
}

/* Transition III -> IV: Lifting Goggles -> Corner lens reflection floods screen white -> Pull back from Lab Coat */
async function transitionMountainToLab() {
  if (transitioning) return;
  transitioning = true;
  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch (_) {}
  }

  // 1. Goggles lift smoothly into view
  gogglesOverlay.classList.remove('glint');
  gogglesOverlay.classList.add('lift');
  await wait(950);

  // 2. Bright reflection in the corner of the goggle lens blooms until it floods the entire screen white!
  playSfx('shift', { volume: 0.42 });
  gogglesOverlay.classList.add('glint');
  await wait(1450);

  whiteVeil.classList.remove('slow-clear');
  whiteVeil.classList.add('active');
  await wait(700);

  // 3. Cleanly hide goggles behind pure white and load Laboratory pressed close to the white Lab Coat
  gogglesOverlay.classList.remove('lift', 'glint');
  currentDim = 'lab';
  setGearBadge(null);
  world3d.enterDimension('lab', { fromWhiteout: true });
  updateHudForDim('lab');
  setDimensionMusic('lab');

  // 4. Pure white clears slowly as the camera zooms out revealing the Lab Coat!
  await wait(150);
  whiteVeil.classList.add('slow-clear');
  whiteVeil.classList.remove('active');
  await wait(1800);
  whiteVeil.classList.remove('slow-clear');

  transitioning = false;
  showStory('The white light resolves into crisp cotton. Take the lab coat.', 5500);
}

/* Transition IV -> V: Look into Microscope -> See Atom -> Glass Cracks & Shatters -> Fall onto Electron! */
async function transitionLabToAtom() {
  if (transitioning) return;
  transitioning = true;
  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch (_) {}
  }

  // 1. Enter circular optical microscope lens looking directly down at the live glowing 3D Atom
  veil.classList.add('active');
  await wait(420);

  currentDim = 'atom';
  setGearBadge(null);
  world3d.enterDimension('atom', { fromMicroscope: true });
  updateHudForDim('atom');
  setDimensionMusic('atom');
  crosshair.hidden = true;

  microscopeOverlay.classList.remove('crack-1', 'crack-2', 'shatter');
  microscopeOverlay.classList.add('active');
  veil.classList.remove('active');
  showStory('Deep beneath the lens, a single atom spins in silence.', 3200);

  // 2. Pause to admire the atom... then FIRST GLASS CRACK!
  await wait(2000);
  playSfx('glassCrack', { volume: 0.72, pitchVar: 0.02 });
  microscopeOverlay.classList.add('crack-1');

  // 3. SECOND SPIDERWEB CRACK -> SHATTER OPEN -> FALL!
  await wait(720);
  playSfx('glassCrack', { volume: 0.85, pitchVar: 0.08 });
  microscopeOverlay.classList.add('crack-2');
  await wait(380);

  playSfx('windFall', { volume: 0.72, pitchVar: 0 });
  microscopeOverlay.classList.add('shatter');
  world3d.triggerAtomFall();

  await wait(650);
  microscopeOverlay.classList.remove('active', 'crack-1', 'crack-2', 'shatter');
  // world3d.updateAtom() will call callbacks.onLandedOnElectron() upon touchdown!
}

/* ==========================================================================
   Title Screen Start (Zoom straight into CRT TV letter 'E')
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

  titleScreen.classList.add('zooming');

  setTimeout(() => {
    titleScreen.classList.add('crackling');
    playSfx('crtCrackle', { volume: 0.50, pitchVar: 0 });
  }, 1150);

  setTimeout(() => {
    started = true;
    titleScreen.classList.add('fade-out');
    document.getElementById('hud-top').hidden = false;
    document.getElementById('bottom-hud').hidden = false;
    updateHudForDim('house');
    setDimensionMusic('house');
    showStory('Inside the quiet house. Walk toward the front door.');
  }, 2050);

  setTimeout(() => {
    titleScreen.hidden = true;
  }, 2750);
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
   2D Canvas Resize & Crisp Pixel Blit (Act I)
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
  ctx2d.fillStyle = '#090a0c';
  ctx2d.fillRect(0, 0, W, H);

  const scale = Math.min(W / pixelHouse.w, H / pixelHouse.h);
  const dw = Math.floor(pixelHouse.w * scale);
  const dh = Math.floor(pixelHouse.h * scale);
  const dx = Math.floor((W - dw) / 2);
  const dy = Math.floor((H - dh) / 2);
  ctx2d.drawImage(pixelHouse.canvas, dx, dy, dw, dh);
}

/* ==========================================================================
   Main Animation Loop
   ========================================================================== */
let lastNow = performance.now();

const callbacks = {
  onStory: (msg) => showStory(msg),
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

  if (currentDim === 'house') {
    const houseRes = pixelHouse.update(
      dt,
      input,
      started && !transitioning && chaptersModal.hidden,
      callbacks
    );
    blitPixelHouse();
    activePrompt = houseRes.prompt;
  } else {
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
