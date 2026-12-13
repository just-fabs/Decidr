# Decidr - Decision Tree Visualizer

A visual tool for mapping out a decision as a tree of questions and options, weighing the arguments for and against each option, and seeing at a glance which option is ahead.

> **Note:** the interface is in English by default and can be switched to German with the “EN DE” switch in the header bar; the choice stays in your browser. Button labels are quoted below as they appear in the English interface (the German label in brackets where it helps).

![Decidr on a desktop screen: the tree "Where should Decidr run?" with three options; the header bar shows undo, redo, the three views, the language switch and help, and a new option is open in the side panel on the right](.github/readme/desktop.png)

<p align="center">
  <img src=".github/readme/mobile.png" alt="Decidr on a phone: the header bar with undo, redo, the language switch and help; the sheet for the option &quot;Home network only&quot; is open from the bottom, showing the argument &quot;Costs nothing&quot; with its weight switch &quot;light / medium / strong&quot;" width="320">
</p>

## Features

- **Decision tree**: a question has options, and an option can lead to a follow-up question. The tree grows from left to right and is laid out automatically (Dagre).
- **Easy building**:
  - **"+ Add option"** (German: "+ Option hinzufügen") on a question adds an option and opens it for editing.
  - **"+ Follow-up question"** on an option (or in its panel) adds a follow-up question only when you want one.
  - A question has a text and a note. A follow-up question can also take a colour (see "Colour for questions" below); the first question has no colour choice of its own.
  - "Delete question" and "Delete option" in the side panel (or the Delete / Backspace key, when no text field has the focus) remove a question or option without asking. A message at the bottom says what was removed and offers "Undo". The first question cannot be deleted.

    <img src=".github/readme/undo.png" alt="Decidr after deleting the option &quot;Own server&quot;: a message at the bottom says so and offers &quot;Undo&quot;" width="720">

- **Undo / redo**: "Undo" and "Redo" in the header bar, or Ctrl+Z and Ctrl+Y (Ctrl+Shift+Z also redoes; Cmd on a Mac). The last 50 steps are kept until the page is reloaded. Deleting, "New" and "Open" are steps too: none of them asks first, and you can take each one back. Switching the language is not a step. Where the header bar is tight (for example at 1280 px wide or on a phone), the two buttons show only their icon (name and tooltip stay).
- **Introduction and help**: on the very first start, an example tree ("Example: Summer vacation") is loaded and a short tour walks through it; it can be skipped. "Help" (the question-mark button in the header bar) explains the main functions, including "Undo", and starts the tour again. The tour then runs on the example, and your own tree, its undo history and the auto-save stay as they were.

    <img src=".github/readme/tour.png" alt="Decidr on first start: the example tree &quot;Example: Summer vacation&quot; with the tour on step 2 of 10; the question is highlighted and a card explains it" width="720">

    <img src=".github/readme/help.png" alt="The Help window over the tree, from the top: a short introduction, a button to start the tour, and the first sections (Question, Options, Arguments and weight)" width="720">

