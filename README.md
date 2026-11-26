# TURBO TRAILS – 2D-Motorrad-Rennspiel

Seitlich scrollendes Physik-Motorradspiel mit 10 Motorrädern, der Welt **Grünland** (5 Strecken inkl. Boss-Strecke),
Münz- und Freischaltsystem, synthetischem Sound und echtem **Online-1-gegen-1**.
Läuft im Browser (HTML5 Canvas, reines JavaScript), Server in Node.js – **keine externen Abhängigkeiten, kein `npm install` nötig**.

## Starten

Voraussetzung: [Node.js](https://nodejs.org) ab Version 18.

```powershell
npm start
```

Dann im Browser öffnen: **http://localhost:8080**

Der Server liefert das Spiel aus und stellt gleichzeitig den Online-Dienst bereit.
Ohne laufenden Server funktioniert der Einzelspieler nicht (ES-Module brauchen einen HTTP-Server); jeder statische Server reicht dafür,
der Online-Modus braucht jedoch `server/server.js`.

## Steuerung

| Aktion | Tastatur | Controller |
|---|---|---|
| Gas | W / ↑ | RT oder A |
| Bremse / rückwärts (im Stand) | S / ↓ | LT oder B |
| Nach vorne drehen | D / → | Stick rechts / D-Pad |
| Nach hinten drehen | A / ← | Stick links / D-Pad |
| Nitro | Leertaste | RB |
| Zum Checkpoint | R | Y |
| Pause | Esc / P | Start |

## Inhalte

- **10 Motorräder** mit eigener Optik, eigener Fahrphysik und eigenem Motorklang (Konfiguration: `src/vehicles/bikes.js`):
  Rostlaube (Start), Street 600, Mofa Flitzer, MX 450, Ninja 2HR, Knochenbrecher, Phantom (Ghost Bike),
  Goldrausch (Münz-Bike, Münzmagnet), Turbo-Hornisse (Münz-Bike, Nitro lädt nach), Phönix (Geheim-Bike, Wiedergeburt am Sturzort).
  Freischaltbedingung des Phönix ist konfigurierbar (`unlock: { type: 'stars', world: 'greenland', count: 15 }`).
- **Grünland**: Green Valley, Forest Rush, Hillstorm, Wild Trails, Greenland Boss – je genau ein Checkpoint, 3-Sterne-Wertung, Bestzeiten.
- **Booster**: Geschwindigkeit, Sprung, Nitro, Münz-Booster, Geschwindigkeitszonen, Spezialbooster „Aufwind" (für künftige Welten reserviert).
- **Hindernisse/Fallen**: Rampen, Schanzen, Hügel, Brücken, bröckelnde Brücken/Böden, bewegliche Plattformen, Baumstämme, Felsen,
  Trampoline, Stacheln, Felsdecken, schwingende Stämme, Steinsäulen mit Warnlicht, Steinschlag, Matsch/Erde/Stein/Holz-Untergründe.
- **Vulkanland**: sichtbar, aber gesperrt (Content-Sperre, keine Strecken enthalten).
- **Saltos** geben +5 Münzen.

## Online-Modus (1 gegen 1)

1. Server starten (`npm start`). Er zeigt beim Start die Netzwerkadressen an.
2. Beide Spieler öffnen das Spiel über diesen Server – im selben Netzwerk z. B. `http://192.168.0.20:8080`.
3. „Online" → „Gegner suchen" (Matchmaking nach Rating) oder „Privaten Raum erstellen" und den 4-stelligen Code weitergeben.
4. In der Lobby Motorrad wählen, beide „Bereit" → gemeinsamer Countdown → Rennen.

**Über das Internet spielen** – eine der Möglichkeiten:
- Server auf einem Rechner mit Portweiterleitung (TCP 8080) im Router betreiben und die öffentliche IP weitergeben, oder
- auf einem Node-Hosting-Dienst deployen (z. B. Render, Railway, Fly.io, ein eigener VPS). Startbefehl `node server/server.js`,
  Port über die Umgebungsvariable `PORT`. Hinter HTTPS verbindet sich der Client automatisch per `wss://`.
- Im Online-Menü kann unter „Server" eine abweichende Server-Adresse eingetragen werden.

Konten sind nicht nötig: Jeder Spieler erhält lokal ein zufälliges Profil-Token; der Server speichert Rating, Siege und
Online-Münzen unter dem gehashten Token in `server/data/profiles.json`.

**Zwei Spieler auf einem PC testen:** zweites Fenster mit `http://localhost:8080/?profil=2` öffnen (eigener Spielstand).
Hinweis: Browser pausieren Tabs im Hintergrund – beide Fenster nebeneinander anordnen.

## Tests

```powershell
npm test
```

- `tests/physics.test.mjs` – Ruhelage, Beschleunigung, Sprünge, Landungen, Sturz, Unterschiede der Motorräder
- `tests/systems.test.mjs` – Speichern/Laden, Prüfsumme, Münzen, Käufe, Freischaltungen, Sterne, Content-Sperre, Booster, Checkpoint/Respawn
- `tests/tracks.test.mjs` – ein Autopilot fährt alle Strecken mit mehreren Motorrädern
- `tests/multiplayer.test.mjs` – startet den echten Server, zwei WebSocket-Clients fahren ein komplettes Rennen;
  prüft Synchronisierung, Ergebnis, Belohnung, Rating, Schummel-Erkennung, Raumcodes, Verbindungsabbruch und Wiederverbindung

Hilfswerkzeuge: `tests/balance.mjs` (Zeiten aller Motorräder, solo/online), `tests/trace.mjs` (Physik-Verlauf an einer Stelle),
`tests/sections.mjs` (Abschnittspositionen einer Strecke).

Weitere Details: [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md)
Veröffentlichen & Updates: [docs/VEROEFFENTLICHEN.md](docs/VEROEFFENTLICHEN.md) · Änderungen: [CHANGELOG.md](CHANGELOG.md)
