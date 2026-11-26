/*
 * Multiplayer-Integrationstest: startet den echten Server als Kindprozess,
 * verbindet zwei unabhängige WebSocket-Clients, lässt zwei Bots auf der vom
 * Server gewählten Strecke gegeneinander fahren und prüft Ergebnis,
 * Validierung (Schummel-Ziel), Raumcodes und Verbindungsabbruch.
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { loadTrack, getTrackDef } from '../src/world/worlds.js';
import { RaceSession } from '../src/core/race.js';
import { autopilot } from '../src/ai/autopilot.js';
import { getBike } from '../src/vehicles/vehicle-db.js';
import { PROTOCOL_VERSION } from '../src/net/protocol.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 18000 + Math.floor(Math.random() * 1000);
let fails = 0;
const ok = (c, m) => { console.log(`${c ? '  ✔' : '  ✘'} ${m}`); if (!c) fails++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tok = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tt-mp-'));
const srv = spawn(process.execPath, [path.join(ROOT, 'server/server.js')], { env: { ...process.env, PORT: String(PORT), DATA_DIR: dataDir }, stdio: ['ignore', 'pipe', 'pipe'] });
let srvLog = '';
srv.stdout.on('data', (d) => (srvLog += d));
srv.stderr.on('data', (d) => (srvLog += d));

class Client {
  constructor(name, token = tok()) { this.name = name; this.token = token; this.msgs = []; this.waiters = []; }
  connect() {
    return new Promise((res, rej) => {
      this.ws = new WebSocket(`ws://localhost:${PORT}/ws`);
      this.ws.onopen = () => { this.send({ t: 'hello', v: PROTOCOL_VERSION, token: this.token, name: this.name }); res(); };
      this.ws.onerror = rej;
      this.ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        this.msgs.push(m);
        this.waiters = this.waiters.filter((w) => { if (w.t === m.t) { w.res(m); return false; } return true; });
      };
    });
  }
  send(m) { this.ws.send(JSON.stringify(m)); }
  wait(t, ms = 8000) {
    const have = this.msgs.find((m) => m.t === t && !m._used);
    if (have) { have._used = true; return Promise.resolve(have); }
    return new Promise((res, rej) => {
      const w = { t, res: (m) => { m._used = true; clearTimeout(to); res(m); } };
      const to = setTimeout(() => { this.waiters = this.waiters.filter((x) => x !== w); rej(new Error(`${this.name}: timeout waiting for ${t}`)); }, ms);
      this.waiters.push(w);
    });
  }
  close() { this.ws.close(); }
}

async function race(c, trackId, bikeId, startAt, opts = {}) {
  const { track } = loadTrack(trackId);
  const s = new RaceSession({ track, bike: getBike(bikeId), mode: 'online' });
  while (Date.now() < startAt) await sleep(5);
  s.start();
  let k = 0, last = 0;
  const t0 = Date.now();
  let oppSeen = 0;
  // Echtzeit-Simulation mit 4-facher Geschwindigkeit wäre ungültig – Server prüft Zeit! Daher Echtzeit.
  while (!s.finished && Date.now() - t0 < 200000) {
    const now = Date.now();
    const dt = Math.min(0.05, (now - last) / 1000 || 1 / 60);
    last = now;
    s.update(dt, autopilot(s, { smart: true }));
    if (k++ % 3 === 0) c.send({ t: 'state', s: s.bike.snapshot(), x: s.bike.c.x, rt: s.time, cr: s.bike.crashed, k, crashes: s.crashes });
    oppSeen = c.msgs.filter((m) => m.t === 'opp').length;
    await sleep(16);
    if (opts.stopAt && s.bike.c.x > opts.stopAt) return { stopped: true, oppSeen };
  }
  c.send({ t: 'finish', time: s.time });
  return { time: s.time, crashes: s.crashes, oppSeen };
}

try {
  for (let i = 0; i < 50 && !srvLog.includes('läuft'); i++) await sleep(100);
  ok(srvLog.includes('läuft'), 'Server gestartet');

  // ---------- Schnellsuche & echtes Rennen
  const A = new Client('Alice'), B = new Client('Bob');
  await A.connect(); await B.connect();
  const wa = await A.wait('welcome'); await B.wait('welcome');
  ok(wa.profile && wa.profile.rating === 1000, 'Profil vom Server erhalten (Rating 1000)');
  ok(!wa.onlineTracks.includes('gl-5'), 'Server bietet keine Boss-Strecke an');
  A.send({ t: 'queue', bike: 'motocross' });
  B.send({ t: 'queue', bike: 'standard' });
  const ma = await A.wait('match'), mb = await B.wait('match');
  ok(ma.matchId === mb.matchId, `Matchmaking: gleiches Match (${ma.matchId}) auf ${ma.track}`);
  ok(!getTrackDef(ma.track).track.boss, 'Online-Strecke ist keine Boss-Strecke');
  ok(ma.opponent.name === 'Bob' && mb.opponent.name === 'Alice', 'Gegnernamen korrekt übertragen');
  B.send({ t: 'lobbyBike', bike: 'ninja' });
  const lu = await A.wait('lobby');
  ok(lu.opponent.bike === 'ninja', 'Motorrad-Wechsel in der Lobby wird synchronisiert');
  A.send({ t: 'ready' }); B.send({ t: 'ready' });
  const ca = await A.wait('countdown'), cb = await B.wait('countdown');
  ok(ca.startAt === cb.startAt && ca.startAt > Date.now(), 'Gemeinsamer Startzeitpunkt vom Server');
  console.log(`    Rennen läuft in Echtzeit auf ${ma.track} … (ca. 1 Minute)`);
  const [ra, rb] = await Promise.all([race(A, ca.track, 'motocross', ca.startAt), race(B, cb.track, 'ninja', cb.startAt)]);
  ok(ra.oppSeen > 100 && rb.oppSeen > 100, `Positionen synchronisiert (A empfing ${ra.oppSeen}, B empfing ${rb.oppSeen} Gegner-Updates)`);
  const resA = await A.wait('result', 40000), resB = await B.wait('result', 40000);
  const winnerOk = (resA.result === 'win') !== (resB.result === 'win') || resA.result === 'draw';
  ok(winnerOk, `Ergebnis: Alice ${resA.result} (${ra.time?.toFixed(2)} s), Bob ${resB.result} (${rb.time?.toFixed(2)} s)`);
  const expectA = ra.time < rb.time ? 'win' : 'lose';
  ok(resA.result === expectA, 'Schnellerer Fahrer gewinnt');
  ok(resA.reward > 0 && resB.reward > 0, `Belohnungen vom Server: ${resA.reward} / ${resB.reward} Münzen`);
  ok(resA.profile.matches === 1 && resA.profile.rating !== 1000, `Rating aktualisiert: Alice ${resA.profile.rating}, Bob ${resB.profile.rating}`);

  // ---------- Schummel-Versuch: sofortiges Ziel
  A.send({ t: 'createRoom', bike: 'rusty' });
  const room = await A.wait('roomCreated');
  ok(/^\d{4}$/.test(room.code), `Raum erstellt (Code ${room.code})`);
  B.send({ t: 'joinRoom', code: room.code, bike: 'rusty' });
  const m2 = await B.wait('match');
  ok(!!m2.matchId, 'Beitritt per Raumcode');
  await A.wait('match');
  A.send({ t: 'ready' }); B.send({ t: 'ready' });
  const c2 = await A.wait('countdown'); await B.wait('countdown');
  while (Date.now() < c2.startAt + 500) await sleep(20);
  A.send({ t: 'state', x: 5000, rt: 0.5 }); // Teleport
  A.send({ t: 'finish', time: 0.6 });
  const rej = await A.wait('finishRejected');
  ok(rej.reasons.length > 0, `Manipuliertes Ziel abgelehnt (${rej.reasons.join(', ')})`);

  // ---------- Verbindungsabbruch → Sieg durch Aufgabe nach Wartezeit
  B.close();
  const dis = await A.wait('oppDisconnected');
  ok(dis.grace > 0, 'Gegner-Verbindungsabbruch wird gemeldet');
  const res2 = await A.wait('result', 15000);
  ok(res2.reason === 'disconnect', `Nach ${dis.grace / 1000} s Wartezeit: Ergebnis "${res2.result}" (Grund ${res2.reason})`);
  A.close();

  // ---------- Wiederverbindung innerhalb der Gnadenfrist
  const C = new Client('Carl'), D = new Client('Dana');
  await C.connect(); await D.connect(); await C.wait('welcome'); await D.wait('welcome');
  C.send({ t: 'queue', bike: 'mofa' }); D.send({ t: 'queue', bike: 'mofa' });
  await C.wait('match'); await D.wait('match');
  C.send({ t: 'ready' }); D.send({ t: 'ready' });
  await C.wait('countdown'); await D.wait('countdown');
  D.close();
  await C.wait('oppDisconnected');
  const D2 = new Client('Dana', D.token);
  await D2.connect();
  const resume = await D2.wait('resume');
  ok(resume.matchId && resume.opponent.name === 'Carl', 'Wiederverbindung setzt laufendes Match fort');
  await C.wait('oppReconnected');
  ok(true, 'Gegner erhält Meldung über Wiederverbindung');
  C.close(); D2.close();
} catch (e) {
  ok(false, 'Ausnahme: ' + e.message);
} finally {
  srv.kill();
  await sleep(200);
  const prof = path.join(dataDir, 'profiles.json');
  console.log(fails ? `\n${fails} Multiplayer-Test(s) fehlgeschlagen` : '\nAlle Multiplayer-Tests bestanden');
  if (fails) { console.log('--- Server-Log ---\n' + srvLog); process.exitCode = 1; }
  fs.rmSync(dataDir, { recursive: true, force: true });
}
