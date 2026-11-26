/*
 * LEVEL-LAUFZEIT
 * Hält Kollisionsgitter (statische Segmente in 4-m-Zellen), dynamische
 * Segmente, Entitäten, Checkpoint-Status und Todeszonen (Wasser, Absturz).
 */
import { createEntity } from './entities.js';

const CELL = 4;

export class Level {
  constructor(track) {
    this.track = track;
    this.time = 0;
    this.checkpointReached = false;
    this.entities = [];
    this.coins = [];
    this.dynamicSegs = [];
    this._q = [];
    this._qid = 1;
    this.minX = track.points[0].x - 10;
    const maxX = track.points[track.points.length - 1].x + 10;
    this.cells = Array.from({ length: Math.ceil((maxX - this.minX) / CELL) + 2 }, () => []);
    for (const s of track.segments) this._addStatic(s);
    for (const d of track.items) this.addEntity(d, true);
    this.refreshDynamic();
    this.totalCoins = this.coins.length;
  }

  _addStatic(s) {
    const a = Math.floor((Math.min(s.x1, s.x2) - this.minX) / CELL);
    const b = Math.floor((Math.max(s.x1, s.x2) - this.minX) / CELL);
    for (let i = Math.max(0, a); i <= Math.min(this.cells.length - 1, b); i++) this.cells[i].push(s);
  }

  addEntity(d, initial = false) {
    const e = createEntity(d);
    if (e.staticSegs) for (const s of e.staticSegs) this._addStatic(s);
    this.entities.push(e);
    if (e.type === 'coin') this.coins.push(e);
    if (e.segs && !initial) this.refreshDynamic();
    return e;
  }

  refreshDynamic() {
    this.dynamicSegs.length = 0;
    for (const e of this.entities) if (e.segs) for (const s of e.segs) this.dynamicSegs.push(s);
  }

  /** Segmente in der Nähe eines Kreises (wiederverwendetes Array!). */
  query(x, y, r) {
    const out = this._q;
    out.length = 0;
    const id = ++this._qid;
    const a = Math.floor((x - r - this.minX) / CELL), b = Math.floor((x + r - this.minX) / CELL);
    for (let i = Math.max(0, a); i <= Math.min(this.cells.length - 1, b); i++) {
      const cell = this.cells[i];
      for (let k = 0; k < cell.length; k++) {
        const s = cell[k];
        if (s._q === id) continue;
        s._q = id;
        if (Math.min(s.y1, s.y2) > y + r || Math.max(s.y1, s.y2) < y - r) continue;
        out.push(s);
      }
    }
    for (const s of this.dynamicSegs) {
      if (s.disabled) continue;
      if (Math.min(s.x1, s.x2) > x + r || Math.max(s.x1, s.x2) < x - r) continue;
      if (Math.min(s.y1, s.y2) > y + r || Math.max(s.y1, s.y2) < y - r) continue;
      out.push(s);
    }
    return out;
  }

  groundY(x) {
    return this.track.groundAt(x);
  }

  /** Spawnpunkt (Checkpoint oder Start) – liefert Position, Winkel. */
  spawnPoint(bike) {
    const x = this.checkpointReached ? this.track.checkpointX + 1.5 : this.track.startX + 1;
    const gy = this.track.rideY(x);
    const slope = Math.atan2(this.track.rideY(x + 1) - this.track.rideY(x - 1), 2);
    const p = bike.p;
    const lift = Math.max(p.rearWheel[1], p.frontWheel[1]) + p.wheelR + 0.05;
    return { x, y: gy - lift, a: slope };
  }

  update(dt, bike, ctx) {
    this.time += dt;
    bike.zoneAccel = 0;
    bike.gravityMul = 1;
    for (let i = 0; i < this.entities.length; i++) {
      const e = this.entities[i];
      if (e.update) {
        // Nur Entitäten in der Nähe aktiv simulieren (außer Plattformen/Kolben)
        if (e.type === 'coin' && Math.abs(e.x - bike.c.x) > 8) continue;
        e.update(dt, this, bike, ctx);
      }
    }
    // Wasser & Absturz
    if (!bike.crashed) {
      const c = bike.c;
      for (const w of this.track.water) {
        if (c.x > w.x1 && c.x < w.x2 && c.y > w.y + 0.1) {
          ctx.emit({ type: 'crash', reason: 'water', x: c.x, y: w.y, splash: true });
          break;
        }
      }
      if (c.y > this.track.deathY) ctx.emit({ type: 'crash', reason: 'fall', x: c.x, y: c.y });
    }
  }

  /** Fallen beim Respawn zurücksetzen (nur hinter dem Spawnpunkt liegende bleiben). */
  resetTraps(fromX) {
    for (const e of this.entities) {
      if (e.reset && e.type !== 'coin' && (e.x >= fromX - 5 || e.type === 'crumble')) e.reset(this);
    }
    this.refreshDynamic();
  }

  /** Simuliert nur Fallen/Plattformen (für Online-Gegner-Ansicht nicht nötig). */
  collectedCoins() {
    return this.coins.filter((c) => c.taken).length;
  }
}
