---
id: NOTIF-25
title: "Prévenir, au moment d'écrire, qu'un commentaire peut partir dans le salon de l'équipe"
status: open
size: "S"
kind: decision
priority: P3
verified: 2026-12-16
---

## Reste à faire

`NOTIF-25` **Prévenir, au moment d'écrire, qu'un commentaire peut partir dans le salon de l'équipe** —
depuis `NOTIF-23`, le texte d'un commentaire de sortie ou de voyage peut être relayé, sans le nom
de la personne qui l'écrit, vers un salon Slack, Discord ou Mattermost choisi par l'équipe. Seules
l'aide (`webhook`, `data-account`) et la politique de confidentialité le disent ; rien sous le champ
de commentaire, sur le site comme dans l'application. Une mention demanderait un indicateur dans
`TeamDetailDto` (l'équipe a un webhook des commentaires actif). À décider : mention sous le champ,
ou l'aide suffit.
