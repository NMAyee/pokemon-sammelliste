# Pokémon-Sammelliste

Private Sammelliste mit Abhaken. Die App selbst ist ein Artifact auf claude.ai, das Android-Widget (KWGT) liest `widget.json` aus diesem Repo.

- App: https://claude.ai/artifact/KmxoqHSfHix5uf4oiXmj6v (privat, Haken werden im Artifact gespeichert)
- Widget-Daten: https://raw.githubusercontent.com/NMAyee/pokemon-sammelliste/main/widget.json

## Dateien

| Datei | Zweck |
|---|---|
| `state.json` | Kopie des Listen-Stands aus dem Artifact (`<script id="state">`) |
| `make-widget.ps1` | Baut `widget.json` aus `state.json` |
| `widget.json` | Flache Werte für KWGT: `summary`, `progress`, `budget_text`, `next1`–`next3`, `updated` |

## Widget aktualisieren

Die App kann nicht selbst auf GitHub schreiben, daher wird das Widget manuell nachgezogen. In Claude Code „Widget aktualisieren“ sagen, dann wird:

1. das Artifact gelesen und der State-Block nach `state.json` kopiert,
2. `powershell -NoProfile -File make-widget.ps1` ausgeführt,
3. committet und gepusht.

## KWGT einrichten (Android)

1. **KWGT Kustom Widget Maker** aus dem Play Store installieren.
2. Am Startbildschirm lange drücken → Widgets → KWGT → z. B. 4×2 platzieren, dann antippen → „Create“ (leere Vorlage).
3. Elemente hinzufügen (+) und jeweils bei **Text** auf das Formel-Symbol tippen und einfügen (`URL` = Widget-Daten-Link oben):

   | Element | Formel |
   |---|---|
   | Text (Titel) | `Pokémon Sammelliste` |
   | Text (Fortschritt) | `$wg("URL", json, .summary)$` |
   | Progress (Typ „Flat“) | Bei *Progress* → Level: `$wg("URL", json, .progress)$`, Maximum 100 |
   | Text (Budget) | `$wg("URL", json, .budget_text)$` |
   | Text (Nächste) | `$wg("URL", json, .next1)$` (und analog `.next2`, `.next3`) |
   | Text (klein, optional) | `Stand: $wg("URL", json, .updated)$` |

4. Hauptebene → **Touch** → Aktion „Open Link“ → App-Link oben. Dann öffnet ein Tipp auf das Widget die Liste zum Abhaken.
5. Speichern (Disketten-Symbol). KWGT lädt die Daten je nach Update-Intervall neu (Einstellungen → Refresh); GitHub cached die Datei bis zu 5 Minuten.
