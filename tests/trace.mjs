// Debug-Werkzeug: node tests/trace.mjs <trackId> <bikeId> <xVon> <xBis>
import { loadTrack } from '../src/world/worlds.js';
import { RaceSession } from '../src/core/race.js';
import { autopilot } from '../src/ai/autopilot.js';
import { getBike } from '../src/vehicles/vehicle-db.js';

const [trackId = 'gl-2', bikeId = 'standard', x0 = '70', x1 = '100'] = process.argv.slice(2);
const { track } = loadTrack(trackId);
const s = new RaceSession({ track, bike: getBike(bikeId) });
s.start();
s.on((e) => { if (['crash', 'land', 'boost', 'jumpPad'].includes(e.type)) console.log(`   EVENT ${e.type} ${e.reason || ''} ${e.airTime ? 'air ' + e.airTime.toFixed(2) : ''} x=${s.bike.c.x.toFixed(1)}`); });
let t = 0, lastPrint = -1;
while (t < 120 && !s.finished) {
  const inp = autopilot(s, { smart: true });
  s.update(1 / 60, inp);
  t += 1 / 60;
  const b = s.bike, c = b.c;
  if (c.x >= +x0 && c.x <= +x1 && t - lastPrint > 0.05) {
    lastPrint = t;
    console.log(`t=${t.toFixed(2)} x=${c.x.toFixed(2)} y=${c.y.toFixed(2)} gy=${track.rideY(c.x).toFixed(2)} a=${c.a.toFixed(2)} w=${c.w.toFixed(2)} v=${b.speed.toFixed(1)} grd=${b.wheels.map((w) => (w.contact ? 1 : 0)).join('')} s=${b.wheels.map((w) => w.s.toFixed(2)).join('/')} in=${inp.throttle.toFixed(1)},${inp.brake.toFixed(1)},${inp.lean.toFixed(2)} ${b.crashed ? 'CRASHED' : ''}`);
  }
  if (c.x > +x1 + 5 && !b.crashed) break;
}
