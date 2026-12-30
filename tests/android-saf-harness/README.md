# Isolierter SAF-Dialog-Test

Debug-Test-App `de.kochfreude.saftest`, Android 7+ (API 24). Sie verwendet eine eigene App-Sandbox, kein Produktiv-Backup und kein INTERNET-Permission. Sie hat einen Launcher-Eintrag, damit die manuelle Testoberfläche ohne ADB zugänglich ist. Sie darf nur nach separater ausdrücklicher Geräte-/Installationsfreigabe installiert werden. `allowBackup=false`; Debug-APK nicht veröffentlichen. Die per SAF gewählte Zieldatei liegt außerhalb der Sandbox: nur neuen Testdateinamen/-ordner wählen, niemals bestehende Daten überschreiben. Android-Provider können Netzziele anbieten; diese App fordert keine Internetberechtigung an, aber ein externer Provider kann eigene Netzwerkfunktionen verwenden.

## Offline bauen (dieser Host)

Nur Generator, Testdateien und APK gehören hierher; das erzeugte Android-Projekt und der Gradle-Cache liegen im Scratch. Der Generator kopiert den **aktuellen** `BackupExportPlugin.java` unverändert; zur Sicherheit dessen Hash mit dem erzeugten vergleichen. Voraussetzungen: vorhandenes `node_modules`, Android SDK/JDK und Gradle-Abhängigkeiten im Cache. Ein leerer Cache ist nicht offline-fähig. Scratch kann automatisch gelöscht werden; Debug-Signaturschlüssel dann ebenfalls, wodurch ein Neubau ein bereits installiertes Testpaket nicht aktualisieren kann.

```sh
cd /home/sky/.projekte/00_Eingang/kochfreude-app
export TMPDIR=/home/sky/.hermes/cache/scratch
mkdir -p "$TMPDIR/saf-gradle-home"
cp -a --reflink=auto "$HOME/.gradle/caches" "$TMPDIR/saf-gradle-home/"
cp -a --reflink=auto "$HOME/.gradle/wrapper" "$TMPDIR/saf-gradle-home/"
export JAVA_HOME="$HOME/android-sdk/jdk" ANDROID_HOME="$HOME/android-sdk" ANDROID_SDK_ROOT="$HOME/android-sdk"
export GRADLE_USER_HOME="$TMPDIR/saf-gradle-home" ANDROID_USER_HOME="$TMPDIR/saf-android-home"
export JAVA_TOOL_OPTIONS="-Duser.home=$TMPDIR/saf-home"
export PATH="$JAVA_HOME/bin:$PATH"
node tests/android-saf-harness/test-harness.js
python3 tests/android-saf-harness/create-project.py
(cd "$TMPDIR/kochfreude-saf-harness-build" && ./gradlew --offline --no-daemon assembleDebug)
APK="$TMPDIR/kochfreude-saf-harness-build/app/build/outputs/apk/debug/app-debug.apk"
cmp android/app/src/main/java/de/kochfreude/app/BackupExportPlugin.java "$TMPDIR/kochfreude-saf-harness-build/app/src/main/java/de/kochfreude/app/BackupExportPlugin.java"
"$ANDROID_HOME/build-tools/34.0.0/aapt" dump badging "$APK"
"$ANDROID_HOME/build-tools/34.0.0/aapt" dump permissions "$APK"
"$ANDROID_HOME/build-tools/34.0.0/apksigner" verify --verbose --print-certs "$APK"
sha256sum "$APK"
```

Das aktualisierte Artefakt ist `artifacts/saftest-debug.apk` (SHA-256 `44ae374c0ba84fc2fc9b30825e970179962a6cd46b1f9f1df1ee69067146f538`). Es enthält das neu kompilierte Plugin mit `readLength` (Integer/Long). Der Zertifikat-SHA-256 `d72cbaffc877b77fa89c41bdca4d829d588673aecf605641fac6b086db2caa1c` stimmt mit der vorhandenen Scratch-Vergleichsdatei `saftest-installed.apk` überein; eine Geräteinstallation wurde nicht überprüft. Ein eigener Neubau kann wegen anderem Debug-Key anderen Hash haben. Das gepackte Manifest enthält neben der eigenen signaturgeschützten AndroidX-Receiver-Permission keine INTERNET-Permission. Keine Produktionsdateien werden für Build-Ausgaben verwendet.

## Gemeldeter negativer Gerätetest und offene Testlücke

**Status: FAIL auf Android (Nutzerbericht), trotz Node-Mock-PASS.** Die reale synthetische Test-App meldete `Sicherungsdaten fehlen oder Export läuft bereits.`, bevor der SAF-Dateiauswahldialog erschien. Ein erfolgreicher Geräte-Export oder -Abbruch ist damit nicht belegt. Gerät, Android-Version, APK-Hash und genauer Testzeitpunkt wurden für diesen Bericht nicht übermittelt; sie dürfen nicht erfunden werden. In dieser Untersuchung wurde kein Gerät verwendet und der Fehler nicht erneut nativ ausgeführt.

