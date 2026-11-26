# Architektur & technische Entscheidungen

## Technologie

| Entscheidung | Begründung |
|---|---|
| HTML5 Canvas 2D + reines JavaScript (ES-Module) | Läuft ohne Installation in jedem Browser, schnelle Iteration, keine Build-Kette. |
| Eigene Physik statt Engine | Motorradphysik ist der Kern des Spiels und braucht volle Kontrolle (Federbeine, Raddrehung, Wheelies). |
| Prozedurale Grafik (Vektor + vorgerenderte Sprites) | Einheitlicher, eigener Artstyle ohne Lizenzfragen; Motorräder sind voll parametrisiert. |
| Synthetischer Sound (Web Audio) | Motorklang reagiert stufenlos auf Drehzahl/Gang; kein Asset-Download. |
| Node.js-Server ohne Abhängigkeiten | Eigene WebSocket-Implementierung (`server/ws.js`) – `npm start` genügt. |
| Gemeinsamer Code Client/Server | Streckenbau, Weltkonfiguration und Motorraddaten laufen identisch im Browser, im Server (Validierung) und in Tests. |

## Module (Verzeichnis `src/`)

| Bereich | Datei(en) |
|---|---|
| Game Core | `core/race.js` (RaceSession: Timer, Stürze, Respawn, Münzen, Stunts), `main.js` (App, Schleife, Szenen) |
| Physics Engine | `physics/bike-physics.js`, `physics/surfaces.js` |
| Motorcycle System / Vehicle Database | `vehicles/bikes.js` (zentrale Konfiguration), `vehicles/vehicle-db.js` (Anzeige-Werte, Online-Balancing) |
| Level System | `level/track-builder.js` (Daten → Geometrie), `level/level.js` (Laufzeit, Kollisionsgitter), `level/entities.js` (Elemente-Registry) |
| World System | `world/worlds.js` (Registry, Sperrlogik), `world/greenland.js`, `world/vulkanland.js`, `world/tracks/greenland/*.js` |
| Coin / Progression / Statistics | `systems/progression.js` |
| Checkpoint System | `level/entities.js` (checkpoint), `level/level.js` (spawnPoint, resetTraps), `core/race.js` (respawn) |
| Save System | `systems/save.js` (Versionierung, Migration, Prüfsumme, Backup) |
| Settings | Teil des Spielstands (`settings`), angewendet in `main.js` |
| Audio System | `audio/audio.js`, `audio/music-data.js` |
| UI System | `ui/ui.js`, `css/style.css` |
| Rendering | `render/renderer.js`, `background.js`, `terrain-render.js`, `entity-render.js`, `bike-render.js`, `particles.js` |
| Multiplayer | `net/protocol.js`, `net/net-client.js`, `server/game-server.js`, `server/server.js`, `server/profiles.js` |
| KI-Autopilot (nur Menü-Demo & Tests) | `ai/autopilot.js` |

## Physik

- Fester Zeitschritt 240 Hz (Sequential-Impulse-Löser, 8 Iterationen).
- Fahrgestell = starrer Körper; zwei Räder = eigene Massen mit Drehträgheit.
- Federbein: Feder + Dämpfer entlang der Federachse (vorne mit Lenkkopfwinkel), Anschläge für Ein-/Ausfedern,
  Impuls-Bedingung quer zur Achse hält das Rad in der Gabel.
- Antrieb als Drehmoment auf das Hinterrad; Vortrieb entsteht über Reibung (Coulomb, Reibwert pro Untergrund × Reifen × Offroad-Faktor).
  Das Gegenmoment wirkt anteilig aufs Fahrgestell (Wheelies), Bremsmomente ebenso (Stoppies).
- Neigen: Winkelbeschleunigung (in der Luft voll, am Boden anteilig), begrenzte Drehrate, optional Selbstaufrichtung.
- Sturz: Kopf berührt Boden, Rahmen landet kopfüber, zu harter Rahmenaufprall, Gefahrenflächen, Wasser, Fallen.
  Der Unterboden darf aufsetzen (kein Sturz).
- Kollision: Kreis gegen Liniensegmente; statische Segmente in 4-m-Zellen, dynamische (Plattformen, Säulen, Planken) separat.

## Strecken als Daten

Strecken bestehen aus Abschnitten (`flat`, `slope`, `hills`, `bumps`, `kicker`, `ramp`, `landing`, `drop`, `gap`, `chasm`,
`bridge`, `crumble`) mit Elementen (`items`) relativ zum Abschnittsbeginn. Neue Strecke = neue Datei in `world/tracks/<welt>/`
und Eintrag in der Welt-Datei. Der Builder prüft, dass genau **ein** Checkpoint existiert.

Neues Element: Fabrik in `ENTITY_TYPES` (`level/entities.js`) + Zeichenfunktion in `ENTITY_DRAW` (`render/entity-render.js`).
Neues Motorrad: Objekt in `vehicles/bikes.js` (Physik, Audio, Visual). Neuer visueller Typ: Funktion in `STYLE` (`render/bike-render.js`).
Neue Welt: Datei in `world/`, in `WORLDS` eintragen, `status: 'released'`.

