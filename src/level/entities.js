/*
 * SPIELELEMENTE (Logik, ohne Rendering)
 * ---------------------------------------------------------------
 * Registry-basiert: ENTITY_TYPES[type] = Fabrikfunktion. Neue Hindernisse /
 * Booster werden hier registriert und in den Streckendaten verwendet.
 * Zeichnen übernimmt src/render/entity-render.js (gleicher Typ-Schlüssel).
 *
 * Jede Entität kann besitzen:
 *   staticSegs  – Kollisionssegmente, die sich nie bewegen
 *   segs        – dynamische Kollisionssegmente (pro Frame aktualisiert)
 *   update(dt, L, bike, ctx), reset()
 */
import { closestOnSegment, TAU } from '../core/math.js';

const seg = (x1, y1, x2, y2, surf = 'stone', extra = {}) => ({ x1, y1, x2, y2, surf, vx: 0, vy: 0, ...extra });

function polySegs(points, surf, extra) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    out.push(seg(a[0], a[1], b[0], b[1], surf, extra));
  }
  return out;
}

function nearBike(bike, x, y, r) {
  const c = bike.c;
  if (Math.hypot(c.x - x, c.y - y) < r) return true;
  for (const w of bike.wheels) if (Math.hypot(w.x - x, w.y - y) < r * 0.8) return true;
  if (Math.hypot(bike.headPos.x - x, bike.headPos.y - y) < r * 0.8) return true;
  return false;
}

function wheelOnRange(bike, x1, x2) {
  for (const w of bike.wheels) if (w.contact && w.x >= x1 && w.x <= x2) return true;
  return false;
}

/** Fahrer (Kopf + Rumpf) als Kreise für Fallen-Treffer */
function riderHit(bike, x, y, r) {
  if (bike.crashed) return false;
  const c = bike.c;
  const torsoX = (c.x + bike.headPos.x) / 2, torsoY = (c.y + bike.headPos.y) / 2;
  return Math.hypot(bike.headPos.x - x, bike.headPos.y - y) < r + 0.22 || Math.hypot(torsoX - x, torsoY - y) < r + 0.3 || Math.hypot(c.x - x, c.y - y) < r + 0.35;
}

/** Nur Kopf + Oberkörper (für Pendel) */
function riderHitUpper(bike, x, y, r) {
  if (bike.crashed) return false;
  const c = bike.c;
  const torsoX = c.x * 0.4 + bike.headPos.x * 0.6, torsoY = c.y * 0.4 + bike.headPos.y * 0.6;
  return Math.hypot(bike.headPos.x - x, bike.headPos.y - y) < r + 0.2 || Math.hypot(torsoX - x, torsoY - y) < r + 0.22;
}

