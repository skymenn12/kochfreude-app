# Responsive-Vergleich: Rezeptliste

Alle Bilder zeigen die Rezeptliste mit Beispielrezepten, keine echten Nutzerdaten. Maße sind Screenshot- und Browser-Viewport-Maße in CSS-Pixeln (Geräteskalierung 1 für die neu aufgenommenen Bilder).

| Gerät | Vorher | Nachher | Viewport |
|---|---|---|---|
| Smartphone | `smartphone-vorher-360x800.png` | `smartphone-nachher-360x800.png` | 360 × 800 |
| Tablet, quer | `tablet-vorher-1024x768.png` | `tablet-nachher-1024x768.png` | 1024 × 768 |

Das Smartphone-Vorherbild wurde unverändert aus `/home/sky/.hermes/cache/scratch/kochfreude-responsive/before-360.png` übernommen; dessen genauer Erstellungsstand und Browser-Einstellungen sind nicht unabhängig belegt. Darauf ist die Suchleiste rechts abgeschnitten. Im aktuellen Bild stehen Suche, Auswahl und Einstellungen untereinander und sind sichtbar. Das Vorherbild zeigt keine sichtbare vertikale Scrollleiste; die Aufnahmen sind deshalb kein streng kontrollierter Pixelvergleich.

Das Tablet-Vorherbild entstand aus dem per `git archive 245bef7 src` isoliert ausgecheckten Stand; das Nachherbild aus einer Scratch-Kopie des aktuellen `src/`. Beide wurden über denselben lokalen HTTP-Testserver und Browser aufgenommen, ohne echte Nutzerdaten. Die vier Beispielrezepte stammen aus der Anwendung. Die Tablet-Bilder der Rezeptliste sind byte-identisch: Für diese Ansicht und diesen Viewport ist keine sichtbare Änderung belegt. Dies ist keine Aussage über andere Ansichten oder Viewports.

SHA-256:

```text
c8efe20630a96321f15615242eec504a2299cfbc72ac638e825dd868e03736ff  smartphone-vorher-360x800.png
4d47fd223927e6bee598393c26a046d4d15b5f7c39fe0f9cde821b74eeddc790  smartphone-nachher-360x800.png
f1d8589fad456d875b416c6f7d69fca2dd17b3e03721f5e6e4970a2e00b64620  tablet-vorher-1024x768.png
f1d8589fad456d875b416c6f7d69fca2dd17b3e03721f5e6e4970a2e00b64620  tablet-nachher-1024x768.png
```
