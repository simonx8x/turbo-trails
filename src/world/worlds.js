/*
 * WORLD SYSTEM
 * Registry aller Welten. Neue Welt = neue Datei + Eintrag in WORLDS.
 * Gesperrte Welten liefern niemals spielbare Strecken.
 */
import greenland from './greenland.js';
import vulkanland from './vulkanland.js';
import { buildTrack } from '../level/track-builder.js';

export const WORLDS = [greenland, vulkanland].sort((a, b) => a.order - b.order);

export function getWorld(id) {
  return WORLDS.find((w) => w.id === id) || null;
}

export function isWorldPlayable(world) {
  return !!world && world.status === 'released' && world.tracks.length > 0;
}

export function getTrackDef(trackId) {
  for (const w of WORLDS) {
    if (!isWorldPlayable(w)) continue;
    const t = w.tracks.find((t) => t.id === trackId);
    if (t) return { world: w, track: t };
  }
  return null;
}

const cache = new Map();
/** Lädt (und cached) die gebaute Strecke. Wirft bei gesperrten Welten. */
export function loadTrack(trackId) {
  const found = getTrackDef(trackId);
  if (!found) throw new Error(`Strecke ${trackId} existiert nicht oder gehört zu einer gesperrten Welt.`);
  if (!cache.has(trackId)) cache.set(trackId, buildTrack(found.track));
  return { world: found.world, def: found.track, track: cache.get(trackId) };
}

/** Strecken, die im Online-Modus erlaubt sind (keine Boss-Strecken!). */
export function onlineTrackIds() {
  const ids = [];
  for (const w of WORLDS) {
    if (!isWorldPlayable(w)) continue;
    for (const t of w.tracks) if (!t.boss && t.online !== false) ids.push(t.id);
  }
  return ids;
}

export function allPlayableTracks() {
  const out = [];
  for (const w of WORLDS) if (isWorldPlayable(w)) for (const t of w.tracks) out.push(t);
  return out;
}