export const ENTITY_TYPES = {
  // ---------------- Sammelobjekte
  coin(d) {
    return {
      ...d, r: 0.42, taken: false, pop: d.pop || 0, phase: (d.x * 1.7) % TAU, flyT: 0,
      update(dt, L, bike, ctx) {
        if (this.taken) return;
        if (this.pop > 0) { this.pop -= dt; return; }
        const mag = ctx.magnet || 0;
        if (mag > 0) {
          const dx = bike.c.x - this.x, dy = bike.c.y - this.y;
          const dist = Math.hypot(dx, dy);
          if (dist < mag) { const sp = (1 - dist / mag) * 22 + 6; this.x += (dx / dist) * sp * dt; this.y += (dy / dist) * sp * dt; }
        }
        if (!bike.crashed && nearBike(bike, this.x, this.y, 0.95)) {
          this.taken = true;
          ctx.emit({ type: 'coin', x: this.x, y: this.y, value: 1 });
        }
      },
    };
  },
  nitro(d) {
    const y = d.y - (d.h ?? 1.3);
    return {
      ...d, y, taken: false,
      update(dt, L, bike, ctx) {
        if (this.taken || bike.crashed) return;
        if (nearBike(bike, this.x, this.y, 1.1)) {
          this.taken = true;
          bike.nitro = Math.min(bike.nitroCap, bike.nitro + 0.55 * bike.nitroCap);
          ctx.emit({ type: 'nitroPickup', x: this.x, y: this.y });
        }
      },
      reset() {},
    };
  },
  coinBoost(d) {
    const y = d.y - 1.4;
    return {
      ...d, y, used: false,
      update(dt, L, bike, ctx) {
        if (this.used || bike.crashed) return;
        // Auslösung als Säule (auch beim Überspringen in geringer Höhe)
        if (Math.abs(bike.c.x - this.x) < 1.3 && bike.c.y > this.y - 4.5 && bike.c.y < this.y + 2.5) {
          this.used = true;
          const n = d.n || 14, len = d.len || 26;
          for (let i = 0; i < n; i++) {
            const u = i / (n - 1);
            const cx = this.x + 5 + u * len;
            const cy = L.track.rideY(cx) - 1.3 - Math.sin(u * Math.PI) * (d.arc || 3.5);
            L.addEntity({ type: 'coin', x: cx, y: cy, pop: 0.05 + i * 0.045, burst: true });
          }
          bike.boostTimer = 0.4; bike.boostPower = 10;
          ctx.emit({ type: 'coinBoost', x: this.x, y: this.y });
        }
      },
    };
  },

  // ---------------- Booster
  speed(d) {
    const len = d.len || 4;
    return {
      ...d, len, cd: 0, glow: 0,
      update(dt, L, bike, ctx) {
        this.cd -= dt; this.glow = Math.max(0, this.glow - dt * 2);
        if (this.cd > 0 || bike.crashed) return;
        if (wheelOnRange(bike, this.x, this.x + len)) {
          this.cd = 0.8; this.glow = 1;
          bike.boostTimer = d.time || 0.75; bike.boostPower = d.power || 21;
          ctx.emit({ type: 'boost', x: this.x + len / 2, y: this.y });
        }
      },
    };
  },
  zone(d) {
    const len = d.len || 20;
    return {
      ...d, len, inside: false,
      update(dt, L, bike) {
        const c = bike.c;
        this.inside = c.x > this.x && c.x < this.x + len && !bike.crashed;
        if (this.inside && bike.grounded) bike.zoneAccel = Math.max(bike.zoneAccel, d.accel || 7);
      },
    };
  },
  jump(d) {
    const len = d.len || 2.6;
    return {
      ...d, len, cd: 0, glow: 0,
      update(dt, L, bike, ctx) {
        this.cd -= dt; this.glow = Math.max(0, this.glow - dt * 2);
        if (this.cd > 0 || bike.crashed) return;
        if (wheelOnRange(bike, this.x, this.x + len)) {
          this.cd = 1; this.glow = 1;
          const v = d.power || 12.5;
          const c = bike.c;
          if (c.vy > -v) { const dv = -v - c.vy; c.vy += dv; for (const w of bike.wheels) w.vy += dv; }
          c.w *= 0.3;
          ctx.emit({ type: 'jumpPad', x: this.x + len / 2, y: this.y });
        }
      },
    };
  },
  /** Spezialbooster „Aufwind": reserviert für zukünftige Welten – voll funktionsfähig. */
  special(d) {
    const len = d.len || 14, height = d.height || 14;
    return {
      ...d, len, height, inside: false,
      update(dt, L, bike) {
        const c = bike.c;
        this.inside = c.x > this.x && c.x < this.x + len && c.y > this.y - height && c.y < this.y + 1;
        if (this.inside) bike.gravityMul = Math.min(bike.gravityMul, d.gravity ?? 0.3);
      },
    };
  },

  // ---------------- Statische Hindernisse
  log(d) {
    // Baumstamm, halb eingesunken mit angehäufter Erde davor/dahinter.
    // Kollisionsform = sanfter Buckel (max. ~32°), damit er mit Schwung überfahrbar ist.
    const r = d.r || 0.34;
    const cx = d.x, cy = d.y - r * 0.4;
    const H = r * 1.35, W = r * 2.7 + 0.35;
    const pts = [];
    const n = 12;
    for (let i = 0; i <= n; i++) {
      const u = -1 + (2 * i) / n;
      pts.push([cx + u * W, d.y + 0.04 - H * (0.5 + 0.5 * Math.cos(Math.PI * u))]);
    }
    const segs = [];
    for (let i = 0; i < n; i++) segs.push(seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 'wood'));
    return { ...d, r, cx, cy, H, W, hump: pts, staticSegs: segs };
  },
  rock(d) {
    const s = d.s || 0.6;
    const bx = d.x, by = d.y + 0.12;
    const pts = [[bx - s * 1.5, by], [bx - s * 0.95, by - s * 0.55], [bx - s * 0.2, by - s * 0.85], [bx + s * 0.55, by - s * 0.75], [bx + s * 1.15, by - s * 0.35], [bx + s * 1.5, by]];
    const segs = [];
    for (let i = 0; i < pts.length - 1; i++) segs.push(seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 'stone'));
    return { ...d, s, pts, staticSegs: segs };
  },
  crate(d) {
    const s = d.s || 0.9, n = d.n || 1;
    const segs = [];
    const boxes = [];
    for (let i = 0; i < n; i++) {
      const bx = d.x + i * s * 1.02;
      const by = d.y + 0.05;
      boxes.push({ x: bx, y: by - s, s });
      segs.push(...polySegs([[bx, by], [bx, by - s], [bx + s, by - s], [bx + s, by]], 'wood'));
    }
    return { ...d, boxes, staticSegs: segs };
  },
  trampoline(d) {
    const len = d.len || 3, hgt = 0.42;
    const y = d.y;
    return {
      ...d, len, hgt, squash: 0,
      staticSegs: [
        seg(d.x - 0.6, y + 0.05, d.x, y - hgt, 'metal'),
        seg(d.x, y - hgt, d.x + len, y - hgt, 'trampoline'),
        seg(d.x + len, y - hgt, d.x + len + 0.6, y + 0.05, 'metal'),
      ],
      update(dt, L, bike, ctx) {
        this.squash = Math.max(0, this.squash - dt * 3);
        for (const w of bike.wheels) if (w.contact && w.surf === 'trampoline' && w.x > this.x && w.x < this.x + len) this.squash = 1;
      },
    };
  },
  spikes(d) {
    const len = d.len || 3;
    const segs = [];
    const n = Math.max(2, Math.round(len / 0.45));
    const base = d.y + 0.05;
    for (let i = 0; i < n; i++) {
      const x0 = d.x + (i / n) * len, x1 = d.x + ((i + 0.5) / n) * len, x2 = d.x + ((i + 1) / n) * len;
      segs.push(seg(x0, base, x1, base - 0.5, 'metal', { hazard: true }));
      segs.push(seg(x1, base - 0.5, x2, base, 'metal', { hazard: true }));
    }
    return { ...d, len, staticSegs: segs };
  },
  ceiling(d) {
    const len = d.len || 10, clear = d.h || 2.5;
    const top = d.y - clear;
    const pts = [];
    const n = Math.max(3, Math.round(len / 1.2));
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const x = d.x + u * len;
      const wob = (i === 0 || i === n) ? -0.6 : Math.sin(i * 2.3 + d.x) * 0.12;
      pts.push([x, top + wob]);
    }
    const segs = [];
    for (let i = 0; i < pts.length - 1; i++) segs.push(seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 'stone'));
    // Massiver Fels nach oben: Vorder-/Rückwand und steiles Dach, damit niemand darauf landet
    const roof = top - 5.5;
    const x0 = pts[0][0], x1 = pts[pts.length - 1][0];
    segs.push(seg(x0, pts[0][1], x0 - 0.8, roof + 1.5, 'stone'));
    segs.push(seg(x0 - 0.8, roof + 1.5, (x0 + x1) / 2, roof, 'stone'));
    segs.push(seg((x0 + x1) / 2, roof, x1 + 0.8, roof + 1.5, 'stone'));
    segs.push(seg(x1 + 0.8, roof + 1.5, x1, pts[pts.length - 1][1], 'stone'));
    return { ...d, len, top, roof, pts, staticSegs: segs };
  },
  bridge(d) {
    // Hängebrücke aus Planken (statisch) – Planken leicht durchhängend
    const n = Math.max(4, Math.round((d.x2 - d.x) / 1.1));
    const planks = [];
    const segs = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      planks.push([d.x + (d.x2 - d.x) * u, d.y + (d.y2 - d.y) * u + Math.sin(Math.PI * u) * d.sag]);
    }
    for (let i = 0; i < n; i++) segs.push(seg(planks[i][0], planks[i][1], planks[i + 1][0], planks[i + 1][1], 'wood'));
    return { ...d, planks, staticSegs: segs };
  },
  crumble(d) {
    // Zerbröselnde Brücke / Boden: Teile fallen kurz nach Berührung herab
    const n = Math.max(4, Math.round((d.x2 - d.x) / 1.4));
    const pieces = [];
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 1) / n;
      const p = {
        x1: d.x + (d.x2 - d.x) * u0, x2: d.x + (d.x2 - d.x) * u1,
        y1: d.y + (d.y2 - d.y) * u0 + Math.sin(Math.PI * u0) * d.sag, y2: d.y + (d.y2 - d.y) * u1 + Math.sin(Math.PI * u1) * d.sag,
        state: 0, t: 0, dy: 0, vy: 0, rot: 0,
      };
      p.seg = seg(p.x1, p.y1, p.x2, p.y2, d.style === 'dirt' ? 'dirt' : 'wood', { onTouch: () => { if (p.state === 0) { p.state = 1; p.t = d.delay; } } });
      p.y1o = p.y1; p.y2o = p.y2;
      pieces.push(p);
    }
    const ent = {
      ...d, pieces, segs: pieces.map((p) => p.seg),
      update(dt, L, bike, ctx) {
        for (const p of pieces) {
          if (p.state === 1) {
            p.t -= dt;
            p.shake = Math.sin(L.time * 80) * 0.03;
            if (p.t <= 0) { p.state = 2; ctx.emit({ type: 'crumble', x: (p.x1 + p.x2) / 2, y: p.y1 }); }
          } else if (p.state === 2) {
            p.vy += 18 * dt; p.dy += p.vy * dt; p.rot += dt * (p.x1 % 2 > 1 ? 1.5 : -1.5);
            p.seg.vy = p.vy;
            if (p.dy > 0.6) p.seg.disabled = true;
          }
          p.seg.y1 = p.y1o + p.dy + (p.state === 1 ? p.shake : 0);
          p.seg.y2 = p.y2o + p.dy + (p.state === 1 ? p.shake : 0);
        }
      },
      reset() {
        for (const p of pieces) { p.state = 0; p.dy = 0; p.vy = 0; p.rot = 0; p.seg.disabled = false; p.seg.vy = 0; p.seg.y1 = p.y1o; p.seg.y2 = p.y2o; }
      },
    };
    return ent;
  },

  // ---------------- Bewegliche Elemente & Fallen
  platform(d) {
    const len = d.len || 5, th = 0.5;
    const baseX = d.x, baseY = -(d.secH0) - (d.dh || 0);
    const segs = [seg(0, 0, 0, 0, d.surf || 'wood'), seg(0, 0, 0, 0, 'stone'), seg(0, 0, 0, 0, 'stone'), seg(0, 0, 0, 0, 'stone')];
    const ent = {
      ...d, len, th, px: baseX, py: baseY, segs,
      place(t) {
        const T = d.period || 4, ph = d.phase || 0;
        const s = Math.sin((t / T) * TAU + ph);
        const ds = Math.cos((t / T) * TAU + ph) * (TAU / T);
        this.px = baseX + (d.mx || 0) * s;
        this.py = baseY + (d.my || 0) * s;
        const vx = (d.mx || 0) * ds, vy = (d.my || 0) * ds;
        const x1 = this.px, x2 = this.px + len, y1 = this.py, y2 = this.py + th;
        const set = (sg, a, b, c, e) => { sg.x1 = a; sg.y1 = b; sg.x2 = c; sg.y2 = e; sg.vx = vx; sg.vy = vy; };
        set(segs[0], x1, y1, x2, y1);
        set(segs[1], x2, y1, x2, y2);
        set(segs[2], x2, y2, x1, y2);
        set(segs[3], x1, y2, x1, y1);
      },
      update(dt, L) { this.place(L.time); },
    };
    ent.place(0);
    return ent;
  },
  piston(d) {
    // Zeitgesteuerte Steinsäule – Warnlicht, ausfahren, halten, einfahren.
    const w = d.w || 1.6, up = d.up || 2.3;
    const segs = [seg(0, 0, 0, 0, 'stone'), seg(0, 0, 0, 0, 'stone'), seg(0, 0, 0, 0, 'stone')];
    const ground = d.y + 0.05;
    const ent = {
      ...d, w, up, segs, ext: 0, warn: false, phaseT: 0,
      cycle: { down: d.down || 2.6, warn: 0.6, rise: 0.28, hold: d.hold || 1.0, lower: 0.5 },
      /** Ausfahrgrad (0..1) zu beliebiger Zeit inkl. Warnphase als 0.01 */
      extAt(time) {
        const c = this.cycle;
        const T = c.down + c.warn + c.rise + c.hold + c.lower;
        const t = ((time + (d.phase || 0) * T) % T + T) % T;
        if (t < c.down) return 0;
        if (t < c.down + c.warn) return 0.01;
        if (t < c.down + c.warn + c.rise) return (t - c.down - c.warn) / c.rise;
        if (t < T - c.lower) return 1;
        return 1 - (t - (T - c.lower)) / c.lower;
      },
      update(dt, L) {
        const c = this.cycle;
        const T = c.down + c.warn + c.rise + c.hold + c.lower;
        const t = ((L.time + (d.phase || 0) * T) % T + T) % T;
        let ext, vel = 0;
        this.warn = false;
        if (t < c.down) ext = 0;
        else if (t < c.down + c.warn) { ext = 0; this.warn = true; }
        else if (t < c.down + c.warn + c.rise) { ext = (t - c.down - c.warn) / c.rise; vel = -up / c.rise; }
        else if (t < c.down + c.warn + c.rise + c.hold) ext = 1;
        else { ext = 1 - (t - (T - c.lower)) / c.lower; vel = up / c.lower; }
        this.ext = ext;
        const top = ground - 0.02 - ext * up;
        const x1 = d.x, x2 = d.x + w;
        const set = (sg, a, b, cc, e) => { sg.x1 = a; sg.y1 = b; sg.x2 = cc; sg.y2 = e; sg.vy = vel; sg.disabled = ext < 0.05; };
        set(segs[0], x1, ground, x1, top);
        set(segs[1], x1, top, x2, top);
        set(segs[2], x2, top, x2, ground);
      },
    };
    return ent;
  },
  pendulum(d) {
    // Schwingender Baumstamm an Seilen. Tiefster Punkt auf Oberkörperhöhe,
    // in den Umkehrpunkten hoch über dem Fahrer → klare Durchfahrtsfenster.
    const rope = d.rope || 3.0;
    const clear = d.clear ?? 1.7;
    const pivotY = d.y - rope - clear;
    const T = d.period || 3.6, amp = d.amp || 1.45;
    return {
      ...d, rope, pivotX: d.x, pivotY, ang: 0, bx: d.x, by: d.y, cd: 0, T, amp, r: 0.4,
      /** Position zu einem beliebigen Zeitpunkt (für Vorhersage durch Bot/Anzeige) */
      at(t) {
        const ang = Math.sin((t / T) * TAU + (d.phase || 0)) * amp;
        return { ang, x: this.pivotX + Math.sin(ang) * rope, y: this.pivotY + Math.cos(ang) * rope };
      },
      update(dt, L, bike, ctx) {
        const p = this.at(L.time);
        this.ang = p.ang; this.bx = p.x; this.by = p.y;
        this.cd -= dt;
        if (this.cd <= 0 && riderHitUpper(bike, this.bx, this.by, this.r)) {
          this.cd = 1;
          ctx.emit({ type: 'crash', reason: 'pendulum', x: this.bx, y: this.by });
        }
      },
    };
  },
  fallingRocks(d) {
    // Ausgelöste Steinschläge: Schatten warnt, schnelle Fahrer kommen durch.
    const n = d.n || 3, spacing = d.sp || 2.6;
    const rocks = [];
    for (let i = 0; i < n; i++) {
      const rx = d.x + i * spacing;
      rocks.push({ x: rx, y0: 0, y: 0, vy: 0, r: d.r || 0.65, state: 0, ground: 0, delay: i * (d.stagger ?? 0.18), segs: null, rot: 0 });
    }
    const ent = {
      ...d, rocks, triggered: false, t: 0, segs: [],
      update(dt, L, bike, ctx) {
        if (!this.triggered && bike.c.x > d.x - (d.trigger || 16) && !bike.crashed) {
          this.triggered = true; this.t = 0;
          ctx.emit({ type: 'rumble', x: d.x, y: d.y });
          for (const r of rocks) { r.ground = L.track.rideY(r.x); r.y = r.ground - 15; r.vy = 0; r.state = 1; }
        }
        if (!this.triggered) return;
        this.t += dt;
        for (const r of rocks) {
          if (r.state === 1 && this.t > r.delay) {
            r.vy += 26 * dt; r.y += r.vy * dt; r.rot += dt * 4;
            if (riderHit(bike, r.x, r.y, r.r)) ctx.emit({ type: 'crash', reason: 'rock', x: r.x, y: r.y });
            if (r.y >= r.ground - r.r * 0.75) {
              r.y = r.ground - r.r * 0.75; r.state = 2;
              ctx.emit({ type: 'rockLand', x: r.x, y: r.ground });
              const s = r.r;
              r.segs = polySegs([[r.x - s, r.ground + 0.1], [r.x - s * 0.7, r.y - s * 0.5], [r.x + s * 0.3, r.y - s * 0.75], [r.x + s, r.y - s * 0.1], [r.x + s * 0.9, r.ground + 0.1]], 'stone');
              this.segs.push(...r.segs);
              L.refreshDynamic();
            }
          }
        }
      },
      reset(L) {
        this.triggered = false; this.segs.length = 0;
        for (const r of rocks) { r.state = 0; r.segs = null; }
        if (L) L.refreshDynamic();
      },
    };
    return ent;
  },

  // ---------------- Strecken-Logik
  checkpoint(d) {
    return {
      ...d, reached: false, flagT: 0,
      update(dt, L, bike, ctx) {
        if (this.reached) { this.flagT += dt; return; }
        if (bike.c.x > this.x && !bike.crashed) {
          this.reached = true;
          L.checkpointReached = true;
          ctx.emit({ type: 'checkpoint', x: this.x, y: this.y });
        }
      },
    };
  },
  finish(d) {
    return {
      ...d, done: false,
      update(dt, L, bike, ctx) {
        if (!this.done && bike.c.x > this.x && !bike.crashed) {
          this.done = true;
          ctx.emit({ type: 'finish', x: this.x, y: this.y });
        }
      },
    };
  },
  start(d) { return { ...d }; },
  sign(d) { return { ...d }; },
};

export function createEntity(desc) {
  const f = ENTITY_TYPES[desc.type];
  if (!f) throw new Error(`Unbekannter Entitätstyp: ${desc.type}`);
  const e = f(desc);
  e.type = desc.type;
  return e;
}

export { closestOnSegment };
