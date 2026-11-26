/*
 * ZENTRALE MOTORRAD-KONFIGURATION
 * ---------------------------------------------------------------
 * Jedes Motorrad wird ausschließlich hier beschrieben. Neue Motorräder
 * können durch Anhängen eines weiteren Objekts ergänzt werden – Garage,
 * Physik, Renderer und Sound lesen alle Werte aus dieser Datei.
 *
 * Einheiten: Meter, Kilogramm, Sekunden, Newton(meter). y zeigt nach UNTEN.
 * Fahrwerkspositionen sind relativ zum Schwerpunkt des Fahrgestells.
 *
 * physics:
 *   mass          Masse Fahrgestell + Fahrer
 *   wheelMass     Masse je Rad
 *   wheelR        Radradius
 *   rearWheel     Ruheposition Hinterrad [x,y]
 *   frontWheel    Ruheposition Vorderrad [x,y]
 *   rake          Lenkkopfwinkel (Grad) – Richtung der vorderen Federachse
 *   rearLen/frontLen  Länge der Federbeine in Ruhe
 *   travel        maximaler Einfederweg, extend = maximaler Ausfederweg
 *   springK/damping   Federhärte (N/m) / Dämpfung (Ns/m) je Rad
 *   torque        Antriebsmoment am Hinterrad (Nm)
 *   maxSpeed      Höchstgeschwindigkeit (m/s)
 *   torqueCurve   'peaky' | 'linear' | 'flat' – Kraftentfaltung
 *   brake         Bremsmoment (Nm)
 *   airControl    Winkelbeschleunigung durch Neigen in der Luft (rad/s²)
 *   groundControl Anteil der Neigekraft am Boden
 *   maxSpin       maximale Drehrate durch Neigen (rad/s)
 *   grip          Reibwert Reifen, offroad = Multiplikator auf Matsch/Sand/Erde
 *   drag          Luftwiderstandsbeiwert (gesamt)
 *   reaction      Anteil des Antriebsmoments, der aufs Fahrgestell wirkt (Wheelies)
 *   gravityScale  Schwerkraftfaktor (leichte/„magische" Bikes)
 *   rebound       Zusatz-Pop beim Ausfedern (Sprungkraft)
 *   stability     Selbstaufrichtung in der Luft (0..1)
 *   crashTolerance Aufprallgeschwindigkeit am Rahmen, die noch toleriert wird
 *   instability   zufälliges Wackeln (rostige Mühle)
 * abilities: Spezialfähigkeiten (im Online-Modus deaktiviert)
 * audio: Parameter für den synthetischen Motorklang
 * visual: Parameter für den prozeduralen Sprite-Renderer
 */

