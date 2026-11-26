/*
 * Serverseitige Spielerprofile (Online-Fortschritt): Rating, Siege, Niederlagen,
 * online verdiente Münzen. Persistiert als JSON in server/data/profiles.json.
 * Tokens werden nur gehasht gespeichert.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export class ProfileStore {
  constructor(file) {
    this.file = file;
    this.data = {};
    try {
      if (fs.existsSync(file)) this.data = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      console.error('[Profile] Datei defekt, starte leer:', e.message);
    }
    this._timer = null;
  }
  static key(token) { return crypto.createHash('sha256').update(String(token)).digest('hex').slice(0, 32); }
  get(token, name) {
    const k = ProfileStore.key(token);
    if (!this.data[k]) this.data[k] = { name: name || 'Fahrer', rating: 1000, wins: 0, losses: 0, draws: 0, matches: 0, coinsEarned: 0, created: Date.now() };
    if (name) this.data[k].name = name;
    this.data[k].lastSeen = Date.now();
    this.saveSoon();
    return this.data[k];
  }
  saveSoon() {
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.flush(), 1000);
  }
  flush() {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = this.file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 1));
      fs.renameSync(tmp, this.file);
    } catch (e) { console.error('[Profile] Speichern fehlgeschlagen:', e.message); }
  }
  leaderboard(n = 20) {
    return Object.values(this.data).filter((p) => p.matches > 0).sort((a, b) => b.rating - a.rating).slice(0, n)
      .map((p) => ({ name: p.name, rating: Math.round(p.rating), wins: p.wins, losses: p.losses }));
  }
}

export function eloUpdate(ra, rb, scoreA, k = 32) {
  const ea = 1 / (1 + Math.pow(10, (rb - ra) / 400));
  return ra + k * (scoreA - ea);
}
