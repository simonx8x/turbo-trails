/*
 * TRACK BUILDER
 * ---------------------------------------------------------------
 * Wandelt eine rein datengetriebene Streckenbeschreibung (siehe
 * src/world/tracks/*.js) in Geometrie um: Gelände-Polylinie, statische
 * Kollisionssegmente, Entitäten (Münzen, Booster, Fallen …), Deko,
 * Wasserflächen, Checkpoint und Ziel.
 *
 * Läuft ohne DOM – wird auch vom Server (Validierung) und von den
 * Headless-Tests benutzt.
 *
 * Höhenangaben in der Konfiguration: h > 0 = nach oben.
 * Intern: y = -h (y zeigt nach unten).
 */
import { makeRng, hashString, smoothstep } from '../core/math.js';

const PRE_START = 30; // Anlauf hinter der Startlinie
const RUNOUT = 70; // Auslauf hinter dem Ziel

export function buildTrack(def) {
  const rng = makeRng(hashString(def.id));
  const pts = []; // {x, y, surf}
  const items = [];
  const water = [];
  const gaps = []; // Bereiche ohne Boden auf Fahrhöhe
  const sections = [];
  let x = -PRE_START, h = 0;
  const baseSurf = def.surface || 'grass';

  const push = (px, ph, sf) => {
    const last = pts[pts.length - 1];
    if (last && Math.abs(last.x - px) < 1e-4 && Math.abs(last.y + ph) < 1e-4) return;
    pts.push({ x: px, y: -ph, surf: sf });
  };
  push(x, 0, baseSurf);
  push(0, 0, baseSurf);
  x = 0;

  const sampleFn = (len, sf, fn, step = 0.5) => {
    const n = Math.max(1, Math.ceil(len / step));
    const x0 = x, h0 = h;
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      push(x0 + len * u, h0 + fn(u), sf);
    }
    x = x0 + len; h = h0 + fn(1);
  };

  for (const sec of def.sections) {
    const sf = sec.surf || baseSurf;
    const x0 = x, h0 = h;
    switch (sec.t) {
      case 'flat':
      case 'table':
        sampleFn(sec.len, sf, () => 0, 2);
        break;
      case 'slope':
        sampleFn(sec.len, sf, (u) => sec.rise * smoothstep(u), 0.6);
        break;
      case 'hills':
        sampleFn(sec.len, sf, (u) => (sec.amp * (1 - Math.cos(Math.PI * 2 * (sec.count || 1) * u))) / 2 + (sec.rise || 0) * smoothstep(u), 0.5);
        break;
      case 'bumps':
        sampleFn(sec.len, sf, (u) => (sec.amp * (1 - Math.cos(Math.PI * 2 * (sec.count || 4) * u))) / 2, 0.25);
        break;
      case 'kicker':
        sampleFn(sec.len, sf, (u) => sec.rise * u * u, 0.35);
        break;
      case 'ramp': {
        sampleFn(sec.len, sec.surf || 'wood', (u) => sec.rise * Math.pow(u, 1.7), 0.35);
        push(x + 0.25, h - sec.rise, sf);
        x += 0.25; h -= sec.rise;
        break;
      }
      case 'landing':
        sampleFn(sec.len, sf, (u) => -sec.drop * (1 - (1 - u) * (1 - u)), 0.5);
        break;
      case 'drop':
        push(x + 0.3, h - sec.h, sf);
        x += 0.3; h -= sec.h;
        break;
      case 'step':
        push(x + 0.15, h + sec.h, sf);
        x += 0.15; h += sec.h;
        break;
      case 'gap':
      case 'chasm':
      case 'bridge':
      case 'crumble': {
        const depth = sec.depth || 6;
        const exit = sec.exit || 0;
        const wall = Math.min(0.8, sec.len * 0.08);
        const floor = h - depth;
        push(x + wall * 0.4, h - depth * 0.6, 'stone');
        push(x + wall, floor, 'dirt');
        push(x + sec.len - wall, floor, 'dirt');
        push(x + sec.len - wall * 0.4, h + exit - (depth + exit) * 0.6, 'stone');
        push(x + sec.len, h + exit, sf);
        if (sec.water !== false) water.push({ x1: x + wall * 0.5, x2: x + sec.len - wall * 0.5, y: -(floor + (sec.waterDepth || 1.4)), floorY: -floor });
        gaps.push({ x1: x, x2: x + sec.len, y: -h, floorY: -floor });
        if (sec.t === 'bridge' || sec.t === 'crumble') {
          items.push({ type: sec.t === 'bridge' ? 'bridge' : 'crumble', x: x, x2: x + sec.len, y: -h, y2: -(h + exit), sag: sec.sag ?? 0.35, crumble: sec.t === 'crumble' || !!sec.crumble, style: sec.style || (sec.t === 'crumble' ? 'dirt' : 'wood'), delay: sec.delay ?? 0.32 });
        }
        x += sec.len; h += exit;
        break;
      }
      default:
        throw new Error(`Unbekannter Abschnittstyp "${sec.t}" in Strecke ${def.id}`);
    }
    sections.push({ t: sec.t, x0, x1: x, h0, h1: h, decor: sec.decor, items: sec.items || [] });
  }

  const finishX = x + 4;
  sampleFn(RUNOUT + 4, baseSurf, () => 0, 4);
  // Endwand
  push(x + 0.5, h + 12, 'stone');
  const endX = x;

  // Gelände-Höhe für Platzierung
  const groundAt = (gx) => {
    let lo = 0, hi = pts.length - 1;
    if (gx <= pts[0].x) return pts[0].y;
    if (gx >= pts[hi].x) return pts[hi].y;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (pts[m].x <= gx) lo = m; else hi = m;
    }
    const a = pts[lo], b = pts[hi];
    const t = b.x - a.x > 1e-6 ? (gx - a.x) / (b.x - a.x) : 0;
    return a.y + (b.y - a.y) * t;
  };
  // Fahrhöhe: über Brücken/Lücken die Brückenhöhe statt Grubenboden
  const rideY = (gx) => {
    for (const gp of gaps) if (gx > gp.x1 && gx < gp.x2) return gp.y;
    return groundAt(gx);
  };

  // Items in absolute Koordinaten umrechnen
  for (const sec of sections) {
    for (const it of sec.items) {
      const ax = sec.x0 + (it.at || 0);
      const base = { ...it, x: ax, secX0: sec.x0, secH0: sec.h0 };
      switch (it.type) {
        case 'coins': {
          const n = it.n || 5, sp = it.sp || 1.6;
          for (let i = 0; i < n; i++) {
            const cx = ax + i * sp;
            let cy;
            const u = n > 1 ? i / (n - 1) : 0.5;
            if (it.pattern === 'arc') {
              const startY = it.base === 'ground' ? rideY(ax) : -sec.h0;
              const endY = it.base === 'ground' ? rideY(ax + (n - 1) * sp) : startY;
              cy = startY + (endY - startY) * u - (it.h || 1.2) - (it.arc || 3) * Math.sin(Math.PI * u);
            } else if (it.pattern === 'wave') {
              cy = rideY(cx) - (it.h || 1.2) - Math.sin(u * Math.PI * 2 * (it.waves || 1)) * (it.arc || 1);
            } else if (it.pattern === 'abs') {
              cy = -sec.h0 - (it.h || 1.2);
            } else {
              cy = rideY(cx) - (it.h || 1.1);
            }
            items.push({ type: 'coin', x: cx, y: cy });
          }
          break;
        }
        case 'checkpoint':
          items.push({ type: 'checkpoint', x: ax, y: rideY(ax) });
          break;
        default:
          items.push({ ...base, y: rideY(ax) });
      }
    }
  }

  const checkpoints = items.filter((i) => i.type === 'checkpoint');
  if (checkpoints.length !== 1) throw new Error(`Strecke ${def.id}: genau ein Checkpoint erforderlich (gefunden: ${checkpoints.length})`);
  items.push({ type: 'finish', x: finishX, y: rideY(finishX) });
  items.push({ type: 'start', x: 0, y: rideY(0) });

  // Statische Segmente aus der Polylinie
  const segments = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    segments.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, surf: b.surf, kind: 'terrain' });
  }

  // Deko generieren
  const decor = generateDecor(def, sections, items, pts, groundAt, gaps, rng);

  let minY = Infinity, maxY = -Infinity;
  for (const p of pts) { minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }

  return {
    id: def.id,
    def,
    points: pts,
    segments,
    items,
    water,
    gaps,
    decor,
    checkpointX: checkpoints[0].x,
    finishX,
    startX: 0,
    endX,
    length: finishX,
    minY, maxY,
    deathY: maxY + 14,
    groundAt,
    rideY,
  };
}

