# Pokémon-Sammelliste

Abhakbare Sammelliste als installierbare Web-App (PWA) auf GitHub Pages: https://nmayee.github.io/pokemon-sammelliste/

Die Daten liegen nur im Browser-Speicher des Handys (`localStorage`, Schlüssel `pkmn-sammelliste:state`), nicht im Repo. Backup: in der App unter „Bearbeiten“ → „Backup kopieren“ / „Backup laden“.

Die erste Version war ein claude.ai-Artifact (https://claude.ai/artifact/KmxoqHSfHix5uf4oiXmj6v); das KWGT-Widget dazu hat nicht funktioniert und ist im `Mistkuebel`.

## Dateien

| Datei | Zweck |
|---|---|
| `index.html` | Seite + CSS (Design aus dem Artifact) |
| `app.js` | Logik; `SEED` = Startliste beim ersten Öffnen |
| `manifest.webmanifest`, `icon-*.png` | Installation als App (Name, Symbol, Vollbild) |
| `sw.js` | Offline-Cache. **Bei jeder Änderung `VERSION` hochzählen**, sonst bekommt das Handy die neue Version nicht |

## Am Android-Handy installieren

Link in **Chrome** öffnen → Menü (⋮) → **App installieren** (oder „Zum Startbildschirm hinzufügen“). Danach liegt die App in der App-Liste und startet ohne Browserleiste.
