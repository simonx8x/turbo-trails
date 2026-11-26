/*
 * GELÄNDE- & DEKO-RENDERER (Weltkoordinaten, Meter)
 * Erdreich mit Textur, Grasnarbe, Untergrund-Materialien, Wasser,
 * vorgerenderte Deko-Sprites (Bäume, Büsche, Felsen, Ruinen …) und Gras/Blumen mit Wind.
 */
import { makeRng, hashString, TAU } from '../core/math.js';
import { mixFog } from './background.js';

const PX = 64; // Sprite-Auflösung: Pixel pro Meter

function mk(w, h) {
  return typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(Math.ceil(w), Math.ceil(h)) : Object.assign(document.createElement('canvas'), { width: Math.ceil(w), height: Math.ceil(h) });
}

export class TerrainRenderer {
  constructor() {
    this.sprites = new Map();
    this.pattern = null;
    this.themeKey = '';
  }

  setTheme(theme, ctx, key) {
    if (this.themeKey === key) return;
    this.themeKey = key;
    this.theme = theme;
    this.sprites.clear();
    // Erd-Textur (4 m Kachel)
    const s = 256, c = mk(s, s), g = c.getContext('2d');
    const rng = makeRng(hashString(key));
    g.fillStyle = theme.dirt[1]; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 260; i++) {
      const x = rng() * s, y = rng() * s, r = rng.range(1, 6);
      g.fillStyle = rng() < 0.5 ? theme.dirt[0] : theme.dirt[2];
      g.globalAlpha = rng.range(0.3, 0.8);
      g.beginPath(); g.ellipse(x, y, r * 1.4, r, rng() * 3, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 22; i++) {
      const x = rng() * s, y = rng() * s, r = rng.range(4, 10);
      g.fillStyle = '#8f8a84'; g.beginPath(); g.ellipse(x, y, r * 1.3, r, rng() * 3, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.3, r * 0.5, r * 0.3, 0, 0, TAU); g.fill();
    }
    // Wurzeln
    g.strokeStyle = 'rgba(60,35,20,0.5)'; g.lineWidth = 2;
    for (let i = 0; i < 8; i++) { const x = rng() * s, y = rng() * s; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 20, y + 10, x + 10, y + 30, x + 30, y + 40); g.stroke(); }
    try { this.pattern = ctx.createPattern(c, 'repeat'); } catch (e) { this.pattern = null; this.themeKey = ''; return; }
    if (this.pattern && this.pattern.setTransform) this.pattern.setTransform(new DOMMatrix().scale(4 / s));
  }

  // ---------------- Gelände
  drawTerrain(ctx, track, view, time) {
    const pts = track.points;
    let i0 = lowerBound(pts, view.x0 - 2), i1 = lowerBound(pts, view.x1 + 2) + 1;
    i0 = Math.max(0, i0 - 1); i1 = Math.min(pts.length - 1, i1);
    const bottom = view.y1 + 5;
    ctx.beginPath();
    ctx.moveTo(pts[i0].x, bottom);
    for (let i = i0; i <= i1; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.lineTo(pts[i1].x, bottom);
    ctx.closePath();
    ctx.fillStyle = this.pattern || this.theme.dirt[1];
    ctx.fill();
    // Tiefe: dunkler werdend nach unten
    ctx.save(); ctx.clip();
    const dg = ctx.createLinearGradient(0, view.y0, 0, view.y1 + 4);
    dg.addColorStop(0, 'rgba(0,0,0,0)'); dg.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = dg; ctx.fillRect(view.x0 - 2, view.y0 - 2, view.x1 - view.x0 + 4, view.y1 - view.y0 + 10);
    ctx.restore();
    // Bodenschicht unter der Oberfläche
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    strokeRange(ctx, pts, i0, i1, () => true, 'rgba(40,24,12,0.35)', 0.9, 0.42);
    // Oberflächen-Materialien gruppiert
    const th = this.theme;
    const SURF = {
      grass: [[th.grassDark, 0.42, 0.08], [th.grass, 0.28, 0.02], [th.grassLight, 0.07, -0.08]],
      dirt: [['#6a4325', 0.32, 0.05], ['#9a6a3c', 0.16, -0.02]],
      mud: [['#3e2a18', 0.36, 0.06], ['#5b3d24', 0.2, 0.0], ['rgba(255,255,255,0.18)', 0.04, -0.07]],
      sand: [['#b8954e', 0.3, 0.05], ['#e2c27f', 0.18, -0.02]],
      stone: [['#5f636b', 0.34, 0.06], ['#9aa0a8', 0.16, -0.03]],
      wood: [['#5a3a1c', 0.3, 0.05], ['#b5844f', 0.18, -0.02]],
      metal: [['#5f6870', 0.3, 0.05], ['#c2ccd4', 0.12, -0.02]],
      boost: [['#0d6b85', 0.3, 0.05], ['#34e7ff', 0.16, -0.02]],
    };
    for (const name of Object.keys(SURF)) {
      for (const [col, w, off] of SURF[name]) strokeRange(ctx, pts, i0, i1, (p) => p.surf === name || (name === 'grass' && !SURF[p.surf]), col, w, off);
    }
    // Planken-Muster auf Holz
    ctx.strokeStyle = 'rgba(40,20,5,0.6)'; ctx.lineWidth = 0.04;
    for (let i = i0; i < i1; i++) {
      const a = pts[i], b = pts[i + 1];
      if (b.surf !== 'wood') continue;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const n = Math.floor(len / 0.5);
      for (let k = 0; k <= n; k++) {
        const t = k / Math.max(1, n);
        const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
        ctx.beginPath(); ctx.moveTo(x, y - 0.06); ctx.lineTo(x, y + 0.22); ctx.stroke();
      }
    }
  }

  drawWater(ctx, track, view, time) {
    for (const w of track.water) {
      if (w.x2 < view.x0 || w.x1 > view.x1) continue;
      const g = ctx.createLinearGradient(0, w.y, 0, w.floorY);
      g.addColorStop(0, hexToRgba(this.theme.water[0], 0.85)); g.addColorStop(1, hexToRgba(this.theme.water[1], 0.95));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(w.x1, w.floorY + 0.3);
      for (let x = w.x1; x <= w.x2; x += 0.5) ctx.lineTo(x, w.y + Math.sin(x * 1.3 + time * 2.2) * 0.06);
      ctx.lineTo(w.x2, w.y); ctx.lineTo(w.x2, w.floorY + 0.3); ctx.closePath(); ctx.fill();
      // Glitzern
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.05;
      for (let x = w.x1 + 0.6; x < w.x2 - 0.6; x += 1.7) {
        const o = Math.sin(time * 1.7 + x) * 0.3;
        ctx.globalAlpha = 0.4 + 0.4 * Math.sin(time * 3 + x * 2);
        ctx.beginPath(); ctx.moveTo(x + o, w.y + 0.12); ctx.lineTo(x + o + 0.5, w.y + 0.12); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  // ---------------- Deko
  drawDecor(ctx, track, view, layer, time, quality) {
    const list = track.decor;
    for (let i = 0; i < list.length; i++) {
      const d = list[i];
      if (d.layer !== layer || d.x < view.x0 - 5 || d.x > view.x1 + 5) continue;
      if (layer === 'front') { this.drawSmall(ctx, d, time, quality); continue; }
      const spr = this.sprite(d.kind, d.v);
      if (!spr) continue;
      const w = (spr.width / PX) * d.s, h = (spr.height / PX) * d.s;
      const sway = (d.kind === 'tree' || d.kind === 'pine') && quality !== 'low' ? Math.sin(time * 1.2 + d.x) * 0.012 : 0;
      if (sway) {
        ctx.save(); ctx.translate(d.x, d.y); ctx.transform(1, 0, sway, 1, 0, 0);
        ctx.drawImage(spr, -w / 2, -h, w, h); ctx.restore();
      } else ctx.drawImage(spr, d.x - w / 2, d.y - h, w, h);
    }
  }

  drawSmall(ctx, d, time, quality) {
    const th = this.theme;
    const sway = Math.sin(time * 2 + d.x * 0.7) * 0.06;
    if (d.kind === 'grass') {
      if (quality === 'low' && d.v === 2) return;
      ctx.strokeStyle = d.v === 1 ? th.grassDark : th.grassLight;
      ctx.lineWidth = 0.035; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let k = -2; k <= 2; k++) {
        const bx = d.x + k * 0.07 * d.s, h = (0.22 + (k % 2 ? 0.08 : 0.15)) * d.s;
        ctx.moveTo(bx, d.y + 0.04); ctx.quadraticCurveTo(bx + sway * 0.5, d.y - h * 0.6, bx + sway + k * 0.03, d.y - h);
      }
      ctx.stroke();
    } else if (d.kind === 'flower') {
      const col = th.flowers[d.v % th.flowers.length];
      const hgt = 0.32 * d.s;
      ctx.strokeStyle = th.grassDark; ctx.lineWidth = 0.025;
      ctx.beginPath(); ctx.moveTo(d.x, d.y + 0.03); ctx.quadraticCurveTo(d.x + sway * 0.4, d.y - hgt * 0.5, d.x + sway, d.y - hgt); ctx.stroke();
      ctx.fillStyle = col;
      const fx = d.x + sway, fy = d.y - hgt;
      for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + d.x; ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 0.05, fy + Math.sin(a) * 0.05, 0.045, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(fx, fy, 0.03, 0, TAU); ctx.fill();
    }
  }

  sprite(kind, v) {
    const key = kind + v;
    if (this.sprites.has(key)) return this.sprites.get(key);
    const fn = SPRITES[kind];
    const spr = fn ? fn(this.theme, v, makeRng(hashString(key + this.themeKey))) : null;
    this.sprites.set(key, spr);
    return spr;
  }
}

function strokeRange(ctx, pts, i0, i1, pred, color, width, offset) {
  ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.beginPath();
  let open = false;
  for (let i = i0; i < i1; i++) {
    const a = pts[i], b = pts[i + 1];
    if (!pred(b)) { open = false; continue; }
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
    // Versatz entlang der Normalen (nach unten ins Erdreich)
    const nx = -dy / l * -1, ny = dx / l;
    const ox = nx * offset, oy = ny * offset;
    if (!open) { ctx.moveTo(a.x + ox, a.y + oy); open = true; }
    ctx.lineTo(b.x + ox, b.y + oy);
  }
  ctx.stroke();
}

function lowerBound(pts, x) {
  let lo = 0, hi = pts.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (pts[m].x < x) lo = m + 1; else hi = m; }
  return lo;
}

function hexToRgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// ---------------- Sprite-Fabriken (einmalig gezeichnet)
const SPRITES = {
  tree(th, v, rng) {
    const W = 4.2 * PX, H = 6 * PX, c = mk(W, H), g = c.getContext('2d');
    g.translate(W / 2, H);
    // Stamm
    const tg = g.createLinearGradient(-20, 0, 20, 0); tg.addColorStop(0, '#5a3a22'); tg.addColorStop(0.6, '#7a5232'); tg.addColorStop(1, '#4a2e1a');
    g.fillStyle = tg;
    g.beginPath(); g.moveTo(-22, 0); g.quadraticCurveTo(-10, -100, -14, -200); g.lineTo(14, -200); g.quadraticCurveTo(10, -100, 22, 0); g.fill();
    g.strokeStyle = '#3a2414'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(0, -150); g.quadraticCurveTo(30, -190, 60, -210); g.stroke();
    g.beginPath(); g.moveTo(0, -170); g.quadraticCurveTo(-30, -200, -55, -220); g.stroke();
    // Krone aus Blättern
    const cols = th.leaves;
    const blobs = [];
    for (let i = 0; i < 9; i++) blobs.push({ x: rng.range(-95, 95), y: rng.range(-330, -200), r: rng.range(50, 80) });
    blobs.push({ x: 0, y: -330, r: 85 });
    g.fillStyle = mixFog(cols[2] || cols[0], '#000000', 0.1);
    for (const b of blobs) { g.beginPath(); g.arc(b.x + 6, b.y + 10, b.r, 0, TAU); g.fill(); }
    for (const b of blobs) {
      const lg = g.createRadialGradient(b.x - b.r * 0.4, b.y - b.r * 0.4, b.r * 0.1, b.x, b.y, b.r);
      lg.addColorStop(0, cols[3] || cols[1]); lg.addColorStop(0.6, cols[v % cols.length]); lg.addColorStop(1, cols[2] || cols[0]);
      g.fillStyle = lg; g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fill();
    }
    // Lichtpunkte / Früchte
    for (let i = 0; i < 14; i++) {
      g.fillStyle = v === 2 ? '#ff5d5d' : 'rgba(255,255,220,0.25)';
      g.beginPath(); g.arc(rng.range(-90, 90), rng.range(-360, -200), v === 2 ? 7 : 10, 0, TAU); g.fill();
    }
    return c;
  },
  pine(th, v, rng) {
    const W = 3 * PX, H = 7 * PX, c = mk(W, H), g = c.getContext('2d');
    g.translate(W / 2, H);
    g.fillStyle = '#4a2e1a'; g.fillRect(-12, -70, 24, 70);
    const base = mixFog(th.leaves[2] || th.leaves[0], '#0a2a12', 0.25);
    for (let i = 0; i < 5; i++) {
      const y = -60 - i * 75, w = 90 - i * 14;
      const lg = g.createLinearGradient(-w, 0, w, 0);
      lg.addColorStop(0, mixFog(base, '#000', 0.2)); lg.addColorStop(0.5, base); lg.addColorStop(1, mixFog(base, '#fff', 0.15));
      g.fillStyle = lg;
      g.beginPath(); g.moveTo(-w, y); g.lineTo(0, y - 130); g.lineTo(w, y); g.quadraticCurveTo(0, y - 18, -w, y); g.fill();
    }
    return c;
  },
  bush(th, v, rng) {
    const W = 2.6 * PX, H = 1.6 * PX, c = mk(W, H), g = c.getContext('2d');
    g.translate(W / 2, H);
    for (let i = 0; i < 6; i++) {
      const x = rng.range(-55, 55), y = rng.range(-55, -30), r = rng.range(28, 42);
      const lg = g.createRadialGradient(x - 10, y - 10, 4, x, y, r);
      lg.addColorStop(0, th.leaves[3] || th.leaves[0]); lg.addColorStop(1, th.leaves[2] || th.leaves[0]);
      g.fillStyle = lg; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    }
    if (v === 1) for (let i = 0; i < 8; i++) { g.fillStyle = th.flowers[i % th.flowers.length]; g.beginPath(); g.arc(rng.range(-60, 60), rng.range(-80, -30), 5, 0, TAU); g.fill(); }
    return c;
  },
  rock(th, v, rng) {
    const W = 2 * PX, H = 1.4 * PX, c = mk(W, H), g = c.getContext('2d');
    g.translate(W / 2, H);
    const pts = [[-55, 0], [-48, -40], [-20, -70], [20, -66], [50, -36], [58, 0]].map(([x, y]) => [x + rng.range(-6, 6), y + rng.range(-6, 6)]);
    const lg = g.createLinearGradient(0, -70, 0, 0); lg.addColorStop(0, '#b5b8bd'); lg.addColorStop(1, '#6b6f76');
    g.fillStyle = lg; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(30,30,35,0.6)'; g.lineWidth = 3; g.stroke();
    g.fillStyle = th.grass; g.globalAlpha = 0.8;
    g.beginPath(); g.ellipse(-10, -62, 26, 8, 0.1, 0, TAU); g.fill();
    return c;
  },
  fence(th) {
    const W = 3 * PX, H = 1.3 * PX, c = mk(W, H), g = c.getContext('2d');
    g.fillStyle = '#8a5a32'; g.strokeStyle = '#4a2e1a'; g.lineWidth = 3;
    for (let i = 0; i < 3; i++) { g.fillRect(10 + i * 80, 10, 14, H - 10); g.strokeRect(10 + i * 80, 10, 14, H - 10); }
    g.fillRect(0, 26, W, 10); g.fillRect(0, 50, W, 10);
    return c;
  },
  mushroom(th, v) {
    const W = 0.8 * PX, H = 0.7 * PX, c = mk(W, H), g = c.getContext('2d');
    g.fillStyle = '#f5ead6'; g.fillRect(W / 2 - 5, H - 22, 10, 22);
    g.fillStyle = v ? '#c46a2b' : '#e23b3b'; g.beginPath(); g.ellipse(W / 2, H - 22, 22, 15, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#fff'; for (const [x, y] of [[-8, -28], [6, -32], [12, -24]]) { g.beginPath(); g.arc(W / 2 + x, H + y, 3, 0, TAU); g.fill(); }
    return c;
  },
  stump(th) {
    const W = 1.2 * PX, H = 0.8 * PX, c = mk(W, H), g = c.getContext('2d');
    g.fillStyle = '#6b4426'; g.fillRect(12, 12, W - 24, H - 12);
    g.fillStyle = '#c7a17a'; g.beginPath(); g.ellipse(W / 2, 14, W / 2 - 12, 8, 0, 0, TAU); g.fill();
    g.strokeStyle = '#8a6a4a'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(W / 2, 14, 12, 4, 0, 0, TAU); g.stroke();
    return c;
  },
  deadtree(th, v, rng) {
    const W = 3 * PX, H = 5 * PX, c = mk(W, H), g = c.getContext('2d');
    g.translate(W / 2, H);
    g.strokeStyle = '#2e2420'; g.lineCap = 'round';
    const branch = (x, y, a, len, w, d) => {
      if (d === 0 || len < 8) return;
      const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
      g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke();
      branch(ex, ey, a - rng.range(0.3, 0.6), len * 0.7, w * 0.65, d - 1);
      branch(ex, ey, a + rng.range(0.3, 0.6), len * 0.7, w * 0.65, d - 1);
    };
    branch(0, 0, -Math.PI / 2, 110, 22, 5);
    return c;
  },
  ruin(th, v, rng) {
    const W = 3.4 * PX, H = 4.4 * PX, c = mk(W, H), g = c.getContext('2d');
    g.translate(W / 2, H);
    const stone = (x, y, w, h) => {
      const lg = g.createLinearGradient(0, y, 0, y + h); lg.addColorStop(0, '#9c958a'); lg.addColorStop(1, '#5f5a52');
      g.fillStyle = lg; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(30,25,20,0.6)'; g.lineWidth = 2; g.strokeRect(x, y, w, h);
    };
    if (v === 0) {
      for (const sx of [-80, 50]) for (let i = 0; i < 6; i++) stone(sx, -40 - i * 40 - (sx > 0 && i > 3 ? 1000 : 0), 36, 40);
      stone(-90, -280, 180, 30);
    } else if (v === 1) {
      for (let i = 0; i < 4; i++) stone(-25, -40 - i * 40, 50, 40);
      g.fillStyle = '#5f8a3a'; g.beginPath(); g.ellipse(0, -165, 40, 12, 0, 0, TAU); g.fill();
    } else {
      stone(-100, -50, 70, 50); stone(-20, -90, 60, 90); stone(50, -40, 60, 40);
    }
    // Moos & Ranken
    g.strokeStyle = '#4f8a3a'; g.lineWidth = 4;
    for (let i = 0; i < 4; i++) { const x = rng.range(-80, 80); g.beginPath(); g.moveTo(x, -rng.range(100, 260)); g.bezierCurveTo(x + 10, -80, x - 10, -60, x + 5, 0); g.stroke(); }
    return c;
  },
  totem(th, v) {
    const W = 1.2 * PX, H = 3.2 * PX, c = mk(W, H), g = c.getContext('2d');
    const cols = ['#7a5a3a', '#9a6a3c', '#5a3a22'];
    for (let i = 0; i < 3; i++) {
      const y = H - (i + 1) * 64;
      g.fillStyle = cols[(i + v) % 3]; g.fillRect(10, y, W - 20, 62);
      g.fillStyle = '#ffd166'; g.beginPath(); g.arc(W / 2 - 12, y + 22, 6, 0, TAU); g.arc(W / 2 + 12, y + 22, 6, 0, TAU); g.fill();
      g.fillStyle = '#2a1a10'; g.fillRect(W / 2 - 14, y + 40, 28, 6);
    }
    g.fillStyle = '#c0392b'; g.beginPath(); g.moveTo(0, H - 190); g.lineTo(W, H - 190); g.lineTo(W / 2, H - 205); g.fill();
    return c;
  },
  sign(th) {
    const W = 1.6 * PX, H = 1.6 * PX, c = mk(W, H), g = c.getContext('2d');
    g.fillStyle = '#6b4426'; g.fillRect(W / 2 - 5, 30, 10, H - 30);
    g.fillStyle = '#b5844f'; g.strokeStyle = '#4a2e1a'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(10, 10); g.lineTo(W - 25, 10); g.lineTo(W - 5, 30); g.lineTo(W - 25, 50); g.lineTo(10, 50); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#2a1a10'; g.font = 'bold 22px sans-serif'; g.fillText('START', 18, 38);
    return c;
  },
};
