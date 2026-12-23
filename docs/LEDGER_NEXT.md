# La suite : ce qui reste à faire

<!-- Généré par `node scripts/ledger.mjs index` à partir de docs/ledger/ : ne pas modifier à la main. -->

Index des **154 entrées ouvertes** et des 102 entrées écartées. Chaque entrée a son fichier
dans [`ledger/`](ledger/) ; le format, les gestes et la nomenclature sont dans
[`ledger/README.md`](ledger/README.md). Ce qui est livré : [`LEDGER_DONE.md`](LEDGER_DONE.md).

78 de ces entrées ne se ferment pas par du code (*recette*, *externe*, *decision*) : elles sont
reprises [en fin de fichier](#ce-qui-ne-se-ferme-pas-par-du-code). Les mêmes entrées encore, par suite
[e2e](#tests-e2e-à-écrire-ou-à-faire-passer) (9) et par surface de [recette](#recettes-à-faire) (54) : ce qui reste à faire.

Chaque ligne porte la priorité de son entrée (`P0` à `P3`, échelle dans
[`ledger/README.md`](ledger/README.md)) ; dans chaque section, les entrées sont triées par priorité.

## Priorités P0 et P1

Les entrées ouvertes `P0` et `P1`, tous domaines confondus : `P0` puis `P1`, puis par taille
(XS, S, M, L, sans taille en dernier). Les mêmes entrées sont aussi dans leur domaine plus bas.

- **P1** [`WEB-417`](ledger/WEB/WEB-417.md) Page d'une sortie ou d'un voyage : « Terminée » dès le départ, alors que la carte dit « En cours » (XS)
- **P1** [`MOB-64`](ledger/MOB/MOB-64.md) Publier Pédalons sur Google Play (S) · *externe*
- **P1** [`WEB-409`](ledger/WEB/WEB-409.md) Ouvrir une sortie suffit à la marquer « Modifications non publiées » : l'éditeur de texte réécrit l'annonce au montage (S)
- **P1** [`WEB-408`](ledger/WEB/WEB-408.md) Programme et sortie créés depuis un modèle : dimanche 08:00 proposé, l'heure du modèle est ignorée (S)
- **P1** [`API-344`](ledger/API/API-344.md) Météo d'une sortie : deux modèles de prévision mélangés, 9 °C au départ dans le résumé et 6 °C dans le tableau (S)
- **P1** [`API-320`](ledger/API/API-320.md) Garmin : rouvrir l'app après dix minutes redemande l'appairage, et une session finie laisse « erreur de connexion » (S) · *recette*
- **P1** [`NOTIF-31`](ledger/NOTIF/NOTIF-31.md) Remplacer le parcours déjà choisi d'un groupe ne prévient personne (S) · *decision*

## MOB — Application mobile

Contexte du domaine : [`ledger/MOB/README.md`](ledger/MOB/README.md).

- [ ] **P2** [`MOB-298`](ledger/MOB/MOB-298.md) App : un rafraîchissement raté garde la fiche d'un voyage, et un bandeau dit l'échec sur les fiches sortie, voyage et équipe (S)
- [ ] **P2** [`MOB-296`](ledger/MOB/MOB-296.md) App : notifications réactivées dans les réglages du téléphone, le bandeau « bloquées » reste et rien n'arrive (XS) · *recette*
- [ ] **P2** [`MOB-294`](ledger/MOB/MOB-294.md) App : un lien ou une notification ouverts pendant une saisie jettent le formulaire sans demander (M) · *recette*
- [ ] **P2** [`MOB-293`](ledger/MOB/MOB-293.md) App : un tirer-pour-rafraîchir raté sur un voyage doit-il garder la fiche, comme sur une sortie ? (S) · *decision*
- [ ] **P2** [`MOB-290`](ledger/MOB/MOB-290.md) Lots livrés jamais vus sur un appareil : flux des parcours, QR d'appairage Karoo et Garmin (S) · *recette*
- [ ] **P2** [`MOB-198`](ledger/MOB/MOB-198.md) Carte d'un voyage vide sur iPad en français (S) · *recette*
- [ ] **P3** [`MOB-304`](ledger/MOB/MOB-304.md) Éditeur riche : les actions d'un tableau en icônes (S) · *recette*
- [ ] **P3** [`MOB-303`](ledger/MOB/MOB-303.md) Texte à la taille maximale : carte des parcours écrasée par sa légende, onglets et « Autour de moi » coupés (S)
- [ ] **P3** [`MOB-299`](ledger/MOB/MOB-299.md) iPhone : si iOS arrête la page de l'éditeur riche, l'écran reste vide (S)
- [ ] **P3** [`MOB-285`](ledger/MOB/MOB-285.md) La page du Karoo annonce « Votre Karoo est prêt » sans Karoo associé (S) · *recette*

### Authentification : défauts relevés par l'audit du 2026-12-12

- [ ] **P3** [`MOB-250`](ledger/MOB/MOB-250.md) Le refresh token de l'app survit à une désinstallation sur iOS (XS) · *recette*

### Authentification : socle OIDC, clients déclarés, scopes, domaines d'équipe (plan du 2026-12-12)

- [ ] **P2** [`MOB-248`](ledger/MOB/MOB-248.md) OAuth : le consentement de l'app nomme l'application enregistrée et ses scopes (S) · *recette*

### Couverture e2e Patrol — ce que les tests ne couvrent pas encore

- [ ] **P2** [`MOB-37`](ledger/MOB/MOB-37.md) Les tests Patrol la nuit sur un émulateur Android : passage de nuit rétabli, premières nuits à surveiller · *recette*
- [ ] **P2** [`MOB-26`](ledger/MOB/MOB-26.md) Clés d'accès · *tests*

### Distribution : Google Play et APK hors Play

- [ ] **P1** [`MOB-64`](ledger/MOB/MOB-64.md) Publier Pédalons sur Google Play (S) · *externe*
- [ ] **P2** [`MOB-73`](ledger/MOB/MOB-73.md) Vérifier l'APK sur un Android sans Google Play Services · *recette*

### Éditeurs dans l'app : recette, tests Patrol et restes

- [ ] **P3** [`MOB-161`](ledger/MOB/MOB-161.md) Éditeur riche : insérer un tableau et en ajouter ou retirer lignes et colonnes (S) · *recette*

### Parcours : générateur, itinéraire, retouche et traces

- [ ] **P2** [`MOB-305`](ledger/MOB/MOB-305.md) Le revêtement distingue l'asphalte selon le trafic, dans l'app (M)

### Parcours dans l'app : planificateur, générateur, retouche, outils GPX

- [ ] **P2** [`MOB-191`](ledger/MOB/MOB-191.md) « Ouvrir avec Pédalons » : un .gpx reçu d'une autre app (M) · *recette*

### Recette sur une application qui tourne

- [ ] **P2** [`MOB-20`](ledger/MOB/MOB-20.md) Performance (M)

### Refonte de l'affichage : recette sur Pixel du 16 novembre 2026

- [ ] **P3** [`MOB-203`](ledger/MOB/MOB-203.md) Où mène le retour après « Connecter un compteur » et après une suppression (XS) · *recette*

## WEB — Site web

Contexte du domaine : [`ledger/WEB/README.md`](ledger/WEB/README.md).

- [ ] **P2** [`WEB-393`](ledger/WEB/WEB-393.md) Le menu « ⋯ » d'une carte ne met à jour ni l'accueil ni les calendriers après « Publier » ou « Supprimer » (XS)
- [ ] **P2** [`WEB-289`](ledger/WEB/WEB-289.md) Centre d'aide : pages orientées tâche pour les membres, l'organisation et l'administration d'équipe (L) · *recette*
- [ ] **P3** [`WEB-394`](ledger/WEB/WEB-394.md) « Supprimer définitivement » une publication relit la fiche effacée et reçoit un 404 (XS)
- [ ] **P3** [`WEB-378`](ledger/WEB/WEB-378.md) Gardes de page au SSR : un vrai 302 au lieu d'un 200 vide (`<Navigate>` ne fait rien côté serveur) (S)

### Authentification : socle OIDC, clients déclarés, scopes, domaines d'équipe (plan du 2026-12-12)

- [ ] **P2** [`WEB-317`](ledger/WEB/WEB-317.md) Domaines d'équipe : la connexion renvoie à l'écran du domaine principal (M) · *recette*

### Évaluation du site par un regard d'administration d'équipe (23 décembre 2026)

- [ ] **P2** [`WEB-413`](ledger/WEB/WEB-413.md) Visibilité d'une équipe : « tout le monde peut la rejoindre », même quand l'adhésion libre est coupée (XS)
- [ ] **P2** [`WEB-412`](ledger/WEB/WEB-412.md) Supprimer une équipe : « irréversible » et « toutes les données supprimées » ne sont pas ce que fait le serveur (S)
- [ ] **P3** [`WEB-415`](ledger/WEB/WEB-415.md) Notifications du profil : l'introduction parle d'e-mails et de push même quand le site n'envoie ni l'un ni l'autre (XS)
- [ ] **P3** [`WEB-414`](ledger/WEB/WEB-414.md) Paramètres d'équipe : page longue, logo sous « Description », lieu en coordonnées, offre grisée sans explication (S)

### Évaluation du site par un regard d'organisation de sorties (23 décembre 2026)

- [ ] **P1** [`WEB-409`](ledger/WEB/WEB-409.md) Ouvrir une sortie suffit à la marquer « Modifications non publiées » : l'éditeur de texte réécrit l'annonce au montage (S)
- [ ] **P1** [`WEB-408`](ledger/WEB/WEB-408.md) Programme et sortie créés depuis un modèle : dimanche 08:00 proposé, l'heure du modèle est ignorée (S)
- [ ] **P2** [`WEB-410`](ledger/WEB/WEB-410.md) Programme de sorties : publier ou programmer la parution de toute la série d'un geste (M) · *decision*
- [ ] **P3** [`WEB-411`](ledger/WEB/WEB-411.md) Page Programme : deux modèles du même nom ne se distinguent que par leur numéro (XS)

### Évaluation du site par un regard de cycliste (23 décembre 2026)

- [ ] **P1** [`WEB-417`](ledger/WEB/WEB-417.md) Page d'une sortie ou d'un voyage : « Terminée » dès le départ, alors que la carte dit « En cours » (XS)
- [ ] **P2** [`WEB-404`](ledger/WEB/WEB-404.md) Un groupe qui part avant l'heure de la sortie : l'en-tête annonce une heure trop tardive, et « premier départ » est faux (S)
- [ ] **P3** [`WEB-407`](ledger/WEB/WEB-407.md) Page d'une sortie au téléphone, vue « Tous » : le premier « Rejoindre » est à plus de trois écrans (S) · *decision*
- [ ] **P3** [`WEB-406`](ledger/WEB/WEB-406.md) « S'inscrire » sur le tableau de bord d'équipe, « Rejoindre » sur la sortie (XS)
- [ ] **P3** [`WEB-405`](ledger/WEB/WEB-405.md) Choix de la base d'une sortie : « Enregistrer comme modèle » coupé, et le modèle présélectionné est le premier par ordre alphabétique (XS)

### Feuille de sortie : plan du 2026-12-01

- [ ] **P3** [`WEB-254`](ledger/WEB/WEB-254.md) Programme de sorties sur plusieurs dates, et propositions du générateur « à étudier » (L)

### Parcours : générateur, itinéraire, retouche et traces

- [ ] **P2** [`WEB-403`](ledger/WEB/WEB-403.md) Le revêtement distingue l'asphalte selon le trafic (M) · *tests*
- [ ] **P3** [`WEB-312`](ledger/WEB/WEB-312.md) La rose des départs habituels : les boucles du catalogue nocturne sur la page du générateur (M) · *recette*

### Parcours : planificateur, retouche et traces

- [ ] **P2** [`WEB-202`](ledger/WEB/WEB-202.md) Planificateur : refonte du volet de réglages du tracé (pratique, calcul, circulation, côtes, recalcul) (L) · *recette*

### Refontes d'interface : ce que la recette du 16 novembre 2026 n'a pas vu

- [ ] **P3** [`WEB-172`](ledger/WEB/WEB-172.md) Cartes homogènes : recette en navigateur de `WEB-167` (S) · *recette*

## API — Contrat d'API et backend

Contexte du domaine : [`ledger/API/README.md`](ledger/API/README.md).

- [ ] **P1** [`API-320`](ledger/API/API-320.md) Garmin : rouvrir l'app après dix minutes redemande l'appairage, et une session finie laisse « erreur de connexion » (S) · *recette*
- [ ] **P2** [`API-323`](ledger/API/API-323.md) Publier un brouillon de publication depuis sa page le date du jour où le brouillon a été ouvert (S)
- [ ] **P2** [`API-322`](ledger/API/API-322.md) Une sortie ou un voyage dont on retire tous les parcours garde la carte de l'ancien tracé (XS) · *externe*
- [ ] **P2** [`API-321`](ledger/API/API-321.md) Un nom sans lettre latine ni chiffre donne une adresse vide : contenu inaccessible, et la feuille du site le crée deux fois (S) · *externe*
- [ ] **P3** [`API-335`](ledger/API/API-335.md) Une montée prend le nom d'un point d'eau ou d'un danger posé près de son sommet (XS) · *decision*
- [ ] **P3** [`API-334`](ledger/API/API-334.md) Un tracé prolongé sans liste de points par une ancienne app déplace ses points de parcours (S)
- [ ] **P3** [`API-331`](ledger/API/API-331.md) Contrat : le 400 SESSION_EXPIRED de POST /api/auth/refresh n'est pas déclaré (XS)
- [ ] **P3** [`API-327`](ledger/API/API-327.md) Un lien d'inscription dont l'adresse a été prise entre-temps répond 500 (XS)
- [ ] **P3** [`API-326`](ledger/API/API-326.md) Un alias de domaine supprimé ne peut plus être recréé : erreur 500 (S)
- [ ] **P3** [`API-325`](ledger/API/API-325.md) Une invitation dans une équipe supprimée reste proposée et s'accepte (S)
- [ ] **P3** [`API-316`](ledger/API/API-316.md) Retirer la surcharge jackson3.version quand le BOM Quarkus la dépasse (XS) · *externe*
- [ ] **P3** [`API-315`](ledger/API/API-315.md) Planificateur météo : la passe échoue quand des milliers de sorties sont à venir (S)
- [ ] **P3** [`API-311`](ledger/API/API-311.md) Karoo : « Se déconnecter » agit sans confirmation, et deux défauts mineurs de l'appairage (XS) · *recette*
- [ ] **P3** [`API-309`](ledger/API/API-309.md) Tuiles de parcours : le plan générique de PostgreSQL ralentit la tuile ordinaire (S)

### Authentification : socle OIDC, clients déclarés, scopes, domaines d'équipe (plan du 2026-12-12)

- [ ] **P2** [`API-270`](ledger/API/API-270.md) OAuth : des scopes sur les jetons d'application, un consentement mémorisé (L) · *recette*
- [ ] **P2** [`API-269`](ledger/API/API-269.md) Domaines d'équipe : l'authentification sur le domaine principal, l'alias reçoit un code (L) · *recette*
- [ ] **P2** [`API-268`](ledger/API/API-268.md) Socle OIDC : `sub` stable, émetteur par domaine, audience, JWKS, découverte, `userinfo`, révocation (M) · *recette*
- [ ] **P2** [`API-201`](ledger/API/API-201.md) OAuth : enregistrer les applications, vérifier `redirect_uri`, des scopes (L) · *recette*
- [ ] **P3** [`API-277`](ledger/API/API-277.md) OAuth : retirer l'accord sans scope des apps 1.0.0 à 1.3.5 (S)
- [ ] **P3** [`API-276`](ledger/API/API-276.md) OAuth : une session d'application sans scope ne vaut plus rien (S)
- [ ] **P3** [`API-275`](ledger/API/API-275.md) OAuth : reconnexion forcée (prompt=login, max_age, auth_time) (S)
- [ ] **P3** [`API-274`](ledger/API/API-274.md) Fermer un flux de changements (SSE) à la révocation de sa session (S)
- [ ] **P3** [`API-271`](ledger/API/API-271.md) OAuth : un consentement limité à certaines équipes (L) · *decision*

### Cache, fraîcheur et images — quatre briques indépendantes

- [ ] **P3** [`API-27`](ledger/API/API-27.md) Coût du lot de géométries — ce qui reste après 2.0.0 · *externe*

### Cartes des parcours : chaleur et fréquentation

- [ ] **P3** [`API-216`](ledger/API/API-216.md) Carte de chaleur des parcours, pondérée par les sorties roulées (M)

### Envoi automatique des parcours vers les services GPS : ce qui reste après `API-120`

- [ ] **P2** [`API-125`](ledger/API/API-125.md) Les restes d'`API-120` : ce que l'étape 0 n'a pas encore observé (S) · *recette*
- [ ] **P2** [`API-122`](ledger/API/API-122.md) L'état « déjà chez le service GPS » de « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge (S) · *recette*

### Évaluation du site par un regard d'administration d'équipe (23 décembre 2026)

- [ ] **P2** [`API-341`](ledger/API/API-341.md) Demander à rejoindre une équipe, avec validation par son administration (M) · *decision*
- [ ] **P2** [`API-340`](ledger/API/API-340.md) Faire entrer un club entier : plusieurs adresses d'un coup, ou un lien d'invitation révocable (M) · *decision*
- [ ] **P3** [`API-342`](ledger/API/API-342.md) Exporter la liste des membres d'une équipe (S)

### Évaluation du site par un regard d'organisation de sorties (23 décembre 2026)

- [ ] **P2** [`API-339`](ledger/API/API-339.md) Modèle de sortie : garder le parcours et la personne capitaine de chaque groupe (L)

### Évaluation du site par un regard de cycliste (23 décembre 2026)

- [ ] **P1** [`API-344`](ledger/API/API-344.md) Météo d'une sortie : deux modèles de prévision mélangés, 9 °C au départ dans le résumé et 6 °C dans le tableau (S)
- [ ] **P2** [`API-338`](ledger/API/API-338.md) Catégories de montées : une bosse de 10 m est en 4e catégorie, 263 m à 7,5 % aussi (S) · *decision*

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

### OAuth des applications externes : ce qui suit `API-199`

- [ ] **P3** [`API-200`](ledger/API/API-200.md) OAuth des applications externes : l'écran de consentement dans l'app mobile (M) · *recette*

### Offre gratuite : audit du 28 novembre 2026

- [ ] **P3** [`API-229`](ledger/API/API-229.md) Retirer les champs dépréciés des drapeaux d'équipe et leurs colonnes, une fois le mobile republié (S) · *externe*

### Parcours : générateur, itinéraire, retouche et traces

- [ ] **P2** [`API-336`](ledger/API/API-336.md) Catalogue nocturne : une boucle sur deux ne part pas vers le cap annoncé (S) · *decision*
- [ ] **P2** [`API-231`](ledger/API/API-231.md) Retouche par l'itinéraire du moteur : raccourcir sans la borne de 1,05 et déplacer l'arrivée au cap imposé (lot 7) (M)
- [ ] **P3** [`API-296`](ledger/API/API-296.md) Itinéraire du moteur : temps au P90, VTT, comparaison avec Stadia et goût d'équipe à mesurer (M)
- [ ] **P3** [`API-294`](ledger/API/API-294.md) Données de routage dans le graphe du moteur : barrières, feux, restrictions de virage, vitesses, bacs (lot 6) (L)
- [ ] **P3** [`API-214`](ledger/API/API-214.md) Part de non-revêtu : mesurer l'écart réel entre le graphe du générateur et la page d'un parcours (S) · *externe*
- [ ] **P3** [`API-151`](ledger/API/API-151.md) Passage à osm-route-details : banc de D+ et crédit web (S) · *recette*
- [ ] **P3** [`API-135`](ledger/API/API-135.md) Garder le type et la distance des `course_point` d'une pièce jointe FIT (S)

### Petites évolutions d'API qui suppriment chacune une dégradation nommée

- [ ] **P3** [`API-8`](ledger/API/API-8.md) Voisins de publication (`prev`/`next`) — absents de tout le contrat `11.5.1` (balayage de tous les schémas le…

## OPS — Exploitation

Contexte du domaine : [`ledger/OPS/README.md`](ledger/OPS/README.md).

- [ ] **P2** [`OPS-99`](ledger/OPS/OPS-99.md) restore.sh remet le site en ligne et annonce « restore complete » même quand pg_restore a échoué (S)
- [ ] **P2** [`OPS-95`](ledger/OPS/OPS-95.md) Répéter la rotation des secrets sur staging (S) · *externe*
- [ ] **P2** [`OPS-89`](ledger/OPS/OPS-89.md) Exercice de restauration jamais mené depuis une autre machine (M) · *externe*
- [ ] **P3** [`OPS-101`](ledger/OPS/OPS-101.md) restore.sh et postgres-upgrade.sh détruisent ou arrêtent avant d'avoir contrôlé tout ce que deploy.sh exigera (S)
- [ ] **P3** [`OPS-100`](ledger/OPS/OPS-100.md) Chaque nouvelle image du serveur MCP coupe ses appels quelques secondes au déploiement (XS)
- [ ] **P3** [`OPS-96`](ledger/OPS/OPS-96.md) Petits restes d'exploitation : relais des alertes, style des vignettes, profil iOS (S) · *externe*
- [ ] **P3** [`OPS-91`](ledger/OPS/OPS-91.md) Points de parcours sur un compteur Wahoo (S) · *externe*
- [ ] **P3** [`OPS-90`](ledger/OPS/OPS-90.md) Points de parcours sur un Garmin Edge par la Courses API, puis le drapeau en production (S) · *recette*
- [ ] **P3** [`OPS-78`](ledger/OPS/OPS-78.md) Tests backend de parcours trop lents sur optiplex : jusqu'à 18 s par vignette (M) · *recette*

### Catalogues des compteurs : Garmin et Karoo

- [ ] **P2** [`OPS-33`](ledger/OPS/OPS-33.md) Publier l'extension Karoo dans l'Extension Library de Hammerhead · *externe*

### Hôte et chaîne de déploiement

- [ ] **P2** [`OPS-30`](ledger/OPS/OPS-30.md) Check Healthchecks du rafraîchissement des données des relecteurs des stores · *externe*
- [ ] **P3** [`OPS-54`](ledger/OPS/OPS-54.md) Images Docker publiées sur un registry public, construites par la CI (étude) · *decision*

### Mémoire, disque et temps de réponse des services

- [ ] **P2** [`OPS-70`](ledger/OPS/OPS-70.md) Accélérer le match d'une retouche dans osm-route-details (P90 ≈ 2,1 s pour 200 ms visés) (M)
- [ ] **P2** [`OPS-56`](ledger/OPS/OPS-56.md) Vérifier en prod le plateau du heap après `OPS-55` · *externe*
- [ ] **P3** [`OPS-102`](ledger/OPS/OPS-102.md) Serveur MCP compilé en binaire natif par Bun (AOT), puis peut-être le SSR (S)
- [ ] **P3** [`OPS-46`](ledger/OPS/OPS-46.md) (Optionnel) Alerte sur la taille du cache de tuiles du backend · *externe*

### Référencement et mesure d'audience

- [ ] **P3** [`OPS-41`](ledger/OPS/OPS-41.md) Mesure d'audience du site : consigner la recette, puis relire au bout d'un mois (S) · *recette*
- [ ] **P3** [`OPS-34`](ledger/OPS/OPS-34.md) Faire revalider la Search Console après `WEB-85`, `WEB-86` et `API-109` · *externe*

## NOTIF — Notifications

Contexte du domaine : [`ledger/NOTIF/README.md`](ledger/NOTIF/README.md).

- [ ] **P3** [`NOTIF-30`](ledger/NOTIF/NOTIF-30.md) Le récapitulatif quotidien annonce encore une invitation déjà acceptée ou révoquée (XS)
- [ ] **P3** [`NOTIF-1`](ledger/NOTIF/NOTIF-1.md) Recette du webhook d'équipe · *recette*

### Évaluation du site par un regard d'administration d'équipe (23 décembre 2026)

- [ ] **P3** [`NOTIF-34`](ledger/NOTIF/NOTIF-34.md) Dire à l'administration d'une équipe combien de membres reçoivent les notifications push (S) · *decision*

### Évaluation du site par un regard d'organisation de sorties (23 décembre 2026)

- [ ] **P2** [`NOTIF-33`](ledger/NOTIF/NOTIF-33.md) Écrire aux personnes inscrites à une sortie, ou à un seul groupe (M) · *decision*
- [ ] **P2** [`NOTIF-32`](ledger/NOTIF/NOTIF-32.md) Supprimer, dépublier ou rétablir une sortie qui a des personnes inscrites ne prévient personne (S) · *decision*

### Évaluation du site par un regard de cycliste (23 décembre 2026)

- [ ] **P1** [`NOTIF-31`](ledger/NOTIF/NOTIF-31.md) Remplacer le parcours déjà choisi d'un groupe ne prévient personne (S) · *decision*

## MOD — Modération et signalement de contenu

Contexte du domaine : [`ledger/MOD/README.md`](ledger/MOD/README.md).

- [ ] **P2** [`MOD-7`](ledger/MOD/MOD-7.md) Un second signalement du même membre par la même personne est perdu sans le dire (S)

## ISSUE — « Signaler un problème » et remontée des erreurs vers GitHub

Contexte du domaine : [`ledger/ISSUE/README.md`](ledger/ISSUE/README.md).

- [ ] **P2** [`ISSUE-13`](ledger/ISSUE/ISSUE-13.md) Une panne de GitHub ou un jeton expiré ne fait plus abandonner signalements et plantages (S) · *recette*
- [ ] **P2** [`ISSUE-12`](ledger/ISSUE/ISSUE-12.md) L'app n'envoie plus de signalement depuis les appareils de test de Google Play (S)
- [ ] **P2** [`ISSUE-5`](ledger/ISSUE/ISSUE-5.md) Visiteurs non connectés · *recette*
- [ ] **P2** [`ISSUE-3`](ledger/ISSUE/ISSUE-3.md) Plantages natifs
- [ ] **P3** [`ISSUE-4`](ledger/ISSUE/ISSUE-4.md) Boucler avec le membre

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

- [ ] **P2** [`SEC-65`](ledger/SEC/SEC-65.md) Changement d'adresse e-mail : invalider tous les jetons du compte encore en attente (XS)
- [ ] **P2** [`SEC-63`](ledger/SEC/SEC-63.md) Ne plus lire l'ancien cookie refresh_token, trente jours après la mise en production de SEC-61 (XS)
- [ ] **P2** [`SEC-40`](ledger/SEC/SEC-40.md) La CSP complète du site n'est encore que rapportée (`Content-Security-Policy-Report-Only`) : lire les…
- [ ] **P3** [`SEC-52`](ledger/SEC/SEC-52.md) La clé de cloisonnement du moteur de parcours circule en clair sur le réseau partagé des piles, et le moteur… · *externe*
- [ ] **P3** [`SEC-12`](ledger/SEC/SEC-12.md) Jetons du Karoo hors des sauvegardes (L10) : à constater sur l'appareil (XS) · *recette*

### Authentification : défauts relevés par l'audit du 2026-12-12

- [ ] **P2** [`SEC-60`](ledger/SEC/SEC-60.md) Passkeys : exiger la vérification de l'utilisateur (S) · *recette*

## AUD — Suivi de l'audit d'infrastructure de février

Contexte du domaine : [`ledger/AUD/README.md`](ledger/AUD/README.md).

- [ ] **P2** [`AUD-26`](ledger/AUD/AUD-26.md) `loadResource()` dans `onUpdate()` ; état comparé à une chaîne localisée
- [ ] **P2** [`AUD-25`](ledger/AUD/AUD-25.md) `BASE_URL` de production en dur (`ApiClient.mc`) : bloque le multi-tenant
- [ ] **P3** [`AUD-30`](ledger/AUD/AUD-30.md) Aucune limite **CPU** dans les compose (la mémoire est bornée : `AUD-7`). À poser une fois les charges…
- [ ] **P3** [`AUD-27`](ledger/AUD/AUD-27.md) Garmin : décalages fixes dans les layouts
- [ ] **P3** [`AUD-21`](ledger/AUD/AUD-21.md) Pas de hors-ligne — voir `API-23`
- [ ] **P3** [`AUD-20`](ledger/AUD/AUD-20.md) Lints Flutter par défaut seulement (`analysis_options.yaml`)
- [ ] **P3** [`AUD-6`](ledger/AUD/AUD-6.md) `forwardedHeaders.insecure=true` sur Traefik (atténué par les règles `DOCKER-USER` qui ne laissent que Caddy…

## LEGAL — Politique de confidentialité

Contexte du domaine : [`ledger/LEGAL/README.md`](ledger/LEGAL/README.md).

- [ ] **P3** [`LEGAL-30`](ledger/LEGAL/LEGAL-30.md) La politique ne nomme pas les tags parmi le contenu créé (XS)
- [ ] **P3** [`LEGAL-26`](ledger/LEGAL/LEGAL-26.md) Revêtement des parcours : ODbL et mention de VersaTiles côté serveur (S)

## BILL — Monétisation

Contexte du domaine : [`ledger/BILL/README.md`](ledger/BILL/README.md).

- [ ] **P2** [`BILL-1`](ledger/BILL/BILL-1.md) Décider, vérifier, puis poser le socle (M)

## MCP — Serveur MCP

- [ ] **P3** [`MCP-11`](ledger/MCP/MCP-11.md) Servir une icône sur l'hôte MCP (XS) · *recette*

### Serveur MCP (plan du 2026-12-20)

- [ ] **P2** [`MCP-3`](ledger/MCP/MCP-3.md) Outils d'écriture (participate, content) (M) · *recette*
- [ ] **P3** [`MCP-13`](ledger/MCP/MCP-13.md) Voir la montée de scope de ChatGPT par mcp/www_authenticate (XS) · *recette*
- [ ] **P3** [`MCP-10`](ledger/MCP/MCP-10.md) Inscrire le serveur MCP à l'annuaire de connecteurs de Claude (Connectors Directory) (S) · *decision*
- [ ] **P3** [`MCP-9`](ledger/MCP/MCP-9.md) Importer un GPX et joindre une photo depuis le MCP, quand l'extension fichiers sera stable (M) · *externe*
- [ ] **P3** [`MCP-5`](ledger/MCP/MCP-5.md) Image Docker, publication npm de @glandais/pedalons-mcp, page d'aide (M)

## Ce qui ne se ferme pas par du code

Les mêmes entrées que plus haut, par ce qu'elles attendent : relire le code ne les fait pas avancer.

### À constater à la main (`recette`)

- **P2** [`MOB-296`](ledger/MOB/MOB-296.md) App : notifications réactivées dans les réglages du téléphone, le bandeau « bloquées » reste et rien n'arrive
- **P2** [`MOB-294`](ledger/MOB/MOB-294.md) App : un lien ou une notification ouverts pendant une saisie jettent le formulaire sans demander
- **P2** [`MOB-290`](ledger/MOB/MOB-290.md) Lots livrés jamais vus sur un appareil : flux des parcours, QR d'appairage Karoo et Garmin
- **P2** [`MOB-248`](ledger/MOB/MOB-248.md) OAuth : le consentement de l'app nomme l'application enregistrée et ses scopes
- **P2** [`MOB-198`](ledger/MOB/MOB-198.md) Carte d'un voyage vide sur iPad en français
- **P2** [`MOB-191`](ledger/MOB/MOB-191.md) « Ouvrir avec Pédalons » : un .gpx reçu d'une autre app
- **P2** [`MOB-73`](ledger/MOB/MOB-73.md) Vérifier l'APK sur un Android sans Google Play Services
- **P2** [`MOB-37`](ledger/MOB/MOB-37.md) Les tests Patrol la nuit sur un émulateur Android : passage de nuit rétabli, premières nuits à surveiller
- **P3** [`MOB-304`](ledger/MOB/MOB-304.md) Éditeur riche : les actions d'un tableau en icônes
- **P3** [`MOB-285`](ledger/MOB/MOB-285.md) La page du Karoo annonce « Votre Karoo est prêt » sans Karoo associé
- **P3** [`MOB-250`](ledger/MOB/MOB-250.md) Le refresh token de l'app survit à une désinstallation sur iOS
- **P3** [`MOB-203`](ledger/MOB/MOB-203.md) Où mène le retour après « Connecter un compteur » et après une suppression
- **P3** [`MOB-161`](ledger/MOB/MOB-161.md) Éditeur riche : insérer un tableau et en ajouter ou retirer lignes et colonnes
- **P2** [`WEB-317`](ledger/WEB/WEB-317.md) Domaines d'équipe : la connexion renvoie à l'écran du domaine principal
- **P2** [`WEB-289`](ledger/WEB/WEB-289.md) Centre d'aide : pages orientées tâche pour les membres, l'organisation et l'administration d'équipe
- **P2** [`WEB-202`](ledger/WEB/WEB-202.md) Planificateur : refonte du volet de réglages du tracé (pratique, calcul, circulation, côtes, recalcul)
- **P3** [`WEB-312`](ledger/WEB/WEB-312.md) La rose des départs habituels : les boucles du catalogue nocturne sur la page du générateur
- **P3** [`WEB-172`](ledger/WEB/WEB-172.md) Cartes homogènes : recette en navigateur de `WEB-167`
- **P1** [`API-320`](ledger/API/API-320.md) Garmin : rouvrir l'app après dix minutes redemande l'appairage, et une session finie laisse « erreur de connexion »
- **P2** [`API-270`](ledger/API/API-270.md) OAuth : des scopes sur les jetons d'application, un consentement mémorisé
- **P2** [`API-269`](ledger/API/API-269.md) Domaines d'équipe : l'authentification sur le domaine principal, l'alias reçoit un code
- **P2** [`API-268`](ledger/API/API-268.md) Socle OIDC : `sub` stable, émetteur par domaine, audience, JWKS, découverte, `userinfo`, révocation
- **P2** [`API-201`](ledger/API/API-201.md) OAuth : enregistrer les applications, vérifier `redirect_uri`, des scopes
- **P2** [`API-190`](ledger/API/API-190.md) Karoo : finir le filet de tests
- **P2** [`API-125`](ledger/API/API-125.md) Les restes d'`API-120` : ce que l'étape 0 n'a pas encore observé
- **P2** [`API-122`](ledger/API/API-122.md) L'état « déjà chez le service GPS » de « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge
- **P2** [`API-119`](ledger/API/API-119.md) « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge
- **P2** [`API-63`](ledger/API/API-63.md) Onboarding d'un Karoo refait de bout en bout (M, backend + web + mobile + Karoo)
- **P3** [`API-311`](ledger/API/API-311.md) Karoo : « Se déconnecter » agit sans confirmation, et deux défauts mineurs de l'appairage
- **P3** [`API-200`](ledger/API/API-200.md) OAuth des applications externes : l'écran de consentement dans l'app mobile
- **P3** [`API-151`](ledger/API/API-151.md) Passage à osm-route-details : banc de D+ et crédit web
- **P3** [`OPS-90`](ledger/OPS/OPS-90.md) Points de parcours sur un Garmin Edge par la Courses API, puis le drapeau en production
- **P3** [`OPS-78`](ledger/OPS/OPS-78.md) Tests backend de parcours trop lents sur optiplex : jusqu'à 18 s par vignette
- **P3** [`OPS-41`](ledger/OPS/OPS-41.md) Mesure d'audience du site : consigner la recette, puis relire au bout d'un mois
- **P3** [`NOTIF-1`](ledger/NOTIF/NOTIF-1.md) Recette du webhook d'équipe
- **P2** [`ISSUE-13`](ledger/ISSUE/ISSUE-13.md) Une panne de GitHub ou un jeton expiré ne fait plus abandonner signalements et plantages
- **P2** [`ISSUE-5`](ledger/ISSUE/ISSUE-5.md) Visiteurs non connectés
- **P2** [`SEC-60`](ledger/SEC/SEC-60.md) Passkeys : exiger la vérification de l'utilisateur
- **P3** [`SEC-12`](ledger/SEC/SEC-12.md) Jetons du Karoo hors des sauvegardes (L10) : à constater sur l'appareil
- **P2** [`MCP-3`](ledger/MCP/MCP-3.md) Outils d'écriture (participate, content)
- **P3** [`MCP-13`](ledger/MCP/MCP-13.md) Voir la montée de scope de ChatGPT par mcp/www_authenticate
- **P3** [`MCP-11`](ledger/MCP/MCP-11.md) Servir une icône sur l'hôte MCP

### Dépend d'un tiers ou d'une opération hors du dépôt (`externe`)

- **P1** [`MOB-64`](ledger/MOB/MOB-64.md) Publier Pédalons sur Google Play
- **P2** [`API-322`](ledger/API/API-322.md) Une sortie ou un voyage dont on retire tous les parcours garde la carte de l'ancien tracé
- **P2** [`API-321`](ledger/API/API-321.md) Un nom sans lettre latine ni chiffre donne une adresse vide : contenu inaccessible, et la feuille du site le crée deux fois
- **P3** [`API-316`](ledger/API/API-316.md) Retirer la surcharge jackson3.version quand le BOM Quarkus la dépasse
- **P3** [`API-229`](ledger/API/API-229.md) Retirer les champs dépréciés des drapeaux d'équipe et leurs colonnes, une fois le mobile republié
- **P3** [`API-214`](ledger/API/API-214.md) Part de non-revêtu : mesurer l'écart réel entre le graphe du générateur et la page d'un parcours
- **P3** [`API-27`](ledger/API/API-27.md) Coût du lot de géométries — ce qui reste après 2.0.0
- **P2** [`OPS-95`](ledger/OPS/OPS-95.md) Répéter la rotation des secrets sur staging
- **P2** [`OPS-89`](ledger/OPS/OPS-89.md) Exercice de restauration jamais mené depuis une autre machine
- **P2** [`OPS-56`](ledger/OPS/OPS-56.md) Vérifier en prod le plateau du heap après `OPS-55`
- **P2** [`OPS-33`](ledger/OPS/OPS-33.md) Publier l'extension Karoo dans l'Extension Library de Hammerhead
- **P2** [`OPS-30`](ledger/OPS/OPS-30.md) Check Healthchecks du rafraîchissement des données des relecteurs des stores
- **P3** [`OPS-96`](ledger/OPS/OPS-96.md) Petits restes d'exploitation : relais des alertes, style des vignettes, profil iOS
- **P3** [`OPS-91`](ledger/OPS/OPS-91.md) Points de parcours sur un compteur Wahoo
- **P3** [`OPS-46`](ledger/OPS/OPS-46.md) (Optionnel) Alerte sur la taille du cache de tuiles du backend
- **P3** [`OPS-34`](ledger/OPS/OPS-34.md) Faire revalider la Search Console après `WEB-85`, `WEB-86` et `API-109`
- **P2** [`MIG-7`](ledger/MIG/MIG-7.md) Avant l'arrêt de biketeam
- **P3** [`MIG-2`](ledger/MIG/MIG-2.md) Redirections 302 → 301
- **P3** [`BRAND-11`](ledger/BRAND/BRAND-11.md) Un design system Pédalons pour /design
- **P3** [`SEC-52`](ledger/SEC/SEC-52.md) La clé de cloisonnement du moteur de parcours circule en clair sur le réseau partagé des piles, et le moteur…
- **P3** [`MCP-9`](ledger/MCP/MCP-9.md) Importer un GPX et joindre une photo depuis le MCP, quand l'extension fichiers sera stable

### Attend une décision (`decision`)

- **P2** [`MOB-293`](ledger/MOB/MOB-293.md) App : un tirer-pour-rafraîchir raté sur un voyage doit-il garder la fiche, comme sur une sortie ?
- **P2** [`WEB-410`](ledger/WEB/WEB-410.md) Programme de sorties : publier ou programmer la parution de toute la série d'un geste
- **P3** [`WEB-407`](ledger/WEB/WEB-407.md) Page d'une sortie au téléphone, vue « Tous » : le premier « Rejoindre » est à plus de trois écrans
- **P2** [`API-341`](ledger/API/API-341.md) Demander à rejoindre une équipe, avec validation par son administration
- **P2** [`API-340`](ledger/API/API-340.md) Faire entrer un club entier : plusieurs adresses d'un coup, ou un lien d'invitation révocable
- **P2** [`API-338`](ledger/API/API-338.md) Catégories de montées : une bosse de 10 m est en 4e catégorie, 263 m à 7,5 % aussi
- **P2** [`API-336`](ledger/API/API-336.md) Catalogue nocturne : une boucle sur deux ne part pas vers le cap annoncé
- **P3** [`API-335`](ledger/API/API-335.md) Une montée prend le nom d'un point d'eau ou d'un danger posé près de son sommet
- **P3** [`API-271`](ledger/API/API-271.md) OAuth : un consentement limité à certaines équipes
- **P3** [`OPS-54`](ledger/OPS/OPS-54.md) Images Docker publiées sur un registry public, construites par la CI (étude)
- **P1** [`NOTIF-31`](ledger/NOTIF/NOTIF-31.md) Remplacer le parcours déjà choisi d'un groupe ne prévient personne
- **P2** [`NOTIF-33`](ledger/NOTIF/NOTIF-33.md) Écrire aux personnes inscrites à une sortie, ou à un seul groupe
- **P2** [`NOTIF-32`](ledger/NOTIF/NOTIF-32.md) Supprimer, dépublier ou rétablir une sortie qui a des personnes inscrites ne prévient personne
- **P3** [`NOTIF-34`](ledger/NOTIF/NOTIF-34.md) Dire à l'administration d'une équipe combien de membres reçoivent les notifications push
- **P3** [`MCP-10`](ledger/MCP/MCP-10.md) Inscrire le serveur MCP à l'annuaire de connecteurs de Claude (Connectors Directory)

## Tests e2e à écrire ou à faire passer

Le champ `e2e` des entrées ouvertes : ce qui manque dans chaque suite. Une entrée sans ce champ n'a
pas encore été jugée ; `none` dit qu'aucun e2e n'a de sens pour elle.

### Web (Playwright, `frontend/e2e/`) : à écrire (`web:todo`)

- **P3** [`WEB-378`](ledger/WEB/WEB-378.md) Gardes de page au SSR : un vrai 302 au lieu d'un 200 vide (`<Navigate>` ne fait rien côté serveur)
- **P3** [`API-275`](ledger/API/API-275.md) OAuth : reconnexion forcée (prompt=login, max_age, auth_time)
- **P3** [`ISSUE-4`](ledger/ISSUE/ISSUE-4.md) Boucler avec le membre
- **P3** [`MIG-8`](ledger/MIG/MIG-8.md) Après l'arrêt de biketeam
- **P2** [`SEC-40`](ledger/SEC/SEC-40.md) La CSP complète du site n'est encore que rapportée (`Content-Security-Policy-Report-Only`) : lire les…

### Web (Playwright, `frontend/e2e/`) : écrits, pas encore verts (`web:written`)

- **P2** [`WEB-403`](ledger/WEB/WEB-403.md) Le revêtement distingue l'asphalte selon le trafic

### Mobile (Patrol, `mobile/patrol_test/`) : à écrire (`mobile:todo`)

- **P2** [`MOB-26`](ledger/MOB/MOB-26.md) Clés d'accès
- **P3** [`API-8`](ledger/API/API-8.md) Voisins de publication (`prev`/`next`) — absents de tout le contrat `11.5.1` (balayage de tous les schémas le…

### Mobile (Patrol, `mobile/patrol_test/`) : écrits, pas encore verts (`mobile:written`)

- **P3** [`MOB-304`](ledger/MOB/MOB-304.md) Éditeur riche : les actions d'un tableau en icônes

## Recettes à faire

Le champ `recette` des entrées ouvertes : ce qui reste à constater à la main, surface par surface.
Une surface reste `todo` tant qu'il y reste quelque chose à voir ; ce qui est déjà vu est dans l'entrée.

### Navigateur de bureau (`browser`)

- **P3** [`MOB-285`](ledger/MOB/MOB-285.md) La page du Karoo annonce « Votre Karoo est prêt » sans Karoo associé
- **P3** [`WEB-254`](ledger/WEB/WEB-254.md) Programme de sorties sur plusieurs dates, et propositions du générateur « à étudier »
- **P2** [`API-268`](ledger/API/API-268.md) Socle OIDC : `sub` stable, émetteur par domaine, audience, JWKS, découverte, `userinfo`, révocation
- **P2** [`SEC-60`](ledger/SEC/SEC-60.md) Passkeys : exiger la vérification de l'utilisateur
- **P2** [`SEC-40`](ledger/SEC/SEC-40.md) La CSP complète du site n'est encore que rapportée (`Content-Security-Policy-Report-Only`) : lire les…
- **P3** [`MCP-13`](ledger/MCP/MCP-13.md) Voir la montée de scope de ChatGPT par mcp/www_authenticate

### Site sur un téléphone (`phone-web`)

- **P3** [`WEB-312`](ledger/WEB/WEB-312.md) La rose des départs habituels : les boucles du catalogue nocturne sur la page du générateur
- **P3** [`WEB-254`](ledger/WEB/WEB-254.md) Programme de sorties sur plusieurs dates, et propositions du générateur « à étudier »
- **P2** [`SEC-40`](ledger/SEC/SEC-40.md) La CSP complète du site n'est encore que rapportée (`Content-Security-Policy-Report-Only`) : lire les…

### Application Android (`android`)

- **P2** [`MOB-296`](ledger/MOB/MOB-296.md) App : notifications réactivées dans les réglages du téléphone, le bandeau « bloquées » reste et rien n'arrive
- **P2** [`MOB-294`](ledger/MOB/MOB-294.md) App : un lien ou une notification ouverts pendant une saisie jettent le formulaire sans demander
- **P2** [`MOB-290`](ledger/MOB/MOB-290.md) Lots livrés jamais vus sur un appareil : flux des parcours, QR d'appairage Karoo et Garmin
- **P2** [`MOB-248`](ledger/MOB/MOB-248.md) OAuth : le consentement de l'app nomme l'application enregistrée et ses scopes
- **P2** [`MOB-191`](ledger/MOB/MOB-191.md) « Ouvrir avec Pédalons » : un .gpx reçu d'une autre app
- **P2** [`MOB-73`](ledger/MOB/MOB-73.md) Vérifier l'APK sur un Android sans Google Play Services
- **P3** [`MOB-304`](ledger/MOB/MOB-304.md) Éditeur riche : les actions d'un tableau en icônes
- **P3** [`MOB-203`](ledger/MOB/MOB-203.md) Où mène le retour après « Connecter un compteur » et après une suppression
- **P3** [`MOB-161`](ledger/MOB/MOB-161.md) Éditeur riche : insérer un tableau et en ajouter ou retirer lignes et colonnes
- **P2** [`API-268`](ledger/API/API-268.md) Socle OIDC : `sub` stable, émetteur par domaine, audience, JWKS, découverte, `userinfo`, révocation
- **P2** [`API-63`](ledger/API/API-63.md) Onboarding d'un Karoo refait de bout en bout (M, backend + web + mobile + Karoo)
- **P3** [`API-216`](ledger/API/API-216.md) Carte de chaleur des parcours, pondérée par les sorties roulées
- **P3** [`API-200`](ledger/API/API-200.md) OAuth des applications externes : l'écran de consentement dans l'app mobile
- **P2** [`SEC-60`](ledger/SEC/SEC-60.md) Passkeys : exiger la vérification de l'utilisateur

### Application iOS (`ios`)

- **P2** [`MOB-296`](ledger/MOB/MOB-296.md) App : notifications réactivées dans les réglages du téléphone, le bandeau « bloquées » reste et rien n'arrive
- **P2** [`MOB-294`](ledger/MOB/MOB-294.md) App : un lien ou une notification ouverts pendant une saisie jettent le formulaire sans demander
- **P2** [`MOB-290`](ledger/MOB/MOB-290.md) Lots livrés jamais vus sur un appareil : flux des parcours, QR d'appairage Karoo et Garmin
- **P2** [`MOB-248`](ledger/MOB/MOB-248.md) OAuth : le consentement de l'app nomme l'application enregistrée et ses scopes
- **P2** [`MOB-198`](ledger/MOB/MOB-198.md) Carte d'un voyage vide sur iPad en français
- **P3** [`MOB-304`](ledger/MOB/MOB-304.md) Éditeur riche : les actions d'un tableau en icônes
- **P3** [`MOB-285`](ledger/MOB/MOB-285.md) La page du Karoo annonce « Votre Karoo est prêt » sans Karoo associé
- **P3** [`MOB-250`](ledger/MOB/MOB-250.md) Le refresh token de l'app survit à une désinstallation sur iOS
- **P2** [`API-268`](ledger/API/API-268.md) Socle OIDC : `sub` stable, émetteur par domaine, audience, JWKS, découverte, `userinfo`, révocation
- **P3** [`API-200`](ledger/API/API-200.md) OAuth des applications externes : l'écran de consentement dans l'app mobile

### Karoo (`karoo`)

- **P2** [`API-268`](ledger/API/API-268.md) Socle OIDC : `sub` stable, émetteur par domaine, audience, JWKS, découverte, `userinfo`, révocation
- **P2** [`API-263`](ledger/API/API-263.md) Karoo : une synchro échoue sans envoyer de requête (« Envoi impossible ») quand le jeton d'accès a expiré
- **P2** [`API-190`](ledger/API/API-190.md) Karoo : finir le filet de tests
- **P2** [`API-189`](ledger/API/API-189.md) Karoo : l'étape Hammerhead ne rend jamais la main
- **P2** [`API-122`](ledger/API/API-122.md) L'état « déjà chez le service GPS » de « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge
- **P2** [`API-119`](ledger/API/API-119.md) « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge
- **P3** [`API-311`](ledger/API/API-311.md) Karoo : « Se déconnecter » agit sans confirmation, et deux défauts mineurs de l'appairage
- **P3** [`API-77`](ledger/API/API-77.md) Météo sur Karoo et Garmin
- **P2** [`OPS-33`](ledger/OPS/OPS-33.md) Publier l'extension Karoo dans l'Extension Library de Hammerhead
- **P3** [`SEC-12`](ledger/SEC/SEC-12.md) Jetons du Karoo hors des sauvegardes (L10) : à constater sur l'appareil

### Garmin (`garmin`)

- **P2** [`MOB-290`](ledger/MOB/MOB-290.md) Lots livrés jamais vus sur un appareil : flux des parcours, QR d'appairage Karoo et Garmin
- **P1** [`API-320`](ledger/API/API-320.md) Garmin : rouvrir l'app après dix minutes redemande l'appairage, et une session finie laisse « erreur de connexion »
- **P2** [`API-268`](ledger/API/API-268.md) Socle OIDC : `sub` stable, émetteur par domaine, audience, JWKS, découverte, `userinfo`, révocation
- **P2** [`API-196`](ledger/API/API-196.md) Garmin : fuseau de la sortie, lieu, équipe, état — ce que `details=true` donnerait
- **P2** [`API-122`](ledger/API/API-122.md) L'état « déjà chez le service GPS » de « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge
- **P2** [`API-119`](ledger/API/API-119.md) « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge
- **P2** [`API-63`](ledger/API/API-63.md) Onboarding d'un Karoo refait de bout en bout (M, backend + web + mobile + Karoo)
- **P3** [`API-111`](ledger/API/API-111.md) App Garmin sur les montres qui suivent un parcours
- **P3** [`API-110`](ledger/API/API-110.md) App Garmin : rendre les Edge plus anciens éligibles
- **P3** [`API-77`](ledger/API/API-77.md) Météo sur Karoo et Garmin
- **P3** [`OPS-90`](ledger/OPS/OPS-90.md) Points de parcours sur un Garmin Edge par la Courses API, puis le drapeau en production
- **P2** [`AUD-26`](ledger/AUD/AUD-26.md) `loadResource()` dans `onUpdate()` ; état comparé à une chaîne localisée
- **P2** [`AUD-25`](ledger/AUD/AUD-25.md) `BASE_URL` de production en dur (`ApiClient.mc`) : bloque le multi-tenant
- **P3** [`AUD-27`](ledger/AUD/AUD-27.md) Garmin : décalages fixes dans les layouts

### En production (`prod`)

- **P2** [`MOB-37`](ledger/MOB/MOB-37.md) Les tests Patrol la nuit sur un émulateur Android : passage de nuit rétabli, premières nuits à surveiller
- **P2** [`API-270`](ledger/API/API-270.md) OAuth : des scopes sur les jetons d'application, un consentement mémorisé
- **P2** [`API-269`](ledger/API/API-269.md) Domaines d'équipe : l'authentification sur le domaine principal, l'alias reçoit un code
- **P2** [`API-268`](ledger/API/API-268.md) Socle OIDC : `sub` stable, émetteur par domaine, audience, JWKS, découverte, `userinfo`, révocation
- **P2** [`API-201`](ledger/API/API-201.md) OAuth : enregistrer les applications, vérifier `redirect_uri`, des scopes
- **P2** [`API-125`](ledger/API/API-125.md) Les restes d'`API-120` : ce que l'étape 0 n'a pas encore observé
- **P3** [`API-151`](ledger/API/API-151.md) Passage à osm-route-details : banc de D+ et crédit web
- **P2** [`OPS-89`](ledger/OPS/OPS-89.md) Exercice de restauration jamais mené depuis une autre machine
- **P2** [`OPS-70`](ledger/OPS/OPS-70.md) Accélérer le match d'une retouche dans osm-route-details (P90 ≈ 2,1 s pour 200 ms visés)
- **P3** [`OPS-78`](ledger/OPS/OPS-78.md) Tests backend de parcours trop lents sur optiplex : jusqu'à 18 s par vignette
- **P3** [`OPS-41`](ledger/OPS/OPS-41.md) Mesure d'audience du site : consigner la recette, puis relire au bout d'un mois
- **P3** [`NOTIF-1`](ledger/NOTIF/NOTIF-1.md) Recette du webhook d'équipe
- **P2** [`ISSUE-13`](ledger/ISSUE/ISSUE-13.md) Une panne de GitHub ou un jeton expiré ne fait plus abandonner signalements et plantages
- **P2** [`ISSUE-5`](ledger/ISSUE/ISSUE-5.md) Visiteurs non connectés
- **P2** [`SEC-40`](ledger/SEC/SEC-40.md) La CSP complète du site n'est encore que rapportée (`Content-Security-Policy-Report-Only`) : lire les…
- **P3** [`SEC-52`](ledger/SEC/SEC-52.md) La clé de cloisonnement du moteur de parcours circule en clair sur le réseau partagé des piles, et le moteur…
- **P2** [`MCP-3`](ledger/MCP/MCP-3.md) Outils d'écriture (participate, content)
- **P3** [`MCP-11`](ledger/MCP/MCP-11.md) Servir une icône sur l'hôte MCP

## Délibérément dehors

À relire avant de rouvrir l'un de ces points : chacun a été écarté avec un motif, et plusieurs
sont des invariants que le code garde. Rouvert, il redevient une entrée ouverte sous le même
identifiant.

- [`MOB-252`](ledger/MOB/MOB-252.md) Courbes de niveau dans l'application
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
- [`API-319`](ledger/API/API-319.md) Retouche « au plus près de l'arrivée » : mesurer le seuil de part gardée, remède côté moteur
- [`API-310`](ledger/API/API-310.md) Modifier en JSON la trace d'un parcours existant (le MCP ne sait que créer)
- [`API-298`](ledger/API/API-298.md) Générateur : une part de chemins « Comme d'habitude » propre à chaque équipe (R4 du lot 5)
- [`API-297`](ledger/API/API-297.md) Générateur : les lieux de l'équipe comme attracteurs
- [`API-295`](ledger/API/API-295.md) Typologie de la page d'un parcours tirée du graphe du moteur au lieu des tuiles VersaTiles (lot 8)
- [`API-248`](ledger/API/API-248.md) Le numéro d'un modèle est consommé dès le brouillon, et la création d'une sortie n'est pas idempotente
- [`API-209`](ledger/API/API-209.md) Carte des parcours en fréquentation : nombre de parcours par arête OSM, coloré selon le compte
- [`API-205`](ledger/API/API-205.md) Finir le générateur Java d'équipe
- [`API-202`](ledger/API/API-202.md) Une application externe dans un navigateur ne peut pas appeler l'API (S, décision d'abord)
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
- [`API-26`](ledger/API/API-26.md) Carte multi-entités `GET /api/map/features`
- [`API-25`](ledger/API/API-25.md) `blurHash`
- [`API-24`](ledger/API/API-24.md) URLs d'images signées
- [`API-22`](ledger/API/API-22.md) `ETag` / `If-None-Match`
- [`API-21`](ledger/API/API-21.md) Pagination par curseur
- [`API-19`](ledger/API/API-19.md) `GET /api/search?q&types=&limit` unifié
- [`API-17`](ledger/API/API-17.md) `?format=polyline` sur la géométrie de parcours
- [`OPS-92`](ledger/OPS/OPS-92.md) osm-route-details : emprise des stations de ski, pour nommer une montée qui y finit
- [`OPS-63`](ledger/OPS/OPS-63.md) Erreurs côté client web et mobile (GlitchTip)
- [`OPS-62`](ledger/OPS/OPS-62.md) Métriques du frontend SSR
- [`OPS-40`](ledger/OPS/OPS-40.md) Compter des visites plutôt que des pages vues
- [`OPS-39`](ledger/OPS/OPS-39.md) Mesure d'audience par les journaux d'accès
- [`OPS-38`](ledger/OPS/OPS-38.md) Matomo pour la mesure d'audience
- [`OPS-37`](ledger/OPS/OPS-37.md) Plausible CE pour la mesure d'audience
- [`OPS-18`](ledger/OPS/OPS-18.md) Rotation des secrets exposés par les sauvegardes en clair
- [`NOTIF-25`](ledger/NOTIF/NOTIF-25.md) Prévenir, au moment d'écrire, qu'un commentaire peut partir dans le salon de l'équipe
- [`NOTIF-19`](ledger/NOTIF/NOTIF-19.md) Activation du push proposée seulement dans la boîte de notifications
- [`NOTIF-8`](ledger/NOTIF/NOTIF-8.md) Tests Vitest de la cloche et de la page Notifications
- [`NOTIF-7`](ledger/NOTIF/NOTIF-7.md) Temps réel des notifications (SSE)
- [`NOTIF-6`](ledger/NOTIF/NOTIF-6.md) Isolat de fond du push (`onBackgroundMessage`)
- [`NOTIF-5`](ledger/NOTIF/NOTIF-5.md) Badge iOS du push
- [`NOTIF-2`](ledger/NOTIF/NOTIF-2.md) Décision produit sur l'e-mail
- [`MOD-5`](ledger/MOD/MOD-5.md) Contenu masqué d'un compte effacé
- [`ISSUE-10`](ledger/ISSUE/ISSUE-10.md) Staging et la production servent publiquement leurs sourcemaps
- [`ISSUE-2`](ledger/ISSUE/ISSUE-2.md) Obfusquer le code Dart des builds release de l'appli
- [`MIG-19`](ledger/MIG/MIG-19.md) Équipes à la corbeille : purge automatique ou non
- [`BRAND-3`](ledger/BRAND/BRAND-3.md) Test de concordance des tables de couleurs web et mobile
- [`SEC-14`](ledger/SEC/SEC-14.md) Images externes dans le markdown ; le parseur XML et le paramètre non encodé sont livrés sous `SEC-21`
- [`AUD-33`](ledger/AUD/AUD-33.md) Pagination des routes côté Karoo
- [`AUD-8`](ledger/AUD/AUD-8.md) VCL Varnish réduite à un `backend default` et une règle de contournement du cache (`API-43`) : ni purge, ni…
- [`AUD-1`](ledger/AUD/AUD-1.md) Déploiement automatique (CD) depuis GitHub
- [`LEGAL-20`](ledger/LEGAL/LEGAL-20.md) Mesure d'audience par un service SaaS
- [`LEGAL-17`](ledger/LEGAL/LEGAL-17.md) Responsable du traitement par domaine
- [`LEGAL-16`](ledger/LEGAL/LEGAL-16.md) Journal des accès des admins plateforme
- [`LEGAL-14`](ledger/LEGAL/LEGAL-14.md) Notification des changements de politique dans l'app
