/* ==========================================================================
   blueprint-dim.js — Act III: The Crinkled Architectural Blueprint
   Pulled straight up from the lone street table!
   Features:
     - Tactile crinkled Prussian-blue cyanotype drafting paper with fold creases
     - Smooth top-down drafting-compass exploration & sliding partition wall B-2
     - Pinned Mountaintop Photograph in the hidden alcove -> pulls up into Act IV!
     - Returns exact screen-space target coordinates for the gray animated eye outline
   ========================================================================== */

import { playSfx, playFootstep } from './sfx.js';

export class BlueprintDimension {
  constructor() {
    this.paperCanvas = this.createCrinkledPaperTexture();
    this.photoImg = new Image();
    this.photoImg.src = 'assets/mountaintop_photo.jpg';
    this.reset();
  }

  /** Pre-renders authentic crinkled, folded Prussian-blue drafting paper texture */
  createCrinkledPaperTexture() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 640;
    const ctx = c.getContext('2d');

    // Deep Prussian cyanotype base gradient
    const bg = ctx.createRadialGradient(512, 320, 60, 512, 320, 620);
    bg.addColorStop(0, '#143662');
    bg.addColorStop(0.65, '#0f2b50');
    bg.addColorStop(1, '#091c38');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 640);

    // Subtle organic paper fiber grain
    for (let i = 0; i < 18000; i++) {
      const x = Math.random() * 1024;
      const y = Math.random() * 640;
      const bright = Math.random() > 0.5;
      ctx.fillStyle = bright ? 'rgba(210, 232, 255, 0.032)' : 'rgba(4, 12, 28, 0.045)';
      ctx.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }

    // Crinkled paper fold facets (soft diagonal shadow/highlight bands!)
    const creases = [
      [0, 180, 1024, 150, 0.08],
      [0, 445, 1024, 470, 0.07],
      [340, 0, 315, 640, 0.09],
      [690, 0, 718, 640, 0.08],
      [140, 0, 480, 640, 0.05],
      [860, 0, 560, 640, 0.05],
      [0, 310, 520, 140, 0.045],
      [520, 140, 1024, 380, 0.045],
    ];
    for (const [x1, y1, x2, y2, alpha] of creases) {
      // Soft wide crinkle shadow
      ctx.strokeStyle = `rgba(3, 10, 24, ${alpha * 1.6})`;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Crisp bright crease ridge right beside the shadow
      ctx.strokeStyle = `rgba(215, 238, 255, ${alpha * 1.45})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x1 + 2, y1 + 2);
      ctx.lineTo(x2 + 2, y2 + 2);
      ctx.stroke();
    }

    // Extra micro-crinkle facets across corners
    for (let i = 0; i < 24; i++) {
      const cx = Math.random() * 1024;
      const cy = Math.random() * 640;
      const len = 40 + Math.random() * 110;
      const ang = Math.random() * Math.PI;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(205, 232, 255, 0.055)' : 'rgba(2, 8, 20, 0.09)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(ang) * len * 0.5, cy - Math.sin(ang) * len * 0.5);
      ctx.lineTo(cx + Math.cos(ang) * len * 0.5, cy + Math.sin(ang) * len * 0.5);
      ctx.stroke();
    }

    return c;
  }

  reset() {
    this.player = { x: 0.20, y: 0.52, r: 0.022 };
    this.wallOpen = false;
    this.wallSlide = 0;
    this.photoPicked = false;
    this.stepTimer = 0;
    this.time = 0;
    this.lastGeom = { ox: 0, oy: 0, bw: 960, bh: 600, scale: 1 };

    this.baseWalls = [
      // Outer architectural walls
      { x: 0.08, y: 0.14, w: 0.84, h: 0.02 },
      { x: 0.08, y: 0.84, w: 0.84, h: 0.02 },
      { x: 0.08, y: 0.14, w: 0.02, h: 0.72 },
      { x: 0.90, y: 0.14, w: 0.02, h: 0.72 },
      // Inner divider revealing hidden drafting wing
      { x: 0.50, y: 0.14, w: 0.02, h: 0.44 },
      { x: 0.50, y: 0.70, w: 0.02, h: 0.16 },
      // Alcove baffle
      { x: 0.68, y: 0.34, w: 0.02, h: 0.50 },
    ];
    this.lever = { x: 0.34, y: 0.26 };
    this.photoSpot = { x: 0.80, y: 0.68 };
  }

  getActiveWalls() {
    const walls = [...this.baseWalls];
    const slideOffset = this.wallSlide * 0.135;
    walls.push({ x: 0.50, y: 0.58 - slideOffset, w: 0.02, h: 0.12 });
    return walls;
  }

  toScreen(u, v) {
    return {
      x: this.lastGeom.ox + u * this.lastGeom.bw,
      y: this.lastGeom.oy + v * this.lastGeom.bh,
    };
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
        this.stepTimer = 0.30;
        playFootstep('tile', { volume: 0.18 });
      }
    }

    let prompt = null;
    let targetScreen = null;

    if (!this.wallOpen && Math.hypot(this.player.x - this.lever.x, this.player.y - this.lever.y) < 0.085) {
      prompt = '[E] Slide Partition Wall B-2';
      targetScreen = this.toScreen(this.lever.x, this.lever.y);
      if (input.consumeInteract()) {
        this.wallOpen = true;
        playSfx('door', { volume: 0.48 });
        playSfx('chime', { volume: 0.30 });
        callbacks.onStory('A drafted wall slides aside, revealing the pinned photograph.');
      }
    } else if (!this.photoPicked && Math.hypot(this.player.x - this.photoSpot.x, this.player.y - this.photoSpot.y) < 0.095) {
      prompt = '[E] Pick Up Pinned Photograph';
      targetScreen = this.toScreen(this.photoSpot.x, this.photoSpot.y);
      if (input.consumeInteract()) {
        this.photoPicked = true;
        playSfx('paperPickup', { volume: 0.65 });
        callbacks.onPickPhoto();
      }
    }

    return { prompt, targetScreen };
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

    // Draw crinkled drafting paper seamlessly across entire viewport
    ctx.drawImage(this.paperCanvas, 0, 0, width, height);

    const scale = Math.min(width / 1000, height / 640);
    const bw = 960 * scale;
    const bh = 600 * scale;
    const ox = (width - bw) / 2;
    const oy = (height - bh) / 2;
    this.lastGeom = { ox, oy, bw, bh, scale };

    // Crisp architectural drafting grid
    ctx.strokeStyle = 'rgba(196, 224, 255, 0.09)';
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

    // Outer technical sheet border + corner title block
    ctx.strokeStyle = 'rgba(218, 236, 255, 0.34)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(toX(0.04), toY(0.06), 0.92 * bw, 0.88 * bh);

    ctx.fillStyle = 'rgba(222, 238, 255, 0.56)';
    ctx.font = `500 ${Math.max(10, 12 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText('SHEET 03 — STREET & RESIDENCE PLAN (SCALE 1:50)', toX(0.09), toY(0.11));
    ctx.fillText('DRAFTED ALCOVE', toX(0.55), toY(0.24));
    ctx.fillText('PORCH ENTRY', toX(0.13), toY(0.50));
    ctx.fillText('ARCHIVAL TABLE', toX(0.27), toY(0.76));

    // Architectural dashed footprints & dimension lines
    ctx.strokeStyle = 'rgba(218, 236, 255, 0.32)';
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.3;
    ctx.strokeRect(toX(0.13), toY(0.42), 0.06 * bw, 0.18 * bh);
    ctx.strokeRect(toX(0.25), toY(0.68), 0.16 * bw, 0.10 * bh);
    ctx.setLineDash([]);

    // Active blueprint walls
    const walls = this.getActiveWalls();
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      const isSlider = i === walls.length - 1;
      ctx.fillStyle = isSlider ? 'rgba(232, 199, 131, 0.88)' : 'rgba(236, 245, 255, 0.92)';
      ctx.fillRect(toX(w.x), toY(w.y), w.w * bw, w.h * bh);
    }

    // Drafting Lever B-2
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

    // Pinned Mountaintop Photograph resting directly on the crinkled blueprint!
    if (!this.photoPicked) {
      const px = toX(this.photoSpot.x);
      const py = toY(this.photoSpot.y);
      const pw = 88 * scale;
      const ph = 56 * scale;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.08 + Math.sin(t * 1.4) * 0.01);

      // Soft paper drop shadow
      ctx.fillStyle = 'rgba(2, 8, 22, 0.48)';
      ctx.fillRect(-pw / 2 + 4, -ph / 2 + 5, pw, ph);

      // Crisp white archival photo border
      ctx.fillStyle = '#f6f3eb';
      ctx.fillRect(-pw / 2, -ph / 2, pw, ph);

      if (this.photoImg.complete && this.photoImg.naturalWidth > 0) {
        const pad = 5 * scale;
        ctx.drawImage(this.photoImg, -pw / 2 + pad, -ph / 2 + pad, pw - pad * 2, ph - pad * 2);
      }

      // Brass pushpin holding photo to the blueprint
      ctx.fillStyle = '#e5c174';
      ctx.beginPath();
      ctx.arc(0, -ph / 2 + 4 * scale, 3.6 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#f6e2b4';
      ctx.fillText('FIG. IV — SUMMIT PHOTO', px - 68 * scale, py - 38 * scale);
    }

    // Player drafting-compass marker
    const ux = toX(this.player.x), uy = toY(this.player.y);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ux, uy, 7.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8c783';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(ux, uy, 13 * scale, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }
}
