/*
 * MUSIK-DATEN – eigene Kompositionen als Daten für den Sequencer.
 * chords: [Grundton-Versatz, ...Akkordtöne] je Takt; melody: Skalenstufen je 16tel ('.' = Pause)
 */
const _ = '.';
export const MUSIC = {
  menu: {
    bpm: 96, root: 57, // A
    scale: [0, 2, 3, 5, 7, 8, 10],
    chords: [[0, 0, 3, 7], [-4, 0, 4, 7], [3, 0, 4, 7], [-2, 0, 4, 7]],
    patterns: {
      kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.',
      bass: 'x.......x...o...',
    },
    melody: [
      [4, _, 2, _, 4, _, 7, _, 6, _, 4, _, 2, _, _, _],
      [0, _, 2, _, 4, _, 2, _, 0, _, -1, _, 0, _, _, _],
      [2, _, 4, _, 5, _, 4, _, 7, _, 6, _, 4, _, _, _],
      [6, _, 4, _, 3, _, 4, _, 1, _, 2, _, 4, _, _, _],
    ],
    drums: 0.6, pad: 1.2, lead: 0.8, padCut: 900, leadWave: 'triangle', bassWave: 'triangle',
  },
  greenland: {
    bpm: 124, root: 60, // C-Dur
    scale: [0, 2, 4, 5, 7, 9, 11],
    chords: [[0, 0, 4, 7], [7, 0, 4, 7], [9, 0, 3, 7], [5, 0, 4, 7]],
    patterns: {
      kick: 'x...x...x...x...', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.xx',
      bass: 'x.o.x.o.x.o.x.oo',
    },
    melody: [
      [4, _, 4, 5, 7, _, 4, _, 2, _, 4, _, 0, _, _, _],
      [4, _, 6, _, 8, _, 6, 4, 6, _, _, _, 4, _, _, _],
      [5, _, 4, _, 2, _, 4, 5, 7, _, 9, _, 7, _, _, _],
      [3, _, 5, _, 7, _, 8, 7, 5, _, 4, _, 2, _, 0, _],
    ],
    drums: 1, pad: 0.9, lead: 1, padCut: 1600, leadWave: 'square', bassWave: 'sawtooth',
  },
  boss: {
    bpm: 140, root: 50, // D-Moll
    scale: [0, 2, 3, 5, 7, 8, 10],
    chords: [[0, 0, 3, 7], [-4, 0, 4, 7], [-2, 0, 4, 7], [-5, 0, 4, 7]],
    patterns: {
      kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx',
      bass: 'xoxoxoxoxoxoxoxo',
    },
    melody: [
      [7, _, 7, 8, 7, _, 4, _, 5, _, 4, _, 2, _, 4, _],
      [7, _, 9, _, 10, _, 9, 7, 8, _, 7, _, 4, _, _, _],
      [5, _, 7, _, 8, _, 7, 5, 4, _, 5, _, 7, _, _, _],
      [4, _, 6, _, 7, 8, 9, _, 11, _, 10, _, 9, _, 7, _],
    ],
    drums: 1.1, pad: 0.8, lead: 0.9, padCut: 1400, leadWave: 'sawtooth', bassWave: 'square',
  },
  online: {
    bpm: 132, root: 55, // G-Mixolydisch
    scale: [0, 2, 4, 5, 7, 9, 10],
    chords: [[0, 0, 4, 7], [-2, 0, 4, 7], [5, 0, 4, 7], [0, 0, 4, 7]],
    patterns: {
      kick: 'x...x...x...x...', snare: '....x.......x...', hat: '.x.x.x.x.x.x.x.x',
      bass: 'x..ox..ox..ox.o.',
    },
    melody: [
      [0, _, 2, _, 4, _, 7, _, 6, _, 4, _, 2, _, _, _],
      [6, _, 4, _, 3, _, 2, _, 3, _, 4, _, 6, _, _, _],
      [5, _, 7, _, 9, _, 7, _, 5, _, 4, _, 2, _, _, _],
      [4, _, 2, _, 0, _, 2, _, 4, 5, 7, _, 7, _, _, _],
    ],
    drums: 1, pad: 0.9, lead: 0.9, padCut: 1500, leadWave: 'square', bassWave: 'sawtooth',
  },
};
