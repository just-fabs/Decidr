# Decidr Feature Mockup v2 — Pro/Contra auf Entscheidungswegen

## Kernidee: Umstrukturierung

Pro/Contra + Gewichtung gehören semantisch zum **Entscheidungsweg** (Edge),
nicht zum **Frageknoten** (Node). Ein Weg IST die Alternative — die Argumente
bewerten diesen Weg. Der Knoten stellt nur die Frage.

```
VORHER (falsch):                       NACHHER (richtig):
┌─────────────┐                        ┌─────────────┐
│ ❓ Sprache?   │                        │ ❓ Sprache?   │
│ Pro: ...     │ ← Argumente            │ Überlegung   │ ← Bemerkung
│ Contra: ...  │   auf Knoten           │ zur Sprache  │   auf Knoten
│ Wertung: +3  │                        └──────┬───────┘
└──────┬───────┘                               │
       │                                ┌──────┴───────┐
    "Python"                            │   "Python"    │
                                        │  ✅+6  ❌-3  │ ← Argumente
                                        │  Gesamt: +3  │   auf dem Weg
                                        └──────────────┘
```

---

## 1. Knoten (Nodes) — nur Frage + Bemerkung

### Einfache Ansicht (simple):
```
┌────────────────────────────┐
│  ❓ Welche Sprache?         │  ← Hover ❓ → Bemerkung als Tooltip
└────────────────────────────┘
```

### Normalansicht (normal):
```
┌────────────────────────────┐
│  ❓ Welche Sprache?         │  ← Hover ❓ → Bemerkung als Tooltip
│  💬 Überlegung zur          │
│     Sprachwahl...           │  ← Bemerkung direkt sichtbar
└────────────────────────────┘
```

### Detailansicht (detailed):
```
┌────────────────────────────┐
│  ❓ Welche Sprache?         │  ← Hover ❓ → Bemerkung als Tooltip
│  💬 Überlegung zur          │
│     Sprachwahl...           │  ← Bemerkung direkt sichtbar
└────────────────────────────┘
```
(In normal + detailed ist der Knoten identisch — nur die Edges unterscheiden sich.)

---

## 2. Entscheidungswege (Edges) — Label + Pro/Contra + Wertung

### Einfache Ansicht (simple):
```
                ┌──────────┐
    ────────────│  Python  │────────────
                └──────────┘
```

### Normalansicht (normal):
```
                ┌──────────────────┐
    ────────────│ ❓ Python    +3   │────────────
                └──────────────────┘
                      ↑          ↑
                  Hover ❓ →    Gesamtwertigkeit
                  Begründung     (Pro: +6, Contra: -3)
```

### Detailansicht (detailed):
```
                ┌──────────────────────────┐
                │  ❓ Python                │  ← Hover ❓ → Begründung
                │                          │
                │  ✅ Einfach zu lernen +2  │
                │  ✅ Schnelle Entwickl.+3  │
                │  ✅ Große Community   +1  │
                │             Summe: +6    │
                │                          │
                │  ❌ Langsame Laufzeit -2  │
                │  ❌ GIL-Problem      -1  │
                │             Summe: -3    │
                │                          │
                │  ═══════════════════     │
                │  Gesamtwertigkeit: +3    │
    ────────────└──────────────────────────┘────────────
```

---

## 3. Komplettes Baum-Beispiel (Normalansicht)

```
┌───────────────────────────┐
│▐ BLAU ▐ GRÜN ▐  GELB  ▐  │  ← Streifen von Kind-Farben
│  ❓ Welche Sprache?        │
│  💬 Analyse der Optionen   │
└─────┬──────┬──────┬───────┘
      │      │      │
  ┌───┴───┐┌─┴──┐┌──┴───┐
  │❓Py +3││❓Ja││❓Ru -1│     ← Edge-Labels mit Wertung
  │ BLAU  ││GRÜ ││ GELB │       (Farbe = Zielknoten-Farbe)
  └───┬───┘└─┬──┘└──┬───┘
      │      │      │
      ▼      ▼      ▼
  ┌───────┐┌──────┐┌───────┐
  │ BLAU  ││ GRÜN ││ GELB  │
  │❓Py?  ││❓Ja? ││❓Ru?  │  ← Knoten: nur Frage + Bemerkung
  │💬...  ││💬... ││💬...  │
  └───────┘└──────┘└───────┘
```

---

## 4. NodeEditor (Seitenpanel) — vereinfacht

```
┌──────────────────────────────────┐
│  ● Knoten bearbeiten         [X] │
├──────────────────────────────────┤
│                                  │
│  🎨 FARBE                        │
│  ⬤  ⬤  ⬤  ⬤                    │
│  Slt Blu Grn Ylw                │
│                                  │
│  ❓ FRAGE                         │
│  ┌──────────────────────────┐   │
│  │ Welche Sprache?           │   │
│  └──────────────────────────┘   │
│                                  │
│  💬 BEMERKUNG                    │
│  ┌──────────────────────────┐   │
│  │ Überlegung zur Sprache... │   │
│  └──────────────────────────┘   │
│                                  │
├──────────────────────────────────┤
│  [🗑️ Knoten löschen]             │
└──────────────────────────────────┘

Kein Pro/Contra mehr auf dem Knoten!
```

---

## 5. EdgeEditor (Seitenpanel) — mit Pro/Contra + Sterne

```
┌──────────────────────────────────┐
│  ↔ Kante bearbeiten          [X] │
├──────────────────────────────────┤
│                                  │
│  → ENTSCHEIDUNG / ALTERNATIVE    │
│  ┌──────────────────────────┐   │
│  │ Python                    │   │
│  └──────────────────────────┘   │
│                                  │
│  📄 BEGRÜNDUNG                    │
│  ┌──────────────────────────┐   │
│  │ Warum wurde dieser Weg    │   │
│  │ gewählt...                │   │
│  └──────────────────────────┘   │
│                                  │
│  ✅ PRO-ARGUMENTE                │
│  ┌──────────────────────────┐   │
│  │ Einfach lernen   ★★☆ [x]│   │  ← Sterne (1-3) + Entfernen
│  │ Schnelle Entw.   ★★★ [x]│   │
│  │ Community         ★☆☆ [x]│   │
│  │                          │   │
│  │ [+ Argument hinzufügen]  │   │
│  │              Summe: +6   │   │
│  └──────────────────────────┘   │
│                                  │
│  ❌ CONTRA-ARGUMENTE             │
│  ┌──────────────────────────┐   │
│  │ Langsame Runtime  ★★☆ [x]│   │
│  │ GIL-Problem       ★☆☆ [x]│   │
│  │                          │   │
│  │ [+ Argument hinzufügen]  │   │
│  │              Summe: -3   │   │
│  └──────────────────────────┘   │
│                                  │
│  ┌──────────────────────────┐   │
│  │  Gesamtwertigkeit:    +3 │   │
│  └──────────────────────────┘   │
│                                  │
└──────────────────────────────────┘
```

---

## 6. Tooltip-Verhalten (unverändert)

- **Knoten ❓**: Hover → Bemerkung als Popup
- **Edge ❓**: Hover → Begründung als Popup
