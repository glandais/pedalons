---
id: SEC-64
title: "Une adresse e-mail ne révèle plus si elle a un compte : L3"
status: done
size: "M"
done: 2026-12-21
e2e: none
recette: none
---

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

**L'inscription et le changement d'adresse non plus** (21 décembre 2026) — **contrat `22.4.0`** : ni
`400 EMAIL_ALREADY_EXISTS` à l'inscription, ni `409` à la demande de changement d'adresse. Une adresse prise suit le
chemin d'une adresse libre : même réponse, mêmes limites (`SEC-59`, `SEC-54`), même envoi pendant la requête, échec
compris. Son titulaire reçoit « Vous avez déjà un compte » (modèle `account-exists`), avec les liens de connexion et de
mot de passe oublié. La ligne `auth_tokens` écrite pour le comptage naît consommée (`AuthService.persistSpentToken`) :
ni migration, ni nouveau type de jeton. Le site et l'app disent « Un e-mail vient de partir à … Il vous dit comment
continuer. »

Tests : `AuthResourceTest` (inscription avec une adresse prise, `requestEmailChange_toATakenAddress_onlyTellsItsHolder`),
`AuthServiceTest.register_withATakenAddress_mailsItsHolderWithinTheSameLimit`,
`RegisterRateLimitRaceTest.concurrentSignUpsWithATakenAddress_stayWithinTheLimit`,
`RegisterMailFailureTest.aTakenAddressFailsAlike`, e2e `flow-account.e2e.ts`. **À ne pas défaire** : le contrôle
« adresse prise » vient **après** les limites, qui restent les mêmes dans les deux cas (une limite plus stricte se
verrait) ; le nom saisi au formulaire n'entre pas dans ce mail, sinon n'importe qui ferait écrire son texte à un
membre ; `EMAIL_ALREADY_EXISTS` reste levé par le lien d'un changement d'adresse, dont la boîte est alors prouvée.
Accepté : depuis le site d'une équipe, ce mail ramène au site principal, sans retour vers l'équipe.
