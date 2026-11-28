/* ==========================================================================
   pixel-house.js — Act I: The House (Inside the CRT Television)
   Seamless 2D pixel-art interior with cohesive articulated stickman animation
   (zero detached limbs!), warm light shafts, CRT glass feel, and real Foley.
   ========================================================================== */

import { playSfx, playFootstep } from './sfx.js';

export class PixelHouse {
  constructor() {
    this.w = 256;
    this.h = 160;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.ctx = this.canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;

    this.reset();
  }

  reset() {
    this.player = {
      x: 52,
      y: 126,
      vx: 0,
      facing: 1,
      walkPhase: 0,
      walkBlend: 0,
      present: true,
    };
    this.doorOpen = false;
    this.doorProgress = 0;
    this.exiting = false;
    this.stepTimer = 0;
    this.time = 0;
    this.dust = Array.from({ length: 18 }, () => ({
      x: Math.random() * this.w,
      y: 22 + Math.random() * 96,
      vx: 1.5 + Math.random() * 3.2,
      phase: Math.random() * 6.28,
    }));
  }

  update(dt, input, isActive, callbacks) {
    this.time += dt;

    for (const d of this.dust) {
      d.x += d.vx * dt;
      if (d.x > this.w) d.x = 0;
    }

    if (this.doorOpen && this.doorProgress < 1) {
      this.doorProgress = Math.min(1, this.doorProgress + dt * 2.1);
    }

    if (!isActive || !this.player.present) {
      this.render();
      return { prompt: null };
    }

    // If walking through the open doorway into Act II
    if (this.exiting) {
      this.player.vx = 42;
      this.player.facing = 1;
      this.player.x += this.player.vx * dt;
      this.player.walkPhase += dt * 9.5;
      this.player.walkBlend = Math.min(1, this.player.walkBlend + dt * 6);
      if (this.player.x > 224) {
        this.player.present = false;
        callbacks.onExitDoor();
      }
      this.render();
      return { prompt: null };
    }

    let move = 0;
    if (input.has('KeyA') || input.has('ArrowLeft')) move -= 1;
    if (input.has('KeyD') || input.has('ArrowRight')) move += 1;

    const targetVx = move * 56;
    this.player.vx += (targetVx - this.player.vx) * Math.min(1, dt * 14);
    const maxX = this.doorOpen ? 216 : 204;
    this.player.x = Math.max(22, Math.min(maxX, this.player.x + this.player.vx * dt));

    const speedRatio = Math.min(1, Math.abs(this.player.vx) / 56);
    if (move !== 0) {
      this.player.facing = move;
    }
    if (speedRatio > 0.12) {
      this.player.walkPhase += dt * (8.5 + speedRatio * 2.5);
      this.player.walkBlend = Math.min(1, this.player.walkBlend + dt * 10);
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = 0.30;
        playFootstep('wood', { volume: 0.28 });
      }
    } else {
      this.player.walkBlend = Math.max(0, this.player.walkBlend - dt * 10);
      this.stepTimer = Math.min(this.stepTimer, 0.08);
    }

