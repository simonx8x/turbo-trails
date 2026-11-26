/*
 * MOTORRAD-RENDERER
 * Prozedural gezeichnete, stilisierte Motorräder (eigener Artstyle: kräftige
 * Konturen, Verläufe, Glanzlichter). Jeder `visual.type` hat eigene Bauteile.
 * Zeichnet im lokalen Fahrgestell-Koordinatensystem (Meter, x vorwärts, y unten).
 */
import { TAU } from '../core/math.js';

const OUT = 'rgba(14,16,24,0.92)';

function shade(hex, f) {
  // f > 0 aufhellen, f < 0 abdunkeln
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (f >= 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; } else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function grad(ctx, x0, y0, x1, y1, c0, c1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, c0); g.addColorStop(1, c1);
  return g;
}

function tube(ctx, pts, w, color, outline = true) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (outline) {
    ctx.strokeStyle = OUT; ctx.lineWidth = w + 0.035;
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }
  ctx.strokeStyle = color; ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
}

function blob(ctx, pts, fill, stroke = OUT, lw = 0.03, smooth = true) {
  ctx.beginPath();
  if (smooth && pts.length > 2) {
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let m = mid(pts[pts.length - 1], pts[0]);
    ctx.moveTo(m[0], m[1]);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], n = pts[(i + 1) % pts.length];
      const mm = mid(p, n);
      ctx.quadraticCurveTo(p[0], p[1], mm[0], mm[1]);
    }
  } else {
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function circle(ctx, x, y, r, fill, stroke, lw = 0.025) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

/** Rad zeichnen (Weltkoordinaten bereits transformiert, Mittelpunkt 0,0). */
export function drawWheel(ctx, v, r, spin, time = 0) {
  const tireW = r * (v.wideRear ? 0.3 : 0.24);
  const glow = v.rimStyle === 'glow' || v.rimStyle === 'flame';
  ctx.save();
  ctx.rotate(spin);
  if (glow) { ctx.shadowColor = v.glow || v.accent; ctx.shadowBlur = 14; }
  // Reifen
  circle(ctx, 0, 0, r, null, OUT, tireW + 0.04);
  ctx.beginPath(); ctx.arc(0, 0, r - tireW / 2, 0, TAU);
  ctx.strokeStyle = v.tire; ctx.lineWidth = tireW; ctx.stroke();
  ctx.shadowBlur = 0;
  // Profil
  const knob = v.knobby ? 18 : 24;
  ctx.strokeStyle = v.rimStyle === 'glow' ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.12)';
  ctx.lineWidth = v.knobby ? 0.05 : 0.018;
  for (let i = 0; i < knob; i++) {
    const a = (i / knob) * TAU;
    const r1 = r - tireW * (v.knobby ? 0.15 : 0.35), r2 = r + (v.knobby ? 0.02 : -0.01);
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); ctx.stroke();
  }
  const rr = r - tireW;
  // Felge
  circle(ctx, 0, 0, rr, null, v.rim, 0.035);
  // Bremsscheibe
  if (v.rimStyle !== 'glow') circle(ctx, 0, 0, rr * 0.55, 'rgba(160,165,175,0.85)', 'rgba(60,62,70,0.9)', 0.012);
  ctx.strokeStyle = v.rim; ctx.lineCap = 'round';
  switch (v.rimStyle) {
    case 'spokes':
      ctx.lineWidth = 0.012;
      for (let i = 0; i < v.spokes; i++) {
        const a = (i / v.spokes) * TAU;
        ctx.beginPath(); ctx.moveTo(Math.cos(a + 0.25) * 0.05, Math.sin(a + 0.25) * 0.05); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); ctx.stroke();
      }
      break;
    case 'cast':
      ctx.lineWidth = 0.045;
      for (let i = 0; i < v.spokes; i++) {
        const a = (i / v.spokes) * TAU;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(Math.cos(a + 0.35) * rr * 0.5, Math.sin(a + 0.35) * rr * 0.5, Math.cos(a) * rr, Math.sin(a) * rr); ctx.stroke();
      }
      break;
    case 'bone':
      ctx.lineWidth = 0.035;
      for (let i = 0; i < v.spokes; i++) {
        const a = (i / v.spokes) * TAU;
        const ex = Math.cos(a) * rr * 0.9, ey = Math.sin(a) * rr * 0.9;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ex, ey); ctx.stroke();
        circle(ctx, ex, ey, 0.03, v.rim);
      }
      circle(ctx, 0, 0, 0.07, '#d9d0b8', OUT, 0.012);
      ctx.fillStyle = '#1a1a1a';
      ctx.beginPath(); ctx.arc(-0.022, -0.01, 0.015, 0, TAU); ctx.arc(0.022, -0.01, 0.015, 0, TAU); ctx.fill();
      break;
    case 'glow': {
      ctx.shadowColor = v.glow; ctx.shadowBlur = 10;
      ctx.lineWidth = 0.02;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.arc(0, 0, rr * (0.35 + i * 0.22), time * (i % 2 ? 3 : -2), time * (i % 2 ? 3 : -2) + 4); ctx.strokeStyle = i % 2 ? v.glow : v.rim; ctx.stroke();
      }
      ctx.shadowBlur = 0;
      break;
    }
    case 'turbine':
      ctx.fillStyle = v.rim;
      for (let i = 0; i < v.spokes; i++) {
        const a = (i / v.spokes) * TAU;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); ctx.lineTo(Math.cos(a + 0.35) * rr, Math.sin(a + 0.35) * rr); ctx.closePath(); ctx.fill();
      }
      circle(ctx, 0, 0, 0.06, '#1c1c1c', v.rim, 0.015);
      break;
    case 'flame':
      ctx.shadowColor = v.glow; ctx.shadowBlur = 12;
      ctx.lineWidth = 0.04;
      for (let i = 0; i < v.spokes; i++) {
        const a = (i / v.spokes) * TAU;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(Math.cos(a + 0.6) * rr * 0.6, Math.sin(a + 0.6) * rr * 0.6, Math.cos(a) * rr, Math.sin(a) * rr); ctx.strokeStyle = i % 2 ? v.primary : v.secondary; ctx.stroke();
      }
      ctx.shadowBlur = 0;
      break;
  }
  if (v.rimStyle !== 'bone') circle(ctx, 0, 0, 0.045, v.rimStyle === 'glow' ? v.glow : '#3a3d44', OUT, 0.012);
  ctx.restore();
}

