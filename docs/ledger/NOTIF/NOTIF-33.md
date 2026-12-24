---
id: NOTIF-33
title: "Écrire aux personnes inscrites à une sortie, ou à un seul groupe"
status: open
size: "M"
group: "Évaluation du site par un regard d'organisation de sorties (23 décembre 2026)"
kind: code
priority: P2
verified: 2026-12-24
---

## Reste à faire

`NOTIF-33` **Écrire aux personnes inscrites à une sortie, ou à un seul groupe** — une personne qui organise n'a que les commentaires et les publications pour dire « rendez-vous déplacé côté parking » ou « rythme abaissé pour le groupe B ». Les changements
de vitesse, de lieu d'arrivée, de texte et de capitaine ne préviennent personne non plus, et c'est voulu : tout notifier ferait du bruit.

Signalé le 2026-12-23. **Décidé par le propriétaire le 2026-12-24** : un message court aux personnes inscrites, à toutes ou à un seul groupe, depuis la page de la sortie, reçu en boîte de réception et en push.
Écarté : la case « Prévenir les personnes inscrites » à la modification, que le message couvre.

À cadrer en codant : une limite d'envoi, le signalement d'un message (`MOD`), le relais dans la messagerie de l'équipe, et le refus par type de notification. L'e-mail reste coupé (`NOTIF-2`). Un nouveau
`NotificationType` n'est pas lisible par la version en service pendant un déploiement : à traiter en deux temps, ou autrement (`NOTIF-32`).
