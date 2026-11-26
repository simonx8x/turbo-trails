/*
 * TURBO TRAILS – Einstiegspunkt & App-Steuerung
 * Verbindet Game Core (RaceSession), Renderer, Audio, UI, Fortschritt und Multiplayer.
 */
import { SaveSystem } from './systems/save.js';
import { Progression, improvementTips } from './systems/progression.js';
import { AudioSystem } from './audio/audio.js';
import { Input } from './core/input.js';
import { Camera } from './core/camera.js';
import { Renderer, poseFromBody } from './render/renderer.js';
import { Particles } from './render/particles.js';
import { RaceSession } from './core/race.js';
import { autopilot } from './ai/autopilot.js';
import { loadTrack, getWorld, onlineTrackIds } from './world/worlds.js';
import { getBike, bikeExists } from './vehicles/vehicle-db.js';
import { UI } from './ui/ui.js';
import { NetClient, OpponentBuffer } from './net/net-client.js';
import { NET } from './net/protocol.js';
import { TAU } from './core/math.js';
import { surf } from './physics/surfaces.js';

class App {
  constructor() {
    this.canvas = document.getElementById('game');
    this.save = new SaveSystem();
    this.progress = new Progression(this.save);
    this.audio = new AudioSystem();
    this.audio.applySettings(this.save.data.settings);
    this.input = new Input();
    this.renderer = new Renderer(this.canvas);
    this.renderer.setQuality(this.save.data.settings.quality);
    this.camera = new Camera();
    this.particles = new Particles();
    this.particles.scale = this.save.data.settings.quality === 'low' ? 0.4 : 1;
    this.net = new NetClient();
    this.oppBuf = new OpponentBuffer();
    this.ui = new UI(this);
    this.mode = 'menu';
    this.popups = [];
    this.race = null;
    this.paused = false;
    this.time = 0;
    this.rpm = 0;
    this.fps = 0; this._fpsAcc = 0; this._fpsN = 0;
    this.onlineState = { status: 'offline' };
    this.lobby = null;
    this.musicWanted = 'menu';

    window.addEventListener('resize', () => this.renderer.resize());
    const unlock = () => { this.audio.unlock(); this.audio.playMusic(this.musicWanted); };
    window.addEventListener('pointerdown', unlock, { once: false });
    window.addEventListener('keydown', unlock, { once: false });
    window.addEventListener('blur', () => { if (this.mode === 'race' && this.race && !this.race.online && !this.paused && this.race.phase === 'race') this.pause(); });
    this.setupNet();

    this.startMenuScene();
    this.ui.showMain();
    this.last = performance.now();
    requestAnimationFrame((t) => this.frame(t));
    setTimeout(() => document.getElementById('loading').classList.add('hide'), 300);
  }

  music(name) { this.musicWanted = name; this.audio.playMusic(name); }

  // ================================================================ MENÜ-SZENE
  startMenuScene() {
    this.mode = 'menu';
    const { world, track } = loadTrack('gl-1');
    this.renderer.prepareTheme(world.theme, 'day', world.id);
    this.menuSession = new RaceSession({ track, bike: getBike(this.save.data.selectedBike), mode: 'solo' });
    this.menuSession.start();
    this.menuTrack = track;
    this.camera.snap(this.menuSession.bike.c.x, this.menuSession.bike.c.y);
    this.particles.clear();
    this.music('menu');
  }

  updateMenuScene(dt) {
    const s = this.menuSession;
    s.update(dt, autopilot(s, { smart: true, useNitro: false }));
    if (s.finished || s.time > 120) { this.startMenuScene(); return; }
    this.spawnBikeParticles(s, dt, { throttle: 1 });
    const c = s.bike.c;
    this.camera.update(dt, { x: c.x - 5, y: c.y + 0.5, vx: c.vx, vy: c.vy });
  }

