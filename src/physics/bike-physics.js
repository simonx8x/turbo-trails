/*
 * MOTORRAD-PHYSIK
 * ---------------------------------------------------------------
 * Modell: starres Fahrgestell (Position, Winkel, Linear-/Winkelgeschwindigkeit)
 * plus zwei eigenständig simulierte Räder (Punktmassen mit eigener Rotation).
 * Jedes Rad hängt an einem Federbein (Feder + Dämpfer entlang der Federachse),
 * quer zur Federachse hält eine Impuls-Bedingung das Rad in der Gabel.
 *
 * Gelöst wird mit Sequential Impulses (Box2D-Stil) bei 240 Hz:
 *  1. Kräfte: Schwerkraft, Federn, Motor, Bremse, Neigen, Luftwiderstand, Booster
 *  2. Iterativ: Gabel-Querbedingung, Federweg-Anschläge, Bodenkontakt (Normal + Reibung)
 *  3. Positionsintegration + Eindringkorrektur
 * Der Antrieb wirkt als Drehmoment aufs Hinterrad; Haftung entsteht über
 * Reibung am Kontaktpunkt. Die Gegenreaktion aufs Fahrgestell erzeugt
 * natürliche Wheelies, die Bremsreaktion Stoppies.
 *
 * Koordinaten: Meter, y nach unten, positiver Winkel = im Uhrzeigersinn (Nase runter).
 */
import { clamp, closestOnSegment, wrapAngle, TAU } from '../core/math.js';
import { surf } from './surfaces.js';

export const GRAVITY = 15.5;
export const PHYS_DT = 1 / 240;
const ITERATIONS = 8;

const BODY_POINTS = [
  { x: -0.78, y: -0.1, r: 0.16 },
  { x: -0.1, y: 0.16, r: 0.18 },
  { x: 0.6, y: -0.28, r: 0.15 },
];
export const HEAD_LOCAL = { x: -0.08, y: -1.02, r: 0.21 };

function torqueCurve(kind, ratio) {
  if (ratio < 0) return 1;
  if (ratio >= 1) return 0;
  switch (kind) {
    case 'peaky':
      return ratio < 0.3 ? 0.72 + ratio : 1.02 - Math.pow((ratio - 0.3) / 0.7, 1.7);
    case 'flat':
      return ratio < 0.85 ? 1 : (1 - ratio) / 0.15;
    default:
      return 1 - Math.pow(ratio, 1.6);
  }
}

export class BikeBody {
  constructor(params, abilities = {}) {
    this.p = params;
    this.ab = abilities;
    const p = params;
    this.M = p.mass;
    this.I = p.mass * 0.24;
    this.c = { x: 0, y: 0, vx: 0, vy: 0, a: 0, w: 0 };
    this.wheels = [0, 1].map((i) => {
      const rest = i === 0 ? p.rearWheel : p.frontWheel;
      const len = i === 0 ? p.rearLen : p.frontLen;
      const rake = i === 0 ? -4 : p.rake;
      const ax = Math.sin((rake * Math.PI) / 180), ay = Math.cos((rake * Math.PI) / 180);
      return {
        i, r: p.wheelR, m: p.wheelMass, I: 0.62 * p.wheelMass * p.wheelR * p.wheelR,
        lax: rest[0] - ax * len, lay: rest[1] - ay * len, // Federbein-Aufnahme (lokal)
        dx: ax, dy: ay, len,
        minLen: len - p.travel, maxLen: len + p.extend,
        x: 0, y: 0, vx: 0, vy: 0, spin: 0, w: 0,
        s: len, contact: false, nx: 0, ny: -1, surf: 'grass', contacts: [],
        jn: 0,
      };
    });
    this.input = { throttle: 0, brake: 0, lean: 0, boost: false };
    this.leanVis = 0; // sichtbare Fahrer-Neigung
    this.grounded = false;
    this.airTime = 0;
    this.airStartX = 0;
    this.rotAccum = 0;
    this.crashed = false;
    this.boostTimer = 0;
    this.boostPower = 0;
    this.nitro = 0;
    this.nitroCap = abilities.nitroCapacity || 1;
    this.nitroActive = false;
    this.zoneAccel = 0;
    this.gravityMul = 1;
    this.time = 0;
    this.maxImpact = 0;
    this.headPos = { x: 0, y: 0 };
  }

