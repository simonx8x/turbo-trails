// Vehicle Database: Zugriff auf Motorrad-Konfigurationen, Anzeige-Werte und Online-Balancing.
import { BIKES, DEFAULT_BIKE_ID } from './bikes.js';
import { clamp } from '../core/math.js';

const byId = new Map(BIKES.map((b) => [b.id, b]));

export function getBike(id) {
  return byId.get(id) || byId.get(DEFAULT_BIKE_ID);
}
export function allBikes() {
  return BIKES;
}
export function bikeExists(id) {
  return byId.has(id);
}

const map10 = (v, a, b) => Math.round(clamp((v - a) / (b - a), 0, 1) * 9 + 1);

/** Werte 1–10 für Garage-Balken – automatisch aus der Physik abgeleitet. */
export function displayStats(bike) {
  const p = bike.physics;
  const accel = p.torque / p.wheelR / (p.mass + 2 * p.wheelMass); // m/s²
  const jump = p.airControl * 0.55 + p.travel * 12 + p.rebound * 6 + (1 - p.gravityScale) * 18;
  const handling = p.grip * 4 + p.groundControl * 4 + p.stability * 3 + (p.offroad - 1) * 3 - p.instability * 2;
  return {
    speed: map10(p.maxSpeed, 15, 36),
    accel: map10(accel, 1.8, 9),
    weight: map10(p.mass, 100, 265),
    jump: map10(jump, 7, 16),
    handling: map10(handling, 6, 10),
    // tatsächlich erreichbare Spitze auf ebener Strecke (Luftwiderstand/Drehmomentkurve, per Test gemessen ≈ 87 %)
    kmh: Math.round(p.maxSpeed * GAME_PACE.speed * 3.6 * 0.87),
    kg: Math.round(p.mass),
  };
}

/*
 * ONLINE-BALANCING
 * Damit stärkere Motorräder nicht automatisch gewinnen, werden die
 * Leistungswerte im Online-Modus zu 65 % an einen Referenzwert angenähert.
 * Das Fahrgefühl (Federung, Luftkontrolle, Gewicht) bleibt erhalten,
 * aber der rohe Leistungsunterschied schrumpft deutlich. Spezialfähigkeiten
 * (Magnet, Nitro-Regeneration, Wiedergeburt) sind online deaktiviert.
 */
export const ONLINE_BALANCE = { blend: 0.88, refSpeed: 27, refAccel: 6.2, refDrag: 0.34 };

/*
 * GLOBALES SPIELTEMPO – ein Regler für das ganze Spiel.
 * Wird auf alle Motorräder angewendet (solo und online), damit das Verhältnis
 * zwischen den Motorrädern erhalten bleibt.
 */
export const GAME_PACE = { speed: 1.25, accel: 1.4, spin: 1.2, drag: 0.8 };

function applyPace(src) {
  const p = { ...src };
  p.maxSpeed *= GAME_PACE.speed;
  p.torque *= GAME_PACE.accel;
  p.reaction /= GAME_PACE.accel; // Wheelie-Neigung bleibt trotz mehr Drehmoment gleich
  p.brake *= GAME_PACE.accel;
  p.airControl *= GAME_PACE.spin;
  p.maxSpin *= GAME_PACE.spin;
  p.drag *= GAME_PACE.drag;
  return p;
}

export function physicsFor(bike, mode = 'solo') {
  const p = applyPace(bike.physics);
  if (mode !== 'online') return p;
  const B = ONLINE_BALANCE, b = B.blend;
  const refSpeed = B.refSpeed * GAME_PACE.speed, refAccel = B.refAccel * GAME_PACE.accel;
  p.maxSpeed = p.maxSpeed + (refSpeed - p.maxSpeed) * b;
  const accel = p.torque / p.wheelR / (p.mass + 2 * p.wheelMass);
  const target = accel + (refAccel - accel) * b;
  p.torque = target * p.wheelR * (p.mass + 2 * p.wheelMass);
  // Luftwiderstand relativ zur Masse angleichen (sonst gewinnen schwere Bikes)
  const totalM = p.mass + 2 * p.wheelMass;
  const refDrag = B.refDrag * GAME_PACE.drag * (totalM / 216);
  p.drag = p.drag + (refDrag - p.drag) * b;
  p.gravityScale = p.gravityScale + (1 - p.gravityScale) * 0.6;
  p.torqueCurve = 'linear';
  p.instability *= 0.5;
  return p;
}

export function abilitiesFor(bike, mode = 'solo') {
  if (mode === 'online') return {};
  return { ...bike.abilities };
}
