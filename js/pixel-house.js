/* ==========================================================================
   pixel-house.js — Dimension I: The 2D Pixel House
   Renders onto a crisp 240x150 offscreen canvas that ALSO streams LIVE onto
   the 3D CRT Television screen in Dimension II & Dimension V!
   ========================================================================== */

import { playSfx } from './sfx.js';

export class PixelHouse {
  constructor() {
    this.w = 240;
    this.h = 150;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.ctx = this.canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;

    this.reset();
  }

  reset() {
    this.player = {
      x: 56,
      y: 118,
      vx: 0,
      facing: 1,
      walkPhase: 0,
      present: true, // Becomes false after you step out of the TV!
    };
    this.doorOpen = false;
    this.doorProgress = 0; // 0..1
    this.stepTimer = 0;
    this.time = 0;
    this.dust = Array.from({ length: 14 }, () => ({
      x: Math.random() * this.w,
      y: 26 + Math.random() * 88,
      vx: 2 + Math.random() * 4,
      phase: Math.random() * 6.28,
    }));
  }

  /** Called every frame even when in 3D so the CRT TV stays alive! */
  update(dt, input, isActive, callbacks) {
    this.time += dt;

    for (const d of this.dust) {
      d.x += d.vx * dt;
      if (d.x > this.w) d.x = 0;
    }

    if (this.doorOpen && this.doorProgress < 1) {
      this.doorProgress = Math.min(1, this.doorProgress + dt * 2.4);
    }

    if (!isActive || !this.player.present) {
      this.render();
      return { prompt: null };
    }

    let move = 0;
    if (input.has('KeyA') || input.has('ArrowLeft')) move -= 1;
    if (input.has('KeyD') || input.has('ArrowRight')) move += 1;

    const speed = 58;
    this.player.vx = move * speed;
    this.player.x = Math.max(24, Math.min(206, this.player.x + this.player.vx * dt));

    if (move !== 0) {
      this.player.facing = move;
      this.player.walkPhase += dt * 11;
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = 0.28;
        playSfx('stepWood', { volume: 0.25, pitchVar: 0.12 });
      }
    } else {
      this.player.walkPhase = 0;
    }

    // Check nearby interactive objects
    let prompt = null;
    const px = this.player.x;
    if (Math.abs(px - 196) < 22) {
      prompt = this.doorOpen ? '[E] Step Outside' : '[E] Open Front Door';
      if (input.consumeInteract()) {
        if (!this.doorOpen) {
          this.doorOpen = true;
          playSfx('door', { volume: 0.55 });
          callbacks.onStory('The doorway glows brighter than it should.');
        } else {
          this.player.present = false;
          callbacks.onExitDoor();
        }
      }
    } else if (Math.abs(px - 88) < 18) {
      prompt = '[E] Look at Clock';
      if (input.consumeInteract()) {
        playSfx('click', { volume: 0.3 });
        callbacks.onStory('It ticks, though the hands never seem to reach the hour.');
      }
    } else if (Math.abs(px - 132) < 18) {
      prompt = '[E] Look Out Window';
      if (input.consumeInteract()) {
        playSfx('click', { volume: 0.3 });
        callbacks.onStory('Flat clouds drifting across a flat sky. Everything feels painted.');
      }
    } else if (Math.abs(px - 42) < 18) {
      prompt = '[E] Inspect Lamp';
      if (input.consumeInteract()) {
        playSfx('click', { volume: 0.3 });
        callbacks.onStory('A warm hum. Almost like static behind glass.');
      }
    }