    // Interactive objects
    let prompt = null;
    let targetPixel = null;
    const px = this.player.x;
    if (Math.abs(px - 208) < 24) {
      prompt = this.doorOpen ? '[E] Step Outside' : '[E] Open Front Door';
      targetPixel = { x: 212, y: 97 };
      if (input.consumeInteract()) {
        if (!this.doorOpen) {
          this.doorOpen = true;
          playSfx('door', { volume: 0.55 });
          if (callbacks.onDoorOpened) callbacks.onDoorOpened();
          callbacks.onStory('Through the open doorway, a real sunlit street stretches into the distance.');
        } else {
          this.exiting = true;
          playFootstep('wood', { volume: 0.32 });
        }
      }
    } else if (Math.abs(px - 166) < 16) {
      prompt = '[E] Examine Framed Photo';
      targetPixel = { x: 167, y: 54 };
      if (input.consumeInteract()) {
        playSfx('click', { volume: 0.28 });
        callbacks.onStory('A snowy ridge above the clouds. You do not remember taking it.');
      }
    } else if (Math.abs(px - 126) < 20) {
      prompt = '[E] Look Out Window';
      targetPixel = { x: 127, y: 56 };
      if (input.consumeInteract()) {
        playSfx('click', { volume: 0.28 });
        callbacks.onStory('A quiet afternoon sky. Somewhere beyond the glass, a long street waits.');
      }
    } else if (Math.abs(px - 78) < 16) {
      prompt = '[E] Check Wall Clock';
      targetPixel = { x: 79, y: 49 };
      if (input.consumeInteract()) {
        playSfx('click', { volume: 0.28 });
        callbacks.onStory('Four-fifteen. The hands twitch, never quite advancing.');
      }
    } else if (Math.abs(px - 36) < 16) {
      prompt = '[E] Inspect Floor Lamp';
      targetPixel = { x: 35, y: 72 };
      if (input.consumeInteract()) {
        playSfx('click', { volume: 0.28 });
        callbacks.onStory('A faint phosphor hum vibrates through the shade.');
      }
    }

