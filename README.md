# Nika-Liste (Repo pokemon-sammelliste)

Abhakbare Listen (mehrere, z. B. Pokémon-Spiele, andere Sammlungen) als installierbare Web-App (PWA) auf GitHub Pages: https://nmayee.github.io/pokemon-sammelliste/

Die Daten liegen nur im Browser-Speicher des Handys (`localStorage`, Schlüssel `sammelliste:data`; die alte Einzelliste unter `pkmn-sammelliste:state` wird beim ersten Start übernommen und bleibt liegen), nicht im Repo. Backup: in der App unter „Bearbeiten“ → „Backup kopieren“ / „Backup laden“.

Die erste Version war ein claude.ai-Artifact (https://claude.ai/artifact/KmxoqHSfHix5uf4oiXmj6v); das KWGT-Widget dazu hat nicht funktioniert und ist im `Mistkuebel`.

## Dateien

| Datei | Zweck |
|---|---|
| `index.html` | Seite + CSS (Design aus dem Artifact) |
| `app.js` | Logik; neue Installationen starten mit einer leeren „Meine Liste“ (wird beim ersten Beitreten entfernt, solange sie leer ist) |
| `manifest.webmanifest`, `nika-*.png` | Installation als App (Name, Symbol, Vollbild) |
| `lib/pdf.min.js`, `lib/pdf.worker.min.js` | PDF.js 3.11.174 (Mozilla, Apache-2.0) für die PDF-Anzeige, wird erst beim ersten PDF geladen |
| `sw.js` | Offline-Cache. **Bei jeder Änderung `VERSION` hochzählen**, sonst bekommt das Handy die neue Version nicht |

## Am Android-Handy installieren

Link in **Chrome** öffnen → Menü (⋮) → **App installieren** (oder „Zum Startbildschirm hinzufügen“). Danach liegt die App in der App-Liste und startet ohne Browserleiste.

## Geteilte Listen (Firebase)

- Firebase-Projekt `nika-c3127` (Konto des Users): anonyme Anmeldung + Firestore (Region Europa). Konfiguration steht in `app.js` (`FB_CONFIG`, öffentlich – geschützt wird über die Regeln).
- API-Schlüssel in der Google Cloud Console auf `https://nmayee.github.io/*` und die Firebase-APIs eingeschränkt (2026-12-01); lokale Tests über localhost gehen damit nicht mehr. GitHub-Secret-Alarm dazu: Won't fix.
- Firestore-Regeln: nur `get`/`create`/`update` auf `lists/{id}` mit ID ≥ 20 Zeichen, kein `list`/`delete` – man kommt nur mit dem geheimen Link an eine Liste.
- Dokument `lists/<sid>` = `{t, groups, items: {<itemId>: {g, n, note, p, d, o}}}`; Änderungen gehen feldweise (`items.<id>.d`), damit gleichzeitige Haken sich nicht überschreiben.
- Teilen-Link: `…/#join-<sid>`. „Teilen beenden“ / „Liste löschen“ entfernen die Liste nur lokal; das Dokument bleibt (löschen nur in der Firebase-Konsole).
- Verbundene Handys: Dokument `lists/<spaceId>` = `{kind: 'space', lists: {<sid>: {t}}}` (gleiche Collection, damit die Regeln passen). Link `…/#space-<id>`; jede geteilte Liste wird dort eingetragen und erscheint auf allen verbundenen Handys. Lokal gelöschte / nicht mehr geteilte Listen stehen in `data.hidden`, damit sie nicht wiederkommen.
- Anhänge pro Gruppe (`g.att`): Links, Fotos (auf 1600 px / JPEG verkleinert), Dateien bis 5 MB. Bytes in IndexedDB (`nika-liste` / `files`), bei geteilten Listen zusätzlich als base64-Teile `lists/<attId>-<k>` (je ≤ 700 000 Zeichen, `n` = Anzahl). Löschen überschreibt die Teile mit leerem Inhalt (Regeln erlauben kein `delete`). Firebase Storage wird nicht genutzt (bräuchte den Blaze-Tarif).
- Mitglieder: `members.<uid> = {name, seen}` im Listen-Dokument; Spitzname `data.nick` gilt pro Handy, `data.uid` = anonyme Firebase-ID.
- Person pro Eintrag: `items.<id>.a` (freier Name, Vorschläge aus Mitgliedern und vorhandenen Namen, Groß-/Kleinschreibung egal); Karte „Kosten pro Person“ nur, wenn ein Eintrag mit Preis eine Person hat.
- Anzahl `items.<id>.q` (Preis = pro Stück, Summen rechnen `p × q`). „Einträge merken“: `remember` (an/aus pro Liste) und `catalog.<name klein> = {n, p, g, c, t}` (Preis optional, Gruppe, Anzahl Nutzungen, zuletzt). Bekannter Name → Preis und Gruppe werden übernommen; „Öfter gekauft“ und die Schnellauswahl im +-Fenster sortieren nach `c`.
- Ein-/Ausklappen der Gruppen ist pro Handy (`localStorage` `sammelliste:collapsed`), nicht geteilt.
- Test-Dokument vom 2026-12-01: `lists/0i36yjkfouuqxm2w3ob7p0mv` (kann in der Konsole gelöscht werden).
- Ausgaben: „Einkauf abrechnen“ schreibt abgehakte Einträge als `log.<id> = {n, q, p, a (bezahlt von), t}` und löscht sie aus `items`. Auswertung = Einträge mit `t > settled`, gleich geteilt zwischen Spitzname, Mitgliedern und Zahlenden; „Abgerechnet“ setzt `settled` = jetzt. Die alte Karte „Kosten pro Person“ (nach `items.a`) erscheint nur, solange es noch keine Ausgaben gibt.
- Kategorie `k` pro Liste (`shop` Einkaufsliste, `collect` Sammelliste, `todo` To-Do-Liste, `other` = alles wie bisher, Standard für alte Listen); `KINDS` in `app.js` legt fest, welche Funktionen sichtbar sind. Ausgeblendete Felder bleiben gespeichert. To-Do: Fälligkeit `items.<id>.due` (`JJJJ-MM-TT`), offene Einträge danach sortiert, überfällige rot. Sammelliste: Fortschrittsbalken und Prozent pro Gruppe, grün mit „komplett“ bei 100 %.
- Erinnerungen (To-do-Listen): Uhrzeit optional `items.<id>.dueT` (HH:MM). „In Kalender eintragen“ (To-do ändern) lädt eine .ics-Datei (Android öffnet sie mit dem Standard-Kalender; Alarm zur Uhrzeit bzw. 9:00). Hinweis-Leiste oben für alles, was heute oder früher fällig ist. Hintergrund-Check: `app.js` spiegelt offene To-dos mit Datum in den Cache `nika-due` (`due.json`), `sw.js` meldet sie bei `periodicsync` (Tag `due-check`, Chrome entscheidet wann, nur installierte App) einmal pro Tag und Eintrag (`notified.json`); „Jetzt prüfen“ schickt eine Nachricht an den Service Worker. Der Cache `nika-due` wird beim Update nicht gelöscht.
- Rechnung scannen (Einkauf abrechnen): Gemini über Firebase AI Logic (Gemini Developer API, kostenlos), Modell `AI_MODEL` in `app.js`, Ausgabe als JSON-Schema (Artikel, Anzahl, Stückpreis, passender Listeneintrag). App Check mit reCAPTCHA Enterprise ist dafür Pflicht (seit 2026-11-02); der Site-Key steht in `RECAPTCHA_KEY` – leer = Scan ausgeblendet. Der API-Schlüssel braucht zusätzlich die Freigabe für Firebase AI Logic API und Firebase App Check API. Erkannte Artikel füllen Preise/Anzahl, nicht abgehakte passende Einträge kommen dazu, unbekannte als „neu vom Bon“ (abwählbar); das Foto wird an die gewählte Gruppe geheftet. Auch PDFs (gehen unverändert an Gemini) und bereits angeheftete Fotos/PDFs aller Gruppen („oder einen Anhang lesen“, werden nicht erneut angeheftet).
- Belege (ab v31, ersetzen die Ausgaben): Speichern im Abrechnen-Fenster legt `bills.<id> = {t, a (an der Kassa bezahlt), shop, items: [{n, q, p, w (für wen, leer = alle)}], open, done, by}` an und nimmt die Einträge von der Liste. Schulden pro Beleg: Artikel mit Person zahlt diese Person, der Rest wird gleich auf alle Namen der Liste aufgeteilt. „Bezahlt – Beleg abschließen“ setzt `open = false`. Alte `log`-Einträge erscheinen nur noch, solange sie nicht abgerechnet sind. Offene Belege lassen sich ändern (Zahler, Geschäft, Zeilen ändern/hinzufügen/entfernen); abgeschlossene nicht.
- Zurück-Taste: Solange ein Fenster, die Kachel-Seite, ein Anhang oder der Bearbeiten-Modus offen ist, liegt genau ein Eintrag `{guard: 1}` im Browser-Verlauf; Zurück schließt die oberste Ebene (`closeTop`). Neue Ebenen in `layered()` und `closeTop()` eintragen.
- Gesten in der normalen Ansicht (`gestures`): nach links wischen zeigt „Löschen“ (`swipedId`), lange drücken (550 ms) öffnet das Ändern-Fenster (`editId`, `editSheet`). Das +-Fenster schließt nach „Hinzufügen“.
- Löschen (Wischen, ×, Erledigte entfernen) läuft über `dropItems` und bietet 6 s „Rückgängig“. Darstellung pro Handy: `localStorage` `sammelliste:theme` (leer/light/dark → `data-theme`). Sammelliste: `items.<id>.zs` (Zustand) und `.sel` (Seltenheit), Filter pro Handy und Liste unter `sammelliste:cf:<listId>`.
- To-dos: Wiederholung `items.<id>.rep` (`d<n>`/`w<n>`/`m<n>`/`y1`); Abhaken markiert erledigt und merkt den nächsten Termin in `nx` (`nextDue`, Monatsende wird gekürzt, Tag bleibt); ab diesem Tag öffnet `reopenDue` (Start + App wieder sichtbar) das To-do mit leeren Unteraufgaben. „Erledigte entfernen“ lässt wiederkehrende stehen. Tipp auf eine Unteraufgabe hakt nur diese ab. Ohne Datum gilt heute. Unteraufgaben `items.<id>.sub = [{t, d}]`, im Formular eine pro Zeile. Datum im Formular mit × leerbar (bei Wiederholung „Nächstes Mal“, leer = heute). Unteraufgabe „Text (Person)“: Person als farbiger Chip, Farbe aus dem Namen (`personChip`).
- KI hinzufügen (`aiSheet`): „Rezept / Liste (KI)“ und „Diktieren“ auf der Kachel-Seite und im +-Fenster. Text, Foto/PDF oder Diktat (Web Speech API, de-AT, nur wenn der Browser es kann) → Gemini mit Schema {name, qty, note, group} → Vorschau mit Häkchen → Einträge (offene gleiche erhöhen die Anzahl). `aiBase`/`aiModel` teilen sich App Check und erzeugen ein Modell pro Antwort-Schema. Preisverlauf (`priceTrend`) aus den zwei letzten Belegen mit dem Artikel: im Abrechnen-Fenster live gegen den letzten Preis, in „Gemerkte Einträge“ letzte gegen vorletzte. Menge pro Eintrag: `items.<id>.m` (Zahl) + `.u` (Stk., g, kg, ml, l, Pkg.), getrennt von der Anzahl `q` (Packungen, Preis gilt pro Packung); gleiche Einheit wird beim Zusammenführen addiert. Die KI liefert amount/unit, qty nur wenn ausdrücklich genannt; in der Vorschau sind Menge, Einheit und Packungen änderbar.