export const BIKES = [
  {
    id: 'rusty',
    name: 'Rostlaube',
    tagline: 'Hat schon bessere Tage gesehen. Viele davon.',
    price: 0,
    unlock: { type: 'free' },
    physics: {
      mass: 205, wheelMass: 14, wheelR: 0.34,
      rearWheel: [-0.74, 0.44], frontWheel: [0.74, 0.44], rake: 27,
      rearLen: 0.36, frontLen: 0.78, travel: 0.2, extend: 0.08,
      springK: 11500, damping: 620,
      torque: 280, maxSpeed: 19.5, torqueCurve: 'linear', brake: 800,
      airControl: 7.2, groundControl: 0.45, maxSpin: 4.6,
      grip: 0.92, offroad: 0.95, drag: 0.42, reaction: 0.78,
      gravityScale: 1, rebound: 0.0, stability: 0.0, crashTolerance: 9, instability: 0.9,
    },
    abilities: {},
    audio: { kind: 'thumper', base: 38, top: 120, gears: 4, rough: 0.9, cyl: 1, detune: 9, filter: 1100, backfire: 0.35 },
    visual: {
      type: 'street', frame: '#7a4a2c', primary: '#9b5b37', secondary: '#5f6b58', accent: '#c58b4b',
      tire: '#22201f', rim: '#6f6a63', rimStyle: 'spokes', spokes: 9, exhaust: 'rusty', seat: '#3b2b22',
      rust: true, rider: { suit: '#5c6e8a', helmet: '#c9a227', visor: '#2a3340' },
    },
  },
  {
    id: 'standard',
    name: 'Street 600',
    tagline: 'Ausgewogen, zuverlässig, sauber lackiert.',
    price: 150,
    unlock: { type: 'coins' },
    physics: {
      mass: 190, wheelMass: 13, wheelR: 0.34,
      rearWheel: [-0.74, 0.44], frontWheel: [0.76, 0.44], rake: 25,
      rearLen: 0.36, frontLen: 0.8, travel: 0.2, extend: 0.08,
      springK: 15000, damping: 980,
      torque: 340, maxSpeed: 25, torqueCurve: 'linear', brake: 1100,
      airControl: 8.5, groundControl: 0.5, maxSpin: 5.2,
      grip: 1.0, offroad: 0.95, drag: 0.36, reaction: 0.62,
      gravityScale: 1, rebound: 0.05, stability: 0.05, crashTolerance: 10, instability: 0,
    },
    abilities: {},
    audio: { kind: 'twin', base: 45, top: 170, gears: 5, rough: 0.35, cyl: 2, detune: 4, filter: 1800, backfire: 0.1 },
    visual: {
      type: 'street', frame: '#2c3440', primary: '#1f7ae0', secondary: '#e9eef5', accent: '#ffb000',
      tire: '#1b1b1d', rim: '#c9d2dc', rimStyle: 'cast', spokes: 5, exhaust: 'chrome', seat: '#1d1f24',
      rider: { suit: '#1f2a3a', helmet: '#1f7ae0', visor: '#9fd3ff' },
    },
  },
  {
    id: 'mofa',
    name: 'Mofa Flitzer',
    tagline: 'Klein, leicht, laut – und unverschämt wendig.',
    price: 300,
    unlock: { type: 'coins' },
    physics: {
      mass: 105, wheelMass: 6, wheelR: 0.25,
      rearWheel: [-0.56, 0.42], frontWheel: [0.58, 0.42], rake: 22,
      rearLen: 0.3, frontLen: 0.62, travel: 0.15, extend: 0.07,
      springK: 7200, damping: 430,
      torque: 125, maxSpeed: 16.5, torqueCurve: 'flat', brake: 500,
      airControl: 12, groundControl: 0.6, maxSpin: 6.8,
      grip: 1.05, offroad: 1.0, drag: 0.3, reaction: 0.5,
      gravityScale: 0.9, rebound: 0.25, stability: 0.1, crashTolerance: 9, instability: 0,
    },
    abilities: { pedalAssist: true },
    audio: { kind: 'twostroke', base: 90, top: 330, gears: 1, rough: 0.5, cyl: 1, detune: 14, filter: 3200, backfire: 0 },
    visual: {
      type: 'moped', frame: '#d64545', primary: '#ff6b5a', secondary: '#fff4d6', accent: '#ffd166',
      tire: '#232323', rim: '#e8e8e8', rimStyle: 'spokes', spokes: 12, exhaust: 'small', seat: '#5a3a2a',
      rider: { suit: '#4c9f70', helmet: '#fff4d6', visor: '#3a3a3a', open: true },
    },
  },
  {
    id: 'motocross',
    name: 'MX 450',
    tagline: 'Lange Federwege, grobe Stollen, kein Hindernis zu hoch.',
    price: 600,
    unlock: { type: 'coins' },
    physics: {
      mass: 172, wheelMass: 12, wheelR: 0.36,
      rearWheel: [-0.72, 0.5], frontWheel: [0.8, 0.5], rake: 26,
      rearLen: 0.44, frontLen: 0.92, travel: 0.3, extend: 0.1,
      springK: 13500, damping: 1150,
      torque: 380, maxSpeed: 26, torqueCurve: 'peaky', brake: 1150,
      airControl: 10.5, groundControl: 0.55, maxSpin: 6.0,
      grip: 1.06, offroad: 1.3, drag: 0.4, reaction: 0.58,
      gravityScale: 1, rebound: 0.15, stability: 0.08, crashTolerance: 12, instability: 0,
    },
    abilities: {},
    audio: { kind: 'single', base: 55, top: 230, gears: 5, rough: 0.6, cyl: 1, detune: 6, filter: 2400, backfire: 0.2 },
    visual: {
      type: 'dirt', frame: '#d0d4d8', primary: '#ff7a00', secondary: '#1b1b1b', accent: '#ffffff',
      tire: '#1a1a1a', rim: '#d9d9d9', rimStyle: 'spokes', spokes: 14, exhaust: 'mx', seat: '#111111', knobby: true,
      number: '45', rider: { suit: '#ff7a00', helmet: '#ffffff', visor: '#222', peak: true },
    },
  },
  {
    id: 'ninja',
    name: 'Ninja 2HR',
    tagline: 'Pure Gewalt in aerodynamischer Verkleidung.',
    price: 1800,
    unlock: { type: 'coins' },
    physics: {
      mass: 200, wheelMass: 13, wheelR: 0.34,
      rearWheel: [-0.76, 0.42], frontWheel: [0.8, 0.42], rake: 23,
      rearLen: 0.32, frontLen: 0.74, travel: 0.13, extend: 0.06,
      springK: 23000, damping: 1500,
      torque: 540, maxSpeed: 36, torqueCurve: 'peaky', brake: 1500,
      airControl: 6.8, groundControl: 0.42, maxSpin: 4.6,
      grip: 1.12, offroad: 0.72, drag: 0.24, reaction: 0.5,
      gravityScale: 1, rebound: 0.0, stability: 0.12, crashTolerance: 8.5, instability: 0,
    },
    abilities: {},
    audio: { kind: 'inline4', base: 70, top: 420, gears: 6, rough: 0.15, cyl: 4, detune: 2, filter: 4200, backfire: 0.25 },
    visual: {
      type: 'sport', frame: '#141414', primary: '#22c55e', secondary: '#0b0f0c', accent: '#d1fae5',
      tire: '#151515', rim: '#22c55e', rimStyle: 'cast', spokes: 3, exhaust: 'under', seat: '#111',
      wideRear: true, rider: { suit: '#0f1511', helmet: '#22c55e', visor: '#0b1a12', tuck: true },
    },
  },
  {
    id: 'bone',
    name: 'Knochenbrecher',
    tagline: 'Gebaut aus dem, was übrig blieb. Springt wie der Teufel.',
    price: 1200,
    unlock: { type: 'coins' },
    physics: {
      mass: 160, wheelMass: 11, wheelR: 0.36,
      rearWheel: [-0.72, 0.5], frontWheel: [0.8, 0.5], rake: 28,
      rearLen: 0.44, frontLen: 0.92, travel: 0.28, extend: 0.12,
      springK: 14500, damping: 820,
      torque: 395, maxSpeed: 27, torqueCurve: 'linear', brake: 1050,
      airControl: 11.5, groundControl: 0.5, maxSpin: 6.6,
      grip: 1.0, offroad: 1.15, drag: 0.38, reaction: 0.7,
      gravityScale: 0.94, rebound: 0.45, stability: 0.0, crashTolerance: 11, instability: 0.15,
    },
    abilities: { boneDust: true },
    audio: { kind: 'rattle', base: 48, top: 210, gears: 5, rough: 1.0, cyl: 1, detune: 18, filter: 1600, backfire: 0.45 },
    visual: {
      type: 'skeleton', frame: '#e8e1cf', primary: '#2a2530', secondary: '#e8e1cf', accent: '#9be15d',
      tire: '#141016', rim: '#e8e1cf', rimStyle: 'bone', spokes: 6, exhaust: 'bone', seat: '#3a2f3f',
      rider: { suit: '#2a2530', helmet: '#e8e1cf', visor: '#9be15d', skull: true },
    },
  },
  {
    id: 'ghost',
    name: 'Phantom',
    tagline: 'Halb hier, halb im Jenseits. Gleitet mehr als es fährt.',
    price: 2500,
    unlock: { type: 'coins' },
    physics: {
      mass: 145, wheelMass: 10, wheelR: 0.35,
      rearWheel: [-0.76, 0.46], frontWheel: [0.8, 0.46], rake: 25,
      rearLen: 0.38, frontLen: 0.84, travel: 0.24, extend: 0.1,
      springK: 12500, damping: 1050,
      torque: 400, maxSpeed: 30, torqueCurve: 'linear', brake: 1200,
      airControl: 12.5, groundControl: 0.55, maxSpin: 6.4,
      grip: 1.02, offroad: 1.05, drag: 0.16, reaction: 0.45,
      gravityScale: 0.84, rebound: 0.1, stability: 0.15, crashTolerance: 14, instability: 0,
    },
    abilities: { ghostTrail: true },
    audio: { kind: 'ethereal', base: 110, top: 520, gears: 1, rough: 0, cyl: 0, detune: 7, filter: 2600, backfire: 0 },
    visual: {
      type: 'ghost', frame: '#7df9ff', primary: '#a78bfa', secondary: '#e0f7ff', accent: '#7df9ff',
      tire: '#7df9ff', rim: '#c4b5fd', rimStyle: 'glow', spokes: 0, exhaust: 'wisp', seat: '#6d5bd0',
      alpha: 0.72, glow: '#7df9ff', rider: { suit: '#4c3f91', helmet: '#e0f7ff', visor: '#7df9ff', hood: true },
    },
  },
  {
    id: 'goldrush',
    name: 'Goldrausch',
    tagline: 'Schwerer Cruiser aus purem Gold. Zieht Münzen magisch an.',
    price: 3500,
    unlock: { type: 'coins' },
    physics: {
      mass: 265, wheelMass: 16, wheelR: 0.36,
      rearWheel: [-0.88, 0.44], frontWheel: [0.92, 0.44], rake: 33,
      rearLen: 0.34, frontLen: 0.92, travel: 0.17, extend: 0.06,
      springK: 21000, damping: 1500,
      torque: 600, maxSpeed: 33, torqueCurve: 'flat', brake: 1500,
      airControl: 5.6, groundControl: 0.4, maxSpin: 3.8,
      grip: 1.08, offroad: 0.9, drag: 0.4, reaction: 0.35,
      gravityScale: 1, rebound: 0.0, stability: 0.55, crashTolerance: 11, instability: 0,
    },
    abilities: { magnet: 3.2 },
    audio: { kind: 'vtwin', base: 32, top: 140, gears: 5, rough: 0.7, cyl: 2, detune: 3, filter: 1300, backfire: 0.3 },
    visual: {
      type: 'chopper', frame: '#b8860b', primary: '#ffd700', secondary: '#fff1a8', accent: '#ff8c00',
      tire: '#1d1a12', rim: '#ffe27a', rimStyle: 'cast', spokes: 7, exhaust: 'fishtail', seat: '#5a3a12',
      shine: true, rider: { suit: '#3a2a10', helmet: '#ffd700', visor: '#2a1f08', open: true },
    },
  },
  {
    id: 'hornet',
    name: 'Turbo-Hornisse',
    tagline: 'Experimenteller Jet-Antrieb. Nitro lädt sich selbst nach.',
    price: 5000,
    unlock: { type: 'coins' },
    physics: {
      mass: 150, wheelMass: 11, wheelR: 0.33,
      rearWheel: [-0.74, 0.44], frontWheel: [0.78, 0.44], rake: 24,
      rearLen: 0.36, frontLen: 0.8, travel: 0.2, extend: 0.09,
      springK: 15000, damping: 1150,
      torque: 420, maxSpeed: 31, torqueCurve: 'linear', brake: 1300,
      airControl: 10.5, groundControl: 0.55, maxSpin: 6.0,
      grip: 1.04, offroad: 1.0, drag: 0.26, reaction: 0.5,
      gravityScale: 0.96, rebound: 0.1, stability: 0.2, crashTolerance: 10.5, instability: 0,
    },
    abilities: { nitroRegen: 0.07, nitroCapacity: 1.6 },
    audio: { kind: 'turbine', base: 140, top: 640, gears: 1, rough: 0.05, cyl: 0, detune: 5, filter: 5200, backfire: 0 },
    visual: {
      type: 'jet', frame: '#1c1c1c', primary: '#ffcc00', secondary: '#1c1c1c', accent: '#ff3d00',
      tire: '#141414', rim: '#ffcc00', rimStyle: 'turbine', spokes: 8, exhaust: 'jet', seat: '#222',
      stripes: true, rider: { suit: '#1c1c1c', helmet: '#ffcc00', visor: '#ff3d00' },
    },
  },
  {
    id: 'phoenix',
    name: 'Phönix',
    tagline: 'Legende in Flammen. Wer stürzt, steigt aus der Asche wieder auf.',
    price: 0,
    secret: true,
    // Freischaltbedingung frei konfigurierbar: type 'stars' | 'coinsCollected' | 'tracksCompleted' | 'onlineWins'
    unlock: { type: 'stars', world: 'greenland', count: 15, hint: 'Hole alle 15 Sterne in Grünland.' },
    physics: {
      mass: 165, wheelMass: 11, wheelR: 0.35,
      rearWheel: [-0.76, 0.46], frontWheel: [0.8, 0.46], rake: 25,
      rearLen: 0.38, frontLen: 0.84, travel: 0.24, extend: 0.1,
      springK: 16000, damping: 1200,
      torque: 500, maxSpeed: 35, torqueCurve: 'linear', brake: 1400,
      airControl: 12, groundControl: 0.55, maxSpin: 6.4,
      grip: 1.1, offroad: 1.1, drag: 0.26, reaction: 0.5,
      gravityScale: 0.92, rebound: 0.2, stability: 0.15, crashTolerance: 12, instability: 0,
    },
    abilities: { rebirth: true, flames: true },
    audio: { kind: 'roar', base: 60, top: 360, gears: 6, rough: 0.4, cyl: 3, detune: 5, filter: 3200, backfire: 0.6 },
    visual: {
      type: 'phoenix', frame: '#3a0d0d', primary: '#ff4d00', secondary: '#ffb300', accent: '#fff3b0',
      tire: '#160a06', rim: '#ffb300', rimStyle: 'flame', spokes: 5, exhaust: 'flame', seat: '#2a0a05',
      glow: '#ff6a00', rider: { suit: '#2a0a05', helmet: '#ff4d00', visor: '#ffe066' },
    },
  },
];

export const DEFAULT_BIKE_ID = 'rusty';
