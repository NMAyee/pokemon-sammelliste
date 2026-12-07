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
| `lib/qrcode.min.js` | qrcode-generator 1.4.4 (Kazuhiko Arase, MIT, von cdnjs) für den QR-Code der Einladung, wird erst beim ersten Code geladen |
| `sw.js` | Offline-Cache. **Bei jeder Änderung `VERSION` hochzählen**, sonst bekommt das Handy die neue Version nicht |

## Am Android-Handy installieren

Link in **Chrome** öffnen → Menü (⋮) → **App installieren** (oder „Zum Startbildschirm hinzufügen“). Danach liegt die App in der App-Liste und startet ohne Browserleiste.

## Geteilte Listen (Firebase)

- Firebase-Projekt `nika-c3127` (Konto des Users): anonyme Anmeldung + Firestore (Region Europa). Konfiguration steht in `app.js` (`FB_CONFIG`, öffentlich – geschützt wird über die Regeln).
- API-Schlüssel in der Google Cloud Console auf `https://nmayee.github.io/*` und die Firebase-APIs eingeschränkt (2026-12-01); lokale Tests über localhost gehen damit nicht mehr. GitHub-Secret-Alarm dazu: Won't fix.
- Abrechnung (2026-12-07): Blaze mit vollem Rechnungskonto, Gemini API Preisstufe 1 (bezahlt, ca. 1 Cent pro Scan), Budget-Warnung in der Cloud Console. Das Startguthaben der Testversion zahlt die Gemini API nicht.
- Zwei API-Schlüssel (2026-12-07): „Nika Anmeldung“ (`FB_CONFIG.apiKey`, Websites `nmayee.github.io` + `nika-c3127.firebaseapp.com`, APIs Identity Toolkit, Token Service, Firestore, Installations, App Check) für Anmeldung und Listen; der alte Schlüssel (`AI_KEY`, eigene Firebase-App „ai“) nur für die KI, weil sich die Gemini API in neuen Schlüsseln nur mit Dienstkonto freigeben lässt. Den alten Schlüssel nicht über das Formular speichern, sonst fällt die Gemini-Freigabe weg. GitHub-Secret-Alarm zum neuen Schlüssel (2026-12-07): Won't fix.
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
- Rechnung scannen (Einkauf abrechnen): Gemini über Firebase AI Logic (Gemini Developer API, kostenlos), Modelle `AI_MODELS` in `app.js` (v68: bei 429 übernimmt das nächste Gratis-Modell, jedes hat ein eigenes Kontingent; sind alle aufgebraucht, pausiert das automatische Einsortieren 15 min; Tageskontingent setzt um Mitternacht Pazifikzeit zurück), Ausgabe als JSON-Schema (Artikel, Anzahl, Stückpreis, passender Listeneintrag). App Check mit reCAPTCHA Enterprise ist dafür Pflicht (seit 2026-11-02); der Site-Key steht in `RECAPTCHA_KEY` – leer = Scan ausgeblendet. Der API-Schlüssel braucht zusätzlich die Freigabe für Firebase AI Logic API und Firebase App Check API. Erkannte Artikel füllen Preise/Anzahl, nicht abgehakte passende Einträge kommen dazu, unbekannte als „neu vom Bon“ (abwählbar); das Foto wird an die gewählte Gruppe geheftet. Auch PDFs (gehen unverändert an Gemini) und bereits angeheftete Fotos/PDFs aller Gruppen („oder einen Anhang lesen“, werden nicht erneut angeheftet).
- Belege (ab v31, ersetzen die Ausgaben): Speichern im Abrechnen-Fenster legt `bills.<id> = {t, a (an der Kassa bezahlt), shop, items: [{n, q, p, w (für wen, leer = alle)}], open, done, by}` an und nimmt die Einträge von der Liste. Schulden pro Beleg: Artikel mit Person zahlt diese Person, der Rest wird gleich auf alle Namen der Liste aufgeteilt. „Bezahlt – Beleg abschließen“ setzt `open = false`. Alte `log`-Einträge erscheinen nur noch, solange sie nicht abgerechnet sind. Offene Belege lassen sich ändern (Zahler, Geschäft, Zeilen ändern/hinzufügen/entfernen); abgeschlossene nicht.
- Zurück-Taste: Solange ein Fenster, die Kachel-Seite, ein Anhang oder der Bearbeiten-Modus offen ist, liegt genau ein Eintrag `{guard: 1}` im Browser-Verlauf; Zurück schließt die oberste Ebene (`closeTop`). Neue Ebenen in `layered()` und `closeTop()` eintragen.
- Gesten in der normalen Ansicht (`gestures`): nach links wischen über 40 % der Breite löscht sofort (Eintrag gleitet raus, Zeile klappt zu, „Rückgängig“), lange drücken (550 ms) öffnet das Ändern-Fenster (`editId`, `editSheet`). Das +-Fenster schließt nach „Hinzufügen“.
- Löschen (Wischen, ×, Erledigte entfernen) läuft über `dropItems` und bietet 6 s „Rückgängig“. Darstellung pro Handy: `localStorage` `sammelliste:theme` (leer/light/dark → `data-theme`). Sammelliste: `items.<id>.zs` (Zustand) und `.sel` (Seltenheit), Filter pro Handy und Liste unter `sammelliste:cf:<listId>`.
- To-dos: Wiederholung `items.<id>.rep` (`d<n>`/`w<n>`/`m<n>`/`y1`); Abhaken markiert erledigt und merkt den nächsten Termin in `nx` (`nextDue`, Monatsende wird gekürzt, Tag bleibt); ab diesem Tag öffnet `reopenDue` (Start + App wieder sichtbar) das To-do mit leeren Unteraufgaben. „Erledigte entfernen“ lässt wiederkehrende stehen. Tipp auf eine Unteraufgabe hakt nur diese ab. Ohne Datum gilt heute. Unteraufgaben `items.<id>.sub = [{t, d}]`, im Formular eine pro Zeile. Datum im Formular mit × leerbar (bei Wiederholung „Nächstes Mal“, leer = heute). Unteraufgabe „Text (Person)“: Person als farbiger Chip, Farbe aus dem Namen (`personChip`).
- KI hinzufügen (`aiSheet`): „Rezept / Liste (KI)“ und „Diktieren“ auf der Kachel-Seite und im +-Fenster. Text, Foto/PDF oder Diktat (Web Speech API, de-AT, nur wenn der Browser es kann) → Gemini mit Schema {name, qty, note, group} → Vorschau mit Häkchen → Einträge (offene gleiche erhöhen die Anzahl). `aiBase`/`aiModel` teilen sich App Check und erzeugen ein Modell pro Antwort-Schema. Preisverlauf (`priceTrend`) aus den zwei letzten Belegen mit dem Artikel: im Abrechnen-Fenster live gegen den letzten Preis, in „Gemerkte Einträge“ letzte gegen vorletzte. Menge pro Eintrag: `items.<id>.m` (Zahl) + `.u` (Stk., g, kg, ml, l, Pkg.), getrennt von der Anzahl `q` (Packungen, Preis gilt pro Packung); gleiche Einheit wird beim Zusammenführen addiert. Die KI liefert amount/unit, qty nur wenn ausdrücklich genannt; in der Vorschau sind Menge, Einheit und Packungen änderbar.
- Paket 4 (v46): Geschäft pro Eintrag `items.<id>.sh` (Einkauf/Andere), Filter pro Handy und Liste `sammelliste:sf:<listId>` (`~` = ohne Geschäft), neue Einträge und Belege übernehmen das gefilterte Geschäft. Sammelliste: `wish` + Filter „Gewünscht“ + „Wunschliste teilen“ (Text über das Teilen-Menü). Foto pro Eintrag `ph` (wie ein Gruppen-Anhang, im Ändern-Fenster). Sortieren ohne Bearbeiten-Modus (v47): lange drücken und dann hoch/runter ziehen – die Zeile folgt dem Finger, die anderen rücken weich zur Seite, beim Loslassen nummeriert `saveOrder` `o` der sichtbaren Zeilen neu; nach dem Halten verhindert ein `touchmove`-Listener das Scrollen. „Auswertung pro Monat“ in der Belege-Karte (Summe, pro Zahler, Top 5). „Foto erkennen (KI)“ (v48, Kachel-Seite und +-Fenster): Gemini erkennt den Gegenstand (Name, Gruppe, Notiz, bei Sammellisten Zustand/Seltenheit, bei Mengen die Packungsgröße), das +-Fenster öffnet vorausgefüllt (`prefill`), „Hinzufügen“ heftet das Foto an (`attachPhoto`). Foto-Eingaben nehmen `image/*` plus PDF an (`PHOTO_ACCEPT`): nur `image/*` öffnet Androids reine Galerie-Auswahl ohne Kamera, mit PDF kommt die Auswahl mit Kamera (v50). Das Foto erscheint als 44-px-Vorschau in der Zeile (`thumb`, Object-URL einmal pro Foto geladen), Tipp öffnet es groß (v51).
- Design-Seite (v52, Bearbeiten → Design): pro Handy in `sammelliste:look` (JSON) plus `sammelliste:theme`. Akzentfarbe (`data-accent`, CSS für hell/dunkel wird beim Start aus `ACCENTS` erzeugt), Schriftart (`data-font`, nur vorhandene Schriften, nichts nachgeladen), Überschriften (Listenname h1, Gruppen h2, Fenster h3, Gruppenname-Feld, Kachel-Buchstabe) Pixel oder wie die Schrift (`data-hfont`, v57), Größe (`body.style.zoom`), Abhak-Symbol (`data-tick`: Pokéball, Kreis/Kästchen mit Haken, Stern, Herz), Durchstreichen und kompakte Zeilen (Klassen `nostrike`, `compact`). Mit Vorschau und „Auf Standard zurücksetzen“. Pro Liste (v56): Akzentfarbe, Schrift, Überschriften und Abhak-Symbol als `look` im Listen-Dokument (geteilt), „Wie überall“ = Schlüssel fehlt (`effLook` legt es über die Handy-Einstellung); Hell/Dunkel, Größe, Durchstreichen und kompakt bleiben pro Handy. Listen-Auswahl zeigt einen Farbpunkt.
- Untere Android-Leiste: Farbe kommt aus `theme_color` im Manifest (beim Installieren/WebAPK-Update übernommen, nicht zur Laufzeit änderbar) – seit v58 neutral `#EEF1F5` statt Rot.
- Paket A (v59, wirkt erst nach dem Chrome-Update der installierten App): Manifest `share_target` (GET ./?title&text&url) → `handleLaunch` öffnet „Mit KI hinzufügen“; ein Link wird zuerst per URL-Context-Tool (`aiFromUrl`, ohne Schema) in eine Artikelliste übersetzt, dann wie Text gelesen. `shortcuts`: ./?do=add (Kachel-Seite bzw. +-Fenster), ?do=dictate, ?do=scan (Abrechnen-Fenster, notfalls in der ersten Liste mit Abrechnen).
- Paket B (v60): Ansicht „Zuhause“ (Reiter neben „Einkaufsliste“, nur mit „Einträge merken“): Vorrat pro gemerktem Eintrag `catalog.<key>.st` (``=da, `low`, `out`); „Leer“ setzt ihn nicht mehr automatisch auf die Liste (ab v64 Knopf „+ auf die Liste“); Menge zuhause `hm` + Einheit `hu` mit −/+ (0 = leer); × entfernt den gemerkten Artikel. Abhaken oder Abrechnen setzt ihn wieder auf „Da“ (`homeBought`); `remember` behält `st`. Barcode: Live-Kamera + `BarcodeDetector` (nur wo verfügbar), Produktname und Packungsgröße von Open Food Facts (kein Schlüssel nötig), dann vorausgefülltes +-Fenster.
- Kategorien und „Später“ (v63): Kategorie gehört zum gemerkten Artikel (`catalog.<key>.cat`), unabhängig von den Gruppen; Liste `CATS` + eigene in `l.cats` (geteilt). Neue Artikel sortiert die KI gesammelt ein (`queueCat`/`autoCat`, 1,5 s Verzögerung), in „Zuhause“ gibt es dafür einen Knopf und pro Artikel eine Auswahl. „Zuhause“ ist nach Kategorien gruppiert; die Einkaufsliste optional per Chip „Nach Kategorie“ (pro Handy, `sammelliste:bycat:<listId>`). `items.<id>.later`: nach rechts wischen (Einkauf/Andere) schiebt in „Später kaufen“ und zurück; zählt nicht in Fortschritt und Budget; Kachel-Tipp holt ihn zurück.
- Produkte/Sorten (v65): `catalog.<key>.pr` verknüpft Sorten; ein Produkt gilt ab 2 Sorten (`products`). Zuhause: Produkt-Block mit Gesamtmenge (gleiche Einheit), „leer“ erst wenn alle Sorten leer, Preisvergleich (günstigste grün), „+ egal welche“ legt einen allgemeinen Eintrag an (`items.<id>.gen`); beim Abhaken fragt `varSheet` nach der Sorte (`vr`), Abrechnen/Preis/Vorrat gehen an diese Sorte. Kachel-Seite: eine Kachel pro Produkt, Tipp öffnet die Sortenauswahl. KI: „Sorten von der KI zusammenfassen“ (`autoProd`), neue Artikel werden beim Einsortieren vorhandenen Produkten zugeordnet; selbst per Feld „Produkt …“.
- KI-Nutzung pro Handy (v69): `sammelliste:aiuse` = {Tag: {ok, quota, err, m: {Modell: Anzahl}}}, 14 Tage; angezeigt unter Bearbeiten → Liste.
- Paket C (v70): `items.<id>.rot` = Namen, die sich bei wiederkehrenden To-dos abwechseln (beim Wiederöffnen wird `a` zur nächsten Person, `nextTurn`); `pri` 1 hoch / 2 mittel / 3 niedrig (To-do und Andere), sortiert offene Einträge; Filter-Chip „Heute fällig“ (alles bis heute, nicht erledigt) in Listen mit Fälligkeit.
- Paket D (v71): Verlauf geteilter Listen in `act.<id> = {u, w, x (add|done|undone|del|bill), n, c, t}` (gleichzeitige Aktionen werden pro Art zusammengefasst, 80 Einträge), Hinweis-Leiste mit Neuem von den anderen seit dem letzten „OK“ (`sammelliste:actseen`), Verlauf unter Bearbeiten → Liste. Liste duplizieren und Vorlagen (`data.templates`, pro Handy, im Backup) – Einträge werden offen kopiert, ohne Personen und Fotos. Archivieren pro Handy (`l.archived`), in der Listen-Auswahl unter „Archiv“ wiederherstellbar.
- Sync-Verbesserungen (v73): `remember` schreibt bei vorhandenen gemerkten Artikeln nur geänderte Felder, den Zähler als `increment` (`inc()` im Patch) – Vorrat/Kategorie/Produkt vom anderen Handy bleiben erhalten. Sync-Zeile: „Offline · n Änderungen warten · zuletzt hh:mm“, „sendet n Änderungen …“ (`pending` pro Liste, `lastSync`). Fehlgeschlagene Anhang-Uploads stehen in `data.pendUp` und werden beim Start, beim Zurückkommen in die App und bei „online“ erneut gesendet (`retryUploads`).
- Konto (v74): Google-Anmeldung per `linkWithPopup` (die anonyme ID bleibt, Mitgliedschaften bleiben); ist das Google-Konto schon mit einem anderen Gerät verknüpft, wird mit dessen Konto angemeldet. Dokument `users/<uid>` = {lists: {sid: {t, arch}}, prefs: {t, nick, look, theme, templates, filter, per: {sid: {bycat, sf, cf}}}}. Angemeldet werden alle Listen in der Cloud gehalten (lokale werden beim Anmelden und beim Anlegen geteilt), Löschen entfernt sie aus `users`. Prefs werden erst nach dem ersten Lesen gesendet (`userReady`), die neuere Fassung (`prefs.t`) gewinnt. Einrichtung: Google-Anbieter in Firebase Auth, autorisierte Domain `nmayee.github.io`, Firestore-Regel für `users/{uid}`, API-Schlüssel zusätzlich für `https://nika-c3127.firebaseapp.com/*`.

