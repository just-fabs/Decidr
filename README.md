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

- In dieser Datei gilt die Ersatzschrift (`--font-sans` ohne Inter), es wird keine Schrift aus dem Netz geladen.
- Bäume werden im Browser des jeweiligen Rechners gespeichert (Auto-Save im lokalen Speicher dieses Browsers, getrennt je Browser und je Dateiort). Wer einen Baum mitnehmen oder weitergeben will, nutzt „Speichern“ und erhält eine `.decidr.json`-Datei; mit „Laden“ lässt sie sich in jeder Decidr-Kopie wieder öffnen.
- `npm run check:single` prüft, dass die Datei nichts aus dem Netz und keine zweite Datei lädt (läuft auch in der CI).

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
