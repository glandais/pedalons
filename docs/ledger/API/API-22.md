---
id: API-22
title: "`ETag` / `If-None-Match`"
status: out
group: "Cache, fraîcheur et images — quatre briques indépendantes"
---

## Écarté

| ID | Sujet | Décision | Ce que ça implique |
|---|---|---|---|
| `API-22` | **`ETag` / `If-None-Match`** sur les détails sortie, parcours et voyage, puis sur les listes (chantier C.1 du [document d'API archivé](../../plans/archive/2026-07-26-api-v2-livraison-et-suites.md)) | Écarté le 21 décembre 2026 avec le propriétaire | Ces réponses restent en `Cache-Control: private, no-store` ; l'`ETag` de la météo (`API-74`) ne change pas |

Le gain ne vaut plus le coût. Mesuré en prod le 21 décembre 2026, en anonyme, réponses compressées :
11 à 19 ko pour un détail de parcours (4 lus), 1,6 à 2,4 ko pour une sortie (3 lues), 10 ko pour
20 publications et 4 ko pour 20 parcours en vue `COMPACT`, le tout en 56 à 76 ms, presque
entièrement l'attente du premier octet. Voyages non mesurés.

- **Serveur** : rien à gagner, il faut construire tout le corps pour en calculer le condensé.
- **App** : rien à gagner en l'état, Dio n'y a pas de cache HTTP ; il en faudrait un, isolé par
  compte et vidé à la déconnexion.
- **Site** : React Query évite déjà les relectures pendant 3 minutes ; resterait une dizaine de ko
  par parcours relu.
- **Confidentialité** : il faudrait passer de `no-store` à `no-cache`, donc laisser le navigateur
  garder sur disque des contenus d'équipes privées et des noms de membres, même après la déconnexion.
- **Hors-ligne** (`AUD-21`) : un `ETag` ne le donne pas ; il demande un stockage local dans l'app,
  que `updatedSince` (`API-23`) sert mieux.

À rouvrir si l'app se dote d'un cache HTTP, ou si les détails grossissent nettement ; commencer alors
par le détail d'un parcours. Deux points à savoir : condenser le corps envoyé, comme `WeatherEtag`,
rend `userId` inutile dans le calcul, les champs « moi » y étant déjà ; un `ETag` fondé sur
`updatedAt` serait faux, puisque compteurs, météo, vignettes et champs « moi » changent sans lui
(`API-23`).
