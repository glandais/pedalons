---
id: API-23
title: "`updatedAt` en liste + `?updatedSince=`"
status: open
size: "M"
group: "Cache, fraîcheur et images — quatre briques indépendantes"
kind: decision
priority: P3
e2e: none
recette: none
verified: 2026-12-15
---

## Reste à faire

`API-23` **`updatedAt` en liste + `?updatedSince=` (M)** — c'est ce qui rend une synchro
incrémentale possible. **À décider avant de coder** : `updatedSince` ne dit rien des
suppressions. Soit des tombstones (`deleted_at` interrogeable), soit une resynchronisation
périodique complète.

## Proposé sur la branche (non fusionné)

Codé le 2026-12-15 sur la branche `sleepytoken/2026-12-14-api-23-updatedat-dans-les-listes-et-filt`
(contrat `21.2.0`), en attente de ta décision : rien n'est fusionné ni poussé. Le raisonnement complet
est dans `GRILL.md` à la racine de ce worktree (hors Git).

**Choix faits**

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

**Écarté**

- Tombstones complets : fuite possible d'un contenu supprimé par la modération, contrat majeur.
- Champ `deletedIds` dans les réponses : possible plus tard sans rupture (champ facultatif).
- Champ `syncedAt` dans les réponses : l'en-tête `Date` donne la même chose.
- `sortBy=updatedAt` et pagination par curseur : utiles seulement à un vrai client de synchro.
- Étendre à commentaires (non modifiables), participants et membres (`API-144`, `PublicUserDto`
  partagé), lieux, équipes, notifications : sans consommateur.
- Faire bouger le `updatedAt` d'un voyage quand seule une étape change : laissé à une entrée suivante.

**Reste**

- Lancer les tests backend : `cd backend && mvn test -Dtest='UpdatedSinceResourceTest,RideVersionTest,PublicationQueryCountTest,RouteQueryCountTest'`.
- Trancher (suppressions, périmètre des listes), puis fusionner et passer l'entrée `done`.
- Aucun client ne consomme encore le filtre ; les clients générés et leurs fixtures de test ont
  seulement reçu le champ.
