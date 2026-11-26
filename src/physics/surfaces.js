// Untergründe: Reibung (mu), Rollwiderstand (roll), Bremswirkung auf Geschwindigkeit (drag),
// offroad = profitiert vom Offroad-Faktor des Motorrads, bounce = Trampolin-Abprallgeschwindigkeit.
export const SURFACES = {
  grass: { mu: 1.0, roll: 0.25, drag: 0.0, offroad: false, color: '#5cb73a', particle: '#6cc644' },
  dirt: { mu: 1.02, roll: 0.3, drag: 0.02, offroad: true, color: '#8b5a2b', particle: '#a0703c' },
  mud: { mu: 0.62, roll: 1.6, drag: 0.9, offroad: true, color: '#5b3d24', particle: '#4a2f1a' },
  sand: { mu: 0.78, roll: 1.1, drag: 0.5, offroad: true, color: '#d8b56a', particle: '#e2c27f' },
  wood: { mu: 0.98, roll: 0.15, drag: 0.0, offroad: false, color: '#9a6a3a', particle: '#b5844f' },
  stone: { mu: 0.95, roll: 0.12, drag: 0.0, offroad: false, color: '#8a8f98', particle: '#a9aeb6' },
  metal: { mu: 0.85, roll: 0.1, drag: 0.0, offroad: false, color: '#9aa4ad', particle: '#ffd27a' },
  trampoline: { mu: 0.9, roll: 0.2, drag: 0.0, offroad: false, bounce: 15, color: '#ff4fa3', particle: '#ff8cc8' },
  boost: { mu: 1.05, roll: 0.05, drag: 0.0, offroad: false, color: '#34e7ff', particle: '#9ff6ff' },
};

export function surf(name) {
  return SURFACES[name] || SURFACES.grass;
}
