/*
 * WELT 2 – VULKANLAND (GESPERRT / ZUKÜNFTIGE ERWEITERUNG)
 * ---------------------------------------------------------------
 * Diese Welt ist bewusst NICHT spielbar:
 *   - status: 'locked'  → World-System, Level-Loader, Menü und Server
 *     verweigern das Laden.
 *   - tracks: []        → es existieren keine spielbaren Strecken.
 * Hinweis: Das ist eine Content-Sperre, KEINE Verschlüsselung. Unveröffentlichte
 * Streckendaten sollen später in einem eigenen Ordner
 * (src/world/tracks/vulkanland/) entstehen und erst beim Release hier
 * importiert werden.
 *
 * Zum Freischalten in einem Update:
 *   1. Strecken unter src/world/tracks/vulkanland/ anlegen (gleiches Format wie Grünland)
 *   2. hier importieren und in `tracks` eintragen
 *   3. status auf 'released' setzen und ggf. `unlock` definieren
 */
export default {
  id: 'vulkanland',
  name: 'Vulkanland',
  status: 'locked',
  order: 2,
  description: 'Glühende Lavaströme, schwarzer Fels, Funkenregen. Demnächst verfügbar.',
  teaser: 'Kommt in einem zukünftigen Update',
  plannedTracks: 5,
  music: 'vulkanland',
  unlock: { type: 'release' }, // später z. B. { type: 'stars', world: 'greenland', count: 10 }
  plannedMechanics: ['Lavaströme', 'Glühende Risse', 'Geysire', 'Ascheregen', 'Bröckelnde Basaltsäulen'],
  theme: {
    sky: ['#1a0b0b', '#5a1a0f', '#ff6a1a'],
    sun: '#ffb347',
    far: '#3a1a14',
    mid: '#2a1410',
    near: '#1c0d0a',
    grass: '#3a2a26',
    grassDark: '#231915',
    grassLight: '#ff7b29',
    dirt: ['#2e1f1b', '#1f1512', '#120b09'],
    water: ['#ff7a00', '#d12f00'],
    fog: 'rgba(255,90,30,0.2)',
    leaves: ['#3a2a26'],
    flowers: ['#ff7b29'],
  },
  tracks: [],
};
