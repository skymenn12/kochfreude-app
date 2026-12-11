# Kochfreude

Seniorenfreundliche Rezept-App für Tablet/Desktop.

## Funktionen

- gesamte Rezeptkachel anklickbar
- Titelbild und Zusatzbilder pro Rezept
- Zusatzbilder mit Nummerierung unten links
- Bilder und Titelbild im Editor entfernbar
- Tags beim Erstellen und Bearbeiten änderbar
- Zutaten-/Schritte-Felder wachsen automatisch
- Rezeptdruck im Querformat mit zwei Spalten
- Einstellungen mit Versionsanzeige und Update-Prüfung
- GitHub-Release-Workflow für automatische Updates über `electron-updater`

## Entwicklung

```bash
npm install
npm start
```

## Build

```bash
npm run dist:linux
npm run dist:win
```

Für automatische Updates muss eine neue Version als GitHub-Tag `vX.Y.Z` veröffentlicht werden. Der Release-Workflow baut die App und hängt die Artefakte an den GitHub-Release.
