/* ==========================================================================
   sfx.js — 100% Real Recorded Foley Audio Pool (ZERO JS Oscillators!)
   ========================================================================== */

const FILES = {
  stepSoft: 'audio/step_soft.mp3',
  stepWood: 'audio/step_wood.mp3',
  click: 'audio/click.mp3',
  pickup: 'audio/pickup.mp3',
  drop: 'audio/drop.mp3',
  door: 'audio/door.mp3',
  shift: 'audio/shift.mp3',
  chime: 'audio/chime.mp3',
  crtCrackle: 'audio/crt_crackle.mp3',
};

const pools = new Map();
let muted = false;

function ensurePools() {
  if (pools.size) return;
  for (const [k, src] of Object.entries(FILES)) {
    const arr = [];
    for (let i = 0; i < 4; i++) {
      const a = new Audio(src);
      a.preload = 'auto';
      arr.push(a);
    }
    pools.set(k, { arr, idx: 0 });
  }
}

export function setMuted(v) { muted = !!v; }
export function isMuted() { return muted; }

export function playSfx(name, { volume = 0.45, pitchVar = 0.08 } = {}) {
  if (muted) return;
  ensurePools();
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
