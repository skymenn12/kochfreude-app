# Stabilisierung: Mobilansicht und Bildscan

## Ausgangslage

- Basis: Git-Commit `245bef7`, Version 0.30.0; Branch `clean-main`.
- `server/` war bereits unversioniert und ist nicht Bestandteil der Arbeiten.
- Bei der ersten Prüfung meldete `adb devices -l` kein angeschlossenes Gerät. Browserergebnisse sind keine Android-Gerätetests.

## Unabhängige Vorprüfung

- Mobilansicht: Bei 360 × 800 CSS-Pixeln reicht die Suchleiste bis x=551; Filter und Einstellungen werden abgeschnitten. Vorher-Screenshots lagen bei der Prüfung unter `/home/sky/.hermes/cache/scratch/kochfreude-ui/360-liste.png` und `360-einstellungen.png`.
- Scan: Simuliertes OCR mit „2 Eier, 3 Tomaten“ und simulierte KI-Antwort mit vertauschten Mengen wurden als Vorschlag akzeptiert. Ein Tipp nach der Zubereitung wurde als Schritt zugeordnet. Reale Android-OCR und KI-Inferenz sind damit nicht geprüft.
- Datensicherheit: Ein veralteter Instanzstand kann neuere Änderungen einer zweiten Instanz überschreiben. Ein Array mit `null` kann die Rezeptansicht zum Absturz bringen, ohne den Schutz für ungültige Daten zu aktivieren.
- Vorprüfung meldete 10 bestandene Browser-Regressionen in isolierter Kopie und 2 bestandene Famichiki-Unit-Tests. `npm test` allein umfasst nicht die Browserregressionen.

## Vorgehen und Freigabekriterien

1. Überlauf und weitere dokumentierte Layoutprobleme reparieren; verschiedene Bildschirmgrößen sowie Hauptansichten mit Screenshots prüfen.
2. Reproduzierbare Scan- und Speicherregressionen ergänzen, Fehler beheben und Tests erneut ausführen.
3. Unabhängige Reviews der tatsächlichen Änderungen abwarten, Befunde beheben und Regressionen vollständig wiederholen.
4. APK mit synchronisierten Webassets bauen; Paketname, Versionsstände und Prüfsumme prüfen. Ergebnis als Kandidat kennzeichnen, solange echte Gerätetests oder Reviews fehlen.
5. Bedienbarkeit und Scanablauf transparent bewerten; bekannte Testgrenzen nicht als Erfolge ausweisen.

## Umgesetzt und überprüft

- Mobile Suche und Dialoge umbrechen; Detailansicht passt die Spalten an. Bei 150 % simulierter Schrift sind Schließen-Schaltflächen mindestens 44 × 44 CSS-Pixel groß. Verschiedene Größen wurden unabhängig geprüft, reale Android-Schriftvergrößerung nicht.
- Fehlerhafte Speicherwerte werden gesperrt und zum Export angeboten; bei erkanntem Konflikt wird der Arbeitsstand zusätzlich gesichert. Der Vergleich vor `localStorage.setItem` ist nicht atomar: wirklich gleichzeitige Schreiber können sich weiterhin überschreiben. Ungewöhnliche alte Datensätze könnten vorsorglich gesperrt werden.
- Scan: Warnung bei nicht sicher überprüfbarer KI-Mengenzuordnung. Notizen und mehrdeutige Nummerierungen werden kenntlich gemacht; eindeutig vollständig nummerierte Schritte werden sortiert. Rohtext bleibt zur Kontrolle erhalten. Die Klassifikation mehrzeiliger Notizen ist nicht zuverlässig automatisch entscheidbar.
- Eigener Testlauf: isolierter Electron-Runner 14/14 Browser-Suiten, Famichiki 2/2 Unit-Tests, `npm test` und `git diff --check` bestanden. Für Electron war `--no-sandbox` erforderlich. OCR und KI in den Importtests simuliert. `npm test` allein umfasst nur Syntaxprüfungen.
- Android-Kandidat `0.31.0`, Code 35: Offline-Build erfolgreich, Paket `de.kochfreude.app`, APK-Webasset bytegleich zu `src/index.html`. SHA-256 `2056bbc63282d64ce129eed94c84492786407133fed8263b3ea564b42aee6577`. Keine Veröffentlichung; ein früherer Kandidat ist veraltet.
- Fünf synthetische Bildfixtures und Referenztext liegen in `tests/fixtures/scan/`; sie wurden noch nicht durch die native Android-OCR geschickt. Ein Vergleich Soll/Ist der echten Erkennung ist deshalb nicht möglich.
- Vorher-/Nachher-Bilder für Smartphone 360 × 800 und Tablet 1024 × 768 liegen in `docs/screenshots/`; die `README.md` nennt Quellen und Einschränkungen. Die Tablet-Aufnahmen der Rezeptliste sind identisch; ein sichtbarer Unterschied ist dort nicht belegt. Die Aufnahmebedingungen des Smartphone-Vorherbilds sind nicht vollständig dokumentiert.

## Bewertung und offene Punkte

- Bedienbarkeit: vorläufig **7/10** für den per Browser geprüften Entwicklungsstand. Unterschiedliche Größen und große Schrift wurden getestet; echter Android- und Zielgruppen-Test fehlen. Bei 320 px war in den Einstellungen geringer Abstand zwischen zwei Beschriftungen sichtbar.
- Scan: **nicht belastbar benotbar**. Simulierte Tests belegen Fehlerpfade und Strukturierung einzelner Fälle, aber keine reale Kamera-, OCR- oder KI-Leistung. Das Ziel 8/10 ist nicht nachgewiesen.
- Datensicherheit: 14 Suiten bestanden, aber atomare gleichzeitige Schreibkonflikte, ungewöhnliche alte Datensätze und ein echtes Update/Wiederherstellen bleiben zu prüfen. Export bei Speicherproblemen ersetzt keine getestete Wiederherstellung auf dem Gerät.
- Ein Android-Gerät mit autorisiertem ADB oder ein geeigneter Emulator ist für echte Kamera-/OCR-/KI- und Update-Tests nötig. Vor Installation ein vorhandenes Rezeptbackup sichern; Signatur und Paketkennung der installierten App müssen passen.
- Die isolierten Editor-Speicherfehlertests prüfen Handler-Aufrufe, Originaldaten, Export, sichtbare Fehlermeldung und erwartete Fehler; synthetische Eingaben ersetzen keine native Bedienung.
- Der unabhängige Abschlussreview bestätigt den getesteten PDF-Fußzeilen-Fix und 14/14 Browser-Suiten. Dabei waren PDF-Texterkennung, OCR und KI teilweise simuliert; der Gerätetest bleibt Voraussetzung für eine Bewertung der realen Scanqualität.
