---
id: API-27
title: "Coût du lot de géométries — ce qui reste après 2.0.0"
status: open
group: "Cache, fraîcheur et images — quatre briques indépendantes"
kind: externe
priority: P3
e2e: none
recette: none
verified: 2026-12-21
---

## Reste à faire

Le code est écrit (contrat **19.0.0**, ci-dessous) et en production le 2026-12-20 (contrat servi 21.25.0, commit `dbe55dc`, qui contient le plafond de 15 et le découpage de l'app). Il reste un geste hors du code :

- **Mesurer le poids réel** : remplacer le calcul du tableau ci-dessous par les octets réels d'un lot plein de 15 et de 50
  (bruts et gzip), mesurés sur la pile locale, `RouteBulkWeightTest` n'en vérifiant que les proportions.
- Fait, pour mémoire — **les tests backend** : `RouteBulkWeightTest`, `RouteBulkResourceTest` et `RouteQueryCountTest` sont verts
  dans la CI (31 tests, lu dans le journal du 21 décembre 2026, commit `649b1e4cd`).
- Fait, pour mémoire — **déployer le backend avec une app republiée** : 19.0.0 est cassant (un client d'avant qui
  demande plus de 15 parcours avec géométrie reçoit un 400). Le site part dans le même déploiement
  que le backend ; l'app découpée doit être publiée en même temps (choix d'`API-42`, 6.0.0 : un
  contrat cassant est acceptable quand le mobile est republié avec lui). Une app d'avant affichait
  au pire une sortie de plus de 15 parcours sans ses traces.

## Livré

### `API-27` Coût du lot de géométries — ce qui reste après 2.0.0

Le paramètre `simplify` et `…/elevation-profile` ont été supprimés en 2.0.0 (`API-40`) : rien ne
décime plus une trace à la lecture, et `MAX_BULK_SLUGS = 50` était devenu le *seul* garde-fou de
`GET /api/teams/{teamSlug}/routes/bulk`, un endpoint `@PermitAll` que seule borne la limite globale
par client (`SEC-28`, en nombre de requêtes, pas en poids).

**Contrat 19.0.0** (majeur : le schéma ne change pas, mais une requête acceptée avant fait 400) : un
lot **avec géométrie** (`geometry=true`, la valeur par défaut) est plafonné à **15** slugs
(`RouteService.MAX_BULK_GEOMETRIES`), au-delà la réponse est un 400 ; un lot sans géométrie reste à
50 (`MAX_BULK_SLUGS`). Le coût visé était le **poids** de la réponse : les requêtes SQL sont déjà
constantes par lot (`RouteQueryCountTest`), et le poids croît comme la longueur des parcours fois le
nombre de slugs — le plafond borne le second facteur.

Les appelants qui nomment plus de 15 parcours découpent au lieu de tronquer :

- **site** : `useRoutesBulk` et `prefetchRoutesBulkChunked` découpent par la même
  `routesBulkChunkSize(geometry)` (15 avec géométrie, 50 sans), donc la préhydratation SSR et le
  hook gardent les mêmes clés ; un voyage de 30 étapes fait 2 appels au lieu d'un.
- **app** : `RouteRepository.getRoutesBulk` découpe les lots avec géométrie en tranches parallèles
  de `kRoutesBulkMaxGeometries` (slugs dédoublonnés, y compris quand ils tiennent en un appel, le
  serveur comptant les slugs tels quels ; `routes` recollées dans l'ordre, `extent` =
  union) ; une sortie peut toujours nommer jusqu'à 50 parcours (`kRideRouteSlugCap`, devenu un
  plafond d'écran). Le voyage mobile plafonnait déjà à 12 (`kTripTrackStageCap`), d'où la marge
  de 3.

Tests : `RouteBulkResourceTest` (16 avec géométrie → 400, y compris sans le paramètre ; 15 → 200 ;
16 et 50 sans géométrie → 200 ; 51 → 400), `RouteBulkWeightTest` (un lot plein de parcours de 100 km pèse 15 fois un parcours, au plus
50 octets par point, autant de requêtes SQL que pour un seul),
`frontend/src/hooks/useRoutesBulk.test.tsx` (découpe 15/15/1, mêmes clés pour la préhydratation et
le hook, et une garde qui lit `contracts/openapi.json` pour que les miroirs suivent les deux
plafonds), `mobile/test/features/routes/data/route_repository_bulk_test.dart` (trois tranches,
ordre, union des `extent`, doublons découpés ou en un appel, un seul appel sans géométrie).

**Mesure avant / après** — un **calcul**, pas une mesure : le générateur de points de
`RouteBulkWeightTest` (un point tous les 90 m, l'espacement stocké mesuré par `API-40`) et le
format de `TrackDto` (coordonnées au microdegré, altitude et distance au décimètre, soit ~35 octets
par point), pour les seuls tableaux de coordonnées — les métadonnées d'une ligne ajoutent quelques
Ko. Le gzip d'une trace synthétique, très régulière, est optimiste.

| Profil (points/parcours) | Lot de 50, avant | Lot de 15, après | Débit max. par client sous `SEC-28` (50 req/s), avant → après |
|---|---|---|---|
| 100 km (1 112) | 1,9 Mo brut, 0,41 Mo gzip | 0,57 Mo brut, 0,12 Mo gzip | 95 → 29 Mo/s brut |
| 1 000 km (11 112) | 19,8 Mo brut, 3,7 Mo gzip | 5,9 Mo brut, 1,1 Mo gzip | 990 → 297 Mo/s brut |

Les chiffres de production de l'entrée d'origine (lot réaliste de 50 : 3,2 Mo ; les 50 plus lourds :
64 Mo, mesurés avant l'arrondi des coordonnées d'`API-145`) descendent au plus dans le même rapport
15/50 : ~1 Mo et ~19 Mo. Non remesuré en production ; la requête, en lecture seule, à multiplier par
les ~35 octets par point :

```sql
select count(*) as tracks,
       sum(n) filter (where rk <= 50) as pts_top50,
       sum(n) filter (where rk <= 15) as pts_top15
from (select jsonb_array_length(track_points) as n,
             rank() over (order by jsonb_array_length(track_points) desc) as rk
      from gpx_tracks) t;
```

**Décisions à ne pas défaire** : pas de paramètre de finesse à la lecture (`API-40` : il rabotait
les sommets du profil) ; pas de plafond à 15 sur les lots sans géométrie (éditeurs, carte d'accueil :
quelques centaines d'octets par ligne, et certains ne découpent pas) ; pas de budget en octets ou en
points par lot (une troisième règle qu'un client ne peut pas prévoir) ; un client découpe, jamais ne
tronque. Le reste du risque — un appelant qui enchaîne les lots des parcours les plus lourds — relève
de la limite de débit, pas du contrat.
