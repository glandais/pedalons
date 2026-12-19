# La suite : ce qui reste à faire

<!-- Généré par `node scripts/ledger.mjs index` à partir de docs/ledger/ : ne pas modifier à la main. -->

Index des **163 entrées ouvertes** et des 86 entrées écartées. Chaque entrée a son fichier
dans [`ledger/`](ledger/) ; le format, les gestes et la nomenclature sont dans
[`ledger/README.md`](ledger/README.md). Ce qui est livré : [`LEDGER_DONE.md`](LEDGER_DONE.md).

89 de ces entrées ne se ferment pas par du code (*recette*, *externe*, *decision*) : elles sont
reprises [en fin de fichier](#ce-qui-ne-se-ferme-pas-par-du-code). Les mêmes entrées encore, par suite
[e2e](#tests-e2e-à-écrire-ou-à-faire-passer) (14) et par surface de [recette](#recettes-à-faire) (76) : ce qui reste à faire.

Chaque ligne porte la priorité de son entrée (`P0` à `P3`, échelle dans
[`ledger/README.md`](ledger/README.md)) ; dans chaque section, les entrées sont triées par priorité.

## Priorités P0 et P1

Les entrées ouvertes `P0` et `P1`, tous domaines confondus : `P0` puis `P1`, puis par taille
(XS, S, M, L, sans taille en dernier). Les mêmes entrées sont aussi dans leur domaine plus bas.

- **P1** [`MOB-272`](ledger/MOB/MOB-272.md) Les pages de l'app s'ouvrent sans transition : go_router 18 ne reconnaît plus le MaterialApp du SDK (S) · *recette*
- **P1** [`MOB-64`](ledger/MOB/MOB-64.md) Publier Pédalons sur Google Play (S) · *externe*
- **P1** [`API-299`](ledger/API/API-299.md) Demander la bêta Android depuis la page Applications, et suivre les demandes dans la plateforme (M) · *recette*
- **P1** [`WEB-310`](ledger/WEB/WEB-310.md) Page d'une sortie : choisir un groupe sans changer de page (L) · *recette*
- **P1** [`SEC-47`](ledger/SEC/SEC-47.md) Un retour de connexion à un service tiers n'est pas lié au navigateur qui l'a lancé · *recette*

## MOB — Application mobile

Contexte du domaine : [`ledger/MOB/README.md`](ledger/MOB/README.md).

- [ ] **P1** [`MOB-272`](ledger/MOB/MOB-272.md) Les pages de l'app s'ouvrent sans transition : go_router 18 ne reconnaît plus le MaterialApp du SDK (S) · *recette*
- [ ] **P2** [`MOB-273`](ledger/MOB/MOB-273.md) Notification d'un commentaire d'étape : l'app ouvre le voyage, pas l'étape (S)
- [ ] **P2** [`MOB-198`](ledger/MOB/MOB-198.md) Carte d'un voyage vide sur iPad en français (S) · *recette*
- [ ] **P3** [`MOB-279`](ledger/MOB/MOB-279.md) Rouvrir l'éditeur d'une sortie juste après l'avoir enregistrée montre l'ancienne version (S)
- [ ] **P3** [`MOB-267`](ledger/MOB/MOB-267.md) Voyage dans l'app : une étape sans parcours prend une couleur de tracé, décalée du site (XS) · *recette*
- [ ] **P3** [`MOB-265`](ledger/MOB/MOB-265.md) Fiche parcours à plusieurs pistes : réticule et km d'une montée dans le repère de sa piste (S) · *recette*
- [ ] **P3** [`MOB-252`](ledger/MOB/MOB-252.md) Courbes de niveau dans l'application (M) · *decision*
- [ ] **P3** [`MOB-251`](ledger/MOB/MOB-251.md) Une activation ou une réinitialisation commencée sur le site d'une équipe et ouverte dans l'app ne ramène pas sur ce site (S) · *recette*
- [ ] **P3** [`MOB-231`](ledger/MOB/MOB-231.md) Éditeur de voyage : description d'étape en texte seul, fuseau par étape, créer un voyage depuis l'Agenda (S) · *decision*
- [ ] **P3** [`MOB-229`](ledger/MOB/MOB-229.md) Tracés tiretés irréguliers sur iOS (S) · *recette*
- [ ] **P3** [`MOB-149`](ledger/MOB/MOB-149.md) Basculer l'app sur `material_ui` / `cupertino_ui`, `markdown_widget` repris dans le dépôt (S) · *recette*

### Authentification : défauts relevés par l'audit du 2026-12-12

- [ ] **P3** [`MOB-250`](ledger/MOB/MOB-250.md) Le refresh token de l'app survit à une désinstallation sur iOS (XS) · *recette*

### Authentification : socle OIDC, clients déclarés, scopes, domaines d'équipe (plan du 2026-12-12)

- [ ] **P2** [`MOB-248`](ledger/MOB/MOB-248.md) OAuth : le consentement de l'app nomme l'application enregistrée et ses scopes (S) · *recette*

### Cartes : maplibre 0.4, contrôles, météo et points de parcours

- [ ] **P2** [`MOB-193`](ledger/MOB/MOB-193.md) Carte quittée pendant le chargement de son style : double dispose dans maplibre_native (S) · *externe*

### Couverture e2e Patrol — ce que les tests ne couvrent pas encore

- [ ] **P2** [`MOB-37`](ledger/MOB/MOB-37.md) Les tests Patrol la nuit sur un émulateur Android : l'émulateur tient avec un écran réduit, passage de nuit encore suspendu
- [ ] **P2** [`MOB-26`](ledger/MOB/MOB-26.md) Clés d'accès · *tests*

### Distribution : Google Play et APK hors Play

- [ ] **P1** [`MOB-64`](ledger/MOB/MOB-64.md) Publier Pédalons sur Google Play (S) · *externe*
- [ ] **P2** [`MOB-73`](ledger/MOB/MOB-73.md) Vérifier l'APK sur un Android sans Google Play Services · *recette*

### Éditeurs dans l'app : recette, tests Patrol et restes

- [ ] **P3** [`MOB-161`](ledger/MOB/MOB-161.md) Éditeur riche : insérer un tableau et en ajouter ou retirer lignes et colonnes (S) · *recette*

### Modules d'une équipe : audit du 15 décembre 2026

- [ ] **P2** [`MOB-257`](ledger/MOB/MOB-257.md) La fiche d'équipe n'est jamais relue : un module changé ailleurs reste affiché jusqu'au redémarrage (M) · *tests*
- [ ] **P2** [`MOB-256`](ledger/MOB/MOB-256.md) Accueil : le sélecteur Sorties / Publications / Voyages ignore les modules des équipes (S) · *tests*
- [ ] **P3** [`MOB-259`](ledger/MOB/MOB-259.md) Changement d'équipe : le rôle d'administrateur de la plateforme est oublié (XS) · *recette*
- [ ] **P3** [`MOB-258`](ledger/MOB/MOB-258.md) Sections d'un module coupé ouvertes par lien profond, et retour vers Publications après une suppression (S) · *tests*

### Parcours dans l'app : planificateur, générateur, retouche, outils GPX

- [ ] **P2** [`MOB-191`](ledger/MOB/MOB-191.md) « Ouvrir avec Pédalons » : un .gpx reçu d'une autre app (M) · *recette*
- [ ] **P2** [`MOB-170`](ledger/MOB/MOB-170.md) Tracer et modifier un parcours sur la carte dans l'app : recette sur appareil (S) · *recette*
- [ ] **P3** [`MOB-270`](ledger/MOB/MOB-270.md) Fichier reçu dépilé par un lien en attente de connexion (S) · *recette*

### Recette sur une application qui tourne

- [ ] **P2** [`MOB-20`](ledger/MOB/MOB-20.md) Performance · *recette*
- [ ] **P2** [`MOB-5`](ledger/MOB/MOB-5.md) Exploration de parcours (21) · *recette*

### Refonte de l'affichage : recette sur Pixel du 16 novembre 2026

- [ ] **P3** [`MOB-203`](ledger/MOB/MOB-203.md) Où mène le retour après « Connecter un compteur » et après une suppression (XS) · *decision*
- [ ] **P3** [`MOB-52`](ledger/MOB/MOB-52.md) Météo : garder ou non la ligne « Météo dès le … » sur les cartes du fil (S) · *decision*

## WEB — Site web

Contexte du domaine : [`ledger/WEB/README.md`](ledger/WEB/README.md).

- [ ] **P1** [`WEB-310`](ledger/WEB/WEB-310.md) Page d'une sortie : choisir un groupe sans changer de page (L) · *recette*
- [ ] **P2** [`WEB-318`](ledger/WEB/WEB-318.md) Une heure « 8:30 » perdait sa fin dans le Markdown affiché (S) · *recette*
- [ ] **P2** [`WEB-289`](ledger/WEB/WEB-289.md) Centre d'aide : pages orientées tâche pour les membres, l'organisation et l'administration d'équipe (L) · *recette*
- [ ] **P3** [`WEB-349`](ledger/WEB/WEB-349.md) Défauts mineurs relevés en relisant l'aide contre le code (M)
- [ ] **P3** [`WEB-348`](ledger/WEB/WEB-348.md) Un seul libellé entre le site et l'app, et « Rétablir » rend un brouillon (S) · *externe*
- [ ] **P3** [`WEB-315`](ledger/WEB/WEB-315.md) Tableau dans un texte : boutons de bloc actifs dans une cellule, image collée orpheline (S) · *decision*
- [ ] **P3** [`WEB-293`](ledger/WEB/WEB-293.md) Captures d'écran du centre d'aide, site et application, refaites par un script (S) · *decision*

### Authentification : socle OIDC, clients déclarés, scopes, domaines d'équipe (plan du 2026-12-12)

- [ ] **P2** [`WEB-317`](ledger/WEB/WEB-317.md) Domaines d'équipe : la connexion renvoie à l'écran du domaine principal (M) · *recette*

### Feuille de sortie : plan du 2026-12-01

- [ ] **P3** [`WEB-254`](ledger/WEB/WEB-254.md) Programme de sorties sur plusieurs dates, et propositions du générateur « à étudier » (L)

### Modules d'une équipe : audit du 15 décembre 2026

- [ ] **P2** [`WEB-331`](ledger/WEB/WEB-331.md) Accueil : le sélecteur Sorties / Publications / Voyages ignore les modules des équipes (S)
- [ ] **P3** [`WEB-333`](ledger/WEB/WEB-333.md) Module coupé : statistiques d'« À propos », étiquettes et calendrier général encore affichés (S) · *recette*
- [ ] **P3** [`WEB-332`](ledger/WEB/WEB-332.md) Pages de section d'un module coupé ouvertes par adresse directe (publications, agenda, calendrier, parcours, sortie) (S) · *recette*

### Ordre des menus : analyse du 19 décembre 2026

- [ ] **P2** [`WEB-358`](ledger/WEB/WEB-358.md) Menu burger : le compte et les notifications avant l'installation, le thème et la langue (S) · *tests*
- [ ] **P3** [`WEB-359`](ledger/WEB/WEB-359.md) Profil : une seule entrée « Mon compte » dans la vue d'ensemble, groupes et icônes alignés entre le site et l'app (S) · *tests*

### Parcours : générateur, itinéraire, retouche et traces

- [ ] **P3** [`WEB-312`](ledger/WEB/WEB-312.md) La rose des départs habituels : les boucles du catalogue nocturne sur la page du générateur (M) · *recette*

### Parcours : planificateur, retouche et traces

- [ ] **P2** [`WEB-351`](ledger/WEB/WEB-351.md) Recette de l'éditeur de parcours web : souris, doigt, clavier et planificateur de l'app (S) · *recette*
- [ ] **P2** [`WEB-202`](ledger/WEB/WEB-202.md) Planificateur : refonte du volet de réglages du tracé (pratique, calcul, circulation, côtes, recalcul) (L) · *recette*
- [ ] **P2** [`WEB-201`](ledger/WEB/WEB-201.md) Retoucher un parcours sur le site : ajuster la distance, déplacer l'arrivée (M) · *recette*
- [ ] **P3** [`WEB-350`](ledger/WEB/WEB-350.md) Inverser et aller-retour dans l'éditeur de parcours, à reconcevoir sur le moteur Pédalons (L) · *decision*
- [ ] **P3** [`WEB-233`](ledger/WEB/WEB-233.md) Éditeur de parcours bloqué sur « Calcul de l'itinéraire… » avec une proposition, en dev seulement (S)
- [ ] **P3** [`WEB-81`](ledger/WEB/WEB-81.md) GPX à plusieurs traces : profil empilé et synchro faussée (S, priorité basse) · *decision*

### Refonte de l'affichage : recette sur Pixel du 16 novembre 2026

- [ ] **P3** [`WEB-322`](ledger/WEB/WEB-322.md) « … à 0 km » pour une pluie au départ, sur le site (XS)

### Refontes d'interface : ce que la recette du 16 novembre 2026 n'a pas vu

- [ ] **P3** [`WEB-172`](ledger/WEB/WEB-172.md) Cartes homogènes : recette en navigateur de `WEB-167` (S) · *recette*

## API — Contrat d'API et backend

Contexte du domaine : [`ledger/API/README.md`](ledger/API/README.md).

- [ ] **P2** [`API-255`](ledger/API/API-255.md) Vignettes carrées élargies autour du tracé, avec leur emprise (M) · *recette*
- [ ] **P3** [`API-284`](ledger/API/API-284.md) Clé d'accès déjà enregistrée : un code d'erreur à elle (S)
- [ ] **P3** [`API-264`](ledger/API/API-264.md) Une étape datée avant le départ de son voyage (S)
- [ ] **P3** [`API-258`](ledger/API/API-258.md) Revenir au fuseau de l'appareil après en avoir choisi un (S)
- [ ] **P3** [`API-257`](ledger/API/API-257.md) Déplacer l'arrivée propose un parcours de 1 km quand l'arrivée est près du départ (S)
- [ ] **P3** [`API-256`](ledger/API/API-256.md) « Signaler » proposé sur sa propre sortie et son propre voyage dans l'app (S)
- [ ] **P3** [`API-250`](ledger/API/API-250.md) Supprimer un parcours ne regarde pas les sorties qui l'utilisent et que la personne ne voit pas (S) · *decision*

### Authentification : socle OIDC, clients déclarés, scopes, domaines d'équipe (plan du 2026-12-12)

- [ ] **P2** [`API-291`](ledger/API/API-291.md) Un lien e-mailé mort ramène quand même sur le site de l'équipe (M) · *recette*
- [ ] **P2** [`API-270`](ledger/API/API-270.md) OAuth : des scopes sur les jetons d'application, un consentement mémorisé (L) · *recette*
- [ ] **P2** [`API-269`](ledger/API/API-269.md) Domaines d'équipe : l'authentification sur le domaine principal, l'alias reçoit un code (L) · *recette*
- [ ] **P2** [`API-268`](ledger/API/API-268.md) Socle OIDC : `sub` stable, émetteur par domaine, audience, JWKS, découverte, `userinfo`, révocation (M)
- [ ] **P2** [`API-201`](ledger/API/API-201.md) OAuth : enregistrer les applications, vérifier `redirect_uri`, des scopes (L) · *recette*
- [ ] **P3** [`API-277`](ledger/API/API-277.md) OAuth : retirer l'accord sans scope des apps 1.0.0 à 1.3.5 (S) · *decision*
- [ ] **P3** [`API-276`](ledger/API/API-276.md) OAuth : une session d'application sans scope ne vaut plus rien (S)
- [ ] **P3** [`API-275`](ledger/API/API-275.md) OAuth : reconnexion forcée (prompt=login, max_age, auth_time) (S)
- [ ] **P3** [`API-274`](ledger/API/API-274.md) Fermer un flux de changements (SSE) à la révocation de sa session (S)
- [ ] **P3** [`API-271`](ledger/API/API-271.md) OAuth : un consentement limité à certaines équipes (L)

### Cache, fraîcheur et images — quatre briques indépendantes

- [ ] **P3** [`API-27`](ledger/API/API-27.md) Coût du lot de géométries — ce qui reste après 2.0.0 · *externe*
- [ ] **P3** [`API-26`](ledger/API/API-26.md) Carte multi-entités `GET /api/map/features` (M)
- [ ] **P3** [`API-25`](ledger/API/API-25.md) `blurHash` (S)
- [ ] **P3** [`API-22`](ledger/API/API-22.md) `ETag` / `If-None-Match` (M)

### Cartes des parcours : chaleur et fréquentation

- [ ] **P3** [`API-216`](ledger/API/API-216.md) Carte de chaleur des parcours, pondérée par les sorties roulées (M)
- [ ] **P3** [`API-209`](ledger/API/API-209.md) Carte des parcours en fréquentation : nombre de parcours par arête OSM, coloré selon le compte (L) · *decision*

### Distribution : Google Play et APK hors Play

- [ ] **P1** [`API-299`](ledger/API/API-299.md) Demander la bêta Android depuis la page Applications, et suivre les demandes dans la plateforme (M) · *recette*

### Domaine et rôle de l'appelant

- [ ] **P3** [`API-177`](ledger/API/API-177.md) Le rôle de l'appelant dans l'équipe, lu une fois par requête (S)

### Envoi automatique des parcours vers les services GPS : ce qui reste après `API-120`

- [ ] **P2** [`API-125`](ledger/API/API-125.md) Les restes d'`API-120` : ce que l'étape 0 n'a pas encore observé (S) · *recette*
- [ ] **P2** [`API-122`](ledger/API/API-122.md) L'état « déjà chez le service GPS » de « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge (S) · *recette*

### Extension Karoo : ce que le découpage de novembre 2026 a figé sans le corriger

- [ ] **P2** [`API-263`](ledger/API/API-263.md) Karoo : une synchro échoue sans envoyer de requête (« Envoi impossible ») quand le jeton d'accès a expiré (S)
- [ ] **P2** [`API-190`](ledger/API/API-190.md) Karoo : finir le filet de tests (S) · *recette*
- [ ] **P2** [`API-189`](ledger/API/API-189.md) Karoo : l'étape Hammerhead ne rend jamais la main (S)
- [ ] **P2** [`API-63`](ledger/API/API-63.md) Onboarding d'un Karoo refait de bout en bout (M, backend + web + mobile + Karoo) · *recette*

### Garmin

- [ ] **P2** [`API-119`](ledger/API/API-119.md) « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge (S) · *recette*
- [ ] **P3** [`API-111`](ledger/API/API-111.md) App Garmin sur les montres qui suivent un parcours
- [ ] **P3** [`API-110`](ledger/API/API-110.md) App Garmin : rendre les Edge plus anciens éligibles

### Heure de départ : audit du 7 novembre 2026

- [ ] **P2** [`API-196`](ledger/API/API-196.md) Garmin : fuseau de la sortie, lieu, équipe, état — ce que `details=true` donnerait (M)

### Météo : ce qui suit `API-74`

- [ ] **P3** [`API-77`](ledger/API/API-77.md) Météo sur Karoo et Garmin (M)

### Modules d'une équipe : audit du 15 décembre 2026

- [ ] **P2** [`API-287`](ledger/API/API-287.md) Une publication programmée est publiée et notifiée après la coupure de son module (S)
- [ ] **P2** [`API-285`](ledger/API/API-285.md) Compteurs GPS et synchro GPS : les sorties et étapes d'un module coupé continuent d'être poussées (S)
- [ ] **P3** [`API-290`](ledger/API/API-290.md) Module coupé : l'administrateur de la plateforme crée du contenu aussitôt invisible, et LIST répond 403 ou liste vide selon le module (S)
- [ ] **P3** [`API-289`](ledger/API/API-289.md) Générateur : les traitements de nuit tournent pour les équipes sans parcours (XS)
- [ ] **P3** [`API-288`](ledger/API/API-288.md) Modèles de sortie consultables et modifiables quand les sorties sont coupées (XS)

### OAuth des applications externes : ce qui suit `API-199`

- [ ] **P3** [`API-202`](ledger/API/API-202.md) Une application externe dans un navigateur ne peut pas appeler l'API (S, décision d'abord) · *decision*
- [ ] **P3** [`API-200`](ledger/API/API-200.md) OAuth des applications externes : l'écran de consentement dans l'app mobile (M) · *recette*

### Offre gratuite : audit du 28 novembre 2026

- [ ] **P3** [`API-229`](ledger/API/API-229.md) Retirer les champs dépréciés des drapeaux d'équipe et leurs colonnes, une fois le mobile republié (S) · *externe*

### Parcours : générateur, itinéraire, retouche et traces

- [ ] **P2** [`API-281`](ledger/API/API-281.md) Montées nommées d'après OSM à l'import (col, selle, sommet) (M) · *recette*
- [ ] **P2** [`API-231`](ledger/API/API-231.md) Retouche par l'itinéraire du moteur : raccourcir sans la borne de 1,05 et déplacer l'arrivée au cap imposé (lot 7) (M)
- [ ] **P2** [`API-207`](ledger/API/API-207.md) Générateur de parcours au-delà du réseau de l'équipe : le catalogue (lot 7) et `SEC-52` (L)
- [ ] **P3** [`API-298`](ledger/API/API-298.md) Générateur : une part de chemins « Comme d'habitude » propre à chaque équipe (R4 du lot 5) (M) · *decision*
- [ ] **P3** [`API-297`](ledger/API/API-297.md) Générateur : les lieux de l'équipe comme attracteurs (M) · *decision*
- [ ] **P3** [`API-296`](ledger/API/API-296.md) Itinéraire du moteur : temps au P90, VTT, comparaison avec Stadia et goût d'équipe à mesurer (M)
- [ ] **P3** [`API-294`](ledger/API/API-294.md) Données de routage dans le graphe du moteur : barrières, feux, restrictions de virage, vitesses, bacs (lot 6) (L)
- [ ] **P3** [`API-282`](ledger/API/API-282.md) Montées vers une station ou un village, et versant d'une montée (S)
- [ ] **P3** [`API-214`](ledger/API/API-214.md) Part de non-revêtu : mesurer l'écart réel entre le graphe du générateur et la page d'un parcours (S) · *externe*
- [ ] **P3** [`API-151`](ledger/API/API-151.md) Passage à osm-route-details : banc de D+ et crédit web (S) · *recette*
- [ ] **P3** [`API-135`](ledger/API/API-135.md) Garder le type et la distance des `course_point` d'une pièce jointe FIT (S)

### Petites évolutions d'API qui suppriment chacune une dégradation nommée

- [ ] **P3** [`API-17`](ledger/API/API-17.md) `?format=polyline` sur la géométrie de parcours · *decision*
- [ ] **P3** [`API-8`](ledger/API/API-8.md) Voisins de publication (`prev`/`next`) — absents de tout le contrat `11.5.1` (balayage de tous les schémas le…

## OPS — Exploitation

Contexte du domaine : [`ledger/OPS/README.md`](ledger/OPS/README.md).

- [ ] **P2** [`OPS-89`](ledger/OPS/OPS-89.md) Exercice de restauration jamais mené depuis une autre machine (M) · *externe*
- [ ] **P2** [`OPS-80`](ledger/OPS/OPS-80.md) Borner journald à 14 jours sur l'hôte de production (XS) · *externe*
- [ ] **P3** [`OPS-91`](ledger/OPS/OPS-91.md) Points de parcours sur un compteur Wahoo (S) · *externe*
- [ ] **P3** [`OPS-90`](ledger/OPS/OPS-90.md) Points de parcours sur un Garmin Edge par la Courses API, puis le drapeau en production (S) · *recette*
- [ ] **P3** [`OPS-78`](ledger/OPS/OPS-78.md) Tests backend de parcours trop lents sur optiplex : jusqu'à 18 s par vignette (S)
- [ ] **P3** [`OPS-76`](ledger/OPS/OPS-76.md) L'alerte SlowResponses compte la durée des flux SSE (S)

### Catalogues des compteurs : Garmin et Karoo

- [ ] **P2** [`OPS-33`](ledger/OPS/OPS-33.md) Publier l'extension Karoo dans l'Extension Library de Hammerhead · *externe*

### Hôte et chaîne de déploiement

- [ ] **P2** [`OPS-30`](ledger/OPS/OPS-30.md) Check Healthchecks du rafraîchissement des données des relecteurs des stores · *externe*
- [ ] **P3** [`OPS-54`](ledger/OPS/OPS-54.md) Images Docker publiées sur un registry public, construites par la CI (étude) · *decision*

### Mémoire, disque et temps de réponse des services

- [ ] **P2** [`OPS-70`](ledger/OPS/OPS-70.md) Accélérer le match d'une retouche dans osm-route-details (P90 ≈ 2,1 s pour 200 ms visés) (M)
- [ ] **P2** [`OPS-56`](ledger/OPS/OPS-56.md) Vérifier en prod le plateau du heap après `OPS-55` · *externe*
- [ ] **P3** [`OPS-46`](ledger/OPS/OPS-46.md) (Optionnel) Alerte sur la taille du cache de tuiles du backend · *externe*

### Recette du backend en conditions réelles

- [ ] **P2** [`OPS-29`](ledger/OPS/OPS-29.md) Météo des sorties en production : ce qui reste (S) · *decision*

### Référencement et mesure d'audience

- [ ] **P3** [`OPS-41`](ledger/OPS/OPS-41.md) Mesure d'audience du site : consigner la recette, puis relire au bout d'un mois (S) · *recette*
- [ ] **P3** [`OPS-34`](ledger/OPS/OPS-34.md) Faire revalider la Search Console après `WEB-85`, `WEB-86` et `API-109` · *externe*

## NOTIF — Notifications

Contexte du domaine : [`ledger/NOTIF/README.md`](ledger/NOTIF/README.md).

- [ ] **P2** [`NOTIF-22`](ledger/NOTIF/NOTIF-22.md) L'annonce d'une sortie dans le canal d'équipe ne nomme pas ses groupes, celle d'un voyage pas sa fin (M) · *recette*
- [ ] **P2** [`NOTIF-21`](ledger/NOTIF/NOTIF-21.md) Le webhook d'équipe parle au canal avec les phrases de l'e-mail d'une personne inscrite (S) · *recette*
- [ ] **P3** [`NOTIF-25`](ledger/NOTIF/NOTIF-25.md) Prévenir, au moment d'écrire, qu'un commentaire peut partir dans le salon de l'équipe (S) · *decision*
- [ ] **P3** [`NOTIF-23`](ledger/NOTIF/NOTIF-23.md) Relayer les commentaires d'une sortie ou d'un voyage vers un canal d'équipe, comme biketeam (M) · *recette*
- [ ] **P3** [`NOTIF-11`](ledger/NOTIF/NOTIF-11.md) Rejouer `CoalesceRace` sur le correctif exact de `NOTIF-10`
- [ ] **P3** [`NOTIF-2`](ledger/NOTIF/NOTIF-2.md) Décision produit sur l'e-mail · *decision*
- [ ] **P3** [`NOTIF-1`](ledger/NOTIF/NOTIF-1.md) Recette du webhook d'équipe · *recette*

## MOD — Modération et signalement de contenu

Aucune entrée ouverte. Contexte du domaine : [`ledger/MOD/README.md`](ledger/MOD/README.md).

## ISSUE — « Signaler un problème » et remontée des erreurs vers GitHub

Contexte du domaine : [`ledger/ISSUE/README.md`](ledger/ISSUE/README.md).

- [ ] **P2** [`ISSUE-5`](ledger/ISSUE/ISSUE-5.md) Visiteurs non connectés · *recette*
- [ ] **P2** [`ISSUE-3`](ledger/ISSUE/ISSUE-3.md) Plantages natifs
- [ ] **P3** [`ISSUE-11`](ledger/ISSUE/ISSUE-11.md) App mobile : signaler un problème et remonter les erreurs sans session (S) · *decision*
- [ ] **P3** [`ISSUE-4`](ledger/ISSUE/ISSUE-4.md) Boucler avec le membre
- [ ] **P3** [`ISSUE-2`](ledger/ISSUE/ISSUE-2.md) Côté mobile
- [ ] **P3** [`ISSUE-1`](ledger/ISSUE/ISSUE-1.md) Piles web illisibles

## MIG — Migration biketeam → Pédalons

Contexte du domaine : [`ledger/MIG/README.md`](ledger/MIG/README.md).

### Mise en production

- [ ] **P2** [`MIG-7`](ledger/MIG/MIG-7.md) Avant l'arrêt de biketeam · *externe*
- [ ] **P2** [`MIG-3`](ledger/MIG/MIG-3.md) Liens internes non réécrits
- [ ] **P3** [`MIG-8`](ledger/MIG/MIG-8.md) Après l'arrêt de biketeam
- [ ] **P3** [`MIG-6`](ledger/MIG/MIG-6.md) Données exportées mais non importées
- [ ] **P3** [`MIG-2`](ledger/MIG/MIG-2.md) Redirections 302 → 301 · *externe*

## BRAND — Charte

Contexte du domaine : [`ledger/BRAND/README.md`](ledger/BRAND/README.md).

- [ ] **P3** [`BRAND-11`](ledger/BRAND/BRAND-11.md) Un design system Pédalons pour /design (S) · *externe*

## SEC — Sécurité applicative

Contexte du domaine : [`ledger/SEC/README.md`](ledger/SEC/README.md).

- [ ] **P1** [`SEC-47`](ledger/SEC/SEC-47.md) Un retour de connexion à un service tiers n'est pas lié au navigateur qui l'a lancé · *recette*
- [ ] **P2** [`SEC-61`](ledger/SEC/SEC-61.md) Le cookie refresh_token peut être posé par un sous-domaine voisin : connexion forcée dans le compte d'un autre (M)
- [ ] **P2** [`SEC-40`](ledger/SEC/SEC-40.md) La CSP complète du site n'est encore que rapportée (`Content-Security-Policy-Report-Only`) : lire les…
- [ ] **P3** [`SEC-55`](ledger/SEC/SEC-55.md) D'autres quotas gardent le motif compter-puis-insérer fermé par `SEC-49` (S)
- [ ] **P3** [`SEC-52`](ledger/SEC/SEC-52.md) La clé de cloisonnement du moteur de parcours circule en clair sur le réseau partagé des piles, et le moteur… · *externe*
- [ ] **P3** [`SEC-12`](ledger/SEC/SEC-12.md) Voir la table des constats faibles de l'audit ; L1 et L5 à L9 sont livrés sous `SEC-20`, L12 et L13 sous…

### Authentification : défauts relevés par l'audit du 2026-12-12

- [ ] **P2** [`SEC-60`](ledger/SEC/SEC-60.md) Passkeys : exiger la vérification de l'utilisateur (S) · *recette*

## AUD — Suivi de l'audit d'infrastructure de février

Contexte du domaine : [`ledger/AUD/README.md`](ledger/AUD/README.md).

- [ ] **P2** [`AUD-26`](ledger/AUD/AUD-26.md) `loadResource()` dans `onUpdate()` ; état comparé à une chaîne localisée ; `_tokenCallback` partagé entre…
- [ ] **P2** [`AUD-25`](ledger/AUD/AUD-25.md) `BASE_URL` de production en dur (`ApiClient.mc`) : bloque le multi-tenant
- [ ] **P3** [`AUD-35`](ledger/AUD/AUD-35.md) `debugPrint` restants dans le code livré de l'app (S)
- [ ] **P3** [`AUD-30`](ledger/AUD/AUD-30.md) Aucune limite **CPU** dans les compose (la mémoire est bornée : `AUD-7`). À poser une fois les charges…
- [ ] **P3** [`AUD-27`](ledger/AUD/AUD-27.md) Garmin : `SLOW_DOWN` arrête l'appairage au lieu d'allonger l'intervalle ; décalages fixes dans les layouts
- [ ] **P3** [`AUD-24`](ledger/AUD/AUD-24.md) Karoo : `SLOW_DOWN` (RFC 8628) arrête la connexion au lieu d'allonger l'intervalle ; un `interval` de 0 boucle
- [ ] **P3** [`AUD-21`](ledger/AUD/AUD-21.md) Pas de hors-ligne — voir `API-22` à `API-25`
- [ ] **P3** [`AUD-20`](ledger/AUD/AUD-20.md) Lints Flutter par défaut seulement (`analysis_options.yaml`)
- [ ] **P3** [`AUD-6`](ledger/AUD/AUD-6.md) `forwardedHeaders.insecure=true` sur Traefik (atténué par les règles `DOCKER-USER` qui ne laissent que Caddy…

## LEGAL — Politique de confidentialité

Contexte du domaine : [`ledger/LEGAL/README.md`](ledger/LEGAL/README.md).

- [ ] **P3** [`LEGAL-30`](ledger/LEGAL/LEGAL-30.md) La politique ne nomme pas les tags parmi le contenu créé (XS)
- [ ] **P3** [`LEGAL-26`](ledger/LEGAL/LEGAL-26.md) Revêtement des parcours : ODbL et mention de VersaTiles côté serveur (S)

## BILL — Monétisation

Contexte du domaine : [`ledger/BILL/README.md`](ledger/BILL/README.md).

- [ ] **P2** [`BILL-1`](ledger/BILL/BILL-1.md) Décider, vérifier, puis poser le socle (M)

## Ce qui ne se ferme pas par du code

Les mêmes entrées que plus haut, par ce qu'elles attendent : relire le code ne les fait pas avancer.

### À constater à la main (`recette`)

- **P1** [`MOB-272`](ledger/MOB/MOB-272.md) Les pages de l'app s'ouvrent sans transition : go_router 18 ne reconnaît plus le MaterialApp du SDK
- **P2** [`MOB-248`](ledger/MOB/MOB-248.md) OAuth : le consentement de l'app nomme l'application enregistrée et ses scopes
- **P2** [`MOB-198`](ledger/MOB/MOB-198.md) Carte d'un voyage vide sur iPad en français
- **P2** [`MOB-191`](ledger/MOB/MOB-191.md) « Ouvrir avec Pédalons » : un .gpx reçu d'une autre app
- **P2** [`MOB-170`](ledger/MOB/MOB-170.md) Tracer et modifier un parcours sur la carte dans l'app : recette sur appareil
- **P2** [`MOB-73`](ledger/MOB/MOB-73.md) Vérifier l'APK sur un Android sans Google Play Services
- **P2** [`MOB-20`](ledger/MOB/MOB-20.md) Performance
- **P2** [`MOB-5`](ledger/MOB/MOB-5.md) Exploration de parcours (21)
- **P3** [`MOB-270`](ledger/MOB/MOB-270.md) Fichier reçu dépilé par un lien en attente de connexion
- **P3** [`MOB-267`](ledger/MOB/MOB-267.md) Voyage dans l'app : une étape sans parcours prend une couleur de tracé, décalée du site
- **P3** [`MOB-265`](ledger/MOB/MOB-265.md) Fiche parcours à plusieurs pistes : réticule et km d'une montée dans le repère de sa piste
- **P3** [`MOB-259`](ledger/MOB/MOB-259.md) Changement d'équipe : le rôle d'administrateur de la plateforme est oublié
- **P3** [`MOB-251`](ledger/MOB/MOB-251.md) Une activation ou une réinitialisation commencée sur le site d'une équipe et ouverte dans l'app ne ramène pas sur ce site
- **P3** [`MOB-250`](ledger/MOB/MOB-250.md) Le refresh token de l'app survit à une désinstallation sur iOS
- **P3** [`MOB-229`](ledger/MOB/MOB-229.md) Tracés tiretés irréguliers sur iOS
- **P3** [`MOB-161`](ledger/MOB/MOB-161.md) Éditeur riche : insérer un tableau et en ajouter ou retirer lignes et colonnes
- **P3** [`MOB-149`](ledger/MOB/MOB-149.md) Basculer l'app sur `material_ui` / `cupertino_ui`, `markdown_widget` repris dans le dépôt
- **P1** [`WEB-310`](ledger/WEB/WEB-310.md) Page d'une sortie : choisir un groupe sans changer de page
- **P2** [`WEB-351`](ledger/WEB/WEB-351.md) Recette de l'éditeur de parcours web : souris, doigt, clavier et planificateur de l'app
- **P2** [`WEB-318`](ledger/WEB/WEB-318.md) Une heure « 8:30 » perdait sa fin dans le Markdown affiché
- **P2** [`WEB-317`](ledger/WEB/WEB-317.md) Domaines d'équipe : la connexion renvoie à l'écran du domaine principal
- **P2** [`WEB-289`](ledger/WEB/WEB-289.md) Centre d'aide : pages orientées tâche pour les membres, l'organisation et l'administration d'équipe
- **P2** [`WEB-202`](ledger/WEB/WEB-202.md) Planificateur : refonte du volet de réglages du tracé (pratique, calcul, circulation, côtes, recalcul)
- **P2** [`WEB-201`](ledger/WEB/WEB-201.md) Retoucher un parcours sur le site : ajuster la distance, déplacer l'arrivée
- **P3** [`WEB-333`](ledger/WEB/WEB-333.md) Module coupé : statistiques d'« À propos », étiquettes et calendrier général encore affichés
- **P3** [`WEB-332`](ledger/WEB/WEB-332.md) Pages de section d'un module coupé ouvertes par adresse directe (publications, agenda, calendrier, parcours, sortie)
- **P3** [`WEB-312`](ledger/WEB/WEB-312.md) La rose des départs habituels : les boucles du catalogue nocturne sur la page du générateur
- **P3** [`WEB-172`](ledger/WEB/WEB-172.md) Cartes homogènes : recette en navigateur de `WEB-167`
- **P1** [`API-299`](ledger/API/API-299.md) Demander la bêta Android depuis la page Applications, et suivre les demandes dans la plateforme
- **P2** [`API-291`](ledger/API/API-291.md) Un lien e-mailé mort ramène quand même sur le site de l'équipe
- **P2** [`API-281`](ledger/API/API-281.md) Montées nommées d'après OSM à l'import (col, selle, sommet)
- **P2** [`API-270`](ledger/API/API-270.md) OAuth : des scopes sur les jetons d'application, un consentement mémorisé
- **P2** [`API-269`](ledger/API/API-269.md) Domaines d'équipe : l'authentification sur le domaine principal, l'alias reçoit un code
- **P2** [`API-255`](ledger/API/API-255.md) Vignettes carrées élargies autour du tracé, avec leur emprise
- **P2** [`API-201`](ledger/API/API-201.md) OAuth : enregistrer les applications, vérifier `redirect_uri`, des scopes
- **P2** [`API-190`](ledger/API/API-190.md) Karoo : finir le filet de tests
- **P2** [`API-125`](ledger/API/API-125.md) Les restes d'`API-120` : ce que l'étape 0 n'a pas encore observé
- **P2** [`API-122`](ledger/API/API-122.md) L'état « déjà chez le service GPS » de « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge
- **P2** [`API-119`](ledger/API/API-119.md) « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge
- **P2** [`API-63`](ledger/API/API-63.md) Onboarding d'un Karoo refait de bout en bout (M, backend + web + mobile + Karoo)
- **P3** [`API-200`](ledger/API/API-200.md) OAuth des applications externes : l'écran de consentement dans l'app mobile
- **P3** [`API-151`](ledger/API/API-151.md) Passage à osm-route-details : banc de D+ et crédit web
- **P3** [`OPS-90`](ledger/OPS/OPS-90.md) Points de parcours sur un Garmin Edge par la Courses API, puis le drapeau en production
- **P3** [`OPS-41`](ledger/OPS/OPS-41.md) Mesure d'audience du site : consigner la recette, puis relire au bout d'un mois
- **P2** [`NOTIF-22`](ledger/NOTIF/NOTIF-22.md) L'annonce d'une sortie dans le canal d'équipe ne nomme pas ses groupes, celle d'un voyage pas sa fin
- **P2** [`NOTIF-21`](ledger/NOTIF/NOTIF-21.md) Le webhook d'équipe parle au canal avec les phrases de l'e-mail d'une personne inscrite
- **P3** [`NOTIF-23`](ledger/NOTIF/NOTIF-23.md) Relayer les commentaires d'une sortie ou d'un voyage vers un canal d'équipe, comme biketeam
- **P3** [`NOTIF-1`](ledger/NOTIF/NOTIF-1.md) Recette du webhook d'équipe
- **P2** [`ISSUE-5`](ledger/ISSUE/ISSUE-5.md) Visiteurs non connectés
- **P1** [`SEC-47`](ledger/SEC/SEC-47.md) Un retour de connexion à un service tiers n'est pas lié au navigateur qui l'a lancé
- **P2** [`SEC-60`](ledger/SEC/SEC-60.md) Passkeys : exiger la vérification de l'utilisateur

### Dépend d'un tiers ou d'une opération hors du dépôt (`externe`)

- **P1** [`MOB-64`](ledger/MOB/MOB-64.md) Publier Pédalons sur Google Play
- **P2** [`MOB-193`](ledger/MOB/MOB-193.md) Carte quittée pendant le chargement de son style : double dispose dans maplibre_native
- **P3** [`WEB-348`](ledger/WEB/WEB-348.md) Un seul libellé entre le site et l'app, et « Rétablir » rend un brouillon
- **P3** [`API-229`](ledger/API/API-229.md) Retirer les champs dépréciés des drapeaux d'équipe et leurs colonnes, une fois le mobile republié
- **P3** [`API-214`](ledger/API/API-214.md) Part de non-revêtu : mesurer l'écart réel entre le graphe du générateur et la page d'un parcours
- **P3** [`API-27`](ledger/API/API-27.md) Coût du lot de géométries — ce qui reste après 2.0.0
- **P2** [`OPS-89`](ledger/OPS/OPS-89.md) Exercice de restauration jamais mené depuis une autre machine
- **P2** [`OPS-80`](ledger/OPS/OPS-80.md) Borner journald à 14 jours sur l'hôte de production
- **P2** [`OPS-56`](ledger/OPS/OPS-56.md) Vérifier en prod le plateau du heap après `OPS-55`
- **P2** [`OPS-33`](ledger/OPS/OPS-33.md) Publier l'extension Karoo dans l'Extension Library de Hammerhead
- **P2** [`OPS-30`](ledger/OPS/OPS-30.md) Check Healthchecks du rafraîchissement des données des relecteurs des stores
- **P3** [`OPS-91`](ledger/OPS/OPS-91.md) Points de parcours sur un compteur Wahoo
- **P3** [`OPS-46`](ledger/OPS/OPS-46.md) (Optionnel) Alerte sur la taille du cache de tuiles du backend
- **P3** [`OPS-34`](ledger/OPS/OPS-34.md) Faire revalider la Search Console après `WEB-85`, `WEB-86` et `API-109`
- **P2** [`MIG-7`](ledger/MIG/MIG-7.md) Avant l'arrêt de biketeam
- **P3** [`MIG-2`](ledger/MIG/MIG-2.md) Redirections 302 → 301
- **P3** [`BRAND-11`](ledger/BRAND/BRAND-11.md) Un design system Pédalons pour /design
- **P3** [`SEC-52`](ledger/SEC/SEC-52.md) La clé de cloisonnement du moteur de parcours circule en clair sur le réseau partagé des piles, et le moteur…

### Attend une décision (`decision`)

- **P3** [`MOB-252`](ledger/MOB/MOB-252.md) Courbes de niveau dans l'application
- **P3** [`MOB-231`](ledger/MOB/MOB-231.md) Éditeur de voyage : description d'étape en texte seul, fuseau par étape, créer un voyage depuis l'Agenda
- **P3** [`MOB-203`](ledger/MOB/MOB-203.md) Où mène le retour après « Connecter un compteur » et après une suppression
- **P3** [`MOB-52`](ledger/MOB/MOB-52.md) Météo : garder ou non la ligne « Météo dès le … » sur les cartes du fil
- **P3** [`WEB-350`](ledger/WEB/WEB-350.md) Inverser et aller-retour dans l'éditeur de parcours, à reconcevoir sur le moteur Pédalons
- **P3** [`WEB-315`](ledger/WEB/WEB-315.md) Tableau dans un texte : boutons de bloc actifs dans une cellule, image collée orpheline
- **P3** [`WEB-293`](ledger/WEB/WEB-293.md) Captures d'écran du centre d'aide, site et application, refaites par un script
- **P3** [`WEB-81`](ledger/WEB/WEB-81.md) GPX à plusieurs traces : profil empilé et synchro faussée (S, priorité basse)
- **P3** [`API-298`](ledger/API/API-298.md) Générateur : une part de chemins « Comme d'habitude » propre à chaque équipe (R4 du lot 5)
- **P3** [`API-297`](ledger/API/API-297.md) Générateur : les lieux de l'équipe comme attracteurs
- **P3** [`API-277`](ledger/API/API-277.md) OAuth : retirer l'accord sans scope des apps 1.0.0 à 1.3.5
- **P3** [`API-250`](ledger/API/API-250.md) Supprimer un parcours ne regarde pas les sorties qui l'utilisent et que la personne ne voit pas
- **P3** [`API-209`](ledger/API/API-209.md) Carte des parcours en fréquentation : nombre de parcours par arête OSM, coloré selon le compte
- **P3** [`API-202`](ledger/API/API-202.md) Une application externe dans un navigateur ne peut pas appeler l'API (S, décision d'abord)
- **P3** [`API-17`](ledger/API/API-17.md) `?format=polyline` sur la géométrie de parcours
- **P2** [`OPS-29`](ledger/OPS/OPS-29.md) Météo des sorties en production : ce qui reste
- **P3** [`OPS-54`](ledger/OPS/OPS-54.md) Images Docker publiées sur un registry public, construites par la CI (étude)
- **P3** [`NOTIF-25`](ledger/NOTIF/NOTIF-25.md) Prévenir, au moment d'écrire, qu'un commentaire peut partir dans le salon de l'équipe
- **P3** [`NOTIF-2`](ledger/NOTIF/NOTIF-2.md) Décision produit sur l'e-mail
- **P3** [`ISSUE-11`](ledger/ISSUE/ISSUE-11.md) App mobile : signaler un problème et remonter les erreurs sans session

## Tests e2e à écrire ou à faire passer

Le champ `e2e` des entrées ouvertes : ce qui manque dans chaque suite. Une entrée sans ce champ n'a
pas encore été jugée ; `none` dit qu'aucun e2e n'a de sens pour elle.

### Web (Playwright, `frontend/e2e/`) : à écrire (`web:todo`)

- **P2** [`WEB-331`](ledger/WEB/WEB-331.md) Accueil : le sélecteur Sorties / Publications / Voyages ignore les modules des équipes
- **P3** [`API-26`](ledger/API/API-26.md) Carte multi-entités `GET /api/map/features`
- **P3** [`ISSUE-4`](ledger/ISSUE/ISSUE-4.md) Boucler avec le membre
- **P3** [`MIG-8`](ledger/MIG/MIG-8.md) Après l'arrêt de biketeam
- **P2** [`SEC-40`](ledger/SEC/SEC-40.md) La CSP complète du site n'est encore que rapportée (`Content-Security-Policy-Report-Only`) : lire les…

### Web (Playwright, `frontend/e2e/`) : écrits, pas encore verts (`web:written`)

- **P2** [`WEB-358`](ledger/WEB/WEB-358.md) Menu burger : le compte et les notifications avant l'installation, le thème et la langue
- **P3** [`WEB-359`](ledger/WEB/WEB-359.md) Profil : une seule entrée « Mon compte » dans la vue d'ensemble, groupes et icônes alignés entre le site et l'app

### Mobile (Patrol, `mobile/patrol_test/`) : à écrire (`mobile:todo`)

- **P2** [`MOB-257`](ledger/MOB/MOB-257.md) La fiche d'équipe n'est jamais relue : un module changé ailleurs reste affiché jusqu'au redémarrage
- **P2** [`MOB-256`](ledger/MOB/MOB-256.md) Accueil : le sélecteur Sorties / Publications / Voyages ignore les modules des équipes
- **P2** [`MOB-26`](ledger/MOB/MOB-26.md) Clés d'accès
- **P3** [`MOB-258`](ledger/MOB/MOB-258.md) Sections d'un module coupé ouvertes par lien profond, et retour vers Publications après une suppression
- **P3** [`API-216`](ledger/API/API-216.md) Carte de chaleur des parcours, pondérée par les sorties roulées
- **P3** [`API-8`](ledger/API/API-8.md) Voisins de publication (`prev`/`next`) — absents de tout le contrat `11.5.1` (balayage de tous les schémas le…

### Mobile (Patrol, `mobile/patrol_test/`) : écrits, pas encore verts (`mobile:written`)

- **P3** [`MOB-161`](ledger/MOB/MOB-161.md) Éditeur riche : insérer un tableau et en ajouter ou retirer lignes et colonnes

## Recettes à faire

Le champ `recette` des entrées ouvertes : ce qui reste à constater à la main, surface par surface.
Une surface reste `todo` tant qu'il y reste quelque chose à voir ; ce qui est déjà vu est dans l'entrée.

### Navigateur de bureau (`browser`)

- **P3** [`MOB-265`](ledger/MOB/MOB-265.md) Fiche parcours à plusieurs pistes : réticule et km d'une montée dans le repère de sa piste
- **P2** [`WEB-351`](ledger/WEB/WEB-351.md) Recette de l'éditeur de parcours web : souris, doigt, clavier et planificateur de l'app
- **P3** [`WEB-359`](ledger/WEB/WEB-359.md) Profil : une seule entrée « Mon compte » dans la vue d'ensemble, groupes et icônes alignés entre le site et l'app
- **P3** [`WEB-333`](ledger/WEB/WEB-333.md) Module coupé : statistiques d'« À propos », étiquettes et calendrier général encore affichés
- **P3** [`WEB-332`](ledger/WEB/WEB-332.md) Pages de section d'un module coupé ouvertes par adresse directe (publications, agenda, calendrier, parcours, sortie)
- **P3** [`WEB-315`](ledger/WEB/WEB-315.md) Tableau dans un texte : boutons de bloc actifs dans une cellule, image collée orpheline
- **P3** [`WEB-312`](ledger/WEB/WEB-312.md) La rose des départs habituels : les boucles du catalogue nocturne sur la page du générateur
- **P3** [`WEB-254`](ledger/WEB/WEB-254.md) Programme de sorties sur plusieurs dates, et propositions du générateur « à étudier »
- **P3** [`WEB-233`](ledger/WEB/WEB-233.md) Éditeur de parcours bloqué sur « Calcul de l'itinéraire… » avec une proposition, en dev seulement
- **P2** [`API-291`](ledger/API/API-291.md) Un lien e-mailé mort ramène quand même sur le site de l'équipe
- **P2** [`API-268`](ledger/API/API-268.md) Socle OIDC : `sub` stable, émetteur par domaine, audience, JWKS, découverte, `userinfo`, révocation
- **P3** [`API-216`](ledger/API/API-216.md) Carte de chaleur des parcours, pondérée par les sorties roulées
- **P1** [`SEC-47`](ledger/SEC/SEC-47.md) Un retour de connexion à un service tiers n'est pas lié au navigateur qui l'a lancé
- **P2** [`SEC-60`](ledger/SEC/SEC-60.md) Passkeys : exiger la vérification de l'utilisateur
- **P2** [`SEC-40`](ledger/SEC/SEC-40.md) La CSP complète du site n'est encore que rapportée (`Content-Security-Policy-Report-Only`) : lire les…

### Site sur un téléphone (`phone-web`)

- **P2** [`WEB-358`](ledger/WEB/WEB-358.md) Menu burger : le compte et les notifications avant l'installation, le thème et la langue
- **P2** [`WEB-351`](ledger/WEB/WEB-351.md) Recette de l'éditeur de parcours web : souris, doigt, clavier et planificateur de l'app
- **P2** [`WEB-201`](ledger/WEB/WEB-201.md) Retoucher un parcours sur le site : ajuster la distance, déplacer l'arrivée
- **P3** [`WEB-359`](ledger/WEB/WEB-359.md) Profil : une seule entrée « Mon compte » dans la vue d'ensemble, groupes et icônes alignés entre le site et l'app
- **P3** [`WEB-254`](ledger/WEB/WEB-254.md) Programme de sorties sur plusieurs dates, et propositions du générateur « à étudier »
- **P3** [`API-216`](ledger/API/API-216.md) Carte de chaleur des parcours, pondérée par les sorties roulées
- **P2** [`SEC-40`](ledger/SEC/SEC-40.md) La CSP complète du site n'est encore que rapportée (`Content-Security-Policy-Report-Only`) : lire les…

### Application Android (`android`)

- **P1** [`MOB-272`](ledger/MOB/MOB-272.md) Les pages de l'app s'ouvrent sans transition : go_router 18 ne reconnaît plus le MaterialApp du SDK
- **P2** [`MOB-257`](ledger/MOB/MOB-257.md) La fiche d'équipe n'est jamais relue : un module changé ailleurs reste affiché jusqu'au redémarrage
- **P2** [`MOB-256`](ledger/MOB/MOB-256.md) Accueil : le sélecteur Sorties / Publications / Voyages ignore les modules des équipes
- **P2** [`MOB-248`](ledger/MOB/MOB-248.md) OAuth : le consentement de l'app nomme l'application enregistrée et ses scopes
- **P2** [`MOB-191`](ledger/MOB/MOB-191.md) « Ouvrir avec Pédalons » : un .gpx reçu d'une autre app
- **P2** [`MOB-73`](ledger/MOB/MOB-73.md) Vérifier l'APK sur un Android sans Google Play Services
- **P2** [`MOB-20`](ledger/MOB/MOB-20.md) Performance
- **P3** [`MOB-270`](ledger/MOB/MOB-270.md) Fichier reçu dépilé par un lien en attente de connexion
- **P3** [`MOB-267`](ledger/MOB/MOB-267.md) Voyage dans l'app : une étape sans parcours prend une couleur de tracé, décalée du site
- **P3** [`MOB-265`](ledger/MOB/MOB-265.md) Fiche parcours à plusieurs pistes : réticule et km d'une montée dans le repère de sa piste
- **P3** [`MOB-259`](ledger/MOB/MOB-259.md) Changement d'équipe : le rôle d'administrateur de la plateforme est oublié
- **P3** [`MOB-258`](ledger/MOB/MOB-258.md) Sections d'un module coupé ouvertes par lien profond, et retour vers Publications après une suppression
- **P3** [`MOB-251`](ledger/MOB/MOB-251.md) Une activation ou une réinitialisation commencée sur le site d'une équipe et ouverte dans l'app ne ramène pas sur ce site
- **P3** [`MOB-149`](ledger/MOB/MOB-149.md) Basculer l'app sur `material_ui` / `cupertino_ui`, `markdown_widget` repris dans le dépôt
- **P2** [`WEB-351`](ledger/WEB/WEB-351.md) Recette de l'éditeur de parcours web : souris, doigt, clavier et planificateur de l'app
- **P3** [`WEB-359`](ledger/WEB/WEB-359.md) Profil : une seule entrée « Mon compte » dans la vue d'ensemble, groupes et icônes alignés entre le site et l'app
- **P2** [`API-291`](ledger/API/API-291.md) Un lien e-mailé mort ramène quand même sur le site de l'équipe
- **P2** [`API-270`](ledger/API/API-270.md) OAuth : des scopes sur les jetons d'application, un consentement mémorisé
- **P2** [`API-268`](ledger/API/API-268.md) Socle OIDC : `sub` stable, émetteur par domaine, audience, JWKS, découverte, `userinfo`, révocation
- **P2** [`API-63`](ledger/API/API-63.md) Onboarding d'un Karoo refait de bout en bout (M, backend + web + mobile + Karoo)
- **P3** [`API-200`](ledger/API/API-200.md) OAuth des applications externes : l'écran de consentement dans l'app mobile
- **P1** [`SEC-47`](ledger/SEC/SEC-47.md) Un retour de connexion à un service tiers n'est pas lié au navigateur qui l'a lancé
- **P2** [`SEC-60`](ledger/SEC/SEC-60.md) Passkeys : exiger la vérification de l'utilisateur

### Application iOS (`ios`)

- **P2** [`MOB-257`](ledger/MOB/MOB-257.md) La fiche d'équipe n'est jamais relue : un module changé ailleurs reste affiché jusqu'au redémarrage
- **P2** [`MOB-256`](ledger/MOB/MOB-256.md) Accueil : le sélecteur Sorties / Publications / Voyages ignore les modules des équipes
- **P2** [`MOB-248`](ledger/MOB/MOB-248.md) OAuth : le consentement de l'app nomme l'application enregistrée et ses scopes
- **P2** [`MOB-198`](ledger/MOB/MOB-198.md) Carte d'un voyage vide sur iPad en français
- **P2** [`MOB-191`](ledger/MOB/MOB-191.md) « Ouvrir avec Pédalons » : un .gpx reçu d'une autre app
- **P2** [`MOB-170`](ledger/MOB/MOB-170.md) Tracer et modifier un parcours sur la carte dans l'app : recette sur appareil
- **P2** [`MOB-20`](ledger/MOB/MOB-20.md) Performance
- **P2** [`MOB-5`](ledger/MOB/MOB-5.md) Exploration de parcours (21)
- **P3** [`MOB-270`](ledger/MOB/MOB-270.md) Fichier reçu dépilé par un lien en attente de connexion
- **P3** [`MOB-267`](ledger/MOB/MOB-267.md) Voyage dans l'app : une étape sans parcours prend une couleur de tracé, décalée du site
- **P3** [`MOB-265`](ledger/MOB/MOB-265.md) Fiche parcours à plusieurs pistes : réticule et km d'une montée dans le repère de sa piste
- **P3** [`MOB-259`](ledger/MOB/MOB-259.md) Changement d'équipe : le rôle d'administrateur de la plateforme est oublié
- **P3** [`MOB-258`](ledger/MOB/MOB-258.md) Sections d'un module coupé ouvertes par lien profond, et retour vers Publications après une suppression
- **P3** [`MOB-251`](ledger/MOB/MOB-251.md) Une activation ou une réinitialisation commencée sur le site d'une équipe et ouverte dans l'app ne ramène pas sur ce site
- **P3** [`MOB-250`](ledger/MOB/MOB-250.md) Le refresh token de l'app survit à une désinstallation sur iOS
- **P3** [`MOB-229`](ledger/MOB/MOB-229.md) Tracés tiretés irréguliers sur iOS
- **P3** [`MOB-161`](ledger/MOB/MOB-161.md) Éditeur riche : insérer un tableau et en ajouter ou retirer lignes et colonnes
- **P3** [`MOB-149`](ledger/MOB/MOB-149.md) Basculer l'app sur `material_ui` / `cupertino_ui`, `markdown_widget` repris dans le dépôt
- **P3** [`WEB-359`](ledger/WEB/WEB-359.md) Profil : une seule entrée « Mon compte » dans la vue d'ensemble, groupes et icônes alignés entre le site et l'app
- **P2** [`API-291`](ledger/API/API-291.md) Un lien e-mailé mort ramène quand même sur le site de l'équipe
- **P2** [`API-270`](ledger/API/API-270.md) OAuth : des scopes sur les jetons d'application, un consentement mémorisé
- **P2** [`API-268`](ledger/API/API-268.md) Socle OIDC : `sub` stable, émetteur par domaine, audience, JWKS, découverte, `userinfo`, révocation
- **P3** [`API-200`](ledger/API/API-200.md) OAuth des applications externes : l'écran de consentement dans l'app mobile
- **P1** [`SEC-47`](ledger/SEC/SEC-47.md) Un retour de connexion à un service tiers n'est pas lié au navigateur qui l'a lancé
- **P2** [`SEC-60`](ledger/SEC/SEC-60.md) Passkeys : exiger la vérification de l'utilisateur

### Karoo (`karoo`)

- **P2** [`API-268`](ledger/API/API-268.md) Socle OIDC : `sub` stable, émetteur par domaine, audience, JWKS, découverte, `userinfo`, révocation
- **P2** [`API-263`](ledger/API/API-263.md) Karoo : une synchro échoue sans envoyer de requête (« Envoi impossible ») quand le jeton d'accès a expiré
- **P2** [`API-190`](ledger/API/API-190.md) Karoo : finir le filet de tests
- **P2** [`API-189`](ledger/API/API-189.md) Karoo : l'étape Hammerhead ne rend jamais la main
- **P2** [`API-122`](ledger/API/API-122.md) L'état « déjà chez le service GPS » de « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge
- **P2** [`API-119`](ledger/API/API-119.md) « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge
- **P3** [`API-77`](ledger/API/API-77.md) Météo sur Karoo et Garmin
- **P2** [`OPS-33`](ledger/OPS/OPS-33.md) Publier l'extension Karoo dans l'Extension Library de Hammerhead
- **P3** [`SEC-12`](ledger/SEC/SEC-12.md) Voir la table des constats faibles de l'audit ; L1 et L5 à L9 sont livrés sous `SEC-20`, L12 et L13 sous…
- **P3** [`AUD-24`](ledger/AUD/AUD-24.md) Karoo : `SLOW_DOWN` (RFC 8628) arrête la connexion au lieu d'allonger l'intervalle ; un `interval` de 0 boucle

### Garmin (`garmin`)

- **P2** [`API-268`](ledger/API/API-268.md) Socle OIDC : `sub` stable, émetteur par domaine, audience, JWKS, découverte, `userinfo`, révocation
- **P2** [`API-196`](ledger/API/API-196.md) Garmin : fuseau de la sortie, lieu, équipe, état — ce que `details=true` donnerait
- **P2** [`API-122`](ledger/API/API-122.md) L'état « déjà chez le service GPS » de « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge
- **P2** [`API-119`](ledger/API/API-119.md) « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge
- **P2** [`API-63`](ledger/API/API-63.md) Onboarding d'un Karoo refait de bout en bout (M, backend + web + mobile + Karoo)
- **P3** [`API-111`](ledger/API/API-111.md) App Garmin sur les montres qui suivent un parcours
- **P3** [`API-110`](ledger/API/API-110.md) App Garmin : rendre les Edge plus anciens éligibles
- **P3** [`API-77`](ledger/API/API-77.md) Météo sur Karoo et Garmin
- **P3** [`OPS-90`](ledger/OPS/OPS-90.md) Points de parcours sur un Garmin Edge par la Courses API, puis le drapeau en production
- **P2** [`AUD-26`](ledger/AUD/AUD-26.md) `loadResource()` dans `onUpdate()` ; état comparé à une chaîne localisée ; `_tokenCallback` partagé entre…
- **P2** [`AUD-25`](ledger/AUD/AUD-25.md) `BASE_URL` de production en dur (`ApiClient.mc`) : bloque le multi-tenant
- **P3** [`AUD-27`](ledger/AUD/AUD-27.md) Garmin : `SLOW_DOWN` arrête l'appairage au lieu d'allonger l'intervalle ; décalages fixes dans les layouts

### En production (`prod`)

- **P2** [`MOB-37`](ledger/MOB/MOB-37.md) Les tests Patrol la nuit sur un émulateur Android : l'émulateur tient avec un écran réduit, passage de nuit encore suspendu
- **P1** [`WEB-310`](ledger/WEB/WEB-310.md) Page d'une sortie : choisir un groupe sans changer de page
- **P2** [`WEB-318`](ledger/WEB/WEB-318.md) Une heure « 8:30 » perdait sa fin dans le Markdown affiché
- **P2** [`WEB-201`](ledger/WEB/WEB-201.md) Retoucher un parcours sur le site : ajuster la distance, déplacer l'arrivée
- **P3** [`WEB-312`](ledger/WEB/WEB-312.md) La rose des départs habituels : les boucles du catalogue nocturne sur la page du générateur
- **P1** [`API-299`](ledger/API/API-299.md) Demander la bêta Android depuis la page Applications, et suivre les demandes dans la plateforme
- **P2** [`API-281`](ledger/API/API-281.md) Montées nommées d'après OSM à l'import (col, selle, sommet)
- **P2** [`API-270`](ledger/API/API-270.md) OAuth : des scopes sur les jetons d'application, un consentement mémorisé
- **P2** [`API-269`](ledger/API/API-269.md) Domaines d'équipe : l'authentification sur le domaine principal, l'alias reçoit un code
- **P2** [`API-268`](ledger/API/API-268.md) Socle OIDC : `sub` stable, émetteur par domaine, audience, JWKS, découverte, `userinfo`, révocation
- **P2** [`API-255`](ledger/API/API-255.md) Vignettes carrées élargies autour du tracé, avec leur emprise
- **P2** [`API-207`](ledger/API/API-207.md) Générateur de parcours au-delà du réseau de l'équipe : le catalogue (lot 7) et `SEC-52`
- **P2** [`API-201`](ledger/API/API-201.md) OAuth : enregistrer les applications, vérifier `redirect_uri`, des scopes
- **P2** [`API-125`](ledger/API/API-125.md) Les restes d'`API-120` : ce que l'étape 0 n'a pas encore observé
- **P3** [`API-151`](ledger/API/API-151.md) Passage à osm-route-details : banc de D+ et crédit web
- **P2** [`OPS-89`](ledger/OPS/OPS-89.md) Exercice de restauration jamais mené depuis une autre machine
- **P2** [`OPS-70`](ledger/OPS/OPS-70.md) Accélérer le match d'une retouche dans osm-route-details (P90 ≈ 2,1 s pour 200 ms visés)
- **P3** [`OPS-76`](ledger/OPS/OPS-76.md) L'alerte SlowResponses compte la durée des flux SSE
- **P3** [`OPS-41`](ledger/OPS/OPS-41.md) Mesure d'audience du site : consigner la recette, puis relire au bout d'un mois
- **P2** [`NOTIF-22`](ledger/NOTIF/NOTIF-22.md) L'annonce d'une sortie dans le canal d'équipe ne nomme pas ses groupes, celle d'un voyage pas sa fin
- **P2** [`NOTIF-21`](ledger/NOTIF/NOTIF-21.md) Le webhook d'équipe parle au canal avec les phrases de l'e-mail d'une personne inscrite
- **P3** [`NOTIF-23`](ledger/NOTIF/NOTIF-23.md) Relayer les commentaires d'une sortie ou d'un voyage vers un canal d'équipe, comme biketeam
- **P3** [`NOTIF-1`](ledger/NOTIF/NOTIF-1.md) Recette du webhook d'équipe
- **P2** [`ISSUE-5`](ledger/ISSUE/ISSUE-5.md) Visiteurs non connectés
- **P2** [`SEC-40`](ledger/SEC/SEC-40.md) La CSP complète du site n'est encore que rapportée (`Content-Security-Policy-Report-Only`) : lire les…
- **P3** [`SEC-52`](ledger/SEC/SEC-52.md) La clé de cloisonnement du moteur de parcours circule en clair sur le réseau partagé des piles, et le moteur…

## Délibérément dehors

À relire avant de rouvrir l'un de ces points : chacun a été écarté avec un motif, et plusieurs
sont des invariants que le code garde. Rouvert, il redevient une entrée ouverte sous le même
identifiant.

- [`MOB-171`](ledger/MOB/MOB-171.md) Paramètres plateforme d'une équipe dans l'app
- [`MOB-136`](ledger/MOB/MOB-136.md) Adresse sous le nom des lieux de départ et d'arrivée
- [`MOB-131`](ledger/MOB/MOB-131.md) « Me localiser » sur les cartes de l'app
- [`MOB-89`](ledger/MOB/MOB-89.md) Pages personnalisées d'équipe en puces de section, comme les onglets du web
- [`MOB-88`](ledger/MOB/MOB-88.md) Mode mono-équipe dans l'app
- [`MOB-85`](ledger/MOB/MOB-85.md) Nom du point sous l'info-bulle du profil
- [`MOB-74`](ledger/MOB/MOB-74.md) Exclure du manifeste Android les pages du site sans écran dans l'app
- [`MOB-61`](ledger/MOB/MOB-61.md) Recherche et tags des anciennes adresses du fil dans l'app
- [`MOB-50`](ledger/MOB/MOB-50.md) Cloche des notifications dans l'en-tête du Profil
- [`MOB-24`](ledger/MOB/MOB-24.md) Édition et création de contenu au mobile — hors sorties, modèles de sortie, parcours et publications
- [`MOB-23`](ledger/MOB/MOB-23.md) Écran de profil public d'un membre
- [`MOB-22`](ledger/MOB/MOB-22.md) Jeu d'icônes Tabler côté mobile
- [`WEB-355`](ledger/WEB/WEB-355.md) Un POI de la carte devient un point de parcours
- [`WEB-354`](ledger/WEB/WEB-354.md) Points de parcours : cas e2e des gestes, flèches du clavier, liste à champ « km »
- [`WEB-353`](ledger/WEB/WEB-353.md) Zones à éviter, par équipe, dans le planificateur
- [`WEB-352`](ledger/WEB/WEB-352.md) Popularité interne : surligner les tronçons déjà empruntés par l'équipe
- [`WEB-255`](ledger/WEB/WEB-255.md) Feuille de sortie : « Qui prépare quoi » et « confié à »
- [`WEB-191`](ledger/WEB/WEB-191.md) Aperçu GPX : la molette zoome la carte pleine largeur au lieu de faire défiler la page
- [`WEB-171`](ledger/WEB/WEB-171.md) Mention de fuseau en ligne sur le site, comme dans l'app
- [`WEB-159`](ledger/WEB/WEB-159.md) Interrupteur Pente · Revêtement · Météo dans l'en-tête du profil en surimpression (web)
- [`WEB-109`](ledger/WEB/WEB-109.md) POI suggérés le long d'un parcours
- [`WEB-105`](ledger/WEB/WEB-105.md) Surface dans les exports GPX et FIT, second passage de costing sur l'inconnu
- [`WEB-104`](ledger/WEB/WEB-104.md) Plafond de tuiles MNT et limite de débit propres à `POST /api/router/elevation`
- [`WEB-103`](ledger/WEB/WEB-103.md) Altitudes FAST d'un tracé rouvert sans état
- [`WEB-91`](ledger/WEB/WEB-91.md) Statistiques d'audience pour les admins de club
- [`WEB-65`](ledger/WEB/WEB-65.md) Tableau de bord pour un admin de plateforme non membre
- [`WEB-58`](ledger/WEB/WEB-58.md) Redirection des anciennes adresses du profil
- [`WEB-54`](ledger/WEB/WEB-54.md) Calendrier rendu côté serveur dans le mauvais fuseau, sans préférence `timezone`
- [`WEB-44`](ledger/WEB/WEB-44.md) Passkey en tête du formulaire de connexion
- [`WEB-12`](ledger/WEB/WEB-12.md) Mode sombre dérivé au web
- [`WEB-11`](ledger/WEB/WEB-11.md) Jetons `--pdl-*` au web
- [`WEB-10`](ledger/WEB/WEB-10.md) Minimum de 44 px sur les boutons web
- [`WEB-9`](ledger/WEB/WEB-9.md) Gabarits tactiles portés au web
- [`WEB-8`](ledger/WEB/WEB-8.md) Scroll infini côté web
- [`API-295`](ledger/API/API-295.md) Typologie de la page d'un parcours tirée du graphe du moteur au lieu des tuiles VersaTiles (lot 8)
- [`API-248`](ledger/API/API-248.md) Le numéro d'un modèle est consommé dès le brouillon, et la création d'une sortie n'est pas idempotente
- [`API-205`](ledger/API/API-205.md) Finir le générateur Java d'équipe
- [`API-192`](ledger/API/API-192.md) Les étapes de voyage dans l'app Garmin
- [`API-183`](ledger/API/API-183.md) Renvoyer tout le parc aux services GPS après `API-182`
- [`API-175`](ledger/API/API-175.md) Retirer la colonne `elevation_refresh.backfill` et la priorité qui la lit
- [`API-167`](ledger/API/API-167.md) Aligner le séparateur des sorties (` · `) sur celui des étapes (` - `)
- [`API-166`](ledger/API/API-166.md) Envoi groupé de toutes les étapes dès que la première entre dans la fenêtre
- [`API-165`](ledger/API/API-165.md) Envoi automatique d'un voyage sans étape (sa route globale)
- [`API-127`](ledger/API/API-127.md) Contourner `ROUTE_PLANNER_DISABLED` d'un aperçu tracé
- [`API-124`](ledger/API/API-124.md) `dominantHeadwindAzimuthDeg()` (vcyclist g31) dans `WindEstimator`
- [`API-116`](ledger/API/API-116.md) Couper la mesure d'audience pour un club
- [`API-114`](ledger/API/API-114.md) Import depuis OpenRunner ou VisuGPX
- [`API-113`](ledger/API/API-113.md) Import d'un GPX par URL dans les outils GPX
- [`API-93`](ledger/API/API-93.md) Statistiques de voyage stockées en base
- [`API-89`](ledger/API/API-89.md) Fin stockée pendant le déploiement à chaud
- [`API-67`](ledger/API/API-67.md) « Mes équipes » d'un admin de plateforme
- [`API-54`](ledger/API/API-54.md) exiftool pour retirer les métadonnées des images
- [`API-52`](ledger/API/API-52.md) Durcir `ImageMetadataStripper`
- [`API-47`](ledger/API/API-47.md) Les documents joints gardent leurs métadonnées
- [`API-34`](ledger/API/API-34.md) `acceptTerms` obligatoire à l'inscription (contrat `4.1.0`)
- [`API-33`](ledger/API/API-33.md) `GET /api/rides` et listes mono-type
- [`API-32`](ledger/API/API-32.md) Champ de contact libre sur une annonce
- [`API-31`](ledger/API/API-31.md) Position exacte d'une annonce
- [`API-30`](ledger/API/API-30.md) Repli sur `createdBy` pour le meneur
- [`API-29`](ledger/API/API-29.md) Liste d'attente (`waitlisted`)
- [`API-24`](ledger/API/API-24.md) URLs d'images signées
- [`API-21`](ledger/API/API-21.md) Pagination par curseur
- [`API-19`](ledger/API/API-19.md) `GET /api/search?q&types=&limit` unifié
- [`OPS-63`](ledger/OPS/OPS-63.md) Erreurs côté client web et mobile (GlitchTip)
- [`OPS-62`](ledger/OPS/OPS-62.md) Métriques du frontend SSR
- [`OPS-40`](ledger/OPS/OPS-40.md) Compter des visites plutôt que des pages vues
- [`OPS-39`](ledger/OPS/OPS-39.md) Mesure d'audience par les journaux d'accès
- [`OPS-38`](ledger/OPS/OPS-38.md) Matomo pour la mesure d'audience
- [`OPS-37`](ledger/OPS/OPS-37.md) Plausible CE pour la mesure d'audience
- [`OPS-18`](ledger/OPS/OPS-18.md) Rotation des secrets exposés par les sauvegardes en clair
- [`NOTIF-19`](ledger/NOTIF/NOTIF-19.md) Activation du push proposée seulement dans la boîte de notifications
- [`NOTIF-8`](ledger/NOTIF/NOTIF-8.md) Tests Vitest de la cloche et de la page Notifications
- [`NOTIF-7`](ledger/NOTIF/NOTIF-7.md) Temps réel des notifications (SSE)
- [`NOTIF-6`](ledger/NOTIF/NOTIF-6.md) Isolat de fond du push (`onBackgroundMessage`)
- [`NOTIF-5`](ledger/NOTIF/NOTIF-5.md) Badge iOS du push
- [`MOD-5`](ledger/MOD/MOD-5.md) Contenu masqué d'un compte effacé
- [`ISSUE-10`](ledger/ISSUE/ISSUE-10.md) Staging et la production servent publiquement leurs sourcemaps
- [`BRAND-3`](ledger/BRAND/BRAND-3.md) Test de concordance des tables de couleurs web et mobile
- [`SEC-14`](ledger/SEC/SEC-14.md) Images externes dans le markdown ; le parseur XML et le paramètre non encodé sont livrés sous `SEC-21`
- [`AUD-33`](ledger/AUD/AUD-33.md) Pagination des routes côté Karoo
- [`AUD-8`](ledger/AUD/AUD-8.md) VCL Varnish réduite à un `backend default` et une règle de contournement du cache (`API-43`) : ni purge, ni…
- [`AUD-1`](ledger/AUD/AUD-1.md) Déploiement automatique (CD) depuis GitHub
- [`LEGAL-20`](ledger/LEGAL/LEGAL-20.md) Mesure d'audience par un service SaaS
- [`LEGAL-17`](ledger/LEGAL/LEGAL-17.md) Responsable du traitement par domaine
- [`LEGAL-16`](ledger/LEGAL/LEGAL-16.md) Journal des accès des admins plateforme
- [`LEGAL-14`](ledger/LEGAL/LEGAL-14.md) Notification des changements de politique dans l'app
