---
id: NOTIF-32
title: "Supprimer, dépublier ou rétablir une sortie qui a des personnes inscrites ne prévient personne"
status: open
size: "S"
group: "Évaluation du site par un regard d'organisation de sorties (23 décembre 2026)"
kind: decision
priority: P2
verified: 2026-12-23
---

## Reste à faire

`NOTIF-32` **Supprimer, dépublier ou rétablir une sortie qui a des personnes inscrites ne prévient personne** — la sortie disparaît des listes, ou revient en brouillon, sans un mot aux personnes inscrites, qui peuvent se présenter au départ. À l'inverse, une sortie annulée puis
rétablie et republiée ne dit pas qu'elle a de nouveau lieu. La page d'aide `edit-ride` le dit : « Personne n'est prévenu », « dites-le vous-même aux personnes inscrites ».

Signalé le 2026-12-23 d'après l'aide ; pas essayé.

**À trancher**, pour une sortie à venir avec des personnes inscrites :

1. supprimer ou dépublier prévient comme une annulation (`RIDE_CANCELLED`) ;
2. la confirmation nomme le nombre de personnes inscrites et propose d'annuler plutôt, sans nouvelle notification (le plus simple, recommandé d'abord) ;
3. republier une sortie rétablie prévient les personnes déjà inscrites. La déduplication actuelle (`TYPE:idSujet`) veut qu'une sortie ne s'annonce qu'une fois à l'équipe : il faudrait un
   message à part, aux seules personnes inscrites.
