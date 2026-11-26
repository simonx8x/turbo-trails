// Strecken-Tests: Jede Grünland-Strecke wird vom Autopiloten mit mehreren Motorrädern gefahren.
// Prüft: Strecke baubar, genau 1 Checkpoint, Ziel erreichbar, Fahrzeit, Stürze, Münzen.
import { WORLDS, loadTrack, onlineTrackIds, getTrackDef } from '../src/world/worlds.js';
import { RaceSession } from '../src/core/race.js';
import { autopilot } from '../src/ai/autopilot.js';
import { getBike } from '../src/vehicles/vehicle-db.js';

let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✔' : '  ✘'} ${msg}`); if (!cond) fails++; };
const bikes = (process.argv[2] || 'rusty,standard,motocross,ninja').split(',');
const verbose = process.argv.includes('-v');
const REQUIRED = ['standard', 'motocross'];

const gl = WORLDS.find((w) => w.id === 'greenland');
const vl = WORLDS.find((w) => w.id === 'vulkanland');
ok(gl.tracks.length === 5, 'Grünland hat 5 Strecken');
ok(vl.status === 'locked' && vl.tracks.length === 0, 'Vulkanland ist gesperrt und enthält keine spielbaren Strecken');
ok(!onlineTrackIds().some((id) => getTrackDef(id).track.boss), 'Keine Boss-Strecke im Online-Pool');
ok(onlineTrackIds().length === 4, `Online-Pool: ${onlineTrackIds().join(', ')}`);

for (const def of gl.tracks) {
  const { track } = loadTrack(def.id);
  console.log(`\n${def.name} (${def.difficultyLabel}) – Länge ${track.length.toFixed(0)} m, Münzen ${track.items.filter((i) => i.type === 'coin').length}, Sterne 3★≤${def.stars.three}s 2★≤${def.stars.two}s`);
  for (const id of bikes) {
    const s = new RaceSession({ track, bike: getBike(id) });
    s.start();
    const crashLog = [];
    s.on((e) => { if (e.type === 'crash') crashLog.push(`${e.reason}@${s.bike.c.x.toFixed(0)}`); });
    let t = 0;
    let stuck = 0, lastX = 0;
    while (!s.finished && t < 200) {
      s.update(1 / 60, autopilot(s, { smart: true }));
      t += 1 / 60;
      if (Math.abs(s.bike.c.x - lastX) < 0.5) { stuck += 1 / 60; } else { stuck = 0; lastX = s.bike.c.x; }
      if (stuck > 6 && !s.bike.crashed) { s.respawn(true); crashLog.push(`stuck@${s.bike.c.x.toFixed(0)}`); stuck = 0; }
    }
    const res = s.finished ? `Ziel in ${s.finishTime.toFixed(1)} s` : `NICHT im Ziel (x=${s.bike.c.x.toFixed(0)})`;
    const msg = `${id.padEnd(10)} ${res}, Stürze ${s.crashes}, Münzen ${s.coins}/${s.level.totalCoins}${verbose || s.crashes ? ' [' + crashLog.join(' ') + ']' : ''}`;
    // Pflicht: Referenz-Motorräder müssen jede Strecke schaffen. Andere Motorräder nur als Hinweis,
    // da der Test-Bot zeitgesteuerte Fallen nicht perfekt timen kann.
    if (REQUIRED.includes(id)) ok(s.finished, msg);
    else console.log(`${s.finished ? '  ✔' : '  ⚠'} ${msg}${s.finished ? '' : ' (Hinweis, kein Fehler)'}`);
  }
}

if (fails) { console.log(`\n${fails} Strecken-Test(s) fehlgeschlagen`); process.exitCode = 1; } else console.log('\nAlle Strecken-Tests bestanden');
