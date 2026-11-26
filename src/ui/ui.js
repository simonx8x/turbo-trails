/*
 * UI SYSTEM – alle Menüs, HUD und Dialoge (DOM über dem Spiel-Canvas).
 * Aktionen laufen über data-action-Attribute → App-Methoden.
 */
import { WORLDS, isWorldPlayable, loadTrack } from '../world/worlds.js';
import { allBikes, getBike, displayStats } from '../vehicles/vehicle-db.js';
import { renderBikePreview } from '../render/bike-render.js';
import { Background } from '../render/background.js';
import { formatTime } from '../core/math.js';
import { starsForTime } from '../systems/progression.js';
import { VERSION, VERSION_NAME } from '../version.js';

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICONS = {
  play: '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>',
  online: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/></svg>',
  garage: '<svg viewBox="0 0 24 24" fill="none" stroke="#3a2400" stroke-width="2.4" stroke-linecap="round"><circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-6h5l3 6M10 10l-1-3h-2M15 10l2-3h2"/></svg>',
  worlds: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/></svg>',
  stats: '<svg viewBox="0 0 24 24" fill="#fff"><rect x="3" y="12" width="4" height="9" rx="1"/><rect x="10" y="7" width="4" height="14" rx="1"/><rect x="17" y="3" width="4" height="18" rx="1"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2"><circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#ffb08a" stroke-width="2.4"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>',
};
const AVATARS = ['🏍️', '🦊', '🐺', '🦁', '🐸', '🐼', '🦅', '🐲', '👻', '💀', '🔥', '⚡'];

export function starSvg(on) {
  return `<svg class="star ${on ? 'on' : ''}" viewBox="0 0 24 24"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.2 6.1 20.4l1.3-6.5L2.5 9.3l6.6-.8z"/></svg>`;
}
const starsHtml = (n, total = 3) => `<div class="stars">${Array.from({ length: total }, (_, i) => starSvg(i < n)).join('')}</div>`;
const diffHtml = (d, label) => `<div class="diff">${Array.from({ length: 5 }, (_, i) => `<i class="${i < d ? 'on' : ''}"></i>`).join('')}<span>&nbsp;${esc(label)}</span></div>`;

export class UI {
  constructor(app) {
    this.app = app;
    this.root = $('#ui');
    this.current = null;
    this.anim = null;
    this.toasts = document.createElement('div');
    this.toasts.className = 'toast-wrap';
    document.body.appendChild(this.toasts);
    this.root.addEventListener('click', (e) => {
      const el = e.target.closest('[data-action]');
      if (!el || el.disabled) return;
      this.app.audio.sfx('click');
      this.app.action(el.dataset.action, el.dataset, el);
    });
    this.root.addEventListener('mouseover', (e) => {
      const el = e.target.closest('.menu-btn, .btn, .track-card, .bike-card, .world-card');
      if (el && el !== this._hov) { this._hov = el; this.app.audio.sfx('hover'); }
    });
  }

  clear() {
    cancelAnimationFrame(this.anim);
    this.anim = null;
    this.root.innerHTML = '';
    this.current = null;
  }

  toast(msg, kind = '') {
    const t = document.createElement('div');
    t.className = `toast ${kind}`; t.textContent = msg;
    this.toasts.appendChild(t);
    setTimeout(() => t.remove(), 3100);
  }

  topbar() {
    const d = this.app.save.data, pr = this.app.progress.totalProgress();
    return `<div class="topbar">
      <div class="profile-chip" data-action="go" data-to="settings" title="Profil bearbeiten">
        <div class="avatar">${AVATARS[d.profile.avatar % AVATARS.length]}</div>
        <div><b>${esc(d.profile.name)}</b><small>Rating ${d.online.rating} · ${d.online.wins} Siege</small></div>
      </div>
      <div class="progress-chip" title="Gesamtfortschritt">⭐ ${pr.stars}/${pr.maxStars} <div class="mini-bar"><i style="width:${pr.percent}%"></i></div> ${pr.percent}%</div>
      <div class="spacer"></div>
      <div class="coin-chip"><span class="coin-ico"></span><span id="coin-total">${d.coins.toLocaleString('de-DE')}</span></div>
    </div>`;
  }
  refreshCoins() { const el = $('#coin-total'); if (el) el.textContent = this.app.save.data.coins.toLocaleString('de-DE'); }

  // ================================================================ HAUPTMENÜ
  showMain() {
    this.clear();
    this.current = 'main';
    this.root.innerHTML = `<div class="screen">
      ${this.topbar()}
      <div class="main-menu">
        <div class="menu-col">
          <button class="menu-btn primary" data-action="go" data-to="tracks" data-world="greenland"><span class="ico c1">${ICONS.play}</span><span>Spielen<small>Grünland · Einzelspieler</small></span></button>
          <button class="menu-btn" data-action="go" data-to="online"><span class="ico c2">${ICONS.online}</span><span>Online<small>1 gegen 1 – echte Gegner</small></span></button>
          <button class="menu-btn" data-action="go" data-to="garage"><span class="ico c3">${ICONS.garage}</span><span>Garage<small>10 Motorräder</small></span></button>
          <button class="menu-btn" data-action="go" data-to="worlds"><span class="ico c4">${ICONS.worlds}</span><span>Welten<small>Grünland · Vulkanland</small></span></button>
          <button class="menu-btn" data-action="go" data-to="stats"><span class="ico c5">${ICONS.stats}</span><span>Statistiken<small>Bestzeiten & Rekorde</small></span></button>
          <button class="menu-btn" data-action="go" data-to="settings"><span class="ico c6">${ICONS.settings}</span><span>Einstellungen<small>Audio, Grafik, Profil</small></span></button>
        </div>
        <div class="menu-hero">
          <div class="logo-big"><span>TURBO</span><span>TRAILS</span></div>
          <div class="logo-sub">Physik · Sprünge · Rennen</div>
          <div class="controls-hint">
            <span class="key"><kbd>W</kbd>/<kbd>↑</kbd> Gas</span><span class="key"><kbd>S</kbd>/<kbd>↓</kbd> Bremse</span>
            <span class="key"><kbd>A</kbd><kbd>D</kbd> / <kbd>←</kbd><kbd>→</kbd> Drehen</span><span class="key"><kbd>Leertaste</kbd> Nitro</span><span class="key"><kbd>R</kbd> Checkpoint</span><span class="key"><kbd>Esc</kbd> Pause</span>
          </div>
        </div>
      </div>
      <div class="version">v${VERSION} · ${VERSION_NAME}</div>
    </div>`;
  }

