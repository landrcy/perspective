/* ==========================================================================
   app.js — Perspective Master Controller
   Orchestrates seamless transitions across all 5 dimensions:
     I   The House     (2D Pixel Art)
     II  The Room      (Pull out of CRT TV -> First-Person 3D Living Room)
     III The Blueprint (Top-Down Architectural Drafting World)
     IV  The Corridor  (Superliminal Forced-Perspective Scaling Illusion)
     V   The Horizon   (Realistic Sunlit 3D Gallery of All Worlds)
   ========================================================================== */

import { PixelHouse } from './pixel-house.js';
import { BlueprintDimension } from './blueprint-dim.js';
import { World3D } from './world-3d.js';
import { playSfx, setMuted, isMuted } from './sfx.js';

const canvas3d = document.getElementById('canvas-3d');
const canvas2d = document.getElementById('canvas-2d');
const ctx2d = canvas2d.getContext('2d');
const veil = document.getElementById('transition-veil');
const crosshair = document.getElementById('crosshair');
const storyEl = document.getElementById('story-line');
const promptEl = document.getElementById('interact-prompt');
const controlsHint = document.getElementById('controls-hint');
const dimNumEl = document.getElementById('dim-num');
const dimNameEl = document.getElementById('dim-name');
const titleScreen = document.getElementById('title-screen');
const chaptersModal = document.getElementById('chapters-modal');

const DIMENSIONS = {
  house:     { num: 'I',   name: 'The House',     mode: '2d', hint: 'A / D Move · E Interact · Tab Dimensions' },
  room:      { num: 'II',  name: 'The Room',      mode: '3d', hint: 'WASD Move · Click/Drag Mouse Look · E Interact · Tab Dimensions' },
  blueprint: { num: 'III', name: 'The Blueprint', mode: '2d', hint: 'WASD Move · E Interact · Tab Dimensions' },
  corridor:  { num: 'IV',  name: 'The Corridor',  mode: '3d', hint: 'WASD Move · Space Jump · E / Click Grab & Scale Cube' },
  horizon:   { num: 'V',   name: 'The Horizon',   mode: '3d', hint: 'WASD Explore · E Revisit Any Dimension · Tab Dimensions' },
};

const pixelHouse = new PixelHouse();
const blueprint = new BlueprintDimension();
const world3d = new World3D(canvas3d, pixelHouse);

let started = false;
let currentDim = 'house';
let transitioning = false;
let storyTimer = null;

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
    if (started) toggleChaptersModal();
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

