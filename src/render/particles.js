// Partikelsystem mit festem Pool (keine Garbage-Collection-Spitzen).
import { TAU } from '../core/math.js';

const MAX = 1400;

export class Particles {
  constructor() {
    this.pool = Array.from({ length: MAX }, () => ({ alive: false }));
    this.idx = 0;
    this.scale = 1; // Qualitätsfaktor
  }
  spawn(o) {
    const p = this.pool[this.idx];
    this.idx = (this.idx + 1) % MAX;
    p.alive = true;
    p.x = o.x; p.y = o.y;
    p.vx = o.vx || 0; p.vy = o.vy || 0;
    p.life = p.max = o.life || 0.6;
    p.size = o.size || 0.1; p.grow = o.grow || 0;
    p.color = o.color || '#fff';
    p.g = o.g ?? 0; p.drag = o.drag ?? 1.5;
    p.kind = o.kind || 'dot';
    p.rot = o.rot || 0; p.vr = o.vr || 0;
    p.glow = o.glow || false;
    p.text = o.text;
    return p;
  }
  burst(n, f) {
    n = Math.ceil(n * this.scale);
    for (let i = 0; i < n; i++) this.spawn(f(i));
  }
  update(dt) {
    for (const p of this.pool) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; continue; }
      p.vy += p.g * dt;
      const d = Math.max(0, 1 - p.drag * dt);
      p.vx *= d; p.vy *= d;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.size += p.grow * dt;
    }
  }
  clear() { for (const p of this.pool) p.alive = false; }
  draw(ctx, view) {
    const { x0, x1, y0, y1 } = view;
    for (const p of this.pool) {
      if (!p.alive || p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) continue;
      const t = p.life / p.max;
      ctx.globalAlpha = Math.min(1, t * 2);
      switch (p.kind) {
        case 'dot':
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.005, p.size), 0, TAU); ctx.fill();
          break;
        case 'smoke':
          ctx.globalAlpha = t * 0.45;
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.01, p.size), 0, TAU); ctx.fill();
          break;
        case 'spark':
          ctx.strokeStyle = p.color; ctx.lineWidth = p.size;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke();
          break;
        case 'flame': {
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
          g.addColorStop(0, 'rgba(255,250,200,0.95)'); g.addColorStop(0.4, p.color); g.addColorStop(1, 'rgba(255,60,0,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
          break;
        }
        case 'star': {
          ctx.fillStyle = p.color;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          const s = p.size;
          ctx.beginPath();
          for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.35 : s; const a = (i / 8) * TAU; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
          ctx.closePath(); ctx.fill(); ctx.restore();
          break;
        }
        case 'leaf':
          ctx.fillStyle = p.color;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, TAU); ctx.fill(); ctx.restore();
          break;
        case 'chunk':
          ctx.fillStyle = p.color;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7); ctx.restore();
          break;
        case 'ring':
          ctx.strokeStyle = p.color; ctx.lineWidth = 0.06 * t;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.stroke();
          break;
      }
    }
    ctx.globalAlpha = 1;
  }
}
