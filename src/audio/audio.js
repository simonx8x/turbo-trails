/*
 * AUDIO SYSTEM (Web Audio API, vollständig synthetisch – keine externen Dateien)
 *  - Motorklang pro Motorrad (Drehzahl-/Gangabhängig, eigene Klangfarbe)
 *  - Soundeffekte (Münzen, Booster, Landung, Sturz, Checkpoint …)
 *  - Umgebung (Wind, Vögel, Wasser, Reifenrollen)
 *  - Musik-Sequencer mit eigenen Stücken für Menü, Grünland und Boss
 */
import { MUSIC } from './music-data.js';

export class AudioSystem {
  constructor() {
    this.ctx = null;
    this.settings = { music: 0.6, sfx: 0.8, musicOn: true, sfxOn: true };
    this.engine = null;
    this.musicTrack = null;
    this.ambient = null;
  }

  /** Muss nach einer Nutzer-Interaktion aufgerufen werden. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -12; this.comp.ratio.value = 4;
    this.comp.connect(ctx.destination);
    this.master = ctx.createGain(); this.master.connect(this.comp);
    this.musicBus = ctx.createGain(); this.musicBus.connect(this.master);
    this.sfxBus = ctx.createGain(); this.sfxBus.connect(this.master);
    this.noiseBuf = this._noise(2);
    this.applySettings(this.settings);
    if (this._pendingMusic) this.playMusic(this._pendingMusic);
  }

  applySettings(s) {
    Object.assign(this.settings, s);
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(this.settings.musicOn ? this.settings.music * 0.55 : 0, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(this.settings.sfxOn ? this.settings.sfx : 0, t, 0.05);
  }

  _noise(sec) {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }
  _noiseSrc(loop = true) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = loop;
    s.loopStart = Math.random(); s.loopEnd = 1.9;
    return s;
  }

  // ------------------------------------------------------------ MOTOR
  startEngine(bike) {
    this.stopEngine();
    if (!this.ctx) return;
    this.engine = new EngineSound(this, bike.audio);
  }
  updateEngine(state) { if (this.engine) this.engine.update(state); }
  stopEngine() { if (this.engine) { this.engine.stop(); this.engine = null; } }

  // ------------------------------------------------------------ UMGEBUNG
  startAmbient(kind = 'greenland') {
    this.stopAmbient();
    if (!this.ctx) return;
    const ctx = this.ctx, out = ctx.createGain(); out.gain.value = 1; out.connect(this.sfxBus);
    const wind = this._noiseSrc(); const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.Q.value = 0.6; wf.frequency.value = 500;
    const wg = ctx.createGain(); wg.gain.value = 0.02; wind.connect(wf).connect(wg).connect(out); wind.start();
    const roll = this._noiseSrc(); const rf = ctx.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 300;
    const rg = ctx.createGain(); rg.gain.value = 0; roll.connect(rf).connect(rg).connect(out); roll.start();
    const water = this._noiseSrc(); const af = ctx.createBiquadFilter(); af.type = 'lowpass'; af.frequency.value = 900;
    const ag = ctx.createGain(); ag.gain.value = 0; water.connect(af).connect(ag).connect(out); water.start();
    const skid = this._noiseSrc(); const sf = ctx.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 2200; sf.Q.value = 2;
    const sg = ctx.createGain(); sg.gain.value = 0; skid.connect(sf).connect(sg).connect(out); skid.start();
    this.ambient = { out, wind, wf, wg, roll, rf, rg, water, ag, skid, sg, kind, nextBird: ctx.currentTime + 2 };
  }
  updateAmbient({ speed, grounded, surface, nearWater, skidding }) {
    const a = this.ambient; if (!a) return;
    const t = this.ctx.currentTime;
    a.wg.gain.setTargetAtTime(0.015 + Math.min(0.12, speed * speed * 0.00012), t, 0.2);
    a.wf.frequency.setTargetAtTime(350 + speed * 30, t, 0.2);
    const rollG = grounded ? Math.min(0.12, speed * 0.004) * (surface === 'mud' ? 1.6 : surface === 'wood' ? 1.3 : 1) : 0;
    a.rg.gain.setTargetAtTime(rollG, t, 0.05);
    a.rf.frequency.setTargetAtTime(surface === 'mud' ? 180 : surface === 'wood' ? 700 : surface === 'stone' ? 900 : 380, t, 0.1);
    a.ag.gain.setTargetAtTime(nearWater ? 0.06 * nearWater : 0, t, 0.3);
    a.sg.gain.setTargetAtTime(skidding ? 0.07 : 0, t, 0.04);
    if (a.kind === 'greenland' && t > a.nextBird) { this.bird(); a.nextBird = t + 1.5 + Math.random() * 4; }
  }
  stopAmbient() {
    const a = this.ambient; if (!a) return;
    for (const s of [a.wind, a.roll, a.water, a.skid]) try { s.stop(); } catch (e) { /* bereits gestoppt */ }
    a.out.disconnect();
    this.ambient = null;
  }

  bird() {
    const ctx = this.ctx, t = ctx.currentTime;
    const n = 2 + Math.floor(Math.random() * 4);
    const base = 2200 + Math.random() * 1800;
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      const st = t + i * 0.11;
      o.frequency.setValueAtTime(base, st); o.frequency.exponentialRampToValueAtTime(base * (1.3 + Math.random() * 0.4), st + 0.05); o.frequency.exponentialRampToValueAtTime(base * 0.9, st + 0.09);
      g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(0.025, st + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, st + 0.1);
      o.connect(g).connect(this.sfxBus); o.start(st); o.stop(st + 0.12);
    }
  }

  // ------------------------------------------------------------ EFFEKTE
  sfx(name, opt = {}) {
    if (!this.ctx || !this.settings.sfxOn) return;
    const f = SFX[name];
    if (f) f(this, this.ctx.currentTime, opt);
  }

  tone(type, f0, f1, t, dur, vol, out = this.sfxBus, attack = 0.005) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
    return o;
  }
  noise(t, dur, vol, ftype = 'lowpass', f0 = 1000, f1 = null, q = 1, out = this.sfxBus) {
    const ctx = this.ctx, s = this._noiseSrc(false), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    fl.type = ftype; fl.frequency.setValueAtTime(f0, t); fl.Q.value = q;
    if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }

  // ------------------------------------------------------------ MUSIK
  playMusic(name) {
    if (!this.ctx) { this._pendingMusic = name; return; }
    if (this.musicTrack && this.musicTrack.name === name) return;
    this.stopMusic();
    const song = MUSIC[name];
    if (!song) return;
    this.musicTrack = new Sequencer(this, song, name);
  }
  stopMusic() {
    if (this.musicTrack) { this.musicTrack.stop(); this.musicTrack = null; }
  }
}

