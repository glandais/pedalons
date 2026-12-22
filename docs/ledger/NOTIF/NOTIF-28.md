---
id: NOTIF-28
title: "Une personne inscrite entre deux modifications fusionnées est prévenue si la sortie qu'elle a rejointe a changé"
status: done
done: 2026-12-22
e2e: none
recette: none
---

## Livré

`NOTIF-28` **Une personne inscrite entre deux modifications fusionnées est prévenue si la sortie qu'elle a rejointe a changé** (2026-12-22, contrat inchangé, même mécanisme et même migration que `NOTIF-27`). La sortie était comparée, pour tout le monde, à l'état d'avant la première modification : qui s'inscrivait entre un changement d'heure et son annulation gardait la mauvaise heure, et un groupe créé pendant l'attente puis déplacé ne prévenait personne.

Désormais une personne inscrite pendant l'attente (`RideParticipation.registeredAt`) est comparée aussi à l'état dans lequel elle s'est inscrite, celui d'avant la modification suivante. La comparaison au premier état reste faite, parce que la page a pu être ouverte avant : une annonce superflue, mais juste, reste donc possible. Un état déjà passé à l'inscription ne compte pas. Changer de groupe crée une inscription et suit la même règle. Tests : `NotificationPhase5Test` (`joinedBetweenAnEditAndItsUndo_isTold`, `joinedAfterAnEditAndItsUndo_isNotTold`, `groupCreatedMeanwhile_thenRetimed_tellsItsRider`).