  // ================================================================ RENNEN
  startRace(trackId, opts = {}) {
    let loaded;
    try { loaded = loadTrack(trackId); } catch (e) { this.ui.toast(e.message, 'bad'); return; }
    const { world, def, track } = loaded;
    if (opts.online && def.boss) { this.ui.toast('Boss-Strecken sind online nicht erlaubt.', 'bad'); return; }
    if (!opts.online && !this.progress.isTrackUnlocked(world, def)) { this.ui.toast('Diese Strecke ist noch gesperrt.', 'bad'); return; }
    this.cleanupRace(false);
    const bikeId = opts.bike && bikeExists(opts.bike) ? opts.bike : this.save.data.selectedBike;
    const bike = getBike(bikeId);
    const session = new RaceSession({ track, bike, mode: opts.online ? 'online' : 'solo' });
    this.race = {
      def, world, track, bike, session, online: !!opts.online, phase: 'countdown', cd: 3.4, lastCd: null,
      startAt: opts.startAt || null, opp: opts.opp || null, sendT: 0, seq: 0, tumble: null, finishT: 0, resultShown: false,
      trailT: 0, oppFinished: false, waitingResult: false, statsRecorded: false,
    };
    this.oppBuf.clear();
    session.on((e) => this.onRaceEvent(e));
    const boss = def.themeVariant === 'boss';
    this.renderer.prepareTheme(boss ? world.bossTheme : world.theme, boss ? 'boss' : 'day', world.id);
    this.camera.snap(session.bike.c.x + 3, session.bike.c.y - 1);
    this.camera.zoom = 1.1;
    this.particles.clear();
    this.popups = [];
    this.mode = 'race';
    this.paused = false;
    this.music(def.boss ? 'boss' : opts.online ? 'online' : world.music || 'greenland');
    this.audio.startEngine(bike);
    this.audio.startAmbient(world.id);
    this.audio.sfx('engineStart');
    this.ui.showHud({ checkpointX: track.checkpointX, finishX: track.finishX, bikeName: bike.name, trackName: def.name, online: this.race.online });
  }

  cleanupRace(recordStats = true) {
    const r = this.race;
    if (!r) return;
    if (recordStats && !r.statsRecorded) {
      const s = r.session;
      this.progress.recordStats({ ...s.stats, crashes: s.crashes });
      r.statsRecorded = true;
    }
    this.audio.stopEngine();
    this.audio.stopAmbient();
    this.race = null;
  }

