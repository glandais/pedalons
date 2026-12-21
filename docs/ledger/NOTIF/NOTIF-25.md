---
id: NOTIF-25
title: "Prévenir, au moment d'écrire, qu'un commentaire peut partir dans le salon de l'équipe"
status: out
size: "S"
---

## Écarté

**Écarté le 2026-12-21** (décision du propriétaire) : l'aide et la politique de confidentialité suffisent ; pas de mention sous le champ.

`NOTIF-25` **Prévenir, au moment d'écrire, qu'un commentaire peut partir dans le salon de l'équipe** —
depuis `NOTIF-23`, le texte d'un commentaire de sortie ou de voyage peut être relayé, sans le nom
de la personne qui l'écrit, vers un salon Slack, Discord ou Mattermost choisi par l'équipe. Seules
l'aide (`webhook`, `data-account`) et la politique de confidentialité le disent ; rien sous le champ
de commentaire, sur le site comme dans l'application. Une mention demanderait un indicateur dans
`TeamDetailDto` (l'équipe a un webhook des commentaires actif). À décider : mention sous le champ,
ou l'aide suffit.

Relu le 2026-12-20 : toujours ouvert. `TeamDetailDto` n'a pas d'indicateur de webhook des commentaires (seul
`TeamDashboardAdminDto.commentWebhook` existe, pour les administrateurs), et rien n'a été ajouté sous le champ de
commentaire du site ni de l'application. En production aucune équipe n'a de webhook des commentaires (table vide) :
la question ne se pose pas encore en pratique, ce qui peut peser dans la décision.
