/*
 * SAVE SYSTEM – lokaler Spielstand (localStorage) mit Versionierung,
 * Migration und Prüfsumme.
 * Hinweis: Die Prüfsumme erkennt einfache manuelle Änderungen, ist aber
 * KEIN Schutz gegen gezielte Manipulation (der Schlüssel liegt im Client).
 * Online-relevante Daten (Siege, Online-Münzen, Rating) verwaltet der Server.
 */
import { hashString } from '../core/math.js';

// ?profil=2 in der URL → separater lokaler Spielstand (z. B. zwei Online-Spieler auf einem PC testen)
const PROFILE_SUFFIX = (() => {
  try { const p = new URLSearchParams(globalThis.location ? location.search : '').get('profil'); return p ? '.' + p.replace(/[^a-z0-9]/gi, '').slice(0, 8) : ''; } catch (e) { return ''; }
})();
const KEY = 'turbotrails.save.v1' + PROFILE_SUFFIX;
const SALT = 'tt-gl-2026';
export const SAVE_VERSION = 1;

function randomToken() {
  const a = new Uint8Array(16);
  (globalThis.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => (a[i] = Math.random() * 256));
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function defaultSave() {
  return {
    version: SAVE_VERSION,
    created: Date.now(),
    profile: { name: 'Fahrer' + Math.floor(100 + Math.random() * 900), avatar: 0, token: randomToken() },
    coins: 0,
    ownedBikes: ['rusty'],
    selectedBike: 'rusty',
    tracks: {},
    stats: {
      playTime: 0, distance: 0, races: 0, finishes: 0, crashes: 0, coinsCollected: 0, coinsSpent: 0,
      jumps: 0, longestJump: 0, maxSpeed: 0, flips: 0, airTime: 0, onlineMatches: 0, onlineWins: 0,
    },
    settings: { music: 0.6, sfx: 0.8, musicOn: true, sfxOn: true, quality: 'high', showFps: false, serverUrl: '' },
    online: { rating: 1000, wins: 0, losses: 0 },
    integrity: true,
  };
}

function checksum(obj) {
  const { _sum, integrity, ...rest } = obj;
  return hashString(SALT + JSON.stringify(rest)).toString(36);
}

function migrate(data) {
  const def = defaultSave();
  // Fehlende Felder ergänzen (vorwärtskompatibel)
  const out = { ...def, ...data };
  out.profile = { ...def.profile, ...(data.profile || {}) };
  out.stats = { ...def.stats, ...(data.stats || {}) };
  out.settings = { ...def.settings, ...(data.settings || {}) };
  out.online = { ...def.online, ...(data.online || {}) };
  out.tracks = data.tracks || {};
  out.ownedBikes = Array.from(new Set(['rusty', ...(data.ownedBikes || [])]));
  out.version = SAVE_VERSION;
  return out;
}

export class SaveSystem {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
    this.data = this.load();
    this._timer = null;
  }
  load() {
    try {
      const raw = this.storage && this.storage.getItem(KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw);
      const ok = parsed._sum === checksum(parsed);
      const data = migrate(parsed);
      data.integrity = ok;
      if (!ok) console.warn('[Save] Prüfsumme stimmt nicht – Spielstand wurde extern verändert.');
      return data;
    } catch (e) {
      console.error('[Save] Laden fehlgeschlagen, neuer Spielstand', e);
      // Backup des defekten Spielstands behalten
      try { const raw = this.storage.getItem(KEY); if (raw) this.storage.setItem(KEY + '.corrupt', raw); } catch (_) { /* egal */ }
      return defaultSave();
    }
  }
  save() {
    try {
      const d = { ...this.data };
      d._sum = checksum(d);
      this.storage.setItem(KEY, JSON.stringify(d));
      return true;
    } catch (e) {
      console.error('[Save] Speichern fehlgeschlagen', e);
      return false;
    }
  }
  /** verzögertes Speichern (z. B. für Spielzeit-Statistik) */
  saveSoon() {
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.save(), 800);
  }
  reset() {
    const token = this.data.profile.token;
    this.data = defaultSave();
    this.data.profile.token = token;
    this.save();
  }
}
