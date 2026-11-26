/*
 * PARALLAX-HINTERGRUND
 * Himmel, Sonne, Wolken und drei vorgerenderte Landschaftsebenen
 * (Berge, Hügel mit Bäumen, Waldrand). Die Ebenen werden einmalig pro
 * Theme/Auflösung in Offscreen-Canvas gezeichnet und dann nur noch kopiert.
 */
import { makeRng, hashString, TAU } from '../core/math.js';

const LAYER_W = 2400;

function mk(w, h) {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  return c;
}

function ridge(rng, w, base, amp, rough, octaves = 4) {
  // periodische Höhenlinie (nahtlos kachelbar)
  const pts = [];
  const phases = Array.from({ length: octaves }, () => rng() * TAU);
  for (let x = 0; x <= w; x += 6) {
    let y = 0;
    for (let o = 0; o < octaves; o++) {
      const f = (o + 1) * (o + 1);
      y += Math.sin((x / w) * TAU * f * rough + phases[o]) / (o + 1);
    }
    pts.push([x, base - y * amp]);
  }
  return pts;
}

function drawTreeSil(ctx, x, y, s, color, pine) {
  ctx.fillStyle = color;
  if (pine) {
    ctx.beginPath(); ctx.moveTo(x, y - 34 * s); ctx.lineTo(x + 10 * s, y); ctx.lineTo(x - 10 * s, y); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillRect(x - 1.5 * s, y - 10 * s, 3 * s, 10 * s);
    ctx.beginPath(); ctx.arc(x, y - 16 * s, 9 * s, 0, TAU); ctx.arc(x - 6 * s, y - 11 * s, 6 * s, 0, TAU); ctx.arc(x + 6 * s, y - 11 * s, 6 * s, 0, TAU); ctx.fill();
  }
}

export class Background {
  constructor() {
    this.key = '';
    this.layers = [];
    this.clouds = [];
    this.birds = [];
  }

