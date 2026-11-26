// Grundlegende Physik-Tests: Ruhelage, Federung, Beschleunigung, Sprung, Landung, Bike-Unterschiede.
import { buildTrack } from '../src/level/track-builder.js';
import { RaceSession } from '../src/core/race.js';
import { allBikes, getBike } from '../src/vehicles/vehicle-db.js';

let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✔' : '  ✘'} ${msg}`); if (!cond) fails++; };

const flat = buildTrack({ id: 'test-flat', sections: [{ t: 'flat', len: 600, items: [{ type: 'checkpoint', at: 300 }] }] });
const jump = buildTrack({ id: 'test-jump', sections: [{ t: 'flat', len: 60 }, { t: 'kicker', len: 12, rise: 2.5 }, { t: 'table', len: 14 }, { t: 'landing', len: 20, drop: 2.5 }, { t: 'flat', len: 200, items: [{ type: 'checkpoint', at: 50 }] }] });

console.log('Physik: Ruhelage');
for (const def of allBikes()) {
  const s = new RaceSession({ track: flat, bike: def });
  s.start();
  for (let i = 0; i < 180; i++) s.update(1 / 60, { throttle: 0, brake: 0, lean: 0, boost: false });
  const b = s.bike;
  const comp = b.wheels.map((w) => (w.len - w.s).toFixed(3));
  ok(!b.crashed && Math.abs(b.c.a) < 0.08 && b.wheels.every((w) => w.contact) && b.speed < 0.3,
    `${def.id.padEnd(10)} steht stabil (Winkel ${b.c.a.toFixed(3)}, Einfederung ${comp.join('/')}, v=${b.speed.toFixed(2)})`);
}

console.log('Physik: Beschleunigung & Höchstgeschwindigkeit (flach, Vollgas 20 s)');
const results = [];
for (const def of allBikes()) {
  const s = new RaceSession({ track: flat, bike: def });
  s.start();
  let t100 = null; let maxW = 0;
  for (let i = 0; i < 60 * 20; i++) {
    s.update(1 / 60, { throttle: 1, brake: 0, lean: 0, boost: false });
    if (t100 == null && s.bike.speed > 50 / 3.6) t100 = s.time;
    maxW = Math.max(maxW, Math.abs(s.bike.c.a));
  }
  results.push({ id: def.id, v: s.bike.speed, t50: t100, crashed: s.crashes, maxA: maxW });
  ok(s.crashes === 0, `${def.id.padEnd(10)} vmax ${(s.bike.speed * 3.6).toFixed(0)} km/h (Ziel ${(def.physics.maxSpeed * 3.6).toFixed(0)}), 0→50 in ${t100?.toFixed(2)} s, max. Neigung ${maxW.toFixed(2)} rad, Stürze ${s.crashes}`);
}
const vs = results.map((r) => r.v);
ok(Math.max(...vs) - Math.min(...vs) > 8, 'Motorräder unterscheiden sich deutlich in der Geschwindigkeit');

console.log('Physik: Sprung & Landung');
for (const id of ['rusty', 'standard', 'motocross', 'ninja', 'mofa']) {
  const s = new RaceSession({ track: jump, bike: getBike(id) });
  s.start();
  let lands = []; s.on((e) => { if (e.type === 'land' && e.airTime > 0.3) lands.push(e); });
  let maxAir = 0;
  for (let i = 0; i < 60 * 12; i++) {
    const b = s.bike;
    // gute Landung: Winkel an Gelände anpassen
    const lean = b.grounded ? 0 : Math.max(-1, Math.min(1, (0.15 - b.c.a) * 3 - b.c.w * 0.5));
    s.update(1 / 60, { throttle: 1, brake: 0, lean, boost: false });
    maxAir = Math.max(maxAir, s.bike.airTime);
  }
  ok(lands.length >= 1 && s.crashes === 0, `${id.padEnd(10)} springt (${lands.length} Landungen, max. Flugzeit ${maxAir.toFixed(2)} s, weitester ${lands.reduce((m, l) => Math.max(m, l.dist), 0).toFixed(1)} m), Stürze ${s.crashes}`);
}

console.log('Physik: Sturz bei Überkopf-Landung');
{
  const s = new RaceSession({ track: flat, bike: getBike('standard') });
  s.start();
  s.bike.reset(20, -4, Math.PI, 0);
  let crashed = false; s.on((e) => { if (e.type === 'crash') crashed = true; });
  for (let i = 0; i < 120; i++) s.update(1 / 60, { throttle: 0, brake: 0, lean: 0, boost: false });
  ok(crashed, 'Überkopf-Landung führt zum Sturz');
  for (let i = 0; i < 120; i++) s.update(1 / 60, { throttle: 0, brake: 0, lean: 0, boost: false });
  ok(!s.bike.crashed && s.crashes === 1, 'Respawn nach Sturz');
}

if (fails) { console.log(`\n${fails} Physik-Test(s) fehlgeschlagen`); process.exitCode = 1; } else console.log('\nAlle Physik-Tests bestanden');
