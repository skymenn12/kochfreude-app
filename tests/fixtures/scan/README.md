# Synthetische Scan-Testdaten

Fünf künstlich erzeugte PNG-Bilder (1400 × 900 Pixel), ohne personenbezogene Daten:

- `gerade.png`: gerade ausgerichteter Rezepttext.
- `schraeg.png`: um 7° gedrehter Rezepttext.
- `schatten.png`: diagonaler halbtransparenter Schatten über Teilen des Textes.
- `zweispaltig.png`: zwei Spalten; die Referenz liest erst die linke, dann die rechte Spalte.
- `mengen.png`: Bruch, Dezimalzahl, Maßeinheiten und Mengenangaben.

`ground-truth.json` enthält den bei der Bilderzeugung vorgegebenen Text pro Bild, sowohl nach Spalten als auch als vollständigen Text mit Zeilenumbrüchen. Es handelt sich **nicht** um OCR-Ausgaben. Zeilenumbrüche und Lesereihenfolge können bei OCR abweichen; ein Vergleich sollte dies explizit berücksichtigen. Die Referenz beschreibt nur den Bildtext, nicht die erwartete strukturierte Rezeptinterpretation.

Reproduzierbare Erzeugung: `python3 tests/fixtures/scan/generate.py` vom Projektwurzelverzeichnis; benötigt Pillow und `/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf`. Der Generator überschreibt die fünf PNGs und die Referenzdatei im eigenen Verzeichnis.

## Ausführbarkeitsprüfung am 23. Dezember 2026

`command -v adb emulator tesseract java` fand keines dieser Programme im PATH; die üblichen SDK-Verzeichnisse `$HOME/Android/Sdk`, `/opt/android-sdk` und `/usr/local/android-sdk` waren nicht vorhanden. Auch die Python-Pakete `pytesseract`, `easyocr` und `paddleocr` wurden über `python3 -m pip show` nicht gefunden. Das Projekt verwendet im Android-Plugin ML Kit; ein ausführbarer Android-Emulator oder ein erreichbares Gerät konnte ohne `adb` hier nicht festgestellt werden. `/dev/kvm` ist vorhanden, beweist aber keine Android-Ausführbarkeit.

**Es wurde kein OCR-Lauf und kein tatsächlicher App-Scan durchgeführt.** Insbesondere sind keine Erkennungsqualität, Mengenextraktion, native Integration oder Bildaufnahme validiert. Eine alternative OCR wäre nicht mit dem nativen App-Scan gleichzusetzen. Die Bilder sind digitale, kontrastreiche Simulationen und decken reale Kamerafotos, Perspektive, Unschärfe und Handschrift nicht ab.
