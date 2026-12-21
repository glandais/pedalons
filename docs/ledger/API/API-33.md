---
id: API-33
title: "`GET /api/rides` et listes mono-type"
status: out
---

## Écarté

| ID | Sujet | Décision | Ce que ça implique |
|---|---|---|---|
| `API-33` | **`GET /api/rides` et listes mono-type** | Non créées ; `/api/publications?type=RIDE` est la surface canonique | Deux surfaces = deux jeux de filtres à garder cohérents. `RideListResponse` / `TripListResponse`, records que **aucun endpoint** ne retournait, ont été retirés le 21 décembre 2026 (API 22.0.0, `API-313`) |
