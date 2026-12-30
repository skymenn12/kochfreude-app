# Isolierter ML-Kit-OCR-Test auf Android

App und Instrumentation-Test wurden mit Gradle gebaut und auf einem Android-Gerät ausgeführt. Der Lauf meldete `OK (1 test)`; die unabhängige Auswertung der fünf synthetischen Bilder steht unten. Kein LLM ist erforderlich; ML Kit `text-recognition:16.0.1` verwendet die gebündelte Latin-Variante. Eine Offline-Laufzeit ist nicht verifiziert.

## Gerätelauf und Soll-/Ist-Vergleich

Die Instrumentation `de.kochfreude.ocrharness.test` zielte auf `de.kochfreude.ocrharness` und meldete `OK (1 test)`. Die exportierten Pluginantworten liegen als temporäres Artefakt unter `/home/sky/.hermes/cache/scratch/loeffel-ocr-results.json`; dieser Scratch-Pfad ist nicht dauerhaft garantiert. Die Auswertung gegen `tests/fixtures/scan/ground-truth.json` lässt sich im Repository wiederholen:

```sh
python3 tests/android-ocr-harness/evaluate.py /home/sky/.hermes/cache/scratch/loeffel-ocr-results.json
```

| Fixture | Soll/Ist nach Normalisierung | CER | WER |
| --- | --- | ---: | ---: |
| `gerade.png` | identisch | 0 % | 0 % |
| `schatten.png` | identisch | 0 % | 0 % |
| `zweispaltig.png` | identisch | 0 % | 0 % |
| `mengen.png` | identisch | 0 % | 0 % |
| `schraeg.png` | Im Zubereitungssatz Soll `Äpfel`, Ist `Åpfel` | 0,90 % | 5,26 % |

Die Werte gelten je Fixture, nicht als Gesamtwert. Die Normalisierung und weitere Einschränkungen stehen unter Grenzen. `OK (1 test)` bestätigt den erfolgreichen Testlauf, nicht fehlerfreie Texterkennung.

## Gesicherte Debug-Artefakte

- `artifacts/ocr-harness-debug.apk`: SHA-256 `75e64a0c719f9c2918a1233b2ab6d25a5e24bf0b2b26dbee5319b1b9a80ba412`
- `artifacts/ocr-harness-androidTest.apk`: SHA-256 `f3026ba9dcd96f4e998a04dc4c952954e75bdcb33d2c066f29c8feb1b962fd68`
- App-ID `de.kochfreude.ocrharness`, Test-ID `de.kochfreude.ocrharness.test`, Runner `androidx.test.runner.AndroidJUnitRunner`, targetPackage `de.kochfreude.ocrharness`; beide Debug-signiert, minSdk 24, targetSdk 34.
- Beide APKs enthalten keine `INTERNET`-Berechtigung. Die App deklariert `ACCESS_NETWORK_STATE` und eine eigene Dynamic-Receiver-Berechtigung; der Test `REORDER_TASKS`. Die Test-APK enthält alle fünf synthetischen PNGs. Kein Launcher: Start über Instrumentation.
- Kopie und Original von `OcrPlugin.java` hatten SHA-256 `08ca577c3743f8c586c7ba07b1cc4426ed7abcba80b97d3ce7b7d064de048357`. Der Test umgeht die Capacitor-Bridge.

## Reproduzierbarer Build

`TMPDIR` muss auf ein separates Scratch-Verzeichnis zeigen; das Skript überschreibt darin Dateien unter `kochfreude-ocr-harness-build` und kopiert Plugin, Test, Fixtures, Gradle-Wrapper und Capacitor. Java 17, Android SDK 34, vorhandenes `node_modules` und ggf. Netzwerk für Gradle-Abhängigkeiten sind nötig:

```sh
export JAVA_HOME="$HOME/android-sdk/jdk" ANDROID_HOME="$HOME/android-sdk"
export PATH="$JAVA_HOME/bin:$PATH"
python3 tests/android-ocr-harness/create-project.py
(cd "$TMPDIR/kochfreude-ocr-harness-build" && ./gradlew --no-daemon :app:assembleDebug :app:assembleDebugAndroidTest)
```

Die Artefakte vor Verwendung erneut auf IDs, Signatur, Permissions und Test-Ziel prüfen; Hashes unterscheiden sich bei Neubau gegebenenfalls.

## Vorgehen für einen erneuten Lauf nach ausdrücklicher Freigabe

