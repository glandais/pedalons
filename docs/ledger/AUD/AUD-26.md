---
id: AUD-26
title: "`loadResource()` dans `onUpdate()` ; état comparé à une chaîne localisée"
status: open
kind: code
priority: P2
e2e: none
recette: garmin:todo
verified: 2026-12-22
---

## Reste à faire

| ID | Thème | Audit | Gravité | Constat |
|---|---|---|---|---|
| `AUD-26` | Garmin | G4, G7 | Important | `loadResource()` dans `onUpdate()` ; état comparé à une chaîne localisée. G10 (`_tokenCallback` partagé entre refresh et polling) est livré le 22 décembre 2026 : le rafraîchissement a son `_refreshCallback` (`API-320`). G5 (AM/PM en dur) est livré depuis le 12 novembre 2026 (`Rez.Strings.AM` / `PM`, `FormatUtils.mc`) |