  /** Motorrad an Position (Schwerpunkt) mit Winkel & Geschwindigkeit setzen. */
  reset(x, y, angle = 0, speed = 0) {
    const c = this.c;
    c.x = x; c.y = y; c.a = angle; c.w = 0;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    c.vx = cos * speed; c.vy = sin * speed;
    for (const w of this.wheels) {
      const lx = w.lax + w.dx * w.len * 0.96, ly = w.lay + w.dy * w.len * 0.96;
      w.x = x + cos * lx - sin * ly;
      w.y = y + sin * lx + cos * ly;
      w.vx = c.vx; w.vy = c.vy;
      w.w = speed / w.r; w.contact = false; w.contacts.length = 0;
    }
    this.crashed = false;
    this.airTime = 0; this.rotAccum = 0;
    this.boostTimer = 0; this.nitroActive = false;
    this.grounded = false;
  }

  get speed() {
    return Math.hypot(this.c.vx, this.c.vy);
  }
  get forwardSpeed() {
    return this.c.vx * Math.cos(this.c.a) + this.c.vy * Math.sin(this.c.a);
  }

  localToWorld(lx, ly) {
    const c = this.c, cos = Math.cos(c.a), sin = Math.sin(c.a);
    return { x: c.x + cos * lx - sin * ly, y: c.y + sin * lx + cos * ly };
  }

  _impulseChassis(px, py, rx, ry) {
    const c = this.c;
    c.vx += px / this.M;
    c.vy += py / this.M;
    c.w += (rx * py - ry * px) / this.I;
  }

