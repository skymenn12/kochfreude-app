# Android-Gerätetest: Bildimport und Sicherungsdialog

## Umgebung und Grenzen

Galaxy Tab S10 FE, separate Test-App `de.kochfreude.isolatedtest` mit eigenen Daten. Die bestehende App `de.kochfreude.app` wurde nicht aktualisiert oder zurückgesetzt. Die Test-App enthält lokale KI und konnte das Modell herunterladen. Fünf künstliche Testbilder und Referenztexte stammen aus `tests/fixtures/scan/ground-truth.json`. Die KI-Verarbeitung ist nicht deterministisch; Ergebnisse eines einzelnen Laufs sind keine allgemeine Erkennungsquote.

## Gesamter Bildimport: Soll/Ist

- **gerade.png:** Über echten Android-Dateipicker ausgewählt. OCR-Rohtext, Titel und vier Zutaten mit Mengen entsprachen dem Bild. Im ersten Lauf erzeugte die KI zusätzlich die Zutatenliste als zweiten Zubereitungsschritt (Fehler). Nach dem Codefix und Update allein der Test-App wurde der fehlerhafte KI-Schritt abgelehnt; der aus OCR vorgeschlagene korrekte Schritt blieb, samt Prüfhinweis. Ein Regressionstest war vor dem Fix rot, danach grün.
- **schraeg.png:** Bilddaten programmatisch als Datei an die echte Importfunktion übergeben, dabei native OCR und lokale KI ausgeführt. Soll `Äpfel`, Ist im Schritt `Åpfel`; alle vier Zutatenmengen und der restliche Schritt stimmten. Die Abweichung ist ein Fehler, kein bestandener exakter Textvergleich.
- **schatten.png:** Dieselbe programmatische Übergabe; Titel, vier Zutatenmengen und Schritt entsprechen der Vorlage, bis auf weggelassenes Satzschlusszeichen im Schritt.
- **zweispaltig.png:** Dieselbe programmatische Übergabe; Titel, drei Zutaten und drei Schritte entsprechen der Vorlage.
- **mengen.png:** Dieselbe programmatische Übergabe; Titel, alle fünf Mengen einschließlich Bruch und Dezimalzahl sowie der Schritt entsprechen der Vorlage. Die KI-Zubereitung wurde als unsicher abgelehnt; der korrekte OCR-Vorschlag blieb erhalten.

Der Dateipicker wurde für das erste Bild tatsächlich benutzt, für die anderen vier Fälle nicht. Alle Importe liefen in der getrennten Testinstallation; die gespeicherten Testdaten sind keine Nutzerrezepte. Bei `gerade.png` wurde der fehlerhafte Schritt vor dem Speichern manuell entfernt; ein eindeutig benanntes Testrezept wurde mit vier Zutaten, einem Schritt und einem Bild gespeichert und war nach WebView-Neuladen unverändert vorhanden. App-Neustart nach Geräte-Reboot und die Übernahme produktiver Daten sind nicht getestet.

## Isolierter Android-Update-Test

Eine eigene App-ID `de.kochfreude.upgradetest` wurde zuerst als Version 0.30.0 (Code 34) installiert und mit einem künstlichen Rezept mit zwei Zutaten, zwei Schritten und zwei Bilddaten sowie vier Beispielrezepten versehen. Anschließend wurde dieselbe Test-App per `adb install -r` auf Version 0.31.0 (Code 35) aktualisiert. Nach erneutem Start ergab der direkte Vergleich: Origin `https://localhost` unverändert, fünf Rezepte vorher/nachher, gespeicherter Rezept-Rohwert bytegleich, künstliches Rezept einschließlich beider Bilder exakt erhalten, Web-Lock verfügbar und gehalten. Die Test-APK-Oberfläche stimmt mit dem damaligen `src/index.html` überein. Das prüft ein isoliertes Update mit synthetischen Daten, nicht das Update der produktiven App und nicht alle alten Datenformate. Die echte App blieb auf Version 0.30.0.

## Sicherheits- und Bedienhinweise

Bei der ersten Bedienung des Dateipickers wurde versehentlich ein vorhandenes Bild ausgewählt. Der Editor wurde ohne Speichern geschlossen und die Test-App gestoppt; der Nutzer wurde informiert. Die Auswahl wurde danach anhand des Dateinamens und des eigenen Testordners ausdrücklich überprüft. Aus diesem Vorfall darf nicht auf einen Upload geschlossen werden; eine vollständige Netzwerkverkehrsprüfung wurde nicht durchgeführt.

Die fünf gerätebasierten Bildimporte zeigen die echte OCR und lokale KI im getesteten Zustand; Kamerafotos, EXIF-Rotation, Handschrift, Fehlerszenarien der echten Modellinstallation, volle Speicher und der produktive Updatepfad bleiben offen. Die Detailaufbereitung muss vom Nutzer weiter anhand der Vorlage kontrolliert werden.

Zusätzlich wurde in der separaten vollständigen Test-App über die tatsächliche Einstellungsoberfläche ein Backup der fünf synthetischen/Beispielrezepte per Android-Systemdialog in den eigenen Testordner exportiert. Die unabhängig ausgelesene JSON-Datei validierte gegen das App-Format und war strukturell identisch zum aktuellen `makeBackup()`-Ergebnis. Danach wurde diese synthetische Datei über einen direkten Aufruf von `restoreBackup(..., 'replace')` in derselben Test-Sandbox wiederhergestellt: fünf Rezeptdatensätze stimmten überein, Einstellungen blieben unverändert. Zusätzlich wurde die Datei über den echten Android-Dateipicker ausgewählt, der Ergänzen-Modus und der Bestätigungsdialog benutzt; die App meldete fünf Rezepte und der gesamte Stand blieb identisch. **Der Ersetzen-Dialog selbst wurde nicht über die Oberfläche getestet**; echte Nutzerrezepte waren nicht betroffen.

Der separate SAF-Test nach der Integer-/Long-Korrektur öffnete den echten Android-Dateidialog; Abbrechen gelang. Eine ausschließlich synthetische JSON-Datei mit 156.081 Bytes wurde in einen neuen lokalen Testordner gespeichert und unabhängig bytegenau mit dem Sollinhalt verglichen. Getestet wurde die separate Test-App und ein lokaler Provider; Prozessabbruch und andere Provider sind nicht abgedeckt.
