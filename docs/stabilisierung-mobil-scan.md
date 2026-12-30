# Stabilisierung: Mobilansicht und Bildscan

## Ausgangslage

- Basis: Git-Commit `245bef7`, Version 0.30.0; Branch `clean-main`.
- `server/` war bereits unversioniert und ist nicht Bestandteil der Arbeiten.
- Bei der ersten Prüfung meldete `adb devices -l` kein angeschlossenes Gerät. Inzwischen wurde ein Galaxy Tab S10 FE über WLAN-ADB verbunden; die installierte Produktiv-App hat Version 0.30.0 (Code 34). Browserergebnisse sind keine Android-Gerätetests.
- Die Exportfunktion der installierten App meldete einen Download, ohne dass im Download-Ordner eine neue Sicherungsdatei gefunden wurde. Über die Debug-Schnittstelle wurde eine Sicherung auf den Rechner gelesen; die App-Validierung akzeptiert sie (2 Rezepte, 2 Bilder). Eine Wiederherstellung auf dem Tablet oder ein Update erfolgte nicht.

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
- Fehlerhafte Speicherwerte werden gesperrt und zum Export angeboten; bei erkanntem Konflikt wird der Arbeitsstand zusätzlich gesichert. Ein exklusiver Web Lock erlaubt nur einer kooperierenden neuen App-Instanz das Schreiben. In 300 Electron-Zwei-Renderer-Tests blieb der Stand erhalten; alte Versionen und fremde Schreiber beachten den Lock nicht. Android-WebView und ungewöhnliche alte Datensätze bleiben zu prüfen.
- Scan: Warnung bei nicht sicher überprüfbarer KI-Mengenzuordnung. Notizen und mehrdeutige Nummerierungen werden kenntlich gemacht; eindeutig vollständig nummerierte Schritte werden sortiert. Rohtext bleibt zur Kontrolle erhalten. Die Klassifikation mehrzeiliger Notizen ist nicht zuverlässig automatisch entscheidbar.
- Eigener Testlauf: isolierter Electron-Runner 17/17 Browser-Suiten, Famichiki 2/2 Unit-Tests, simultaner Zwei-Renderer-Start mit Handoff und 300 Race-Wiederholungen bestanden. Für Electron war `--no-sandbox` erforderlich. OCR und KI in den Importtests simuliert. `npm test` allein umfasst nur Syntaxprüfungen.
- Android-SAF-Nachtest nach Integer-/Long-Korrektur: Test-APK `de.kochfreude.saftest`, SHA-256 `44ae374c0ba84fc2fc9b30825e970179962a6cd46b1f9f1df1ee69067146f538`. Auf dem Galaxy Tab öffnete sich der echte Systemdialog; Abbrechen meldete PASS. Speichern meldete bytegenaues Rücklesen; die unabhängig gelesene synthetische JSON-Datei stimmte bytegenau mit 156.081 Bytes Sollinhalt überein. Vorhandene Dateien wurden nicht überschrieben. Produktiv-App, Providerwechsel und Prozessabbruch bleiben ungetestet.
- Android-SAF-Test: Auf dem verbundenen Galaxy Tab S10 FE wurde die separat installierte Test-App `de.kochfreude.saftest` mit synthetischen Daten verwendet. Abbrechen meldete `PASS`; Speichern in einen neuen lokalen Testordner meldete bytegenaues Rücklesen. Die unabhängig ausgelesene Datei stimmte bytegenau mit den 156.081 UTF-8-Bytes des generierten Sollwerts überein. Dabei wurden kein produktives Backup und keine vorhandenen Dateien überschrieben. Produktiv-App-Oberfläche, Prozessabbruch und andere Dateianbieter sind damit nicht getestet.
- Android-Kandidat `0.31.0`, Code 35: Offline-Build und `:app:testDebugUnitTest` erfolgreich, APK `/home/sky/Downloads/loeffelweisheit-v0.31.0-kandidat-aktuell.apk`, SHA-256 `e458f0fcac7f721d14723aba96b8734d3811fcfcae12bd8f19f0adab2ff58f90`; eingebettetes Webasset entspricht bytegleich `src/index.html`. Der Sicherungsdialog wurde bisher nur in der isolierten Test-App, nicht in der Produktiv-App geprüft; keine Veröffentlichung. Ein projektweiter Gradle-Unit-Testlauf scheiterte offline wegen fehlender Capacitor-Testabhängigkeiten; das enger gefasste App-Testziel bestand.
- Ein isolierter Android-Instrumentation-Lauf der nativen ML-Kit-OCR meldete `OK (1 test)` für fünf synthetische Fixtures. Testpaket `de.kochfreude.ocrharness.test`, Zielpaket `de.kochfreude.ocrharness`. Die unabhängige Auswertung von `/home/sky/.hermes/cache/scratch/loeffel-ocr-results.json` gegen `tests/fixtures/scan/ground-truth.json` ergibt nach Normalisierung für `gerade`, `schatten`, `zweispaltig` und `mengen` jeweils CER/WER 0 %. Bei `schraeg` wurde im Zubereitungssatz Soll `Äpfel` als `Åpfel` erkannt: CER 0,90 %, WER 5,26 %. Der Scratch-Pfad ist temporär. Details, APK-Hashes und Reproduktion stehen in `tests/android-ocr-harness/README.md`.
- Vorher-/Nachher-Bilder für Smartphone 360 × 800 und Tablet 1024 × 768 liegen in `docs/screenshots/`; die `README.md` nennt Quellen und Einschränkungen. Die Tablet-Aufnahmen der Rezeptliste sind identisch; ein sichtbarer Unterschied ist dort nicht belegt. Die Aufnahmebedingungen des Smartphone-Vorherbilds sind nicht vollständig dokumentiert.

