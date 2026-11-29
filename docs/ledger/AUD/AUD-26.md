---
id: AUD-26
title: "`loadResource()` dans `onUpdate()` ; état comparé à une chaîne localisée ; `_tokenCallback` partagé entre…"
status: open
kind: code
priority: P2
e2e: none
recette: garmin:todo
verified: 2026-11-29
---

## Reste à faire

| ID | Thème | Audit | Gravité | Constat |
|---|---|---|---|---|
| `AUD-26` | Garmin | G4, G7, G10 | Important | `loadResource()` dans `onUpdate()` ; état comparé à une chaîne localisée ; `_tokenCallback` partagé entre refresh et polling. G5 (AM/PM en dur) est livré depuis le 12 novembre 2026 (`Rez.Strings.AM` / `PM`, `FormatUtils.mc`) |
