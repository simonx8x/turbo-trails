/*
 * AUTOPILOT – einfacher Fahr-Bot.
 * Verwendet für: Menü-Hintergrund (Demo-Fahrt) und Headless-Tests der Strecken
 * (Durchfahrzeit, Fahrbarkeit). Im Online-Modus wird er NICHT als Gegner benutzt.
 */
import { clamp, wrapAngle } from '../core/math.js';

export function autopilot(session, opts = {}) {
  const b = session.bike, c = b.c, tr = session.track;
  const sp = Math.max(4, b.speed);
  let target;
  if (b.grounded) {
    const ax = c.x + 1.2;
    target = Math.atan2(tr.rideY(ax + 1.2) - tr.rideY(ax - 1.2), 2.4);
  } else {
    // Landepunkt grob vorhersagen
    const lx = c.x + c.vx * clamp(0.25 + b.airTime * 0.3, 0.2, 0.7);
    target = Math.atan2(tr.rideY(lx + 1.5) - tr.rideY(lx - 1.5), 3);
  }
  const err = wrapAngle(target - c.a);
  let lean = clamp(err * (b.grounded ? 2.2 : 3.2) - c.w * (b.grounded ? 0.35 : 0.55), -1, 1);
  if (Math.abs(lean) < 0.08) lean = 0;
  let throttle = 1;
  // Wheelie-Schutz
  if (b.grounded && !b.wheels[1].contact && err > 0.25) { throttle = 0.4; lean = 1; }
  // Vorsicht bei Kolben, die gerade hoch sind
  let brake = 0;
  if (opts.smart) {
    // nur die nächste Säule vor dem Bot betrachten
    let nextPiston = null;
    for (const e of session.level.entities) {
      if (e.type === 'piston' && e.x - c.x > 1.5 && (!nextPiston || e.x < nextPiston.x)) nextPiston = e;
    }
    for (const e of session.level.entities) {
      if (e.type === 'piston') {
        if (e !== nextPiston) continue;
        const d = e.x - c.x;
        if (d > 1.5 && d < 40) {
          const now = session.level.time;
          const ta = d / Math.max(sp, 12);
          let blocked = false;
          for (let k = -2; k <= 4; k++) if (e.extAt(now + ta + k * 0.08) > 0.005) blocked = true;
          if (blocked) { throttle = 0; brake = d < sp * 0.9 ? 1 : 0.3; }
        }
      } else if (e.type === 'pendulum') {
        const d = e.x - c.x;
        if (d > -3 && d < 26) {
          // Fahrt mit konstanter Geschwindigkeit vorausberechnen und Kollision mit dem Stamm prüfen
          const hits = (v) => {
            const now = session.level.time;
            for (let t = 0; t < (d + 6) / v; t += 0.04) {
              const bx = c.x + v * t;
              const p = e.at(now + t);
              if (tr.rideY(p.x) - p.y < 2.6 && Math.abs(p.x - bx) < 1.5) return true;
            }
            return false;
          };
          if (hits(sp)) {
            if (!hits(sp + 4)) throttle = 1;
            else if (d > 3) { throttle = 0; brake = d < 10 ? 0.9 : 0.3; }
          }
        }
      }
    }
  }
  const boost = opts.useNitro !== false && b.nitro > 0.2 && b.grounded && Math.abs(err) < 0.15;
  return { throttle, brake, lean, boost };
}
