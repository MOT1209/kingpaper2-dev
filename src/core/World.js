import { CONFIG } from './config.js';

export class World {
  constructor() {
    this.W = CONFIG.MAP_W;
    this.H = CONFIG.MAP_H;
    this.owner = new Uint8Array(this.W * this.H);
    this.trail = new Uint8Array(this.W * this.H);
    this.trailOrder = new Uint16Array(this.W * this.H);
    this.players = new Map();
    this.dirty = [];
    // Event hooks (set by the game): onKill(victim, killer, reason), onCapture(player, gained)
    this.onKill = null;
    this.onCapture = null;
  }

  /** Clear the whole map (players are kept). */
  reset() {
    this.owner.fill(0);
    this.trail.fill(0);
    this.trailOrder.fill(0);
    this.dirty.length = 0;
    for (const p of this.players.values()) p.area = 0;
  }

  setOwner(idx, id) {
    const prev = this.owner[idx];
    if (prev === id) return;
    const prevP = prev ? this.players.get(prev) : null;
    const nextP = id ? this.players.get(id) : null;
    if (prevP) prevP.area--;
    if (nextP) nextP.area++;
    this.owner[idx] = id;
    this.dirty.push(idx);
  }

  percent(p) {
    return (p.area / (this.W * this.H)) * 100;
  }
}
