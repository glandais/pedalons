---
id: ISSUE-5
title: "Visiteurs non connectés"
status: open
kind: recette
priority: P2
e2e: web:green
recette: browser:done prod:todo
verified: 2026-12-17
---

## Livré

`ISSUE-5` **Le site signale et remonte les erreurs sans session** (2026-12-11, contrat `18.10.0`, migration `V117`).
Avant, `POST /api/feedback` et `POST /api/feedback/errors` exigeaient une session : une erreur sur la page de connexion
n'arrivait que par e-mail. Les deux sont maintenant ouverts au site (`WEB`) ; l'app sans session l'est depuis `ISSUE-11`
(contrat `19.0.1`), sous les mêmes compteurs.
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

**Corrigé** le 2026-12-15, en suivant le parcours jusqu'à GitHub (audit et décisions : branche
`sleepytoken/2026-12-14-signaler-un-probl-me-pour-les-visiteurs`) :

- **Titre d'issue** : celui d'une issue née d'un visiteur reprenait les 80 premiers caractères de son texte, ou
  `type: message` d'une erreur que n'importe qui peut fabriquer — hors du bloc de code, là où une mention notifie.
  Il ne porte plus que ce que le serveur sait : `[Bug][web] Sans session · TypeError · /connexion`,
  `[crash][web] TypeError · sans session` ; le type n'est repris que s'il a la forme d'un identifiant, sinon
  « Erreur » (`FeedbackIssueRenderer`). Le titre d'une issue de plantage vient de l'occurrence montrée, plus de
  `error_signatures.title`, que le premier visiteur venu a pu écrire. Titres des membres inchangés.
- **Message blanc** : dix espaces passaient `@Size(min = 10)` puis devenaient `""` — suggestion vide acceptée,
  bloc vide. Un message blanc vaut maintenant absence de message ; la suggestion sans texte répond 400, membre
  comme visiteur (`FeedbackService.submit`). Pas de changement de contrat.
- **Panne de GitHub** : le client REST `github` gardait le mappeur d'exceptions par défaut, si bien qu'une
  réponse ≥ 400 levait une `WebApplicationException` que `GitHubIssueClient` ne convertissait pas : la tentative
  n'était pas comptée (ligne `PENDING` à vie) et la passe du worker s'arrêtait à la première panne.
  `quarkus.rest-client.github.disable-default-mapper=true`, et `call()` convertit quand même.
- La cadence du worker est `pedalons.feedback.github.every` (30 s ; 2 s sur la pile e2e).

**Ce que les tests prouvent** (écrits le 2026-12-15, verts le 2026-12-16) — avec un faux GitHub HTTP derrière le vrai
`GitHubIssueClient`, sans appel réel ni identifiant (jetons `fake-token-for-tests`, `fake-e2e-github-token`) :

- `GitHubIssueClientTest` : sur le fil, `POST /repos/{owner}/{repo}/issues` avec `Authorization: Bearer …`,
  `User-Agent`, `X-GitHub-Api-Version` et le JSON `title` / `body` / `labels` ; numéro lu ; commentaire,
  réouverture, statut fermé et sa date ; toute réponse 401/404/422/502 ou un serveur injoignable devient
  `GitHubException`, sans le jeton dans le message ; sans jeton ou dépôt, aucun appel.
- `FeedbackVisitorJourneyTest`, de la requête HTTP à l'issue : labels `feedback`/`bug`/`web`/domaine/`visitor`,
  titre neutre, texte en bloc, rien de personnel dans ce qui transite ; erreur d'un visiteur → issue de plantage
  titrée par son seul type ; écran d'erreur → les deux issues se citent ; ce que les compteurs refusent n'arrive
  jamais à GitHub (3 signalements, 1 plantage) ; une panne coûte une tentative sans arrêter la passe, la suivante
  publie ; message blanc.
- `feedback-visitor.e2e.ts` (pile e2e, service `fake-github`) : depuis `/connexion`, un signalement devient une
  issue `[Bug][web] Sans session · /connexion` dont le corps commence par le bloc cité, sans l'adresse e-mail ni
  l'agent utilisateur complet ; une erreur non gérée devient `[crash][web] TypeError · sans session`.
- Déjà couverts : accès sans session, refus sans message, limites par adresse et par domaine, 128 Ko, ordre et
  plafond des issues de plantage (`FeedbackVisitorResourceTest`).

**Reste à vérifier à la main** : l'adresse lue derrière le vrai Caddy et le vrai Traefik (point 1 ci-dessous) ; le
rendu sur le vrai GitHub, labels créés, et **si une mention dans un titre notifie** (point 2 : si non, un extrait du
texte sans `@` ni `#` pourrait revenir au titre pour faciliter le tri) ; l'app (point 3). Le compteur par adresse
est aussi par domaine, et le domaine vient de `X-Forwarded-Host` : vérifier que Caddy le réécrit, sinon un client
multiplierait son quota par le nombre de domaines.