## Firestore-Regeln (Stand 2026-12-07, v86)

`owner` = Admin (legt an oder setzt sich bei alten Listen einmalig), nur der Admin darf `del` setzen; gelöschte Listen sind gesperrt. `codes/<CODE>` = Einladungscodes (24 h lesbar, nie auflistbar oder änderbar).

```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    match /lists/{listId} {
      allow get: if request.auth != null && listId.size() >= 20;
      allow create: if request.auth != null && listId.size() >= 20
        && request.resource.data.get('owner', request.auth.uid) == request.auth.uid
        && !request.resource.data.get('del', false);
      allow update: if request.auth != null && listId.size() >= 20
        && !resource.data.get('del', false)
        && (request.resource.data.get('owner', null) == resource.data.get('owner', null)
            || (resource.data.get('owner', null) == null && request.resource.data.get('owner', null) == request.auth.uid))
        && (!request.resource.data.get('del', false) || resource.data.get('owner', null) == request.auth.uid);
      allow list, delete: if false;
    }
    match /users/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
    match /codes/{code} {
      allow get: if request.auth != null && resource.data.exp > request.time;
      allow create: if request.auth != null && code.size() == 8
        && request.resource.data.kind in ['space', 'list']
        && request.resource.data.exp is timestamp
        && request.resource.data.exp <= request.time + duration.value(25, 'h');
      allow list, update, delete: if false;
    }
  }
}
```