1. In einem **separaten Wegwerfverzeichnis**, nicht im produktiven Projekt, ein eigenes minimales Android-Projekt anlegen. Einzige zu kompilierende App-Quelldatei aus dem Repository: `android/app/src/main/java/de/kochfreude/app/OcrPlugin.java` unverändert kopieren. Änderungen dort müssen vor jedem Lauf durch erneutes Kopieren bzw. Hashvergleich nachvollzogen werden. Capacitor-Android aus dem passenden installierten `node_modules/@capacitor/android/capacitor`, ML Kit 16.0.1 und AndroidX Test als Abhängigkeiten konfigurieren. **Keine produktiven Assets, LLM-Modelle, Speicherung oder weitere Plugins kopieren.** Minimales eigenes Manifest ohne `INTERNET`-Berechtigung und ohne Launcher-Activity; merged Manifest prüfen. Als Gerät einen dedizierten Offline-Emulator/Testgerät verwenden; Offline-Zustand prüfen (keine Netzwerkgarantie allein durch Manifest). Kein Netzwerk zum Modellbezug freigeben.
2. Separate App explizit mit `applicationId "de.kochfreude.ocrharness"`, `testApplicationId "de.kochfreude.ocrharness.test"`, `namespace "de.kochfreude.app"`, Debug-Build und `androidx.test.runner.AndroidJUnitRunner` konfigurieren. Der Java-Test prüft beide IDs zur Laufzeit. Test nach `app/src/androidTest/java/de/kochfreude/app/OcrDeviceTest.java` kopieren. Nur die fünf PNG aus `tests/fixtures/scan/` unter `app/src/androidTest/assets/scan/` kopieren; Ground Truth bleibt auf dem Host. Test manifest darf keine produktive App als Target deklarieren.
3. Nach gesonderter Build-/Installationsfreigabe zunächst nur `./gradlew --offline :app:assembleDebug :app:assembleDebugAndroidTest` im Wegwerfprojekt. Build setzt lokal vorhandene SDKs und Dependencies voraus; bei Fehlen abbrechen, nichts automatisch herunterladen. Vor Installation mit `aapt dump badging` bzw. `apkanalyzer` und merged Manifest **beide IDs, targetPackage, Debug-Signatur und Permissions** prüfen. Sicherstellen, dass beide Paketnamen auf dem gewählten Testgerät noch frei sind; bei Belegung abbrechen und nicht installieren/deinstallieren. Ein anderes, eindeutig bestimmtes Testgerät niemals automatisch wählen.
4. Erst nach Freigabe und expliziter Geräteauswahl über `adb -s <SERIAL>` beide APKs installieren; den spezifischen Test ausführen: `adb -s <SERIAL> shell am instrument -w -e class de.kochfreude.app.OcrDeviceTest de.kochfreude.ocrharness.test/androidx.test.runner.AndroidJUnitRunner`. Vorher die Instrumentation-Zielzuordnung prüfen. Ein Fehlschlag oder Timeout ist ein Fehlschlag, kein leerer OCR-Text. Die App schreibt nur bei fünf erfolgreichen Antworten ihre Datei `ocr-results.json` in ihren privaten Speicher. Test vor jeder erneuten Ausführung nur nach frischer Installation auf einem geeigneten Wegwerfgerät starten; eine alte Ergebnisdatei darf nicht als neuer Lauf gelten.
5. Nach erfolgreichem Instrumentation-Ergebnis mit `adb -s <SERIAL> shell run-as de.kochfreude.ocrharness cat files/ocr-results.json > results.json` ins Wegwerfverzeichnis exportieren. Bei nicht unterstütztem `run-as` abbrechen, keine Rechte umgehen. `python3 tests/android-ocr-harness/evaluate.py <absoluter-pfad-zu-results.json>` im Repository aufrufen. Das Skript verlangt exakt die fünf erfolgreichen Pluginantworten mit Text, Dimensionen und Zeilen/Geometrie und vergleicht gegen `ground-truth.json`. Ergebnisse und Geräte-/Buildkontext getrennt als Testartefakt sichern, keine Nutzerdaten. Löschen/Deinstallation nur nach eigener Freigabe und ausschließlich für die beiden zuvor geprüften Test-IDs.

## Grenzen

- Der Test ruft die **reale `OcrPlugin.recognize`-Methode** und ML Kit auf, fängt aber `PluginCall`-Callbacks in einer Test-Unterklasse ab. Er testet weder Capacitor-Bridge/Registrierung, WebView, Kamerafluss, KI-Inferenz, App-Parser, Speichern noch den End-to-End-Ablauf der Produktiv-App.
- Reihenfolgesensitive CER/WER normalisieren Unicode zu NFC, Groß-/Kleinschreibung und Whitespace, aber nicht Interpunktion, Mengen oder Spalten. Insbesondere zweispaltige Lesereihenfolge kann Fehler erhöhen. Keine willkürliche Bestehensschwelle; Werte sind diagnostisch und können über 1 liegen. Einzelne Mengen, Bilddimensionen und Box-Positionen gesondert manuell gegen das Bild prüfen; das Skript prüft nur das grobe geometrische Schema.
- Nur fünf synthetische Vorlagen, keine reale Fotoqualität, Handschrift oder allgemeine Qualitätsaussage. Das Plugin nutzt einen Executor; die Instrumentation läuft isoliert und darf für jeden Testprozess nach dem Lauf beendet werden. Bei Timeout oder Abbruch niemals vorhandene Ergebnisdatei als frisch interpretieren.

## Host-Selbsttest ohne Gerät

`PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -s tests/android-ocr-harness -p 'test_*.py' -v`

Die Selbsttests verwenden ausschließlich künstlich aus der Ground Truth abgeleitete Daten; sie sind **kein OCR-Nachweis**.
