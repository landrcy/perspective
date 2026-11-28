/* ==========================================================================
   blueprint-dim.js — Dimension III: The Living Top-Down Architectural Blueprint
   The 3D room flattens into a Prussian-blue & chalk architectural drafting plan!
   Reveals a hidden corridor & movable partition wall invisible from eye-level.
   ========================================================================== */

import { playSfx } from './sfx.js';

export class BlueprintDimension {
  constructor() {
    this.reset();
  }

  reset() {
    this.player = { x: 0.22, y: 0.52, r: 0.022 }; // Normalized 0..1 blueprint coordinates
    this.wallOpen = false;
    this.wallSlide = 0;
    this.stepTimer = 0;
    this.time = 0;

    // Blueprint solid walls in normalized [0..1, 0..1] space
    this.baseWalls = [
      // Outer boundary
      { x: 0.08, y: 0.14, w: 0.84, h: 0.02 },
      { x: 0.08, y: 0.84, w: 0.84, h: 0.02 },
      { x: 0.08, y: 0.14, w: 0.02, h: 0.72 },
      { x: 0.90, y: 0.14, w: 0.02, h: 0.72 },
      // Inner living-room divider (creates the hidden corridor on the right!)
      { x: 0.50, y: 0.14, w: 0.02, h: 0.44 },
      { x: 0.50, y: 0.70, w: 0.02, h: 0.16 },
      // Hidden corridor maze baffle
      { x: 0.68, y: 0.34, w: 0.02, h: 0.50 },
    ];
    this.lever = { x: 0.34, y: 0.26 };
    this.portal = { x: 0.80, y: 0.72 };
  }

  getActiveWalls() {
    const walls = [...this.baseWalls];
    // Sliding partition wall B-2 blocks the doorway at x=0.50, y=0.58..0.70 until lever is pulled
    const slideOffset = this.wallSlide * 0.13;
    walls.push({ x: 0.50, y: 0.58 - slideOffset, w: 0.02, h: 0.12 });
    return walls;
  }

  update(dt, input, callbacks) {
    this.time += dt;
    if (this.wallOpen && this.wallSlide < 1) {
      this.wallSlide = Math.min(1, this.wallSlide + dt * 1.9);
    }

    let mx = 0, my = 0;
    if (input.has('KeyW') || input.has('ArrowUp')) my -= 1;
    if (input.has('KeyS') || input.has('ArrowDown')) my += 1;
    if (input.has('KeyA') || input.has('ArrowLeft')) mx -= 1;
    if (input.has('KeyD') || input.has('ArrowRight')) mx += 1;

    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      const speed = 0.24;
      const nx = this.player.x + (mx / len) * speed * dt;
      const ny = this.player.y + (my / len) * speed * dt;
      const walls = this.getActiveWalls();
      if (!this.collides(nx, this.player.y, walls)) this.player.x = nx;
      if (!this.collides(this.player.x, ny, walls)) this.player.y = ny;

      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = 0.28;
        playSfx('stepSoft', { volume: 0.22, pitchVar: 0.1 });
      }
    }

    let prompt = null;
    if (!this.wallOpen && Math.hypot(this.player.x - this.lever.x, this.player.y - this.lever.y) < 0.075) {
      prompt = '[E] Slide Partition Wall B-2';
      if (input.consumeInteract()) {
        this.wallOpen = true;
        playSfx('door', { volume: 0.5 });
        playSfx('chime', { volume: 0.35 });
        callbacks.onStory('A wall that never existed at eye level slides quietly aside.');
      }
    } else if (Math.hypot(this.player.x - this.portal.x, this.player.y - this.portal.y) < 0.075) {
      prompt = '[E] Step Through Optical Aperture';
      if (input.consumeInteract()) {
        callbacks.onExitBlueprint();
      }
    }

    return { prompt };
  }

  collides(px, py, walls) {
    const r = this.player.r;
    for (const w of walls) {
      const cx = Math.max(w.x, Math.min(px, w.x + w.w));
      const cy = Math.max(w.y, Math.min(py, w.y + w.h));
      if (Math.hypot(px - cx, py - cy) < r) return true;
    }
    return false;
  }

  render(ctx, width, height) {
    const t = this.time;
    ctx.save();
    // Deep architectural Prussian blue
    ctx.fillStyle = '#0e2545';
    ctx.fillRect(0, 0, width, height);

    // Compute centered 16:10 blueprint sheet
    const scale = Math.min(width / 1000, height / 640);
    const bw = 960 * scale;
    const bh = 600 * scale;
    const ox = (width - bw) / 2;
    const oy = (height - bh) / 2;

    // Fine drafting grid
    ctx.strokeStyle = 'rgba(186, 218, 255, 0.09)';
    ctx.lineWidth = 1;
    const gridStep = 32 * scale;
    for (let x = ox % gridStep; x < width; x += gridStep) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
    }
    for (let y = oy % gridStep; y < height; y += gridStep) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
    }

    const toX = (u) => ox + u * bw;
    const toY = (v) => oy + v * bh;

    // Room floor annotations
    ctx.fillStyle = 'rgba(218, 236, 255, 0.45)';
    ctx.font = `500 ${Math.max(10, 12 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText('FIG. 03 — LIVING ROOM PLAN (1:50)', toX(0.10), toY(0.11));
    ctx.fillText('HIDDEN CORRIDOR', toX(0.55), toY(0.24));
    ctx.fillText('CRT TV', toX(0.15), toY(0.51));
    ctx.fillText('SOFA', toX(0.28), toY(0.75));

    // Drawn furniture footprints (matching Dimension II!)
    ctx.strokeStyle = 'rgba(218, 236, 255, 0.35)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.4;
    ctx.strokeRect(toX(0.13), toY(0.42), 0.06 * bw, 0.18 * bh); // TV Stand
    ctx.strokeRect(toX(0.24), toY(0.68), 0.18 * bw, 0.10 * bh); // Sofa
    ctx.setLineDash([]);

    // Active blueprint walls
    const walls = this.getActiveWalls();
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      const isSlider = i === walls.length - 1;
      ctx.fillStyle = isSlider ? 'rgba(232, 199, 131, 0.85)' : 'rgba(236, 245, 255, 0.92)';
      ctx.fillRect(toX(w.x), toY(w.y), w.w * bw, w.h * bh);
    }

    // Drafting Lever
    const lx = toX(this.lever.x), ly = toY(this.lever.y);
    ctx.strokeStyle = this.wallOpen ? '#8cc99c' : '#e8c783';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(lx, ly, 12 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = this.wallOpen ? '#8cc99c' : '#e8c783';
    ctx.beginPath();
    ctx.arc(lx, ly, 4.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText(this.wallOpen ? 'B-2 OPEN' : 'LEVER B-2', lx + 16 * scale, ly + 4 * scale);

    // Optical Portal (exit to Dimension IV)
    const px = toX(this.portal.x), py = toY(this.portal.y);
    for (let i = 0; i < 3; i++) {
      const r = (10 + ((t * 16 + i * 10) % 24)) * scale;
      ctx.strokeStyle = `rgba(246, 213, 142, ${1 - r / (34 * scale)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#faf7f0';
    ctx.beginPath();
    ctx.arc(px, py, 6 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f6d58e';
    ctx.fillText('PORTAL IV', px - 28 * scale, py - 24 * scale);

    // Player drafting-compass icon
    const ux = toX(this.player.x), uy = toY(this.player.y);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ux, uy, 8 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8c783';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ux, uy, 13 * scale, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }
}
