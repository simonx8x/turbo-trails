// System-Tests: Speichern/Laden, Münzen, Käufe, Freischaltungen, Sterne, Content-Sperre.
import { SaveSystem } from '../src/systems/save.js';
import { Progression, starsForTime } from '../src/systems/progression.js';
import { WORLDS, loadTrack, getTrackDef } from '../src/world/worlds.js';
import { allBikes, getBike, physicsFor, displayStats } from '../src/vehicles/vehicle-db.js';
import { buildTrack } from '../src/level/track-builder.js';
import { RaceSession } from '../src/core/race.js';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? '  ✔' : '  ✘'} ${m}`); if (!c) fails++; };
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), _m: m }; };

console.log('Speichern & Laden');
{
  const st = mem();
  const s1 = new SaveSystem(st);
  const p = new Progression(s1);
  p.addCoins(500);
  const gl = WORLDS[0];
  const t3 = gl.tracks[0].stars.three - 1;
  p.recordResult(gl.tracks[0], { time: t3, coins: 100, bonusCoins: 5, crashes: 0 });
  const s2 = new SaveSystem(st);
  ok(s2.data.coins === s1.data.coins && s2.data.coins > 500, `Münzstand übersteht Neustart (${s2.data.coins})`);
  ok(s2.data.tracks['gl-1'].best === t3 && s2.data.tracks['gl-1'].stars === 3, 'Bestzeit und Sterne gespeichert');
  ok(s2.data.integrity === true, 'Prüfsumme gültig');
  const raw = JSON.parse(st.getItem('turbotrails.save.v1')); raw.coins = 999999; st.setItem('turbotrails.save.v1', JSON.stringify(raw));
  ok(new SaveSystem(st).data.integrity === false, 'Manuell veränderter Spielstand wird erkannt');
  st.setItem('turbotrails.save.v1', '{kaputt');
  const s3 = new SaveSystem(st);
  ok(s3.data.coins === 0 && st.getItem('turbotrails.save.v1.corrupt'), 'Defekter Spielstand → Neustart mit Backup');
}

console.log('Münzen, Garage & Freischaltungen');
{
  const s = new SaveSystem(mem()), p = new Progression(s);
  ok(p.isBikeOwned('rusty') && !p.isBikeOwned('standard'), 'Start: nur Rostlaube');
  ok(!p.buyBike('standard').ok, 'Kauf ohne Münzen scheitert');
  p.addCoins(200);
  ok(p.buyBike('standard').ok && s.data.coins === 50, 'Kauf zieht Preis ab');
  ok(p.selectBike('standard') && s.data.selectedBike === 'standard', 'Motorrad auswählen');
  ok(!p.selectBike('ninja'), 'Nicht besessenes Motorrad nicht wählbar');
  ok(p.bikeState(getBike('phoenix')) === 'secret', 'Geheimes Motorrad ist zunächst gesperrt');
  for (const t of WORLDS[0].tracks) s.data.tracks[t.id] = { stars: 3, completed: true, best: 1, attempts: 1 };
  const unlocked = p.checkSecretUnlocks();
  ok(unlocked.some((b) => b.id === 'phoenix'), 'Phönix wird bei 15 Sternen freigeschaltet (konfigurierbar)');
}

console.log('Strecken-Freischaltung & Sterne');
{
  const s = new SaveSystem(mem()), p = new Progression(s);
  const gl = WORLDS[0];
  ok(p.isTrackUnlocked(gl, gl.tracks[0]) && !p.isTrackUnlocked(gl, gl.tracks[1]), 'Nur Strecke 1 zu Beginn offen');
  p.recordResult(gl.tracks[0], { time: 999, coins: 0, bonusCoins: 0, crashes: 3 });
  ok(p.isTrackUnlocked(gl, gl.tracks[1]), 'Abschluss schaltet nächste Strecke frei');
  const d = gl.tracks[0];
  ok(starsForTime(d, d.stars.three) === 3 && starsForTime(d, d.stars.two) === 2 && starsForTime(d, d.stars.two + 1) === 1, 'Sterne nach Zeitgrenzen');
  const r1 = p.recordResult(d, { time: 40, coins: 0, bonusCoins: 0, crashes: 0 });
  const r2 = p.recordResult(d, { time: 60, coins: 0, bonusCoins: 0, crashes: 0 });
  ok(r1.isNewBest && !r2.isNewBest && s.data.tracks[d.id].best === 40, 'Bestzeit wird nur bei Verbesserung ersetzt');
}

console.log('Welten & Content-Sperre');
{
  const vl = WORLDS.find((w) => w.id === 'vulkanland');
  ok(vl.status === 'locked' && vl.tracks.length === 0, 'Vulkanland gesperrt, keine Strecken');
  let threw = false; try { loadTrack('vl-1'); } catch (e) { threw = true; }
  ok(threw, 'Laden einer Vulkanland-Strecke wird verweigert');
  ok(getTrackDef('gl-5').track.boss, 'Boss-Strecke ist markiert');
  let cpErr = false; try { buildTrack({ id: 'x', sections: [{ t: 'flat', len: 10 }] }); } catch (e) { cpErr = true; }
  ok(cpErr, 'Strecke ohne Checkpoint wird abgelehnt');
}

console.log('Motorräder');
{
  ok(allBikes().length === 10, '10 Motorräder konfiguriert');
  const sigs = new Set(allBikes().map((b) => JSON.stringify(b.physics)));
  ok(sigs.size === 10, 'Alle Motorräder haben eigene Fahrphysik');
  const kinds = new Set(allBikes().map((b) => b.audio.kind));
  ok(kinds.size >= 9, `Eigene Motorklänge (${kinds.size} Klangtypen)`);
  const on = allBikes().map((b) => physicsFor(b, 'online').maxSpeed);
  ok(Math.max(...on) - Math.min(...on) < 3, 'Online-Balancing gleicht Höchstgeschwindigkeit an');
  ok(allBikes().every((b) => Object.values(displayStats(b)).every((v) => Number.isFinite(v))), 'Garage-Werte berechenbar');
}

console.log('Spielmechaniken');
{
  const tr = buildTrack({ id: 'mech', sections: [
    { t: 'flat', len: 30, items: [{ type: 'coins', at: 10, n: 5 }, { type: 'speed', at: 18 }] },
    { t: 'flat', len: 40, items: [{ type: 'checkpoint', at: 5 }, { type: 'nitro', at: 15 }, { type: 'jump', at: 30 }] },
    { t: 'flat', len: 60, items: [{ type: 'coinBoost', at: 10 }, { type: 'trampoline', at: 45 }] },
  ] });
  const s = new RaceSession({ track: tr, bike: getBike('standard') });
  s.start();
  const ev = {};
  s.on((e) => { ev[e.type] = (ev[e.type] || 0) + 1; });
  for (let i = 0; i < 60 * 25 && !s.finished; i++) s.update(1 / 60, { throttle: 1, brake: 0, lean: s.bike.grounded ? 0 : Math.max(-1, Math.min(1, -s.bike.c.a * 2)), boost: s.bike.nitro > 0 });
  ok(ev.coin >= 5, `Münzen eingesammelt (${ev.coin})`);
  ok(ev.boost >= 1, 'Geschwindigkeitsbooster ausgelöst');
  ok(ev.checkpoint === 1, 'Checkpoint ausgelöst');
  ok(ev.nitroPickup === 1, 'Nitro eingesammelt');
  ok(ev.jumpPad >= 1, 'Sprungbooster ausgelöst');
  ok(ev.coinBoost === 1, 'Münz-Booster erzeugt Münzregen');
  ok(s.finished, `Ziel erreicht (${s.finishTime?.toFixed(1)} s)`);
  // Sturz vor Checkpoint → Start, nach Checkpoint → Checkpoint; Münzen bleiben
  const s2 = new RaceSession({ track: tr, bike: getBike('standard') });
  s2.start();
  for (let i = 0; i < 60 * 4; i++) s2.update(1 / 60, { throttle: 1, brake: 0, lean: 0, boost: false });
  const coinsBefore = s2.coins, tBefore = s2.time;
  s2._handle({ type: 'crash', reason: 'test' });
  for (let i = 0; i < 90; i++) s2.update(1 / 60, { throttle: 0, brake: 0, lean: 0, boost: false });
  ok(s2.coins === coinsBefore && s2.time > tBefore, 'Nach Sturz: Münzen bleiben, Zeit läuft weiter');
  ok(s2.level.checkpointReached ? Math.abs(s2.bike.c.x - (tr.checkpointX + 1.5)) < 3 : s2.bike.c.x < 10, `Respawn an korrekter Position (x=${s2.bike.c.x.toFixed(1)})`);
}

console.log(fails ? `\n${fails} System-Test(s) fehlgeschlagen` : '\nAlle System-Tests bestanden');
if (fails) process.exitCode = 1;
