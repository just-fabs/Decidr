# Decidr Feature Mockup - Neue Anforderungen

## 1. Farbänderung: Türkis → Blau

```
Farbpalette (Rechtsklick-Zyklus und Seitenpanel):

  ⬤ Standard (Slate)  →  ⬤ Blau (Blue)  →  ⬤ Grün (Emerald)  →  ⬤ Gelb (Amber)  →  zurück zu Standard
```

---

## 2. Mehrfarbige Streifen-Knoten

### Regel: Ein Knoten zeigt vertikale Farbstreifen, basierend auf den Farben seiner **direkten Kind-Knoten**.

```
Beispiel-Baum:

                    ┌──────────────────────────┐
                    │▐ BLAU ▐ GRÜN ▐  GELB  ▐  │  ← Root zeigt 3 Streifen,
                    │  ❓ Welche Sprache?        │    weil 3 Kinder unterschiedliche
                    │                            │    Farben haben
                    └─────┬──────┬──────┬───────┘
                          │      │      │
                   "Python"│  "Java"│  "Rust"│     ← Edge-Labels
                          │      │      │
              ┌───────────┘      │      └───────────┐
              ▼                  ▼                   ▼
    ┌──────────────┐   ┌──────────────┐   ┌──────────────┐
    │   BLAU BG    │   │   GRÜN BG    │   │   GELB BG    │
    │ ❓ Python?    │   │ ❓ Java?      │   │ ❓ Rust?      │
    └──────┬───────┘   └──────────────┘   └──────────────┘
           │
    "Framework"│  "Native"│
           │          │
    ┌──────┘          └──────┐
    ▼                        ▼
┌──────────────┐   ┌──────────────┐
│   GRÜN BG    │   │   GELB BG    │
│ ❓ Django?    │   │ ❓ FastAPI?   │
└──────────────┘   └──────────────┘

In diesem Fall bekommt "Python?" ebenfalls Streifen:

    ┌──────────────────────┐
    │▐  GRÜN  ▐   GELB  ▐  │  ← "Python?" zeigt Streifen von seinen
    │  ❓ Python?            │    Kindern (Django=Grün, FastAPI=Gelb)
    └──────────────────────┘
```

### Streifen-Darstellung (CSS):
```
┌─────────────────────────────┐
│▌   ▌   ▌   ▌   ▌   ▌   ▌  │   Vertikale Streifen, gleichmäßig verteilt
│▌BLU▌GRN▌YLW▌BLU▌GRN▌YLW▌  │   über die gesamte Node-Breite als
│▌   ▌   ▌   ▌   ▌   ▌   ▌  │   repeating-linear-gradient
│  ❓ Welche Sprache?         │
│  Wertung: +5                │
└─────────────────────────────┘
```

---

## 3. Edge-Label Farbgebung (Kanten-Beschriftungen)

Edge-Labels (die Beschriftungen auf den "Wegen") können ebenfalls farblich hinterlegt werden.
Rechtsklick auf ein Edge-Label zykelt durch die gleichen Farben.

```
Ohne Farbe:                        Mit Farbe (z.B. Blau):
┌────────────┐                     ┌────────────┐
│  Python    │  (slate/default)    │  Python    │  (blauer Hintergrund)
└────────────┘                     └────────────┘

Im EdgeEditor (Seitenpanel) erscheint ebenfalls ein Farb-Picker.
```

---

## 4. Pro/Contra mit mehreren Argumenten und Gewichtung (1-3)

### Datenstruktur:
```
Pro-Argumente:      Gewicht (+1 bis +3)
Contra-Argumente:   Gewicht (-1 bis -3)
```

### Detailansicht (viewMode: 'detailed'):
```
┌────────────────────────────┐
│  ❓ Python wählen?          │  ← Hover über ❓ zeigt Bemerkung
│                            │
│  ✅ Pro:                   │
│  ┌────────────────────┐   │
│  │ Einfach zu lernen  +2│  │
│  │ Schnelle Entwickl. +3│  │
│  │ Große Community    +1│  │
│  │           ───────── │  │
│  │        Summe:    +6 │  │
│  └────────────────────┘   │
│                            │
│  ❌ Contra:                │
│  ┌────────────────────┐   │
│  │ Langsame Laufzeit  -2│  │
│  │ GIL-Problem        -1│  │
│  │           ───────── │  │
│  │        Summe:    -3 │  │
│  └────────────────────┘   │
│                            │
│  ══════════════════════   │
│  Gesamtwertigkeit:   +3   │
│                            │
└────────────────────────────┘
```

### Normalansicht (viewMode: 'normal'):
```
┌────────────────────────────┐
│  ❓ Python wählen?          │  ← Hover über ❓ zeigt Bemerkung
│  Wertung: +3               │     (Pro: +6, Contra: -3)
└────────────────────────────┘
```

### Einfache Ansicht (viewMode: 'simple'):
```
┌────────────────────────────┐
│  ❓ Python wählen?          │  ← Hover über ❓ zeigt Bemerkung
└────────────────────────────┘
```

---

## 5. Tooltip bei Hover über ❓

### Knoten-Tooltip:
```
                    ┌──────────────────────────────────┐
                    │  Dies ist die Bemerkung zum       │
                    │  Knoten, die als Popup erscheint  │
                    │  wenn man über das ❓ hovert.      │
                    └──────────┬───────────────────────┘
                               │
┌──────────────────┐           │
│  ❓ Python?       │ ◄─────────┘  Mouse hover über ❓
│  Wertung: +3     │
└──────────────────┘
```

### Edge-Tooltip (gleiche Funktionalität):
```
                    ┌──────────────────────────────────┐
                    │  Begründung für diese             │
                    │  Entscheidung...                  │
                    └──────────┬───────────────────────┘
                               │
           ┌──────────┐        │
           │ ❓ Python │ ◄──────┘  Mouse hover über ❓ im Edge-Label
           └──────────┘
```

---

## 6. NodeEditor (Seitenpanel) - Neues Layout

```
┌──────────────────────────────────┐
│  ● Knoten bearbeiten         [X] │
├──────────────────────────────────┤
│                                  │
│  🎨 FARBE                        │
│  ⬤  ⬤  ⬤  ⬤                    │
│  Slt Blu Grn Ylw                │
│       ^^^                        │
│    (selected = ring)             │
│                                  │
│  ❓ FRAGE                         │
│  ┌──────────────────────────┐   │
│  │ Python wählen?            │   │
│  └──────────────────────────┘   │
│                                  │
│  💬 BEMERKUNG                    │
│  ┌──────────────────────────┐   │
│  │ Überlegung zur Sprache... │   │
│  └──────────────────────────┘   │
│                                  │
│  ✅ PRO-ARGUMENTE                │
│  ┌──────────────────────────┐   │
│  │ Einfach zu lernen    [2] │   │  ← Gewichtung 1-3
│  │ Schnelle Entwicklung [3] │   │
│  │ Große Community      [1] │   │
│  │                          │   │
│  │ [+ Argument hinzufügen]  │   │
│  └──────────────────────────┘   │
│                                  │
│  ❌ CONTRA-ARGUMENTE             │
│  ┌──────────────────────────┐   │
│  │ Langsame Laufzeit    [2] │   │
│  │ GIL-Problem          [1] │   │
│  │                          │   │
│  │ [+ Argument hinzufügen]  │   │
│  └──────────────────────────┘   │
│                                  │
├──────────────────────────────────┤
│  [🗑️ Knoten löschen]             │
└──────────────────────────────────┘
```
