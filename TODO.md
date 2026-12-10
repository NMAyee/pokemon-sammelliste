# Nika-Liste – TODO

## App
- [x] PC/Tablet-Paket testen (v140): Eingabefeld, Knöpfe beim Überfahren, Ziehen, Mehrfachauswahl, Seitenleisten, Kachel-Leiste
- [x] Zuhause: nach links wischen = Leeren mit Rückgängig, Chip „Wischen nach links“ (v142) – am Handy testen
- [x] Zuhause: Reihenfolge bleibt beim Ändern stehen, „↻ Neu sortieren“ (v143) – am Handy testen
- [x] 2–3 Spalten am PC/Tablet testen: Abhaken, Wischen, Sortieren, Bearbeiten-Modus (v116)

## Ohne KI (2026-12-09)
- [x] Kategorien per Stichwort + eigene Zuordnungen (v128)
- [x] Einfacher Text / Diktat per Regeln, KI nur als Rückfall (v132)
- [x] Sorten-Vorschläge über gemeinsame Wörter (v134)

## Umzug nach NMAyeee (2026-12-09)
- [x] Domain `nmayeee.github.io` eintragen: beide API-Schlüssel, Firebase Auth autorisierte Domains, reCAPTCHA-Schlüssel
- [x] Alte App: Backup kopieren bzw. mit Google anmelden, dann neue App von nmayeee.github.io installieren

## Ideen (Brainstorming 2026-12-04)

- [ ] Sync später: Gruppen einzeln speichern (2), alle Listen über verbundene Handys + Cloud-Sicherung (3), Link erneuern (4), alte Belege auslagern (5), Persönliches syncen (7)

## Konto und Verbinden (2026-12-07)
- [ ] v84 am Handy testen: Schalter „Mit … teilen“, doppelte Liste am zweiten Handy aufräumen
- [ ] Verbinden per Code am Handy testen (beide Handys + PC) (v86)
- [ ] QR-Code scannen testen: Screenshot am PC mit der App scannen oder zweites Handy (v87)

## Ideen 2 (Brainstorming 2026-12-04)
- [ ] Paket D am Handy testen: Verlauf, Vorlagen, Archiv (v71)

## KI im Hintergrund (2026-12-07)

## Oberbegriffe und Vorrat (2026-12-07)

## Rezepte (2026-12-07)

## Ideen 3 (Brainstorming 2026-12-07)
- [x] Rezept „Gekocht“: Zutaten vom Vorrat abziehen, Artikel und Stück vorher anpassbar (v115)
  - [ ] am Handy testen
- [x] Mindestbestand pro Artikel: darunter automatisch auf die Liste (v115)
  - [ ] am Handy testen
- [x] Wochenplan: Rezepte auf Tage legen, eine Einkaufsliste für die Woche (Zutaten zusammengezählt, Vorrat abgezogen) (v144)
  - [x] am Handy testen
- [x] Wochenplan: Artikel ohne Rezept planen, Häkchen „Fertiggericht“ in Zuhause (v148/v149)
  - [x] am Handy testen
- [x] Foto pro Artikel in Zuhause, auch kompakt und im Wochenplan (v150)
  - [x] am Handy testen
- [x] „Was kann ich kochen?“: Rezepte nach Vorrat sortiert („fehlt nur: …“) (v152)
  - [x] am Handy testen
- [x] Wochenplan: Feiertage und Tage ohne Einkauf markieren, Land in den Einstellungen (v158)
  - [ ] am Handy testen
- [ ] Optional: KI-Vorschläge aus dem Vorrat (Rezeptideen ohne gespeichertes Rezept)
- [x] Reihenfolge im Laden: Kategorien pro Geschäft in Gang-Reihenfolge sortieren (v154)
  - [x] am Handy testen
- [x] Alles Sortierbare per Ziehen (Griff ⠿): Laden-Reihenfolge, Zutaten, Wochenplan, Gruppen, Listen (v155)
  - [x] am Handy testen