## Bewertung und offene Punkte

- Bedienbarkeit: vorläufig **7/10** für den per Browser geprüften Entwicklungsstand. Unterschiedliche Größen und große Schrift wurden getestet; echter Android- und Zielgruppen-Test fehlen. Bei 320 px war in den Einstellungen geringer Abstand zwischen zwei Beschriftungen sichtbar.
- Scan: **nicht belastbar allgemein benotbar**. Auf dem Tablet liefen fünf synthetische Vorlagen durch OCR und Parser/teilweise KI; für ein Bild wurde der Android-Picker verwendet. Ein OCR-Zeichenfehler und ein nachträglich korrigierter KI-Schrittfehler sind dokumentiert. Echte Kamerafotos und die jüngste Foto-Abbruchkorrektur fehlen; das Ziel 8/10 ist nicht nachgewiesen.
- Datensicherheit: 17 Suiten und der isolierte Android-Update-Test mit synthetischen Daten bestanden. Nicht-kooperierende ältere Schreiber, ungewöhnliche Altdaten sowie ein echtes Update der produktiven App bleiben Risiken. Der Wiederherstellungsdialog wurde in der Test-App im Ergänzen-Modus geprüft, nicht mit den produktiven Daten auf dem Gerät.
- Für zusätzliche Kamerafotos, Fehlerszenarien und die Nachprüfung des jüngsten Foto-Fixes ist ein entsperrtes Android-Gerät mit autorisiertem ADB nötig. Vor Installation in die produktive App muss ein vorhandenes Rezeptbackup gesichert sein; Signatur und Paketkennung müssen passen.
- Die isolierten Editor-Speicherfehlertests prüfen Handler-Aufrufe, Originaldaten, Export, sichtbare Fehlermeldung und erwartete Fehler; synthetische Eingaben ersetzen keine native Bedienung.
- Die Nachprüfung des frühen Fotoabbruchs ist durch ein Modell-Nutzungslimit blockiert. Ein verzögertes Fotolesen wurde im isolierten Browser reproduziert; der korrigierte Browser-Test verhindert das Speichern vor Übernahme des Fotos und meldet Lesefehler ausdrücklich. 17/17 Browser-Suiten bestehen. Der korrigierte Code ist noch nicht auf Android oder unabhängig nachgeprüft; keine abschließende Freigabe.
- Der unabhängige Abschlussreview bestätigt den getesteten PDF-Fußzeilen-Fix und 14/14 Browser-Suiten. Dabei waren PDF-Texterkennung, OCR und KI teilweise simuliert; der spätere isolierte OCR-Gerätelauf ersetzt keinen Test des vollständigen Scanablaufs.
