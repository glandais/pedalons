---
id: NOTIF-32
title: "Supprimer, dépublier ou rétablir une sortie qui a des personnes inscrites ne prévient personne"
status: done
size: "S"
group: "Évaluation du site par un regard d'organisation de sorties (23 décembre 2026)"
done: 2026-12-24
---

## Livré

`NOTIF-32` **Supprimer, dépublier ou rétablir une sortie qui a des personnes inscrites ne prévient personne** — la sortie disparaissait sans un mot, et une sortie rétablie ne disait pas qu'elle avait de nouveau lieu.
Pour une sortie publiée, à venir, avec des personnes inscrites (API `22.9.0`) :

- **confirmation**, site et app : elle donne le nombre de personnes inscrites et propose d'annuler plutôt (`RideRemovalMessage`, `ride_removal_confirm.dart`) ;
- **suppression ou dépublication** : les personnes inscrites reçoivent `RIDE_CANCELLED`, aussitôt pour une suppression, après 5 minutes pour une dépublication, rien si la sortie est de nouveau publiée d'ici l'envoi.
  Le sujet est l'équipe et le lien ouvre son agenda, la page de la sortie n'étant plus lisible ;
- **retour** (republication à la main ou programmée, restauration d'une sortie supprimée publiée) : `RIDE_UPDATED` avec `NotificationChange.REINSTATED`, « La sortie a de nouveau lieu », aux seules personnes encore
  inscrites à qui l'annulation avait été notifiée ;
- une seconde annulation prévient de nouveau : la clé de la première, une fois envoyée, est rendue à l'annulation suivante.

Décisions à ne pas défaire :

- pas de nouveau `NotificationType` : la version en service pendant un déploiement ne saurait pas le lire en base, alors qu'elle ignore un `NotificationChange` inconnu ;
- « à venir » se lit sur `ride.dateTime` des deux côtés, clients et serveur (le changer va avec `API-343`) ;
- la clé d'un retrait (`RIDE_CANCELLED:id:DELETED`, `:UNPUBLISHED`) porte un second deux-points : la purge d'une sortie s'en sert pour garder ces notifications ;
- `NotificationPublisher.waitForFanOuts` : sans ce verrou, un retour publié pendant l'envoi de l'annulation ne trouve personne à prévenir ;
- ni le retrait ni le retour ne vont dans la messagerie de l'équipe ; l'annonce à toute l'équipe reste unique ; les voyages sont inchangés.

Limites connues : une sortie retirée par la modération ne prévient personne ; une parution programmée en retard de plus de 15 minutes reste muette (`API-287`) ; une purge avant l'envoi perd le message ; le nombre
affiché compte aussi la personne qui agit, qui ne reçoit rien. La confirmation à trois boutons n'a pas été vue à l'œil à 390 px.

Tests : `RideWithdrawalNotificationTest`, `NotificationTextsTest`, `NotificationEventTest`, `rideRemoval.test.ts`, `usePublicationStatusActions.test.tsx`, `CardActions.test.tsx`, `ride_manage_registered_test.dart`,
`ride_editor_page_test.dart`. Aide `edit-ride` à jour.
