# Veröffentlichen & Updates

## Einmalig einrichten (ca. 15 Minuten)

### 1. GitHub-Konto & Repository
1. Konto anlegen auf https://github.com (kostenlos).
2. Oben rechts **„+" → „New repository"**. Name z. B. `turbo-trails`, **ohne** README/Lizenz anlegen, auf **„Create repository"** klicken.
3. GitHub zeigt eine Adresse wie `https://github.com/DEINNAME/turbo-trails.git` an – die brauchst du gleich.

### 2. Code hochladen
Im Projektordner in PowerShell (Git ist hier bereits eingerichtet):

```powershell
git remote add origin https://github.com/DEINNAME/turbo-trails.git
```

```powershell
git push -u origin main
```

Beim ersten Mal öffnet sich ein Anmeldefenster von GitHub – dort einloggen.
Danach siehst du unter **„Actions"** auf GitHub, wie die Tests laufen (grüner Haken = alles ok, dauert ca. 3–5 Minuten).

### 3. Render-Konto & Veröffentlichung
1. Konto anlegen auf https://render.com – am einfachsten **„Sign in with GitHub"**.
2. **„New +" → „Blueprint"** wählen, dein Repository `turbo-trails` auswählen.
   Render liest die Datei `render.yaml` und legt alles automatisch an.
3. Auf **„Apply"** klicken. Nach 1–2 Minuten ist das Spiel unter einer Adresse wie
   `https://turbo-trails.onrender.com` erreichbar – diese Adresse kannst du teilen.
   Online-1v1 funktioniert dort automatisch (verschlüsselt über `wss://`).

**Gratis-Tarif:** Der Server schläft nach ca. 15 Minuten ohne Spieler ein; der erste Aufruf danach dauert ~30 Sekunden.
Online-Profile (Rating, Siege) gehen bei jedem Update verloren. Für dauerhafte Profile: in `render.yaml`
`plan: starter` setzen und den `disk`-Block einkommentieren (kostenpflichtig, ca. 7–8 $/Monat).
Einzelspieler-Spielstände liegen im Browser der Spieler und bleiben immer erhalten.

## Ein Update veröffentlichen (jedes Mal)

1. **Ändern** – Feature oder Bugfix einbauen.
2. **Testen**:
   ```powershell
   npm test
   ```
   und das Spiel lokal ausprobieren (`npm start` → http://localhost:8080).
3. **Version erhöhen** in `src/version.js` **und** `package.json`
   (Bugfix: 1.1.0 → 1.1.1 · neues Feature: 1.1.0 → 1.2.0 · große Erweiterung wie Vulkanland: → 2.0.0)
   und in `CHANGELOG.md` oben eintragen, was neu ist.
4. **Speichern & hochladen**:
   ```powershell
   git add -A
   ```
   ```powershell
   git commit -m "Version 1.2.0: Beschreibung"
   ```
   ```powershell
   git push
   ```
5. GitHub führt die Tests aus, Render veröffentlicht automatisch. Spieler laden die Seite neu und haben die neue Version.

## Wenn etwas schiefgeht

- **Rote Tests auf GitHub:** Unter „Actions" auf den fehlgeschlagenen Lauf klicken – dort steht, welcher Test scheitert.
- **Update zurücknehmen:** Im Render-Dashboard unter „Events" eine frühere Version auswählen → „Rollback".
  Oder im Code: `git revert HEAD` und danach `git push`.
- **Alte Spielstände:** Neue Felder im Spielstand werden beim Laden automatisch ergänzt (`migrate` in `src/systems/save.js`).
  Bei größeren Umbauten `SAVE_VERSION` erhöhen und die Migration dort erweitern.

## Gute Gewohnheiten

- Größere Features auf einem eigenen Branch entwickeln (`git switch -c neues-feature`) und erst nach erfolgreichen Tests
  in `main` übernehmen – `main` ist immer die Live-Version.
- Nach Änderungen an Tempo oder Strecken die Sternzeiten neu messen: `node tests/balance.mjs`
- Protokollversion in `src/net/protocol.js` erhöhen, wenn sich die Online-Nachrichten ändern – alte Clients bekommen dann
  den Hinweis „Bitte das Spiel aktualisieren" statt Fehlern.
