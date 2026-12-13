# Decidr - Decision Tree Visualizer

A visual tool for mapping out a decision as a tree of questions and options, weighing the arguments for and against each option, and seeing at a glance which option is ahead.

> **Note:** the user interface is currently in German. Button labels are quoted below as they appear in the app.

![Decidr on a desktop screen: the tree "Wo soll Decidr laufen?" with three options; the header bar shows undo, redo and help, and a new option is open in the side panel on the right](.github/readme/desktop.png)

<p align="center">
  <img src=".github/readme/mobile.png" alt="Decidr on a phone: the header bar with undo, redo and help; the sheet for the option &quot;Nur im Heimnetz&quot; is open from the bottom, showing the argument is open from the bottom"quot;Kostet nichtsis open from the bottom"quot; with its weight switch is open from the bottom"quot;leicht / mittel / starkis open from the bottom"quot;" width="320">
</p>

## Features

- **Decision tree**: a question has options, and an option can lead to a follow-up question. The tree grows from left to right and is laid out automatically (Dagre).
- **Easy building**:
  - **"+ Option hinzufügen"** on a question adds an option and opens it for editing.
  - **"+ Folgefrage"** on an option (or in its panel) adds a follow-up question only when you want one.
  - A question has a text, a remark ("Bemerkung") and a colour.
  - "Frage löschen" and "Option löschen" in the side panel (or the Delete / Backspace key, when no text field has the focus) remove a question or option without asking. A message at the bottom says what was removed and offers "Rückgängig". The first question cannot be deleted.

    <img src=".github/readme/undo.png" alt="Decidr after deleting the option &quot;Eigener Server&quot;: a message at the bottom says so and offers &quot;Rückgängig&quot;; &quot;Rückgängig&quot; in the header bar is active" width="720">

- **Undo / redo**: "Rückgängig" and "Wiederholen" in the header bar, or Ctrl+Z and Ctrl+Y (Ctrl+Shift+Z also redoes; Cmd on a Mac). The last 50 steps are kept until the page is reloaded. Deleting, "Neu" and "Laden" are steps too: none of them asks first, and you can take each one back. Below 1440 px wide, the two buttons show only their icon (name and tooltip stay).
- **Introduction and help**: on the very first start, an example tree ("Beispiel: Sommerurlaub") is loaded and a short tour ("Rundgang") walks through it; it can be skipped. "Hilfe" (the question-mark button in the header bar) explains the main functions, including "Rückgängig", and starts the tour again. The tour then runs on the example, and your own tree, its undo history and the auto-save stay as they were.

    <img src=".github/readme/tour.png" alt="Decidr on first start: the example tree &quot;Beispiel: Sommerurlaub&quot; with the tour on step 2 of 10; the question is highlighted and a card explains it" width="720">

    <img src=".github/readme/help.png" alt="The Hilfe window over the tree, from the top: a short introduction, a button to start the tour, and the first sections (Frage, Optionen, Argumente und Gewicht)" width="720">

- **Arguments and weights**: every option has "Dafür" (for) and "Dagegen" (against) arguments. Each argument has a weight, set with a three-way switch: **leicht / mittel / stark** (light / medium / strong, stored as 1, 2, 3).
- **Rating per option**: sum of the weights for minus sum of the weights against, shown on the option in the tree (for example "+2").
- **Evaluation at a glance** ("Auswertung"): pick a question and get a ranking of its options, a one-sentence result (who is ahead and by how many points, and whether it is close or clear), bars for the arguments for and against, and a mark on the leading option in the tree. An option counts once it has at least one argument. "Im Baum zeigen" jumps to the leading option in the tree.
- **Three views** ("Kurz / Normal / Alles"): from compact (questions and option names; a "?" next to a question or option opens its remark or reasoning) through normal (adds remarks and ratings) to everything (all arguments on the options).
- **Colour for questions**: four colours (grey, light grey, green, yellow). A colour applies to the question and everything behind it.
- **First start**: an empty tree asks **"Worum geht es?"** (what is this about?). Your answer becomes the first question.
- **On a phone** (below 768 px): the editor opens as a sheet from the bottom ("Fertig" closes it), and the tree and the evaluation are two tabs ("Baum" / "Auswertung").
- **Save / Load**: "Speichern" and "Laden" write and read `.decidr.json` files; the tree's title in the header bar becomes the file name.
- **Auto-save**: the current tree is also kept in the browser's local storage and restored on the next visit.
- **Zoom, pan, overview**: zoom buttons with "fit view", dragging to pan, and a minimap (on larger screens). Option labels in the tree can be dragged to a better spot.
- **Keyboard**: questions, options and "+ Folgefrage" in the tree can be focused with Tab; Enter or Space opens them in the editor; Esc closes the panel or the evaluation; the weight switch and the phone tabs work with the arrow keys.
- **Single file, no network**: the whole app can be built into one HTML file (see below).

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

All scripts:

