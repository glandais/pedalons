---
id: SEC-54
title: "Une demande d'envoi liée au compte n'est bornée que par adresse de destination"
status: done
size: "S"
e2e: none
recette: none
done: 2026-12-07
---

## Livré

| ID | Priorité (audit) | Audit | Sévérité | Constat |
|---|---|---|---|---|
| `SEC-54` | — | relu avec `SEC-41` | Faible | Une demande d'envoi liée au compte n'est bornée que par adresse de destination |

La limite des demandes de changement d'adresse (`POST /api/auth/email/change-request`) ne comptait
que les demandes vers la même adresse : 3 par fenêtre de 5 minutes. Un compte connecté qui changeait
d'adresse à chaque demande pouvait donc faire partir autant de mails qu'il voulait, vers des
personnes sans lien avec le site, aux dépens de la réputation d'envoi du domaine.

Correctif, sans changement de contrat ni migration :

- `AuthService.createEmailChangeToken` compte aussi les demandes **par compte**, toutes adresses
  confondues (`AuthTokenRepository.countRecentByUserAndType`) : 5 par heure, réglables par
  `pedalons.auth.email-change.max-per-window` et `pedalons.auth.email-change.rate-limit-window-minutes`.
  La limite par adresse reste : elle protège une boîte, celle par compte protège le domaine.
- Au-delà, le mail est retenu sans le dire, comme pour la limite par adresse : la réponse reste 200,
  et le dernier lien envoyé reste valable.
- La ligne du compte est verrouillée avant de compter
  (`UserRepository.findActiveByIdAndDomainForUpdate`), comme `SEC-35` le fait pour les codes : deux
  demandes simultanées du même compte ne passent plus ensemble et ne laissent qu'un lien vivant.
- `confirmEmailChange` prend le même verrou avant de consommer le lien, puis relit le lien : une
  demande plus récente a pu l'invalider pendant l'attente.

Tests : `requestEmailChange_toManyAddresses_isLimitedPerAccount` et
`requestEmailChange_toOneAddress_isLimitedAcrossAccounts` dans `AuthResourceTest`, et
`EmailChangeRateLimitRaceTest` pour les demandes simultanées.

À ne pas défaire : les deux limites ensemble, et l'ordre des verrous, le compte puis le jeton. Dans
l'autre ordre, une confirmation et une nouvelle demande s'interbloquent.

Le quota voisin des messages d'annonces est traité dans `SEC-49`, la réinitialisation du mot de passe
dans `SEC-39`.
