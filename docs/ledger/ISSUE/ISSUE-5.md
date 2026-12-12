---
id: ISSUE-5
title: "Visiteurs non connectés"
status: open
kind: recette
priority: P2
e2e: web:green
recette: browser:todo prod:todo
verified: 2026-12-12
---

## Livré

`ISSUE-5` **Le site signale et remonte les erreurs sans session** (2026-12-11, contrat `18.10.0`, migration `V117`).
Avant, `POST /api/feedback` et `POST /api/feedback/errors` exigeaient une session : une erreur sur la page de connexion
n'arrivait que par e-mail. Les deux sont maintenant ouverts au site (`WEB`) ; l'app sans session l'est depuis `ISSUE-11`
(contrat `18.14.1`), sous les mêmes compteurs.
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
la version d'un visiteur du site est celle du serveur, et celle d'une app sans session n'est jamais crue (une version
inventée rouvrirait une issue à volonté, `FeedbackService.trustedVersion`) ; l'empreinte se
calcule avant le masquage propre aux visiteurs, sinon un membre et un visiteur auraient deux issues pour la même erreur ;
`VisitorRedactor`, `visitorContext.ts` et, depuis `ISSUE-11`, `visitor_context.dart` changent ensemble.

## Reste à faire

Recette, dans un navigateur en navigation privée (sans session), puis en production :

1. **Pied de page** : « Signaler un problème » ouvre le formulaire ; l'avis « Sans connexion, nous ne pourrons pas vous
   répondre… » s'affiche ; la description de la case dit « Type de page, version, navigateur et requêtes en échec ».
2. **Message exigé** : un bug sans message ni erreur jointe ne part pas ; une suggestion non plus.
3. **Aperçu** : « Voir ce qui sera envoyé » montre `Chrome 1xx · <système>`, un écran réduit (`/equipes/…`), la langue, et
   du journal les seules requêtes en échec — ni agent utilisateur complet, ni fuseau, ni slug d'équipe.
4. **Envoi** : le merci s'affiche ; le **4ᵉ** signalement de l'heure depuis le même réseau répond « Réessayez dans … » ;
   depuis un autre réseau (partage de connexion du téléphone), il part encore. C'est le contrôle de production de
   `docs/OPERATIONS.md`, « Visitors' feedback » : si l'autre réseau reçoit aussi un 429, tous les visiteurs partagent un
   compteur.
5. **Écran d'erreur** : sur une erreur de rendu (par exemple une page cassée en staging), le bouton ouvre le formulaire
   avec l'erreur jointe, et un bug part alors sans message.
6. **`/confidentialite`** : l'interrupteur des rapports d'erreur est en haut de la page ; coupé, une erreur provoquée ne
   produit plus de `POST /api/feedback/errors` (onglet Réseau) ; le réglage survit au rechargement.
7. **Session retrouvée** : connecté, puis page rechargée, une erreur levée avant le retour du jeton d'accès arrive au nom
   du membre (le cookie suffit) — l'issue ne porte pas le label `visitor`.
8. **GitHub** (staging, s'il a un dépôt configuré) : l'issue porte le label `visitor`, le texte est en bloc de code, ni
   adresse IP, ni adresse e-mail, ni slug d'équipe n'y figurent ; une erreur vue seulement sans session ne passe
   qu'après celles des membres, 3 par jour au plus.
9. **App** (`ISSUE-11`) : les mêmes compteurs valent pour l'app sans session — un 4ᵉ signalement depuis l'app, sur le
   réseau qui en a déjà envoyé 3 depuis le site, répond 429.
