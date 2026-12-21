---
id: API-26
title: "Carte multi-entités `GET /api/map/features`"
status: out
group: "Cache, fraîcheur et images — quatre briques indépendantes"
---

## Écarté

| ID | Sujet | Décision | Ce que ça implique |
|---|---|---|---|
| `API-26` | **Carte multi-entités** `GET /api/map/features` (sorties, parcours, lieux, annonces par bbox) et `…/places/bounds` (chantier D, §4.4 du [document d'API archivé](../../plans/archive/2026-07-26-api-v2-livraison-et-suites.md)) | Écarté le 21 décembre 2026 avec le propriétaire | La vue carte des parcours reste sur les tuiles MVT et `routes/bounds` ; aucune carte ne mélange les types |

Aucun écran ne l'attend, et la prod n'a presque rien à y montrer. Mesuré le 21 décembre 2026 :

- **Parcours** : 4 042, déjà servis par les tuiles, sans plafond et avec leur tracé.
- **Sorties à venir** : 194, dans 2 équipes, toutes réservées aux membres, au départ de 4 lieux
  distincts. Une personne extérieure n'en verrait aucune.
- **Annonces** : 6, toutes réservées aux membres.
- **Lieux** : 81 géolocalisés sur 100, dans 12 équipes ; utiles seulement pour les gérer.

À rouvrir quand plusieurs équipes publieront des sorties publiques à venir depuis des lieux variés.
Préférer alors un ajout ciblé : une carte des lieux dans leur écran de gestion ou une carte des
annonces, chacune sur la liste existante, ou un filtre « autour de moi » sur l'agenda. Si l'endpoint
générique revient malgré tout, il reste non paginé et borné, une requête projetée par type, avec
ces pièges :

- **Lieux** : leur liste est réservée aux personnes qui organisent (`PlaceAccessChecker`), et `Place`
  n'est pas une `TeamEntity` : les filtres de visibilité communs ne s'y appliquent pas.
- **Annonces** : flouter la réponse ne suffit pas, la bbox doit filtrer sur `coarse_location(...)` et
  jamais sur la position exacte (`SEC-8`) ; rendu en secteur, jamais en punaise.
- **Sorties** : pas de position propre, il faut passer par le lieu de départ, regrouper par lieu et
  borner les dates.
