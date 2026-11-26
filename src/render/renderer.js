/*
 * RENDERER – setzt eine Szene aus Hintergrund, Gelände, Entitäten,
 * Motorrädern, Partikeln und Welt-Texten zusammen.
 */
import { Background } from './background.js';
import { TerrainRenderer } from './terrain-render.js';
import { ENTITY_DRAW, FOREGROUND } from './entity-render.js';
import { drawBike, drawRiderTumble } from './bike-render.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.bg = new Background();
    this.terrain = new TerrainRenderer();
    this.dpr = 1;
    this.W = 0; this.H = 0;
    this.quality = 'high';
    this.resize();
  }

  setQuality(q) { this.quality = q; this.resize(); }

  resize() {
    const dpr = this.quality === 'low' ? 1 : Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(320, window.innerWidth || 0), h = Math.max(240, window.innerHeight || 0);
    this.dpr = dpr; this.W = w; this.H = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.bg.key = '';
  }

  prepareTheme(theme, variant, key) {
    this.bg.build(theme, Math.round(this.H), variant, key);
    this.terrain.setTheme(theme, this.ctx, key + variant);
  }

  /**
   * scene: { track, level, camera, particles, time, bikes:[{def, body|pose, alpha, name, crashed, tumble}], popups }
   */
  render(scene) {
    const ctx = this.ctx, dpr = this.dpr, W = this.W, H = this.H;
    const cam = scene.camera;
    const ppm = cam.ppm(H);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.bg.draw(ctx, W, H, cam.x, cam.y, ppm, scene.time);

    // Welt-Transformation
    const s = ppm * dpr;
    const cx = cam.x + cam.ox, cy = cam.y + cam.oy;
    ctx.setTransform(s, 0, 0, s, (W / 2) * dpr - cx * s, (H * 0.55) * dpr - cy * s);
    const view = { x0: cx - W / 2 / ppm, x1: cx + W / 2 / ppm, y0: cy - (H * 0.55) / ppm, y1: cy + (H * 0.45) / ppm };
    const t = scene.time;
    const track = scene.track, level = scene.level;

    this.terrain.drawDecor(ctx, track, view, 'back', t, this.quality);
    // Hintergrund-Entitäten (Brücken unter Gelände-Linie sichtbar)
    for (const e of level.entities) {
      if (FOREGROUND.has(e.type)) continue;
      if (!inView(e, view)) continue;
      const f = ENTITY_DRAW[e.type];
      if (f && (e.type === 'pendulum' || e.type === 'platform')) f(ctx, e, t);
    }
    this.terrain.drawTerrain(ctx, track, view, t);
    this.terrain.drawWater(ctx, track, view, t);
    for (const e of level.entities) {
      if (FOREGROUND.has(e.type) || e.type === 'platform' || e.type === 'pendulum') continue;
      if (!inView(e, view)) continue;
      const f = ENTITY_DRAW[e.type];
      if (f) f(ctx, e, t);
    }

    // Motorräder
    for (const b of scene.bikes) this.drawBikeEntry(ctx, b, t);

    for (const e of level.entities) {
      if (!FOREGROUND.has(e.type)) continue;
      if (e.type === 'coin' && (e.taken || e.x < view.x0 - 1 || e.x > view.x1 + 1)) continue;
      if (e.type !== 'coin' && !inView(e, view)) continue;
      ENTITY_DRAW[e.type](ctx, e, t);
    }
    this.terrain.drawDecor(ctx, track, view, 'front', t, this.quality);
    scene.particles.draw(ctx, view);

    // Welt-Popups (z. B. „+5 Salto!")
    if (scene.popups) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const p of scene.popups) {
        const a = Math.min(1, p.life * 2);
        ctx.globalAlpha = a;
        ctx.font = `900 ${p.size || 0.6}px "Baloo 2", "Trebuchet MS", sans-serif`;
        ctx.lineWidth = 0.12; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
        ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color || '#fff'; ctx.fillText(p.text, p.x, p.y);
      }
      ctx.globalAlpha = 1;
    }
    // Namensschild Gegner
    for (const b of scene.bikes) {
      if (!b.name) continue;
      const x = b.pose.x, y = b.pose.y - 2.0;
      ctx.font = '700 0.42px "Baloo 2", sans-serif'; ctx.textAlign = 'center';
      const w = ctx.measureText(b.name).width + 0.4;
      ctx.fillStyle = 'rgba(10,14,30,0.7)'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 0.3, w, 0.55, 0.2); ctx.fill();
      ctx.fillStyle = b.nameColor || '#ff6b9a'; ctx.fillText(b.name, x, y + 0.02);
    }
  }

  drawBikeEntry(ctx, b, t) {
    const pose = b.pose;
    // Schatten auf dem Boden
    if (b.groundY != null) {
      const d = Math.max(0, b.groundY - pose.y);
      const a = Math.max(0, 0.35 - d * 0.04);
      if (a > 0.02) {
        ctx.fillStyle = `rgba(0,0,0,${a})`;
        ctx.beginPath(); ctx.ellipse(pose.x, b.groundY, 1.1 - Math.min(0.6, d * 0.05), 0.12, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
    drawBike(ctx, b.def, pose, { alpha: b.alpha ?? 1, quality: this.quality });
    if (b.tumble) drawRiderTumble(ctx, b.def, b.tumble.x, b.tumble.y, b.tumble.a);
  }
}

function inView(e, v) {
  const x0 = (e.x ?? e.px ?? 0) - 8;
  const x1 = (e.x2 ?? (e.x + (e.len || 0))) + 8;
  return x1 > v.x0 && x0 < v.x1;
}

/** Pose aus Physik-Körper ableiten */
export function poseFromBody(body, time, throttle = 0) {
  const c = body.c, [r, f] = body.wheels;
  return { x: c.x, y: c.y, a: c.a, rear: { x: r.x, y: r.y, spin: r.spin }, front: { x: f.x, y: f.y, spin: f.spin }, lean: body.leanVis, time, throttle, crashed: body.crashed };
}
