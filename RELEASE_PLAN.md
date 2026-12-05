# Release Plan: Code-First Video-Pipeline

> Shorts komplett aus Code bauen. Die KI schneidet nicht, sie füllt nur ein Datenmodell aus.
> Interaktive Version als Level-Karte mit Minispielen: <https://vaspyyy.github.io/untenschiedener-name/>

Wenn du das direkt als pure Linux/KDE-Wayland-FOSS-Kiste aufziehst, fällt der ganze Cross-Platform-Ballast komplett weg: kein PowerShell-Gefrickel, kein komischer Mac-Workaround, einfach nativer PTY, PipeWire und Hardware-ffmpeg.

## Grund-Stack für alle Versionen

- **Lizenz & Renderer:** komplett FOSS (MIT/Apache-2.0), also **Motion Canvas**, **Revideo** oder direkt eine schlanke eigene **Vite + Headless Chromium + ffmpeg**-Pipeline statt Remotion, damit die kommerzielle Lizenzfalle gar nicht erst existiert.
- **Master-Clock:** immer audio-first (die Stimme gewinnt gegen die Musik).
- **Kernregel:** Die KI schneidet nie und erfindet keine Zahlen. Sie befüllt nur ein strikt typisiertes Schema gegen echte Messdaten.

## Übersicht

| Version | Name | Ziel in einem Satz |
| --- | --- | --- |
| v0.1 | Vertical Slice | Ein 10-Sekunden-Clip rendert komplett automatisch und framegenau durch. |
| v0.2 | Terminal-Engine & Data-Binding | Keine abgefilmten Terminals, keine halluzinierten Benchmarks. |
| v0.3 | Komponenten-Kit & eigene Stimme | Die volle visuelle Grammatik steht, TTS ist optional. |
| v0.4 | AI Director | Aus Roh-Input wird in einem Durchgang ein lauffähiges Storyboard. |
| v0.5 | Sounddesign & Broadcast-Mix | Der Schnitt knallt akustisch so trocken wie optisch. |
| v0.6 | Layout-QA-Gate | Null kaputte Frames, ohne Geld für Vision-Modelle. |
| v0.7 | Wayland GUI-Capture | Echte Browser- und Desktop-Demos, wo kein PTY existiert. |
| v1.0 | Unified CLI & FOSS Release | Ein reproduzierbares Open-Source-Tool für jeden unter Linux. |
| v1.1 | Rhythm & Taste Polish | Die letzten 10 % Feinschliff nach v1.0. |

---

## v0.1: Vertical Slice (eine Szene, end-to-end)

**Ziel:** Ein einzelner 10-Sekunden-Clip rendert komplett automatisch und framegenau durch, bevor irgendwas Großes gebaut wird.

- **Render-Core & Theme-Tokens:** Projekt-Skeleton mit strikten Design-Tokens (eigene Farben, Fonts, Logo-Slots als JSON/CSS), damit das Ding ein eigenes Branding hat und keinen anderen Kanal klont.
- **ElevenLabs Char-Alignment:** Anbindung an `/with-timestamps` inkl. Parser, der aus den Buchstaben-Timestamps saubere Wort- und Marker-Zeitpunkte baut.
- **Script-DSL (v1):** Parser für Inline-Marker (`{strike}`, `{pop}`, `{wipe}`) und **Spoken-vs-Display-Syntax** (`[7,9 GB|sieben Komma neun Gigabyte]`), damit Karaoke-Subs bei Zahlen und Einheiten nicht verrecken.
- **Minimal-Komponenten:** genau 3 Bausteine + `karaoke-subtitle-bar`.
- **Linux Hardware-Export:** deterministischer MP4-Render via `ffmpeg` (NVENC/VAAPI).

## v0.2: Native Terminal-Engine & echtes Data-Binding

**Ziel:** Keine abgefilmten Pixelbrei-Terminals und keine halluzinierten Benchmarks mehr.

- **Linux PTY-Recorder:** nativer CLI-Wrapper (`asciinema`-kompatibel oder eigener PTY-Logger), der Terminal-Sessions inkl. exakter Echtzeit-Timestamps mitschneidet.
- **Terminal-Player-Komponente:** rendert das PTY-Log direkt als knackscharfe UI-Komponente neu, inkl.
  - automatischer Idle-Kompression (lange Pausen im Log stauchen → `gerafft: 17 min`),
  - Live-Uhr direkt aus den Log-Timestamps,
  - pixelgenauer Zeilen- und Spalten-Markierung ohne OCR,
  - ehrlichem Badge (`echte Terminal-Ausgabe`).
- **Messdaten-Store (`$metrics`):** Parser für echte Tool- und Benchmark-Logs (z.B. `ollama --verbose`, `hyperfine`, JSON-Dumps). Das Storyboard-Schema erlaubt Zahlen nur noch als Referenz (`$metrics.duration_s`), niemals als Freitext.

## v0.3: Komplettes Komponenten-Kit & eigene Stimme

**Ziel:** Die volle visuelle Grammatik steht, und du bist nicht mal zwingend auf TTS angewiesen.