/**
 * Komplettes Motorrad zeichnen.
 * pose: { x, y, a, rear:{x,y,spin}, front:{x,y,spin}, lean, throttle, time, crashed }
 */
export function drawBike(ctx, bike, pose, opts = {}) {
  const v = bike.visual;
  const p = bike.physics;
  const alpha = (opts.alpha ?? 1) * (v.alpha || 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  if (v.glow && opts.quality !== 'low') { ctx.shadowColor = v.glow; ctx.shadowBlur = 0; }

  // Räder in Weltkoordinaten
  const drawW = (w) => { ctx.save(); ctx.translate(w.x, w.y); drawWheel(ctx, v, p.wheelR, w.spin, pose.time); ctx.restore(); };

  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(pose.a);
  const cos = Math.cos(-pose.a), sin = Math.sin(-pose.a);
  const toLocal = (w) => { const dx = w.x - pose.x, dy = w.y - pose.y; return [cos * dx - sin * dy, sin * dx + cos * dy]; };
  const R = toLocal(pose.rear), F = toLocal(pose.front);
  ctx.restore();

  // hintere Ebene: Rider-Bein hinten wird nicht separat gezeichnet → Räder zuerst
  drawW(pose.rear);
  drawW(pose.front);

  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(pose.a);
  if (opts.flipX) ctx.scale(-1, 1);
  const frontAnchor = [p.frontWheel[0] - Math.sin((p.rake * Math.PI) / 180) * p.frontLen, p.frontWheel[1] - Math.cos((p.rake * Math.PI) / 180) * p.frontLen];
  const geo = { R, F, H: frontAnchor, p, v, lean: pose.lean || 0, time: pose.time || 0, throttle: pose.throttle || 0 };
  const draw = STYLE[v.type] || STYLE.street;
  draw(ctx, geo);
  if (!pose.crashed) drawRider(ctx, geo, v.rider || {});
  ctx.restore();
  ctx.restore();
}

// ---------- gemeinsame Bauteile
function fork(ctx, g, color = '#c9ced6', w = 0.07) {
  tube(ctx, [[g.H[0], g.H[1]], [g.F[0], g.F[1]]], w, color);
  // Gabel-Innenrohr
  tube(ctx, [[g.H[0] + (g.F[0] - g.H[0]) * 0.55, g.H[1] + (g.F[1] - g.H[1]) * 0.55], [g.F[0], g.F[1]]], w * 0.75, '#5b616b', false);
}
function swingarm(ctx, g, pivot, color, w = 0.075) {
  tube(ctx, [pivot, [g.R[0], g.R[1]]], w, color);
}
function shock(ctx, top, g, pivot) {
  const mid = [(pivot[0] + g.R[0]) / 2, (pivot[1] + g.R[1]) / 2];
  tube(ctx, [top, mid], 0.05, '#e0b33a');
  ctx.strokeStyle = 'rgba(40,40,40,0.8)'; ctx.lineWidth = 0.012;
  for (let i = 1; i < 6; i++) {
    const t = i / 6;
    const x = top[0] + (mid[0] - top[0]) * t, y = top[1] + (mid[1] - top[1]) * t;
    ctx.beginPath(); ctx.moveTo(x - 0.035, y); ctx.lineTo(x + 0.035, y); ctx.stroke();
  }
}
function engine(ctx, x, y, w, h, col = '#4a4f58') {
  ctx.fillStyle = grad(ctx, x, y - h / 2, x, y + h / 2, shade(col, 0.25), shade(col, -0.35));
  ctx.strokeStyle = OUT; ctx.lineWidth = 0.025;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 0.06); ctx.fill(); ctx.stroke();
  // Kühlrippen
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 0.012;
  for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x - w / 2 + 0.03, y - h / 2 + (h * i) / 5); ctx.lineTo(x + w / 2 - 0.03, y - h / 2 + (h * i) / 5); ctx.stroke(); }
  circle(ctx, x + w * 0.15, y + h * 0.1, h * 0.22, shade(col, 0.4), OUT, 0.015);
}
function headlight(ctx, x, y, r, col = '#fff3b0') {
  circle(ctx, x, y, r, '#2a2d33', OUT, 0.02);
  const g = ctx.createRadialGradient(x + r * 0.2, y - r * 0.2, 0, x, y, r * 0.8);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, col);
  circle(ctx, x, y, r * 0.75, g);
}
function shine(ctx, pts) {
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 0.025; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
}
function exhaustPipe(ctx, pts, w, col) {
  tube(ctx, pts, w, col);
  const e = pts[pts.length - 1];
  circle(ctx, e[0], e[1], w * 0.42, '#1a1a1a');
}

