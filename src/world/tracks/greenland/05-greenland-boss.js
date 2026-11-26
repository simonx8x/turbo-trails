/*
 * STRECKE 5 – GREENLAND BOSS (Sehr schwer) – „Die Prüfung der alten Ruinen"
 * Kein Bosskampf, sondern eine Abfolge von Fallen-Kombinationen, die Timing,
 * Tempo und Kontrolle prüfen. Alle Fallen sind sichtbar angekündigt
 * (Warnschilder, Schatten, Warnlichter) und mit Schwung fahrbar –
 * wer zügig fährt, muss fast nie anhalten.
 * Nur im Einzelspieler verfügbar (boss: true → Online-Modus gesperrt).
 *
 * Phase 1 Auftakt:  bröckelnde Brücke → Steinschlag → Stachelsprung
 * Phase 2 Takt:     Säulen-Paar → wandernde Plattformen → Checkpoint
 * Phase 3 Einsturz: einstürzender Boden → Pendel → enge Felsdecke → Trampolin über Stacheln → Steinschlag-Abfahrt
 * Phase 4 Finale:   Riesensprung → Säulen-Welle → bröckelnde Brücke → Stachel-Schanze → Zielsprint
 */
export default {
  id: 'gl-5',
  index: 5,
  name: 'Greenland Boss',
  subtitle: 'Die Prüfung der alten Ruinen',
  difficulty: 5,
  difficultyLabel: 'Sehr schwer',
  boss: true,
  surface: 'grass',
  decor: 'ruins',
  themeVariant: 'boss',
  stars: { three: 56, two: 74 },
  tips: ['Bröckelnde Brücken: Nicht anhalten – Schwung ist dein Freund.', 'Schatten am Boden kündigen Steinschlag an. Gas geben!', 'Das Trampolin trägt dich über die Stacheln – lande gerade.', 'Die Säulen-Welle wandert: fahre im Takt durch die Lücke.'],
  sections: [
    // Phase 1 – Auftakt
    { t: 'flat', len: 32, items: [{ type: 'sign', at: 4, text: 'BOSS' }, { type: 'coins', at: 12, n: 6 }] },
    { t: 'hills', len: 32, amp: 1.6, count: 1, items: [{ type: 'coins', at: 10, n: 6, sp: 1.6, h: 1.4 }] },
    { t: 'flat', len: 16, items: [{ type: 'speed', at: 3 }, { type: 'sign', at: 12, text: '!' }] },
    { t: 'crumble', len: 26, depth: 9, sag: 0.25, style: 'wood', delay: 0.3, items: [{ type: 'coins', at: 2, n: 10, sp: 2.4, pattern: 'abs', h: 1.3 }] },
    { t: 'flat', len: 30, items: [{ type: 'fallingRocks', at: 15, n: 3, sp: 3, trigger: 7, r: 0.5 }, { type: 'coins', at: 6, n: 8, sp: 2.4 }] },
    { t: 'flat', len: 24, items: [{ type: 'coins', at: 4, n: 5, sp: 4 }, { type: 'sign', at: 18, text: '!' }] },
    { t: 'table', len: 8, items: [{ type: 'speed', at: 1 }] },
    { t: 'kicker', len: 9, rise: 1.6 },
    { t: 'flat', len: 26, items: [{ type: 'spikes', at: 3, len: 7 }, { type: 'coins', at: 1, n: 6, sp: 1.6, pattern: 'arc', arc: 2.2, base: 'ground', h: 1.4 }] },
    { t: 'flat', len: 14 },
    // Phase 2 – Takt der Säulen
    { t: 'flat', len: 36, items: [{ type: 'sign', at: 1, text: '!' }, { type: 'piston', at: 12, w: 1.4, up: 2.0, phase: 0 }, { type: 'piston', at: 26, w: 1.4, up: 2.0, phase: 0.2 }, { type: 'coins', at: 17, n: 4, sp: 1.4 }] },
    { t: 'flat', len: 8 },
    {
      t: 'chasm', len: 23, depth: 11, exit: 0,
      items: [
        { type: 'platform', at: 0.6, len: 6.6, dh: 0, mx: 0.55, period: 2.2, phase: 0 },
        { type: 'platform', at: 8.2, len: 6.6, dh: 0, mx: 0.55, period: 2.2, phase: 3.14 },
        { type: 'platform', at: 15.8, len: 6.6, dh: 0, mx: 0.55, period: 2.2, phase: 0 },
        { type: 'coins', at: 2, n: 9, sp: 2.2, pattern: 'abs', h: 1.4 },
      ],
    },
    { t: 'hills', len: 40, amp: 2.5, count: 1, items: [{ type: 'coins', at: 14, n: 6, sp: 1.8, h: 1.3 }] },
    { t: 'flat', len: 24, items: [{ type: 'checkpoint', at: 10 }] },
    // Phase 3 – Einsturz
    { t: 'flat', len: 10, items: [{ type: 'sign', at: 2, text: '!' }, { type: 'speed', at: 5 }] },
    { t: 'crumble', len: 30, depth: 7, sag: 0, style: 'dirt', delay: 0.34, items: [{ type: 'coins', at: 3, n: 8, sp: 3, pattern: 'abs', h: 1.2 }] },
    { t: 'hills', len: 44, amp: 3, count: 1, items: [{ type: 'pendulum', at: 22 }, { type: 'coins', at: 8, n: 4, h: 1.4 }] },
    { t: 'flat', len: 34, decor: 'none', surf: 'stone', items: [{ type: 'sign', at: 0, text: '!' }, { type: 'ceiling', at: 2, len: 30, h: 2.5 }, { type: 'coins', at: 4, n: 11, sp: 2.6, h: 0.85 }] },
    { t: 'flat', len: 34, items: [{ type: 'trampoline', at: 4, len: 3 }, { type: 'spikes', at: 9.5, len: 7 }, { type: 'coins', at: 6, n: 7, sp: 2, pattern: 'arc', arc: 4.5, base: 'ground', h: 1.6 }] },
    { t: 'slope', len: 30, rise: -5, items: [{ type: 'fallingRocks', at: 14, n: 2, sp: 4, trigger: 7, r: 0.5 }, { type: 'nitro', at: 4 }] },
    { t: 'flat', len: 30, items: [{ type: 'pendulum', at: 10, phase: 1 }, { type: 'pendulum', at: 22, phase: 2.6 }, { type: 'coins', at: 14, n: 4, sp: 1.6 }] },
    { t: 'bumps', len: 26, amp: 0.4, count: 6, surf: 'dirt', items: [{ type: 'coins', at: 2, n: 6, sp: 4 }] },
    // Phase 3b – Wechselspiel: Sprungbrett über Stacheln, Steinschlag auf dem Hügel, wackelnde Plattformen
    { t: 'flat', len: 30, items: [{ type: 'sign', at: 1, text: '!' }, { type: 'jump', at: 6 }, { type: 'spikes', at: 11, len: 6 }, { type: 'coins', at: 9, n: 6, sp: 1.8, pattern: 'arc', arc: 4, base: 'ground', h: 1.5 }] },
    { t: 'slope', len: 30, rise: 4, items: [{ type: 'fallingRocks', at: 18, n: 2, sp: 3.5, trigger: 7, r: 0.45 }, { type: 'coins', at: 4, n: 6, sp: 4 }] },
    { t: 'flat', len: 6 },
    {
      t: 'chasm', len: 21, depth: 10, exit: -1,
      items: [
        { type: 'platform', at: 0.6, len: 6, dh: -0.15, my: 0.2, period: 2.4, phase: 0 },
        { type: 'platform', at: 7.4, len: 6, dh: -0.5, my: 0.2, period: 2.4, phase: 2.1 },
        { type: 'platform', at: 14.2, len: 6.2, dh: -0.85, my: 0.2, period: 2.4, phase: 4.2 },
        { type: 'coins', at: 2, n: 8, sp: 2.4, pattern: 'abs', h: 1.2 },
      ],
    },
    { t: 'slope', len: 26, rise: -3, items: [{ type: 'pendulum', at: 14, phase: 2 }] },
    { t: 'flat', len: 30, surf: 'mud', items: [{ type: 'piston', at: 14, w: 1.4, up: 2.0, phase: 0.4 }, { type: 'coins', at: 4, n: 8, sp: 3 }] },
    // Phase 4 – Finale
    { t: 'flat', len: 24, items: [{ type: 'speed', at: 3 }, { type: 'speed', at: 12 }] },
    { t: 'kicker', len: 14, rise: 3 },
    { t: 'gap', len: 15, depth: 10, exit: -1, items: [{ type: 'coins', at: 0, n: 8, sp: 1.9, pattern: 'arc', arc: 2.6, h: 1 }] },
    { t: 'landing', len: 18, drop: 2 },
    { t: 'flat', len: 42, items: [{ type: 'sign', at: 1, text: '!' }, { type: 'piston', at: 12, w: 1.4, up: 2.0, phase: 0, hold: 0.8 }, { type: 'piston', at: 21, w: 1.4, up: 2.0, phase: 0.13, hold: 0.8 }, { type: 'piston', at: 30, w: 1.4, up: 2.0, phase: 0.26, hold: 0.8 }] },
    { t: 'flat', len: 10, items: [{ type: 'speed', at: 3 }] },
    { t: 'crumble', len: 28, depth: 9, sag: 0.35, style: 'wood', delay: 0.28, items: [{ type: 'coins', at: 2, n: 10, sp: 2.4, pattern: 'abs', h: 1.4 }] },
    { t: 'flat', len: 20, items: [{ type: 'fallingRocks', at: 12, n: 3, sp: 2.6, trigger: 7, r: 0.45 }] },
    { t: 'flat', len: 16, items: [{ type: 'speed', at: 2 }] },
    { t: 'ramp', len: 10, rise: 2 },
    { t: 'flat', len: 30, items: [{ type: 'spikes', at: 4, len: 8 }, { type: 'coins', at: 2, n: 7, sp: 1.8, pattern: 'arc', arc: 2.5, base: 'ground', h: 1.4 }] },
    { t: 'hills', len: 40, amp: 2, count: 1, items: [{ type: 'coins', at: 10, n: 8, sp: 2.4, h: 1.3 }] },
    { t: 'flat', len: 44, items: [{ type: 'zone', at: 2, len: 36, accel: 8 }, { type: 'coins', at: 6, n: 12, sp: 2.6 }] },
  ],
};
