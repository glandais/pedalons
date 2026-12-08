---
id: MIG-18
title: "Une équipe migrée ne peut plus être retirée de Pédalons"
status: done
group: "Autour de la migration"
e2e: none
recette: none
done: 2026-12-08
---

## Livré

`MIG-18` **Un admin de plateforme peut supprimer une équipe migrée** (2026-12-08, contrat `18.6.0`) — décision du propriétaire,
qui revient sur celle de `MIG-5` pour les seuls admins de plateforme : une copie faite « pour voir », jamais basculée, ne
reçoit aucune redirection et n'avait pas d'issue par `DELETE /api/teams/{slug}`. Les admins de l'équipe restent refusés
(`MIGRATED_TEAM`). La console d'administration archivait déjà ces équipes (`toggleTeamDeleted`), sans passer par cette règle :
les deux chemins disent maintenant la même chose. La suppression est une mise à la corbeille, que la console défait. Test :
`TeamResourceTest.deleteTeam_migratedFromBiketeam_isLeftToAPlatformAdmin`.

À ne pas défaire : la garde reste dans `TeamService.delete`, que l'effacement d'un compte emprunte ; seule `deleteTeam` la lève.
Supprimer une équipe déjà basculée envoie ses anciennes adresses vers des 404 : Pédalons ne sait pas distinguer les deux cas.
