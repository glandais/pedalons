---
id: NOTIF-27
title: "Une personne inscrite qui modifie la sortie est prévenue de la modification suivante d'une autre"
status: done
done: 2026-12-22
e2e: none
recette: none
---

## Livré

`NOTIF-27` **Une personne inscrite qui modifie la sortie est prévenue de la modification suivante d'une autre** (2026-12-22, contrat inchangé, migration `V141__notification_event_folded_edits.sql`). Un `RIDE_UPDATED` ne gardait que l'état d'avant la première modification et l'auteur de celle-ci : si une seconde personne modifiait la sortie dans les cinq minutes, la première, écartée des destinataires, n'en savait rien ; et si la seconde annulait la première, l'événement était ignoré.

Désormais chaque modification fusionnée s'ajoute à l'événement (`notification_events.folded_edits`, `FoldedEdit` : auteur, instant, état d'avant), dans l'instruction même qui verrouille la ligne (`foldIntoUnfinished`). `NotificationRecipientResolver.resolveUpdate` compare ensuite personne par personne, sans requête de plus : l'état qui suit sa propre dernière modification, sinon le premier. Qui a fait la dernière modification n'est pas prévenu. L'événement ne nomme plus d'auteur quand il y en a plusieurs. Tests : `NotificationPhase5Test` (section « folded edits, several actors »).

**À ne pas défaire** : l'ajout et le verrou dans une seule instruction (`NOTIF-11`) ; la liste de changements de l'événement, que lit le webhook d'équipe, reste l'effet net dès que la date ou le lieu de la sortie ont bougé, même si une personne reçoit autre chose. Vider `actor_id` à la fusion a été écarté : une modification annulée restait ignorée, et la dernière personne était prévenue de son propre geste.

Limite connue : pendant la minute d'un déploiement roulant, une fusion faite par l'ancienne version n'est pas ajoutée à la liste.
