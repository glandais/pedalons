---
id: SEC-64
title: "Énumération des comptes (L3) : reste à trancher la réponse de l'inscription et du changement d'adresse"
status: open
size: "M"
kind: decision
priority: P3
e2e: none
recette: none
verified: 2026-12-21
---

## Reste à faire

`SEC-64` **Énumération des comptes : l'inscription et le changement d'adresse** (audit L3, sévérité faible, scindé de
`SEC-12`) — les deux répondent encore `EMAIL_ALREADY_EXISTS`. À trancher :

- **répondre comme pour une adresse libre**, et écrire au titulaire « vous avez déjà un compte », sous la même limite
  d'envoi que `SEC-59` : la personne qui a oublié son compte l'apprend par e-mail, plus à l'écran ; demande un modèle
  d'e-mail, les textes des deux clients et leurs tests ;
- **ou garder le message à l'écran**, et passer l'entrée en « Écarté » avec ce motif.

## Livré

`SEC-64` **La connexion ne dit plus si une adresse a un compte** (21 décembre 2026) — **contrat `22.3.1`**, correctif :
`PasskeyAuthenticationRequest.email` est déprécié et ignoré.

- **Passkeys** : `PasskeyService.generateAuthenticationOptions` rend les mêmes options à tout le monde, sans
  `allowCredentials`, et n'efface plus les défis en cours d'une adresse. Le site et l'app n'envoyaient déjà pas d'e-mail.
- **Mot de passe** : une adresse inconnue ou un compte sans mot de passe coûte aussi un bcrypt
  (`AuthService.spendABcrypt`).
- **Code par e-mail et mot de passe oublié** : l'e-mail part après la réponse (`AuthMailSender`, un fil virtuel par
  envoi) ; un échec est journalisé, comme avant. À l'arrêt du serveur, les envois en cours ont dix secondes pour finir.

Tests : `PasskeyResourceTest.getAuthenticationOptions_tellNothingAboutTheAddress`,
`PasskeyServiceTest.generateAuthenticationOptions_shouldCreateAnAnonymousChallenge`,
`AuthServiceTest.loginWithPassword_withNoHashToCompare_stillSpendsABcrypt`, `AuthMailSenderTest`. Les autres tests
envoient dans l'appel (`InlineAuthMailSender`). **À ne pas défaire** : l'inscription, elle, attend l'envoi, parce
qu'elle doit dire que l'e-mail n'est pas parti (`EMAIL_NOT_SENT`) ; ce qui vient de la requête (site, langue) se lit
avant de confier l'envoi à `AuthMailSender`. Reste un écart de quelques écritures en base entre une adresse connue et
une inconnue, accepté.
