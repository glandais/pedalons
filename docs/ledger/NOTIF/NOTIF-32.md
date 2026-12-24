---
id: NOTIF-32
title: "Supprimer, dépublier ou rétablir une sortie qui a des personnes inscrites ne prévient personne"
status: open
size: "S"
group: "Évaluation du site par un regard d'organisation de sorties (23 décembre 2026)"
kind: code
priority: P2
verified: 2026-12-24
---

## Reste à faire

`NOTIF-32` **Supprimer, dépublier ou rétablir une sortie qui a des personnes inscrites ne prévient personne** — la sortie disparaît des listes, ou revient en brouillon, sans un mot aux personnes inscrites, qui peuvent se présenter au départ. À l'inverse, une sortie annulée puis
rétablie et republiée ne dit pas qu'elle a de nouveau lieu. La page d'aide `edit-ride` le dit : « Personne n'est prévenu », « dites-le vous-même aux personnes inscrites ».

Signalé le 2026-12-23 d'après l'aide ; pas essayé.

**Décidé par le propriétaire le 2026-12-24**, pour une sortie à venir avec des personnes inscrites, les deux à la fois :

- la confirmation de suppression ou de dépublication nomme le nombre de personnes inscrites et propose d'annuler plutôt ;
- si l'on continue, supprimer ou dépublier prévient les personnes inscrites comme une annulation (`RIDE_CANCELLED`).

À faire aussi : la page d'aide `edit-ride`, dans les deux langues, et la même confirmation dans l'app.

**Reste à trancher**, sans bloquer ce qui précède : republier une sortie rétablie prévient-il les personnes déjà inscrites ? La déduplication actuelle (`TYPE:idSujet`) veut
qu'une sortie ne s'annonce qu'une fois à l'équipe : il faudrait un message à part, aux seules personnes inscrites.
