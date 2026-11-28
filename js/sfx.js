/* ==========================================================================
   sfx.js — 100% Real Recorded Foley & Subtle Piano Score
   ZERO JS/WebAudio synthesized oscillators.
   Subtle continuous felt-piano music plays gently and only shifts smoothly
   during major perspective moments (Mountaintop summit & Quantum Atom).
   ========================================================================== */

const SFX_FILES = {
  click: 'audio/click.mp3',
  pickup: 'audio/pickup.mp3',
  drop: 'audio/drop.mp3',
  door: 'audio/door.mp3',
  shift: 'audio/shift.mp3',
  chime: 'audio/chime.mp3',
  crtCrackle: 'audio/crt_crackle.mp3',
  paperPickup: 'audio/paper_pickup.mp3',
  clothEquip: 'audio/cloth_equip.mp3',
  gogglesClink: 'audio/goggles_clink.mp3',
  glassCrack: 'audio/glass_crack.mp3',
  windFall: 'audio/wind_fall.mp3',
};

const FOOTSTEP_GROUPS = {
  wood: [
    'audio/step_wood_1.mp3',
    'audio/step_wood_2.mp3',
    'audio/step_wood_3.mp3',
    'audio/step_wood_4.mp3',
  ],
  street: [
    'audio/step_street_1.mp3',
    'audio/step_street_2.mp3',
    'audio/step_street_3.mp3',
    'audio/step_street_4.mp3',
  ],
  gravel: [
    'audio/step_gravel_1.mp3',
    'audio/step_gravel_2.mp3',
    'audio/step_gravel_3.mp3',
    'audio/step_gravel_4.mp3',
  ],
  tile: [
    'audio/step_tile_1.mp3',
    'audio/step_tile_2.mp3',
    'audio/step_tile_3.mp3',
    'audio/step_tile_4.mp3',
  ],
  quantum: [
    'audio/step_quantum_1.mp3',
    'audio/step_quantum_2.mp3',
    'audio/step_quantum_3.mp3',
  ],
};

// Two cohesive piano moods: subtle continuous felt piano, and deeper dramatic shift for huge moments
const PIANO_TRACKS = {
  subtle: { src: 'audio/piano_subtle.mp3', targetVol: 0.24 },
  climax: { src: 'audio/piano_climax.mp3', targetVol: 0.30 },
};

const pools = new Map();
const stepPools = new Map();
const lastStepIdx = new Map();
const musicTracks = new Map();

let activeMood = null;
let muted = false;
let fadeRaf = null;

function ensureSfxPools() {
  if (pools.size) return;
  for (const [k, src] of Object.entries(SFX_FILES)) {
    const arr = [];
    for (let i = 0; i < 4; i++) {
      const a = new Audio(src);
      a.preload = 'auto';
      arr.push(a);
    }
    pools.set(k, { arr, idx: 0 });
  }
}

function ensureStepPools() {
  if (stepPools.size) return;
  for (const [surface, srcs] of Object.entries(FOOTSTEP_GROUPS)) {
    const variants = srcs.map((src) => {
      const arr = [new Audio(src), new Audio(src)];
      arr.forEach((a) => { a.preload = 'auto'; });
      return { arr, idx: 0 };
    });
    stepPools.set(surface, variants);
  }
}

function ensureMusicTracks() {
  if (musicTracks.size) return;
  for (const [key, cfg] of Object.entries(PIANO_TRACKS)) {
    const a = new Audio(cfg.src);
    a.loop = true;
    a.preload = 'auto';
    a.volume = 0;
    musicTracks.set(key, { audio: a, targetVol: cfg.targetVol, currentVol: 0 });
  }
}

export function setMuted(v) {
  muted = !!v;
  for (const [key, track] of musicTracks.entries()) {
    if (muted) {
      track.audio.volume = 0;
    } else if (key === activeMood) {
      track.audio.volume = track.currentVol;
      if (track.audio.paused) {
        const p = track.audio.play();
        if (p && p.catch) p.catch(() => {});
      }
    }
  }
}

