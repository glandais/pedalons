---
id: ISSUE-11
title: "App mobile : signaler un problème et remonter les erreurs sans session"
status: open
size: "S"
priority: P3
e2e: mobile:green
recette: android:done ios:done
kind: code
verified: 2026-12-21
---

## Livré

`ISSUE-11` **L'app signale et remonte ses erreurs sans session** (2026-12-12, contrat `19.0.1`, descriptions seules).
Avant, l'app n'envoyait rien sans session et le backend répondait 401 à toute plateforme autre que `WEB` : une erreur
sur l'écran de connexion n'arrivait que par e-mail. Les deux endpoints de `/api/feedback` sont ouverts à `ANDROID` et
`IOS` sans session, sous les **mêmes compteurs** que le site (par adresse en mémoire, par domaine en base, 3 issues
« visiteurs » par jour) : un domaine a un seul quota, site et app confondus.

- **Version** : celle d'une app sans session est gardée si elle a la forme `X.Y.Z`, sinon `unknown`, et **montrée sans
  jamais être crue** (`FeedbackService.trustedVersion`) : ni dans `signature.versions`, ni en `regressionVersion`, ni par
  `ErrorOccurrenceRepository.findVersions` à la fermeture. Conséquence acceptée : une régression vue seulement par des
  personnes sans session dans l'app ne rouvre l'issue qu'au premier membre qui la rencontre.
- **Vie privée** : `VisitorRedactor` réduit le contexte d'une app à la plateforme, la version, le système et sa version
  majeure (`Android 15`, `iOS 18`), le premier segment de l'écran et la langue — ni modèle, ni build, ni fuseau, ni
  équipe — et lit la flèche du journal de l'app (`GET /api/x → 404 CODE`). L'app réduit déjà avant l'envoi
  (`mobile/lib/core/logging/visitor_context.dart`), pour que l'aperçu dise vrai.
- **App** : la liaison du rapporteur a trois états (auth en cours d'initialisation : la file attend ; membre ; sans
  session : envoi réduit par le client Dio sans intercepteur d'auth), réduction faite **à l'envoi** ; la feuille
  « Signaler un problème » sans session dit qu'on ne pourra pas répondre et exige un message sauf pour un bug dont
  l'erreur est jointe ; un bouton « Signaler un problème » sur l'écran de connexion ; la question du plantage précédent
  se pose dès l'auth initialisée ; le réglage des rapports automatiques en tête de la politique de confidentialité
  embarquée. Politique de confidentialité (fr, en) et `support.*.md` mises à jour.

Couvert par `FeedbackVisitorResourceTest` (cas `theApp_*`, `anApps*`), `VisitorRedactorTest` et, côté app,
`visitor_context_test.dart`, `error_reporter_binding_test.dart`, `feedback_sheet_test.dart`,
`login_report_problem_test.dart`, `auto_error_reports_card_test.dart`.

**À ne pas défaire** : la version d'une app sans session ne compte jamais pour rouvrir une issue ; `VisitorRedactor`,
`visitorContext.ts` et `visitor_context.dart` changent ensemble ; sans session, l'app envoie sans jeton ; la réduction
se fait à l'envoi, pas à la capture. Le backend `19.0.1` sort avant tout build de l'app qui contient ce changement.

## Reste à faire

**Décidé le 2026-12-21** (propriétaire) : voir les deux ajouts ci-dessous ; le complément de la politique de confidentialité pour l'app est validé tel quel.

- **« Signaler un problème » sur les autres pages d'authentification** (mot de passe oublié, réinitialisation, vérification
  d'e-mail), le bouton de l'écran de connexion.
- **Un lien vers la politique de confidentialité en mode connexion**, où le réglage des rapports automatiques n'est
  aujourd'hui accessible que par « Créer un compte ».

Le 2026-12-12 : suite backend complète verte sur optiplex (5647 tests) ; Patrol `report_problem_test.dart` vert sur le simulateur iOS et sur le Pixel 6a. Recette Android
(Pixel 6a, sombre, français) sur la pile e2e puis sur **staging** (19.0.1), et iOS (simulateur, clair, anglais) sur la
pile e2e : déconnexion ; « Signaler un problème » de l'écran de connexion montre l'avis ; l'aperçu dit plateforme,
version, `Android 17` / `iOS 26`, `/connexion`, langue, ni modèle ni équipe ; l'envoi remercie ; sur staging le 4ᵉ dans
l'heure répond « Réessayez dans 59 minutes, votre texte est conservé » (la pile e2e relève ce quota à 1000,
`docker-compose.e2e.yml`, d'où quatre envois acceptés là) ; en tête de « Politique de confidentialité » (depuis « Créer
un compte »), le réglage des rapports automatiques se coupe et se rallume ; staging a ouvert les issues #29 à #31 du
dépôt de retours avec les labels `bug`, `feedback`, `android`, `staging.pedalons.fr`, `visitor`, le corps sans
modèle ni équipe (« Membre : Sans session »). Vu en passant : en mode « Créer un compte », le titre de la page reste
« Connexion ».

Relu le 2026-12-20 : le code livré est toujours en place (`FeedbackService`, `VisitorRedactor`, `mobile/lib/core/logging/visitor_context.dart` ; contrat servi en production 21.25.0, au-delà de 19.0.1). Les deux points de « Reste à faire » attendaient alors une relecture et une décision, prises le lendemain.