function generateDecor(def, sections, items, pts, groundAt, gaps, rng) {
  const out = [];
  const style = def.decor || 'meadow';
  const blocked = [];
  for (const it of items) {
    if (['coin'].includes(it.type)) continue;
    blocked.push([it.x - 3, (it.x2 || it.x) + 3]);
  }
  for (const g of gaps) blocked.push([g.x1 - 1, g.x2 + 1]);
  const isBlocked = (x) => blocked.some(([a, b]) => x > a && x < b);
  const slopeAt = (x) => (groundAt(x + 0.8) - groundAt(x - 0.8)) / 1.6;
  const first = pts[0].x, last = pts[pts.length - 1].x;

  const secAt = (x) => sections.find((s) => x >= s.x0 && x < s.x1);
  // Hintere Ebene: Bäume, Büsche, Felsen, Ruinen
  for (let x = first + 2; x < last - 2; x += rng.range(2.5, 6)) {
    const sec = secAt(x);
    const mode = (sec && sec.decor) || style;
    if (isInGap(x, gaps)) continue;
    if (Math.abs(slopeAt(x)) > 0.6) continue;
    const y = groundAt(x) + 0.15;
    if (mode === 'none') continue;
    const dense = mode === 'forest';
    const r = rng();
    if (mode === 'ruins') {
      if (r < 0.3) out.push({ kind: 'ruin', x, y, s: rng.range(0.8, 1.4), layer: 'back', v: rng.int(0, 2) });
      else if (r < 0.5) out.push({ kind: 'deadtree', x, y, s: rng.range(0.9, 1.4), layer: 'back', v: rng.int(0, 2) });
      else if (r < 0.65) out.push({ kind: 'totem', x, y, s: rng.range(0.9, 1.2), layer: 'back', v: rng.int(0, 2) });
      else if (r < 0.85) out.push({ kind: 'rock', x, y, s: rng.range(0.5, 1.2), layer: 'back', v: rng.int(0, 3) });
      continue;
    }
    if (r < (dense ? 0.55 : 0.22)) out.push({ kind: rng.chance(dense ? 0.55 : 0.3) ? 'pine' : 'tree', x, y, s: rng.range(0.8, 1.35), layer: 'back', v: rng.int(0, 3) });
    else if (r < (dense ? 0.75 : 0.42)) out.push({ kind: 'bush', x, y, s: rng.range(0.6, 1.2), layer: 'back', v: rng.int(0, 2) });
    else if (r < (dense ? 0.82 : 0.5)) out.push({ kind: 'rock', x, y, s: rng.range(0.4, 0.9), layer: 'back', v: rng.int(0, 3) });
    else if (r < 0.56 && !dense) out.push({ kind: 'fence', x, y, s: 1, layer: 'back', v: 0 });
    else if (r < 0.6) out.push({ kind: dense ? 'stump' : 'mushroom', x, y, s: rng.range(0.7, 1.1), layer: 'back', v: rng.int(0, 1) });
  }
  // Vordere Ebene: Gras, Blumen
  for (let x = first + 1; x < last - 1; x += rng.range(0.7, 1.8)) {
    if (isInGap(x, gaps)) continue;
    const sec = secAt(x);
    const mode = (sec && sec.decor) || style;
    if (mode === 'none') continue;
    const y = groundAt(x);
    const r = rng();
    if (mode === 'ruins') {
      if (r < 0.4) out.push({ kind: 'grass', x, y, s: rng.range(0.6, 1), layer: 'front', v: 1 });
      continue;
    }
    if (r < 0.55) out.push({ kind: 'grass', x, y, s: rng.range(0.6, 1.2), layer: 'front', v: rng.int(0, 2) });
    else if (r < 0.8 && !isBlocked(x)) out.push({ kind: 'flower', x, y, s: rng.range(0.7, 1.1), layer: 'front', v: rng.int(0, 4) });
  }
  // Wegweiser am Start
  out.push({ kind: 'sign', x: -6, y: groundAt(-6), s: 1, layer: 'back', v: 0 });
  return out;
}

function isInGap(x, gaps) {
  for (const g of gaps) if (x > g.x1 - 0.5 && x < g.x2 + 0.5) return true;
  return false;
}
