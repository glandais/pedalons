---
id: SEC-39
title: "Deux autres émissions de jetons par e-mail gardent le motif compter-puis-insérer que `SEC-35` a fermé pour…"
status: done
e2e: none
recette: none
done: 2026-12-07
---

## Livré

| ID | Priorité (audit) | Audit | Sévérité | Constat |
|---|---|---|---|---|
| `SEC-39` | — | Suite de `SEC-35` | Faible | Deux autres émissions de jetons par e-mail gardent le motif compter-puis-insérer que `SEC-35` a fermé pour les codes à usage unique |

Les deux émissions étaient le changement d'adresse, sérialisé par compte avec `SEC-54`, et la
réinitialisation du mot de passe, traitée ici. `AuthService.createPasswordResetToken` comptait les
demandes récentes, invalidait les liens vivants puis insérait le nouveau, sans verrou. Des demandes
simultanées dépassaient donc la limite de 3 mails par fenêtre de 5 minutes et laissaient plusieurs
liens valables à la fois.

Correctif, sans changement de contrat ni migration :

- `createPasswordResetToken` charge le compte avec `UserRepository.findByEmailAndDomainForUpdate`
  avant de compter. Le mail part toujours après le commit, et une adresse inconnue ne verrouille
  rien : la réponse reste la même.
- `resetPassword` verrouille le compte avant de consommer le lien, puis relit le lien, qu'une demande
  plus récente a pu invalider pendant l'attente. `confirmEmailChange` fait de même, par la même
  méthode (`lockAccountThenRecheck`). Un compte supprimé entre-temps est refusé.

Tests : `PasswordResetRateLimitRaceTest` (limite, un seul lien vivant, lien suivi pendant une nouvelle
demande) ; `EmailChangeRateLimitRaceTest` pour le changement d'adresse.

À ne pas défaire : l'ordre des verrous, le compte puis le jeton, dans l'émission comme dans la
consommation d'un lien. Dans l'autre ordre, les deux s'interbloquent.