- [ ] Push-Nachrichten über Cloud Function (andere Person fügt hinzu, „Ich bin im Geschäft“) – braucht Firebase CLI + Deploy
- [ ] KI-Scans auf dem Server (Cloud Function), laufen auch bei geschlossener App weiter – braucht Firebase CLI + Deploy

## Idee: kommerzielle Nutzung (2026-12-07)
- [ ] KI-Abo (z. B. 1–2 €/Monat, Play Store oder Stripe), ca. 1 Cent pro KI-Anfrage
- [ ] Limit pro Nutzer (z. B. 30 KI-Anfragen/Monat gratis) über eigene Cloud Function, die pro Konto zählt
- [ ] Optional: eigener API-Schlüssel für Technikaffine; Chrome Gemini Nano (on-device) prüfen
- [ ] Datenschutzerklärung, Hinweis „Fotos gehen an Google“

## Done

- 2026-12-07 Google-Anmeldung am PC prüfen (dieselben Listen, Verbindung übernommen)
- 2026-12-07 Rechnung über Foto erkennen / Foto-PDF öffnet Abrechnen – am Handy testen (v75)
- 2026-12-07 Rechnung: Anzahl aus Zeilenbetrag, Rabatt-Zeile – am Handy testen (v76)
- 2026-12-07 Abrechnen: Speichern wartet auf die Rechnung – am Handy testen (v77)
- 2026-12-07 Abrechnen als neue Gruppe mit Rechnung – am Handy testen (v78)
- 2026-12-07 Abrechnen: falsche Bon-Zuordnung per Häkchen lösen – am Handy testen (v79)
- 2026-12-07 Zuhause sortieren und gemerkte Namen beim Rechnungsscan – am Handy testen (v80)
- 2026-12-07 Zuhause: Filter-Chips, Kategorie-Filter – am Handy testen (v81)
- 2026-12-07 Zuhause ohne Fortschritt und Belege – am Handy testen (v82)
- 2026-12-07 KI-Fenster (Mit KI hinzufügen, Foto erkennen, Rechnung) im Hintergrund weiterlaufen lassen, Chip oben, Haken wenn fertig, Benachrichtigung (v96)
- 2026-12-07 am Handy testen (auch mit App im Hintergrund)
- 2026-12-07 Zuhause ohne Preise: Stück + Größe pro Stück; Abrechnen hat Feld „Größe“ (KI liest sie vom Bon) und zählt die Stück dazu (v98)
- 2026-12-07 beim Einkauf testen
- 2026-12-07 Rezepte speichern (geteilt mit der Liste), unter „Rezept / Liste (KI)“ wieder öffnen; Vorschau zeigt, was zuhause ist, Vorhandenes abgewählt (v99)
- 2026-12-07 am Handy testen
- 2026-12-07 Reiter „Rezepte“: Rezepte von Hand anlegen und bearbeiten, Fotos für die Zubereitung, Zutaten mit Vorrat; Zutaten in eigene Gruppe (v100)
- 2026-12-07 am Handy testen
- 2026-12-07 Eigener Reiter Bearbeiten → Konto (Anmeldung, Name, Verbinden), Code und Link schließbar (v88)
- 2026-12-07 am Handy testen (Häkchen-Fix v89)
- 2026-12-07 Offen: Menge zuhause beim Einkauf automatisch erhöhen? → nur das Abrechnen zählt Stück dazu, Abhaken setzt nur „Da“ (v98)
- 2026-12-07 Rechnung: Listeneintrag als Oberbegriff („Milch“ → „Guten Morgen Milch“), echter Artikel gemerkt und verknüpft, kein eigenes „Milch“ (v97)
- 2026-12-07 Neue gemerkte Artikel von der Liste (Rezept, Eintippen) starten als „Leer“, erst Abhaken/Rechnung setzt „Da“ (v97)
- 2026-12-07 Portionenrechner: KI liest die Portionen, Vorschau, Rezeptansicht und Bearbeiten mit Portionen, Mengen umgerechnet auf die Liste (v101)
- 2026-12-07 am Handy testen
- 2026-12-07 Zuhause: neue Artikel von Hand anlegen (v102)
- 2026-12-07 Gemini-Bedingungen: im EWR nur bezahlter Tarif, Gratis-Tarif nicht für Endkunden – Firebase Blaze mit Budget-Limit (2026-12-07 eingerichtet)
- 2026-12-07 v102–v114 am Handy geprüft: Zuhause (anlegen, umbenennen, Stück mit Komma, 1 Kauf = n Stk., Produkt-Auswahl, kompakte Liste, Da zuerst/Vorhanden), Vorrat gelb/grün auf der Liste, Abrechnen (Zeilen zuordnen, alles für Zahler), Listen-Dropdown
- 2026-12-07 Firebase auf Blaze mit vollem Rechnungskonto, Gemini „Preisstufe 1“ (bezahlt), Budget-Warnung gesetzt
- 2026-12-07 KI weicht bei Überlastung (503/504/Zeitlimit) auf die Ersatz-KI aus, Rezeptfoto am Handy getestet (v95)
- 2026-12-07 Firestore-Regel `codes` veröffentlicht (Code + QR-Code wurden erstellt, v87)

