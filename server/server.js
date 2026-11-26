/*
 * TURBO TRAILS – Server
 * Liefert das Spiel aus (statische Dateien) und stellt den Online-1v1-Dienst
 * per WebSocket unter /ws bereit.
 *
 * Start:  node server/server.js          (Port 8080, oder PORT=xxxx)
 * Spiel:  http://localhost:8080
 * Andere Spieler im LAN: http://<deine-IP>:8080
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { attachWebSocket } from './ws.js';
import { GameServer } from './game-server.js';
import { ProfileStore } from './profiles.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || '0.0.0.0';
const DATA = process.env.DATA_DIR || path.join(ROOT, 'server', 'data');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.webp': 'image/webp', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2',
};
// Nur diese Bereiche werden ausgeliefert (Serverdaten & Tests bleiben privat)
const PUBLIC = ['/index.html', '/css/', '/src/', '/assets/', '/favicon.svg'];

const profiles = new ProfileStore(path.join(DATA, 'profiles.json'));
const game = new GameServer(profiles);

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let p = decodeURIComponent(url.pathname);
  if (p === '/api/health') return json(res, { ok: true, players: game.players.size, matches: game.matches.size, queue: game.queue.length });
  if (p === '/api/leaderboard') return json(res, profiles.leaderboard());
  if (p === '/') p = '/index.html';
  if (!PUBLIC.some((pre) => p === pre || p.startsWith(pre))) { res.writeHead(404); return res.end('Not found'); }
  const file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  });
});

function json(res, obj) {
  res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(obj));
}

attachWebSocket(server, '/ws', (conn) => game.onConnection(conn));

server.listen(PORT, HOST, () => {
  console.log(`\n  TURBO TRAILS läuft:  http://localhost:${PORT}`);
  for (const ifs of Object.values(os.networkInterfaces())) for (const i of ifs || []) if (i.family === 'IPv4' && !i.internal) console.log(`  Im Netzwerk:         http://${i.address}:${PORT}`);
  console.log('  Online-1v1: WebSocket unter /ws\n');
});

const shutdown = () => { profiles.flush(); process.exit(0); };
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