**Vérifié** le 2026-12-17 (fiche et code relus, aucun bogue du parcours trouvé) ; tests ajoutés pour la part de la
recette qu'un test peut prouver, GitHub toujours bouchonné (`@InjectMock GitHubIssueClient`) :

- `FeedbackVisitorResourceTest` (écrits, compilés, **pas lancés** : à lancer avec
  `mvn test -Dtest='FeedbackVisitorResourceTest,VisitorFeedbackGuardTest,ClientAddressTest'`) :
  `theRefusal_saysInSecondsWhenToRetry` (le 4ᵉ signalement d'une adresse répond 429 avec un `Retry-After` entier
  entre 1 et 3600 s, ce que le site lit) ; `aTeamDomain_sharesItsSitesCounter` (le compteur est celui du domaine
  parent : un alias n'ajoute pas de quota) ; `anUnknownHost_isRefused_andCountsNothing` (un `X-Forwarded-Host` qui ne
  nomme aucun site répond 404 `DOMAIN_NOT_FOUND`, rien n'est stocké ni compté). Le risque « Caddy ne réécrit pas
  `X-Forwarded-Host` » est donc borné : un hôte inventé est refusé, un alias ne multiplie rien ; seul un client qui
  vise d'autres **domaines** réels multiplierait son quota, ce qui reste à voir derrière le vrai Caddy (point 1).
- `FeedbackModal.test.tsx` (verts, 10 cas) : un 429 dit « Réessayez dans 59 minutes » et garde le texte et la fenêtre,
  « Réessayer » à la place d'« Envoyer » ; sans `Retry-After`, « Réessayez plus tard » ; tout autre échec garde le
  texte ; le toast global reste muet (`skipErrorToast`).
- **Corrigé** : sous une minute, le refus disait « Réessayez dans 1 minutes ». `feedback.error.rateLimitedIn` est
  devenu un pluriel (`_one`/`_many`/`_other`, paramètre `count`), testé. Le même défaut reste dans
  `ads.contact.error.rateLimitedIn`, hors de cette fiche.

## Reste à faire

Recette en production (ou sur staging pour le 8), là où les seuils ne sont pas relevés comme sur la pile e2e
(`docker-compose.e2e.yml` les porte à 1 000) et où l'IP vient du vrai Traefik :

1. **Débit** : le **4ᵉ** signalement de l'heure depuis le même réseau répond « Réessayez dans … » ; depuis un autre
   réseau (partage de connexion du téléphone), il part encore. C'est le contrôle de production de `docs/OPERATIONS.md`,
   « Visitors' feedback » : si l'autre réseau reçoit aussi un 429, tous les visiteurs partagent un compteur.
2. **GitHub** (staging, s'il a un dépôt configuré) : l'issue porte le label `visitor`, le texte est en bloc de code, ni
   adresse IP, ni adresse e-mail, ni slug d'équipe n'y figurent ; une erreur vue seulement sans session ne passe
   qu'après celles des membres, 3 par jour au plus.
3. **App** (`ISSUE-11`) : les mêmes compteurs valent pour l'app sans session — un 4ᵉ signalement depuis l'app, sur le
   réseau qui en a déjà envoyé 3 depuis le site, répond 429.

Recette du 12 décembre 2026 sur la pile e2e (`1908d1116`), Chromium sans session, au bureau :

- pied de page d'une page d'équipe : le formulaire s'ouvre avec l'avis « Sans connexion, nous ne pourrons pas vous
  répondre… » et la case « Type de page, version, navigateur et requêtes en échec » ;
- un problème comme une suggestion sans message ne partent pas ; l'aperçu montre `Chrome 159 · macOS`, `/equipes/…`,
  `fr`, sans agent utilisateur complet, fuseau ni slug ; envoyé, le merci s'affiche (204) ;
- écran d'erreur (réponse d'API cassée injectée sur la page d'une sortie) : l'erreur part seule (204), « Signaler ce
  problème » ouvre le formulaire avec « Erreur jointe au signalement », le message devient facultatif et le
  signalement part sans lui ;
- `/confidentialite` : l'interrupteur est en haut de la page ; coupé, il survit au rechargement et une erreur
  provoquée n'envoie plus aucun `POST /api/feedback/errors` ;
- connecté puis rechargé, une erreur levée au chargement part avec le jeton et arrive en base au nom du membre
  (`error_occurrences.user_id`), avec son contexte complet de membre.

**Corrigé** le même jour : une suggestion sans texte affichait « Décrivez le problème en quelques mots » ; le message
suit maintenant le type (« Décrivez votre idée… »), clés `feedback.error.tooShort.BUG` / `.SUGGESTION`, test dans
`FeedbackModal.test.tsx`.