  _collide(w, world, out) {
    out.length = 0;
    const segs = world.query(w.x, w.y, w.r + 0.05);
    for (let k = 0; k < segs.length; k++) {
      const sg = segs[k];
      if (sg.disabled) continue;
      const q = closestOnSegment(w.x, w.y, sg.x1, sg.y1, sg.x2, sg.y2);
      let dx = w.x - q.x, dy = w.y - q.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= w.r * w.r) continue;
      let d = Math.sqrt(d2);
      let nx, ny;
      if (d < 1e-6) {
        const sx = sg.x2 - sg.x1, sy = sg.y2 - sg.y1, l = Math.hypot(sx, sy) || 1;
        nx = sy / l; ny = -sx / l; d = 0;
      } else { nx = dx / d; ny = dy / d; }
      const pen = w.r - d;
      // Doppelte Kontakte an Polygon-Ecken zusammenfassen
      let merged = false;
      for (const o of out) {
        if (o.nx * nx + o.ny * ny > 0.97) {
          if (pen > o.pen) { o.pen = pen; o.nx = nx; o.ny = ny; o.seg = sg; }
          merged = true; break;
        }
      }
      if (!merged && out.length < 3) out.push({ nx, ny, pen, seg: sg, jn: 0, jt: 0, vn0: 0, bounce: 0 });
    }
    return out;
  }

  step(dt, world, events) {
    const p = this.p, c = this.c, inp = this.crashed ? { throttle: 0, brake: 0, lean: 0, boost: false } : this.input;
    this.time += dt;
    const g = GRAVITY * p.gravityScale * this.gravityMul;
    const cos = Math.cos(c.a), sin = Math.sin(c.a);

    // --- Schwerkraft & Luftwiderstand
    c.vy += g * dt;
    const sp = Math.hypot(c.vx, c.vy);
    const totalM = this.M + 2 * p.wheelMass;
    const dragA = (p.drag * sp) / totalM;
    c.vx -= c.vx * dragA * dt; c.vy -= c.vy * dragA * dt;
    for (const w of this.wheels) {
      w.vy += g * dt;
      w.vx -= w.vx * dragA * dt; w.vy -= w.vy * dragA * dt;
    }

    // --- Federbeine (Feder + Dämpfer)
    for (const w of this.wheels) {
      const rAx = cos * w.lax - sin * w.lay, rAy = sin * w.lax + cos * w.lay;
      w.rAx = rAx; w.rAy = rAy;
      w.axx = cos * w.dx - sin * w.dy; w.axy = sin * w.dx + cos * w.dy;
      w.pex = -w.axy; w.pey = w.axx; // senkrecht zur Federachse
      const ddx = w.x - (c.x + rAx), ddy = w.y - (c.y + rAy);
      w.s = ddx * w.axx + ddy * w.axy;
      w.lat = ddx * w.pex + ddy * w.pey;
      const vAx = c.vx - c.w * rAy, vAy = c.vy + c.w * rAx;
      const sv = (w.vx - vAx) * w.axx + (w.vy - vAy) * w.axy;
      let F = p.springK * (w.len - w.s) - p.damping * sv;
      if (sv > 0 && w.s < w.len) F += p.springK * (w.len - w.s) * p.rebound;
      const J = F * dt;
      w.vx += (J * w.axx) / w.m; w.vy += (J * w.axy) / w.m;
      this._impulseChassis(-J * w.axx, -J * w.axy, rAx, rAy);
    }

    // --- Motor
    const rear = this.wheels[0], front = this.wheels[1];
    const wheelSpeed = rear.w * rear.r;
    if (inp.throttle > 0) {
      let tq = p.torque * inp.throttle * torqueCurve(p.torqueCurve, wheelSpeed / p.maxSpeed);
      if (this.ab.pedalAssist && Math.abs(c.vx) < 7) tq *= 1.35;
      if (tq > 0) {
        rear.w += (tq / rear.I) * dt;
        c.w -= ((tq * p.reaction) / this.I) * dt;
      }
    }
    // --- Bremse (vorn 60 %, hinten 40 %) mit Reaktionsmoment aufs Fahrgestell
    if (inp.brake > 0) {
      const fwd = this.forwardSpeed;
      if (fwd < 0.8 && this.grounded && !inp.hold) {
        // Rückwärts rangieren bei Stillstand
        const tq = p.torque * 0.35 * inp.brake;
        if (rear.w * rear.r > -4) rear.w -= (tq / rear.I) * dt;
      } else {
        for (const w of this.wheels) {
          const share = w === front ? 0.6 : 0.4;
          const dw = ((p.brake * share * inp.brake) / w.I) * dt;
          const before = w.w;
          if (Math.abs(w.w) <= dw) w.w = 0; else w.w -= Math.sign(w.w) * dw;
          const removed = (before - w.w) * w.I;
          c.w += (removed * 0.55) / this.I;
        }
      }
    }

    // --- Neigen
    const lean = inp.lean;
    this.leanVis += (lean - this.leanVis) * Math.min(1, dt * 10);
    if (lean !== 0) {
      const ctrl = this.grounded ? p.airControl * p.groundControl : p.airControl;
      if (Math.sign(c.w) !== Math.sign(lean) || Math.abs(c.w) < p.maxSpin) c.w += lean * ctrl * dt;
    }
    if (!this.grounded) {
      c.w *= 1 - 0.35 * dt;
      if (p.stability > 0 && lean === 0) c.w -= wrapAngle(c.a) * p.stability * 5 * dt;
    } else if (p.instability > 0 && sp > 3) {
      c.w += Math.sin(this.time * 7.3) * Math.sin(this.time * 2.7 + 1) * p.instability * 1.6 * dt;
    }

    // --- Booster / Nitro / Geschwindigkeitszonen
    let push = 0;
    if (this.boostTimer > 0) { this.boostTimer -= dt; push += this.boostPower; }
    this.nitroActive = false;
    if (inp.boost && this.nitro > 0) {
      this.nitro = Math.max(0, this.nitro - dt * 0.42);
      push += 17; this.nitroActive = true;
    }
    if (this.ab.nitroRegen) this.nitro = Math.min(this.nitroCap, this.nitro + this.ab.nitroRegen * dt);
    push += this.zoneAccel;
    if (push > 0 && this.forwardSpeed < p.maxSpeed * 1.45) {
      const dv = push * dt;
      c.vx += cos * dv; c.vy += sin * dv;
      for (const w of this.wheels) { w.vx += cos * dv; w.vy += sin * dv; if (w.contact) w.w += dv / w.r; }
    }

    // --- Kontakte erkennen
    for (const w of this.wheels) this._collide(w, world, w.contacts);
    const bodyContacts = this._bodyContacts(world, events);

    for (const w of this.wheels) {
      for (const ct of w.contacts) {
        const sg = ct.seg;
        const vn = (w.vx - (sg.vx || 0)) * ct.nx + (w.vy - (sg.vy || 0)) * ct.ny;
        ct.vn0 = vn;
        const sf = surf(sg.surf);
        ct.mu = sf.mu * p.grip * (sf.offroad ? p.offroad : 1);
        ct.bounce = sf.bounce && vn < -1 ? Math.max(-vn * 0.85, sf.bounce) : 0;
        if (ct.bounce) events.push({ type: 'bounce', x: w.x, y: w.y });
        if (sg.hazard && !this.crashed) events.push({ type: 'crash', reason: 'hazard', x: w.x, y: w.y });
        if (sg.onTouch) sg.onTouch(sg, this, w);
      }
    }

    // --- Iterativer Bedingungs-Löser
    for (let it = 0; it < ITERATIONS; it++) {
      for (const w of this.wheels) {
        const rAx = w.rAx, rAy = w.rAy;
        // Querbedingung (Rad in der Gabel halten)
        {
          const nx = w.pex, ny = w.pey;
          const rn = rAx * ny - rAy * nx;
          const k = 1 / w.m + 1 / this.M + (rn * rn) / this.I;
          const vAx = c.vx - c.w * rAy, vAy = c.vy + c.w * rAx;
          const cd = (w.vx - vAx) * nx + (w.vy - vAy) * ny;
          const lam = -(cd + (0.25 * w.lat) / dt) / k;
          w.vx += (lam * nx) / w.m; w.vy += (lam * ny) / w.m;
          this._impulseChassis(-lam * nx, -lam * ny, rAx, rAy);
        }
        // Federweg-Anschläge
        if (w.s < w.minLen || w.s > w.maxLen) {
          const nx = w.axx, ny = w.axy;
          const rn = rAx * ny - rAy * nx;
          const k = 1 / w.m + 1 / this.M + (rn * rn) / this.I;
          const vAx = c.vx - c.w * rAy, vAy = c.vy + c.w * rAx;
          const cd = (w.vx - vAx) * nx + (w.vy - vAy) * ny;
          let lam;
          if (w.s < w.minLen) {
            lam = -(cd - (0.3 * (w.minLen - w.s)) / dt) / k;
            if (lam < 0) lam = 0;
            if (it === 0 && cd < -4) this.maxImpact = Math.max(this.maxImpact, -cd);
          } else {
            lam = -(cd + (0.3 * (w.s - w.maxLen)) / dt) / k;
            if (lam > 0) lam = 0;
          }
          w.vx += (lam * nx) / w.m; w.vy += (lam * ny) / w.m;
          this._impulseChassis(-lam * nx, -lam * ny, rAx, rAy);
        }
        // Bodenkontakt
        for (const ct of w.contacts) {
          const sg = ct.seg, svx = sg.vx || 0, svy = sg.vy || 0;
          const nx = ct.nx, ny = ct.ny;
          const vn = (w.vx - svx) * nx + (w.vy - svy) * ny;
          let lam = -(vn - ct.bounce) * w.m;
          const old = ct.jn;
          ct.jn = Math.max(0, old + lam);
          lam = ct.jn - old;
          w.vx += (lam * nx) / w.m; w.vy += (lam * ny) / w.m;
          // Reibung inkl. Raddrehung
          const tx = -ny, ty = nx;
          const rcx = -nx * w.r, rcy = -ny * w.r;
          const vcx = w.vx - w.w * rcy - svx, vcy = w.vy + w.w * rcx - svy;
          const vt = vcx * tx + vcy * ty;
          const rt = rcx * ty - rcy * tx;
          const kt = 1 / w.m + (rt * rt) / w.I;
          let lt = -vt / kt;
          const maxF = ct.mu * ct.jn;
          const oldt = ct.jt;
          ct.jt = clamp(oldt + lt, -maxF, maxF);
          lt = ct.jt - oldt;
          w.vx += (lt * tx) / w.m; w.vy += (lt * ty) / w.m;
          w.w += (rt * lt) / w.I;
        }
      }
      // Rahmen-Kontakte (verhindern Durchsacken, Rutschen bei Sturz)
      for (const bc of bodyContacts) {
        const nx = bc.nx, ny = bc.ny, rx = bc.rx, ry = bc.ry;
        const rn = rx * ny - ry * nx;
        const k = 1 / this.M + (rn * rn) / this.I;
        const vpx = c.vx - c.w * ry - (bc.seg.vx || 0), vpy = c.vy + c.w * rx - (bc.seg.vy || 0);
        const vn = vpx * nx + vpy * ny;
        let lam = -vn / k;
        const old = bc.jn; bc.jn = Math.max(0, old + lam); lam = bc.jn - old;
        this._impulseChassis(lam * nx, lam * ny, rx, ry);
        const tx = -ny, ty = nx;
        const vt = (c.vx - c.w * ry) * tx + (c.vy + c.w * rx) * ty;
        const rt = rx * ty - ry * tx;
        const kt = 1 / this.M + (rt * rt) / this.I;
        let lt = -vt / kt;
        const oldt = bc.jt; bc.jt = clamp(oldt + lt, -0.5 * bc.jn, 0.5 * bc.jn); lt = bc.jt - oldt;
        this._impulseChassis(lt * tx, lt * ty, rx, ry);
      }
    }

    // --- Rollwiderstand / Untergrund
    let anyContact = false;
    for (const w of this.wheels) {
      w.contact = w.contacts.length > 0;
      w.jn = 0;
      if (w.contact) {
        anyContact = true;
        const ct = w.contacts[0];
        const sf = surf(ct.seg.surf);
        w.surf = ct.seg.surf; w.nx = ct.nx; w.ny = ct.ny;
        for (const k of w.contacts) w.jn += k.jn;
        const off = sf.offroad ? 1 / Math.max(0.5, p.offroad) : 1;
        w.w *= 1 - Math.min(0.5, sf.roll * 0.02 * off * dt * 60);
        if (sf.drag > 0) {
          const f = Math.min(0.5, sf.drag * off * dt);
          w.vx -= w.vx * f * 0.35; c.vx -= c.vx * f * 0.35 * (w.m / this.M) * 2;
        }
      }
    }

    // --- Integration
    c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.w * dt;
    for (const w of this.wheels) {
      w.x += w.vx * dt; w.y += w.vy * dt; w.spin += w.w * dt;
      if (!w.contact) w.w *= 1 - 0.15 * dt;
    }
    // Eindringkorrektur für Räder
    for (const w of this.wheels) {
      const cts = this._collide(w, world, this._tmp || (this._tmp = []));
      for (const ct of cts) {
        const corr = Math.max(0, ct.pen - 0.004);
        w.x += ct.nx * corr; w.y += ct.ny * corr;
      }
      const gy = world.groundY ? world.groundY(w.x) : Infinity;
      if (w.y > gy + 0.25) { w.y = gy - w.r; if (w.vy > 0) w.vy = 0; }
    }
    // Rahmen-Eindringkorrektur
    for (const bc of bodyContacts) {
      const corr = Math.max(0, bc.pen - 0.01) * 0.6;
      c.x += bc.nx * corr; c.y += bc.ny * corr;
    }

    // --- Luft / Landung / Saltos
    const wasGrounded = this.grounded;
    this.grounded = anyContact;
    if (!anyContact) {
      if (wasGrounded) { this.airStartX = c.x; this.rotAccum = 0; this.airTime = 0; }
      this.airTime += dt;
      this.rotAccum += c.w * dt;
    } else if (!wasGrounded) {
      const flips = Math.floor((Math.abs(this.rotAccum) + 0.6) / TAU);
      events.push({
        type: 'land', airTime: this.airTime, dist: c.x - this.airStartX,
        flips, dir: Math.sign(this.rotAccum), impact: this.maxImpact,
      });
      this.airTime = 0; this.rotAccum = 0;
    }
    this.maxImpact *= 0.9;
  }

  _bodyContacts(world, events) {
    const c = this.c, cos = Math.cos(c.a), sin = Math.sin(c.a);
    const res = this._bc || (this._bc = []);
    res.length = 0;
    const pts = BODY_POINTS;
    const upx = sin, upy = -cos;
    for (let i = 0; i <= pts.length; i++) {
      const isHead = i === pts.length;
      const lp = isHead ? { x: HEAD_LOCAL.x + this.leanVis * 0.22, y: HEAD_LOCAL.y + Math.abs(this.leanVis) * 0.08, r: HEAD_LOCAL.r } : pts[i];
      const rx = cos * lp.x - sin * lp.y, ry = sin * lp.x + cos * lp.y;
      const px = c.x + rx, py = c.y + ry;
      if (isHead) { this.headPos.x = px; this.headPos.y = py; }
      if (isHead && this.crashed) continue;
      const segs = world.query(px, py, lp.r + 0.05);
      for (const sg of segs) {
        if (sg.disabled) continue;
        const q = closestOnSegment(px, py, sg.x1, sg.y1, sg.x2, sg.y2);
        const dx = px - q.x, dy = py - q.y;
        const d = Math.hypot(dx, dy);
        if (d >= lp.r || d < 1e-6) continue;
        const nx = dx / d, ny = dy / d;
        if (!this.crashed) {
          const vn = (c.vx - c.w * ry) * nx + (c.vy + c.w * rx) * ny;
          const belly = i === 1; // Unterboden darf aufsetzen
          if (isHead) events.push({ type: 'crash', reason: 'head', x: px, y: py });
          else if (sg.hazard) events.push({ type: 'crash', reason: 'hazard', x: px, y: py });
          else if (!belly && upx * nx + upy * ny < -0.25) events.push({ type: 'crash', reason: 'flip', x: px, y: py });
          else if (vn < -this.p.crashTolerance * (belly ? 1.4 : 1)) events.push({ type: 'crash', reason: 'impact', x: px, y: py });
        }
        if (!isHead) res.push({ nx, ny, rx, ry, pen: lp.r - d, seg: sg, jn: 0, jt: 0 });
        break;
      }
    }
    return res;
  }

  /** Zustand für Netzwerk-Übertragung (kompakt). */
  snapshot() {
    const c = this.c, [r, f] = this.wheels;
    const q = (v) => Math.round(v * 1000) / 1000;
    return [q(c.x), q(c.y), q(c.a), q(r.x), q(r.y), q(f.x), q(f.y), q(r.spin % TAU), q(f.spin % TAU), q(c.vx), q(c.vy), q(this.leanVis)];
  }
}