  updateRace(dt) {
    const r = this.race, s = r.session, b = s.bike;
    // Tasten
    if (this.input.consume('Escape') || this.input.consume('KeyP') || this.input.padPressed(9)) {
      if (this.paused) this.resume(); else if (r.phase !== 'done') this.pause();
    }
    if (this.paused && !r.online) { this.audio.updateEngine({ rpm: 0.1, throttle: 0, crashed: true }); return; }
    if ((this.input.consume('KeyR') || this.input.padPressed(3)) && r.phase === 'race' && !s.finished) this.respawn();

    // Countdown
    if (r.phase === 'countdown') {
      let remain;
      if (r.online && r.startAt) remain = (r.startAt - this.net.serverNow()) / 1000;
      else { r.cd -= dt; remain = r.cd; }
      const n = Math.ceil(remain);
      if (n !== r.lastCd && n <= 3 && n >= 1) { r.lastCd = n; this.ui.centerText(String(n), 'countdown'); this.audio.sfx('countdown'); }
      if (remain <= 0) {
        r.phase = 'race';
        s.start();
        // Online: verspäteten Start ausgleichen
        if (r.online && r.startAt) s.time = Math.max(0, (this.net.serverNow() - r.startAt) / 1000);
        this.ui.centerText('GO!', 'countdown go');
        this.audio.sfx('go');
      }
    }

    const inp = r.phase === 'race' && !this.paused ? this.input.read() : { throttle: 0, brake: 0, lean: 0, boost: false };
    s.update(dt, inp);
    if (!this.save.data.stats) this.save.data.stats = {};
    this.save.data.stats.playTime += dt;

    // Ragdoll
    if (r.tumble) {
      const t = r.tumble;
      t.vy += 15.5 * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.a += t.va * dt;
      const gy = r.track.rideY(t.x) - 0.25;
      if (t.y > gy) { t.y = gy; t.vy *= -0.35; t.vx *= 0.7; t.va *= 0.6; }
    }

    this.spawnBikeParticles(s, dt, inp);
    const c = b.c;
    this.camera.update(dt, { x: c.x, y: c.y, vx: s.finished ? c.vx * 0.3 : c.vx, vy: c.vy });

    // Motor-Sound (Drehzahl mit Gangwechsel)
    const rear = b.wheels[0];
    const top = b.p.maxSpeed, gears = r.bike.audio.gears;
    const sp = Math.abs(rear.w * rear.r);
    let target;
    if (gears <= 1) target = 0.12 + 0.88 * Math.min(1, sp / top);
    else {
      const x = Math.min(0.999, sp / top) * gears, g = Math.floor(x);
      target = g === 0 ? 0.15 + 0.85 * x : 0.3 + 0.7 * (x - g);
    }
    if (sp < 0.6) target = 0.08 + inp.throttle * 0.45;
    if (!rear.contact && inp.throttle) target = Math.min(1, target + 0.25);
    this.rpm += (target - this.rpm) * Math.min(1, dt * 14);
    this.audio.updateEngine({ rpm: this.rpm, throttle: inp.throttle, boost: b.nitroActive || b.boostTimer > 0, crashed: b.crashed });
    let nearWater = 0;
    for (const w of r.track.water) { const d = Math.max(0, w.x1 - c.x, c.x - w.x2); if (d < 25) nearWater = Math.max(nearWater, 1 - d / 25); }
    const sliding = b.grounded && inp.brake > 0 && Math.abs(rear.w * rear.r - b.forwardSpeed) > 2;
    this.audio.updateAmbient({ speed: b.speed, grounded: b.grounded, surface: rear.surf, nearWater, skidding: sliding });

    // Online: Zustand senden, Gegner einlesen
    let oppProgress = null;
    if (r.online) {
      r.sendT += dt;
      if (r.sendT >= 1 / NET.STATE_HZ && r.phase !== 'countdown') {
        r.sendT = 0;
        this.net.send({ t: 'state', s: b.snapshot(), x: c.x, rt: s.time, cr: b.crashed, b: b.nitroActive || b.boostTimer > 0, k: r.seq++, crashes: s.crashes });
      }
      const op = this.oppBuf.sample(performance.now());
      if (op) oppProgress = Math.max(0, Math.min(1, op.x / r.track.finishX));
    }

    // Ziel → Ergebnis
    if (s.finished && r.phase === 'race') {
      r.phase = 'done'; r.finishT = 0;
    }
    if (r.phase === 'done') {
      r.finishT += dt;
      if (!r.online && r.finishT > 1.8 && !r.resultShown) { r.resultShown = true; this.showSoloResults(); }
    }

    // Popups
    for (const p of this.popups) { p.life -= dt; p.y -= dt * 0.8; }
    this.popups = this.popups.filter((p) => p.life > 0);

    this.ui.updateHud({ time: s.time, coins: s.totalCoins, progress: s.progress, speed: b.speed, nitro: b.nitro / b.nitroCap, cp: s.level.checkpointReached, oppProgress, fps: this.save.data.settings.showFps ? this.fps : 0 });
  }

  respawn() {
    const r = this.race;
    if (!r || r.session.finished) return;
    r.session.respawn(true);
    r.tumble = null;
  }

  pause() {
    if (!this.race) return;
    this.paused = true;
    this.ui.showPause(this.race.online);
  }
  resume() {
    this.paused = false;
    this.ui.closeOverlay();
  }

