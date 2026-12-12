# Decidr - Decision Tree Visualizer

A visual tool for mapping out decision paths and making complex choices transparent through structured reasoning.

## Features

- **Interactive Decision Trees**: Create horizontal decision trees with questions (nodes) and choices (edges)
- **Rich Node Data**: Each decision point includes fields for Question, Remark, Pro, and Contra
- **Edge Reasoning**: Document why each path was chosen with labels and reasoning text
- **Three View Modes**:
  - **Simpel** (Simple): Only questions and edge labels - compact overview
  - **Normal**: Questions, remarks, and edge reasoning
  - **Detailliert** (Detailed): Full view with all pro/contra arguments
- **Auto-Layout**: Automatic horizontal tree layout using Dagre
- **Save/Load**: Export and import as `.decidr.json` files
- **Auto-Save**: Automatic backup to localStorage
- **Zoom & Pan**: Navigate large trees with zoom, pan, and minimap

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

Other commands:

```bash
npm run lint   # ESLint
npm test       # unit tests (Vitest)
npm run build  # type check + production build
```

## Usage

1. Click the **+** button on any node to add a child decision
2. Click on a **node** to edit its question, remark, pro, and contra fields
3. Click on an **edge** (connection line) to edit the decision label and reasoning
4. Use the **view mode toggle** to switch between simple, normal, and detailed views
5. **Save** your tree as a JSON file, **Load** previously saved trees

### Simpel 
<img width="2514" height="1300" alt="image" src="https://github.com/user-attachments/assets/455c3693-4d91-493a-9b16-b59b54fcff2b" />


### Normal
<img width="2512" height="1292" alt="image" src="https://github.com/user-attachments/assets/10de5660-3c74-49cd-95fb-398975bb846b" />


### New (with values and colored paths)

<img width="2512" height="1302" alt="image" src="https://github.com/user-attachments/assets/e8db6deb-e859-4e75-b23e-88d0145681ab" />




## Als einzelne Datei weitergeben

```bash
npm run build:single
```

Das erzeugt genau eine Datei: `dist-single/decidr.html` (ca. 0,5 MB). Sie enthält die ganze App, braucht kein Netz und keinen Server: Datei weitergeben, am eigenen Rechner per Doppelklick im Browser öffnen. Der normale Bau (`npm run build`, `dist/`) bleibt unverändert.

- **Schrift:** Inter wird genutzt, wenn sie auf dem Rechner installiert ist, sonst die Ersatzschrift des Systems. Es wird nie eine Schrift aus dem Netz geladen.
- **Wo der Baum liegt (wichtig beim Weitergeben):** Der Auto-Save liegt im Speicher des Browsers, nicht in der Datei. Die Datei selbst enthält keine Bäume, auch nicht die des Absenders. Wird `decidr.html` lokal geöffnet (`file://`), teilen sich in Chrome/Edge (Chromium, so geprüft) alle lokal geöffneten HTML-Dateien desselben Browsers diesen Speicher. Das heißt: Jede Kopie von `decidr.html`, auch in einem anderen Ordner oder unter anderem Namen, zeigt denselben einen Baum. Jede andere lokal geöffnete HTML-Datei (z. B. ein HTML-Anhang aus einer Mail) könnte den Baum lesen oder überschreiben. Wer die Browserdaten löscht, löscht auch den Baum. Firefox und Safari sind dazu nicht geprüft. **Wichtige Bäume deshalb mit „Speichern“ als `.decidr.json`-Datei sichern**; mit „Laden“ lässt er sich in jeder Decidr-Kopie wieder öffnen.
- **Keine Verbindung ins Netz:** Die Datei trägt eine Content-Security-Policy (`<meta http-equiv="Content-Security-Policy">`). Sie verhindert, dass die Datei etwas aus dem Netz nachlädt oder Daten dorthin sendet: Skripte, Stile, Bilder, Schriften, Frames, Formulare und Abrufe aus dem Skript (`fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`) sind gesperrt; erlaubt sind nur das eingebettete Skript und CSS (per Hash) sowie `data:` für das Symbol. Sie verhindert **nicht**, dass eine Seite den Browser auf eine andere Adresse schickt (Link, Weiterleitung, neues Fenster): so etwas kann eine CSP nicht sperren. Die App selbst enthält keinen solchen Sprung; das prüft `check:single` (jede Adresse in der Datei steht auf einer Positivliste). Belegt mit einem Browserlauf (Chromium): 15 von 15 Lade- und Sendewegen blockiert, 4 von 4 Seitenwechseln nicht.
- **Lizenzen:** Am Dateiende steht als HTML-Kommentar der Urheber- und Lizenztext aller eingebauten Pakete (MIT, ISC, BSD-3-Clause), auch der vorgebündelten (`@dagrejs/graphlib` steckt in dagre) und des per CSS enthaltenen `tailwindcss`; er wird beim Bau aus den `LICENSE`-Dateien erzeugt, `check:single` prüft, dass beide dabei sind.
- `npm run check:single` prüft nach dem Bau **statisch das Markup und die Datei**: genau eine Datei, keine Verweise auf Netz oder zweite Dateien (src/href/url/@import, auch ohne Anführungszeichen, kein `meta refresh`), jede Web-Adresse in der Datei steht auf einer kurzen Positivliste (geparst verglichen: Host exakt, kein bloßer Textanfang), die CSP-Zeile ist da und passt zum eingebetteten Skript/CSS, die Lizenzhinweise sind da. Außerdem läuft eine Gegenprobe mit absichtlich kaputten Kopien; sie prüft je Fall auch den erwarteten Grund der Ablehnung. **Nicht** geprüft wird dort, ob Skripte ins Netz greifen: Das verhindert die CSP im Browser, nicht dieses Skript (es sucht nur zusätzlich nach Mustern wie `fetch(`). Läuft auch in der CI.

## Tech Stack

- React 19 + TypeScript + Vite
- React Flow (@xyflow/react) - Interactive graph visualization
- Zustand - State management
- Dagre - Automatic graph layout
- Tailwind CSS v4 - Styling
- Lucide React - Icons

## File Format

Trees are saved as `.decidr.json` files:

```json
{
  "version": 1,
  "title": "My Decision",
  "createdAt": "2026-02-16T...",
  "updatedAt": "2026-02-16T...",
  "nodes": [...],
  "edges": [...]
}
```