// ================================================================ MOTOR
class EngineSound {
  constructor(sys, cfg) {
    this.sys = sys; this.cfg = cfg;
    const ctx = sys.ctx;
    this.out = ctx.createGain(); this.out.gain.value = 0;
    this.filter = ctx.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = cfg.filter; this.filter.Q.value = 2;
    this.shaper = ctx.createWaveShaper(); this.shaper.curve = distCurve(cfg.kind === 'ethereal' || cfg.kind === 'turbine' ? 0.5 : 6 + cfg.rough * 18);
    this.filter.connect(this.shaper).connect(this.out).connect(sys.sfxBus);
    this.mix = ctx.createGain(); this.mix.gain.value = 0.5; this.mix.connect(this.filter);
    // Tremolo (Zündtakt) für Ein-/Zweizylinder
    this.trem = ctx.createGain(); this.trem.gain.value = 1; this.trem.connect(this.mix);
    this.lfo = ctx.createOscillator(); this.lfo.type = 'square';
    this.lfoDepth = ctx.createGain(); this.lfoDepth.gain.value = cfg.cyl === 1 ? 0.45 * cfg.rough + 0.15 : cfg.cyl === 2 ? 0.25 : 0;
    this.lfo.connect(this.lfoDepth).connect(this.trem.gain); this.lfo.start();
    this.oscs = [];
    const add = (type, mul, vol) => {
      const o = ctx.createOscillator(); o.type = type; const g = ctx.createGain(); g.gain.value = vol;
      o.connect(g).connect(this.trem); o.start(); this.oscs.push({ o, mul, g });
    };
    switch (cfg.kind) {
      case 'ethereal':
        add('sine', 1, 0.5); add('triangle', 1.5, 0.25); add('sine', 3.01, 0.12); add('sine', 0.5, 0.3);
        this.vib = ctx.createOscillator(); this.vib.frequency.value = 5.5; this.vibG = ctx.createGain(); this.vibG.gain.value = 6;
        this.vib.connect(this.vibG); for (const x of this.oscs) this.vibG.connect(x.o.frequency); this.vib.start();
        break;
      case 'turbine':
        add('sine', 2, 0.35); add('sine', 2.97, 0.15); add('triangle', 1, 0.2);
        break;
      case 'twostroke':
        add('square', 1, 0.3); add('sawtooth', 2.01, 0.2); add('square', 0.5, 0.15);
        break;
      case 'inline4':
        add('sawtooth', 1, 0.3); add('sawtooth', 2, 0.18); add('square', 0.5, 0.12); add('sawtooth', 1 + cfg.detune / 1000, 0.18);
        break;
      default:
        add('sawtooth', 1, 0.35); add('square', 0.5, 0.25); add('sawtooth', 1 + cfg.detune / 500, 0.2);
    }
    // Rauschen (Ansaug/Auspuff)
    this.nz = sys._noiseSrc(); this.nzF = ctx.createBiquadFilter(); this.nzF.type = 'bandpass'; this.nzF.Q.value = 1.2;
    this.nzG = ctx.createGain(); this.nzG.gain.value = 0;
    this.nz.connect(this.nzF).connect(this.nzG).connect(this.filter); this.nz.start();
    this.lastThrottle = 0; this.popT = 0;
    this.out.gain.setTargetAtTime(0.16, ctx.currentTime, 0.2);
  }
  update({ rpm, throttle, load = 0, boost = false, crashed = false }) {
    const ctx = this.sys.ctx, t = ctx.currentTime, c = this.cfg;
    const f = c.base + (c.top - c.base) * rpm;
    for (const x of this.oscs) x.o.frequency.setTargetAtTime(f * x.mul, t, 0.03);
    this.lfo.frequency.setTargetAtTime(f * 0.5, t, 0.03);
    this.filter.frequency.setTargetAtTime(c.filter * (0.35 + rpm * 0.8 + throttle * 0.5), t, 0.05);
    const nzAmt = c.kind === 'turbine' ? 0.25 * throttle + 0.05 : c.rough * 0.12 * (0.3 + throttle);
    this.nzG.gain.setTargetAtTime(crashed ? 0 : nzAmt + (boost ? 0.25 : 0), t, 0.05);
    this.nzF.frequency.setTargetAtTime(f * 3 + (boost ? 1200 : 0), t, 0.05);
    const vol = crashed ? 0.02 : 0.08 + throttle * 0.1 + rpm * 0.06;
    this.out.gain.setTargetAtTime(vol, t, 0.06);
    // Fehlzündungen beim Gaswegnehmen
    if (c.backfire > 0 && this.lastThrottle > 0.6 && throttle < 0.2 && rpm > 0.5 && Math.random() < c.backfire && t > this.popT) {
      this.popT = t + 0.25;
      for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) this.sys.noise(t + i * 0.06, 0.05, 0.25, 'bandpass', 900, null, 0.8);
    }
    this.lastThrottle = throttle;
  }
  stop() {
    const t = this.sys.ctx.currentTime;
    this.out.gain.setTargetAtTime(0, t, 0.08);
    setTimeout(() => {
      try { for (const x of this.oscs) x.o.stop(); this.lfo.stop(); this.nz.stop(); if (this.vib) this.vib.stop(); } catch (e) { /* ok */ }
      this.out.disconnect();
    }, 500);
  }
}

