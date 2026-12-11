---
id: ISSUE-5
title: "Visiteurs non connectés"
status: open
kind: tests
priority: P2
e2e: web:written
recette: browser:todo prod:todo
verified: 2026-12-11
---

## Livré

`ISSUE-5` **Le site signale et remonte les erreurs sans session** (2026-12-11, contrat `18.10.0`, migration `V117`).
Avant, `POST /api/feedback` et `POST /api/feedback/errors` exigeaient une session : une erreur sur la page de connexion
n'arrivait que par e-mail. Les deux sont maintenant ouverts au site (`WEB`) ; l'app sans session garde son 401.
Le pied de page et l'écran d'erreur ouvrent le formulaire pour tout le monde, et `/confidentialite` porte l'interrupteur
des rapports d'erreur.

- **Débit** : par IP et en mémoire, 3 signalements et 10 erreurs par heure (`VisitorFeedbackGuard`) ; par domaine et en
  base, 20 et 200 par 24 h. Au-delà, 429 pour un signalement, 204 muet pour une erreur. Corps de 128 Ko au plus.
- **Vie privée** : le serveur **reconstruit** contexte et journal par liste blanche (`VisitorRedactor`), et masque le
  texte avant de le stocker. Le site réduit déjà ce qu'il envoie (`visitorContext.ts`), pour que l'aperçu dise vrai.
- **GitHub** : texte en bloc de code, label `visitor`. Parmi les 10 issues de plantage du jour, 3 au plus pour des
  erreurs qu'aucun membre n'a vues, et après celles des membres.

Couvert par `FeedbackVisitorResourceTest`, `VisitorRedactorTest`, `VisitorFeedbackGuardTest`, `ClientAddressTest` et,
côté web, `visitorContext.test.ts`, `errorReporter.test.ts`, `FeedbackModal.test.tsx`.

**Décisions de l'utilisateur** (2026-12-11) : la limite par IP dans l'application est acceptée, par exception à `SEC-28`
(Traefik ne sait pas compter les seuls visiteurs) ; les seuils ci-dessus et le texte de la politique de confidentialité
sont validés ; l'app sans session est `ISSUE-11`.

**À ne pas défaire** : l'IP est l'avant-dernier saut de `X-Forwarded-For`, jamais le premier, et n'est écrite nulle part ;
la version d'un visiteur est celle du serveur (une version inventée rouvrirait une issue à volonté) ; l'empreinte se
calcule avant le masquage propre aux visiteurs, sinon un membre et un visiteur auraient deux issues pour la même erreur ;
`VisitorRedactor` et `visitorContext.ts` changent ensemble.

## Reste à faire

- Lancer les tests backend, puis `feedback-visitor.e2e.ts` sur la pile e2e.
- Recette : formulaire en navigation privée ; en production, deux réseaux ne doivent pas partager un compteur
  (`docs/OPERATIONS.md`, « Visitors' feedback »).
