---
id: OPS-85
title: "Durée des e2e : verdict de l'audit de prefetch sans attente, WebGL sur le GPU, shards équilibrés en CI"
status: done
size: "S"
e2e: none
done: 2026-12-16
---

## Livré

`OPS-85` **Durée des e2e** (2026-12-16). La suite complète, mesurée sur un poste de 16 threads avec 8 workers :

| Passage | Durée | Temps cumulé des tests |
|---|---|---|
| `develop` avant | 33 min 38 | 15 284 s |
| Verdict de l'audit demandé | 26 min 19 | 11 946 s |
| Le même, 12 workers | 25 min 44 | 17 043 s |
| Verdict demandé + WebGL sur le GPU | 25 min 15 | 11 415 s |

- **Audit de prefetch** (`src/lib/prefetchAudit.ts`, `watchPrefetchAudit` dans `e2e/support/ui.ts`) :
  `routes-render.e2e.ts` faisait la moitié du temps de la suite, chacun de ses écrans attendant le minuteur fixe de
  5 s de l'audit. Le test demande désormais le verdict une fois la page inactive et ses vérifications faites, par
  `window.__prefetchAuditSettle` (builds d'audit seulement) ; le minuteur reste pour le dev. Le verdict anticipé
  trouve les mêmes 18 lacunes de prefetch que `develop` (`ride`, `rideGroup`, `stage`) : aucune couverture perdue.
  Ne pas demander le verdict avant `pageHydrated` : un prefetch encore en vol serait compté comme manquant.
- **WebGL sur le GPU** (`playwright.config.ts`) : hors CI et quand `/dev/dri/renderD128` existe, Chromium dessine les
  cartes MapLibre par ANGLE/EGL au lieu de SwiftShader, qui prenait le CPU dont la pile et les autres workers ont
  besoin. `gpx-planner.e2e.ts` : 982 s → 563 s. `E2E_GPU=0` l'éteint, `E2E_GPU=1` le force.
- **8 workers** reste le bon réglage : à 12 le CPU est saturé (moins de 4 % libre), la durée ne baisse pas et les
  échecs de timing augmentent. Noté dans `frontend/e2e/README.md`.
- **CI** (`.github/workflows/e2e.yml`) : les quatre shards communs duraient 32, 18, 32 et 18 min, Playwright coupant
  au nombre de tests et non à la durée. `routes-render.e2e.ts` (1 200 tests) a désormais deux jobs à lui, le reste
  (1 402 tests) quatre, grâce à `E2E_IGNORE` qui exclut un fichier. Six runners au lieu de quatre. Premier passage sur
  GitHub le 16 décembre : images 3 min, puis 17, 13, 14 et 11 min pour le reste, 14 et 10 min pour
  `routes-render` ; le job le plus long passe de 32 à 17 min.
- **Rapports d'échec en CI** : `upload-artifact` laissait de côté les dossiers cachés `.report` et `.results`, seul le
  journal de la pile arrivait. `include-hidden-files: true` les rend.
