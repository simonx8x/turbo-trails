// WELT 1 – GRÜNLAND (veröffentlicht)
import t1 from './tracks/greenland/01-green-valley.js';
import t2 from './tracks/greenland/02-forest-rush.js';
import t3 from './tracks/greenland/03-hillstorm.js';
import t4 from './tracks/greenland/04-wild-trails.js';
import t5 from './tracks/greenland/05-greenland-boss.js';

export default {
  id: 'greenland',
  name: 'Grünland',
  status: 'released', // 'released' | 'locked'
  order: 1,
  description: 'Saftige Wiesen, tiefe Wälder, glitzernde Seen – und eine Prüfung, die es in sich hat.',
  music: 'greenland',
  theme: {
    sky: ['#4fb3ff', '#8fd3ff', '#d8f3ff'],
    sun: '#fff6c9',
    far: '#9ccbe0',
    mid: '#6fae5c',
    near: '#4f9a45',
    grass: '#58b83a',
    grassDark: '#3f8f2b',
    grassLight: '#8fdc5a',
    dirt: ['#8a5a32', '#6b4426', '#4e311c'],
    water: ['#3aa6e8', '#1f6fb8'],
    fog: 'rgba(220,240,255,0.35)',
    leaves: ['#3f9a3a', '#56b847', '#2f7d31', '#6cc251'],
    flowers: ['#ff5d8f', '#ffd23f', '#ffffff', '#a66cff', '#ff8a3d'],
  },
  bossTheme: {
    sky: ['#2b1d4a', '#a0456b', '#ffb26b'],
    sun: '#ffd28a',
    far: '#5b3e6e',
    mid: '#4a5f3d',
    near: '#36502f',
    grass: '#4c8f34',
    grassDark: '#2f6324',
    grassLight: '#7cc350',
    dirt: ['#6b4a35', '#4f3526', '#33221a'],
    water: ['#5a7fb8', '#2a3f73'],
    fog: 'rgba(255,190,150,0.25)',
    leaves: ['#3b6b2f', '#4f8a3a', '#2a4f25', '#5f9a44'],
    flowers: ['#ff6b6b', '#ffd166', '#c77dff'],
  },
  tracks: [t1, t2, t3, t4, t5],
};