- **Vollständige UI-Library:** `pixel-wipe-transition`, `device-frame` & `window-frame`, `stacked-fact-cards` (inkl. Stempel-Overlays), `compare-strikethrough`, `metric-bar-chart`, `countup-timer`, `binary-cta-split`, `footnote-source`.
- **Own-Voice-Pipeline:** PipeWire-Aufnahme + **ElevenLabs Forced Alignment**, die deine echte Stimme exakt auf dieselbe Inline-Marker- und Spoken/Display-Timeline mappt wie TTS.

## v0.4: AI Director (Single-Pass-Compiler)

**Ziel:** Aus Roh-Input wird in einem Durchgang ein lauffähiges Storyboard.

- **Single-Pass-Generation:** Ein Frontier-LLM bekommt Thema, die geparste `$metrics`-Datei, den Terminal-Log-Index und das Komponenten-Schema und spuckt Skript + Inline-Marker + Szenen-Props in einem Rutsch aus (keine brüchigen Wort-Indizes, kein zweiter Rate-Durchlauf).
- **Harter Schema-Validator:** Zod/Pydantic-Gate, das jeden Output direkt abschmettert, sobald eine Zahl nicht aus `$metrics` kommt, ein Marker ins Leere zeigt oder eine Komponente kaputte Props hat, inkl. Auto-Retry mit konkretem Compiler-Error.

## v0.5: Prozedurales Sounddesign & Broadcast-Mix

**Ziel:** Der Schnitt knallt akustisch genauso trocken wie optisch, ohne manuelles Audio-Gefummel.

- **Komponenten-gebundene SFX:** Jede Komponente triggert ihr eigenes Sound-Event deterministisch beim Mounten oder Feuern (einmaliges SFX-Pack via ElevenLabs Sound Effects API oder eigene Samples).
- **Audio-Bus & Ducking:** durchgehendes Musikbett + automatisches Ducking per ffmpeg `sidechaincompress` (-3 bis -6 dB, sobald gesprochen wird).
- **Loudness-Ziel:** automatische Normalisierung auf etwa `-14 LUFS` (gängiger Richtwert für Shorts, Reels und TikTok).

## v0.6: Deterministisches Layout-QA-Gate

**Ziel:** Null kaputte Frames im finalen Video, ohne Geld auf Vision-Modelle zu verbrennen.

- **Headless DOM-Messung:** Vor dem finalen Render steppt der Headless-Browser durch alle kritischen Event-Frames und prüft per `getBoundingClientRect()` und `scrollWidth > clientWidth` auf Text-Overflow, kollidierende Boxen, abgeschnittene Karaoke-Zeilen oder überlappte Badges.
- **Auto-Fit & Hard-Fail:** Leichte Overflows werden deterministisch korrigiert (z.B. Font-Size-Clamp). Echte Layout-Kollisionen brechen den Build mit exakter Pixel-Diagnose ab und füttern den Fehler zurück an den Compiler.

## v0.7: KDE-Wayland GUI-Capture-Bridge

**Ziel:** Echte Browser- und Desktop-Demos (Downloads, Web-UIs) sauber einbinden, wo kein PTY existiert.

- **Native Wayland-Aufnahme:** Anbindung an `xdg-desktop-portal` + PipeWire für verlustarme Window- und Region-Captures direkt unter KDE Wayland, automatisch gelabelt als `echte Bildschirmaufnahme`.
- **GUI-Speed-Ramping & Region-Highlights:** Frame-Diffing für tote Ladezeiten in echten Video-Clips + simples Koordinaten-Mapping (optional mit leichtgewichtigem OCR, nur für diese Browser-Clips), um gelbe Highlight-Boxen und Zooms sauber draufzusetzen.

## v1.0: Unified CLI, Theme-Packs & Public FOSS Release

**Ziel:** Ein richtig geiles, reproduzierbares Open-Source-Tool, das jeder unter Linux direkt nutzen kann.

- **Einheitliche CLI:** `record` (PTY/Wayland + Metrics) → `compile` (LLM + Schema + Audio-Alignment) → `qa` (DOM-Check) → `render` (ffmpeg), dazu ein lokaler Live-Preview-Server im Browser.
- **Reproduzierbare Builds:** Lockfile-System für Audio-Timestamps, Logs, Assets und Seed. Gleicher Input liefert bit-identische Timelines, ohne ElevenLabs oder das LLM bei kleinen Optik-Tweaks neu bezahlen zu müssen.
- **Theme-Pack-System:** saubere Trennung von Engine und Kanal-Look (eigene Paletten, Typografie, SFX-Packs als austauschbare Ordner) + komplette Doku.

## v1.1: Rhythm & Taste Polish (Post-1.0-Endgame)

**Ziel:** Die letzten 10 % Feinschliff, die man für v1.0 bewusst draußen lässt.

- **Inter-Sentence Beat-Snapping:** Beat-Grid-Analyse für den Musiktrack (`librosa` o.ä.), die **ausschließlich die Stille zwischen zwei Sätzen** minimal auf den Takt zieht, damit neue Szenen und Pixel-Wipes auf der 1 knallen. Innerhalb eines Satzes diktiert immer das gesprochene Wort den Takt.
- **Optionaler VLM-Taste-Check:** Nach dem Pixel-QA geht optional ein Keyframe-Strip an ein multimodales Modell, aber strikt nur für redaktionelle Geschmacksfragen (Hook-Klarheit, visuelles Pacing, Eintönigkeit), nicht für Pixel-Messung.
