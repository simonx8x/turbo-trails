/*
 * PROGRESSION, COIN SYSTEM & STATISTIKEN
 * Freischaltungen (Motorräder, Strecken), Münz-Konto, Sterne, Bestzeiten.
 * Arbeitet ausschließlich auf dem Save-Objekt → leicht testbar.
 */
import { allBikes, getBike } from '../vehicles/vehicle-db.js';
import { WORLDS, isWorldPlayable } from '../world/worlds.js';

export function starsForTime(def, time) {
  if (time == null) return 0;
  if (time <= def.stars.three) return 3;
  if (time <= def.stars.two) return 2;
  return 1;
}

export function finishBonus(stars) { return 10 + stars * 10; }

export class Progression {
  constructor(saveSystem) { this.ss = saveSystem; }
  get d() { return this.ss.data; }

  // ---------- Münzen
  get coins() { return this.d.coins; }
  addCoins(n, reason = '') {
    n = Math.max(0, Math.floor(n));
    this.d.coins += n;
    this.d.stats.coinsCollected += reason === 'race' ? n : 0;
    this.ss.save();
    return this.d.coins;
  }
  spend(n) {
    if (this.d.coins < n) return false;
    this.d.coins -= n;
    this.d.stats.coinsSpent += n;
    this.ss.save();
    return true;
  }

  // ---------- Motorräder
  isBikeOwned(id) { return this.d.ownedBikes.includes(id); }
  /** Prüft Sonder-Freischaltbedingung (konfigurierbar in bikes.js) */
  secretConditionMet(bike) {
    const u = bike.unlock || {};
    switch (u.type) {
      case 'stars': return this.worldStars(u.world) >= u.count;
      case 'coinsCollected': return this.d.stats.coinsCollected >= u.count;
      case 'tracksCompleted': return Object.values(this.d.tracks).filter((t) => t.completed).length >= u.count;
      case 'onlineWins': return (this.d.online.wins || 0) >= u.count;
      default: return false;
    }
  }
  bikeState(bike) {
    if (this.isBikeOwned(bike.id)) return 'owned';
    if (bike.unlock.type === 'free') return 'owned';
    if (bike.secret) return this.secretConditionMet(bike) ? 'claimable' : 'secret';
    return this.d.coins >= bike.price ? 'affordable' : 'locked';
  }
  buyBike(id) {
    const bike = getBike(id);
    if (!bike || this.isBikeOwned(id)) return { ok: false, reason: 'owned' };
    if (bike.secret) {
      if (!this.secretConditionMet(bike)) return { ok: false, reason: 'condition' };
    } else if (!this.spend(bike.price)) return { ok: false, reason: 'coins' };
    this.d.ownedBikes.push(id);
    this.ss.save();
    return { ok: true };
  }
  selectBike(id) {
    if (!this.isBikeOwned(id)) return false;
    this.d.selectedBike = id;
    this.ss.save();
    return true;
  }
  checkSecretUnlocks() {
    const newly = [];
    for (const b of allBikes()) {
      if (b.secret && !this.isBikeOwned(b.id) && this.secretConditionMet(b)) { this.d.ownedBikes.push(b.id); newly.push(b); }
    }
    if (newly.length) this.ss.save();
    return newly;
  }

  // ---------- Strecken
  trackRecord(id) { return this.d.tracks[id] || null; }
  isTrackUnlocked(world, def) {
    if (!isWorldPlayable(world)) return false;
    const idx = world.tracks.indexOf(def);
    if (idx <= 0) return true;
    const prev = world.tracks[idx - 1];
    return !!(this.d.tracks[prev.id] && this.d.tracks[prev.id].completed);
  }
  worldStars(worldId) {
    const w = WORLDS.find((x) => x.id === worldId);
    if (!w) return 0;
    return w.tracks.reduce((s, t) => s + ((this.d.tracks[t.id] && this.d.tracks[t.id].stars) || 0), 0);
  }
  totalProgress() {
    let have = 0, max = 0;
    for (const w of WORLDS) if (isWorldPlayable(w)) for (const t of w.tracks) { max += 3; have += (this.d.tracks[t.id] && this.d.tracks[t.id].stars) || 0; }
    const bikes = allBikes();
    const owned = bikes.filter((b) => this.isBikeOwned(b.id)).length;
    return { stars: have, maxStars: max, bikes: owned, maxBikes: bikes.length, percent: Math.round(((have / Math.max(1, max)) * 0.7 + (owned / bikes.length) * 0.3) * 100) };
  }

