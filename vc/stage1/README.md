# Stufe 1: VC-Overlay auf MU1329

Der Test prüft auf **MHI2Q_ER_AUG22_P5092 (MU1329)**, ob ein eigenes
durchsichtiges Fenster über der Audi-Karte erscheint. Er startet von Hand
über M.I.B. und verwendet ausschließlich simulierte Anzeigeinhalte.
Die Anleitung für den Test im Auto liegt in [ANLEITUNG.txt](ANLEITUNG.txt).

Der Launcher protokolliert `gs`, `gd` und `gc`. Er akzeptiert nur LVDS2 mit
1440 × 542 und der aktiven Serienbelegung `72 = 33` oder
`74 = 20 102 101 33`. Fenster 96 muss frei sein. Eine vorhandene CarPlay-Mod
und ihre Fenster 97 bis 99 sind zulässig. Keine CarPlay-Datei wird geändert.

Der Renderer fordert eine EGL-Konfiguration mit acht Alpha-Bits an.
MU1329 liefert bei `display_init` und `display_create_window` 1 bei Erfolg.
Beide Ausgaben von `display_create_window` sind derselbe QNX-Screen-Handle.
Der Renderer setzt Eigenschaft 17 auf 2 (Source Over) und protokolliert den
Rückgabewert. Die drei Felder vergleichen deckende Pixel, 50 % Alpha mit
Vormultiplikation und 50 % Alpha ohne Vormultiplikation. Die Testskala endet
bei 5000 U/min, der rote Bereich beginnt im Beispiel bei 4200 U/min.
Beides sind Beispielwerte für den Standtest.

- Phase A: `dc` setzt Fenster 96 direkt vor die Audi-Karte. Es folgt kein
  Context-Wechsel.
- Phase B: `sc 4 <ctx>` wählt denselben Context erneut an.
- Jede Phase bleibt etwa 15 Sekunden sichtbar. Die Beschriftung wird erst nach
  dem jeweiligen Befehl ausgegeben. Der Launcher protokolliert `gs` und versucht
  je ein Bildschirmfoto nach der Bestätigung des beschrifteten Frames.
- Der Launcher stellt beim Ende die ursprüngliche Context-Liste wieder her.
  Nach Phase B wiederholt er `sc` nur, wenn LVDS2 noch im selben Context ist.
  Er protokolliert danach `gs` und beendet erst dann den Renderer. Auch wenn
  der Launcher fehlt, endet der Renderer spätestens nach 60 Sekunden.
  Ein SIGKILL gegen den Launcher selbst lässt dessen Aufräumroutine ausfallen.
  Bei einer fehlenden Karte das MMI normal neu starten.

Die Standardauswahl im ZIP ist `overlay`. Die Datei `mod/a4vc/MODE` akzeptiert
weiterhin `audi` (nur Diagnose), `pattern` (Ausrichtung und Bewegung) und
`performance` (bisherige Ansicht mit simulierten Werten).
Kein Autostart, keine Installation und kein Aufruf von `setUpdateRate`.

## Temporäre Dateien auf dem MMI

Das Protokoll auf der SD-Karte entsteht vor dem ersten `mkdir`. Der
Arbeitsordner liegt unter `/ramdisk/a4-vc-probe`, damit Verzeichnisse und
das Umbenennen der Phasendatei funktionieren. QNX hängt `/tmp` auf
`/dev/shmem` ein. Dort liegt nur die einzelne ausführbare Testdatei
`/tmp/a4-vc-renderer`. Der Launcher räumt nur seinen selbst angelegten
Ordner und seine reservierte Programmdatei auf. Die Diagnose im Modus
`audi` schreibt direkt auf die SD-Karte.

## Startdiagnose

Der Launcher setzt `GRAPHICS_ROOT=/proc/boot` und stellt `/proc/boot`
im Bibliothekssuchpfad voran. Das SD-Protokoll enthält die Suchpfade,
den Exit-Code des Renderers und dessen sofort ausgegebene Startschritte.
Ist `cksum` verfügbar, muss der MU1329-Fingerabdruck exakt stimmen.
Fehlt der Befehl, prüft das Skript nur die Dateigröße von 11112 Bytes
und protokolliert diese Einschränkung.

## Build und Prüfung

```sh
QNX_HEADERS=/pfad/zum/qnx6/usr/include sh vc/stage1/build.sh /tmp/vc-probe
python3 vc/stage1/check-exports.py /tmp/vc-probe /pfad/zum/mmi-emulator/fw
python3 vc/stage1/test-launcher.py
python3 vc/stage1/preview-overlay.py /tmp/VC-Overlay-Vorschau.png
sh vc/stage1/package.sh /tmp/vc-probe "$PWD/VC-Overlay-Test-MU1329.zip"
```

Der Build nutzt das lokale Docker-Image `qnx-sdp-local`. Für die Erzeugung
der Glyphen ist Pillow nötig. Mit `VC_PYTHON` lässt sich die Python-Umgebung
angeben. GNU ld aus dem SDK meldet beim Linken das unbekannte EABI-Attribut 34.
Die dynamischen ARM-Importe sind gegen MU1329 geprüft. Ob Transparenz,
Context-Wechsel und Wiederherstellung am echten VC wie erwartet funktionieren,
bleibt der Test im Auto.