export function isMuted() {
  return muted;
}

export function playSfx(name, { volume = 0.45, pitchVar = 0.06 } = {}) {
  if (muted) return;
  ensureSfxPools();
  const pool = pools.get(name);
  if (!pool) return;
  const a = pool.arr[pool.idx];
  pool.idx = (pool.idx + 1) % pool.arr.length;
  try {
    a.pause();
    a.currentTime = 0;
    a.volume = Math.max(0, Math.min(1, volume));
    a.playbackRate = pitchVar > 0 ? 1 + (Math.random() * 2 - 1) * pitchVar : 1;
    const p = a.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (_) {}
}

export function playFootstep(surface = 'wood', { volume = 0.28 } = {}) {
  if (muted) return;
  ensureStepPools();
  const variants = stepPools.get(surface) || stepPools.get('wood');
  if (!variants || !variants.length) return;

  const prev = lastStepIdx.get(surface) ?? -1;
  let pick = Math.floor(Math.random() * variants.length);
  if (variants.length > 1 && pick === prev) {
    pick = (pick + 1 + Math.floor(Math.random() * (variants.length - 1))) % variants.length;
  }
  lastStepIdx.set(surface, pick);

  const slot = variants[pick];
  const a = slot.arr[slot.idx];
  slot.idx = (slot.idx + 1) % slot.arr.length;

  try {
    a.pause();
    a.currentTime = 0;
    const volJitter = 0.88 + Math.random() * 0.24;
    a.volume = Math.max(0, Math.min(1, volume * volJitter));
    a.playbackRate = 0.94 + Math.random() * 0.12;
    const p = a.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (_) {}
}

/**
 * Subtle continuous piano music:
 * - 'house', 'street', 'lab' share the continuous subtle felt-piano track
 *   so it flows uninterrupted without jarring changes.
 * - 'mountain' and 'atom' smoothly crossfade to the dramatic climax piano
 *   only when huge reality-shifting moments occur!
 */
export function setDimensionMusic(dimKey) {
  ensureMusicTracks();
  const nextMood = (dimKey === 'mountain' || dimKey === 'atom') ? 'climax' : 'subtle';

  // If already playing this exact mood, keep flowing uninterrupted!
  if (activeMood === nextMood) {
    const tr = musicTracks.get(nextMood);
    if (!muted && tr && tr.audio.paused) {
      const p = tr.audio.play();
      if (p && p.catch) p.catch(() => {});
    }
    return;
  }

  activeMood = nextMood;
  const targetTrack = musicTracks.get(nextMood);
  if (!muted && targetTrack.audio.paused) {
    const p = targetTrack.audio.play();
    if (p && p.catch) p.catch(() => {});
  }

  if (fadeRaf) cancelAnimationFrame(fadeRaf);
  let lastT = performance.now();

  const stepFade = (now) => {
    const dt = Math.min(0.08, (now - lastT) / 1000);
    lastT = now;
    let stillMoving = false;

    for (const [key, track] of musicTracks.entries()) {
      const goal = key === activeMood ? track.targetVol : 0;
      const speed = key === activeMood ? 0.11 : 0.14; // Very gentle ~2.2s musical crossfade
      if (Math.abs(track.currentVol - goal) > 0.003) {
        stillMoving = true;
        track.currentVol = track.currentVol < goal
          ? Math.min(goal, track.currentVol + dt * speed)
          : Math.max(goal, track.currentVol - dt * speed);
      } else {
        track.currentVol = goal;
      }

      track.audio.volume = muted ? 0 : Math.max(0, Math.min(1, track.currentVol));
      if (track.currentVol <= 0.001 && key !== activeMood && !track.audio.paused) {
        track.audio.pause();
      }
    }

    if (stillMoving) {
      fadeRaf = requestAnimationFrame(stepFade);
    } else {
      fadeRaf = null;
    }
  };

  fadeRaf = requestAnimationFrame(stepFade);
}