function distCurve(k) {
  const n = 1024, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i * 2) / n - 1; c[i] = ((1 + k) * x) / (1 + k * Math.abs(x)); }
  return c;
}

// ================================================================ EFFEKTE
const SFX = {
  coin(a, t) { a.tone('square', 988, 988, t, 0.07, 0.06); a.tone('square', 1319, 1319, t + 0.06, 0.16, 0.06); },
  coinBoost(a, t) { for (let i = 0; i < 6; i++) a.tone('triangle', 880 * Math.pow(1.122, i * 2), null, t + i * 0.05, 0.15, 0.08); },
  boost(a, t) { a.noise(t, 0.6, 0.35, 'bandpass', 400, 3000, 2); a.tone('sawtooth', 220, 880, t, 0.4, 0.05); },
  nitroPickup(a, t) { a.tone('triangle', 660, 1320, t, 0.18, 0.12); a.tone('triangle', 990, 1980, t + 0.08, 0.2, 0.08); },
  nitro(a, t) { a.noise(t, 0.5, 0.25, 'lowpass', 300, 2500, 1); },
  jumpPad(a, t) { a.tone('sine', 180, 720, t, 0.35, 0.25); a.noise(t, 0.2, 0.15, 'highpass', 2000); },
  bounce(a, t) { const o = a.tone('sine', 140, 420, t, 0.45, 0.28); o.frequency.setValueAtTime(140, t); },
  land(a, t, o) { const v = Math.min(0.5, 0.08 + (o.impact || 0) * 0.04); a.tone('sine', 110, 40, t, 0.25, v); a.noise(t, 0.12, v * 0.6, 'lowpass', 600); },
  crash(a, t) {
    a.noise(t, 0.6, 0.6, 'lowpass', 2500, 200, 0.7);
    a.tone('sine', 90, 30, t, 0.4, 0.5);
    for (let i = 0; i < 4; i++) a.tone('square', 300 + Math.random() * 900, 150, t + 0.05 + i * 0.07, 0.12, 0.05);
  },
  splash(a, t) { a.noise(t, 0.7, 0.5, 'highpass', 600, 3000, 0.5); a.tone('sine', 300, 80, t, 0.3, 0.2); },
  checkpoint(a, t) { [523, 659, 784, 1047].forEach((f, i) => a.tone('triangle', f, null, t + i * 0.09, 0.35, 0.12)); },
  finish(a, t) { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => a.tone(i > 3 ? 'square' : 'triangle', f, null, t + i * 0.11, 0.4, i > 3 ? 0.05 : 0.12)); },
  countdown(a, t) { a.tone('square', 440, null, t, 0.18, 0.08); },
  go(a, t) { a.tone('square', 880, null, t, 0.45, 0.1); a.tone('square', 1320, null, t, 0.45, 0.05); },
  click(a, t) { a.tone('triangle', 1200, 900, t, 0.05, 0.08); },
  hover(a, t) { a.tone('sine', 1800, null, t, 0.03, 0.03); },
  buy(a, t) { [784, 988, 1175, 1568].forEach((f, i) => a.tone('triangle', f, null, t + i * 0.07, 0.25, 0.1)); a.noise(t, 0.3, 0.1, 'highpass', 4000); },
  error(a, t) { a.tone('square', 200, 150, t, 0.2, 0.08); },
  stunt(a, t) { for (let i = 0; i < 5; i++) a.tone('sine', 700 + i * 220, null, t + i * 0.04, 0.2, 0.07); },
  crumble(a, t) { a.noise(t, 0.35, 0.25, 'bandpass', 500, 150, 1); a.tone('triangle', 160, 60, t, 0.2, 0.1); },
  rumble(a, t) { a.noise(t, 1.2, 0.35, 'lowpass', 200, 60, 1); },
  rockLand(a, t) { a.tone('sine', 70, 30, t, 0.4, 0.4); a.noise(t, 0.3, 0.3, 'lowpass', 800); },
  respawn(a, t) { a.tone('sine', 400, 900, t, 0.3, 0.1); },
  rebirth(a, t) { a.noise(t, 0.8, 0.3, 'bandpass', 300, 4000, 1); a.tone('sawtooth', 200, 1200, t, 0.7, 0.06); },
  engineStart(a, t) { a.noise(t, 0.35, 0.2, 'bandpass', 200, 900, 1.2); a.tone('sawtooth', 50, 140, t, 0.5, 0.12); },
};