// ---------- Stile
const STYLE = {
  street(ctx, g) {
    const v = g.v;
    const pivot = [-0.2, 0.2];
    // Auspuff
    if (v.exhaust === 'rusty') exhaustPipe(ctx, [[0.05, 0.3], [-0.35, 0.34], [-0.8, 0.18]], 0.09, '#7b5a3a');
    else exhaustPipe(ctx, [[0.05, 0.3], [-0.35, 0.32], [-0.82, 0.12]], 0.1, '#d5dae0');
    swingarm(ctx, g, pivot, v.frame);
    shock(ctx, [-0.32, -0.18], g, pivot);
    // Rahmen
    tube(ctx, [[g.H[0], g.H[1] + 0.05], [0.1, -0.05], [-0.2, 0.2]], 0.075, v.frame);
    tube(ctx, [[g.H[0] - 0.02, g.H[1] + 0.12], [0.2, 0.28], [-0.2, 0.25]], 0.06, v.frame);
    tube(ctx, [[-0.2, -0.05], [-0.72, -0.15]], 0.06, v.frame);
    engine(ctx, 0.02, 0.16, 0.46, 0.32, v.rust ? '#5d4a3c' : '#4a4f58');
    fork(ctx, g);
    // Hinterer Kotflügel
    blob(ctx, [[-0.55, -0.2], [-0.95, -0.12], [-1.02, 0.02], [-0.7, -0.05]], shade(v.primary, -0.1), OUT, 0.025, false);
    // Tank
    const tank = [[-0.08, -0.18], [0.0, -0.36], [0.28, -0.4], [0.46, -0.28], [0.38, -0.12], [0.05, -0.1]];
    blob(ctx, tank, grad(ctx, 0, -0.42, 0, -0.08, shade(v.primary, 0.3), shade(v.primary, -0.25)));
    shine(ctx, [[0.05, -0.32], [0.26, -0.36]]);
    if (v.rust) {
      ctx.fillStyle = 'rgba(110,60,25,0.75)';
      for (const [x, y, r] of [[0.12, -0.24, 0.05], [0.3, -0.3, 0.035], [-0.02, -0.15, 0.03], [-0.8, -0.08, 0.04]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
    } else {
      ctx.fillStyle = v.accent; ctx.fillRect(0.06, -0.26, 0.28, 0.035);
    }
    // Sitz
    blob(ctx, [[-0.7, -0.17], [-0.62, -0.27], [-0.1, -0.26], [-0.06, -0.17]], v.seat);
    // Lenker & Licht
    tube(ctx, [[g.H[0], g.H[1]], [g.H[0] - 0.08, g.H[1] - 0.16], [g.H[0] - 0.2, g.H[1] - 0.14]], 0.035, '#2b2e34');
    headlight(ctx, g.H[0] + 0.12, g.H[1] + 0.05, 0.085);
    // Vorderer Kotflügel
    tube(ctx, [[g.F[0] - 0.2, g.F[1] - 0.36], [g.F[0] + 0.05, g.F[1] - 0.4], [g.F[0] + 0.25, g.F[1] - 0.3]], 0.05, v.primary);
    // Rücklicht
    circle(ctx, -1.0, -0.04, 0.03, '#ff3b3b');
  },
  dirt(ctx, g) {
    const v = g.v;
    const pivot = [-0.18, 0.22];
    swingarm(ctx, g, pivot, '#cfd3d8', 0.08);
    shock(ctx, [-0.25, -0.2], g, pivot);
    tube(ctx, [[g.H[0], g.H[1] + 0.05], [0.0, 0.02], [-0.18, 0.22]], 0.07, v.frame);
    tube(ctx, [[g.H[0], g.H[1] + 0.1], [0.15, 0.32], [-0.18, 0.28]], 0.055, v.frame);
    engine(ctx, 0.0, 0.18, 0.4, 0.34, '#3b3f46');
    exhaustPipe(ctx, [[0.18, 0.08], [0.1, -0.06], [-0.3, -0.18], [-0.85, -0.3]], 0.08, '#b9bec6');
    fork(ctx, g, '#f2c230', 0.085);
    // Seitenteil + Startnummer
    blob(ctx, [[-0.75, -0.3], [-0.2, -0.26], [-0.05, -0.05], [-0.45, 0.0], [-0.8, -0.18]], v.primary);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(-0.42, -0.13, 0.17, 0.1, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#111'; ctx.font = 'bold 0.16px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(v.number || '7', -0.42, -0.125);
    // Heck
    blob(ctx, [[-0.6, -0.32], [-1.05, -0.42], [-1.0, -0.33], [-0.6, -0.22]], v.primary, OUT, 0.025, false);
    // Tank/Kühler
    blob(ctx, [[-0.1, -0.24], [0.05, -0.4], [0.38, -0.36], [0.3, -0.05], [0.05, 0.0]], grad(ctx, 0, -0.4, 0, 0, shade(v.primary, 0.3), shade(v.primary, -0.3)));
    ctx.fillStyle = v.secondary; ctx.fillRect(0.06, -0.24, 0.22, 0.05);
    // Sitz
    blob(ctx, [[-0.75, -0.32], [-0.6, -0.4], [0.05, -0.42], [0.1, -0.33], [-0.6, -0.3]], v.seat);
    // Lenker
    tube(ctx, [[g.H[0], g.H[1]], [g.H[0] - 0.05, g.H[1] - 0.2], [g.H[0] - 0.2, g.H[1] - 0.2]], 0.035, '#2b2e34');
    // Startnummerntafel vorne
    blob(ctx, [[g.H[0] + 0.05, g.H[1] - 0.1], [g.H[0] + 0.2, g.H[1] - 0.05], [g.H[0] + 0.16, g.H[1] + 0.2], [g.H[0] + 0.02, g.H[1] + 0.15]], '#fff', OUT, 0.02, false);
    // Hoher Kotflügel
    blob(ctx, [[g.H[0] + 0.0, g.H[1] + 0.22], [g.H[0] + 0.55, g.H[1] + 0.12], [g.H[0] + 0.6, g.H[1] + 0.18], [g.H[0] + 0.05, g.H[1] + 0.32]], v.primary, OUT, 0.02, false);
  },
  sport(ctx, g) {
    const v = g.v;
    const pivot = [-0.18, 0.22];
    swingarm(ctx, g, pivot, '#2b2b2b', 0.1);
    tube(ctx, [[0.1, 0.32], [-0.3, 0.36], [-0.45, 0.3]], 0.1, '#3a3a3a');
    circle(ctx, -0.46, 0.3, 0.06, '#151515', OUT, 0.02);
    engine(ctx, 0.05, 0.16, 0.46, 0.32, '#2b2e34');
    fork(ctx, g, '#c9a227', 0.08);
    // Verkleidung
    const fair = [[-0.08, -0.08], [0.12, -0.36], [0.5, -0.5], [g.H[0] + 0.3, g.H[1] + 0.02], [g.H[0] + 0.32, g.H[1] + 0.22], [0.5, 0.25], [0.2, 0.36], [-0.05, 0.28]];
    blob(ctx, fair, grad(ctx, 0, -0.5, 0, 0.35, shade(v.primary, 0.35), shade(v.primary, -0.35)), OUT, 0.03, false);
    // Streifen
    ctx.strokeStyle = v.secondary; ctx.lineWidth = 0.05;
    ctx.beginPath(); ctx.moveTo(0.0, 0.08); ctx.lineTo(0.55, -0.08); ctx.lineTo(0.75, -0.02); ctx.stroke();
    ctx.strokeStyle = v.accent; ctx.lineWidth = 0.015;
    ctx.beginPath(); ctx.moveTo(0.05, 0.14); ctx.lineTo(0.6, 0.0); ctx.stroke();
    // Windschild
    blob(ctx, [[0.42, -0.5], [g.H[0] + 0.1, g.H[1] - 0.22], [g.H[0] + 0.3, g.H[1] - 0.0], [0.55, -0.42]], 'rgba(160,220,255,0.55)', OUT, 0.02, false);
    // Heck hochgezogen
    blob(ctx, [[-0.1, -0.2], [-0.6, -0.3], [-1.02, -0.5], [-0.95, -0.38], [-0.55, -0.12], [-0.1, -0.06]], grad(ctx, 0, -0.5, 0, 0, shade(v.primary, 0.2), shade(v.primary, -0.4)), OUT, 0.03, false);
    blob(ctx, [[-0.65, -0.3], [-0.2, -0.24], [-0.15, -0.18], [-0.6, -0.22]], v.seat, OUT, 0.02, false);
    // Doppelscheinwerfer
    ctx.fillStyle = '#e8fbff';
    ctx.beginPath(); ctx.moveTo(g.H[0] + 0.18, g.H[1] + 0.05); ctx.lineTo(g.H[0] + 0.3, g.H[1] + 0.04); ctx.lineTo(g.H[0] + 0.24, g.H[1] + 0.1); ctx.closePath(); ctx.fill();
    circle(ctx, -1.0, -0.47, 0.025, '#ff2d2d');
    shine(ctx, [[0.15, -0.3], [0.45, -0.44]]);
  },
  moped(ctx, g) {
    const v = g.v;
    const pivot = [-0.12, 0.24];
    swingarm(ctx, g, pivot, '#555', 0.06);
    // Step-Through-Rahmen
    tube(ctx, [[g.H[0], g.H[1] + 0.05], [0.15, 0.25], [-0.25, 0.28], [-0.45, -0.1]], 0.09, v.frame);
    exhaustPipe(ctx, [[-0.05, 0.3], [-0.45, 0.32], [-0.62, 0.22]], 0.07, '#9a9a9a');
    engine(ctx, -0.12, 0.2, 0.32, 0.24, '#6a6a6a');
    // Pedale
    const ph = g.time * 6;
    tube(ctx, [[-0.12, 0.22], [-0.12 + Math.cos(ph) * 0.12, 0.22 + Math.sin(ph) * 0.12]], 0.025, '#333');
    fork(ctx, g, '#d0d0d0', 0.05);
    // Beinschild
    blob(ctx, [[g.H[0] - 0.05, g.H[1] - 0.02], [g.H[0] + 0.08, g.H[1] + 0.1], [0.32, 0.22], [0.12, 0.2]], grad(ctx, 0, -0.3, 0, 0.3, shade(v.primary, 0.3), shade(v.primary, -0.2)));
    // Heck mit Gepäckträger
    blob(ctx, [[-0.4, -0.12], [-0.78, -0.16], [-0.82, 0.02], [-0.45, 0.05]], v.primary);
    tube(ctx, [[-0.55, -0.25], [-0.85, -0.25]], 0.025, '#999');
    tube(ctx, [[-0.85, -0.25], [-0.8, -0.1]], 0.02, '#999');
    blob(ctx, [[-0.7, -0.17], [-0.62, -0.27], [-0.25, -0.26], [-0.22, -0.16]], v.seat);
    // Lenker + runder Scheinwerfer
    tube(ctx, [[g.H[0], g.H[1]], [g.H[0] - 0.02, g.H[1] - 0.15], [g.H[0] - 0.16, g.H[1] - 0.16]], 0.03, '#ccc');
    headlight(ctx, g.H[0] + 0.07, g.H[1] - 0.06, 0.075, '#fff6cf');
    // Körbchen
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 0.02;
    ctx.strokeRect(g.H[0] + 0.1, g.H[1] - 0.05, 0.2, 0.15);
    tube(ctx, [[g.F[0] - 0.15, g.F[1] - 0.28], [g.F[0] + 0.15, g.F[1] - 0.28]], 0.04, v.secondary);
  },
  chopper(ctx, g) {
    const v = g.v;
    const pivot = [-0.25, 0.22];
    swingarm(ctx, g, pivot, v.frame, 0.07);
    exhaustPipe(ctx, [[0.15, 0.25], [-0.4, 0.3], [-1.05, 0.2]], 0.1, '#fff1a8');
    exhaustPipe(ctx, [[0.05, 0.1], [-0.4, 0.15], [-1.0, 0.06]], 0.08, '#ffe27a');
    tube(ctx, [[g.H[0], g.H[1] + 0.05], [0.1, 0.0], [-0.25, 0.22]], 0.08, v.frame);
    tube(ctx, [[-0.25, -0.08], [-0.85, -0.15]], 0.06, v.frame);
    // V2-Motor
    blob(ctx, [[-0.15, 0.3], [-0.2, -0.05], [0.0, 0.15], [0.2, -0.08], [0.18, 0.3]], grad(ctx, 0, -0.1, 0, 0.3, '#fff1a8', '#9a7a1a'), OUT, 0.025, false);
    fork(ctx, g, '#ffe27a', 0.07);
    // Tropfentank
    blob(ctx, [[-0.12, -0.15], [0.05, -0.32], [0.42, -0.25], [0.4, -0.12]], grad(ctx, 0, -0.35, 0, -0.1, '#fff6c0', '#c89200'));
    shine(ctx, [[0.05, -0.27], [0.3, -0.26]]);
    // tiefer Sitz + Sissy-Bar
    blob(ctx, [[-0.72, -0.12], [-0.6, -0.22], [-0.15, -0.16], [-0.12, -0.1]], v.seat);
    tube(ctx, [[-0.75, -0.12], [-0.85, -0.6]], 0.035, '#ffe27a');
    // Hoher Lenker
    tube(ctx, [[g.H[0], g.H[1]], [g.H[0] - 0.05, g.H[1] - 0.42], [g.H[0] - 0.22, g.H[1] - 0.45]], 0.035, '#ffe27a');
    headlight(ctx, g.H[0] + 0.12, g.H[1] + 0.06, 0.1);
    blob(ctx, [[-0.62, -0.18], [-1.05, -0.1], [-1.05, 0.02], [-0.7, -0.06]], '#ffd700');
    // Glitzer
    const t = g.time;
    for (let i = 0; i < 3; i++) {
      const sx = [0.15, -0.5, 0.3][i], sy = [-0.25, -0.12, 0.05][i];
      const s = 0.03 + 0.03 * Math.max(0, Math.sin(t * 3 + i * 2));
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.moveTo(sx - s, sy); ctx.lineTo(sx, sy - s * 0.3); ctx.lineTo(sx + s, sy); ctx.lineTo(sx, sy + s * 0.3); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(sx, sy - s); ctx.lineTo(sx + s * 0.3, sy); ctx.lineTo(sx, sy + s); ctx.lineTo(sx - s * 0.3, sy); ctx.closePath(); ctx.fill();
    }
  },
  skeleton(ctx, g) {
    const v = g.v;
    const pivot = [-0.18, 0.22];
    const bone = (a, b, w) => {
      tube(ctx, [a, b], w, v.frame);
      for (const e of [a, b]) { circle(ctx, e[0] - w * 0.35, e[1], w * 0.55, v.frame, OUT, 0.015); circle(ctx, e[0] + w * 0.35, e[1], w * 0.55, v.frame, OUT, 0.015); }
    };
    bone(pivot, [g.R[0], g.R[1]], 0.06);
    bone([g.H[0], g.H[1] + 0.05], [-0.18, 0.22], 0.065);
    bone([-0.2, -0.1], [-0.8, -0.2], 0.05);
    // Wirbelsäulen-Auspuff
    for (let i = 0; i < 6; i++) circle(ctx, 0.05 - i * 0.16, 0.3 - i * 0.07, 0.05, i % 2 ? '#d8cfb8' : v.frame, OUT, 0.012);
    // Rippen-Tank
    ctx.strokeStyle = v.frame; ctx.lineWidth = 0.035; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0.18, -0.1, 0.12 + i * 0.05, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); }
    engine(ctx, 0.02, 0.18, 0.38, 0.28, '#2a2530');
    // Grünes Leuchten im Motor
    ctx.fillStyle = `rgba(155,225,93,${0.5 + 0.3 * Math.sin(g.time * 6)})`;
    ctx.beginPath(); ctx.arc(0.07, 0.2, 0.07, 0, TAU); ctx.fill();
    fork(ctx, g, v.frame, 0.07);
    blob(ctx, [[-0.7, -0.22], [-0.6, -0.3], [-0.12, -0.3], [-0.08, -0.2]], v.seat);
    tube(ctx, [[g.H[0], g.H[1]], [g.H[0] - 0.05, g.H[1] - 0.18], [g.H[0] - 0.2, g.H[1] - 0.18]], 0.035, v.frame);
    // Schädel-Scheinwerfer
    const sx = g.H[0] + 0.12, sy = g.H[1] + 0.02;
    blob(ctx, [[sx - 0.1, sy - 0.1], [sx + 0.08, sy - 0.12], [sx + 0.14, sy + 0.02], [sx + 0.06, sy + 0.12], [sx - 0.08, sy + 0.08]], '#efe7d2');
    ctx.fillStyle = v.accent; ctx.shadowColor = v.accent; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(sx + 0.03, sy - 0.03, 0.03, 0, TAU); ctx.arc(sx + 0.1, sy - 0.02, 0.022, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    // Hörner
    tube(ctx, [[-0.8, -0.2], [-1.0, -0.38], [-0.95, -0.5]], 0.03, '#d8cfb8');
  },
  ghost(ctx, g) {
    const v = g.v;
    const pivot = [-0.18, 0.22];
    ctx.shadowColor = v.glow; ctx.shadowBlur = 12;
    tube(ctx, [pivot, [g.R[0], g.R[1]]], 0.05, v.frame, false);
    tube(ctx, [[g.H[0], g.H[1] + 0.05], [0.05, 0.0], [-0.18, 0.22]], 0.05, v.frame, false);
    tube(ctx, [[g.H[0], g.H[1]], [g.F[0], g.F[1]]], 0.05, v.frame, false);
    // Körper als leuchtender Schleier
    const t = g.time;
    const body = [[-0.95, -0.25 + Math.sin(t * 4) * 0.03], [-0.5, -0.38], [0.1, -0.42], [0.5, -0.38], [g.H[0] + 0.25, g.H[1] + 0.05], [0.35, 0.3], [-0.2, 0.32], [-0.7, 0.05 + Math.sin(t * 5) * 0.04]];
    blob(ctx, body, grad(ctx, -1, 0, 0.7, 0, 'rgba(167,139,250,0.15)', 'rgba(125,249,255,0.55)'), v.glow, 0.02);
    ctx.shadowBlur = 0;
    // innere Runen
    ctx.strokeStyle = 'rgba(224,247,255,0.8)'; ctx.lineWidth = 0.015;
    ctx.beginPath(); ctx.moveTo(-0.4, -0.1); ctx.quadraticCurveTo(0.0, -0.3, 0.35, -0.08); ctx.stroke();
    ctx.beginPath(); ctx.arc(0.0, 0.05, 0.1, 0, TAU); ctx.stroke();
    // Fahnen-Schweif
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = `rgba(125,249,255,${0.35 - i * 0.1})`; ctx.lineWidth = 0.05 - i * 0.012;
      ctx.beginPath(); ctx.moveTo(-0.9, -0.2 + i * 0.12);
      ctx.bezierCurveTo(-1.2, -0.3 + i * 0.1 + Math.sin(t * 6 + i) * 0.08, -1.4, -0.1 + i * 0.1, -1.7, -0.25 + i * 0.12 + Math.sin(t * 5 + i) * 0.1);
      ctx.stroke();
    }
    headlight(ctx, g.H[0] + 0.14, g.H[1] + 0.04, 0.08, '#7df9ff');
  },
  jet(ctx, g) {
    const v = g.v;
    const pivot = [-0.18, 0.22];
    swingarm(ctx, g, pivot, '#1c1c1c', 0.09);
    fork(ctx, g, '#ffcc00', 0.075);
    // Jet-Düse
    blob(ctx, [[-0.55, -0.15], [-1.0, -0.2], [-1.05, 0.12], [-0.55, 0.1]], grad(ctx, 0, -0.2, 0, 0.12, '#666', '#222'), OUT, 0.025, false);
    circle(ctx, -1.03, -0.04, 0.13, '#111', OUT, 0.02);
    const fl = 0.18 + g.throttle * 0.35 + Math.sin(g.time * 40) * 0.05;
    const fg = ctx.createLinearGradient(-1.05, 0, -1.05 - fl, 0);
    fg.addColorStop(0, 'rgba(255,255,255,0.95)'); fg.addColorStop(0.3, 'rgba(255,200,60,0.9)'); fg.addColorStop(1, 'rgba(255,61,0,0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.moveTo(-1.05, -0.12); ctx.lineTo(-1.05 - fl, -0.04); ctx.lineTo(-1.05, 0.04); ctx.closePath(); ctx.fill();
    // Rumpf
    const body = [[-0.6, -0.2], [-0.2, -0.38], [0.35, -0.42], [g.H[0] + 0.32, g.H[1] + 0.05], [0.45, 0.28], [-0.1, 0.32], [-0.55, 0.12]];
    blob(ctx, body, grad(ctx, 0, -0.42, 0, 0.32, shade(v.primary, 0.3), shade(v.primary, -0.3)), OUT, 0.03, false);
    // Streifen
    ctx.save(); ctx.beginPath(); for (let i = 0; i < body.length; i++) (i ? ctx.lineTo : ctx.moveTo).call(ctx, body[i][0], body[i][1]); ctx.closePath(); ctx.clip();
    ctx.fillStyle = '#1c1c1c';
    for (let i = -4; i < 8; i++) { ctx.beginPath(); ctx.moveTo(i * 0.2, -0.5); ctx.lineTo(i * 0.2 + 0.1, -0.5); ctx.lineTo(i * 0.2 - 0.2, 0.4); ctx.lineTo(i * 0.2 - 0.3, 0.4); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    // Flügelstummel
    blob(ctx, [[-0.3, 0.0], [-0.75, 0.35], [-0.55, 0.36], [-0.05, 0.1]], v.accent, OUT, 0.02, false);
    blob(ctx, [[-0.6, -0.3], [-0.2, -0.28], [-0.15, -0.36], [-0.55, -0.38]], v.seat, OUT, 0.02, false);
    blob(ctx, [[0.3, -0.42], [g.H[0] + 0.05, g.H[1] - 0.2], [g.H[0] + 0.2, g.H[1] - 0.05], [0.45, -0.36]], 'rgba(255,90,40,0.6)', OUT, 0.02, false);
    headlight(ctx, g.H[0] + 0.26, g.H[1] + 0.06, 0.06, '#ffe0a0');
  },
  phoenix(ctx, g) {
    const v = g.v;
    const pivot = [-0.18, 0.22];
    const t = g.time;
    swingarm(ctx, g, pivot, v.frame, 0.08);
    fork(ctx, g, v.secondary, 0.075);
    engine(ctx, 0.02, 0.17, 0.42, 0.3, '#3a1a10');
    // Flammenflügel
    for (let i = 0; i < 4; i++) {
      const wob = Math.sin(t * 8 + i) * 0.05;
      blob(ctx, [[-0.2, -0.25], [-0.7 - i * 0.15, -0.55 - i * 0.08 + wob], [-0.55 - i * 0.1, -0.3], [-0.95 - i * 0.12, -0.25 + i * 0.05 + wob], [-0.3, -0.1]], `rgba(255,${120 + i * 30},0,${0.75 - i * 0.15})`, null, 0, true);
    }
    const body = [[-0.65, -0.2], [-0.1, -0.4], [0.35, -0.42], [g.H[0] + 0.3, g.H[1]], [0.4, 0.25], [-0.1, 0.25], [-0.55, 0.05]];
    blob(ctx, body, grad(ctx, 0, -0.45, 0, 0.25, v.secondary, v.primary), OUT, 0.03, true);
    // Flammenmuster
    ctx.fillStyle = v.accent;
    ctx.beginPath(); ctx.moveTo(0.5, -0.2); ctx.quadraticCurveTo(0.2, -0.35, 0.0, -0.15); ctx.quadraticCurveTo(-0.1, -0.3, -0.3, -0.12); ctx.quadraticCurveTo(0.0, -0.05, 0.5, -0.2); ctx.fill();
    blob(ctx, [[-0.6, -0.25], [-0.15, -0.36], [-0.1, -0.28], [-0.55, -0.18]], v.seat, OUT, 0.02, false);
    tube(ctx, [[g.H[0], g.H[1]], [g.H[0] - 0.06, g.H[1] - 0.18], [g.H[0] - 0.2, g.H[1] - 0.17]], 0.035, '#2b0a05');
    headlight(ctx, g.H[0] + 0.24, g.H[1] + 0.04, 0.07, '#ffe066');
  },
};

// ---------- Fahrer
function drawRider(ctx, g, r) {
  const lean = g.lean;
  const tuck = r.tuck ? 0.12 : 0;
  const hip = [-0.32 + lean * 0.06, -0.36];
  const head = [-0.08 + lean * 0.22 + tuck * 0.9, -1.02 + Math.abs(lean) * 0.08 + tuck * 0.55];
  const shoulder = [head[0] - 0.1 + tuck * 0.2, head[1] + 0.22];
  const hand = [g.H[0] - 0.16, g.H[1] - 0.15];
  const peg = [-0.2, 0.1];
  const knee = [0.08 + lean * 0.05, -0.18];
  const elbow = [(shoulder[0] + hand[0]) / 2 + 0.02, (shoulder[1] + hand[1]) / 2 + 0.1];
  const suit = r.suit || '#333';
  // Bein
  tube(ctx, [hip, knee, peg], 0.14, shade(suit, -0.15));
  blob(ctx, [[peg[0] - 0.08, peg[1] - 0.05], [peg[0] + 0.12, peg[1] - 0.04], [peg[0] + 0.12, peg[1] + 0.04], [peg[0] - 0.08, peg[1] + 0.04]], '#1b1b1b', OUT, 0.015, false);
  // Torso
  tube(ctx, [hip, shoulder], 0.24, suit);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 0.03;
  ctx.beginPath(); ctx.moveTo(hip[0] + 0.06, hip[1] - 0.05); ctx.lineTo(shoulder[0] + 0.06, shoulder[1] + 0.02); ctx.stroke();
  // Arm
  tube(ctx, [shoulder, elbow, hand], 0.1, shade(suit, 0.1));
  circle(ctx, hand[0], hand[1], 0.05, '#1b1b1b', OUT, 0.012);
  // Kopf / Helm
  if (r.hood) {
    blob(ctx, [[head[0] - 0.2, head[1] + 0.05], [head[0] - 0.12, head[1] - 0.2], [head[0] + 0.12, head[1] - 0.16], [head[0] + 0.16, head[1] + 0.1], [head[0] - 0.05, head[1] + 0.2]], '#4c3f91', 'rgba(125,249,255,0.8)', 0.02);
    ctx.fillStyle = '#7df9ff'; ctx.shadowColor = '#7df9ff'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(head[0] + 0.06, head[1] - 0.01, 0.025, 0, TAU); ctx.arc(head[0] + 0.12, head[1], 0.02, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    return;
  }
  const hr = 0.17;
  ctx.fillStyle = grad(ctx, head[0], head[1] - hr, head[0], head[1] + hr, shade(r.helmet || '#fff', 0.35), shade(r.helmet || '#fff', -0.3));
  ctx.strokeStyle = OUT; ctx.lineWidth = 0.025;
  ctx.beginPath(); ctx.arc(head[0], head[1], hr, 0, TAU); ctx.fill(); ctx.stroke();
  if (r.skull) {
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath(); ctx.arc(head[0] + 0.06, head[1] - 0.02, 0.04, 0, TAU); ctx.arc(head[0] + 0.14, head[1] - 0.01, 0.03, 0, TAU); ctx.fill();
    ctx.fillStyle = r.visor; ctx.beginPath(); ctx.arc(head[0] + 0.06, head[1] - 0.02, 0.015, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 0.012;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(head[0] + 0.02 + i * 0.035, head[1] + 0.08); ctx.lineTo(head[0] + 0.02 + i * 0.035, head[1] + 0.13); ctx.stroke(); }
    return;
  }
  // Visier
  ctx.fillStyle = r.visor || '#222';
  ctx.beginPath();
  if (r.open) { ctx.arc(head[0] + 0.05, head[1] + 0.02, 0.1, -0.9, 1.2); ctx.fillStyle = '#f1c9a5'; }
  else ctx.ellipse(head[0] + 0.08, head[1] - 0.01, 0.1, 0.065, 0.15, 0, TAU);
  ctx.fill();
  if (!r.open) { ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(head[0] + 0.05, head[1] - 0.035, 0.045, 0.015, 0.2, 0, TAU); ctx.fill(); }
  if (r.open) { ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(head[0] + 0.1, head[1] - 0.01, 0.015, 0, TAU); ctx.fill(); }
  if (r.peak) blob(ctx, [[head[0] - 0.05, head[1] - 0.16], [head[0] + 0.28, head[1] - 0.12], [head[0] + 0.12, head[1] - 0.06]], r.helmet, OUT, 0.015, false);
}

/** Gestürzter Fahrer (Ragdoll-Sprite), lokal um Mittelpunkt */
export function drawRiderTumble(ctx, bike, x, y, a) {
  const r = bike.visual.rider || {};
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.globalAlpha = bike.visual.alpha || 1;
  tube(ctx, [[-0.3, 0.1], [0.0, 0.0], [0.3, 0.15]], 0.13, shade(r.suit || '#333', -0.15));
  tube(ctx, [[0, 0], [0, -0.45]], 0.24, r.suit || '#333');
  tube(ctx, [[0, -0.4], [0.3, -0.3]], 0.09, r.suit || '#333');
  tube(ctx, [[0, -0.4], [-0.28, -0.55]], 0.09, r.suit || '#333');
  circle(ctx, 0.02, -0.65, 0.17, r.helmet || '#fff', OUT, 0.025);
  ctx.fillStyle = r.visor || '#222'; ctx.beginPath(); ctx.ellipse(0.1, -0.66, 0.08, 0.05, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

/** Vorschau-Rendering für Garage/Menü in ein Canvas. */
export function renderBikePreview(canvas, bike, time = 0, opts = {}) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const p = bike.physics;
  const scale = Math.min(W / 3.1, H / 2.2) * (opts.zoom || 1);
  ctx.setTransform(scale, 0, 0, scale, W / 2, H * 0.58);
  // Boden-Schatten
  const sh = ctx.createRadialGradient(0, p.wheelR + p.rearWheel[1] + 0.02, 0, 0, p.wheelR + p.rearWheel[1] + 0.02, 1.4);
  sh.addColorStop(0, 'rgba(0,0,0,0.35)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(0, p.wheelR + p.rearWheel[1] + 0.02, 1.5, 0.14, 0, 0, TAU); ctx.fill();
  const bob = Math.sin(time * 2.2) * 0.015;
  const spin = time * (opts.spinSpeed ?? 6);
  if (opts.silhouette) ctx.filter = 'brightness(0) opacity(0.55)';
  drawBike(ctx, bike, {
    x: 0, y: bob, a: opts.angle || 0,
    rear: { x: p.rearWheel[0], y: p.rearWheel[1], spin },
    front: { x: p.frontWheel[0], y: p.frontWheel[1], spin },
    lean: Math.sin(time * 1.3) * 0.15, time, throttle: 0.5 + 0.5 * Math.sin(time * 3),
  }, { quality: 'high' });
  ctx.filter = 'none';
}
