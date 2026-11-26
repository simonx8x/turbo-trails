// Führt alle automatischen Tests nacheinander aus: npm test
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const suites = ['physics.test.mjs', 'systems.test.mjs', 'tracks.test.mjs', 'multiplayer.test.mjs'];
let failed = [];
for (const s of suites) {
  console.log(`\n=== ${s} ===`);
  const args = [path.join(dir, s)];
  if (s === 'tracks.test.mjs') args.push('rusty,standard,motocross,phoenix');
  const r = spawnSync(process.execPath, args, { stdio: 'inherit' });
  if (r.status !== 0) failed.push(s);
}
console.log(failed.length ? `\nFehlgeschlagen: ${failed.join(', ')}` : '\nAlle Test-Suites bestanden');
process.exitCode = failed.length ? 1 : 0;