    this.render();
    return { prompt };
  }

  render() {
    const c = this.ctx;
    const w = this.w, h = this.h;
    const t = this.time;

    // 1. Warm minimalist cream plaster wall
    c.fillStyle = '#efe8d8';
    c.fillRect(0, 0, w, 118);

    // Subtle ceiling trim
    c.fillStyle = '#dfd5c0';
    c.fillRect(0, 0, w, 14);
    c.fillStyle = '#c8bca5';
    c.fillRect(0, 14, w, 2);

    // 2. Wooden plank floor + baseboard
    c.fillStyle = '#c9b492';
    c.fillRect(0, 118, w, 32);
    c.fillStyle = '#b49c78';
    c.fillRect(0, 118, w, 3);
    for (let y = 126; y < h; y += 8) {
      c.fillStyle = '#ba9f79';
      c.fillRect(0, y, w, 1);
    }

    // 3. Floor lamp (left) with warm light cone
    c.fillStyle = 'rgba(255, 224, 148, 0.22)';
    c.beginPath();
    c.moveTo(37, 74); c.lineTo(18, 118); c.lineTo(58, 118); c.lineTo(43, 74);
    c.closePath();
    c.fill();
    c.fillStyle = '#3b3732';
    c.fillRect(39, 74, 2, 44);
    c.fillRect(34, 116, 12, 2);
    c.fillStyle = '#e5a957';
    c.fillRect(33, 64, 14, 10);
    c.fillStyle = '#f8df9c';
    c.fillRect(35, 66, 10, 6);

    // 4. Minimalist terracotta sofa
    c.fillStyle = '#b85c42';
    c.fillRect(54, 96, 44, 18);
    c.fillStyle = '#cf7257';
    c.fillRect(56, 98, 40, 12);
    c.fillStyle = '#994832';
    c.fillRect(52, 102, 5, 14);
    c.fillRect(95, 102, 5, 14);
    c.fillStyle = '#3b3732';
    c.fillRect(55, 114, 2, 4);
    c.fillRect(95, 114, 2, 4);

    // 5. Ticking pixel wall clock
    c.fillStyle = '#3b3732';
    c.fillRect(82, 42, 14, 14);
    c.fillStyle = '#faf7f0';
    c.fillRect(84, 44, 10, 10);
    c.fillStyle = '#3b3732';
    c.fillRect(88, 46, 2, 4);
    const secTick = Math.floor(t * 2) % 4;
    const hx = [90, 91, 88, 86][secTick];
    const hy = [48, 50, 51, 49][secTick];
    c.fillStyle = '#c45335';
    c.fillRect(hx, hy, 2, 2);

    // 6. Sunlit Window with drifting pixel clouds
    c.fillStyle = '#3b3732';
    c.fillRect(116, 36, 36, 38);
    c.fillStyle = '#bcd6e0';
    c.fillRect(118, 38, 32, 34);
    const cloudX = Math.floor((t * 5) % 44) - 10;
    c.fillStyle = '#f7f4ec';
    c.fillRect(118 + Math.max(0, Math.min(22, cloudX)), 46, 10, 4);
    c.fillRect(118 + Math.max(0, Math.min(24, cloudX + 2)), 44, 6, 2);
    // Window frame mullions
    c.fillStyle = '#3b3732';
    c.fillRect(133, 38, 2, 34);
    c.fillRect(118, 54, 32, 2);

    // 7. Potted plant
    c.fillStyle = '#c46d4e';
    c.fillRect(160, 106, 10, 12);
    c.fillStyle = '#5d8a5b';
    c.fillRect(162, 96, 6, 10);
    c.fillRect(159, 99, 4, 5);
    c.fillRect(167, 98, 4, 6);

    // 8. Front Door (right side) — glows softly when opened!
    const dx = 188, dy = 66, dw = 26, dh = 52;
    c.fillStyle = '#3b3732';
    c.fillRect(dx - 2, dy - 2, dw + 4, dh + 2);

    if (this.doorOpen) {
      // Bright luminous void outside the door (the CRT screen exit!)
      const pulse = 0.85 + 0.15 * Math.sin(t * 4);
      c.fillStyle = `rgba(255, 248, 224, ${pulse})`;
      c.fillRect(dx, dy, dw, dh);
      // Door swinging inward
      const slabW = Math.max(4, Math.round(dw * (1 - this.doorProgress * 0.82)));
      c.fillStyle = '#6f523a';
      c.fillRect(dx + dw - slabW, dy, slabW, dh);
    } else {
      c.fillStyle = '#8b6647';
      c.fillRect(dx, dy, dw, dh);
      c.fillStyle = '#755438';
      c.fillRect(dx + 4, dy + 5, dw - 8, 18);
      c.fillRect(dx + 4, dy + 28, dw - 8, 18);
      c.fillStyle = '#e8c783';
      c.fillRect(dx + 4, dy + 26, 3, 3);
    }

    // 9. Pixel Stick Figure Player (drawn only while still inside the 2D house!)
    if (this.player.present) {
      this.drawStickman(c, Math.round(this.player.x), Math.round(this.player.y));
    }

    // 10. Floating pixel dust motes
    c.fillStyle = 'rgba(255, 250, 232, 0.55)';
    for (const d of this.dust) {
      const py = d.y + Math.sin(t * 1.4 + d.phase) * 3;
      c.fillRect(Math.round(d.x), Math.round(py), 1, 1);
    }
  }

  drawStickman(c, x, y) {
    const moving = Math.abs(this.player.vx) > 1;
    const stride = moving ? Math.round(Math.sin(this.player.walkPhase) * 4) : 0;
    const bob = moving ? Math.abs(Math.round(Math.cos(this.player.walkPhase))) : 0;
    const dir = this.player.facing;

    // Ground shadow
    c.fillStyle = 'rgba(34, 30, 26, 0.22)';
    c.fillRect(x - 5, y, 10, 2);

    c.fillStyle = '#1e1d1b';
    // Legs
    c.fillRect(x - 2 - stride, y - 6, 2, 6);
    c.fillRect(x + 1 + stride, y - 6, 2, 6);
    // Torso
    c.fillRect(x - 1, y - 15 - bob, 2, 10);
    // Arms
    c.fillRect(x - 4 - Math.round(stride * 0.5), y - 13 - bob, 3, 2);
    c.fillRect(x + 1 + Math.round(stride * 0.5), y - 13 - bob, 3, 2);

    // Crisp circular pixel head
    const hy = y - 24 - bob;
    c.fillStyle = '#1e1d1b';
    c.fillRect(x - 4, hy, 8, 9);
    c.fillRect(x - 5, hy + 1, 10, 7);
    c.fillStyle = '#faf7f0';
    c.fillRect(x - 3, hy + 1, 6, 7);
    c.fillRect(x - 4, hy + 2, 8, 5);
    // Eyes
    c.fillStyle = '#1e1d1b';
    const ex = dir > 0 ? x : x - 3;
    c.fillRect(ex, hy + 3, 1, 2);
    c.fillRect(ex + 2, hy + 3, 1, 2);
  }
}
