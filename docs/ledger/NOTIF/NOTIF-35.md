---
id: NOTIF-35
title: "Message aux personnes inscrites : e2e à lancer, à voir sur un téléphone"
status: open
size: "S"
kind: tests
e2e: web:written mobile:todo
recette: phone-web:todo ios:todo
priority: P2
verified: 2026-12-24
---

## Reste à faire

`NOTIF-35` **Message aux personnes inscrites : e2e à lancer, à voir sur un téléphone** — la fonction est livrée (`NOTIF-33`). Restent :

- web : les deux cas de `flow-notifications.e2e.ts` (toute la sortie avec signalement, un seul groupe), écrits et jamais lancés ;
- app : aucun test Patrol ne reçoit un message ;
- à l'œil : la fenêtre d'envoi et le message reçu, à 390 px et dans l'app ;
- aide : la capture `notifications-settings` montre encore l'ancien libellé « Sortie modifiée ».