  // ================================================================ WELTEN
  showWorlds() {
    this.clear();
    this.current = 'worlds';
    const cards = WORLDS.map((w) => {
      const playable = isWorldPlayable(w);
      const stars = this.app.progress.worldStars(w.id);
      return `<div class="world-card ${playable ? '' : 'locked'}" ${playable ? `data-action="go" data-to="tracks" data-world="${w.id}"` : 'data-action="lockedWorld"'}>
        <canvas data-world-canvas="${w.id}"></canvas>
        ${playable ? '' : `<div class="lock-badge">${ICONS.lock} GESPERRT</div><div class="lock-overlay"><div class="lock-big">${ICONS.lock}</div></div>`}
        <div class="wc-info">
          <h2>${esc(w.name)}</h2>
          <p>${esc(w.description)}</p>
          <div class="chips">${playable ? `<span class="chip">⭐ ${stars}/${w.tracks.length * 3}</span><span class="chip">${w.tracks.length} Strecken</span><span class="chip">Boss-Strecke</span>` : `<span class="chip">🔒 ${esc(w.teaser)}</span><span class="chip">${w.plannedTracks}+ Strecken geplant</span>${(w.plannedMechanics || []).slice(0, 3).map((m) => `<span class="chip">${esc(m)}</span>`).join('')}`}</div>
        </div>
      </div>`;
    }).join('');
    this.root.innerHTML = `<div class="screen dim">
      ${this.topbar()}
      <div class="screen-head" style="margin-top:64px"><button class="btn back-btn" data-action="back">←</button><h1>Welten</h1></div>
      <div class="screen-body"><div class="grid world-grid">${cards}</div></div>
    </div>`;
    for (const cv of this.root.querySelectorAll('[data-world-canvas]')) {
      const w = WORLDS.find((x) => x.id === cv.dataset.worldCanvas);
      drawWorldPreview(cv, w);
    }
  }