Die Abweichung ist erklärbar, aber die konkrete Ursache ist **noch nicht nativ bestätigt**: `harness.js` sendet `length: bytes.length` (hier 156081) an `save`; das frühere Plugin las `call.getLong("length")` und wies bei `null` mit genau dieser Sammelmeldung vor dem Picker zurück. Im installierten Capacitor-Quelltext akzeptiert `PluginCall.getLong` nur ein `Long`-Objekt, kein `Integer`. Falls die Bridge den kleinen JSON-Integer als `Integer` bereitstellt, wurde `length` also `null`. Die gleiche Abfrage stand auch im Activity-Callback. Das neu gebaute Plugin liest nun Integer oder Long; die Wirkung auf Android ist noch nicht geprüft. Allerdings umfasst die Fehlermeldung weitere Bedingungen (u. a. Token, aktiver Export, Dateiname, Hash, Staging-Datei); sie allein beweist keinen Integer/Long-Mismatch. Die UI meldet bereits unmittelbar **vor** `plugin.save` „Dateidialog geöffnet“: Dieser Text belegt nicht, dass tatsächlich ein Picker gestartet wurde.

Der hier erneut ausgeführte Befehl `node tests/android-saf-harness/test-harness.js` meldet für 156081 Bytes und vier Chunks sowohl Abbrechen als auch Speichern als PASS sowie Fehler-Cleanup als PASS. Das sind ausschließlich vom JavaScript-Mock vorgegebene Plugin-Antworten: `save` verifiziert JS-Daten und liefert den simulierten Status direkt zurück. Weder Java-Plugin, JSON-Typumwandlung der Capacitor-Bridge, echte `PluginCall`-Objekte noch Android-Intent/Provider werden aufgerufen. Ein grüner Node-Test widerspricht daher dem gemeldeten Android-Fehler nicht.

### Konzept für einen nativen Regressionstest (noch nicht implementiert)

- Isoliertes Instrumentation-/UI-Testprojekt mit derselben Capacitor-Version und dem unveränderten echten Plugin verwenden. Die Test-WebView muss `begin`, alle `append`-Aufrufe und `save` über die **echte JS-Capacitor-Bridge** ausführen; `save` oder `PluginCall` nicht durch einen JS-Mock ersetzen. Dieselbe synthetische Payload und numerisches `length: 156081` wie in `harness.js` nutzen. Nur temporäre Testdaten, keine privaten Backups.
- Nach erfolgreichem `begin` und allen vier `append`-Aufrufen `save` aufrufen und mit Instrumentation den tatsächlich gestarteten `ACTION_CREATE_DOCUMENT`-Intent samt MIME-Typ und Dateiname erfassen. Assertion: gültige Eingabe darf nicht mit obiger Sammelmeldung abgewiesen werden, sondern muss den Picker-Intent erreichen. Vor einem Fix muss dieser Test auf dem betroffenen Stand reproduzierbar **rot** werden; nach einem Fix grün. Ein nicht gestarteter Intent muss mit Timeout eindeutig fehlschlagen, nicht als Abbruch gelten. Testlauf und Android-/APK-/Capacitor-Version dokumentieren.
- Als Diagnose zusätzlich an der realen Bridge-Grenze im Test-Build den Laufzeittyp von `length` sowie Ergebnis von `getLong` erfassen, ohne Token oder Nutzdaten zu protokollieren. So lässt sich `Integer` → `null` bestätigen oder widerlegen; falls widerlegt, die übrigen Guard-Bedingungen einzeln prüfen. Eine reine Java-Konstruktion eines `PluginCall` kann diese Typumwandlung nicht allein beweisen.
- Getrennte End-to-End-Fälle: Picker abbrechen → `cancelled`; auf einem kontrollierten lokalen Test-DocumentProvider in eine neue Datei speichern → `saved`, danach unabhängig Bytes/JSON/Hash vergleichen; vor und nach jedem Fall isolierten Testzustand sicherstellen. Activity-Neuerstellung und Prozessabbruch/Recovery separat testen. Intent-Interception allein beweist weder Provider-Schreiben noch Lifecycle-Verhalten. Nur mit ausdrücklicher Geräte-/Installationsfreigabe ausführen; ohne Gerät ist das Konzept nicht verifiziert.

## Manueller Test – nur nach separater Freigabe

1. APK installieren und `SAF Test (synthetisch)` starten. Erst auf „Abbrechen testen“, im echten Systemdialog zurückgehen. Erwartung: `PASS: Abbrechen zurückgemeldet.`
2. Auf „Speichern testen“, im Systemdialog einen neuen, sicheren Testordner und eine neue Datei wählen. Erwartung: `PASS: gespeichert`; `bytegenau bestätigt` heißt, dass der Plugin-eigene Rücklesevergleich gelang. Kann der Provider nicht zurücklesen, weist das aktuelle Plugin den Export als Fehler zurück; `nicht verfügbar` wäre kein Rücklesebeweis.
3. Testdatei unabhängig prüfen: gültiges JSON, `synthetic:true`, `end:SAF-TEST-ENDE`, 156081 UTF-8-Bytes und Inhalt gemäß `payload()` in `harness.js`. Testdatei anschließend nur nach entsprechender Freigabe entfernen.

Die Node-Tests simulieren Plugin-Antworten und prüfen vier Chunks, Daten, Abbrechen/Speichern und Fehler-Cleanup der JS-Seite. Sie beweisen weder tatsächliches SAF-Verhalten noch Activity-Lifecycle, Provider-Verhalten oder Installation. In dieser Untersuchung fand kein eigener Gerätetest statt; der oben dokumentierte negative Gerätebefund stammt aus dem Nutzerbericht. Falls nach Prozessabbruch ein Marker bleibt, ist die Plugin-Recovery nicht in der Test-UI implementiert; App-Daten nur mit ausdrücklicher Freigabe zurücksetzen oder App neu installieren.
