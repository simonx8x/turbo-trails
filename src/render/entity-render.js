/*
 * ENTITÄTEN-RENDERER – zeichnet jedes Spielelement passend zu seinem Typ
 * (gleiche Schlüssel wie ENTITY_TYPES in src/level/entities.js).
 */
import { TAU } from '../core/math.js';

const OUT = 'rgba(20,16,12,0.85)';

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

export const ENTITY_DRAW = {
  coin(ctx, e, t) {
    if (e.taken) return;
    let s = 1;
    if (e.pop > 0) return;
    if (e.burst) { e.age = (e.age || 0) + 1 / 60; s = Math.min(1, e.age * 5); }
    const spin = Math.cos(t * 4 + e.phase);
    const bob = Math.sin(t * 3 + e.phase) * 0.06;
    const w = 0.4 * Math.max(0.15, Math.abs(spin)) * s, h = 0.4 * s;
    const y = e.y + bob;
    const g = ctx.createLinearGradient(e.x - w, y - h, e.x + w, y + h);
    g.addColorStop(0, '#fff6a8'); g.addColorStop(0.45, '#ffd23f'); g.addColorStop(1, '#c78800');
    ctx.fillStyle = g; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 0.04;
    ctx.beginPath(); ctx.ellipse(e.x, y, w, h, 0, 0, TAU); ctx.fill(); ctx.stroke();
    if (Math.abs(spin) > 0.4) {
      ctx.strokeStyle = 'rgba(138,90,0,0.7)'; ctx.lineWidth = 0.035;
      ctx.beginPath(); ctx.ellipse(e.x, y, w * 0.6, h * 0.6, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath(); ctx.ellipse(e.x - w * 0.35, y - h * 0.4, w * 0.18, h * 0.12, -0.6, 0, TAU); ctx.fill();
    }
  },
  nitro(ctx, e, t) {
    if (e.taken) return;
    const y = e.y + Math.sin(t * 3) * 0.08;
    ctx.save(); ctx.translate(e.x, y); ctx.rotate(Math.sin(t * 2) * 0.15);
    const gl = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 0.9);
    gl.addColorStop(0, 'rgba(80,200,255,0.5)'); gl.addColorStop(1, 'rgba(80,200,255,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 0.9, 0, TAU); ctx.fill();
    const g = ctx.createLinearGradient(-0.25, 0, 0.25, 0); g.addColorStop(0, '#b3121b'); g.addColorStop(0.5, '#ff4b4b'); g.addColorStop(1, '#8a0d13');
    ctx.fillStyle = g; ctx.strokeStyle = OUT; ctx.lineWidth = 0.04;
    rr(ctx, -0.22, -0.4, 0.44, 0.8, 0.12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c9ced6'; ctx.fillRect(-0.1, -0.52, 0.2, 0.13);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 0.36px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('N', 0, 0.02);
    ctx.restore();
  },
  coinBoost(ctx, e, t) {
    if (e.used) return;
    ctx.save(); ctx.translate(e.x, e.y);
    ctx.rotate(t * 1.5);
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 0.14; ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 15;
    ctx.beginPath(); ctx.arc(0, 0, 0.9, 0, TAU); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#fff6a8'; ctx.lineWidth = 0.04;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 0.6, Math.sin(a) * 0.6); ctx.lineTo(Math.cos(a) * 0.8, Math.sin(a) * 0.8); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 0.6px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('$', e.x, e.y + 0.03);
  },
  speed(ctx, e, t) {
    const y = e.y;
    const g = ctx.createLinearGradient(e.x, 0, e.x + e.len, 0);
    g.addColorStop(0, 'rgba(52,231,255,0.25)'); g.addColorStop(1, 'rgba(52,231,255,0.9)');
    ctx.fillStyle = '#0d3b4a'; rr(ctx, e.x, y - 0.06, e.len, 0.16, 0.05); ctx.fill();
    ctx.fillStyle = g; rr(ctx, e.x + 0.05, y - 0.04, e.len - 0.1, 0.1, 0.04); ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${0.5 + 0.5 * e.glow})`;
    for (let i = 0; i < 4; i++) {
      const off = ((t * 3 + i * 0.25) % 1) * (e.len - 0.6);
      const cx = e.x + 0.3 + off;
      ctx.beginPath(); ctx.moveTo(cx, y - 0.05); ctx.lineTo(cx + 0.3, y + 0.01); ctx.lineTo(cx, y + 0.07); ctx.lineTo(cx + 0.1, y + 0.01); ctx.closePath(); ctx.fill();
    }
    // Energiefeld
    const fg = ctx.createLinearGradient(0, y, 0, y - 1.4);
    fg.addColorStop(0, `rgba(52,231,255,${0.35 + 0.4 * e.glow})`); fg.addColorStop(1, 'rgba(52,231,255,0)');
    ctx.fillStyle = fg; ctx.fillRect(e.x, y - 1.4, e.len, 1.4);
  },
  zone(ctx, e, t) {
    const y = e.y;
    ctx.fillStyle = e.inside ? 'rgba(120,255,170,0.2)' : 'rgba(120,255,170,0.1)';
    ctx.fillRect(e.x, y - 2.4, e.len, 2.4);
    ctx.strokeStyle = 'rgba(160,255,200,0.5)'; ctx.lineWidth = 0.06;
    for (let x = e.x + ((t * 6) % 2); x < e.x + e.len - 0.5; x += 2) {
      ctx.beginPath(); ctx.moveTo(x, y - 1.6); ctx.lineTo(x + 0.5, y - 1.2); ctx.lineTo(x, y - 0.8); ctx.stroke();
    }
  },
  jump(ctx, e, t) {
    const x = e.x, y = e.y, w = e.len;
    ctx.fillStyle = '#3a3f46'; rr(ctx, x - 0.1, y - 0.2, w + 0.2, 0.26, 0.06); ctx.fill();
    ctx.strokeStyle = '#ffb000'; ctx.lineWidth = 0.05;
    for (let i = 0; i < 5; i++) { const sx = x + 0.2 + i * (w - 0.4) / 4; ctx.beginPath(); ctx.moveTo(sx, y - 0.02); ctx.lineTo(sx + 0.12, y - 0.12); ctx.lineTo(sx, y - 0.22); ctx.stroke(); }
    const lift = e.glow * 0.15;
    const g = ctx.createLinearGradient(0, y - 0.35, 0, y - 0.2);
    g.addColorStop(0, '#ff8a00'); g.addColorStop(1, '#ffd23f');
    ctx.fillStyle = g; ctx.strokeStyle = OUT; ctx.lineWidth = 0.03;
    rr(ctx, x, y - 0.34 - lift, w, 0.12, 0.05); ctx.fill(); ctx.stroke();
    ctx.fillStyle = `rgba(255,220,80,${0.6 + 0.4 * Math.sin(t * 6)})`;
    for (let i = 0; i < 2; i++) {
      const ay = y - 0.9 - i * 0.45 - ((t * 1.5) % 0.45);
      ctx.beginPath(); ctx.moveTo(x + w / 2 - 0.3, ay + 0.25); ctx.lineTo(x + w / 2, ay); ctx.lineTo(x + w / 2 + 0.3, ay + 0.25); ctx.lineTo(x + w / 2, ay + 0.12); ctx.closePath(); ctx.fill();
    }
  },
  special(ctx, e, t) {
    ctx.fillStyle = e.inside ? 'rgba(200,180,255,0.22)' : 'rgba(200,180,255,0.12)';
    ctx.fillRect(e.x, e.y - e.height, e.len, e.height);
    ctx.strokeStyle = 'rgba(230,220,255,0.5)'; ctx.lineWidth = 0.05;
    for (let i = 0; i < 6; i++) {
      const x = e.x + (i + 0.5) * (e.len / 6);
      const yy = e.y - ((t * 4 + i * 1.7) % e.height);
      ctx.beginPath(); ctx.moveTo(x, yy); ctx.quadraticCurveTo(x + 0.4, yy - 0.6, x, yy - 1.2); ctx.stroke();
    }
  },
  log(ctx, e) {
    // Erdhügel
    ctx.fillStyle = '#6b4426';
    ctx.beginPath(); ctx.moveTo(e.hump[0][0], e.hump[0][1] + 0.05);
    for (const p of e.hump) ctx.lineTo(p[0], p[1] + 0.06);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4f9a45'; ctx.lineWidth = 0.08;
    ctx.beginPath(); for (let i = 0; i < e.hump.length; i++) { const p = e.hump[i]; if (Math.abs(p[0] - e.cx) < e.r * 0.9) continue; (i ? ctx.lineTo : ctx.moveTo).call(ctx, p[0], p[1] + 0.04); } ctx.stroke();
    // Stamm
    const g = ctx.createLinearGradient(0, e.cy - e.r, 0, e.cy + e.r);
    g.addColorStop(0, '#9a6a3c'); g.addColorStop(1, '#4a2e1a');
    ctx.fillStyle = g; ctx.strokeStyle = OUT; ctx.lineWidth = 0.04;
    ctx.beginPath(); ctx.arc(e.cx, e.cy, e.r, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d8b27a'; ctx.beginPath(); ctx.arc(e.cx, e.cy, e.r * 0.78, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#a07a4a'; ctx.lineWidth = 0.02;
    for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.arc(e.cx + 0.01 * k, e.cy, e.r * 0.2 * k, 0, TAU); ctx.stroke(); }
  },
  rock(ctx, e) {
    const g = ctx.createLinearGradient(0, e.y - e.s, 0, e.y);
    g.addColorStop(0, '#b9bcc2'); g.addColorStop(1, '#6b6f76');
    ctx.fillStyle = g; ctx.strokeStyle = OUT; ctx.lineWidth = 0.035;
    ctx.beginPath(); e.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.03;
    ctx.beginPath(); ctx.moveTo(e.pts[1][0] + 0.05, e.pts[1][1] + 0.02); ctx.lineTo(e.pts[2][0], e.pts[2][1] + 0.04); ctx.stroke();
  },
  crate(ctx, e) {
    for (const b of e.boxes) {
      ctx.fillStyle = '#b5844f'; ctx.strokeStyle = '#4a2e1a'; ctx.lineWidth = 0.05;
      ctx.fillRect(b.x, b.y, b.s, b.s); ctx.strokeRect(b.x, b.y, b.s, b.s);
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + b.s, b.y + b.s); ctx.moveTo(b.x + b.s, b.y); ctx.lineTo(b.x, b.y + b.s); ctx.stroke();
    }
  },
  trampoline(ctx, e) {
    const top = e.y - e.hgt + e.squash * 0.12;
    ctx.fillStyle = '#555c66';
    ctx.beginPath(); ctx.moveTo(e.x - 0.6, e.y + 0.05); ctx.lineTo(e.x, top); ctx.lineTo(e.x, e.y + 0.05); ctx.fill();
    ctx.beginPath(); ctx.moveTo(e.x + e.len + 0.6, e.y + 0.05); ctx.lineTo(e.x + e.len, top); ctx.lineTo(e.x + e.len, e.y + 0.05); ctx.fill();
    ctx.strokeStyle = '#c9ced6'; ctx.lineWidth = 0.04;
    for (let i = 0; i < 6; i++) {
      const x = e.x + 0.2 + i * (e.len - 0.4) / 5;
      ctx.beginPath();
      for (let k = 0; k <= 6; k++) ctx.lineTo(x + (k % 2 ? 0.1 : -0.1), e.y + (top - e.y) * (k / 6));
      ctx.stroke();
    }
    const g = ctx.createLinearGradient(0, top - 0.1, 0, top + 0.1);
    g.addColorStop(0, '#ff8cc8'); g.addColorStop(1, '#c2185b');
    ctx.fillStyle = g; ctx.strokeStyle = OUT; ctx.lineWidth = 0.03;
    rr(ctx, e.x - 0.05, top - 0.1, e.len + 0.1, 0.14, 0.06); ctx.fill(); ctx.stroke();
  },
  spikes(ctx, e) {
    const n = Math.max(2, Math.round(e.len / 0.45));
    ctx.fillStyle = '#3a3f46'; ctx.fillRect(e.x - 0.05, e.y - 0.05, e.len + 0.1, 0.15);
    for (let i = 0; i < n; i++) {
      const x0 = e.x + (i / n) * e.len, x1 = e.x + ((i + 0.5) / n) * e.len, x2 = e.x + ((i + 1) / n) * e.len;
      const g = ctx.createLinearGradient(x0, 0, x2, 0);
      g.addColorStop(0, '#7d8590'); g.addColorStop(0.5, '#e8edf2'); g.addColorStop(1, '#59616b');
      ctx.fillStyle = g; ctx.strokeStyle = OUT; ctx.lineWidth = 0.025;
      ctx.beginPath(); ctx.moveTo(x0, e.y + 0.05); ctx.lineTo(x1, e.y - 0.5); ctx.lineTo(x2, e.y + 0.05); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#b3121b'; ctx.beginPath(); ctx.arc(x1, e.y - 0.47, 0.035, 0, TAU); ctx.fill();
    }
  },
  ceiling(ctx, e, t) {
    const pts = e.pts;
    ctx.fillStyle = '#4c4f57';
    ctx.beginPath(); ctx.moveTo(pts[0][0] - 0.8, e.roof + 1.5); ctx.lineTo((pts[0][0] + pts[pts.length - 1][0]) / 2, e.roof); ctx.lineTo(pts[pts.length - 1][0] + 0.8, e.roof + 1.5);
    for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, e.roof, 0, e.top);
    g.addColorStop(0, '#6b6f78'); g.addColorStop(1, '#3a3d44');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = OUT; ctx.lineWidth = 0.05; ctx.stroke();
    // Moos oben, Tropfsteine unten
    ctx.fillStyle = '#4f8a3a';
    ctx.beginPath(); ctx.ellipse((pts[0][0] + pts[pts.length - 1][0]) / 2, e.roof + 0.25, e.len * 0.4, 0.3, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5a5d65';
    for (let i = 1; i < pts.length - 1; i++) {
      const [x, y] = pts[i];
      ctx.beginPath(); ctx.moveTo(x - 0.15, y); ctx.lineTo(x, y + 0.25 + (i % 3) * 0.08); ctx.lineTo(x + 0.15, y); ctx.fill();
    }
    // Warnstreifen
    ctx.fillStyle = 'rgba(255,200,0,0.85)';
    for (let i = 0; i < 4; i++) ctx.fillRect(pts[0][0] - 0.1 + i * 0.001, pts[0][1] - 0.6 + i * 0.3, 0.1, 0.15);
  },
  bridge(ctx, e) {
    const pl = e.planks;
    // Pfosten
    ctx.fillStyle = '#5a3a1c';
    for (const p of [pl[0], pl[pl.length - 1]]) { ctx.fillRect(p[0] - 0.12, p[1] - 1.3, 0.24, 1.6); }
    // Seile
    ctx.strokeStyle = '#c8a46a'; ctx.lineWidth = 0.05;
    ctx.beginPath(); ctx.moveTo(pl[0][0], pl[0][1] - 1.2);
    for (const p of pl) ctx.lineTo(p[0], p[1] - 1.0 - 0.15 * Math.sin(Math.PI * ((p[0] - pl[0][0]) / (pl[pl.length - 1][0] - pl[0][0]))));
    ctx.lineTo(pl[pl.length - 1][0], pl[pl.length - 1][1] - 1.2); ctx.stroke();
    ctx.lineWidth = 0.025;
    for (const p of pl) { ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - 1.0); ctx.stroke(); }
    // Planken
    for (let i = 0; i < pl.length - 1; i++) {
      const a = pl[i], b = pl[i + 1];
      ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      ctx.fillStyle = i % 2 ? '#a0703c' : '#b5844f'; ctx.strokeStyle = '#4a2e1a'; ctx.lineWidth = 0.03;
      ctx.fillRect(0.02, -0.02, len - 0.04, 0.16); ctx.strokeRect(0.02, -0.02, len - 0.04, 0.16);
      ctx.restore();
    }
  },
  crumble(ctx, e, t) {
    const dirt = e.style === 'dirt';
    for (const p of e.pieces) {
      if (p.dy > 12) continue;
      ctx.save();
      const cx = (p.x1 + p.x2) / 2, cy = (p.seg.y1 + p.seg.y2) / 2;
      ctx.translate(cx, cy); ctx.rotate(p.rot + Math.atan2(p.seg.y2 - p.seg.y1, p.x2 - p.x1));
      const len = p.x2 - p.x1;
      if (dirt) {
        const g = ctx.createLinearGradient(0, 0, 0, 0.8);
        g.addColorStop(0, '#58b83a'); g.addColorStop(0.15, '#8a5a32'); g.addColorStop(1, '#4e311c');
        ctx.fillStyle = g; ctx.strokeStyle = OUT; ctx.lineWidth = 0.03;
        ctx.beginPath(); ctx.moveTo(-len / 2, 0); ctx.lineTo(len / 2, 0); ctx.lineTo(len / 2 - 0.15, 0.8); ctx.lineTo(-len / 2 + 0.2, 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
        if (p.state >= 1) { ctx.strokeStyle = 'rgba(30,15,5,0.8)'; ctx.lineWidth = 0.03; ctx.beginPath(); ctx.moveTo(-0.2, 0); ctx.lineTo(0.05, 0.3); ctx.lineTo(-0.1, 0.6); ctx.stroke(); }
      } else {
        ctx.fillStyle = p.state >= 1 ? '#8a5a32' : '#a0703c'; ctx.strokeStyle = '#4a2e1a'; ctx.lineWidth = 0.03;
        ctx.fillRect(-len / 2 + 0.03, -0.02, len - 0.06, 0.16); ctx.strokeRect(-len / 2 + 0.03, -0.02, len - 0.06, 0.16);
        if (p.state >= 1) { ctx.strokeStyle = '#2a1a0a'; ctx.beginPath(); ctx.moveTo(-0.1, -0.02); ctx.lineTo(0.05, 0.14); ctx.stroke(); }
      }
      ctx.restore();
    }
    if (!dirt) {
      ctx.fillStyle = '#5a3a1c';
      ctx.fillRect(e.x - 0.12, e.y - 1.3, 0.24, 1.6); ctx.fillRect(e.x2 - 0.12, e.y2 - 1.3, 0.24, 1.6);
    }
  },
  platform(ctx, e, t) {
    const x = e.px, y = e.py;
    // Ketten nach oben
    ctx.strokeStyle = 'rgba(80,80,90,0.8)'; ctx.lineWidth = 0.04;
    ctx.setLineDash([0.12, 0.08]);
    ctx.beginPath(); ctx.moveTo(x + 0.3, y); ctx.lineTo(x + 0.3, y - 12); ctx.moveTo(x + e.len - 0.3, y); ctx.lineTo(x + e.len - 0.3, y - 12); ctx.stroke();
    ctx.setLineDash([]);
    const g = ctx.createLinearGradient(0, y, 0, y + e.th);
    g.addColorStop(0, '#b5844f'); g.addColorStop(1, '#6b4426');
    ctx.fillStyle = g; ctx.strokeStyle = OUT; ctx.lineWidth = 0.04;
    rr(ctx, x, y, e.len, e.th, 0.06); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffb000';
    for (let i = 0; i < e.len; i += 0.6) ctx.fillRect(x + i + 0.1, y + e.th - 0.12, 0.3, 0.07);
  },
  piston(ctx, e, t) {
    const ground = e.y + 0.05;
    const top = ground - 0.02 - e.ext * e.up;
    // Bodenplatte + Warnlicht
    ctx.fillStyle = '#3a3d44'; ctx.fillRect(e.x - 0.25, ground - 0.08, e.w + 0.5, 0.14);
    const warnOn = e.warn ? Math.sin(t * 30) > 0 : e.ext > 0.05;
    const lc = warnOn ? '#ff2d2d' : '#2dff6a';
    ctx.fillStyle = lc; ctx.shadowColor = lc; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(e.x - 0.45, ground - 0.25, 0.12, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#2a2d33'; ctx.fillRect(e.x - 0.5, ground - 0.15, 0.1, 0.2);
    if (e.ext < 0.02) return;
    const g = ctx.createLinearGradient(e.x, 0, e.x + e.w, 0);
    g.addColorStop(0, '#6f6a62'); g.addColorStop(0.5, '#a49d92'); g.addColorStop(1, '#5a554e');
    ctx.fillStyle = g; ctx.strokeStyle = OUT; ctx.lineWidth = 0.04;
    ctx.fillRect(e.x, top, e.w, ground - top); ctx.strokeRect(e.x, top, e.w, ground - top);
    // Runen
    ctx.fillStyle = 'rgba(120,255,200,0.7)';
    for (let i = 0; i < 3; i++) { const yy = top + 0.3 + i * 0.6; if (yy > ground - 0.2) break; ctx.fillRect(e.x + e.w / 2 - 0.08, yy, 0.16, 0.25); }
    ctx.fillStyle = '#ffd000';
    for (let i = 0; i < 4; i++) ctx.fillRect(e.x + i * (e.w / 4), top, e.w / 8, 0.12);
  },
  pendulum(ctx, e, t) {
    // Balken oben
    ctx.fillStyle = '#5a3a1c'; ctx.strokeStyle = OUT; ctx.lineWidth = 0.04;
    ctx.fillRect(e.pivotX - 2.4, e.pivotY - 0.3, 4.8, 0.35); ctx.strokeRect(e.pivotX - 2.4, e.pivotY - 0.3, 4.8, 0.35);
    ctx.fillRect(e.pivotX - 2.6, e.pivotY - 0.3, 0.3, 30); ctx.fillRect(e.pivotX + 2.3, e.pivotY - 0.3, 0.3, 30);
    // Seile
    ctx.strokeStyle = '#c8a46a'; ctx.lineWidth = 0.05;
    ctx.beginPath(); ctx.moveTo(e.pivotX, e.pivotY); ctx.lineTo(e.bx, e.by); ctx.stroke();
    // Stamm (Stirnseite, da er auf uns zu schwingt)
    ctx.save(); ctx.translate(e.bx, e.by); ctx.rotate(e.ang);
    const g = ctx.createLinearGradient(-e.r, 0, e.r, 0);
    g.addColorStop(0, '#4a2e1a'); g.addColorStop(0.5, '#9a6a3c'); g.addColorStop(1, '#4a2e1a');
    ctx.fillStyle = g; ctx.strokeStyle = OUT;
    ctx.beginPath(); ctx.roundRect(-e.r, -e.r * 1.2, e.r * 2, e.r * 2.4, e.r * 0.6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d8b27a'; ctx.beginPath(); ctx.ellipse(0, -e.r * 1.2, e.r * 0.95, e.r * 0.3, 0, 0, TAU); ctx.fill();
    ctx.restore();
    // Bewegungsspur
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 0.1;
    ctx.beginPath(); ctx.arc(e.pivotX, e.pivotY, e.rope, Math.PI / 2 - e.amp, Math.PI / 2 + e.amp); ctx.stroke();
  },
  fallingRocks(ctx, e, t) {
    for (const r of e.rocks) {
      if (r.state === 0) continue;
      if (r.state === 1) {
        // Warnschatten
        const k = Math.max(0, 1 - (r.ground - r.y) / 15);
        ctx.fillStyle = `rgba(0,0,0,${0.15 + k * 0.4})`;
        ctx.beginPath(); ctx.ellipse(r.x, r.ground - 0.02, r.r * (0.6 + k), 0.12, 0, 0, TAU); ctx.fill();
      }
      ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.state === 1 ? r.rot : 0);
      const g = ctx.createLinearGradient(0, -r.r, 0, r.r);
      g.addColorStop(0, '#a49d92'); g.addColorStop(1, '#5a554e');
      ctx.fillStyle = g; ctx.strokeStyle = OUT; ctx.lineWidth = 0.04;
      ctx.beginPath();
      for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; const rr = r.r * (0.85 + ((i * 37) % 10) / 40); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  },
  checkpoint(ctx, e, t) {
    const x = e.x, y = e.y;
    for (const dx of [-1.6, 1.6]) {
      ctx.fillStyle = '#e8edf2'; ctx.fillRect(x + dx - 0.07, y - 3.6, 0.14, 3.6);
      ctx.fillStyle = '#2a2d33'; ctx.fillRect(x + dx - 0.12, y - 0.2, 0.24, 0.25);
    }
    // Banner
    const wave = (k) => Math.sin(t * 4 + k) * 0.08;
    const col = e.reached ? '#22c55e' : '#ffb000';
    ctx.fillStyle = col; ctx.strokeStyle = OUT; ctx.lineWidth = 0.03;
    ctx.beginPath(); ctx.moveTo(x - 1.6, y - 3.5); ctx.quadraticCurveTo(x, y - 3.5 + wave(0), x + 1.6, y - 3.5);
    ctx.lineTo(x + 1.6, y - 2.9); ctx.quadraticCurveTo(x, y - 2.9 + wave(1), x - 1.6, y - 2.9); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 0.36px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('CHECKPOINT', x, y - 3.2);
    // Flagge
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x + 1.67, y - 3.6); ctx.lineTo(x + 2.5, y - 3.35 + wave(2)); ctx.lineTo(x + 1.67, y - 3.1); ctx.fill();
    if (e.reached) {
      ctx.fillStyle = `rgba(34,197,94,${0.15 + 0.1 * Math.sin(t * 5)})`;
      ctx.fillRect(x - 1.5, y - 2.9, 3, 2.9);
    }
  },
  finish(ctx, e, t) {
    const x = e.x, y = e.y;
    for (const dx of [-2, 2]) {
      const g = ctx.createLinearGradient(x + dx - 0.2, 0, x + dx + 0.2, 0);
      g.addColorStop(0, '#c0392b'); g.addColorStop(0.5, '#ff6b5a'); g.addColorStop(1, '#962d22');
      ctx.fillStyle = g; ctx.fillRect(x + dx - 0.18, y - 4.6, 0.36, 4.6);
    }
    // Karo-Banner
    const bw = 4.4, bh = 0.8, cells = 14;
    for (let i = 0; i < cells; i++) for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#111' : '#fff';
      const wv = Math.sin(t * 3 + i * 0.5) * 0.05;
      ctx.fillRect(x - bw / 2 + (i * bw) / cells, y - 4.6 + j * (bh / 2) + wv, bw / cells + 0.01, bh / 2 + 0.01);
    }
    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 0.5px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#111'; ctx.lineWidth = 0.08;
    ctx.strokeText('ZIEL', x, y - 5.1); ctx.fillText('ZIEL', x, y - 5.1);
    // Ziellinie am Boden
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#111' : '#fff'; ctx.fillRect(x - 0.15, y - 0.06 + i * 0.05 - 0.15, 0.3, 0.05); }
  },
  start(ctx, e, t) {
    const x = e.x, y = e.y;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#fff' : '#222'; ctx.fillRect(x - 0.1, y - 0.05 - i * 0.04, 0.2, 0.04); }
    ctx.fillStyle = '#3a3d44'; ctx.fillRect(x - 3.2, y - 3.4, 0.16, 3.4);
    ctx.fillStyle = '#222'; rr(ctx, x - 3.5, y - 4.4, 0.8, 1.1, 0.1); ctx.fill();
    for (let i = 0; i < 3; i++) { ctx.fillStyle = 'rgba(255,60,60,0.9)'; ctx.beginPath(); ctx.arc(x - 3.1, y - 4.2 + i * 0.33, 0.12, 0, TAU); ctx.fill(); }
  },
  sign(ctx, e) {
    const x = e.x, y = e.y;
    ctx.fillStyle = '#6b4426'; ctx.fillRect(x - 0.06, y - 1.5, 0.12, 1.5);
    const warn = e.text === '!' || e.text === 'BOSS';
    ctx.save(); ctx.translate(x, y - 1.7);
    if (warn) {
      ctx.fillStyle = e.text === 'BOSS' ? '#b3121b' : '#ffd000'; ctx.strokeStyle = '#111'; ctx.lineWidth = 0.06;
      ctx.beginPath(); ctx.moveTo(0, -0.55); ctx.lineTo(0.6, 0.45); ctx.lineTo(-0.6, 0.45); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = e.text === 'BOSS' ? '#fff' : '#111'; ctx.font = `bold ${e.text === 'BOSS' ? 0.26 : 0.6}px Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(e.text, 0, 0.12);
    } else {
      ctx.fillStyle = '#b5844f'; ctx.strokeStyle = '#4a2e1a'; ctx.lineWidth = 0.05;
      ctx.beginPath(); ctx.moveTo(-0.6, -0.3); ctx.lineTo(0.4, -0.3); ctx.lineTo(0.7, 0); ctx.lineTo(0.4, 0.3); ctx.lineTo(-0.6, 0.3); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2a1a10'; ctx.font = 'bold 0.32px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(e.text || '→', 0, 0.02);
    }
    ctx.restore();
  },
};

/** Welche Entitäten vor dem Motorrad gezeichnet werden (Vordergrund). */
export const FOREGROUND = new Set(['coin', 'nitro', 'coinBoost', 'pendulum', 'fallingRocks', 'zone', 'special']);