  onRaceEvent(e) {
    const r = this.race;
    if (!r) return;
    const s = r.session, b = s.bike, P = this.particles, A = this.audio;
    switch (e.type) {
      case 'coin':
        A.sfx('coin');
        P.burst(6, () => ({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.8) * 4, life: 0.5, size: 0.14, color: '#ffe066', kind: 'star', vr: 6, g: 4 }));
        break;
      case 'coinBoost':
        A.sfx('coinBoost'); this.popup('MÜNZREGEN!', e.x, e.y - 1.5, '#ffd23f');
        P.burst(30, () => ({ x: e.x, y: e.y, vx: (Math.random() - 0.3) * 12, vy: -Math.random() * 10, life: 1, size: 0.16, color: '#ffd23f', kind: 'star', g: 12, vr: 8 }));
        break;
      case 'boost':
        A.sfx('boost'); this.camera.addShake(0.35);
        P.burst(18, () => ({ x: b.c.x - 1, y: b.c.y + Math.random() * 0.8, vx: -8 - Math.random() * 8, vy: (Math.random() - 0.5) * 2, life: 0.4, size: 0.05, color: '#7df9ff', kind: 'spark' }));
        break;
      case 'jumpPad':
        A.sfx('jumpPad'); this.camera.addShake(0.3);
        P.burst(16, () => ({ x: e.x + (Math.random() - 0.5) * 2, y: e.y, vx: (Math.random() - 0.5) * 3, vy: -6 - Math.random() * 6, life: 0.6, size: 0.08, color: '#ffb000', kind: 'spark', g: 10 }));
        break;
      case 'nitroPickup':
        A.sfx('nitroPickup'); this.popup('+NITRO', e.x, e.y - 1, '#ff6b6b');
        break;
      case 'bounce':
        A.sfx('bounce');
        break;
      case 'land':
        if (e.airTime > 0.35) {
          A.sfx('land', { impact: e.impact });
          if (e.impact > 6) this.camera.addShake(Math.min(0.8, e.impact * 0.05));
          for (const w of b.wheels) {
            const col = surf(w.surf).particle;
            P.burst(8, () => ({ x: w.x, y: w.y + w.r * 0.9, vx: (Math.random() - 0.5) * 5, vy: -Math.random() * 3, life: 0.6, size: 0.12, color: col, kind: 'smoke', grow: 0.4 }));
          }
          if (e.airTime > 1.2 && !b.crashed) this.popup(`${e.dist.toFixed(0)} m Sprung!`, b.c.x, b.c.y - 2.2, '#9ff6ff', 0.45);
        }
        break;
      case 'crash': {
        A.sfx(e.reason === 'water' ? 'splash' : 'crash');
        this.camera.addShake(1);
        const hp = b.headPos;
        r.tumble = { x: hp.x, y: hp.y, vx: b.c.vx * 0.7, vy: b.c.vy - 5, a: b.c.a, va: (Math.random() - 0.5) * 14 };
        if (e.reason === 'water') {
          P.burst(40, () => ({ x: e.x + (Math.random() - 0.5) * 2, y: e.y, vx: (Math.random() - 0.5) * 6, vy: -4 - Math.random() * 7, life: 0.9, size: 0.1, color: '#bfe9ff', kind: 'dot', g: 14 }));
        } else {
          P.burst(24, () => ({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 7, life: 0.8, size: 0.1, color: Math.random() < 0.5 ? '#ffd27a' : '#cfd3d8', kind: Math.random() < 0.5 ? 'spark' : 'chunk', g: 14, vr: 10 }));
          P.burst(10, () => ({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 2, life: 1, size: 0.3, color: '#9a8a7a', kind: 'smoke', grow: 0.8 }));
        }
        this.popup(['AUTSCH!', 'BRUCHLANDUNG!', 'UPS!'][Math.floor(Math.random() * 3)], b.c.x, b.c.y - 2, '#ff6b6b', 0.6);
        break;
      }
      case 'respawn':
        r.tumble = null;
        A.sfx(e.rebirth ? 'rebirth' : 'respawn');
        P.burst(e.rebirth ? 50 : 20, () => ({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6, life: 0.7, size: e.rebirth ? 0.35 : 0.1, color: e.rebirth ? '#ff8a00' : '#ffffff', kind: e.rebirth ? 'flame' : 'star', vr: 5 }));
        if (e.rebirth) this.popup('WIEDERGEBURT!', e.x, e.y - 2, '#ffb300');
        break;
      case 'checkpoint':
        A.sfx('checkpoint');
        this.ui.centerText('CHECKPOINT!', 'banner');
        P.burst(40, () => ({ x: e.x, y: e.y - 3.2, vx: (Math.random() - 0.5) * 10, vy: -Math.random() * 8, life: 1.4, size: 0.12, color: ['#ffd23f', '#3ddc84', '#3aa6ff', '#ff4d6d'][Math.floor(Math.random() * 4)], kind: 'chunk', g: 9, vr: 12 }));
        break;
      case 'finish':
        A.sfx('finish');
        this.ui.centerText('ZIEL!', 'banner');
        P.burst(80, () => ({ x: e.x, y: e.y - 4.5, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 10, life: 2, size: 0.14, color: ['#ffd23f', '#3ddc84', '#3aa6ff', '#ff4d6d', '#fff'][Math.floor(Math.random() * 5)], kind: 'chunk', g: 8, vr: 12 }));
        if (r.online) { this.net.send({ t: 'finish', time: s.time }); r.waitingResult = true; setTimeout(() => { if (this.race === r && r.waitingResult) this.ui.centerText(r.oppFinished ? 'Ergebnis wird geprüft …' : 'Warte auf Gegner …', 'banner'); }, 1700); }
        break;
      case 'stunt': {
        A.sfx('stunt');
        const name = e.dir < 0 ? 'RÜCKWÄRTSSALTO' : 'VORWÄRTSSALTO';
        this.popup(`${e.flips > 1 ? e.flips + '× ' : ''}${name}! +${e.bonus}`, b.c.x, b.c.y - 2.4, '#ffd23f', 0.6);
        break;
      }
      case 'crumble':
        A.sfx('crumble');
        P.burst(8, () => ({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 3, vy: Math.random() * 2, life: 1, size: 0.12, color: '#8a5a32', kind: 'chunk', g: 14, vr: 6 }));
        break;
      case 'rumble': A.sfx('rumble'); this.camera.addShake(0.3); break;
      case 'rockLand':
        A.sfx('rockLand'); this.camera.addShake(0.5);
        P.burst(12, () => ({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 5, vy: -Math.random() * 3, life: 0.8, size: 0.25, color: '#a49d92', kind: 'smoke', grow: 0.6 }));
        break;
    }
  }

  popup(text, x, y, color, size = 0.55) {
    this.popups.push({ text, x, y, color, life: 1.4, size });
  }

  spawnBikeParticles(s, dt, inp) {
    const b = s.bike, P = this.particles, ab = s.abilities;
    if (b.crashed) return;
    const rear = b.wheels[0];
    const c = b.c, cos = Math.cos(c.a), sin = Math.sin(c.a);
    const q = this.particles.scale;
    if (rear.contact && inp.throttle > 0 && b.speed > 2 && Math.random() < 0.5 * q) {
      const sf = surf(rear.surf);
      P.spawn({ x: rear.x - 0.2, y: rear.y + rear.r * 0.8, vx: -b.c.vx * 0.2 - Math.random() * 2, vy: -Math.random() * 2, life: 0.5, size: 0.08 + Math.random() * 0.08, color: sf.particle, kind: rear.surf === 'mud' ? 'chunk' : 'smoke', grow: 0.3, g: rear.surf === 'mud' ? 10 : 0, vr: 4 });
    }
    const ex = c.x + cos * -0.95 - sin * 0.05, ey = c.y + sin * -0.95 + cos * 0.05;
    if (b.nitroActive || b.boostTimer > 0) {
      for (let i = 0; i < 2; i++) P.spawn({ x: ex, y: ey, vx: -cos * 8 + c.vx * 0.6, vy: -sin * 8 + c.vy * 0.6 + (Math.random() - 0.5), life: 0.25, size: 0.25 + Math.random() * 0.15, color: b.nitroActive ? '#ff8a00' : '#34e7ff', kind: 'flame' });
    }
    if (ab.ghostTrail && b.speed > 6 && Math.random() < 0.6 * q) P.spawn({ x: c.x - cos * 0.9, y: c.y - sin * 0.9 + (Math.random() - 0.5) * 0.6, vx: c.vx * 0.3, vy: -0.5, life: 0.8, size: 0.25, color: '#7df9ff', kind: 'smoke', grow: 0.3 });
    if (ab.boneDust && rear.contact && b.speed > 4 && Math.random() < 0.3 * q) P.spawn({ x: rear.x, y: rear.y + 0.2, vx: -Math.random() * 3, vy: -Math.random() * 2, life: 0.6, size: 0.05, color: '#e8e1cf', kind: 'dot', g: 6 });
    if (ab.flames && Math.random() < 0.7 * q) P.spawn({ x: c.x - cos * 0.6 + (Math.random() - 0.5) * 0.5, y: c.y - sin * 0.6 - 0.2, vx: -cos * 2 + c.vx * 0.5, vy: -1.5, life: 0.35, size: 0.18, color: '#ff6a00', kind: 'flame' });
    if (s.bikeDef.visual.type === 'jet' && inp.throttle > 0 && Math.random() < 0.5 * q) P.spawn({ x: ex, y: ey - 0.05, vx: -cos * 6 + c.vx * 0.7, vy: -sin * 6 + c.vy * 0.7, life: 0.2, size: 0.04, color: '#ffcc00', kind: 'spark' });
  }

  showSoloResults() {
    const r = this.race, s = r.session;
    const res = this.progress.recordResult(r.def, { time: s.finishTime, coins: s.coins, bonusCoins: s.bonusCoins, crashes: s.crashes });
    this.progress.recordStats({ ...s.stats, crashes: s.crashes });
    r.statsRecorded = true;
    const tips = improvementTips(r.def, { time: s.finishTime, crashes: s.crashes, coins: s.coins, totalCoins: s.level.totalCoins, nitroUnused: s.bike.nitro > 0.3, flips: s.stats.flips }, res);
    const idx = r.world.tracks.indexOf(r.def);
    const next = r.world.tracks[idx + 1];
    for (const nb of res.unlockedBikes || []) this.ui.toast(`🔓 ${nb.name} freigeschaltet!`, 'good');
    this.ui.showResults({ def: r.def, time: s.finishTime, coins: s.coins, totalCoins: s.level.totalCoins, crashes: s.crashes, flips: s.stats.flips, bonusCoins: s.bonusCoins, stats: s.stats, res, tips, nextTrack: next && this.progress.isTrackUnlocked(r.world, next) ? next.id : null });
  }

  // ================================================================ AKTIONEN (UI)
  action(name, data) {
    switch (name) {
      case 'go': return this.go(data.to, data);
      case 'back': return this.go('main');
      case 'startTrack': return this.startRace(data.track);
      case 'lockedTrack': return this.ui.toast('Schließe zuerst die vorherige Strecke ab.', 'bad');
      case 'lockedWorld': this.audio.sfx('error'); return this.ui.toast('Vulkanland ist gesperrt – kommt in einem zukünftigen Update!', 'bad');
      case 'garageSel': return this.ui.showGarage(data.bike);
      case 'selectBike':
        if (this.progress.selectBike(data.bike)) { this.ui.toast(`${getBike(data.bike).name} ausgewählt`, 'good'); this.startMenuScene(); }
        return this.ui.showGarage(data.bike);
      case 'buyBike': {
        const res = this.progress.buyBike(data.bike);
        if (res.ok) { this.audio.sfx('buy'); this.progress.selectBike(data.bike); this.ui.toast(`${getBike(data.bike).name} gehört dir!`, 'good'); this.startMenuScene(); }
        else { this.audio.sfx('error'); this.ui.toast(res.reason === 'coins' ? 'Nicht genug Münzen.' : 'Freischaltbedingung nicht erfüllt.', 'bad'); }
        return this.ui.showGarage(data.bike);
      }
      case 'toggleSetting': {
        const k = data.key; this.setSetting(k, !this.save.data.settings[k]);
        return this.ui.showSettings();
      }
      case 'avatar': this.save.data.profile.avatar = Number(data.i); this.save.save(); return this.ui.showSettings();
      case 'resetSave':
        return this.ui.confirm('Spielstand zurücksetzen?', 'Alle Münzen, Motorräder, Bestzeiten und Statistiken werden gelöscht. Das kann nicht rückgängig gemacht werden.', () => {
          this.save.reset(); this.audio.applySettings(this.save.data.settings); this.startMenuScene(); this.ui.showSettings(); this.ui.toast('Spielstand zurückgesetzt');
        }, 'Löschen');
      case 'pause': return this.pause();
      case 'resume': return this.resume();
      case 'restart': { const id = this.race && this.race.def.id; this.cleanupRace(); this.ui.closeOverlay(); return id && this.startRace(id); }
      case 'respawn': this.resume(); return this.respawn();
      case 'quitRace': return this.quitRace();
      // ---- Online
      case 'onlineBack': this.net.disconnect(); return this.go('main');
      case 'olQueue': this.net.send({ t: 'queue', bike: this.onlineBike() }); return;
      case 'olQueueAgain': this.ui.closeOverlay(); this.go('online'); setTimeout(() => this.net.send({ t: 'queue', bike: this.onlineBike() }), 300); return;
      case 'olCreateRoom': this.net.send({ t: 'createRoom', bike: this.onlineBike() }); return;
      case 'olJoinRoom': {
        const code = (document.getElementById('ol-code') || {}).value || '';
        if (!/^\d{4}$/.test(code.trim())) return this.ui.toast('Bitte einen 4-stelligen Code eingeben.', 'bad');
        this.net.send({ t: 'joinRoom', code: code.trim(), bike: this.onlineBike() }); return;
      }
      case 'olCancel': this.net.send({ t: 'cancel' }); this.ui.closeOverlay(); return;
      case 'olReconnect': {
        const url = ((document.getElementById('ol-url') || {}).value || '').trim();
        this.save.data.settings.serverUrl = url; this.save.save();
        this.net.disconnect();
        this.net.connect(this.save.data.profile, url || null);
        return;
      }
      case 'olLobbyBike': this.net.send({ t: 'lobbyBike', bike: data.bike }); return;
      case 'olReady': this.net.send({ t: 'ready', ready: !(this.lobby && this.lobby.you.ready) }); return;
      case 'olLeave': this.net.send({ t: 'leave' }); this.lobby = null; return this.go('online');
      case 'olExit': this.ui.closeOverlay(); this.cleanupRace(); this.startMenuScene(); return this.go('online');
    }
  }

  go(to, data = {}) {
    if (this.mode !== 'menu') { this.cleanupRace(); this.startMenuScene(); }
    switch (to) {
      case 'main': return this.ui.showMain();
      case 'tracks': return this.ui.showTracks(data.world || 'greenland');
      case 'garage': return this.ui.showGarage();
      case 'worlds': return this.ui.showWorlds();
      case 'stats': return this.ui.showStats();
      case 'settings': return this.ui.showSettings();
      case 'online':
        this.ui.showOnline(this.onlineState);
        if (!this.net.connected) this.net.connect(this.save.data.profile, this.save.data.settings.serverUrl || null);
        else this.net.send({ t: 'leaderboard' });
        return;
    }
  }

  quitRace() {
    const r = this.race;
    this.ui.closeOverlay();
    this.paused = false;
    if (r && r.online) { this.net.send({ t: 'leave' }); this.cleanupRace(); this.startMenuScene(); return this.go('online'); }
    const world = r ? r.world.id : 'greenland';
    this.cleanupRace();
    this.startMenuScene();
    this.ui.showTracks(world);
  }

  setSetting(k, v) {
    const st = this.save.data.settings;
    st[k] = v;
    this.save.save();
    this.audio.applySettings(st);
    if (k === 'quality') { this.renderer.setQuality(v); this.particles.scale = v === 'low' ? 0.4 : 1; this.renderer.terrain.themeKey = ''; this.startMenuScene(); }
  }
  setName(n) {
    n = String(n || '').replace(/[<>&"'`]/g, '').trim().slice(0, 16);
    if (!n) return;
    this.save.data.profile.name = n; this.save.save();
    this.ui.toast('Name gespeichert', 'good');
  }

  onlineBike() {
    const sel = document.getElementById('ol-bike');
    return sel ? sel.value : this.save.data.selectedBike;
  }
  selectOnlineBike(id) { this.progress.selectBike(id); }

  // ================================================================ NETZWERK
  setupNet() {
    const n = this.net;
    n.on('status', (m) => {
      this.onlineState = { ...this.onlineState, status: m.state, msg: m.msg || '', profile: m.profile || this.onlineState.profile };
      if (m.profile) Object.assign(this.save.data.online, { rating: m.profile.rating, wins: m.profile.wins, losses: m.profile.losses });
      if (this.ui.current === 'online') { this.ui.showOnline(this.onlineState); if (m.state === 'online') n.send({ t: 'leaderboard' }); }
      if (m.state === 'reconnecting' && this.race && this.race.online) this.ui.toast('Verbindung verloren – verbinde neu …', 'bad');
    });
    n.on('error', (m) => this.ui.toast(m.msg || 'Serverfehler', 'bad'));
    n.on('leaderboard', (m) => this.ui.showLeaderboard(m.list || []));
    n.on('queued', () => this.ui.showSearching());
    n.on('roomCreated', (m) => this.ui.showSearching(m.code));
    n.on('cancelled', () => this.ui.closeOverlay());
    n.on('match', (m) => { this.lobby = m; this.audio.sfx('checkpoint'); this.ui.showLobby(m); });
    n.on('lobby', (m) => { this.lobby = m; if (this.ui.current === 'lobby') this.ui.showLobby(m); });
    n.on('countdown', (m) => {
      this.lobby = null;
      this.startRace(m.track, { online: true, startAt: m.startAt, bike: m.you.bike, opp: { name: m.opponent.name, bike: m.opponent.bike } });
    });
    n.on('resume', (m) => {
      if (m.phase === 'lobby') { this.lobby = m; this.ui.showLobby(m); }
      else if ((m.phase === 'race' || m.phase === 'countdown') && !(this.race && this.race.online)) {
        this.startRace(m.track, { online: true, startAt: m.startAt, bike: m.you.bike, opp: { name: m.opponent.name, bike: m.opponent.bike } });
      }
      this.ui.toast('Wieder verbunden', 'good');
    });
    n.on('opp', (m) => this.oppBuf.push(m, performance.now()));
    n.on('oppFinish', (m) => { if (this.race) { this.race.oppFinished = true; this.ui.toast(`Gegner im Ziel: ${m.time.toFixed(2)} s`, 'bad'); } });
    n.on('oppDisconnected', (m) => this.ui.toast(`Gegner hat die Verbindung verloren (${Math.round(m.grace / 1000)} s Wartezeit)`, 'bad'));
    n.on('oppReconnected', () => this.ui.toast('Gegner ist wieder da', 'good'));
    n.on('finishRejected', () => this.ui.toast('Zielzeit wurde vom Server nicht anerkannt.', 'bad'));
    n.on('result', (m) => {
      const local = this.race ? { crashes: this.race.session.crashes } : { crashes: 0 };
      if (m.reward > 0) this.progress.addCoins(m.reward);
      Object.assign(this.save.data.online, { rating: m.profile.rating, wins: m.profile.wins, losses: m.profile.losses });
      if (m.result !== 'cancelled') { this.save.data.stats.onlineMatches++; if (m.result === 'win') this.save.data.stats.onlineWins++; }
      this.save.save();
      if (this.race && this.race.online) { this.race.waitingResult = false; this.cleanupRace(); }
      this.lobby = null;
      if (m.result === 'cancelled' && this.ui.current !== 'hud') { this.ui.toast('Match abgebrochen', 'bad'); this.go('online'); return; }
      this.ui.showOnlineResult(m, local);
      this.audio.sfx(m.result === 'win' ? 'finish' : 'error');
    });
  }

  // ================================================================ HAUPTSCHLEIFE
  frame(t) {
    const dt = Math.min(0.05, Math.max(0.001, (t - this.last) / 1000));
    this.last = t;
    this.time += dt;
    this._fpsAcc += dt; this._fpsN++;
    if (this._fpsAcc > 0.5) { this.fps = Math.round(this._fpsN / this._fpsAcc); this._fpsAcc = 0; this._fpsN = 0; }

    let scene;
    if (this.mode === 'race' && this.race) {
      this.updateRace(dt);
      const r = this.race;
      if (r) {
        const s = r.session, b = s.bike;
        const bikes = [];
        if (r.online && r.opp) {
          const op = this.oppBuf.sample(performance.now());
          if (op) bikes.push({ def: getBike(r.opp.bike), pose: { ...op, time: this.time, throttle: 0.6 }, alpha: 0.55, name: r.opp.name, groundY: r.track.rideY(op.x) });
        }
        bikes.push({ def: r.bike, pose: poseFromBody(b, this.time, s.bike.input.throttle), tumble: r.tumble, groundY: r.track.rideY(b.c.x) });
        scene = { track: r.track, level: s.level, camera: this.camera, particles: this.particles, time: this.time, bikes, popups: this.popups };
      }
    }
    if (!scene) {
      if (this.mode !== 'menu' || !this.menuSession) this.startMenuScene();
      this.updateMenuScene(dt);
      const s = this.menuSession;
      scene = { track: s.track, level: s.level, camera: this.camera, particles: this.particles, time: this.time, bikes: [{ def: s.bikeDef, pose: poseFromBody(s.bike, this.time, 1), groundY: s.track.rideY(s.bike.c.x) }], popups: [] };
    }
    this.particles.update(dt);
    this.renderer.render(scene);
    if (this.mode === 'race' && Math.floor(this.time) % 15 === 0) this.save.saveSoon();
    this.input.endFrame();
    requestAnimationFrame((tt) => this.frame(tt));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  try {
    window.game = new App();
  } catch (e) {
    console.error(e);
    document.getElementById('loading').innerHTML = `<div style="padding:30px;max-width:600px;color:#fff">Fehler beim Starten: ${e.message}</div>`;
  }
});
