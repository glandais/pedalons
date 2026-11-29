---
id: SEC-41
title: "Une demande en cours sur un attribut d'identité survit à la récupération du compte"
status: done
e2e: none
recette: none
done: 2026-11-29
---

## Livré

| ID | Priorité (audit) | Audit | Sévérité | Constat |
|---|---|---|---|---|
| `SEC-41` | 1 | Nov. C1 | Moyenne | Une demande en cours sur un attribut d'identité survit à la récupération du compte |

Une demande de changement d'adresse e-mail restait valable 24 h après une réinitialisation du mot
de passe ou un « déconnecter partout ». Son lien, envoyé à la nouvelle adresse et confirmé sans
session (`POST /api/auth/confirm-email-change`), pouvait donc encore changer l'adresse du compte.
Quelqu'un qui avait eu une session ouverte gardait ainsi la main sur le compte après la
récupération : il prenait l'adresse, puis réinitialisait le mot de passe lui-même. Par ailleurs,
une nouvelle demande n'invalidait que les demandes faites vers la même adresse ; plusieurs liens
vers des adresses différentes restaient donc valables en même temps.

Correctif, sans changement de contrat :

- `AuthTokenRepository.invalidateByUserAndType` invalide les jetons vivants d'un type **par
  compte**, et non plus par adresse.
- `AuthService.resetPassword` et `AuthService.logoutAll` invalident les jetons `EMAIL_CHANGE` du
  compte dans la transaction qui révoque les sessions.
- `createEmailChangeToken` invalide toute demande précédente du compte : il n'y a plus qu'une
  demande en cours par compte, la dernière. La limite d'envoi reste comptée par nouvelle adresse.

Tests dans `AuthResourceTest` : `confirmEmailChange_afterAPasswordReset_isRefused`,
`confirmEmailChange_afterLogoutAll_isRefused` et
`requestEmailChange_toASecondAddress_spendsTheFirstLink`.

À ne pas défaire : la révocation des sessions et l'invalidation des demandes d'adresse en cours
vont ensemble. Tout nouveau geste de récupération (ou tout nouveau jeton qui modifie l'identité du
compte) doit invalider les deux.
