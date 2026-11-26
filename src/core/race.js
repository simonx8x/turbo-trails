/*
 * GAME CORE – RaceSession
 * DOM-freie Spiellogik einer Runde: Level, Motorrad, Timer, Stürze,
 * Respawn am Checkpoint, Münzen, Stunts, Statistiken.
 * Wird vom Browser-Spiel, vom Menü-Hintergrund und von den Headless-Tests genutzt.
 */
import { Level } from '../level/level.js';
import { BikeBody, PHYS_DT } from '../physics/bike-physics.js';
import { physicsFor, abilitiesFor } from '../vehicles/vehicle-db.js';

export const CRASH_TIME = 1.15; // Sturzsequenz bis Respawn (s)
export const FLIP_BONUS = 5; // Münzen pro Salto

export class RaceSession {
  constructor({ track, bike, mode = 'solo' }) {
    this.track = track;
    this.bikeDef = bike;
    this.mode = mode;
    this.level = new Level(track);
    this.bike = new BikeBody(physicsFor(bike, mode), abilitiesFor(bike, mode));
    this.abilities = abilitiesFor(bike, mode);
    this.time = 0;
    this.started = false;
    this.finished = false;
    this.finishTime = null;
    this.crashes = 0;
    this.coins = 0;
    this.bonusCoins = 0;
    this.crashTimer = 0;
    this.crashInfo = null;
    this.acc = 0;
    this.listeners = [];
    this.stats = { jumps: 0, longestJump: 0, maxSpeed: 0, airTime: 0, distance: 0, flips: 0 };
    this.lastX = 0;
    this.crashedAt = null;
    this._physEvents = [];
    this._emit = (e) => this._handle(e);
    this.ctx = { emit: this._emit, magnet: this.abilities.magnet || 0 };
    this.spawn(false);
  }

  on(fn) { this.listeners.push(fn); }
  _out(e) { for (const f of this.listeners) f(e, this); }

  spawn(isRespawn = true, at = null) {
    const sp = at || this.level.spawnPoint(this.bike);
    this.bike.reset(sp.x, sp.y, sp.a, isRespawn ? 4.5 : 0);
    if (isRespawn) this.level.resetTraps(sp.x);
    this.lastX = sp.x;
    // kurz einschwingen lassen
    for (let i = 0; i < 40; i++) this.bike.step(PHYS_DT, this.level, this._physEvents);
    this._physEvents.length = 0;
    if (isRespawn) {
      const v = 4.5, a = this.bike.c.a;
      this.bike.c.vx = Math.cos(a) * v; this.bike.c.vy = Math.sin(a) * v;
      for (const w of this.bike.wheels) { w.vx = this.bike.c.vx; w.vy = this.bike.c.vy; w.w = v / w.r; }
    }
  }

  start() { this.started = true; }

  _handle(e) {
    if (this.finished && e.type !== 'finish') { if (e.type !== 'crash') this._out(e); return; }
    switch (e.type) {
      case 'crash':
        if (this.bike.crashed) return;
        this.bike.crashed = true;
        this.crashes++;
        this.crashTimer = CRASH_TIME;
        this.crashInfo = e;
        this.crashedAt = { x: this.bike.c.x };
        break;
      case 'coin':
        this.coins += e.value || 1;
        break;
      case 'land':
        if (e.airTime > 0.45) {
          this.stats.jumps++;
          this.stats.longestJump = Math.max(this.stats.longestJump, e.dist);
          this.stats.airTime += e.airTime;
        }
        if (e.flips > 0 && !this.bike.crashed) {
          this.stats.flips += e.flips;
          this.bonusCoins += e.flips * FLIP_BONUS;
          this._out({ type: 'stunt', flips: e.flips, dir: e.dir, bonus: e.flips * FLIP_BONUS });
        }
        break;
      case 'finish':
        if (this.finished) return;
        this.finished = true;
        this.finishTime = this.time;
        break;
    }
    this._out(e);
  }

  /** Echtzeit-Update, intern feste 240-Hz-Schritte. */
  update(dt, input) {
    dt = Math.min(dt, 0.05);
    const b = this.bike;
    if (!this.started) {
      b.input.throttle = 0; b.input.brake = 1; b.input.lean = 0; b.input.boost = false; b.input.hold = true;
    } else if (this.finished) {
      b.input.throttle = 0; b.input.brake = 0.35; b.input.lean = 0; b.input.boost = false; b.input.hold = true;
    } else {
      Object.assign(b.input, input);
      b.input.hold = false;
    }
    this.acc += dt;
    const evs = this._physEvents;
    while (this.acc >= PHYS_DT) {
      this.acc -= PHYS_DT;
      b.step(PHYS_DT, this.level, evs);
      for (let i = 0; i < evs.length; i++) this._handle(evs[i]);
      evs.length = 0;
    }
    if (this.started) this.level.update(dt, b, this.ctx);
    if (this.started && !this.finished) this.time += dt;

    if (b.crashed && this.crashTimer > 0) {
      this.crashTimer -= dt;
      if (this.crashTimer <= 0) this.respawn();
    }
    const sp = b.speed;
    if (!b.crashed) {
      this.stats.maxSpeed = Math.max(this.stats.maxSpeed, sp);
      if (b.c.x > this.lastX) { this.stats.distance += b.c.x - this.lastX; this.lastX = b.c.x; }
    }
  }

  respawn(manual = false) {
    if (this.finished) return;
    let at = null;
    if (this.abilities.rebirth && this.crashedAt && !manual) at = this._rebirthPoint(this.crashedAt.x);
    if (manual && !this.bike.crashed) this.crashes++;
    this.spawn(true, at);
    this._out({ type: 'respawn', rebirth: !!at, x: this.bike.c.x, y: this.bike.c.y });
  }

  /** Phönix: sicherer Bodenpunkt kurz vor dem Sturzort (nicht über Gruben). */
  _rebirthPoint(x) {
    const tr = this.track;
    let px = x - 4;
    for (let k = 0; k < 40; k++) {
      const inGap = tr.gaps.some((g) => px > g.x1 - 2 && px < g.x2 + 2);
      // genug Anlauf vor Fallen/Sprungelementen lassen
      const nearHaz = tr.items.some((i) => ['spikes', 'piston', 'pendulum', 'fallingRocks', 'ceiling', 'jump', 'trampoline', 'crumble', 'platform'].includes(i.type) && px > i.x - 16 && px < (i.x2 || i.x + (i.len || 3)) + 3);
      if (!inGap && !nearHaz) break;
      px -= 3;
    }
    const minX = this.level.checkpointReached ? tr.checkpointX + 1.5 : 1;
    if (px < minX) return null;
    const gy = tr.rideY(px);
    const slope = Math.atan2(tr.rideY(px + 1) - tr.rideY(px - 1), 2);
    const p = this.bike.p;
    return { x: px, y: gy - (Math.max(p.rearWheel[1], p.frontWheel[1]) + p.wheelR + 0.05), a: slope };
  }

  get progress() {
    return Math.max(0, Math.min(1, this.bike.c.x / this.track.finishX));
  }
  get totalCoins() {
    return this.coins + this.bonusCoins;
  }
}