## Vulkanland – Sperre

`status: 'locked'` und `tracks: []`. Der Loader (`loadTrack`) liefert nur Strecken aus veröffentlichten Welten,
UI und Server verwenden dieselbe Prüfung. Das ist eine **Content-Sperre, keine Verschlüsselung**:
Unveröffentlichte Streckendaten sollen erst mit dem Update in das Repository/den Build aufgenommen werden.

## Balancing

- **Spieltempo** zentral über `GAME_PACE` in `src/vehicles/vehicle-db.js` (aktuell: Höchstgeschwindigkeit ×1,25,
  Beschleunigung ×1,4, Drehen in der Luft ×1,2). Wheelie-Neigung wird dabei automatisch ausgeglichen.
  Nach Änderungen die Sternzeiten mit `node tests/balance.mjs` neu messen.

- Einzelspieler: Motorräder unterscheiden sich deutlich (Spitze ca. 57–116 km/h real gemessen, Gewicht 105–265 kg, Luftkontrolle, Federweg).
- Online: Leistung, Höchstgeschwindigkeit und Luftwiderstand werden zu 88 % an einen Referenzwert angeglichen, Drehmomentkurven vereinheitlicht,
  Spezialfähigkeiten deaktiviert. Gemessen (Bot, Green Valley): alle 10 Motorräder innerhalb von ca. 5 %.
  Fahrgefühl (Federung, Gewicht, Luftkontrolle) bleibt unterschiedlich.
- Sternzeiten: kalibriert mit Bot-Messungen – fehlerfreie Fahrt mit dem Startmotorrad ≈ 2 Sterne, 3 Sterne erfordern ein besseres Motorrad oder sehr gute Linienwahl.

## Multiplayer-Protokoll (JSON über WebSocket `/ws`)

Client → Server: `hello`, `ping`, `queue`, `cancel`, `createRoom`, `joinRoom`, `lobbyBike`, `ready`, `state` (20 Hz), `finish`, `leave`, `leaderboard`
Server → Client: `welcome`, `pong`, `queued`, `roomCreated`, `match`, `lobby`, `countdown` (gemeinsame Startzeit), `opp`, `oppFinish`,
`oppDisconnected`, `oppReconnected`, `resume`, `finishRejected`, `result`, `error`

- **Zeitabgleich** per Ping/Pong; Start zu Server-Zeitstempel.
- **Gegneranzeige**: Snapshot-Interpolation mit 110 ms Puffer, kurze Extrapolation bei Paketverlust; Gegner ist ein Geisterfahrer (keine Kollision → faire, latenzunabhängige Rennen).
- **Servervalidierung**: Geschwindigkeits-Plausibilität jeder Positionsmeldung, Checkpoint muss passiert sein, Position am Ziel,
  Mindestzeit (Streckenlänge / 48 m/s), Client-Zeit muss zur Serverzeit passen (max. 0,5 s Latenz-Korrektur). Die gewertete Zeit ist serverseitig bestimmt.
- **Belohnungen & Rating** (Elo) vergibt nur der Server; Boss-Strecken sind serverseitig ausgeschlossen.
- **Verbindungsabbruch**: 10 s Gnadenfrist mit automatischer Wiederverbindung (gleiches Token), danach Aufgabe.
- **Rate-Limit**, Größenlimit pro Nachricht, Heartbeat (Ping alle 15 s).
- Erweiterbar: `GET /api/leaderboard` und Ranglisten-Anzeige existieren bereits; weitere Modi = neue Match-Klasse.

## Bekannte Grenzen (ehrlich dokumentiert)

- Der **lokale** Spielstand (Einzelspieler-Münzen) liegt im Browser (localStorage). Die Prüfsumme erkennt nur einfache Änderungen;
  echter Schutz existiert nur für Online-Daten (serverseitig). Online gewonnene Münzen werden vom Server gemeldet und lokal gutgeschrieben.
- Die Einzelspieler-Physik läuft im Client; Online wird nicht die komplette Physik serverseitig nachsimuliert, sondern auf Plausibilität geprüft.
- Kein Konto-/Login-System: Das Profil hängt am lokalen Token. Browserdaten löschen = neues Online-Profil.
- Der Test-Autopilot fährt die Strecken nicht perfekt (Pendel/Säulen-Timing), deshalb melden die Bot-Tests vereinzelt Stürze. Das spiegelt die Grenzen
  des Bots wider, nicht unfahrbare Stellen. Die Fairness der Fallen (Warnlicht, Schatten, „Grüne Welle" der Säulen) wurde konstruktiv sichergestellt;
  ein ausführlicher Test durch menschliche Spieler steht noch aus.
- Browser drosseln Hintergrund-Tabs: Ein Online-Spieler, dessen Tab im Hintergrund ist, sendet keine Positionen.
- Bildrate: Die Spielschleife ist auf 60 FPS ausgelegt (Rendering < 1 ms CPU-Zeit pro Frame gemessen); „Grafik: Niedrig" reduziert Auflösung und Partikel.