- 2026-12-07 Sync: gemerkte Artikel feldweise (kein Überschreiben von Vorrat/Kategorie), Anhang-Uploads wiederholen, Sync-Status mit Offline/wartend/zuletzt (v73)
- 2026-12-07 am Handy testen
- 2026-12-07 Konto mit Google-Anmeldung: alle Listen, Name, Design, Vorlagen, Archiv, Filter auf allen Geräten (v74)
- 2026-12-07 Firebase: Google-Anbieter, Domain nmayee.github.io, Regel users/{uid}, API-Schlüssel firebaseapp.com
- 2026-12-07 Fix: eigener API-Schlüssel für Anmeldung (firebaseapp.com erlaubt), KI über den alten Schlüssel (v83)
- 2026-12-07 am Handy anmelden (v83)
- 2026-12-07 Fix: Anmelden schickt lokale Listen nicht mehr an verbundene Handys, Schalter „Auf verbundenen Handys zeigen“ (v84)
- 2026-12-07 Admin pro Liste (wer sie anlegt, alte Listen: „Mich als Admin festlegen“), „Für alle löschen“ nur für den Admin (v85)
- 2026-12-07 Firestore-Regeln aus dem README veröffentlichen
- 2026-12-07 am Handy testen
- 2026-12-07 Verbinden neu: Person einladen per Code (24 h), Code/Link-Feld, Listen pro Person auswählen, Verbindung im Konto (v86)
- 2026-12-07 QR-Code für die Einladung anzeigen und in der App scannen (v87)
- 2026-12-07 Paket D: Aktivitätsverlauf in geteilten Listen + Hinweis beim Öffnen (v71)
- 2026-12-07 Paket D: Vorlagen und Liste duplizieren (v71)
- 2026-12-07 Paket D: Listen archivieren statt löschen (v71)
- 2026-12-07 Alle Fenster auf Bildschirmbreite: Raster schrumpfen, Felder mit langen Optionen, Datum/Uhrzeit umgebrochen, Filter-Chips umbrechen (v72)
- 2026-12-07 am Handy prüfen (Spieleliste, To-do, Abrechnen, KI-Vorschau)
- 2026-12-07 Fix: Rechnung über Foto erkennen / Foto-PDF geht ins Abrechnen statt neue Einträge ohne Preis (v75)
- 2026-12-07 Rechnung: Anzahl aus dem Zeilenbetrag korrigiert, Rabatt auf den ganzen Bon als eigene Zeile (v76)
- 2026-12-07 Abrechnen: Speichern gesperrt während die Rechnung gelesen wird, spätes Ergebnis verworfen, jedes Öffnen ohne alte Bon-Daten (v77)
- 2026-12-07 Abrechnen: als neue Gruppe ablegen (Einträge abgehakt mit Preis, Rechnung angeheftet, zugeklappt) (v78)
- 2026-12-07 Abrechnen: falsch zugeordnete, nicht abgehakte Einträge per Häkchen lösen (bleiben offen, Bon-Zeile wird „neu vom Bon“) (v79)
- 2026-12-07 Rechnung: Bon-Artikel übernehmen den Namen gemerkter Artikel, Originaltext als „Bon: …“ (v80)
- 2026-12-07 Zuhause sortieren: Leer zuerst, Name, Menge, zuletzt / am häufigsten gekauft (v80)
- 2026-12-07 Zuhause: Filter-Chips (Leer, Wenig, Da, Auf der Liste), Kategorie-Filter, Sortierung als Chip (v81)
- 2026-12-07 Zuhause ohne Fortschritt, Belege und Abrechnen-Knopf; Fix „0 von undefined erledigt“ (v82)
- 2026-12-04 Wiederkehrende To-dos (z. B. jeden Dienstag) (v39)
- 2026-12-04 Einkaufsliste per KI aus Rezept (Text oder Foto) (v43)
- 2026-12-04 Spracheingabe im +-Fenster (mehrere Einträge per KI) (v43)
- 2026-12-04 Geschäft pro Eintrag/Gruppe, Filter im Laden (v46)
- 2026-12-04 Ausgaben-Auswertung pro Monat aus abgeschlossenen Belegen (v46)
- 2026-12-04 Preisverlauf pro Artikel (teurer/billiger als zuletzt) (v43)
- 2026-12-04 Paket 3 (v43–v45) am Handy testen
- 2026-12-04 Menge + Einheit pro Eintrag, KI-Vorschau änderbar, Packungen nur wenn genannt (v44)
- 2026-12-04 Wischen löscht in einem Zug mit Animation statt Knopf (v45)
- 2026-12-04 To-dos mit Unteraufgaben (v39)
- 2026-12-04 Paket 2 (v39–v42) am Handy testen
- 2026-12-04 Datum leerbar, „Nächstes Mal“ bei Wiederholung, Person in Unteraufgaben farbig (v40)
- 2026-12-04 Fix: Tipp auf Unteraufgabe hakt nicht mehr das To-do ab; wiederkehrende bleiben bis zum nächsten Termin erledigt (v41)
- 2026-12-04 Kein Rückgängig-Hinweis beim Abhaken wiederkehrender To-dos, nur bei gelöschten Einträgen (v42)
- 2026-12-04 Sammelliste: Status „gewünscht“, Wunschliste teilen (v46)
- 2026-12-04 Foto pro Eintrag (v46)
- 2026-12-04 Einträge per Ziehen sortieren (Griff am Rand) (v46)
- 2026-12-04 Paket 4 (v46) am Handy testen
- 2026-12-04 Sortieren ohne Bearbeiten-Modus: halten + ziehen, flüssig (v47)
- 2026-12-04 v47 Sortieren am Handy testen
- 2026-12-04 Foto erkennen (KI): Eintrag vorausgefüllt, Foto angeheftet (v48)
- 2026-12-04 v48 Foto erkennen am Handy testen
- 2026-12-04 Ein Knopf mit Auswahl Kamera/Galerie statt zwei Knöpfen (v50)
- 2026-12-04 Foto als kleine Vorschau in der Zeile (v51)
- 2026-12-04 Design-Seite: Akzentfarbe, Schrift, Größe, Abhak-Symbol, Durchstreichen, kompakt (v52)
- 2026-12-04 am Handy testen
- 2026-12-04 Filter nur in der Liste und unter Bearbeiten → Einträge (v53)
- 2026-12-04 Abhak-Symbol gilt für alle Häkchen (Unteraufgaben, Schalter, Vorschauen) (v54, Pokéball-Schalter-Fix v55)
- 2026-12-04 am Handy testen
- 2026-12-04 Design pro Liste (Farbe, Schrift, Abhak-Symbol, geteilt) (v56)
- 2026-12-04 am Handy testen
- 2026-12-04 Überschriften-Schrift gilt auch für Listenname und Fenstertitel (v57)
- 2026-12-04 Untere Android-Leiste neutral statt rot (Manifest, v58)
- 2026-12-04 nach dem Chrome-Update der App am Handy prüfen
- 2026-12-04 Kategorien für gemerkte Artikel (KI sortiert ein, eigene möglich), Zuhause nach Kategorie, Liste optional; „Später kaufen“ per Wischen nach rechts (v63)
- 2026-12-04 am Handy testen
- 2026-12-04 Zuhause: Menge mit −/+ und Einheit, × entfernen, „Leer“ ohne Automatik, Knopf „+ auf die Liste“ (v64)
- 2026-12-04 am Handy testen
- 2026-12-04 Sorten verknüpfen: Zuhause zusammengefasst, Preisvergleich, eine Kachel pro Produkt, „egal welche“ auf die Liste, KI fasst zusammen (v65)
- 2026-12-04 am Handy testen
- 2026-12-04 KI-Fehler lesbar (429/5xx/400 statt fetch-error), 1 automatischer Wiederholversuch, Zusammenfassen nur für noch nicht verknüpfte (v66)
- 2026-12-04 Zuhause: „Leer“ setzt die Menge auf 0 (v67)
- 2026-12-04 KI: bei „zu viele Anfragen“ nächstes Gratis-Modell, automatisches Einsortieren pausiert (v68)
- 2026-12-04 KI-Nutzung pro Handy unter Bearbeiten → Liste (v69)
- 2026-12-04 Paket A (braucht Chrome-Update der App): In die App teilen (Text/Link → KI-Einträge) (v59)
- 2026-12-04 Paket A: App-Verknüpfungen (lange auf Symbol: Neuer Eintrag, Diktieren, Rechnung scannen) (v59)
- 2026-12-04 nach dem Chrome-Update der App am Handy testen (Teilen-Menü, lange auf das Symbol)
- 2026-12-04 Paket B: Vorrat „Zuhause“ – leer tippen setzt auf die Einkaufsliste (v60)
- 2026-12-04 Paket B: Barcode scannen (Open Food Facts) (v60)
- 2026-12-04 Paket B am Handy testen
- 2026-12-04 Fix: +-Fenster nicht mehr überbreit, Rezept-Foto bei „Foto erkennen“ → mehrere Einträge, Barcode-Hinweis (v61)
- 2026-12-04 Barcode: Name auch aus anderen Sprachen/Kategorie, Packungsgröße aus Portion; Abstand unter der Suche (v62)
- 2026-12-04 Paket C: Abwechselnd zuständig bei wiederkehrenden To-dos (Option) (v70)
- 2026-12-04 Paket C: Priorität (hoch/mittel/niedrig) mit Farbe und Sortierung (v70)
- 2026-12-04 Paket C: Filter „Heute fällig“ (allgemeiner Filter) (v70)
- 2026-12-04 Paket C am Handy testen
- 2026-12-04 PWA auf GitHub Pages (Design aus dem Artifact, Offline, Backup)
- 2026-12-04 App am Handy über Chrome installieren und testen
- 2026-12-04 Mehrere Listen: wechseln, anlegen, umbenennen, löschen; Gruppen verwalten
- 2026-12-04 Testliste einmalig anlegen, Versionsanzeige, Update-Cache-Fix (sw v3)
- 2026-12-04 Testliste wieder entfernt (v4)
- 2026-12-04 Gemeinsame Listen über Firebase (v5), am PC mit zwei Sitzungen getestet
- 2026-12-04 Teilen am Handy mit der zweiten Person testen
- 2026-12-04 Leerer Start für neue Installationen, Handys verbinden (v6)
- 2026-12-04 Handys verbinden am Handy testen
- 2026-12-04 App-Name „Nika-Liste“ + neues Symbol (v7)
- 2026-12-04 Gruppen ein-/ausklappen, Anhänge (Foto, Datei, Link) pro Gruppe (v8)
- 2026-12-04 Bearbeiten aufgeteilt: +-Knopf / Gruppen-+ zum Hinzufügen, Menü mit 4 Bereichen (v9)
- 2026-12-04 PDFs direkt in der App anzeigen (PDF.js in lib/, v10)
- 2026-12-04 Mitglieder mit Spitznamen in geteilten Listen (v11)
- 2026-12-04 Gruppen-+ fügt Anhänge hinzu, großer +-Knopf Einträge (v12)
- 2026-12-04 Person pro Eintrag + Kosten pro Person (v13)
- 2026-12-04 Anzahl pro Eintrag, „Einträge merken“ pro Liste mit Preis-Übernahme (v14)
- 2026-12-04 Bearbeiten startet in „Einträge“, Reiter für die vier Bereiche, Fertig-Knopf rot (v15)
- 2026-12-04 Gemerkte Einträge: Preis ändern, mit + übernehmen (v16)
- 2026-12-04 Vorhandene Einträge beim Einschalten von „Einträge merken“ übernehmen (v17)
- 2026-12-04 Einkaufsmodus: alles merken, Schnellauswahl im +, „Öfter gekauft“, Erledigte ans Ende / entfernen (v18)
- 2026-12-04 Gemerkte Einträge als Verwaltung: Gruppe, Preis, x-mal gekauft, ohne + (v19)
- 2026-12-04 Eintrag- und Anhang-Fenster mittig, Tastatur schiebt die Ansicht (v20)
- 2026-12-04 Schnellauswahl im +-Fenster füllt nur das Formular; gleicher offener Eintrag erhöht die Anzahl (v21)
- 2026-12-04 Einkauf abrechnen (Preise + bezahlt von nach dem Einkauf), Ausgaben mit Ausgleich (v22)
- 2026-12-04 Kachel-Seite für den großen +: Tippen = auf/von der Liste, lange drücken = Details (v23)
- 2026-12-04 Kategorie pro Liste (Einkauf, Sammlung, To-Do, Andere) steuert die Funktionen, To-Do mit Fälligkeit (v24)
- 2026-12-04 am Handy testen
- 2026-12-04 Sammelliste: Fortschritt pro Gruppe (Balken, %, komplett) (v25)
- 2026-12-04 am Handy testen
- 2026-12-04 To-do-Erinnerungen: Uhrzeit, Kalender-Eintrag, Hinweis-Leiste, Hintergrund-Check (v26)
- 2026-12-04 am Handy testen (Erinnerungen einschalten, Jetzt prüfen, Kalender)
- 2026-12-04 Rechnung per KI scannen im Abrechnen-Fenster, Code fertig (v27)
- 2026-12-04 Firebase: AI Logic + App Check (reCAPTCHA Enterprise) einrichten, Site-Key in RECAPTCHA_KEY
- 2026-12-04 API-Schlüssel: Firebase AI Logic API + App Check API freigeben
- 2026-12-04 am Handy mit echter Rechnung testen
- 2026-12-04 Offene Belege: Speichern legt Beleg an, „Für“ pro Artikel, abschließen erst nach bestätigter Bezahlung (v31)
- 2026-12-04 am Handy testen
- 2026-12-04 Offene Belege nachträglich ändern (v32)
- 2026-12-04 am Handy testen
- 2026-12-04 Zurück-Taste schließt nur das oberste Fenster/den Bearbeiten-Modus statt der App (v33)
- 2026-12-04 am Handy testen
- 2026-12-04 Kalender: .ics für den Android-Standard-Kalender statt Google Kalender (v34)
- 2026-12-04 am Handy testen
- 2026-12-04 Wischen zum Löschen, lange drücken zum Ändern, +-Fenster schließt nach Hinzufügen (v35)
- 2026-12-04 Wischen erst ab 80 px, langes Drücken öffnet beim Loslassen, Schließen-Knopf gestaltet (v36)
- 2026-12-04 am Handy testen
- 2026-12-04 Neue Liste öffnet kein Fenster mehr automatisch (v37)
- 2026-12-04 am Handy testen
- 2026-12-04 Rückgängig nach dem Löschen (Wischen) (v38)
- 2026-12-04 Sammelliste: Zustand/Seltenheit pro Eintrag mit Filter (v38)
- 2026-12-04 Hell/Dunkel-Schalter in den Einstellungen (v38)
- 2026-12-04 Paket 1 (v38) am Handy testen
- [x] KWGT-Widget – funktionierte nicht, verworfen (2026-12-01)