  build(theme, H, variant = 'day', seedKey = 'gl') {
    const key = `${seedKey}|${variant}|${H}|${theme.sky.join()}`;
    if (key === this.key) return;
    this.key = key;
    this.theme = theme;
    this.variant = variant;
    const rng = makeRng(hashString(seedKey + variant));
    const layers = [];
    const volcano = variant === 'volcano';
    const boss = variant === 'boss';

    // Ebene 1 – ferne Berge
    {
      const h = Math.round(H * 0.7);
      const c = mk(LAYER_W, h), g = c.getContext('2d');
      const pts = ridge(rng, LAYER_W, h * 0.55, h * 0.16, 1, 4);
      const grd = g.createLinearGradient(0, h * 0.2, 0, h);
      grd.addColorStop(0, theme.far); grd.addColorStop(1, mixFog(theme.far, theme.sky[2], 0.5));
      g.fillStyle = grd;
      g.beginPath(); g.moveTo(0, h);
      for (const p of pts) g.lineTo(p[0], p[1]);
      g.lineTo(LAYER_W, h); g.closePath(); g.fill();
      // Schneekappen / Glut
      g.save(); g.beginPath(); g.moveTo(0, h);
      for (const p of pts) g.lineTo(p[0], p[1]);
      g.lineTo(LAYER_W, h); g.closePath(); g.clip();
      const top = Math.min(...pts.map((p) => p[1]));
      g.fillStyle = volcano ? 'rgba(255,110,30,0.35)' : boss ? 'rgba(255,200,170,0.3)' : 'rgba(255,255,255,0.75)';
      for (let i = 1; i < pts.length - 1; i++) {
        const p = pts[i];
        if (p[1] < top + h * 0.08 && pts[i - 1][1] > p[1] && pts[i + 1][1] >= p[1]) {
          g.beginPath(); g.moveTo(p[0] - 60, p[1] + 40); g.lineTo(p[0], p[1] - 2); g.lineTo(p[0] + 60, p[1] + 40);
          g.lineTo(p[0] + 25, p[1] + 28); g.lineTo(p[0], p[1] + 38); g.lineTo(p[0] - 25, p[1] + 26); g.closePath(); g.fill();
        }
      }
      g.restore();
      if (volcano) {
        // Vulkankegel mit Lava
        for (let i = 0; i < 2; i++) {
          const vx = LAYER_W * (0.25 + i * 0.5), vy = h * 0.32;
          g.fillStyle = '#2a120d';
          g.beginPath(); g.moveTo(vx - 260, h); g.lineTo(vx - 40, vy); g.lineTo(vx + 40, vy); g.lineTo(vx + 260, h); g.fill();
          g.strokeStyle = '#ff6a1a'; g.lineWidth = 6;
          g.beginPath(); g.moveTo(vx - 10, vy); g.quadraticCurveTo(vx - 30, vy + 80, vx - 80, h * 0.8); g.stroke();
          const gl = g.createRadialGradient(vx, vy, 0, vx, vy, 120); gl.addColorStop(0, 'rgba(255,140,40,0.8)'); gl.addColorStop(1, 'rgba(255,60,0,0)');
          g.fillStyle = gl; g.beginPath(); g.arc(vx, vy, 120, 0, TAU); g.fill();
        }
      }
      layers.push({ c, f: 0.04, vy: 0.02, bottom: H * 0.86 });
    }
    // Ebene 2 – Hügel mit Baumsilhouetten (+ See)
    {
      const h = Math.round(H * 0.55);
      const c = mk(LAYER_W, h), g = c.getContext('2d');
      const pts = ridge(rng, LAYER_W, h * 0.5, h * 0.12, 2, 3);
      const grd = g.createLinearGradient(0, h * 0.3, 0, h);
      grd.addColorStop(0, mixFog(theme.mid, theme.sky[2], 0.25)); grd.addColorStop(1, theme.mid);
      g.fillStyle = grd;
      g.beginPath(); g.moveTo(0, h); for (const p of pts) g.lineTo(p[0], p[1]); g.lineTo(LAYER_W, h); g.closePath(); g.fill();
      const silCol = mixFog(theme.mid, '#000000', 0.12);
      for (let i = 0; i < 90; i++) {
        const x = rng() * LAYER_W;
        const idx = Math.min(pts.length - 1, Math.round(x / 6));
        if (volcano) { g.fillStyle = silCol; g.fillRect(x, pts[idx][1] - 8, 3, 10); continue; }
        drawTreeSil(g, x, pts[idx][1] + 4, rng.range(0.5, 0.9), silCol, rng() < 0.4);
      }
      if (boss) {
        // Ruinen-Türme am Horizont
        for (let i = 0; i < 4; i++) {
          const x = rng() * LAYER_W, idx = Math.min(pts.length - 1, Math.round(x / 6)), y = pts[idx][1] + 6;
          g.fillStyle = mixFog(theme.mid, '#000', 0.3);
          g.fillRect(x - 14, y - 110, 28, 110);
          for (let k = 0; k < 4; k++) g.fillRect(x - 18 + k * 10, y - 122, 6, 14);
          g.fillStyle = 'rgba(255,200,120,0.5)'; g.fillRect(x - 3, y - 80, 6, 12);
        }
      }
      // See
      if (!volcano) {
        const lx = rng.range(200, LAYER_W - 600), lw = rng.range(260, 420), ly = h * 0.78;
        const wg = g.createLinearGradient(0, ly, 0, ly + 40);
        wg.addColorStop(0, theme.water[0]); wg.addColorStop(1, theme.water[1]);
        g.fillStyle = wg;
        g.beginPath(); g.ellipse(lx + lw / 2, ly + 14, lw / 2, 18, 0, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 2;
        for (let k = 0; k < 6; k++) { const xx = lx + 40 + rng() * (lw - 80); g.beginPath(); g.moveTo(xx, ly + 8 + k * 3); g.lineTo(xx + 30, ly + 8 + k * 3); g.stroke(); }
      } else {
        g.fillStyle = 'rgba(255,90,20,0.6)';
        for (let k = 0; k < 5; k++) { const xx = rng() * LAYER_W; g.fillRect(xx, h * 0.8, rng.range(60, 200), 4); }
      }
      layers.push({ c, f: 0.12, vy: 0.05, bottom: H * 0.95 });
    }
    // Ebene 3 – naher Waldrand
    {
      const h = Math.round(H * 0.5);
      const c = mk(LAYER_W, h), g = c.getContext('2d');
      const pts = ridge(rng, LAYER_W, h * 0.55, h * 0.1, 3, 3);
      const nearCol = theme.near;
      for (let i = 0; i < 70; i++) {
        const x = rng() * LAYER_W;
        const idx = Math.min(pts.length - 1, Math.round(x / 6));
        const y = pts[idx][1] + 10;
        if (volcano) {
          g.fillStyle = '#140806';
          g.beginPath(); g.moveTo(x - 20, y + 20); g.lineTo(x - 4, y - rng.range(30, 70)); g.lineTo(x + 8, y - rng.range(20, 50)); g.lineTo(x + 24, y + 20); g.fill();
          continue;
        }
        const s = rng.range(1.0, 1.7);
        const pine = rng() < 0.45;
        drawTreeSil(g, x, y, s, mixFog(nearCol, '#000', 0.18), pine);
        if (!pine) {
          g.fillStyle = mixFog(nearCol, '#ffffff', 0.12);
          g.beginPath(); g.arc(x - 3 * s, y - 20 * s, 4 * s, 0, TAU); g.fill();
        }
      }
      const grd = g.createLinearGradient(0, h * 0.4, 0, h);
      grd.addColorStop(0, nearCol); grd.addColorStop(1, mixFog(nearCol, '#000', 0.25));
      g.fillStyle = grd;
      g.beginPath(); g.moveTo(0, h); for (const p of pts) g.lineTo(p[0], p[1]); g.lineTo(LAYER_W, h); g.closePath(); g.fill();
      layers.push({ c, f: 0.25, vy: 0.1, bottom: H * 1.05 });
    }
    this.layers = layers;
    // Wolken
    this.clouds = Array.from({ length: 9 }, (_, i) => ({
      x: rng() * 3000, y: rng.range(0.05, 0.38), s: rng.range(0.6, 1.5), sp: rng.range(4, 12), f: rng.range(0.02, 0.06),
      sprite: makeCloud(rng, volcano, boss),
    }));
    this.birds = Array.from({ length: volcano ? 0 : 5 }, () => ({ x: rng() * 2000, y: rng.range(0.12, 0.3), ph: rng() * TAU, sp: rng.range(25, 40) }));
  }

  draw(ctx, W, H, camX, camY, ppm, time) {
    const th = this.theme;
    // Himmel
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, th.sky[0]); sky.addColorStop(0.55, th.sky[1]); sky.addColorStop(1, th.sky[2]);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // Sonne
    const sx = W * 0.78, sy = H * (this.variant === 'boss' ? 0.42 : 0.2), sr = H * 0.07;
    const glow = ctx.createRadialGradient(sx, sy, sr * 0.3, sx, sy, sr * 5);
    glow.addColorStop(0, hexA(th.sun, 0.9)); glow.addColorStop(0.25, hexA(th.sun, 0.35)); glow.addColorStop(1, hexA(th.sun, 0));
    ctx.fillStyle = glow; ctx.fillRect(sx - sr * 5, sy - sr * 5, sr * 10, sr * 10);
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(time * 0.03);
    ctx.fillStyle = hexA(th.sun, 0.12);
    for (let i = 0; i < 12; i++) { ctx.rotate(TAU / 12); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sr * 6, -sr * 0.5); ctx.lineTo(sr * 6, sr * 0.5); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = th.sun; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill();
    // Wolken
    for (const c of this.clouds) {
      const cw = c.sprite.width * c.s * (H / 900);
      const span = W + cw * 2;
      let x = ((c.x + time * c.sp - camX * ppm * c.f) % span + span) % span - cw;
      ctx.globalAlpha = 0.9;
      ctx.drawImage(c.sprite, x, c.y * H, cw, c.sprite.height * c.s * (H / 900));
    }
    ctx.globalAlpha = 1;
    // Vögel
    ctx.strokeStyle = 'rgba(40,50,60,0.6)'; ctx.lineWidth = Math.max(1, H / 500);
    for (const b of this.birds) {
      const x = ((b.x + time * b.sp - camX * ppm * 0.03) % (W + 200) + W + 200) % (W + 200) - 100;
      const y = b.y * H + Math.sin(time + b.ph) * 10;
      const f = Math.sin(time * 9 + b.ph) * 5;
      ctx.beginPath(); ctx.moveTo(x - 8, y - f); ctx.quadraticCurveTo(x - 3, y - 3, x, y); ctx.quadraticCurveTo(x + 3, y - 3, x + 8, y - f); ctx.stroke();
    }
    // Parallax-Ebenen
    for (const L of this.layers) {
      const w = L.c.width, h = L.c.height;
      const ox = -((camX * ppm * L.f) % w + w) % w;
      const oy = L.bottom - h - camY * ppm * L.vy * 0.25;
      for (let x = ox; x < W; x += w) ctx.drawImage(L.c, x, oy);
      if (oy + h < H) { ctx.fillStyle = fillBelow(L.c); ctx.fillRect(0, oy + h - 1, W, H - (oy + h) + 1); }
    }
    // Dunst
    ctx.fillStyle = th.fog; ctx.fillRect(0, H * 0.55, W, H * 0.45);
  }
}

