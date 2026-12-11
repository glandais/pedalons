---
id: ISSUE-11
title: "App mobile : signaler un problème et remonter les erreurs sans session"
status: open
size: "S"
kind: code
priority: P3
e2e: mobile:todo
recette: none
verified: 2026-12-11
---

## Reste à faire

`ISSUE-11` **App mobile : signaler un problème et remonter les erreurs sans session** : `ISSUE-5` l'a ouvert au site
seul. Sans session, l'app n'envoie rien : `error_reporter_binding.dart` ne branche l'envoi qu'une fois la session ouverte,
et le backend répond 401 à toute plateforme autre que `WEB` (`FeedbackService.requireSite`). Une erreur sur son écran de
connexion n'arrive donc que par e-mail, ou reste en file jusqu'à une connexion qui peut ne jamais réussir.

À faire : ouvrir les deux endpoints à `ANDROID` et `IOS`, sous les mêmes limites et le même tri que le site ; réduire le
contexte côté app ; un accès au formulaire sans session ; la politique de confidentialité, qui dit l'app réservée aux
sessions ouvertes. `VisitorRedactor` remplace la version d'un visiteur par celle du serveur : pour l'app, qui a la sienne,
il faudra une autre parade aux versions inventées.
