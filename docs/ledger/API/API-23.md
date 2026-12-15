---
id: API-23
title: "`updatedAt` en liste + `?updatedSince=`"
status: open
size: "M"
group: "Cache, fraîcheur et images — quatre briques indépendantes"
kind: code
priority: P3
e2e: none
recette: none
verified: 2026-12-15
---

## Reste à faire

`API-23` **`updatedAt` en liste + `?updatedSince=`** — codé (voir « Livré »), contrat `21.6.0`. Reste :

- **Les tests backend, avant la fusion** : `cd backend && mvn test -Dtest='UpdatedSinceResourceTest,RideVersionTest,PublicationQueryCountTest,RouteQueryCountTest'`,
  puis la suite complète (la CI de la PR). L'entrée se ferme quand ils passent.
- Aucun client ne consomme encore le filtre ; les clients générés et leurs fixtures de test ont seulement
  reçu le champ.

## Livré

Le 2026-12-15, contrat `21.6.0`. Décidé le même jour : resynchronisation complète plutôt que tombstones,
et les six listes ci-dessous. Décisions à ne pas défaire :

- **Suppressions : resynchronisation complète périodique**, pas de tombstone. Le filtre ne rend que
  ce que la liste rendait déjà, restreint par date. Argument décisif : un élément sort aussi de la vue
  d'un client *sans* être supprimé (visibilité `PUBLIC` → `TEAM`, départ de l'équipe, retour en
  brouillon, équipe supprimée) ; aucune tombstone ne le dit, la resynchro complète reste donc
  nécessaire de toute façon. Effet de bord documenté : un administrateur d'équipe, qui voit déjà les
  supprimés dans les listes de son équipe (publications, parcours), les reçoit avec `deleted: true`.
  Les annonces n'incluent jamais les supprimées (`AdService.listAds` ne passe pas `includeDeleted`).
- **Sémantique inclusive**, `updatedAt >= updatedSince`, comme `from` : un doublon est sans danger,
  un oubli est silencieux. La description du paramètre conseille de repartir de l'en-tête `Date` (ou du
  plus grand `updatedAt` reçu) moins quelques minutes.
- **Lecture** par `QueryInstants.parse` : instant ISO-8601 avec `Z` ou décalage ; date seule, heure
  sans décalage, `+` non encodé devenu espace, valeur vide → 400 `BAD_REQUEST` ; date future → 200,
  liste vide ; absent → comportement inchangé.
- **Endpoints** : `listPublications`, `listAllPublications`, `listMyParticipations`, `listRoutes`,
  `listAllRoutes`, `listAds`, par une clause unique dans `TeamEntityRepository.getPedalonsQuery`
  (`TeamEntityQueryInterface.updatedSince()`). Ordre et pagination inchangés.
- **Champ** `updatedAt` requis sur `RideDto`, `PostDto`, `TripDto`, `RouteDto` (vues `FULL` et
  `COMPACT`) ; `AdDto` l'avait déjà (sa description disait « Creation timestamp », corrigée). Sens :
  dernière écriture du contenu propre de l'entité — compteurs, météo, vignettes, état d'altitude et
  champs propres à l'appelant changent sans lui. Aucune requête en plus.
- **Sorties** : `RideService.raiseVersion` pose `updatedAt` avant le flush, pour qu'un enregistrement
  qui ne change qu'un groupe fasse bouger `updatedAt` avec `version` (le seul
  `PESSIMISTIC_FORCE_INCREMENT` n'écrit que la colonne de version). Le verrou reste en filet (`WEB-253`).
- Pas d'index sur `updated_at`, pas de migration ; la clause ne fait que restreindre la visibilité.

## Écarté

- Tombstones complets : fuite possible d'un contenu supprimé par la modération, contrat majeur.
- Champ `deletedIds` dans les réponses : possible plus tard sans rupture (champ facultatif).
- Champ `syncedAt` dans les réponses : l'en-tête `Date` donne la même chose.
- `sortBy=updatedAt` et pagination par curseur : utiles seulement à un vrai client de synchro.
- Étendre à commentaires (non modifiables), participants et membres (`API-144`, `PublicUserDto`
  partagé), lieux, équipes, notifications : sans consommateur.
- Faire bouger le `updatedAt` d'un voyage quand seule une étape change : laissé à une entrée suivante.
