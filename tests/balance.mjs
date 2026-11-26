// Balancing-Analyse: Bot-Zeiten aller Motorräder (solo oder online) – node tests/balance.mjs [online] [tracks]
import { loadTrack } from '../src/world/worlds.js';
import { RaceSession } from '../src/core/race.js';
import { autopilot } from '../src/ai/autopilot.js';
import { allBikes } from '../src/vehicles/vehicle-db.js';

const mode = process.argv[2] === 'online' ? 'online' : 'solo';
const tracks = (process.argv[3] || 'gl-1,gl-2,gl-3,gl-4').split(',');
const rows = [];
for (const b of allBikes()) {
  const row = { bike: b.id };
  for (const id of tracks) {
    const { track } = loadTrack(id);
    const s = new RaceSession({ track, bike: b, mode });
    s.start();
    let t = 0, stuck = 0, lastX = 0;
    while (!s.finished && t < 200) {
      s.update(1 / 60, autopilot(s, { smart: true, useNitro: false }));
      t += 1 / 60;
      if (Math.abs(s.bike.c.x - lastX) < 0.5) stuck += 1 / 60; else { stuck = 0; lastX = s.bike.c.x; }
      if (stuck > 6 && !s.bike.crashed) { s.respawn(true); stuck = 0; }
    }
    row[id] = s.finished ? `${s.finishTime.toFixed(1)}${s.crashes ? '/' + s.crashes : ''}` : 'DNF';
  }
  rows.push(row);
}
console.log(`Modus: ${mode}  (Zeit/Stürze)`);
console.table(rows);
