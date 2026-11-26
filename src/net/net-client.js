/*
 * MULTIPLAYER-CLIENT
 * WebSocket-Verbindung mit automatischer Wiederverbindung, Zeitabgleich
 * (Ping/Pong) und Interpolationspuffer für den Gegner.
 */
import { PROTOCOL_VERSION, NET } from './protocol.js';

export class NetClient {
  constructor() {
    this.ws = null;
    this.handlers = new Map();
    this.connected = false;
    this.offset = 0; // Serverzeit - lokale Zeit
    this.rtt = 0;
    this.wantOpen = false;
    this.retry = 0;
  }

  on(type, fn) { if (!this.handlers.has(type)) this.handlers.set(type, new Set()); this.handlers.get(type).add(fn); return () => this.handlers.get(type).delete(fn); }
  emit(type, m) { const hs = this.handlers.get(type); if (hs) for (const f of [...hs]) f(m); const all = this.handlers.get('*'); if (all) for (const f of [...all]) f(m); }

  url(custom) {
    if (custom) return custom.replace(/^http/, 'ws').replace(/\/?$/, '') + (custom.includes('/ws') ? '' : '/ws');
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${location.host}/ws`;
  }

  connect(profile, customUrl) {
    this.profile = profile; this.customUrl = customUrl; this.wantOpen = true;
    if (this.ws && (this.ws.readyState === 0 || this.ws.readyState === 1)) return;
    let ws;
    try { ws = new WebSocket(this.url(customUrl)); } catch (e) { this.emit('status', { state: 'error', msg: 'Ungültige Server-Adresse' }); return; }
    this.ws = ws;
    this.emit('status', { state: 'connecting' });
    ws.onopen = () => {
      this.connected = true; this.retry = 0;
      this.send({ t: 'hello', v: PROTOCOL_VERSION, token: profile.token, name: profile.name });
      this.syncTime();
      this.pingTimer = setInterval(() => this.syncTime(), 4000);
    };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch (_) { return; }
      if (m.t === 'pong') {
        const t = performance.now();
        const rtt = t - m.c;
        this.rtt = this.rtt ? this.rtt * 0.7 + rtt * 0.3 : rtt;
        const est = m.s + rtt / 2 - (performance.timeOrigin + t);
        this.offset = this.offset ? this.offset * 0.7 + est * 0.3 : est;
        return;
      }
      if (m.t === 'welcome') this.emit('status', { state: 'online', profile: m.profile });
      this.emit(m.t, m);
    };
    ws.onclose = () => {
      const was = this.connected;
      this.connected = false;
      clearInterval(this.pingTimer);
      if (this.wantOpen) {
        this.emit('status', { state: was ? 'reconnecting' : 'offline', msg: was ? 'Verbindung verloren – verbinde neu …' : 'Server nicht erreichbar' });
        const delay = Math.min(5000, 500 * 2 ** this.retry++);
        clearTimeout(this.reTimer);
        this.reTimer = setTimeout(() => this.connect(this.profile, this.customUrl), delay);
      } else this.emit('status', { state: 'offline' });
    };
    ws.onerror = () => {};
  }

  disconnect() {
    this.wantOpen = false;
    clearTimeout(this.reTimer);
    clearInterval(this.pingTimer);
    if (this.ws) try { this.ws.close(); } catch (_) { /* egal */ }
    this.ws = null; this.connected = false;
  }

  send(m) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  syncTime() { this.send({ t: 'ping', c: performance.now() }); }
  serverNow() { return Date.now() + this.offset; }
  /** lokale performance.now()-Zeit eines Server-Zeitstempels */
  localTimeOf(serverMs) { return serverMs - this.offset - performance.timeOrigin; }
}

/** Interpolationspuffer für Gegner-Zustände (Snapshot-Interpolation) */
export class OpponentBuffer {
  constructor() { this.buf = []; this.last = null; }
  push(m, localT) {
    if (!m.s) return;
    this.buf.push({ t: localT, s: m.s, cr: m.cr, b: m.b, x: m.x, rt: m.rt });
    if (this.buf.length > 60) this.buf.shift();
    this.last = this.buf[this.buf.length - 1];
  }
  clear() { this.buf.length = 0; this.last = null; }
  sample(localT) {
    const t = localT - NET.INTERP_DELAY_MS;
    const b = this.buf;
    if (!b.length) return null;
    if (t <= b[0].t) return decode(b[0].s, b[0]);
    for (let i = b.length - 1; i >= 0; i--) {
      if (b[i].t <= t) {
        const a = b[i], n = b[i + 1];
        if (!n) {
          // Extrapolation (max. 250 ms) bei Paketverlust
          const ex = Math.min(0.25, (t - a.t) / 1000);
          const s = a.s.slice(); s[0] += s[9] * ex; s[1] += s[10] * ex; s[3] += s[9] * ex; s[4] += s[10] * ex; s[5] += s[9] * ex; s[6] += s[10] * ex;
          return decode(s, a);
        }
        const k = (t - a.t) / Math.max(1, n.t - a.t);
        const s = a.s.map((v, j) => (j === 2 || j === 7 || j === 8 ? lerpAngle(v, n.s[j], k) : v + (n.s[j] - v) * k));
        return decode(s, k < 0.5 ? a : n);
      }
    }
    return decode(b[0].s, b[0]);
  }
}

function lerpAngle(a, b, k) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
}

function decode(s, meta) {
  return {
    x: s[0], y: s[1], a: s[2],
    rear: { x: s[3], y: s[4], spin: s[7] }, front: { x: s[5], y: s[6], spin: s[8] },
    vx: s[9], vy: s[10], lean: s[11], crashed: !!meta.cr, boost: !!meta.b,
  };
}
