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

## Usage

1. Click the **+** button on any node to add a child decision
2. Click on a **node** to edit its question, remark, pro, and contra fields
3. Click on an **edge** (connection line) to edit the decision label and reasoning
4. Use the **view mode toggle** to switch between simple, normal, and detailed views
5. **Save** your tree as a JSON file, **Load** previously saved trees

<img width="1870" height="999" alt="image" src="https://github.com/user-attachments/assets/eca55cef-84ae-4820-b155-107804534fac" />


## Tech Stack

- React 18 + TypeScript + Vite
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
