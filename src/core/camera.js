// Dynamische Kamera: folgt dem Motorrad mit Vorausschau, zoomt bei Tempo heraus, Bildschirmwackeln.
import { clamp, lerp } from './math.js';

export class Camera {
  constructor() {
    this.x = 0; this.y = 0; this.zoom = 1; this.shake = 0;
    this.ox = 0; this.oy = 0;
    this.viewMeters = 13; // sichtbare Höhe in Metern bei Zoom 1
  }
  snap(x, y) { this.x = x; this.y = y; }
  addShake(v) { this.shake = Math.min(1.2, this.shake + v); }
  update(dt, target) {
    const { x, y, vx, vy } = target;
    const look = clamp(vx * 0.32, -4, 9);
    const tx = x + look + 2.5;
    const ty = y - 1.2 + clamp(vy * 0.12, -2, 3);
    const k = 1 - Math.exp(-dt * 5.5);
    const ky = 1 - Math.exp(-dt * 4);
    this.x = lerp(this.x, tx, k);
    this.y = lerp(this.y, ty, ky);
    const sp = Math.hypot(vx, vy);
    const tz = clamp(1.12 - sp / 70, 0.72, 1.12);
    this.zoom = lerp(this.zoom, tz, 1 - Math.exp(-dt * 1.5));
    this.shake = Math.max(0, this.shake - dt * 2.2);
    const s = this.shake * this.shake * 0.35;
    this.ox = (Math.random() - 0.5) * s; this.oy = (Math.random() - 0.5) * s;
  }
  ppm(h) { return (h / this.viewMeters) * this.zoom; }
}
