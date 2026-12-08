---
id: OPS-4
title: "Les quatre gabarits d'invitation en production : les recevoir"
status: done
group: "Recette du backend en conditions réelles"
done: 2026-12-08
e2e: web:green
---

## Livré

`OPS-4` **Les quatre gabarits d'invitation : reçus et relus** (2026-12-08) —
`team-invitation.{fr,en}` et `team-invitation-signup.{fr,en}` ont été envoyés depuis **staging** vers
une boîte Gmail du propriétaire, par un compte de démonstration, et non depuis la production : même relais
Scaleway TEM, même expéditeur, et aucun écart entre les deux versions déployées sur les gabarits et le
code d'envoi. Les quatre sont arrivés en boîte de réception en quelques secondes ; SPF, DKIM et DMARC
passent (lu sur l'un d'eux). Objet, personne qui invite, équipe, accents, version HTML et version texte
sont corrects, et les quatre liens menaient à la bonne invitation. Un compte existant reçoit la langue
de sa préférence même quand la personne qui invite navigue dans l'autre. Le HTML a été lu à la source,
pas regardé dans un client de messagerie. Les quatre invitations ont été révoquées ensuite.

**Défaut trouvé et corrigé** : le mail annonçait « expire dans 13 jours » pour une invitation de 14,
`TeamInvitationEmailService` tronquant les 13,99 jours restants à l'instant de l'envoi. La durée est
arrondie au jour supérieur ; couvert par
`TeamInvitationServiceTest.invite_shouldAnnounceTheFullValidity`.

**À ne pas défaire** : si le relais refuse le message, `POST …/invitations` répond
500 `TEAM_INVITE_DELIVERY_FAILED`, délibérément, plutôt qu'un `INTERNAL_ERROR` opaque, et la
transaction est annulée : aucune invitation fantôme ne subsiste.