  // ================================================================ STRECKEN
  showTracks(worldId = 'greenland') {
    this.clear();
    this.current = 'tracks';
    const w = WORLDS.find((x) => x.id === worldId);
    if (!isWorldPlayable(w)) { this.toast('Diese Welt ist noch gesperrt.', 'bad'); return this.showWorlds(); }
    const pr = this.app.progress;
    const cards = w.tracks.map((t, i) => {
      const rec = pr.trackRecord(t.id);
      const unlocked = pr.isTrackUnlocked(w, t);
      return `<div class="track-card ${unlocked ? '' : 'locked'} ${t.boss ? 'boss' : ''}" ${unlocked ? `data-action="startTrack" data-track="${t.id}"` : 'data-action="lockedTrack"'}>
        <canvas data-track-canvas="${t.id}" width="460" height="260"></canvas>
        <div class="num">${i + 1}</div>
        ${t.boss ? '<div class="boss-badge">BOSS</div>' : ''}
        ${unlocked ? '' : `<div class="tc-lock">${ICONS.lock}</div>`}
        <div class="tc-body">
          <h3>${esc(t.name)}</h3>
          ${t.subtitle ? `<small style="color:#ffb3c1;font-weight:700">${esc(t.subtitle)}</small>` : ''}
          ${diffHtml(t.difficulty, t.difficultyLabel)}
          ${starsHtml(rec ? rec.stars : 0)}
          <div class="best">${rec && rec.best != null ? `Bestzeit ${formatTime(rec.best)}` : unlocked ? 'Noch nicht gefahren' : `Schließe „${esc(w.tracks[i - 1].name)}" ab`}</div>
          <div class="best" style="color:var(--muted);font-size:12px">3★ ≤ ${t.stars.three}s · 2★ ≤ ${t.stars.two}s${t.boss ? ' · nur Einzelspieler' : ''}</div>
        </div>
      </div>`;
    }).join('');
    this.root.innerHTML = `<div class="screen dim">
      ${this.topbar()}
      <div class="screen-head" style="margin-top:64px"><button class="btn back-btn" data-action="back">←</button><h1>${esc(w.name)}</h1><span class="sub">Wähle eine Strecke · Motorrad: <b>${esc(getBike(this.app.save.data.selectedBike).name)}</b></span><div class="spacer"></div><button class="btn gold" data-action="go" data-to="garage">Garage</button></div>
      <div class="screen-body"><div class="grid track-grid">${cards}</div></div>
    </div>`;
    const theme = w.theme;
    for (const cv of this.root.querySelectorAll('[data-track-canvas]')) {
      const { track, def } = loadTrack(cv.dataset.trackCanvas);
      drawTrackPreview(cv, track, def.themeVariant === 'boss' ? w.bossTheme : theme, def.boss);
    }
  }

  // ================================================================ GARAGE
  showGarage(selId) {
    this.clear();
    this.current = 'garage';
    const d = this.app.save.data, pr = this.app.progress;
    const sel = getBike(selId || this.gSel || d.selectedBike);
    this.gSel = sel.id;
    const cards = allBikes().map((b) => {
      const st = pr.bikeState(b);
      const label = st === 'owned' ? (b.id === d.selectedBike ? 'Ausgewählt' : 'Im Besitz') : st === 'secret' ? 'Geheim' : st === 'claimable' ? 'Freischaltbar!' : `<span class="coin-ico sm"></span>${b.price.toLocaleString('de-DE')}`;
      return `<div class="bike-card ${b.id === sel.id ? 'sel' : ''} ${b.id === d.selectedBike ? 'equipped' : ''} ${st === 'locked' || st === 'affordable' ? 'locked' : ''} ${st === 'secret' ? 'secret' : ''}" data-action="garageSel" data-bike="${b.id}">
        <canvas data-bike-canvas="${b.id}" width="300" height="160"></canvas>
        ${st === 'secret' ? '<div class="lock-mini">❓</div>' : st === 'locked' || st === 'affordable' ? '<div class="lock-mini">🔒</div>' : ''}
        <b>${st === 'secret' ? '???' : esc(b.name)}</b><small>${label}</small>
      </div>`;
    }).join('');
    this.root.innerHTML = `<div class="screen dim">
      ${this.topbar()}
      <div class="screen-head" style="margin-top:64px"><button class="btn back-btn" data-action="back">←</button><h1>Garage</h1><span class="sub">${allBikes().filter((b) => pr.isBikeOwned(b.id)).length}/${allBikes().length} Motorräder</span></div>
      <div class="garage">
        <div class="garage-stage">
          <div class="stage-canvas"><div class="stage-floor"></div><canvas id="stage"></canvas></div>
          <div id="stage-info"></div>
        </div>
        <div class="bike-list">${cards}</div>
      </div>
    </div>`;
    for (const cv of this.root.querySelectorAll('[data-bike-canvas]')) {
      const b = getBike(cv.dataset.bikeCanvas);
      renderBikePreview(cv, b, 0.6, { silhouette: pr.bikeState(b) === 'secret', spinSpeed: 0 });
    }
    this.garageInfo(sel);
    const stage = $('#stage');
    const t0 = performance.now();
    const loop = () => {
      if (!stage.isConnected) return;
      const r = stage.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (stage.width !== Math.round(r.width * dpr)) { stage.width = Math.round(r.width * dpr); stage.height = Math.round(r.height * dpr); }
      const b = getBike(this.gSel);
      renderBikePreview(stage, b, (performance.now() - t0) / 1000, { silhouette: pr.bikeState(b) === 'secret', zoom: 0.95 });
      this.anim = requestAnimationFrame(loop);
    };
    loop();
  }

  garageInfo(b) {
    const pr = this.app.progress, d = this.app.save.data;
    const st = pr.bikeState(b);
    const s = displayStats(b);
    const cur = displayStats(getBike(d.selectedBike));
    const row = (label, v, c, suffix = '') => `<div class="stat-row"><span>${label}</span><div class="stat-bar"><i class="cmp" style="width:${c * 10}%"></i><i class="val" style="width:${v * 10}%"></i></div><span>${suffix || v + '/10'}</span></div>`;
    const secret = st === 'secret';
    let action;
    if (st === 'owned') action = b.id === d.selectedBike ? '<button class="btn" disabled>✔ Ausgewählt</button>' : `<button class="btn go big" data-action="selectBike" data-bike="${b.id}">Auswählen</button>`;
    else if (st === 'claimable') action = `<button class="btn gold big" data-action="buyBike" data-bike="${b.id}">🎁 Freischalten</button>`;
    else if (secret) action = `<div class="info-note" style="font-size:15px">🔒 ${esc(b.unlock.hint || 'Geheime Freischaltbedingung')}<br>Fortschritt: ${pr.worldStars(b.unlock.world || 'greenland')}/${b.unlock.count} ⭐</div>`;
    else action = `<button class="btn gold big" data-action="buyBike" data-bike="${b.id}" ${st === 'affordable' ? '' : 'disabled'}>Kaufen <span class="price"><span class="coin-ico sm"></span>${b.price.toLocaleString('de-DE')}</span></button>${st === 'locked' ? `<span class="info-note">Dir fehlen ${(b.price - d.coins).toLocaleString('de-DE')} Münzen</span>` : ''}`;
    const abil = [];
    if (b.abilities.magnet) abil.push('🧲 Münzmagnet');
    if (b.abilities.nitroRegen) abil.push('♻️ Nitro lädt nach');
    if (b.abilities.rebirth) abil.push('🔥 Wiedergeburt am Sturzort');
    if (b.abilities.pedalAssist) abil.push('🚲 Tretunterstützung am Berg');
    if (b.abilities.ghostTrail) abil.push('👻 Geisterschweif');
    if (b.abilities.boneDust) abil.push('💀 Knochenstaub');
    $('#stage-info').innerHTML = `<div class="stage-info">
      <div style="flex:1;min-width:220px"><h2>${secret ? '???' : esc(b.name)}</h2><p>${secret ? 'Ein legendäres Motorrad wartet auf echte Meister.' : esc(b.tagline)}</p>
      ${abil.length && !secret ? `<div class="chips" style="margin-top:8px">${abil.map((a) => `<span class="chip">${a}</span>`).join('')}</div>` : ''}</div>
      <div class="stat-rows">
        ${row('Geschwindigkeit', secret ? 0 : s.speed, cur.speed, secret ? '?' : `${s.kmh} km/h`)}
        ${row('Beschleunigung', secret ? 0 : s.accel, cur.accel)}
        ${row('Gewicht', secret ? 0 : s.weight, cur.weight, secret ? '?' : `${s.kg} kg`)}
        ${row('Sprungkontrolle', secret ? 0 : s.jump, cur.jump)}
        ${row('Handling', secret ? 0 : s.handling, cur.handling)}
      </div>
    </div>
    <div class="stage-actions">${action}<span class="info-note">Gelber Balken = dein aktuelles Motorrad</span></div>`;
  }

  // ================================================================ STATISTIKEN
  showStats() {
    this.clear();
    this.current = 'stats';
    const d = this.app.save.data, s = d.stats;
    const tile = (v, l) => `<div class="tile"><b>${v}</b><span>${l}</span></div>`;
    const rows = WORLDS.filter(isWorldPlayable).flatMap((w) => w.tracks).map((t) => {
      const r = d.tracks[t.id];
      return `<tr><td>${esc(t.name)}${t.boss ? ' <span style="color:#ff4d6d">BOSS</span>' : ''}</td><td>${r && r.best != null ? formatTime(r.best) : '–'}</td><td>${starsHtml(r ? r.stars : 0)}</td><td>${r ? r.attempts : 0}</td></tr>`;
    }).join('');
    this.root.innerHTML = `<div class="screen dim">
      ${this.topbar()}
      <div class="screen-head" style="margin-top:64px"><button class="btn back-btn" data-action="back">←</button><h1>Statistiken</h1></div>
      <div class="screen-body"><div class="cards-2">
        <div class="panel"><h3>Persönliche Statistik</h3><div class="stat-tiles">
          ${tile(formatDuration(s.playTime), 'Spielzeit')}
          ${tile((s.distance / 1000).toFixed(1) + ' km', 'Gefahrene Strecke')}
          ${tile(s.races, 'Rennen gestartet')}
          ${tile(s.finishes, 'Ziel erreicht')}
          ${tile(s.crashes, 'Stürze')}
          ${tile(s.coinsCollected.toLocaleString('de-DE'), 'Münzen gesammelt')}
          ${tile(s.jumps, 'Sprünge')}
          ${tile(s.longestJump.toFixed(1) + ' m', 'Weitester Sprung')}
          ${tile(Math.round(s.maxSpeed * 3.6) + ' km/h', 'Höchstgeschwindigkeit')}
          ${tile(s.flips, 'Saltos')}
          ${tile(s.airTime.toFixed(0) + ' s', 'Flugzeit')}
          ${tile(`${d.online.wins}/${d.online.losses}`, 'Online S/N')}
        </div></div>
        <div class="panel"><h3>Bestzeiten</h3><table class="records"><tr><th>Strecke</th><th>Bestzeit</th><th>Sterne</th><th>Versuche</th></tr>${rows}</table></div>
      </div></div>
    </div>`;
  }

  // ================================================================ EINSTELLUNGEN
  showSettings() {
    this.clear();
    this.current = 'settings';
    const d = this.app.save.data, st = d.settings;
    const tog = (key, on) => `<button class="toggle ${on ? 'on' : ''}" data-action="toggleSetting" data-key="${key}"></button>`;
    this.root.innerHTML = `<div class="screen dim">
      ${this.topbar()}
      <div class="screen-head" style="margin-top:64px"><button class="btn back-btn" data-action="back">←</button><h1>Einstellungen</h1></div>
      <div class="screen-body"><div class="cards-2">
        <div class="panel"><h3>Profil</h3><div class="settings-list">
          <div class="setting"><span>Spielername<small>Wird im Online-Modus angezeigt</small></span><input class="text" id="set-name" maxlength="16" value="${esc(d.profile.name)}"></div>
          <div class="setting"><span>Profilbild</span><div style="display:flex;gap:6px;flex-wrap:wrap;max-width:260px">${AVATARS.map((a, i) => `<button class="btn ${i === d.profile.avatar ? 'gold' : ''}" style="padding:6px 8px;font-size:20px" data-action="avatar" data-i="${i}">${a}</button>`).join('')}</div></div>
        </div></div>
        <div class="panel"><h3>Audio</h3><div class="settings-list">
          <div class="setting"><span>Musik</span>${tog('musicOn', st.musicOn)}</div>
          <div class="setting"><span>Musiklautstärke</span><input type="range" min="0" max="1" step="0.05" value="${st.music}" data-setting="music"></div>
          <div class="setting"><span>Soundeffekte</span>${tog('sfxOn', st.sfxOn)}</div>
          <div class="setting"><span>Effektlautstärke</span><input type="range" min="0" max="1" step="0.05" value="${st.sfx}" data-setting="sfx"></div>
        </div></div>
        <div class="panel"><h3>Grafik & Steuerung</h3><div class="settings-list">
          <div class="setting"><span>Grafikqualität<small>„Niedrig" für schwächere PCs</small></span><select class="text" data-setting="quality"><option value="high" ${st.quality === 'high' ? 'selected' : ''}>Hoch</option><option value="low" ${st.quality === 'low' ? 'selected' : ''}>Niedrig</option></select></div>
          <div class="setting"><span>FPS anzeigen</span>${tog('showFps', st.showFps)}</div>
          <div class="setting"><span>Steuerung<small>Tastatur: W/↑ Gas · S/↓ Bremse · A/← und D/→ Drehen · Leertaste Nitro · R Checkpoint · Esc Pause<br>Controller: RT Gas · LT Bremse · Stick Neigen · RB Nitro</small></span></div>
        </div></div>
        <div class="panel"><h3>Spielstand</h3><div class="settings-list">
          <div class="setting"><span>Spielstand zurücksetzen<small>Löscht Münzen, Motorräder, Bestzeiten</small></span><button class="btn danger" data-action="resetSave">Zurücksetzen</button></div>
          <div class="setting"><span>Speicherstatus<small>${d.integrity ? 'Spielstand gültig ✔' : 'Spielstand wurde extern verändert ⚠'}</small></span></div>
        </div></div>
      </div></div>
    </div>`;
    const name = $('#set-name');
    name.addEventListener('change', () => this.app.setName(name.value));
    for (const el of this.root.querySelectorAll('[data-setting]')) {
      el.addEventListener('input', () => this.app.setSetting(el.dataset.setting, el.type === 'range' ? Number(el.value) : el.value));
    }
  }

  confirm(title, text, onYes, yesLabel = 'Ja') {
    const ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = `<div class="dialog"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="actions"><button class="btn" data-x="no">Abbrechen</button><button class="btn danger" data-x="yes">${esc(yesLabel)}</button></div></div>`;
    ov.addEventListener('click', (e) => {
      const x = e.target.dataset.x;
      if (!x) return;
      ov.remove();
      if (x === 'yes') onYes();
    });
    this.root.appendChild(ov);
  }

  // ================================================================ ONLINE
  showOnline(state) {
    this.clear();
    this.current = 'online';
    const d = this.app.save.data;
    const st = state.status || 'offline';
    const prof = state.profile || { rating: d.online.rating, wins: d.online.wins, losses: d.online.losses, matches: 0 };
    const label = { online: 'Verbunden', connecting: 'Verbinde …', reconnecting: 'Verbinde neu …', offline: 'Nicht verbunden', error: 'Fehler' }[st] || st;
    const ownedBikes = allBikes().filter((b) => this.app.progress.isBikeOwned(b.id));
    const can = st === 'online';
    this.root.innerHTML = `<div class="screen dim">
      ${this.topbar()}
      <div class="screen-head" style="margin-top:64px"><button class="btn back-btn" data-action="onlineBack">←</button><h1>Online 1 gegen 1</h1><span class="sub"><span class="status-dot ${st}"></span>${label}${state.msg ? ' – ' + esc(state.msg) : ''}</span></div>
      <div class="screen-body"><div class="online-wrap">
        <div class="panel online-card">
          <h3 style="padding:0">Dein Online-Profil</h3>
          <div class="big-stat">
            <div class="tile"><b>${prof.rating}</b><span>Rating</span></div>
            <div class="tile"><b>${prof.wins}</b><span>Siege</span></div>
            <div class="tile"><b>${prof.losses}</b><span>Niederlagen</span></div>
          </div>
          <div class="setting" style="margin-bottom:12px"><span>Motorrad</span><select class="text" id="ol-bike">${ownedBikes.map((b) => `<option value="${b.id}" ${b.id === d.selectedBike ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></div>
          <div class="col-actions" style="display:grid;gap:10px">
            <button class="btn hot big" data-action="olQueue" ${can ? '' : 'disabled'}>⚡ Gegner suchen</button>
            <button class="btn blue" data-action="olCreateRoom" ${can ? '' : 'disabled'}>Privaten Raum erstellen</button>
            <div style="display:flex;gap:8px"><input class="text" id="ol-code" placeholder="Raumcode" maxlength="4" inputmode="numeric" style="flex:1;width:auto"><button class="btn" data-action="olJoinRoom" ${can ? '' : 'disabled'}>Beitreten</button></div>
          </div>
          <p class="info-note">Faires Online-Balancing: Die Leistung aller Motorräder wird online angeglichen, Spezialfähigkeiten sind deaktiviert. Boss-Strecken sind nur im Einzelspieler verfügbar. Ergebnisse, Rating und Online-Belohnungen werden vom Server geprüft.</p>
        </div>
        <div class="panel online-card">
          <h3 style="padding:0">Server</h3>
          <p class="info-note">Standard: der Server, von dem dieses Spiel geladen wurde. Für Spiele über das Internet oder im LAN die Adresse des Server-Rechners eintragen (z. B. <b>http://192.168.0.20:8080</b>).</p>
          <div style="display:flex;gap:8px;margin-top:8px"><input class="text" id="ol-url" placeholder="${esc(location.origin)}" value="${esc(d.settings.serverUrl || '')}" style="flex:1;width:auto"><button class="btn" data-action="olReconnect">Verbinden</button></div>
          <h3 style="padding:18px 0 6px">Rangliste</h3>
          <div id="ol-leaderboard" class="info-note">${can ? 'Lade …' : 'Verbinde dich, um die Rangliste zu sehen.'}</div>
          <p class="info-note">Hinweis: Online spielen erfordert, dass der Spielserver (<code>npm start</code>) läuft. Einzelspieler funktioniert immer.</p>
        </div>
      </div></div>
    </div>`;
    $('#ol-bike').addEventListener('change', (e) => this.app.selectOnlineBike(e.target.value));
  }

  showLeaderboard(list) {
    const el = $('#ol-leaderboard');
    if (!el) return;
    el.innerHTML = list.length ? `<table class="records">${list.slice(0, 10).map((p, i) => `<tr><td>${i + 1}.</td><td>${esc(p.name)}</td><td>${p.rating}</td><td>${p.wins}S/${p.losses}N</td></tr>`).join('')}</table>` : 'Noch keine gewerteten Spiele.';
  }

  showSearching(code) {
    this.overlay(`<div class="dialog">
      <h2>${code ? 'Privater Raum' : 'Suche Gegner …'}</h2>
      ${code ? `<p>Teile diesen Code mit deinem Gegner:</p><div class="code-big">${esc(code)}</div><p class="info-note">Warte auf Beitritt …</p>` : '<div class="search-anim"></div><p class="info-note">Matchmaking nach Rating – das Suchfenster wird mit der Zeit größer.</p>'}
      <div class="actions"><button class="btn" data-action="olCancel">Abbrechen</button></div></div>`);
  }

  overlay(html) {
    this.closeOverlay();
    const ov = document.createElement('div');
    ov.className = 'overlay'; ov.id = 'overlay';
    ov.innerHTML = html;
    this.root.appendChild(ov);
    return ov;
  }
  closeOverlay() { const o = $('#overlay'); if (o) o.remove(); }

  showLobby(m) {
    this.clear();
    this.current = 'lobby';
    const { def } = loadTrack(m.track);
    const owned = allBikes().filter((b) => this.app.progress.isBikeOwned(b.id));
    this.root.innerHTML = `<div class="screen dim">
      ${this.topbar()}
      <div class="screen-head" style="margin-top:64px"><button class="btn back-btn" data-action="olLeave">←</button><h1>Lobby</h1><span class="sub">Strecke: <b>${esc(def.name)}</b> (${esc(def.difficultyLabel)})</span></div>
      <div class="screen-body">
        <div class="vs">
          <div class="panel vs-card"><canvas id="lb-me" width="420" height="220"></canvas><h3>${esc(this.app.save.data.profile.name)}</h3><div>${esc(getBike(m.you.bike).name)}</div><span class="ready-tag ${m.you.ready ? 'on' : ''}">${m.you.ready ? 'BEREIT' : 'nicht bereit'}</span></div>
          <div class="vs-mid">VS</div>
          <div class="panel vs-card"><canvas id="lb-opp" width="420" height="220"></canvas><h3>${esc(m.opponent.name)}</h3><div>${esc(getBike(m.opponent.bike).name)} · Rating ${m.opponent.rating}</div><span class="ready-tag ${m.opponent.ready ? 'on' : ''}">${m.opponent.ready ? 'BEREIT' : 'wählt …'}</span></div>
        </div>
        <div class="panel" style="max-width:1000px;margin:14px auto;padding:14px 18px">
          <b>Dein Motorrad</b>
          <div class="lobby-bikes">${owned.map((b) => `<button class="${b.id === m.you.bike ? 'sel' : ''}" data-action="olLobbyBike" data-bike="${b.id}">${esc(b.name)}</button>`).join('')}</div>
          <div style="display:flex;gap:12px;align-items:center;margin-top:8px;flex-wrap:wrap">
            <button class="btn ${m.you.ready ? '' : 'go'} big" data-action="olReady">${m.you.ready ? 'Doch nicht bereit' : '✔ Bereit'}</button>
            <span class="info-note">Das Rennen startet, sobald beide Spieler bereit sind. Beide fahren dieselbe Strecke mit denselben Hindernissen.</span>
          </div>
        </div>
      </div>
    </div>`;
    renderBikePreview($('#lb-me'), getBike(m.you.bike), 0.4);
    const oc = $('#lb-opp');
    renderBikePreview(oc, getBike(m.opponent.bike), 0.4);
  }

  // ================================================================ HUD
  showHud(info) {
    this.clear();
    this.current = 'hud';
    const cpPct = (info.checkpointX / info.finishX) * 100;
    this.root.innerHTML = `<div class="hud passthrough">
      <div class="hud-top">
        <div class="hud-box hud-timer" id="h-time">0:00.00</div>
        <div class="hud-box hud-coins" id="h-coins-box"><span class="coin-ico"></span><span id="h-coins">0</span></div>
        <div class="hud-box hud-progress"><div class="track-bar"><div class="fill" id="h-fill"></div><div class="cp" id="h-cp" style="left:${cpPct}%"></div>${info.online ? '<div class="opp" id="h-opp">G</div>' : ''}<div class="me" id="h-me">Du</div><div class="flag">🏁</div></div></div>
        <div class="hud-box hud-pause" data-action="pause" title="Pause (Esc)">❚❚</div>
      </div>
      <div class="hud-bottom">
        <div class="hud-box"><div class="speedo"><span id="h-speed">0</span> <small>km/h</small></div></div>
        <div class="hud-box nitro-gauge" id="h-nitro"><small>NITRO <kbd style="font-size:10px">Leertaste</kbd></small><div class="bar"><i id="h-nitro-bar" style="width:0"></i></div></div>
        <div class="hud-box cp-indicator" id="h-cpi"><span class="dot"></span><span id="h-cpi-t">Checkpoint offen</span></div>
        <div class="hud-box hud-bike"><b>${esc(info.bikeName)}</b>${esc(info.trackName)}${info.online ? ' · Online' : ''}</div>
      </div>
      <div class="hint-bar" id="h-hint"><span class="key"><kbd>W</kbd>/<kbd>↑</kbd> Gas</span><span class="key"><kbd>S</kbd>/<kbd>↓</kbd> Bremse</span><span class="key"><kbd>A</kbd><kbd>D</kbd> / <kbd>←</kbd><kbd>→</kbd> Drehen</span><span class="key"><kbd>R</kbd> Checkpoint</span></div>
      <div class="hud-center" id="h-center"></div>
      <div class="fps" id="h-fps"></div>
    </div>`;
    this.h = {
      time: $('#h-time'), coins: $('#h-coins'), coinsBox: $('#h-coins-box'), fill: $('#h-fill'), me: $('#h-me'), opp: $('#h-opp'), cp: $('#h-cp'),
      speed: $('#h-speed'), nitro: $('#h-nitro'), nitroBar: $('#h-nitro-bar'), cpi: $('#h-cpi'), cpiT: $('#h-cpi-t'), center: $('#h-center'), fps: $('#h-fps'), hint: $('#h-hint'),
    };
    this._last = {};
    setTimeout(() => this.h && this.h.hint && this.h.hint.classList.add('fade'), 7000);
  }

  updateHud(s) {
    const h = this.h;
    if (!h || !h.time.isConnected) return;
    const set = (k, v, fn) => { if (this._last[k] !== v) { this._last[k] = v; fn(v); } };
    set('time', formatTime(s.time), (v) => (h.time.textContent = v));
    set('coins', s.coins, (v) => { h.coins.textContent = v; h.coinsBox.classList.remove('pop'); void h.coinsBox.offsetWidth; h.coinsBox.classList.add('pop'); });
    set('prog', Math.round(s.progress * 1000), (v) => { h.fill.style.width = v / 10 + '%'; h.me.style.left = v / 10 + '%'; });
    if (h.opp && s.oppProgress != null) set('opp', Math.round(s.oppProgress * 1000), (v) => (h.opp.style.left = v / 10 + '%'));
    set('speed', Math.round(s.speed * 3.6), (v) => (h.speed.textContent = v));
    set('nitro', Math.round(s.nitro * 100), (v) => { h.nitroBar.style.width = Math.min(100, v) + '%'; h.nitro.classList.toggle('empty', v <= 0); });
    set('cp', s.cp, (v) => { h.cpi.classList.toggle('done', v); h.cp.classList.toggle('done', v); h.cpiT.textContent = v ? 'Checkpoint erreicht' : 'Checkpoint offen'; });
    set('fps', s.fps, (v) => (h.fps.textContent = v ? `${v} FPS` : ''));
  }

  centerText(html, cls = 'banner') {
    if (!this.h) return;
    this.h.center.innerHTML = `<div class="${cls}">${html}</div>`;
    clearTimeout(this._centerT);
    this._centerT = setTimeout(() => { if (this.h) this.h.center.innerHTML = ''; }, cls.includes('go') ? 900 : cls === 'countdown' ? 1000 : 1700);
  }

  showPause(online) {
    this.overlay(`<div class="dialog"><h2>Pause</h2>
      ${online ? '<p class="info-note">Achtung: Im Online-Rennen läuft die Zeit weiter!</p>' : ''}
      <div class="col-actions">
        <button class="btn go big" data-action="resume">▶ Weiter</button>
        ${online ? '' : '<button class="btn" data-action="restart">↻ Neustart</button>'}
        <button class="btn" data-action="respawn">⚑ Zum Checkpoint</button>
        <button class="btn danger" data-action="quitRace">${online ? 'Rennen aufgeben' : 'Zurück zur Streckenwahl'}</button>
      </div></div>`);
  }

  showResults(r) {
    const newBikes = (r.res.unlockedBikes || []).map((b) => `<div class="new-best" style="margin-top:8px">🔓 Neues Motorrad freigeschaltet: ${esc(b.name)}!</div>`).join('');
    this.overlay(`<div class="dialog">
      <h2>${r.def.boss ? 'Prüfung bestanden!' : 'Ziel erreicht!'}</h2>
      <div style="color:var(--muted);font-weight:700">${esc(r.def.name)}</div>
      <div class="result-stars">${starSvg(r.res.stars >= 1)}${starSvg(r.res.stars >= 2)}${starSvg(r.res.stars >= 3)}</div>
      ${r.res.isNewBest ? '<div class="new-best">🏆 Neue Bestzeit!</div>' : ''}${newBikes}
      <div class="result-grid">
        <div class="tile"><b>${formatTime(r.time)}</b><span>Benötigte Zeit</span></div>
        <div class="tile"><b>${formatTime(r.res.best)}</b><span>Persönliche Bestzeit</span></div>
        <div class="tile"><b>${r.coins} / ${r.totalCoins}</b><span>Gesammelte Münzen</span></div>
        <div class="tile"><b>${r.crashes}</b><span>Stürze</span></div>
        ${r.flips ? `<div class="tile"><b>${r.flips}</b><span>Saltos (+${r.bonusCoins})</span></div>` : ''}
        <div class="tile"><b>${(r.stats.longestJump || 0).toFixed(1)} m</b><span>Weitester Sprung</span></div>
      </div>
      <div class="earned">+${r.res.earned} <span class="coin-ico"></span></div>
      <div class="info-note">inkl. Zielbonus ${r.res.bonus}${r.res.firstClear ? ' (Erstabschluss +50)' : ''}</div>
      <ul class="tips">${r.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      <div class="actions">
        <button class="btn" data-action="quitRace">Strecken</button>
        <button class="btn blue" data-action="restart">↻ Nochmal</button>
        ${r.nextTrack ? `<button class="btn go" data-action="startTrack" data-track="${r.nextTrack}">Nächste Strecke →</button>` : ''}
      </div></div>`);
  }

  showOnlineResult(m, local) {
    const win = m.result === 'win', draw = m.result === 'draw';
    const title = win ? 'SIEG!' : draw ? 'Unentschieden' : m.result === 'cancelled' ? 'Abgebrochen' : 'Niederlage';
    const reasonTxt = { disconnect: 'Der Gegner hat die Verbindung verloren.', left: 'Der Gegner hat aufgegeben.', timeout: 'Zeitlimit erreicht.', lobbyTimeout: 'Die Lobby ist abgelaufen.' }[m.reason] || '';
    this.overlay(`<div class="dialog">
      <h2 style="color:${win ? 'var(--gold)' : draw ? '#fff' : 'var(--red)'}">${title}</h2>
      ${reasonTxt ? `<p class="info-note">${reasonTxt}</p>` : ''}
      <div class="result-grid">
        <div class="tile"><b>${m.times.you != null ? formatTime(m.times.you) : '–'}</b><span>Deine Zeit</span></div>
        <div class="tile"><b>${m.times.opp != null ? formatTime(m.times.opp) : '–'}</b><span>Gegner</span></div>
        <div class="tile"><b>${m.profile.rating}</b><span>Neues Rating</span></div>
        <div class="tile"><b>${local.crashes}</b><span>Deine Stürze</span></div>
      </div>
      ${m.reward ? `<div class="earned">+${m.reward} <span class="coin-ico"></span></div><div class="info-note">Belohnung vom Server bestätigt</div>` : ''}
      <div class="actions"><button class="btn" data-action="olExit">Online-Menü</button><button class="btn hot" data-action="olQueueAgain">⚡ Revanche suchen</button></div>
    </div>`);
  }
}

function formatDuration(sec) {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}

// ---------------- Vorschau-Grafiken
export function drawTrackPreview(cv, track, theme, boss) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, theme.sky[0]); sky.addColorStop(1, theme.sky[2]);
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  g.fillStyle = theme.sun; g.globalAlpha = 0.85; g.beginPath(); g.arc(W * 0.82, H * 0.22, H * 0.09, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
  // Geglättetes Höhenprofil der Fahrlinie (Gruben/Brücken überbrückt)
  const x1 = track.finishX, N = Math.round(W / 4);
  const prof = [];
  for (let i = 0; i <= N; i++) {
    const x = (i / N) * x1;
    let y = 0; for (let k = -3; k <= 3; k++) y += track.rideY(x + k * 3);
    prof.push(y / 7);
  }
  const minY = Math.min(...prof), maxY = Math.max(...prof);
  const range = Math.max(12, maxY - minY);
  const ty = (y) => H * 0.42 + ((y - minY) / range) * H * 0.33;
  g.fillStyle = theme.mid; g.globalAlpha = 0.55;
  g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 10) g.lineTo(x, H * 0.5 + Math.sin(x * 0.02 + track.length) * 12); g.lineTo(W, H); g.fill(); g.globalAlpha = 1;
  g.beginPath(); g.moveTo(0, H);
  prof.forEach((y, i) => g.lineTo((i / N) * W, ty(y)));
  g.lineTo(W, H); g.closePath();
  const dg = g.createLinearGradient(0, H * 0.3, 0, H); dg.addColorStop(0, theme.dirt[0]); dg.addColorStop(1, theme.dirt[2]);
  g.fillStyle = dg; g.fill();
  g.strokeStyle = theme.grass; g.lineWidth = 7; g.lineJoin = 'round';
  g.beginPath(); prof.forEach((y, i) => (i ? g.lineTo((i / N) * W, ty(y)) : g.moveTo(0, ty(y)))); g.stroke();
  // Markierungen: Sprünge, Fallen, Münzen
  const mark = (x, col, r) => { const X = (x / x1) * W, Y = ty(prof[Math.round((x / x1) * N)] ?? 0) - 14; g.fillStyle = col; g.beginPath(); g.arc(X, Y, r, 0, Math.PI * 2); g.fill(); };
  for (const gp of track.gaps) mark((gp.x1 + gp.x2) / 2, theme.water[0], 6);
  for (const it of track.items) {
    if (['speed', 'jump', 'zone'].includes(it.type)) mark(it.x, '#34e7ff', 4);
    else if (['piston', 'pendulum', 'spikes', 'fallingRocks', 'ceiling'].includes(it.type)) mark(it.x, '#ff4d6d', 5);
  }
  // Checkpoint & Ziel
  const cx = (track.checkpointX / x1) * W;
  const cy = ty(prof[Math.round((track.checkpointX / x1) * N)]);
  g.fillStyle = '#ffb000'; g.fillRect(cx - 2, cy - 34, 4, 34); g.beginPath(); g.moveTo(cx + 2, cy - 34); g.lineTo(cx + 18, cy - 28); g.lineTo(cx + 2, cy - 22); g.fill();
  g.fillStyle = '#fff'; g.fillRect(W - 10, ty(prof[N]) - 40, 5, 40);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(W - 28 + i * 6, ty(prof[N]) - 40 + j * 6, 6, 6); }
  if (boss) { g.fillStyle = 'rgba(255,40,80,0.18)'; g.fillRect(0, 0, W, H); }
}

export function drawWorldPreview(cv, w) {
  const r = cv.getBoundingClientRect();
  const W = Math.max(300, Math.round(r.width)), H = Math.max(300, Math.round(r.height));
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const bg = new Background();
  const variant = w.id === 'vulkanland' ? 'volcano' : 'day';
  bg.build(w.theme, H, variant, w.id);
  bg.draw(g, W, H, 300, 0, 40, 12);
  // Vordergrund-Boden
  g.fillStyle = w.theme.grass;
  g.beginPath(); g.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) g.lineTo(x, H * 0.82 + Math.sin(x * 0.012) * 16);
  g.lineTo(W, H); g.fill();
  if (variant === 'volcano') {
    g.strokeStyle = '#ff7a00'; g.lineWidth = 3; g.shadowColor = '#ff5500'; g.shadowBlur = 12;
    for (let i = 0; i < 6; i++) { const x = 40 + i * (W / 6); g.beginPath(); g.moveTo(x, H * 0.86); g.lineTo(x + 14, H * 0.9); g.lineTo(x + 4, H * 0.95); g.stroke(); }
    g.shadowBlur = 0;
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,${120 + Math.random() * 100},0,${Math.random()})`; g.fillRect(Math.random() * W, Math.random() * H * 0.8, 2, 2); }
  }
}
