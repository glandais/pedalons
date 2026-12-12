---
id: SEC-57
title: "Un jeton d'application peut poser le webhook d'équipe, changer un rôle, supprimer l'équipe"
status: open
size: "S"
group: "Authentification : défauts relevés par l'audit du 2026-12-12"
kind: code
priority: P2
e2e: none
verified: 2026-12-12
---

## Reste à faire

`SEC-57` **Un jeton d'application peut poser le webhook d'équipe, changer un rôle, supprimer l'équipe** — `backend/SECURITY.md` réserve `@MemberSessionOnly` à ce qui survit à la révocation d'une application ; plusieurs opérations y échappent. `TeamWebhookResource` (lire, poser, retirer, tester le webhook) et `TeamMemberResource` (changer un rôle, retirer un membre) n'ont pas l'annotation : une application autorisée par un admin d'équipe peut poser un webhook ou promouvoir un compte, et les deux restent après sa révocation. Même constat, relu le 12 décembre 2026, pour `DELETE /api/teams/{teamSlug}` et `PATCH …/slug` (`TeamResource`), et pour `PushDeviceResource` (l'appareil de notification est rattaché à la personne, pas à la session). Mesuré en production le 12 décembre 2026 : une seule session d'application vivante, d'une personne ; à fermer avant que des tiers en déclarent (`API-201`). Test à étendre : celui d'`API-203`.
