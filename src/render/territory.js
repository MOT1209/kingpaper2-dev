/**
 * @file territory.js
 * @description طبقة الأراضي: صورة بحجم الخريطة (بكسل لكل خلية) تُحدَّث فقط للخلايا التي تغيّرت،
 * بدل رسم آلاف المستطيلات في كل إطار. تُرسم مكبّرة بدون تنعيم فتبقى المربعات حادة.
 */

import { world } from '../core/rules.js';

const WALL = [52, 52, 79, 255];
const WALL_TOP = [70, 70, 100, 255];

export class TerritoryLayer {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = world.W;
    this.canvas.height = world.H;
    this.ctx = this.canvas.getContext('2d');
    this.image = this.ctx.createImageData(world.W, world.H);
    this.colors = new Map();
    this.needFull = true;
    this.changed = true;
  }

  /** call after the map was reset or reshaped, or a player's colour changed */
  invalidate() {
    this.needFull = true;
    this.colors.clear();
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

  paint(i, human, fx) {
    const d = this.image.data;
    const o = i * 4;
    if (world.blocked[i]) {
      const top = i >= world.W && !world.blocked[i - world.W];
      const c = top ? WALL_TOP : WALL;
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
      return;
    }
    const id = world.owner[i];
    const p = id ? world.players.get(id) : null;
    if (!p) { d[o + 3] = 0; return; }
    const [r, g, b] = this.rgb(p.color);
    const base = p === human ? 0.55 : 0.4;
    const a = Math.min(0.9, base + (fx ? fx.flashAlpha(id) * 0.35 : 0));
    d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = Math.round(a * 255);
  }

  /** bring the image up to date with the world */
  update(human, fx) {
    const flashing = fx && fx.flash.size > 0;
    if (this.needFull || flashing || this.wasFlashing) {
      for (let i = 0; i < world.owner.length; i++) this.paint(i, human, fx);
      this.needFull = false;
      this.changed = true;
    } else if (world.dirty.length) {
      for (const i of world.dirty) this.paint(i, human, fx);
      this.changed = true;
    }
    this.wasFlashing = flashing;
    world.dirty.length = 0;
    if (this.changed) {
      this.ctx.putImageData(this.image, 0, 0);
      this.changed = false;
    }
  }

  /** draw in cell units (1 unit = 1 cell) */
  draw(ctx) {
    const prev = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.canvas, 0, 0, world.W, world.H);
    ctx.imageSmoothingEnabled = prev;
  }
}