// ================================================================ MUSIK-SEQUENCER
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

class Sequencer {
  constructor(sys, song, name) {
    this.sys = sys; this.song = song; this.name = name;
    const ctx = sys.ctx;
    this.out = ctx.createGain(); this.out.gain.value = 0; this.out.connect(sys.musicBus);
    this.out.gain.setTargetAtTime(1, ctx.currentTime, 0.8);
    this.delay = ctx.createDelay(); this.delay.delayTime.value = (60 / song.bpm) * 0.75;
    this.fb = ctx.createGain(); this.fb.gain.value = 0.28;
    this.delay.connect(this.fb).connect(this.delay); this.delay.connect(this.out);
    this.step = 0;
    this.next = ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.tick(), 25);
  }
  tick() {
    const ctx = this.sys.ctx, song = this.song;
    const spb = 60 / song.bpm / 4; // 16tel
    while (this.next < ctx.currentTime + 0.12) {
      this.play(this.step, this.next, spb);
      this.next += spb;
      this.step++;
    }
  }
  play(step, t, spb) {
    const song = this.song;
    const bar = Math.floor(step / 16) % song.chords.length;
    const s = step % 16;
    const chord = song.chords[bar];
    const root = song.root + chord[0];
    const a = this.sys;
    const P = song.patterns;
    // Drums
    if (P.kick[s] === 'x') { const o = a.ctx.createOscillator(), g = a.ctx.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15); g.gain.setValueAtTime(0.5 * song.drums, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(g).connect(this.out); o.start(t); o.stop(t + 0.22); }
    if (P.snare[s] === 'x') { a.noise(t, 0.15, 0.18 * song.drums, 'highpass', 1500, null, 0.7, this.out); a.tone('triangle', 220, 160, t, 0.08, 0.06 * song.drums, this.out); }
    if (P.hat[s] === 'x') a.noise(t, 0.04, 0.05 * song.drums, 'highpass', 7000, null, 0.7, this.out);
    // Bass
    if (P.bass[s] !== '.') {
      const oct = P.bass[s] === 'o' ? 12 : 0;
      const f = NOTE(root - 24 + oct);
      const o = a.ctx.createOscillator(), fl = a.ctx.createBiquadFilter(), g = a.ctx.createGain();
      o.type = song.bassWave || 'sawtooth'; o.frequency.value = f;
      fl.type = 'lowpass'; fl.frequency.setValueAtTime(900, t); fl.frequency.exponentialRampToValueAtTime(200, t + spb * 2);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + spb * 2);
      o.connect(fl).connect(g).connect(this.out); o.start(t); o.stop(t + spb * 2.2);
    }
    // Pad (pro Takt)
    if (s === 0) {
      for (const iv of chord.slice(1)) {
        const f = NOTE(root + iv);
        for (const det of [-6, 6]) {
          const o = a.ctx.createOscillator(), g = a.ctx.createGain(), fl = a.ctx.createBiquadFilter();
          o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
          fl.type = 'lowpass'; fl.frequency.value = song.padCut || 1200;
          const len = spb * 16;
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.022 * song.pad, t + len * 0.3); g.gain.linearRampToValueAtTime(0, t + len);
          o.connect(fl).connect(g).connect(this.out); o.start(t); o.stop(t + len + 0.05);
        }
      }
    }
    // Arpeggio / Lead
    const mel = song.melody[bar % song.melody.length];
    const n = mel[s];
    if (n != null && n !== '.') {
      const scale = song.scale;
      const deg = typeof n === 'number' ? n : 0;
      const oct = Math.floor(deg / scale.length);
      const semi = scale[((deg % scale.length) + scale.length) % scale.length] + oct * 12;
      const f = NOTE(song.root + 12 + semi);
      const o = a.ctx.createOscillator(), g = a.ctx.createGain(), fl = a.ctx.createBiquadFilter();
      o.type = song.leadWave || 'square'; o.frequency.value = f;
      fl.type = 'lowpass'; fl.frequency.setValueAtTime(3500, t); fl.frequency.exponentialRampToValueAtTime(600, t + spb * 3);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.045 * song.lead, t + 0.005); g.gain.exponentialRampToValueAtTime(0.001, t + spb * 3);
      o.connect(fl).connect(g); g.connect(this.out); g.connect(this.delay);
      o.start(t); o.stop(t + spb * 3.2);
    }
  }
  stop() {
    clearInterval(this.timer);
    const t = this.sys.ctx.currentTime;
    this.out.gain.setTargetAtTime(0, t, 0.3);
    const out = this.out;
    setTimeout(() => out.disconnect(), 1500);
  }
}