// Pointer lock + drag-to-look fallback for 3D dimensions
canvas3d.addEventListener('pointerdown', (e) => {
  if (!started || !chaptersModal.hidden || DIMENSIONS[currentDim].mode !== '3d') return;
  if (document.pointerLockElement === canvas3d) {
    // Clicking while pointer-locked interacts (great for Superliminal cube!)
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
   HUD & Dimension Transitions
   ========================================================================== */
function showStory(text, durationMs = 4600) {
  clearTimeout(storyTimer);
  storyEl.textContent = text;
  storyEl.classList.add('visible');
  storyTimer = setTimeout(() => storyEl.classList.remove('visible'), durationMs);
}

function updateHudForDim(dimKey) {
  const info = DIMENSIONS[dimKey];
  dimNumEl.textContent = info.num;
  dimNameEl.textContent = info.name;
  controlsHint.textContent = info.hint;
  crosshair.hidden = info.mode !== '3d';
  canvas2d.style.opacity = info.mode === '2d' ? '1' : '0';

  document.querySelectorAll('.chapter-item').forEach((btn) => {
    btn.classList.toggle('current', btn.dataset.dim === dimKey);
  });
}

async function switchDimension(targetKey, { fromTV = false, story = '' } = {}) {
  if (transitioning) return;
  transitioning = true;
  interactQueued = false;
  playSfx('shift', { volume: 0.45 });

  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch (_) {}
  }

  if (fromTV) {
    // Seamless zoom-out-of-CRT-TV crossfade (no black cut!)
    currentDim = 'room';
    world3d.enterDimension('room', { fromTV: true });
    updateHudForDim('room');
    transitioning = false;
    return;
  }

  veil.classList.add('active');
  await new Promise((r) => setTimeout(r, 480));

  currentDim = targetKey;
  if (targetKey === 'house') {
    pixelHouse.reset();
  } else if (targetKey === 'blueprint') {
    blueprint.reset();
  } else {
    world3d.enterDimension(targetKey, { fromTV: false });
  }

  updateHudForDim(targetKey);
  veil.classList.remove('active');
  transitioning = false;

  if (story) showStory(story);
}

let starting = false;

function startGame() {
  if (started || starting) return;
  starting = true;

  // Target the exact center of the glowing CRT TV 'E' letter dynamically!
  const wrap = document.getElementById('title-zoom-wrap');
  const tvEl = document.getElementById('title-crt-e');
  if (wrap && tvEl) {
    const wr = wrap.getBoundingClientRect();
    const tr = tvEl.getBoundingClientRect();
    const ox = ((tr.left + tr.width * 0.5 - wr.left) / wr.width) * 100;
    const oy = ((tr.top + tr.height * 0.5 - wr.top) / wr.height) * 100;
    wrap.style.transformOrigin = `${ox.toFixed(2)}% ${oy.toFixed(2)}%`;
  }

  // Slowly zoom straight into the CRT TV letter 'E'
  titleScreen.classList.add('zooming');

  // Crackling analog CRT static as the glass fills the screen
  setTimeout(() => {
    titleScreen.classList.add('crackling');
    playSfx('crtCrackle', { volume: 0.52, pitchVar: 0 });
  }, 1150);

  // Fade cleanly into Dimension I: The 2D Pixel House!
  setTimeout(() => {
    started = true;
    titleScreen.classList.add('fade-out');
    document.getElementById('hud-top').hidden = false;
    document.getElementById('bottom-hud').hidden = false;
    updateHudForDim('house');
    showStory('A quiet little house. Walk toward the front door.');
  }, 2050);

  setTimeout(() => {
    titleScreen.hidden = true;
  }, 2750);
}

titleScreen.addEventListener('click', startGame);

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
      house: 'Back inside the quiet pixel house.',
      room: 'The living room. Look at the glowing television.',
      blueprint: 'The room flattens into lines and angles.',
      corridor: 'Objects here obey your eyes, not gravity.',
      horizon: 'Every perspective you walked through, suspended above the sea.',
    };
    switchDimension(dim, { story: intros[dim] || '' });
  });
});

document.getElementById('btn-mute').addEventListener('click', () => {
  setMuted(!isMuted());
  document.getElementById('btn-mute').textContent = isMuted() ? '🔇' : '🔊';
});

/* ==========================================================================
   2D Canvas Resize & Crisp Pixel Blit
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
  ctx2d.fillStyle = '#0e0e11';
  ctx2d.fillRect(0, 0, W, H);

  // Integer-friendly aspect-preserving letterbox so pixel art is razor-sharp!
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
  onExitDoor: () => switchDimension('room', { fromTV: true }),
  onEnterBlueprint: () => switchDimension('blueprint', {
    story: 'From above, the hidden walls reveal themselves.',
  }),
  onExitBlueprint: () => switchDimension('corridor', {
    story: 'A sunlit corridor. Pick up the cube — its size follows your perspective.',
  }),
  onEnterHorizon: () => {
    playSfx('chime', { volume: 0.55 });
    switchDimension('horizon', {
      story: 'Every world you left behind is still alive in its own frame.',
    });
  },
  onJumpDimension: (dim) => switchDimension(dim),
};

function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;

  // Always update PixelHouse so the 3D CRT TV stays alive even when you're in 3D!
  const houseRes = pixelHouse.update(dt, input, started && currentDim === 'house' && chaptersModal.hidden, callbacks);

  let activePrompt = null;

  if (currentDim === 'house') {
    blitPixelHouse();
    activePrompt = houseRes.prompt;
  } else if (currentDim === 'blueprint') {
    const bpRes = blueprint.update(dt, input, callbacks);
    blueprint.render(ctx2d, canvas2d.width, canvas2d.height);
    activePrompt = bpRes.prompt;
  } else {
    const res3d = world3d.update(dt, input, callbacks);
    activePrompt = res3d.prompt;
  }

  // Update interaction prompt & crosshair highlight
  if (started && activePrompt && chaptersModal.hidden) {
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