```bash
npm run dev           # development server (Vite)
npm run build         # type check + production build (dist/)
npm run preview       # serve the production build locally
npm run lint          # ESLint
npm test              # unit and component tests (Vitest)
npm run build:single  # one self-contained file: dist-single/decidr.html
npm run check:single  # checks that file (also runs in CI)
```

## Usage

1. Start with **"Worum geht es?"**: write down the question you want to decide.
2. Click **"+ Option hinzufügen"** on the question. Name the option and, if you like, say why ("Warum diese Option?").
3. Add arguments with **"+ Argument dafür"** and **"+ Argument dagegen"**, and set each weight with **leicht / mittel / stark**.
4. Add a **"+ Folgefrage"** to an option if the choice leads to another question. Click a question to edit its text, remark and colour.
5. Open **"Auswertung"** (on a phone: the tab "Auswertung") to see the ranking and the result sentence for a question.
6. Switch between **"Kurz"**, **"Normal"** and **"Alles"** to show more or less detail in the tree.
7. Save the tree with **"Speichern"** as a `.decidr.json` file, open it later with **"Laden"**, or start over with **"Neu"** (no question: a message at the bottom offers **"Rückgängig"**).
8. Made a wrong move? **"Rückgängig"** (Ctrl+Z) takes the last step back, **"Wiederholen"** (Ctrl+Y) does it again. **"Hilfe"** shows a short explanation and the tour.

## Share as a single file

```bash
npm run build:single
```

This produces exactly one file: `dist-single/decidr.html` (about 0.5 MB). It contains the whole app and needs neither a network nor a server: pass the file on, and open it with a double click in the browser on the recipient's own computer. The normal build (`npm run build`, `dist/`) stays unchanged.

- **Font:** Inter is used if it is installed on the computer, otherwise the system fallback font. A font is never loaded from the network.
- **Where the tree is stored (important when passing the file on):** Auto-save lives in the browser's storage, not in the file. The file itself contains only the built-in example tree for the tour ("Beispiel: Sommerurlaub"), none of the sender's trees. When `decidr.html` is opened locally (`file://`), in Chrome/Edge (Chromium, checked that way) all locally opened HTML files of the same browser share this storage. That means: every copy of `decidr.html`, even in another folder or under another name, shows the same single tree. Any other locally opened HTML file (for example an HTML attachment from an email) could read or overwrite the tree. Clearing the browser data also clears the tree. Firefox and Safari have not been checked. **Therefore save important trees with "Speichern" as a `.decidr.json` file**; with "Laden" it can be opened again in any copy of Decidr.
- **No connection to the network:** The file carries a Content-Security-Policy (`<meta http-equiv="Content-Security-Policy">`). It prevents the file from loading anything from the network or sending data there: scripts, styles, images, fonts, frames, forms and requests from the script (`fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`) are blocked; only the embedded script and CSS (by hash) and `data:` for the icon are allowed. It does **not** prevent a page from sending the browser to another address (link, redirect, new window): a CSP cannot block that. The app itself contains no such jump; `check:single` verifies this (every address in the file is on an allow-list). Shown by a browser run (Chromium): 15 of 15 ways to load or send were blocked, 4 of 4 page navigations were not.
- **Licences:** At the end of the file, an HTML comment holds the copyright and licence text of all built-in packages (MIT, ISC, BSD-3-Clause), including the pre-bundled ones (`@dagrejs/graphlib` is part of dagre) and `tailwindcss`, which is included through CSS. It is generated at build time from the `LICENSE` files, and `check:single` checks that both are present.
- `npm run check:single` checks the markup and the file **statically** after the build: exactly one file, no references to the network or to a second file (src/href/url/@import, also without quotation marks, no `meta refresh`), every web address in the file is on a short allow-list (compared after parsing: host exactly, not just the start of the text), the CSP line is there and matches the embedded script/CSS, the licence notes are there. It also runs a counter-test with deliberately broken copies; for each case it checks the expected reason for rejection. It does **not** check whether scripts reach out to the network: the CSP in the browser prevents that, not this script (it only additionally searches for patterns such as `fetch(`). It also runs in CI.

## Tech Stack

- React 19 + TypeScript + Vite
- React Flow (@xyflow/react) - interactive graph
- Zustand - state management
- Dagre - automatic graph layout
- Tailwind CSS v4 - styling
- Lucide React - icons
- Vitest + jsdom - tests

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

- `nodes` are the questions: `data.question`, `data.remark` and an optional `data.colorIndex` (0 to 3).
- `edges` are the options: `source` is the question, `target` the follow-up question (an empty one if there is none yet), and `data` holds `label` (the option name), `reasoning` (why this option), and the argument lists `pros` and `cons`. Each argument is `{ id, text, weight }` with a weight of 1 (leicht), 2 (mittel) or 3 (stark). `data` may also hold optional `labelOffsetX` and `labelOffsetY`: where the option label was dragged to.
- Ratings, rankings and result sentences are calculated from the arguments and are not stored.

## Not yet

Not part of the app at this point:

- a language switch (the interface is German only)
- several decisions side by side (one tree at a time)
