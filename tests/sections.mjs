// Debug: Abschnitts-Positionen einer Strecke ausgeben: node tests/sections.mjs gl-3
import { getTrackDef } from '../src/world/worlds.js';
const def = getTrackDef(process.argv[2] || 'gl-1').track;
let x = 0, h = 0;
def.sections.forEach((s, i) => {
  const len = s.len ?? 0.3;
  const dh = { slope: s.rise, kicker: s.rise, landing: -(s.drop || 0), drop: -(s.h || 0), step: s.h, gap: s.exit || 0, chasm: s.exit || 0, bridge: s.exit || 0, crumble: s.exit || 0, hills: s.rise || 0, ramp: 0 }[s.t] || 0;
  console.log(`${String(i).padStart(2)} ${s.t.padEnd(8)} x=${x.toFixed(0).padStart(5)}..${(x + len).toFixed(0).padEnd(5)} h=${h.toFixed(1).padStart(5)}  ${(s.items || []).map((it) => it.type + '@' + (x + (it.at || 0)).toFixed(0)).join(' ')}`);
  x += len + (s.t === 'ramp' ? 0.25 : 0); h += dh;
});