- **Arguments and weights**: every option has "For" and "Against" arguments. Each argument has a weight, set with a three-way switch: **light / medium / strong** (stored as 1, 2, 3).
- **Score per option**: sum of the weights for minus sum of the weights against, shown on the option in the tree (for example "+2").
- **Results at a glance** ("Results"; German: "Auswertung"): pick a question and get a ranking of its options, a one-sentence result (who is ahead and by how many points, and whether it is close or clear), bars for the arguments for and against, and a mark on the leading option in the tree. An option counts once it has at least one argument. "Show in tree" jumps to the leading option in the tree.
- **Three views** ("Compact / Normal / Detailed"; German: "Kurz / Normal / Alles"): from compact (questions and option names; a "?" next to a question or option opens its note or reasoning) through normal (adds notes and scores) to detailed (all arguments on the options).
- **Colour for questions**: four colours (grey, light grey, green, yellow). A colour applies to the question and everything behind it. The first question has no colour choice of its own: it takes on the colour as soon as you colour another question.
- **Language**: English (default) and German. The "EN DE" switch in the header bar changes all texts of the interface at once, without reloading; the highlighted field is the active language. The choice is kept in the browser (local storage key `decidr_lang`), never in a saved file or the auto-save. What you write yourself (title, questions, options, arguments) is never translated. The example tree of the tour changes language only while the tour runs; after that it is your own content.
- **First start**: an empty tree asks **"What are you deciding?"** (German: "Worum geht es?"). Your answer becomes the first question.
- **On a phone** (below 768 px): the editor opens as a sheet from the bottom ("Done" closes it), and the tree and the results are two tabs ("Tree" / "Results").
- **Save / Open**: "Save" and "Open" write and read `.decidr.json` files; the tree's title in the header bar becomes the file name.
- **Auto-save**: the current tree is also kept in the browser's local storage and restored on the next visit.
- **Zoom, pan, overview**: zoom buttons with "fit view", dragging to pan, and a minimap (on larger screens). Option labels in the tree can be dragged to a better spot.
- **Keyboard**: questions, options and "+ Follow-up question" in the tree can be focused with Tab; Enter or Space opens them in the editor; Esc closes the panel or the evaluation; the weight switch and the phone tabs work with the arrow keys.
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

1. Start with **"What are you deciding?"**: write down the question you want to decide.
2. Click **"+ Add option"** on the question. Name the option and, if you like, say why ("Why this option?").
3. Add arguments with **"+ Argument for"** and **"+ Argument against"**, and set each weight with **light / medium / strong**.
4. Add a **"+ Follow-up question"** to an option if the choice leads to another question. Click a question to edit its text and note; a follow-up question can also take a colour.
5. Open **"Results"** (on a phone: the tab "Results") to see the ranking and the result sentence for a question.
6. Switch between **"Compact"**, **"Normal"** and **"Detailed"** to show more or less detail in the tree.
7. Save the tree with **"Save"** as a `.decidr.json` file, open it later with **"Open"**, or start over with **"New"** (no question: a message at the bottom offers **"Undo"**).
8. Made a wrong move? **"Undo"** (Ctrl+Z) takes the last step back, **"Redo"** (Ctrl+Y) does it again. **"Help"** shows a short explanation and the tour.
9. Prefer German? Click **"EN DE"** in the header bar. The switch stays usable during the tour and, on larger screens, while the help window is open.

## Share as a single file

```bash
npm run build:single
```

This produces exactly one file: `dist-single/decidr.html` (about 0.5 MB). It contains the whole app and needs neither a network nor a server: pass the file on, and open it with a double click in the browser on the recipient's own computer. The normal build (`npm run build`, `dist/`) stays unchanged.

- **Font:** Inter is used if it is installed on the computer, otherwise the system fallback font. A font is never loaded from the network.
- **Where the tree is stored (important when passing the file on):** Auto-save lives in the browser's storage, not in the file. The file itself contains only the built-in example tree for the tour ("Example: Summer vacation" and its German version), none of the sender's trees. When `decidr.html` is opened locally (`file://`), in Chrome/Edge (Chromium, checked that way) all locally opened HTML files of the same browser share this storage. That means: every copy of `decidr.html`, even in another folder or under another name, shows the same single tree. Any other locally opened HTML file (for example an HTML attachment from an email) could read or overwrite the tree. Clearing the browser data also clears the tree. Firefox and Safari have not been checked. **Therefore save important trees with "Save" as a `.decidr.json` file**; with "Open" it can be opened again in any copy of Decidr.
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
- `edges` are the options: `source` is the question, `target` the follow-up question (an empty one if there is none yet), and `data` holds `label` (the option name), `reasoning` (why this option), and the argument lists `pros` and `cons`. Each argument is `{ id, text, weight }` with a weight of 1 (light), 2 (medium) or 3 (strong). `data` may also hold optional `labelOffsetX` and `labelOffsetY`: where the option label was dragged to.
- Ratings, rankings and result sentences are calculated from the arguments and are not stored.

## Not yet

Not part of the app at this point:

- several decisions side by side (one tree at a time)
