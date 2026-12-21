---
id: NOTIF-11
title: "Une modification de sortie ramenée à son état d'avant pendant l'envoi du `RIDE_UPDATED` est annoncée"
status: done
done: 2026-12-22
e2e: none
recette: none
---

## Livré

`NOTIF-11` **Une modification de sortie ramenée à son état d'avant pendant l'envoi du `RIDE_UPDATED` est annoncée** (2026-12-22, contrat inchangé, sans migration). L'entrée demandait de rejouer le modèle `CoalesceRace` sur le correctif exact de `NOTIF-10` ; adapté (`FIX=4`, réinsertion comprise), il violait encore l'invariant, avec un seul dispatcher et sans panne, et deux tests l'ont reproduit sur le code.

Le défaut : la réservation rendait la clé, donc une modification B faite avant que le fan-out lise la sortie mettait en file son propre événement, avec comme « état d'avant » un état que les inscrits n'avaient jamais reçu (le fan-out leur annonçait déjà B). Si une modification C ramenait ensuite la sortie à cet état, l'événement de B ne voyait aucun changement et était ignoré : les inscrits gardaient l'heure de B. Variante : B annule A avant la lecture, C refait A, et personne n'est prévenu. La fenêtre, très courte en temps normal, durait au moins une minute quand un fan-out était à réessayer.

Désormais la clé reste tenue jusqu'au commit du fan-out, qui verrouille sa ligne (`NotificationEventRepository.lockClaimed`) avant de lire quoi que ce soit de la sortie. Une modification se fusionne dans un événement PENDING ou PROCESSING en le verrouillant jusqu'à son commit (`foldIntoUnfinished`, qui remet aussi ses essais à zéro) ; si le fan-out est en cours, elle l'attend, puis met en file son propre événement, dont l'état d'avant est celui qui vient d'être lu. Le modèle (`FIX=5`) tient sur tout son espace d'états : quatre modifications, deux dispatchers, pannes et échecs réessayés. Tests : `RideUpdatedFoldIntoClaimedEventRaceTest`.

**À ne pas défaire** : `lockClaimed` avant toute lecture du sujet, et la clé rendue au commit du fan-out, pas à la réservation. Cela remplace la règle inverse de `NOTIF-10` ; tenir la clé n'est sûr que grâce à ce verrou. `FIX=3` (marquer la ligne et la remettre en file) tenait aussi, mais demandait une colonne, et une ligne déjà annoncée porte ses notifications : elle ne peut pas repartir.

Limites connues : enregistrer une sortie, ou signaler un contenu, attend la fin du fan-out en cours sur ce même sujet ; pendant la minute d'un déploiement roulant, l'ancienne version, qui ne sait pas se fusionner dans un événement PROCESSING, peut encore perdre une modification.
