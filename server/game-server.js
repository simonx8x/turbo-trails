/*
 * MULTIPLAYER-SERVER: Spieler-Sessions, Matchmaking (Schnellsuche + Raumcode),
 * Lobby, Countdown, Zustands-Relay, Servervalidierung, Ergebnis & Belohnungen.
 */
import crypto from 'node:crypto';
import { NET, REWARDS, PROTOCOL_VERSION } from '../src/net/protocol.js';
import { onlineTrackIds, loadTrack, getTrackDef } from '../src/world/worlds.js';
import { bikeExists } from '../src/vehicles/vehicle-db.js';
import { eloUpdate } from './profiles.js';

const now = () => Date.now();
const cleanName = (n) => String(n || '').replace(/[<>&"'`]/g, '').trim().slice(0, 16) || 'Fahrer';

export class GameServer {
  constructor(profiles, log = console.log) {
    this.profiles = profiles;
    this.log = log;
    this.players = new Map(); // token -> Player
    this.queue = [];
    this.rooms = new Map(); // code -> Player (Gastgeber)
    this.matches = new Map();
    setInterval(() => this.heartbeat(), 15000).unref?.();
    setInterval(() => this.tickMatches(), 500).unref?.();
  }

  // ------------------------------------------------------------ Verbindungen
  onConnection(conn) {
    let player = null;
    let msgCount = 0, windowStart = now();
    conn.on('message', (raw) => {
      // Rate-Limit: max. 80 Nachrichten/s
      const t = now();
      if (t - windowStart > 1000) { windowStart = t; msgCount = 0; }
      if (++msgCount > 80) return;
      let m;
      try { m = JSON.parse(raw); } catch (e) { return; }
      if (!m || typeof m.t !== 'string') return;
      if (m.t === 'hello') { player = this.hello(conn, m); return; }
      if (m.t === 'ping') { conn.send({ t: 'pong', c: m.c, s: now() }); return; }
      if (!player || player.conn !== conn) return;
      this.handle(player, m);
    });
    conn.on('close', () => { if (player && player.conn === conn) this.disconnected(player); });
  }

  hello(conn, m) {
    if (m.v !== PROTOCOL_VERSION) { conn.send({ t: 'error', code: 'version', msg: 'Bitte das Spiel aktualisieren (Protokollversion).' }); return null; }
    const token = String(m.token || '');
    if (!/^[a-f0-9]{16,64}$/.test(token)) { conn.send({ t: 'error', code: 'token', msg: 'Ungültiges Profil.' }); return null; }
    let p = this.players.get(token);
    const profile = this.profiles.get(token, cleanName(m.name));
    if (p) {
      // Wiederverbindung
      if (p.conn && p.conn !== conn && p.conn.open) p.conn.close(4000, 'replaced');
      p.conn = conn; p.connected = true; p.name = profile.name;
      clearTimeout(p.graceTimer);
    } else {
      p = { token, id: crypto.randomBytes(4).toString('hex'), conn, name: profile.name, bike: 'rusty', match: null, connected: true, profile };
      this.players.set(token, p);
    }
    p.profile = profile;
    conn.send({ t: 'welcome', id: p.id, profile: publicProfile(profile), serverTime: now(), onlineTracks: onlineTrackIds() });
    if (p.match && !p.match.over) {
      const opp = p.match.other(p);
      p.match.send(opp, { t: 'oppReconnected' });
      conn.send({ t: 'resume', ...p.match.describe(p) });
    }
    return p;
  }

  disconnected(p) {
    p.connected = false;
    this.removeFromQueue(p);
    for (const [code, host] of this.rooms) if (host === p) this.rooms.delete(code);
    if (p.match && !p.match.over) {
      const m = p.match;
      const opp = m.other(p);
      m.send(opp, { t: 'oppDisconnected', grace: NET.RECONNECT_GRACE_MS });
      p.graceTimer = setTimeout(() => {
        if (!p.connected && !m.over) m.forfeit(p, 'disconnect');
        if (!p.connected) this.players.delete(p.token);
      }, NET.RECONNECT_GRACE_MS);
    } else {
      p.graceTimer = setTimeout(() => { if (!p.connected) this.players.delete(p.token); }, 30000);
    }
  }

  heartbeat() {
    for (const p of this.players.values()) {
      if (!p.conn || !p.conn.open) continue;
      if (!p.conn.alive) { p.conn.close(4001, 'timeout'); continue; }
      p.conn.alive = false; p.conn.ping();
    }
  }

  // ------------------------------------------------------------ Nachrichten
  handle(p, m) {
    switch (m.t) {
      case 'queue':
        if (p.match) return;
        p.bike = bikeExists(m.bike) ? m.bike : 'rusty';
        this.removeFromQueue(p);
        this.queue.push({ p, since: now() });
        p.conn.send({ t: 'queued', size: this.queue.length });
        this.tryMatch();
        break;
      case 'cancel':
        this.removeFromQueue(p);
        for (const [code, host] of this.rooms) if (host === p) this.rooms.delete(code);
        p.conn.send({ t: 'cancelled' });
        break;
      case 'createRoom': {
        if (p.match) return;
        p.bike = bikeExists(m.bike) ? m.bike : 'rusty';
        let code;
        do { code = String(Math.floor(1000 + Math.random() * 9000)); } while (this.rooms.has(code));
        this.rooms.set(code, p);
        p.conn.send({ t: 'roomCreated', code });
        break;
      }
      case 'joinRoom': {
        if (p.match) return;
        const host = this.rooms.get(String(m.code));
        if (!host || host === p || !host.connected) { p.conn.send({ t: 'error', code: 'room', msg: 'Raum nicht gefunden.' }); return; }
        p.bike = bikeExists(m.bike) ? m.bike : 'rusty';
        this.rooms.delete(String(m.code));
        this.createMatch(host, p);
        break;
      }
      case 'lobbyBike':
        if (p.match && p.match.phase === 'lobby' && bikeExists(m.bike)) { p.bike = m.bike; p.match.slot(p).bike = m.bike; p.match.slot(p).ready = false; p.match.lobbyUpdate(); }
        break;
      case 'ready':
        if (p.match) p.match.setReady(p, m.ready !== false);
        break;
      case 'state':
        if (p.match) p.match.state(p, m);
        break;
      case 'finish':
        if (p.match) p.match.finish(p, m);
        break;
      case 'leave':
        if (p.match && !p.match.over) p.match.forfeit(p, 'left');
        p.match = null;
        break;
      case 'leaderboard':
        p.conn.send({ t: 'leaderboard', list: this.profiles.leaderboard() });
        break;
    }
  }

  removeFromQueue(p) { this.queue = this.queue.filter((q) => q.p !== p); }

  tryMatch() {
    // Rating-Fenster wächst mit der Wartezeit
    this.queue = this.queue.filter((q) => q.p.connected && !q.p.match);
    for (let i = 0; i < this.queue.length; i++) {
      for (let j = i + 1; j < this.queue.length; j++) {
        const a = this.queue[i], b = this.queue[j];
        const wait = (now() - Math.min(a.since, b.since)) / 1000;
        const window = 150 + wait * 40;
        if (Math.abs(a.p.profile.rating - b.p.profile.rating) <= window) {
          this.queue.splice(j, 1); this.queue.splice(i, 1);
          this.createMatch(a.p, b.p);
          return this.tryMatch();
        }
      }
    }
  }

  createMatch(a, b) {
    const ids = onlineTrackIds();
    const trackId = ids[Math.floor(Math.random() * ids.length)];
    const m = new Match(this, a, b, trackId);
    this.matches.set(m.id, m);
    this.log(`[Match ${m.id}] ${a.name} vs ${b.name} auf ${trackId}`);
  }

  tickMatches() {
    for (const m of this.matches.values()) {
      m.tick();
      if (m.over && now() - m.endedAt > 60000) this.matches.delete(m.id);
    }
    if (this.queue.length >= 2) this.tryMatch();
  }
}

class Match {
  constructor(server, a, b, trackId) {
    this.server = server;
    this.id = crypto.randomBytes(4).toString('hex');
    this.trackId = trackId;
    const { def, track } = loadTrack(trackId);
    if (def.boss) throw new Error('Boss-Strecken sind online nicht erlaubt');
    this.def = def;
    this.finishX = track.finishX;
    this.checkpointX = track.checkpointX;
    this.minTime = track.finishX / NET.MIN_AVG_SPEED_LIMIT;
    this.slots = [a, b].map((p) => ({ p, bike: p.bike, ready: false, lastX: 0, lastT: 0, cp: false, violations: 0, finished: null, crashes: 0 }));
    this.phase = 'lobby';
    this.created = now();
    this.over = false;
    a.match = this; b.match = this;
    for (const s of this.slots) this.send(s.p, { t: 'match', ...this.describe(s.p) });
  }
  slot(p) { return this.slots.find((s) => s.p === p); }
  other(p) { return this.slots.find((s) => s.p !== p).p; }
  send(p, msg) { if (p.connected && p.conn) p.conn.send(msg); }
  describe(p) {
    const me = this.slot(p), op = this.slots.find((s) => s !== me);
    return {
      matchId: this.id, track: this.trackId, phase: this.phase, startAt: this.startAt || null,
      you: { bike: me.bike, ready: me.ready },
      opponent: { name: op.p.name, bike: op.bike, ready: op.ready, rating: Math.round(op.p.profile.rating) },
    };
  }
  lobbyUpdate() { for (const s of this.slots) this.send(s.p, { t: 'lobby', ...this.describe(s.p) }); }
  setReady(p, r) {
    if (this.phase !== 'lobby') return;
    this.slot(p).ready = r;
    this.lobbyUpdate();
    if (this.slots.every((s) => s.ready)) {
      this.phase = 'countdown';
      this.startAt = now() + NET.COUNTDOWN_MS;
      for (const s of this.slots) this.send(s.p, { t: 'countdown', startAt: this.startAt, now: now(), track: this.trackId, you: { bike: s.bike }, opponent: { bike: this.slots.find((o) => o !== s).bike, name: this.other(s.p).name } });
    }
  }
  tick() {
    if (this.over) return;
    const t = now();
    if (this.phase === 'lobby' && t - this.created > NET.LOBBY_TIMEOUT_MS) this.end(null, 'lobbyTimeout');
    if (this.phase === 'countdown' && t >= this.startAt) this.phase = 'race';
    if (this.phase === 'race' && this.firstFinishAt && t - this.firstFinishAt > NET.FINISH_WAIT_MS) this.resolve('timeout');
    if (this.phase === 'race' && t - this.startAt > 6 * 60 * 1000) this.resolve('timeout');
  }
  state(p, m) {
    if (this.phase !== 'race' && this.phase !== 'countdown') return;
    const s = this.slot(p), t = now();
    const x = Number(m.x);
    if (!Number.isFinite(x)) return;
    // Plausibilitätsprüfung der Bewegung
    if (s.lastT) {
      const dt = (t - s.lastT) / 1000;
      const dx = x - s.lastX;
      if (dx > (dt + 0.3) * NET.MAX_SPEED) s.violations++;
    }
    if (this.phase === 'race' && t - this.startAt < 300 && x > 30) s.violations++;
    s.lastX = Math.max(s.lastX, Math.min(x, s.lastX + 200)); s.lastT = t;
    if (x >= this.checkpointX) s.cp = true;
    if (m.crashes != null) s.crashes = Math.max(s.crashes, m.crashes | 0);
    const st = Array.isArray(m.s) ? m.s.slice(0, 12).map(Number) : null;
    this.send(this.other(p), { t: 'opp', s: st, x, rt: m.rt, cr: !!m.cr, b: !!m.b, k: m.k });
  }
  finish(p, m) {
    if (this.phase !== 'race' || this.over) return;
    const s = this.slot(p);
    if (s.finished) return;
    const t = now();
    const serverElapsed = (t - this.startAt) / 1000;
    const clientTime = Number(m.time);
    const problems = [];
    if (!s.cp) problems.push('checkpoint');
    if (s.lastX < this.finishX - 8) problems.push('position');
    if (serverElapsed < this.minTime) problems.push('tooFast');
    if (s.violations > 4) problems.push('speed');
    if (!Number.isFinite(clientTime) || clientTime < serverElapsed - 3 || clientTime > serverElapsed + 0.5) problems.push('time');
    if (problems.length) {
      this.server.log(`[Match ${this.id}] Ziel von ${p.name} abgelehnt: ${problems.join(',')}`);
      this.send(p, { t: 'finishRejected', reasons: problems });
      s.finished = { time: Infinity, invalid: true };
    } else {
      // Serverzeit ist maßgeblich; Client-Zeit nur zur Latenz-Korrektur (max. 0,5 s)
      const time = Math.max(serverElapsed - 0.5, Math.min(serverElapsed, clientTime));
      s.finished = { time };
      this.send(this.other(p), { t: 'oppFinish', time });
    }
    if (!this.firstFinishAt) this.firstFinishAt = t;
    if (this.slots.every((x) => x.finished)) this.resolve('finished');
  }
  forfeit(p, reason) {
    if (this.over) return;
    const loser = this.slot(p);
    loser.finished = loser.finished || { time: Infinity, dnf: true };
    const w = this.slots.find((s) => s !== loser);
    if (this.phase === 'lobby') return this.end(null, reason);
    this.resolve(reason, w);
  }
  resolve(reason, forcedWinner = null) {
    if (this.over) return;
    const [a, b] = this.slots;
    const ta = a.finished ? a.finished.time : Infinity, tb = b.finished ? b.finished.time : Infinity;
    let winner = forcedWinner;
    if (!winner) {
      if (ta === Infinity && tb === Infinity) winner = null;
      else if (Math.abs(ta - tb) < 0.005) winner = 'draw';
      else winner = ta < tb ? a : b;
    }
    this.end(winner, reason);
  }
  end(winner, reason) {
    this.over = true; this.endedAt = now(); this.phase = 'over';
    const store = this.server.profiles;
    const [a, b] = this.slots;
    const rated = winner && this.startAt;
    if (rated) {
      const sa = winner === 'draw' ? 0.5 : winner === a ? 1 : 0;
      const ra = a.p.profile.rating, rb = b.p.profile.rating;
      a.p.profile.rating = eloUpdate(ra, rb, sa);
      b.p.profile.rating = eloUpdate(rb, ra, 1 - sa);
    }
    for (const s of this.slots) {
      const prof = s.p.profile;
      let res, reward = 0;
      if (!winner) res = 'cancelled';
      else if (winner === 'draw') { res = 'draw'; reward = REWARDS.draw; prof.draws++; }
      else if (winner === s) { res = 'win'; reward = reason === 'disconnect' || reason === 'left' ? REWARDS.forfeitWin : REWARDS.win; prof.wins++; }
      else { res = 'lose'; reward = s.finished && !s.finished.dnf && s.finished.time !== Infinity ? REWARDS.lose : REWARDS.dnf; prof.losses++; }
      if (rated) { prof.matches++; prof.coinsEarned += reward; }
      const op = this.slots.find((o) => o !== s);
      this.send(s.p, {
        t: 'result', result: res, reason, reward: rated ? reward : 0,
        times: { you: s.finished && isFinite(s.finished.time) ? s.finished.time : null, opp: op.finished && isFinite(op.finished.time) ? op.finished.time : null },
        profile: publicProfile(prof),
      });
      s.p.match = null;
    }
    store.saveSoon();
    this.server.log(`[Match ${this.id}] Ende (${reason}) – Sieger: ${winner === 'draw' ? 'Unentschieden' : winner ? winner.p.name : '–'}`);
  }
}

function publicProfile(p) {
  return { name: p.name, rating: Math.round(p.rating), wins: p.wins, losses: p.losses, draws: p.draws || 0, matches: p.matches, coinsEarned: p.coinsEarned };
}

export { getTrackDef };