  /** Ergebnis einer Einzelspieler-Runde verbuchen. */
  recordResult(def, r) {
    const rec = this.d.tracks[def.id] || { best: null, stars: 0, completed: false, attempts: 0, bestCoins: 0 };
    const prevBest = rec.best;
    const stars = starsForTime(def, r.time);
    rec.attempts++;
    const isNewBest = prevBest == null || r.time < prevBest;
    if (isNewBest) rec.best = r.time;
    const firstClear = !rec.completed;
    rec.completed = true;
    const newStars = Math.max(0, stars - rec.stars);
    rec.stars = Math.max(rec.stars, stars);
    rec.bestCoins = Math.max(rec.bestCoins || 0, r.coins);
    this.d.tracks[def.id] = rec;
    const bonus = finishBonus(stars) + (firstClear ? 50 : 0) + newStars * 25;
    const earned = r.coins + r.bonusCoins + bonus;
    this.d.coins += earned;
    this.d.stats.coinsCollected += r.coins + r.bonusCoins;
    this.d.stats.finishes++;
    this.ss.save();
    const unlockedBikes = this.checkSecretUnlocks();
    return { stars, isNewBest, prevBest, best: rec.best, earned, bonus, firstClear, newStars, unlockedBikes };
  }

  /** Statistiken einer Runde (auch abgebrochen) aufnehmen. */
  recordStats(st) {
    const s = this.d.stats;
    s.races++;
    s.crashes += st.crashes || 0;
    s.distance += st.distance || 0;
    s.jumps += st.jumps || 0;
    s.flips += st.flips || 0;
    s.airTime += st.airTime || 0;
    s.longestJump = Math.max(s.longestJump, st.longestJump || 0);
    s.maxSpeed = Math.max(s.maxSpeed, st.maxSpeed || 0);
    this.ss.save();
  }
}

/** Verbesserungstipps für den Ergebnisbildschirm */
export function improvementTips(def, r, res) {
  const tips = [];
  if (r.crashes > 0) tips.push(`Du bist ${r.crashes}× gestürzt. Lande mit beiden Rädern gleichzeitig – drehe dich in der Luft mit A/D (oder ←/→) passend zum Gelände.`);
  if (res.stars < 3) {
    const target = res.stars === 1 ? def.stars.two : def.stars.three;
    tips.push(`Für ${res.stars + 1} Sterne fehlen dir ${(r.time - target).toFixed(1)} s (Ziel: ${target} s).`);
  }
  if (r.coins < r.totalCoins * 0.8) tips.push(`Du hast ${r.coins} von ${r.totalCoins} Münzen gesammelt – viele liegen auf den idealen Sprunglinien.`);
  if (r.nitroUnused) tips.push('Du hattest noch Nitro übrig – setze es mit der Leertaste auf langen Geraden ein.');
  if (r.flips === 0 && def.difficulty >= 2) tips.push('Saltos bringen +5 Münzen: Halte in langen Sprüngen A oder D (← / →) gedrückt.');
  if (!tips.length) tips.push('Perfekte Fahrt! Versuche es mit einem anderen Motorrad für eine noch bessere Zeit.');
  if (def.tips && def.tips.length) tips.push('Tipp: ' + def.tips[r.time % def.tips.length | 0]);
  return tips.slice(0, 4);
}