    this.render();
    return { prompt, targetPixel };
  }

  /** Crisp pixel-aligned Bresenham line so articulated limbs never detach! */
  pixelLine(c, x0, y0, x1, y1, thickness = 2) {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    while (true) {
      c.fillRect(x0, y0, thickness, thickness);
      if (x0 === x1 && y0 === y1) break;
      const e2 = err * 2;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }

  render() {
    const c = this.ctx;
    const w = this.w, h = this.h;
    const t = this.time;

    // 1. Warm minimalist plaster wall with subtle horizontal banding
    c.fillStyle = '#efe7d6';
    c.fillRect(0, 0, w, 126);
    c.fillStyle = '#e7dec9';
    c.fillRect(0, 96, w, 30);

    // Crown molding / ceiling trim
    c.fillStyle = '#dcd1ba';
    c.fillRect(0, 0, w, 14);
    c.fillStyle = '#c5b89e';
    c.fillRect(0, 14, w, 2);

    // Subtle baseboard
    c.fillStyle = '#d6cab2';
    c.fillRect(0, 120, w, 6);
    c.fillStyle = '#bfb196';
    c.fillRect(0, 120, w, 1);

    // 2. Warm oak plank floor
    c.fillStyle = '#c7af8a';
    c.fillRect(0, 126, w, 34);
    c.fillStyle = '#b19771';
    c.fillRect(0, 126, w, 2);
    for (let y = 133; y < h; y += 7) {
      c.fillStyle = '#b99f79';
      c.fillRect(0, y, w, 1);
      for (let x = ((y * 13) % 40); x < w; x += 48) {
        c.fillRect(x, y, 1, 7);
      }
    }

    // Woven minimalist rug under sofa
    c.fillStyle = '#9c5a46';
    c.fillRect(54, 131, 68, 12);
    c.fillStyle = '#b66e56';
    c.fillRect(57, 133, 62, 8);
    c.fillStyle = '#e5d4b7';
    c.fillRect(60, 135, 56, 4);

    // 3. Diagonal sunlit shaft from window onto floor
    c.fillStyle = 'rgba(255, 244, 210, 0.16)';
    c.beginPath();
    c.moveTo(108, 76);
    c.lineTo(146, 76);
    c.lineTo(166, 136);
    c.lineTo(118, 136);
    c.closePath();
    c.fill();

    // 4. Floor lamp (left) with warm glow cone
    c.fillStyle = 'rgba(255, 224, 146, 0.20)';
    c.beginPath();
    c.moveTo(31, 78); c.lineTo(12, 126); c.lineTo(54, 126); c.lineTo(39, 78);
    c.closePath();
    c.fill();
    c.fillStyle = '#36322d';
    c.fillRect(34, 78, 2, 48);
    c.fillRect(29, 124, 12, 2);
    c.fillStyle = '#e3a552';
    c.fillRect(28, 66, 14, 12);
    c.fillStyle = '#fae19e';
    c.fillRect(30, 68, 10, 8);

    // 5. Minimalist terracotta sofa
    c.fillStyle = '#ad553d';
    c.fillRect(56, 102, 52, 20);
    c.fillStyle = '#c86a4f';
    c.fillRect(59, 104, 46, 13);
    c.fillStyle = '#8e422e';
    c.fillRect(54, 108, 5, 14);
    c.fillRect(105, 108, 5, 14);
    // Throw pillow
    c.fillStyle = '#e6d8be';
    c.fillRect(62, 106, 9, 9);
    c.fillStyle = '#36322d';
    c.fillRect(58, 122, 2, 4);
    c.fillRect(104, 122, 2, 4);

    // 6. Ticking wall clock
    c.fillStyle = '#36322d';
    c.fillRect(72, 42, 14, 14);
    c.fillStyle = '#faf6ee';
    c.fillRect(74, 44, 10, 10);
    c.fillStyle = '#36322d';
    c.fillRect(78, 46, 2, 4);
    const secTick = Math.floor(t * 2) % 4;
    const hx = [80, 81, 78, 76][secTick];
    const hy = [48, 50, 51, 49][secTick];
    c.fillStyle = '#c24e32';
    c.fillRect(hx, hy, 2, 2);

    // 7. Sunlit Window with drifting pixel clouds
    c.fillStyle = '#36322d';
    c.fillRect(106, 36, 42, 40);
    c.fillStyle = '#b9d6e4';
    c.fillRect(108, 38, 38, 36);
    c.fillStyle = '#dcebf2';
    c.fillRect(108, 62, 38, 12);
    const cloudX = Math.floor((t * 4.5) % 48) - 10;
    c.fillStyle = '#fbf8f0';
    c.fillRect(108 + Math.max(0, Math.min(26, cloudX)), 46, 12, 4);
    c.fillRect(108 + Math.max(0, Math.min(28, cloudX + 2)), 44, 7, 2);
    // Mullions
    c.fillStyle = '#36322d';
    c.fillRect(126, 38, 2, 36);
    c.fillRect(108, 55, 38, 2);

    // 8. Framed miniature mountain photograph on wall (foreshadowing Act III!)
    c.fillStyle = '#36322d';
    c.fillRect(157, 46, 20, 16);
    c.fillStyle = '#f5f2ea';
    c.fillRect(158, 47, 18, 14);
    c.fillStyle = '#a8c2d1';
    c.fillRect(160, 49, 14, 10);
    c.fillStyle = '#5a636b';
    c.fillRect(161, 55, 12, 4);
    c.fillRect(164, 53, 6, 2);
    c.fillStyle = '#f8f6f0';
    c.fillRect(165, 52, 4, 2);

    // Potted plant below photo
    c.fillStyle = '#bf684a';
    c.fillRect(162, 113, 10, 13);
    c.fillStyle = '#558553';
    c.fillRect(164, 102, 6, 11);
    c.fillRect(160, 105, 5, 6);
    c.fillRect(169, 104, 5, 7);

    // 9. Front Door (right side) — punches a true transparent portal to the live 3D Street when open!
    const dx = 198, dy = 68, dw = 28, dh = 58;
    c.fillStyle = '#36322d';
    c.fillRect(dx - 2, dy - 2, dw + 4, dh + 2);

    if (this.doorOpen) {
      // Clear doorway pixels to alpha=0 so the LIVE 3D Street & Porch renders straight through!
      c.clearRect(dx, dy, dw, dh);
      // Warm golden light spill on interior floor
      c.fillStyle = 'rgba(255, 242, 204, 0.22)';
      c.fillRect(dx - 16, dy + dh, dw + 16, 12);
      // Wooden door leaf swinging open to the right
      const slabW = Math.max(3, Math.round(dw * (1 - this.doorProgress * 0.88)));
      c.fillStyle = '#6c4f38';
      c.fillRect(dx + dw - slabW, dy, slabW, dh);
    } else {
      c.fillStyle = '#8a6445';
      c.fillRect(dx, dy, dw, dh);
      c.fillStyle = '#735135';
      c.fillRect(dx + 4, dy + 6, dw - 8, 20);
      c.fillRect(dx + 4, dy + 31, dw - 8, 21);
      c.fillStyle = '#e8c783';
      c.fillRect(dx + 4, dy + 28, 3, 3);
    }

    // 10. Cohesive Articulated Pixel Stickman
    if (this.player.present) {
      this.drawStickman(c, this.player.x, this.player.y);
    }

    // 11. Floating dust motes
    c.fillStyle = 'rgba(255, 250, 232, 0.52)';
    for (const d of this.dust) {
      const py = d.y + Math.sin(t * 1.4 + d.phase) * 3;
      c.fillRect(Math.round(d.x), Math.round(py), 1, 1);
    }
  }

  /**
   * Articulated, completely connected pixel stickman:
   * - Both legs pivot cleanly from the hip (pelvis) to each foot.
   * - Both arms pivot cleanly from the shoulder in natural counter-phase.
   * - ZERO detached limbs at any frame!
   */
  drawStickman(c, fx, fy) {
    const x = Math.round(fx);
    const y = Math.round(fy);
    const blend = this.player.walkBlend;
    const phase = this.player.walkPhase;
    const dir = this.player.facing;

    // Gentle natural bounce when walking
    const bob = Math.round(Math.abs(Math.sin(phase)) * 1.6 * blend);

    // Hip & shoulder anchor points (single connected skeleton!)
    const hipX = x;
    const hipY = y - 10 - bob;
    const shoulderX = x;
    const shoulderY = y - 18 - bob;

    // Foot positions: lifted foot ALWAYS swings forward in `dir`, planted foot pushes backward!
    const swing = Math.sin(phase) * 4.5 * blend * dir;
    const liftR = Math.max(0, Math.cos(phase)) * 2.4 * blend;
    const liftL = Math.max(0, -Math.cos(phase)) * 2.4 * blend;

    const footLX = hipX - swing;
    const footLY = y - 1 - liftL;
    const footRX = hipX + swing;
    const footRY = y - 1 - liftR;

    // Arms swing in natural counter-phase to legs
    const armSwing = Math.sin(phase) * 3.8 * blend * dir;
    const handLX = shoulderX + armSwing;
    const handLY = shoulderY + 6 - Math.abs(armSwing) * 0.25;
    const handRX = shoulderX - armSwing;
    const handRY = shoulderY + 6 - Math.abs(armSwing) * 0.25;

    // Ground shadow
    c.fillStyle = 'rgba(30, 26, 22, 0.22)';
    c.fillRect(x - 6, y, 12, 2);

    // Back arm & back leg (slightly softer ink for depth)
    c.fillStyle = '#2d2b28';
    this.pixelLine(c, hipX, hipY, footLX, footLY, 2);
    this.pixelLine(c, shoulderX, shoulderY, handLX, handLY, 2);

    // Connected torso spine
    c.fillStyle = '#1b1a18';
    c.fillRect(x - 1, shoulderY, 2, (hipY - shoulderY) + 2);

    // Front leg & front arm
    this.pixelLine(c, hipX, hipY, footRX, footRY, 2);
    this.pixelLine(c, shoulderX, shoulderY, handRX, handRY, 2);

    // Crisp circular pixel head anchored right atop the neck
    const hy = shoulderY - 9;
    c.fillStyle = '#1b1a18';
    c.fillRect(x - 4, hy, 8, 9);
    c.fillRect(x - 5, hy + 1, 10, 7);
    c.fillStyle = '#faf7f0';
    c.fillRect(x - 3, hy + 1, 6, 7);
    c.fillRect(x - 4, hy + 2, 8, 5);

    // Eyes (with occasional natural blink!)
    const blinking = (this.time % 4.3) > 4.18;
    c.fillStyle = '#1b1a18';
    const ex = dir > 0 ? x : x - 3;
    if (blinking) {
      c.fillRect(ex, hy + 4, 2, 1);
      c.fillRect(ex + 2, hy + 4, 2, 1);
    } else {
      c.fillRect(ex, hy + 3, 1, 2);
      c.fillRect(ex + 2, hy + 3, 1, 2);
    }
  }
}
