<p align="center">
  <img src="build/icon.png" width="112" alt="Prolog Studio">
</p>

<h1 align="center">Prolog Studio</h1>

<p align="center">
  <a href="README.md">English</a> ·
  <a href="README.fa.md">فارسی</a> ·
  <a href="README.tr.md">Türkçe</a> ·
  <a href="README.az.md">Azərbaycanca</a> ·
  <a href="README.ar.md">العربية</a> ·
  <b>Deutsch</b>
</p>

<p align="center">
  Eine kleine Entwicklungsumgebung im Stil von VS Code für <a href="https://www.swi-prolog.org/">SWI-Prolog</a> unter macOS.
</p>

<p align="center">
  <a href="https://github.com/erkinazizi/PrologIDE/releases/latest"><b>⬇ Für Mac herunterladen</b></a>
  &nbsp;·&nbsp; Apple Silicon &amp; Intel &nbsp;·&nbsp; macOS 12 oder neuer
</p>

<p align="center">
  <img src="docs/screenshot.png" alt="Prolog Studio" width="900">
</p>

---

## Funktionen

- **Prolog-Editor** auf Basis von Monaco (dem Editor in VS Code): Syntaxhervorhebung, Klammerpaare, Tabs, dunkles und helles Design
- **Eingebaute Prolog-Konsole**: Datei mit ⌘R laden, Anfragen eingeben und mit `;` wie im echten Prolog durch die Antworten gehen; `read/1` funktioniert ebenfalls
- **Fehler schon beim Tippen**: Syntaxfehler und Variablen, die nur einmal vorkommen, werden sofort unterstrichen; Ladefehler erscheinen in der Konsole mit anklickbaren `Datei:Zeile`-Links
- **Autovervollständigung und Doku**: eigene Prädikate und die eingebauten Prädikate von SWI-Prolog, mit Signatur und kurzer Erklärung beim Darüberfahren
- **Explorer und Gliederung**: Ordner öffnen, zu jedem Prädikat springen, mit ⌘-Klick zur Definition
- **Sicheres Stoppen**: ⌘. beendet eine Endlosschleife, startet Prolog neu und lädt deine Datei wieder
- **Einrichtungsbildschirm**: Ist SWI-Prolog noch nicht installiert, zeigt die App, wie du es bekommst

## Installation

1. Lade **Prolog-Studio-0.1.0-mac.dmg** aus dem [neuesten Release](https://github.com/erkinazizi/PrologIDE/releases/latest) herunter.
2. Öffne die Datei und ziehe **Prolog Studio** in den Ordner **Programme** (Applications).
3. **Erster Start:** Diese Version ist noch nicht von Apple beglaubigt (notarisiert), deshalb blockiert macOS sie beim ersten Mal.
   Öffne **Systemeinstellungen ▸ Datenschutz & Sicherheit**, scrolle nach unten und klicke auf **Dennoch öffnen**.
   <details><summary>Oder im Terminal</summary>

   ```bash
   xattr -dr com.apple.quarantine "/Applications/Prolog Studio.app"
   ```
   </details>
4. Installiere **SWI-Prolog** (kostenlos), falls noch nicht vorhanden: von [swi-prolog.org](https://www.swi-prolog.org/download/stable) herunterladen oder ausführen:
   ```bash
   brew install swi-prolog
   ```
   Prolog Studio findet es automatisch. Falls nicht, nutze **Run ▸ Choose swipl Executable…**

## Erste Schritte

1. Klicke im Startbildschirm auf **Open Example** oder öffne deine eigene `.pl`-Datei.
2. Drücke **⌘R**, um sie zu laden.
3. Gib in der Konsole eine Anfrage ein, zum Beispiel `parent(ali, X).`, und drücke **Enter**.

| Taste | Funktion |
|---|---|
| ⌘R | Aktuelle Datei speichern und laden (consult) |
| Enter (Konsole) | Anfrage ausführen |
| `;` / `.` (leere Konsole) | Nächste Antwort / beenden |
| ⌘. | Laufende Anfrage stoppen |
| ⌘Enter (Editor) | Markierten Text oder aktuelle Zeile als Anfrage ausführen |
| ⌘/ | `%`-Kommentar umschalten |
| ⇧⌥F | Datei aufräumen (formatieren) |
| ⌘J / ⌘B | Konsole / Seitenleiste ein- und ausblenden |
| ⌘-Klick | Zur Definition eines Prädikats springen |
| ↑ / ↓ (Konsole) | Verlauf der Anfragen |

Während eine Anfrage läuft, wechselt die Eingabeaufforderung zu `|:`. Alles, was du dort eintippst, geht an `read/1` in deinem Programm.

## Für Entwickler

Wie man den Quellcode startet, das Installationspaket baut und wie das Projekt aufgebaut ist, steht in der [englischen README](README.md#development).

## Lizenz

[MIT](LICENSE) © 2026 Erkin Azizi
