---
id: NOTIF-24
title: "Le JSON générique du webhook d'équipe ne nomme plus la personne qui annule ou modifie une sortie"
status: done
size: "XS"
done: 2026-12-16
---

## Livré

`NOTIF-24` **Le JSON générique du webhook d'équipe ne nomme plus la personne qui annule ou modifie une sortie** (2026-12-16, contrat inchangé : ce JSON n'est pas dans l'OpenAPI) — `TeamWebhookMessages.forEvent`, format `GENERIC`, écrivait `actorName` ; un `RIDE_CANCELLED`, un `TRIP_CANCELLED` ou un `RIDE_UPDATED` envoyait donc le nom d'un membre à une adresse lue hors de Pédalons, contre la règle d'`API-144`. La clé n'est plus écrite du tout, comme dans le webhook des commentaires (`NOTIF-23`) ; le champ reste sur l'événement, pour la boîte et l'e-mail. Les messages déjà en file en profitent aussi, le JSON étant écrit à l'envoi. Test : `NotificationPhase5UnitTest.webhook_neverNamesWhoActed_inAnyFormat` (les quatre formats, les deux langues), écrit et compilé, pas encore lancé. **À ne pas défaire** : aucun texte `<TYPE>.webhook.*` ne doit contenir `{actor}`.
