/**
 * @file minimap.js
 * @description خريطة مصغّرة: الأراضي، العوائق، مواقع اللاعبين، ومنطقة الرؤية.
 */

import { world } from '../core/rules.js';

export class Minimap {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.layer = document.createElement('canvas');
    this.layer.width = world.W;
    this.layer.height = world.H;
    this.lctx = this.layer.getContext('2d');
    this.image = this.lctx.createImageData(world.W, world.H);
    this.timer = 0;
    this.colors = new Map(); // id -> [r,g,b]
  }

  rgb(color) {
    let c = this.colors.get(color);
    if (!c) {
      const m = /^#([0-9a-f]{6})$/i.exec(color || '');
      const n = m ? parseInt(m[1], 16) : 0x3b82f6;
      c = [n >> 16, (n >> 8) & 255, n & 255];
      this.colors.set(color, c);
    }
    return c;
  }

  /** rebuild the territory layer (cheap: 160x160 pixels) */
  rebuild(players) {
    const d = this.image.data;
    const { owner, blocked, trail } = world;
    for (let i = 0; i < owner.length; i++) {
      const o = i * 4;
      if (blocked[i]) { d[o] = 70; d[o + 1] = 70; d[o + 2] = 90; d[o + 3] = 255; continue; }
      const id = owner[i] || trail[i];
      const p = id ? players.get(id) : null;
      if (p) {
        const [r, g, b] = this.rgb(p.color);
        d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = owner[i] ? 210 : 255;
      } else {
        d[o] = 26; d[o + 1] = 26; d[o + 2] = 46; d[o + 3] = 230;
      }
    }
    this.lctx.putImageData(this.image, 0, 0);
  }

  draw(dt, players, human, view) {
    this.timer -= dt;
    if (this.timer <= 0) { this.rebuild(players); this.timer = 0.2; }

    const dpr = window.devicePixelRatio || 1;
    const size = this.canvas.clientWidth;
    if (this.canvas.width !== Math.round(size * dpr)) {
      this.canvas.width = this.canvas.height = Math.round(size * dpr);
    }
    const ctx = this.ctx;
    const k = (size * dpr) / world.W;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.layer, 0, 0, this.canvas.width, this.canvas.height);

    // view rectangle
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = dpr;
    ctx.strokeRect(view.x0 * k, view.y0 * k, (view.x1 - view.x0) * k, (view.y1 - view.y0) * k);

    // players
    for (const p of players.values()) {
      if (!p.alive) continue;
      const r = (p === human ? 3.2 : 2.2) * dpr;
      ctx.fillStyle = p === human ? '#fff' : p.color;
      ctx.beginPath();
      ctx.arc(p.x * k, p.y * k, r, 0, Math.PI * 2);
      ctx.fill();
      if (p === human) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.5 * dpr;
        ctx.stroke();
      }
    }
  }
}
