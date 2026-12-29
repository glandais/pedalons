---
id: MSG-2
title: "Messagerie, lot 1 : discussion d'une sortie et canal de groupe, avec une équipe pilote"
status: open
size: "L"
group: "Messagerie interne (plan du 26 décembre 2026)"
kind: recette
priority: P2
e2e: web:green mobile:green
recette: browser:done phone-web:done android:todo ios:todo prod:done
verified: 2026-12-27
---

## Livré

**App** (2026-12-26), seconde pull request, sans changement de contrat d'API :

- **Fiche d'une sortie** : une carte « Discussion » à la place des commentaires, et celle du groupe montré au-dessus ; chacune s'ouvre plein écran. Page « Messages » depuis l'icône à côté de la cloche, absente tant qu'aucune équipe n'a la messagerie.
- **Conversation** : `/messages/{id}` (lien partagé et push compris, `contracts/routes.yaml`), réponse citée, correction, suppression, signalement, blocage, réglage des notifications, ouverture et fermeture par l'organisation.
- **Direct** : les événements `message` du flux déjà ouvert, regroupés ; relecture à chaque connexion et au retour au premier plan ; toutes les 30 secondes sans flux.
- **Hors réseau** : un message part à l'écran tout de suite, repart seul au retour du réseau, même après un redémarrage de l'app, sous le même identifiant.
- **Push** : le toucher ouvre la conversation ; app ouverte, pas de bannière si cette conversation est à l'écran.
- **Modération** : un message signalé s'affiche dans la file de l'équipe avec ceux d'avant.

**À ne pas défaire dans l'app**

- **Les envois en attente sont dans le stockage chiffré du téléphone**, par compte, et effacés avec lui ; aucun texte dans un journal ni un rapport de crash.
- **Tant que les équipes du membre ne sont pas chargées, la fiche ne montre ni commentaires ni discussion**, pour ne pas laisser écrire au mauvais endroit.
- **La place de lecture est gardée quand un message arrive** (`_KeepPlacePhysics`) : la vue ne saute pas à la fin.

**Tests** : `test/features/messaging/`, et des cas dans `change_stream_provider_test`, `push_test`, `deep_link_hierarchy_test`, `ride_detail_page_test`, `team_reports_page_test`. Patrol : `messaging_test`, vert le 2026-12-27 sur le simulateur (iOS 26.5), pas lancé sur Android ce jour-là.

`MSG-2` **Messagerie, lot 1, serveur et site** (2026-12-26) — lot 1 du [plan du 2026-12-26](../../plans/2026-12-26-messagerie.md), §6, §7, §9, §11 et §12, sur `MSG-1`. API 23.8.0, migration `V158`. Éteint partout : un admin de la plateforme l'active équipe par équipe.

- **API** (`api.messaging`, onze opérations, session de membre seulement) : conversations du membre, discussion et canaux d'une sortie, lecture par page ou depuis un `rev`, envoi, correction, suppression, lu jusqu'à, notifications, fermeture.
- **Direct** : événement `message` sur `GET /api/me/changes`, avec la conversation et un numéro, jamais un texte ; le site ne redemande que ce qui a changé, à la reconnexion aussi. Sans flux, une conversation ouverte est relue toutes les 30 secondes.
- **Push** : dix secondes après le message, un par conversation, nom et sortie sans le texte ; rien si la personne a déjà lu.
- **Site** : discussion à la place des commentaires sur la page de la sortie, avec le canal du groupe choisi dans la barre ; bouton « Discussion » en tête ; page Messages (`/messages`) ; icône à côté de la cloche. Un message écrit hors réseau repart seul, sous le même identifiant.
- **Commentaires** : repris en messages sous leur identifiant à l'activation, rendus à la désactivation. Les apps installées et le MCP continuent de les lire et d'en écrire (`RideCommentMessages`).
- **Modération** : signalement d'un message avec les cinq précédents, chiffrés ; masqué à trois signalements ; 20 messages par minute, 15 minutes pour corriger.
- **Conservation** : purge à 24 mois chaque nuit, effacement de compte, export personnel (`content/messages.json`).
- **Coupure d'urgence** par domaine (« Suspendre la messagerie »). Procédure d'activation : [OPERATIONS.md](../../OPERATIONS.md#internal-messaging).

**À ne pas défaire**

- **Les messages d'un canal de groupe ne deviennent jamais des commentaires**, à la désactivation non plus : toute l'équipe les lirait.
- **La discussion est sous la carte et les groupes**, à la place des commentaires, et non à droite de la carte comme sur la maquette : la page réelle y tient déjà sa carte. Le bouton « Discussion » en tête y mène.
- **Aucun message dans une page rendue par le serveur** (pas de `prefetch` sur `/messages`), ni dans le stockage du navigateur : brouillons et envois en attente restent en mémoire.
- **« Lisible par… » reste au-dessus du champ**, toujours.
- **Un message de groupe ne s'ouvre pas à qui rejoint puis quitte** : le droit se recalcule à chaque lecture, et le site cesse de montrer ce qu'il tenait.

**Tests** : `MessagingAccessMatrixTest`, `RideMessagingTest`, `ConversationResourceTest`, `MessagingRideCommentResourceTest` (toute la suite des commentaires, rejouée sur une équipe activée), `MessageSignalTest`, `ModerationResourceTest` ; site : `thread.test.ts`, `RideDiscussion.test.tsx`, `MessagesPage.test.tsx`, `changeStream.test.ts`, `flow-messaging.e2e.ts`.

**Aide** (2026-12-29) : l'article « Discuter d'une sortie » (`discuss-ride`) et sa capture `discuss-ride-team`, sur le site et dans l'app. Le scénario active la messagerie du club de démonstration, puis la coupe : les autres pages montrent les commentaires.

## Reste à faire

- **En production depuis le 2026-12-27** (48d12526), avec une clé par environnement, et activée dans la seule équipe de recette. Gaby y a essayé le site et l'app 1.5.0 (145) le même jour, sans défaut relevé ; le modèle du téléphone n'est pas noté.
- **Vu le 2026-12-27** dans Chrome sur un Pixel, en clair et en sombre : écrire depuis la page de la sortie clavier ouvert, recevoir une réponse en direct, la page des messages, corriger, supprimer, et la porte d'un canal de groupe pour qui n'en est pas. Un défaut corrigé le même jour : en corrigeant le dernier message, « Enregistrer » passait sous la zone de saisie dès que le texte s'allongeait (`flow-messaging.e2e.ts`).
- **Vu le 2026-12-27** dans l'app sur le simulateur (iOS 26.5), en clair et en sombre : la liste des messages, une conversation, écrire clavier ouvert, recevoir une réponse en direct. Le push reste à voir sur un vrai téléphone.
- **Recette de l'app** sur l'autre système (Android et iPhone sont à voir tous les deux).
- **Pilote** : N-Peloton quand le propriétaire le décide, avec l'app 1.5.0 (une app plus ancienne reçoit les liens `/messages` sans savoir les ouvrir).
- **Fin du pilote** : effacer les commentaires d'origine, gardés en clair pour le retour en arrière.