const belowCache = new WeakMap();
function fillBelow(c) {
  if (belowCache.has(c)) return belowCache.get(c);
  const g = c.getContext('2d');
  const d = g.getImageData(c.width >> 1, c.height - 1, 1, 1).data;
  const col = `rgb(${d[0]},${d[1]},${d[2]})`;
  belowCache.set(c, col);
  return col;
}

function makeCloud(rng, volcano, boss) {
  const w = 360, h = 150;
  const c = mk(w, h), g = c.getContext('2d');
  const n = rng.int(5, 8);
  const blobs = Array.from({ length: n }, (_, i) => ({ x: 60 + (i / (n - 1)) * 240 + rng.range(-15, 15), y: 90 - Math.sin((i / (n - 1)) * Math.PI) * rng.range(25, 45), r: rng.range(30, 52) }));
  const base = volcano ? 'rgba(70,40,35,0.9)' : boss ? 'rgba(255,200,190,0.85)' : 'rgba(255,255,255,0.96)';
  const shade = volcano ? 'rgba(30,15,12,0.6)' : boss ? 'rgba(140,80,120,0.45)' : 'rgba(190,215,235,0.8)';
  g.fillStyle = shade;
  for (const b of blobs) { g.beginPath(); g.arc(b.x, b.y + 8, b.r, 0, TAU); g.fill(); }
  g.fillStyle = base;
  for (const b of blobs) { g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fill(); }
  g.fillRect(55, 90, 250, 30);
  g.fillStyle = shade; g.fillRect(55, 112, 250, 12);
  return c;
}

export function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
export function mixFog(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = ((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t;
  const g = ((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t;
  const bl = (pa & 255) * (1 - t) + (pb & 255) * t;
  return `#${((1 << 24) | ((r | 0) << 16) | ((g | 0) << 8) | (bl | 0)).toString(16).slice(1)}`;
}
