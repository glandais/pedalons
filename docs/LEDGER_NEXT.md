# La suite : ce qui reste à faire

<!-- Généré par `node scripts/ledger.mjs index` à partir de docs/ledger/ : ne pas modifier à la main. -->

Index des **219 entrées ouvertes** et des 80 entrées écartées. Chaque entrée a son fichier
dans [`ledger/`](ledger/) ; le format, les gestes et la nomenclature sont dans
[`ledger/README.md`](ledger/README.md). Ce qui est livré : [`LEDGER_DONE.md`](LEDGER_DONE.md).

95 de ces entrées ne se ferment pas par du code (*recette*, *externe*, *decision*) : elles sont
reprises [en fin de fichier](#ce-qui-ne-se-ferme-pas-par-du-code). Les mêmes entrées encore, par suite
[e2e](#tests-e2e-à-écrire-ou-à-faire-passer) (46) et par surface de [recette](#recettes-à-faire) (105) : ce qui reste à faire.

Chaque ligne porte la priorité de son entrée (`P0` à `P3`, échelle dans
[`ledger/README.md`](ledger/README.md)) ; dans chaque section, les entrées sont triées par priorité.

## Priorités P0 et P1

Les entrées ouvertes `P0` et `P1`, tous domaines confondus : `P0` puis `P1`, puis par taille
(XS, S, M, L, sans taille en dernier). Les mêmes entrées sont aussi dans leur domaine plus bas.

- **P1** [`MOB-64`](ledger/MOB/MOB-64.md) Publier Pédalons sur Google Play (S) · *externe*
- **P1** [`WEB-263`](ledger/WEB/WEB-263.md) Feuille de sortie : une sortie créée depuis un modèle garde les identifiants des groupes du modèle (S)
- **P1** [`WEB-231`](ledger/WEB/WEB-231.md) La carte d'une retouche s'ouvre sans la trace ni le cadrage du parcours (S)
- **P1** [`WEB-96`](ledger/WEB/WEB-96.md) La carte s'initialise au chargement et bloque le fil principal (S)
- **P1** [`API-203`](ledger/API/API-203.md) Ce qu'un jeton d'application ou d'appareil peut faire sans le membre (S, décision d'abord) · *decision*
- **P1** [`NOTIF-17`](ledger/NOTIF/NOTIF-17.md) Les clients ne distinguent pas une notification expirée (S) · *tests*
- **P1** [`WEB-264`](ledger/WEB/WEB-264.md) Feuille de sortie : « Le supprimer » efface un parcours que la sortie utilise encore (M)
- **P1** [`WEB-262`](ledger/WEB/WEB-262.md) Feuille de sortie : l'ancien formulaire et l'application écrasent sans erreur un brouillon tenu par la feuille (M)
- **P1** [`WEB-249`](ledger/WEB/WEB-249.md) Feuille de sortie : les groupes et leurs parcours en blocs, sur une seule page (M) · *recette*
- **P1** [`WEB-36`](ledger/WEB/WEB-36.md) Un tap juste après l'affichage d'une page, sous charge, est ignoré (M)
- **P1** [`API-214`](ledger/API/API-214.md) Typologie des tuiles de route-details : 12,6 % des tronçons gravel sans classe de revêtement (M)
- **P1** [`WEB-250`](ledger/WEB/WEB-250.md) Feuille de sortie : trois réponses sur place et un seul panneau pour choisir un parcours (L) · *recette*
- **P1** [`API-61`](ledger/API/API-61.md) Mettre l'intégration Garmin OAuth 2.0 en conformité
- **P1** [`OPS-58`](ledger/OPS/OPS-58.md) osm-route-details dans la pile partagée : à régler
- **P1** [`OPS-4`](ledger/OPS/OPS-4.md) Les quatre gabarits d'invitation en production : les recevoir · *recette*
- **P1** [`MIG-1`](ledger/MIG/MIG-1.md) Passage réel · *externe*
- **P1** [`SEC-47`](ledger/SEC/SEC-47.md) Un retour de connexion à un service tiers n'est pas lié au navigateur qui l'a lancé
- **P1** [`SEC-44`](ledger/SEC/SEC-44.md) Une entrée pré-authentification n'est pas bornée en mémoire avant validation

## MOB — Application mobile

Contexte du domaine : [`ledger/MOB/README.md`](ledger/MOB/README.md).

- [ ] **P2** [`MOB-217`](ledger/MOB/MOB-217.md) Le bundle du planificateur embarqué est périmé, et maplibre 0.4.1 n'est imposé que par le fichier de verrou (S)
- [ ] **P2** [`MOB-211`](ledger/MOB/MOB-211.md) Équipe complète : message coincé dans la barre du haut, formulation différente du site (S)
- [ ] **P2** [`MOB-198`](ledger/MOB/MOB-198.md) Carte d'un voyage vide sur iPad en français (S) · *recette*
- [ ] **P3** [`MOB-218`](ledger/MOB/MOB-218.md) Le build 120 lit `expired` comme obligatoire : la boîte de réception casse face à un backend antérieur au contrat 16.22.0 (S) · *recette*
- [ ] **P3** [`MOB-216`](ledger/MOB/MOB-216.md) La tuile du tableau de bord dit « sans parcours » pour une sortie dont un seul groupe en manque (S)

### Cartes : maplibre 0.4, contrôles, météo et points de parcours

- [ ] **P2** [`MOB-213`](ledger/MOB/MOB-213.md) Cartes : voir les points de parcours et le choix d'un tracé sous maplibre 0.4 (S) · *recette*
- [ ] **P2** [`MOB-193`](ledger/MOB/MOB-193.md) Carte quittée pendant le chargement de son style : double dispose dans maplibre_native (S) · *externe*
- [ ] **P2** [`MOB-130`](ledger/MOB/MOB-130.md) Contrôles de carte : recette sur appareil de `MOB-129` (S) · *recette*
- [ ] **P2** [`MOB-95`](ledger/MOB/MOB-95.md) La météo sur la carte : recette sur appareil des paliers 1 à 3 (S) · *recette*
- [ ] **P2** [`MOB-86`](ledger/MOB/MOB-86.md) Points de parcours : recette sur appareil · *recette*

### Couverture e2e Patrol — ce que les tests ne couvrent pas encore

- [ ] **P2** [`MOB-37`](ledger/MOB/MOB-37.md) Les tests Patrol ne tournent qu'en local
- [ ] **P2** [`MOB-26`](ledger/MOB/MOB-26.md) Clés d'accès · *tests*
- [ ] **P3** [`MOB-62`](ledger/MOB/MOB-62.md) Profil refondu (`MOB-48`, `WEB-57`) : finitions (S) · *tests*

### Dépendances amont

- [ ] **P3** [`MOB-149`](ledger/MOB/MOB-149.md) Basculer l'app sur `material_ui` / `cupertino_ui` quand les dépendances y seront (M) · *externe*

### Distribution : Google Play et APK hors Play

- [ ] **P1** [`MOB-64`](ledger/MOB/MOB-64.md) Publier Pédalons sur Google Play (S) · *externe*
- [ ] **P2** [`MOB-73`](ledger/MOB/MOB-73.md) Vérifier l'APK sur un Android sans Google Play Services · *recette*

### Éditeurs dans l'app : recette, tests Patrol et restes

- [ ] **P2** [`MOB-212`](ledger/MOB/MOB-212.md) Éditeurs dans l'app : défauts vus à la recette de l'éditeur de publication (S)
- [ ] **P2** [`MOB-163`](ledger/MOB/MOB-163.md) Éditeur de voyage : recette sur appareil, test Patrol et restes (S) · *recette*
- [ ] **P2** [`MOB-77`](ledger/MOB/MOB-77.md) Éditeur de sortie, modèles et parcours : recette sur appareil (S) · *recette*
- [ ] **P3** [`MOB-161`](ledger/MOB/MOB-161.md) Éditeur riche : insérer un tableau et en ajouter ou retirer lignes et colonnes (S)
- [ ] **P3** [`MOB-159`](ledger/MOB/MOB-159.md) Éditeur d'annonce : déclarer l'adresse sur les deux stores, recette sur appareil et test Patrol (S) · *recette*

### En-têtes de pages : audit du 25 novembre 2026

- [ ] **P2** [`MOB-184`](ledger/MOB/MOB-184.md) « GPS » dans l'en-tête d'une sortie sur l'app, comme sur le site (M) · *recette*

### Événements de changement : plan du 2026-12-01

- [ ] **P2** [`MOB-210`](ledger/MOB/MOB-210.md) L'app s'abonne au canal de changements (M) · *tests*

### Parcours dans l'app : planificateur, générateur, retouche, outils GPX

- [ ] **P2** [`MOB-191`](ledger/MOB/MOB-191.md) « Ouvrir avec Pédalons » : un .gpx reçu d'une autre app (M) · *recette*
- [ ] **P2** [`MOB-185`](ledger/MOB/MOB-185.md) Retoucher un parcours depuis l'app : ajuster la distance, déplacer l'arrivée (M) · *recette*
- [ ] **P2** [`MOB-178`](ledger/MOB/MOB-178.md) Les outils GPX dans l'app : recette sur appareil (L) · *recette*
- [ ] **P2** [`MOB-170`](ledger/MOB/MOB-170.md) Tracer et modifier un parcours sur la carte dans l'app : recette sur appareil (S) · *recette*
- [ ] **P2** [`MOB-154`](ledger/MOB/MOB-154.md) Générer un parcours depuis l'app (M) · *recette*
- [ ] **P3** [`MOB-192`](ledger/MOB/MOB-192.md) Outils GPX en onglet d'Explorer : recette sur appareil (M) · *recette*

### Recette sur une application qui tourne

- [ ] **P2** [`MOB-20`](ledger/MOB/MOB-20.md) Performance · *recette*
- [ ] **P2** [`MOB-15`](ledger/MOB/MOB-15.md) Profil (33) · *recette*
- [ ] **P2** [`MOB-13`](ledger/MOB/MOB-13.md) Trombinoscope (34) · *recette*
- [ ] **P2** [`MOB-5`](ledger/MOB/MOB-5.md) Exploration de parcours (21) · *recette*

### Refonte de l'affichage : recette sur Pixel du 16 novembre 2026

- [ ] **P2** [`MOB-202`](ledger/MOB/MOB-202.md) Recette iOS et thème clair des corrections de MOB-175 (XS) · *recette*
- [ ] **P2** [`MOB-201`](ledger/MOB/MOB-201.md) Pastilles météo coupées par le bord de la carte ou cachées sous ⓘ (S)
- [ ] **P2** [`MOB-200`](ledger/MOB/MOB-200.md) L'invite de recherche des parcours coupée à côté de « Créer » (XS)
- [ ] **P2** [`MOB-146`](ledger/MOB/MOB-146.md) Listes homogènes : recette sur appareil de `MOB-143` (S) · *recette*
- [ ] **P2** [`MOB-135`](ledger/MOB/MOB-135.md) Refonte des écrans de détail : recette sur appareil de `MOB-134` (S) · *recette*
- [ ] **P3** [`MOB-206`](ledger/MOB/MOB-206.md) Confirmation « Annuler le voyage ? » : « Annuler » et « Annuler le voyage » côte à côte (XS) · *decision*
- [ ] **P3** [`MOB-205`](ledger/MOB/MOB-205.md) Agenda d'équipe en vue Calendrier : la liste du jour cachée sous la grille dépliée (XS) · *decision*
- [ ] **P3** [`MOB-204`](ledger/MOB/MOB-204.md) « Pluie probable … à 0,0 mi » pour une pluie au départ (XS) · *decision*
- [ ] **P3** [`MOB-203`](ledger/MOB/MOB-203.md) Où mène le retour après « Connecter un compteur » et après une suppression (XS) · *decision*
- [ ] **P3** [`MOB-141`](ledger/MOB/MOB-141.md) Cartes homogènes : recette sur appareil de `MOB-139` (S) · *recette*
- [ ] **P3** [`MOB-52`](ledger/MOB/MOB-52.md) Météo : garder ou non la ligne « Météo dès le … » sur les cartes du fil (S) · *decision*

## WEB — Site web

Contexte du domaine : [`ledger/WEB/README.md`](ledger/WEB/README.md).

- [ ] **P2** [`WEB-247`](ledger/WEB/WEB-247.md) La trace colorée selon la difficulté : pente et vent ensemble (M)
- [ ] **P2** [`WEB-242`](ledger/WEB/WEB-242.md) Formulaire de sortie : rayon à 300 m, « Dérivé de » au curseur, écart à 100 m et « Recaler l'arrivée » (M) · *recette*
- [ ] **P2** [`WEB-238`](ledger/WEB/WEB-238.md) Formulaire de sortie : voir le parcours choisi dans un nouvel onglet, le modifier dans une modale (S) · *recette*
- [ ] **P2** [`WEB-237`](ledger/WEB/WEB-237.md) Formulaire de sortie : « Importer un GPX » crée le parcours sans repasser par la modale (S) · *recette*
- [ ] **P2** [`WEB-236`](ledger/WEB/WEB-236.md) Formulaire de parcours : « Importer un fichier GPX » ouvre le sélecteur de fichier (S) · *recette*
- [ ] **P3** [`WEB-241`](ledger/WEB/WEB-241.md) Menu de parcours d'une sortie : « Dérivé de » grisé avec sa raison, « Même parcours que » une ligne par parcours (S) · *recette*
- [ ] **P3** [`WEB-240`](ledger/WEB/WEB-240.md) Formulaire de sortie : ouvrir, modifier et retirer dans la carte du parcours (S) · *recette*
- [ ] **P3** [`WEB-239`](ledger/WEB/WEB-239.md) Formulaire de sortie : le parcours d'un groupe a la même carte que celui de la sortie (S) · *recette*
- [ ] **P3** [`WEB-235`](ledger/WEB/WEB-235.md) Sélecteur de lieu de l'équipe : une liste dès l'ouverture, cherchable, un seul composant web et mobile (S) · *tests*
- [ ] **P3** [`WEB-234`](ledger/WEB/WEB-234.md) Premier rendu en anglais en dev : « Group 1 », « Describe the ride… » dans le formulaire de sortie (S)

### Chargement et rendu

- [ ] **P1** [`WEB-96`](ledger/WEB/WEB-96.md) La carte s'initialise au chargement et bloque le fil principal (S)
- [ ] **P1** [`WEB-36`](ledger/WEB/WEB-36.md) Un tap juste après l'affichage d'une page, sous charge, est ignoré (M)
- [ ] **P3** [`WEB-170`](ledger/WEB/WEB-170.md) Servir la police Inter sur le site (S à M)

### En-têtes de pages : audit du 25 novembre 2026

- [ ] **P2** [`WEB-209`](ledger/WEB/WEB-209.md) En-têtes de pages, lot 5 : une carte transactionnelle commune (M) · *recette*
- [ ] **P3** [`WEB-206`](ledger/WEB/WEB-206.md) En-têtes de pages, lot 2 : un DetailHeader commun aux pages de détail (L) · *recette*

### Événements de changement : plan du 2026-12-01

- [ ] **P2** [`WEB-248`](ledger/WEB/WEB-248.md) Le site s'abonne au canal de changements (M) · *recette*

### Feuille de sortie : plan du 2026-12-01

- [ ] **P1** [`WEB-264`](ledger/WEB/WEB-264.md) Feuille de sortie : « Le supprimer » efface un parcours que la sortie utilise encore (M)
- [ ] **P1** [`WEB-263`](ledger/WEB/WEB-263.md) Feuille de sortie : une sortie créée depuis un modèle garde les identifiants des groupes du modèle (S)
- [ ] **P1** [`WEB-262`](ledger/WEB/WEB-262.md) Feuille de sortie : l'ancien formulaire et l'application écrasent sans erreur un brouillon tenu par la feuille (M)
- [ ] **P1** [`WEB-250`](ledger/WEB/WEB-250.md) Feuille de sortie : trois réponses sur place et un seul panneau pour choisir un parcours (L) · *recette*
- [ ] **P1** [`WEB-249`](ledger/WEB/WEB-249.md) Feuille de sortie : les groupes et leurs parcours en blocs, sur une seule page (M) · *recette*
- [ ] **P2** [`WEB-273`](ledger/WEB/WEB-273.md) Feuille de sortie : la clé d'un bloc sans parcours suit sa position, et l'état d'une variante passe à un autre groupe (S)
- [ ] **P2** [`WEB-271`](ledger/WEB/WEB-271.md) Créer une sortie : « Refaire une sortie » échoue sur un parcours supprimé ou une personne capitaine partie, et peut copier une sortie sans groupe (S)
- [ ] **P2** [`WEB-270`](ledger/WEB/WEB-270.md) Créer une sortie : le jour proposé pour un modèle dépend de la page affichée des sorties récentes (S)
- [ ] **P2** [`WEB-269`](ledger/WEB/WEB-269.md) Créer une sortie : « Enregistrer comme modèle » ne rattache pas la sortie, perd l'heure de départ et crée des homonymes (M)
- [ ] **P2** [`WEB-268`](ledger/WEB/WEB-268.md) Feuille de sortie : le pied de page ment ou se tait sur ce qui n'est pas enregistré (conflit, saisie invalide, réseau) (M)
- [ ] **P2** [`WEB-267`](ledger/WEB/WEB-267.md) Feuille de sortie : l'adresse de la sortie se fige sur un nom à moitié tapé (S)
- [ ] **P2** [`WEB-266`](ledger/WEB/WEB-266.md) Feuille de sortie : la feuille est remontée à la création du brouillon, au changement d'adresse et à la bascule entre formulaires, et perd ce qui est en cours (M)
- [ ] **P2** [`WEB-265`](ledger/WEB/WEB-265.md) Feuille de sortie : un groupe ou un bloc ne peut pas remonter au-dessus d'un bloc de deux groupes ou plus (S)
- [ ] **P2** [`WEB-261`](ledger/WEB/WEB-261.md) Feuille de sortie : une seule liste de parcours dans le panneau, filtrée par distance, pratique et vent, triée par récence ou réutilisation (M) · *recette*
- [ ] **P2** [`WEB-256`](ledger/WEB/WEB-256.md) Feuille de sortie : bascule du défaut, puis suppression de l'ancien formulaire de sortie (M)
- [ ] **P2** [`WEB-253`](ledger/WEB/WEB-253.md) Feuille de sortie : brouillon enregistré au fil de l'eau, « Publier les modifications », parcours à venir (L) · *recette*
- [ ] **P2** [`WEB-252`](ledger/WEB/WEB-252.md) Créer une sortie : un modèle, une sortie récente à refaire ou une sortie vierge (M) · *recette*
- [ ] **P2** [`WEB-251`](ledger/WEB/WEB-251.md) Feuille de sortie : l'arrivée de la sortie, le constat par parcours, le recalage sur proposition (M) · *recette*
- [ ] **P3** [`WEB-278`](ledger/WEB/WEB-278.md) Feuille de sortie : le panneau ne dit plus que sa liste se limite aux parcours qui partent du départ, et le plan non plus (S)
- [ ] **P3** [`WEB-277`](ledger/WEB/WEB-277.md) Feuille de sortie : ce que les e2e ne couvrent pas ou couvrent mal (M) · *tests*
- [ ] **P3** [`WEB-276`](ledger/WEB/WEB-276.md) « Parcours à venir » ne s'affiche pas pour qui lit par lien une sortie publique d'une équipe privée (S)
- [ ] **P3** [`WEB-275`](ledger/WEB/WEB-275.md) Feuille de sortie : accessibilité (annonce de l'enregistrement, focus, noms accessibles, cibles) et table de couleurs locale du vent (M)
- [ ] **P3** [`WEB-274`](ledger/WEB/WEB-274.md) Feuille de sortie : deux créations de parcours peuvent partir en même temps depuis la variante (S)
- [ ] **P3** [`WEB-272`](ledger/WEB/WEB-272.md) Feuille de sortie : la file de recalage de l'arrivée se dérègle quand un parcours quitte la sortie ou que la limite est atteinte (M)
- [ ] **P3** [`WEB-260`](ledger/WEB/WEB-260.md) Feuille de sortie : suites du panneau de parcours (variante d'un bloc, copie à la modification, tracé pré-posé, questions à l'annulation) (M)
- [ ] **P3** [`WEB-254`](ledger/WEB/WEB-254.md) Programme de sorties sur plusieurs dates, et propositions du générateur « à étudier » (L)

### Formulaire de sortie : météo, choix du parcours, pratique

- [ ] **P2** [`WEB-232`](ledger/WEB/WEB-232.md) Formulaire de sortie : météo au départ, menu de choix du parcours, sélecteur filtré, écart départ/arrivée, pratique du groupe (L)

### Météo : ce que la recette navigateur n'a pas vu

- [ ] **P3** [`WEB-133`](ledger/WEB/WEB-133.md) La météo des aperçus GPX : recette navigateur (S)
- [ ] **P3** [`WEB-119`](ledger/WEB/WEB-119.md) La météo sur la carte : recette navigateur des paliers 1 à 3 (S) · *recette*
- [ ] **P3** [`WEB-61`](ledger/WEB/WEB-61.md) Météo des sorties : recette navigateur de ce que `WEB-94` n'a pas vu (S) · *recette*

### Parcours : planificateur, retouche et traces

- [ ] **P1** [`WEB-231`](ledger/WEB/WEB-231.md) La carte d'une retouche s'ouvre sans la trace ni le cadrage du parcours (S)
- [ ] **P2** [`WEB-202`](ledger/WEB/WEB-202.md) Planificateur : refonte du volet de réglages du tracé (pratique, calcul, circulation, côtes, recalcul) (L) · *recette*
- [ ] **P2** [`WEB-201`](ledger/WEB/WEB-201.md) Retoucher un parcours sur le site : ajuster la distance, déplacer l'arrivée (M) · *recette*
- [ ] **P2** [`WEB-183`](ledger/WEB/WEB-183.md) Planificateur embarquable dans l'app : recette iOS et poids du bundle (S) · *recette*
- [ ] **P2** [`WEB-100`](ledger/WEB/WEB-100.md) Éditeur de parcours web, desktop et web mobile (L, en quatre lots)
- [ ] **P3** [`WEB-233`](ledger/WEB/WEB-233.md) Éditeur de parcours bloqué sur « Calcul de l'itinéraire… » avec une proposition, en dev seulement (S)
- [ ] **P3** [`WEB-81`](ledger/WEB/WEB-81.md) GPX à plusieurs traces : profil empilé et synchro faussée (S, priorité basse) · *decision*

### Refontes d'interface : ce que la recette du 16 novembre 2026 n'a pas vu

- [ ] **P3** [`WEB-176`](ledger/WEB/WEB-176.md) Listes homogènes : recette en navigateur de `WEB-175` (S) · *recette*
- [ ] **P3** [`WEB-172`](ledger/WEB/WEB-172.md) Cartes homogènes : recette en navigateur de `WEB-167` (S) · *recette*
- [ ] **P3** [`WEB-161`](ledger/WEB/WEB-161.md) Contrôles de carte : recette à l'œil de `WEB-157` (S) · *recette*
- [ ] **P3** [`WEB-56`](ledger/WEB/WEB-56.md) Profil refondu (`WEB-55`, `WEB-57`) : recette navigateur (S) · *recette*

## API — Contrat d'API et backend

Contexte du domaine : [`ledger/API/README.md`](ledger/API/README.md).

- [ ] **P2** [`API-245`](ledger/API/API-245.md) Une sortie n'a plus de parcours propre, seulement ceux de ses groupes (L) · *tests*
- [ ] **P2** [`API-239`](ledger/API/API-239.md) Récupération météo lancée dès la demande du point de départ, à instance unique (S) · *recette*
- [ ] **P2** [`API-237`](ledger/API/API-237.md) Réglages par équipe : taille des groupes et capitaine (M) · *tests*
- [ ] **P2** [`API-236`](ledger/API/API-236.md) Rattrapage HD dès l'enregistrement pour l'offre Illimitée (S) · *recette*
- [ ] **P3** [`API-249`](ledger/API/API-249.md) Migration V102 : un groupe dont le parcours propre était supprimé a perdu le repli sur celui de la sortie (S) · *recette*
- [ ] **P3** [`API-234`](ledger/API/API-234.md) Lieux de départ et d'arrivée par défaut de l'équipe (M) · *tests*
- [ ] **P3** [`API-233`](ledger/API/API-233.md) Lieu de départ et d'arrivée du modèle de sortie (S) · *tests*

### Cache, fraîcheur et images — quatre briques indépendantes

- [ ] **P2** [`API-24`](ledger/API/API-24.md) URLs d'images signées (M)
- [ ] **P3** [`API-27`](ledger/API/API-27.md) Coût du lot de géométries — ce qui reste après 2.0.0
- [ ] **P3** [`API-26`](ledger/API/API-26.md) Carte multi-entités `GET /api/map/features` (M)
- [ ] **P3** [`API-25`](ledger/API/API-25.md) `blurHash` (S)
- [ ] **P3** [`API-23`](ledger/API/API-23.md) `updatedAt` en liste + `?updatedSince=` (M) · *decision*
- [ ] **P3** [`API-22`](ledger/API/API-22.md) `ETag` / `If-None-Match` (M)

### Cartes des parcours : chaleur et fréquentation

- [ ] **P3** [`API-216`](ledger/API/API-216.md) Carte de chaleur des parcours, pondérée par les sorties roulées (M)
- [ ] **P3** [`API-209`](ledger/API/API-209.md) Carte des parcours en fréquentation : nombre de parcours par arête OSM, coloré selon le compte (L)

### Domaine et rôle de l'appelant

- [ ] **P2** [`API-140`](ledger/API/API-140.md) `/api/admin/teams` sans domaine forcé : décision produit à prendre · *decision*
- [ ] **P3** [`API-177`](ledger/API/API-177.md) Le rôle de l'appelant dans l'équipe, lu une fois par requête (S)

### Envoi automatique des parcours vers les services GPS : ce qui reste après `API-120`

- [ ] **P2** [`API-235`](ledger/API/API-235.md) L'envoi d'un aperçu GPX vers un service GPS répond 200 quand il échoue (S)
- [ ] **P2** [`API-125`](ledger/API/API-125.md) Les restes d'`API-120` : nom envoyé, envoi manuel d'une route suivie, étape 0 (S)
- [ ] **P2** [`API-122`](ledger/API/API-122.md) L'état « déjà chez le service GPS » de « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge (S) · *recette*

### Extension Karoo : ce que le découpage de novembre 2026 a figé sans le corriger

- [ ] **P2** [`API-190`](ledger/API/API-190.md) Karoo : finir le filet de tests (S)
- [ ] **P2** [`API-189`](ledger/API/API-189.md) Karoo : l'étape Hammerhead ne rend jamais la main (S)
- [ ] **P2** [`API-187`](ledger/API/API-187.md) Karoo : les touches agissent sous l'écran affiché (S)
- [ ] **P2** [`API-63`](ledger/API/API-63.md) Onboarding d'un Karoo refait de bout en bout (M, backend + web + mobile + Karoo) · *recette*

### Feuille de sortie : plan du 2026-12-01

- [ ] **P2** [`API-247`](ledger/API/API-247.md) Notifications : activer l'arrivée d'un parcours (ROUTE) dans la version qui suit la lecture tolérante (S)
- [ ] **P2** [`API-246`](ledger/API/API-246.md) Feuille de sortie : filiation, « créé pour cette sortie », usages et vent des parcours côté API (M)
- [ ] **P3** [`API-248`](ledger/API/API-248.md) Le numéro d'un modèle est consommé dès le brouillon, et la création d'une sortie n'est pas idempotente (S) · *decision*

### Garmin

- [ ] **P1** [`API-61`](ledger/API/API-61.md) Mettre l'intégration Garmin OAuth 2.0 en conformité
- [ ] **P2** [`API-119`](ledger/API/API-119.md) « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge (S) · *recette*
- [ ] **P3** [`API-111`](ledger/API/API-111.md) App Garmin sur les montres qui suivent un parcours
- [ ] **P3** [`API-110`](ledger/API/API-110.md) App Garmin : rendre les Edge plus anciens éligibles

### Heure de départ : audit du 7 novembre 2026

- [ ] **P2** [`API-196`](ledger/API/API-196.md) Garmin : fuseau de la sortie, lieu, équipe, état — ce que `details=true` donnerait (M)
- [ ] **P2** [`API-160`](ledger/API/API-160.md) iCal : une étape n'a pas d'heure de départ (à trancher) · *decision*

### Météo : ce qui suit `API-74`

- [ ] **P2** [`API-154`](ledger/API/API-154.md) Plafonds de la météo des aperçus GPX qui restent ouverts (S)
- [ ] **P3** [`API-103`](ledger/API/API-103.md) Pas de réglage d'unités pour le Royaume-Uni (S, contrat + web + mobile)
- [ ] **P3** [`API-77`](ledger/API/API-77.md) Météo sur Karoo et Garmin (M)

### OAuth des applications externes : ce qui suit `API-199`

- [ ] **P1** [`API-203`](ledger/API/API-203.md) Ce qu'un jeton d'application ou d'appareil peut faire sans le membre (S, décision d'abord) · *decision*
- [ ] **P3** [`API-202`](ledger/API/API-202.md) Une application externe dans un navigateur ne peut pas appeler l'API (S, décision d'abord) · *decision*
- [ ] **P3** [`API-200`](ledger/API/API-200.md) OAuth des applications externes : l'écran de consentement dans l'app mobile (M)

### Offre gratuite : audit du 28 novembre 2026

- [ ] **P3** [`API-229`](ledger/API/API-229.md) Retirer les champs dépréciés des drapeaux d'équipe et leurs colonnes, une fois le mobile republié (S) · *externe*

### Parcours : générateur, itinéraire, retouche et traces

- [ ] **P1** [`API-214`](ledger/API/API-214.md) Typologie des tuiles de route-details : 12,6 % des tronçons gravel sans classe de revêtement (M)
- [ ] **P2** [`API-231`](ledger/API/API-231.md) Retouche par l'itinéraire du moteur : raccourcir sans la borne de 1,05 et déplacer l'arrivée au cap imposé (lot 7) (M)
- [ ] **P2** [`API-217`](ledger/API/API-217.md) Calcul d'itinéraire vélo par le moteur du générateur, en option du planificateur (L)
- [ ] **P2** [`API-207`](ledger/API/API-207.md) Générateur de parcours au-delà du réseau de l'équipe : le catalogue (lot 7) et `SEC-52` (L)
- [ ] **P3** [`API-151`](ledger/API/API-151.md) Passage à osm-route-details : banc de D+ et crédit web (S) · *recette*
- [ ] **P3** [`API-135`](ledger/API/API-135.md) Garder le type et la distance des `course_point` d'une pièce jointe FIT (S)

### Petites évolutions d'API qui suppriment chacune une dégradation nommée

- [ ] **P2** [`API-18`](ledger/API/API-18.md) Voyage comme événement multi-jour au calendrier (`CalendarEventType`, toujours `RIDE`/`TRIP_STAGE`)
- [ ] **P3** [`API-17`](ledger/API/API-17.md) `?format=polyline` sur la géométrie de parcours · *decision*
- [ ] **P3** [`API-8`](ledger/API/API-8.md) Voisins de publication (`prev`/`next`) — absents de tout le contrat `11.5.1` (balayage de tous les schémas le…

### Quarkus 4

- [ ] **P2** [`API-221`](ledger/API/API-221.md) Le backend vient de passer à Quarkus 4.0.0 (S)

## OPS — Exploitation

Contexte du domaine : [`ledger/OPS/README.md`](ledger/OPS/README.md).

- [ ] **P3** [`OPS-75`](ledger/OPS/OPS-75.md) Après le rebase de NOTIF-15 : une base qui a appliqué l'ancienne V102 refuse de démarrer ; le banc static-map est resté en 2.9.1 (S) · *recette*

### Catalogues des compteurs : Garmin et Karoo

- [ ] **P2** [`OPS-35`](ledger/OPS/OPS-35.md) Publier l'app Garmin sur le Connect IQ Store · *externe*
- [ ] **P2** [`OPS-33`](ledger/OPS/OPS-33.md) Publier l'extension Karoo dans l'Extension Library de Hammerhead · *externe*

### Hôte et chaîne de déploiement

- [ ] **P2** [`OPS-30`](ledger/OPS/OPS-30.md) Check Healthchecks du rafraîchissement des données des relecteurs des stores · *externe*
- [ ] **P3** [`OPS-54`](ledger/OPS/OPS-54.md) Images Docker publiées sur un registry public, construites par la CI (étude) · *decision*

### Mémoire, disque et temps de réponse des services

- [ ] **P1** [`OPS-58`](ledger/OPS/OPS-58.md) osm-route-details dans la pile partagée : à régler
- [ ] **P2** [`OPS-70`](ledger/OPS/OPS-70.md) Accélérer le match d'une retouche dans osm-route-details (P90 ≈ 2,1 s pour 200 ms visés) (M)
- [ ] **P2** [`OPS-56`](ledger/OPS/OPS-56.md) Vérifier en prod le plateau du heap après `OPS-55` · *externe*
- [ ] **P3** [`OPS-46`](ledger/OPS/OPS-46.md) (Optionnel) Alerte sur la taille du cache de tuiles du backend · *externe*

### Recette du backend en conditions réelles

- [ ] **P1** [`OPS-4`](ledger/OPS/OPS-4.md) Les quatre gabarits d'invitation en production : les recevoir · *recette*
- [ ] **P2** [`OPS-29`](ledger/OPS/OPS-29.md) Météo des sorties en production : ce qui reste (S) · *recette*
- [ ] **P3** [`OPS-3`](ledger/OPS/OPS-3.md) Le relais de contact en production : regarder un message reçu · *recette*

### Référencement et mesure d'audience

- [ ] **P3** [`OPS-47`](ledger/OPS/OPS-47.md) Un `robots.txt` pour `auth.pedalons.fr` · *externe*
- [ ] **P3** [`OPS-41`](ledger/OPS/OPS-41.md) Mesure d'audience du site : consigner la recette, puis relire au bout d'un mois (S) · *recette*
- [ ] **P3** [`OPS-34`](ledger/OPS/OPS-34.md) Faire revalider la Search Console après `WEB-85`, `WEB-86` et `API-109` · *externe*

## NOTIF — Notifications

Contexte du domaine : [`ledger/NOTIF/README.md`](ledger/NOTIF/README.md).

- [ ] **P2** [`NOTIF-20`](ledger/NOTIF/NOTIF-20.md) La notification d'arrivée d'un parcours dit « votre groupe » à des personnes dont le groupe n'a rien reçu (S)
- [ ] **P2** [`NOTIF-12`](ledger/NOTIF/NOTIF-12.md) Le mobile enregistre ses push par une API dépréciée
- [ ] **P2** [`NOTIF-3`](ledger/NOTIF/NOTIF-3.md) Webhook d'équipe : le *DNS rebinding* n'est pas couvert
- [ ] **P3** [`NOTIF-11`](ledger/NOTIF/NOTIF-11.md) Rejouer `CoalesceRace` sur le correctif exact de `NOTIF-10`
- [ ] **P3** [`NOTIF-2`](ledger/NOTIF/NOTIF-2.md) Décision produit sur l'e-mail · *decision*
- [ ] **P3** [`NOTIF-1`](ledger/NOTIF/NOTIF-1.md) Recette du webhook d'équipe · *recette*

### Notifications datées : expiration

- [ ] **P1** [`NOTIF-17`](ledger/NOTIF/NOTIF-17.md) Les clients ne distinguent pas une notification expirée (S) · *tests*
- [ ] **P2** [`NOTIF-18`](ledger/NOTIF/NOTIF-18.md) Une invitation acceptée ou un signalement traité reste non lu (S)

## MOD — Modération et signalement de contenu

Aucune entrée ouverte. Contexte du domaine : [`ledger/MOD/README.md`](ledger/MOD/README.md).

## ISSUE — « Signaler un problème » et remontée des erreurs vers GitHub

Contexte du domaine : [`ledger/ISSUE/README.md`](ledger/ISSUE/README.md).

- [ ] **P2** [`ISSUE-5`](ledger/ISSUE/ISSUE-5.md) Visiteurs non connectés
- [ ] **P2** [`ISSUE-3`](ledger/ISSUE/ISSUE-3.md) Plantages natifs
- [ ] **P3** [`ISSUE-4`](ledger/ISSUE/ISSUE-4.md) Boucler avec le membre
- [ ] **P3** [`ISSUE-2`](ledger/ISSUE/ISSUE-2.md) Côté mobile
- [ ] **P3** [`ISSUE-1`](ledger/ISSUE/ISSUE-1.md) Piles web illisibles

## MIG — Migration biketeam → Pédalons

Contexte du domaine : [`ledger/MIG/README.md`](ledger/MIG/README.md).

### Autour de la migration

- [ ] **P2** [`MIG-18`](ledger/MIG/MIG-18.md) Une équipe migrée ne peut plus être retirée de Pédalons
- [ ] **P3** [`MIG-17`](ledger/MIG/MIG-17.md) Supprimer les colonnes `dry_run` et `reset` de `biketeam_migrations`
- [ ] **P3** [`MIG-9`](ledger/MIG/MIG-9.md) Purge physique des équipes à la corbeille

### Mise en production

- [ ] **P1** [`MIG-1`](ledger/MIG/MIG-1.md) Passage réel · *externe*
- [ ] **P2** [`MIG-7`](ledger/MIG/MIG-7.md) Avant l'arrêt de biketeam · *externe*
- [ ] **P2** [`MIG-3`](ledger/MIG/MIG-3.md) Liens internes non réécrits
- [ ] **P3** [`MIG-8`](ledger/MIG/MIG-8.md) Après l'arrêt de biketeam · *tests*
- [ ] **P3** [`MIG-6`](ledger/MIG/MIG-6.md) Données exportées mais non importées
- [ ] **P3** [`MIG-2`](ledger/MIG/MIG-2.md) Redirections 302 → 301 · *externe*

## BRAND — Charte

Contexte du domaine : [`ledger/BRAND/README.md`](ledger/BRAND/README.md).

- [ ] **P2** [`BRAND-12`](ledger/BRAND/BRAND-12.md) Palette des tracés par ton de fond de carte, liseré et ombrage sous les routes (M) · *recette*
- [ ] **P3** [`BRAND-11`](ledger/BRAND/BRAND-11.md) Un design system Pédalons pour /design (S) · *externe*

## SEC — Sécurité applicative

Contexte du domaine : [`ledger/SEC/README.md`](ledger/SEC/README.md).

- [ ] **P1** [`SEC-47`](ledger/SEC/SEC-47.md) Un retour de connexion à un service tiers n'est pas lié au navigateur qui l'a lancé
- [ ] **P1** [`SEC-44`](ledger/SEC/SEC-44.md) Une entrée pré-authentification n'est pas bornée en mémoire avant validation
- [ ] **P2** [`SEC-54`](ledger/SEC/SEC-54.md) Une demande d'envoi liée au compte n'est bornée que par adresse de destination (S)
- [ ] **P2** [`SEC-50`](ledger/SEC/SEC-50.md) La désactivation d'un domaine ne s'applique pas à tous les chemins de résolution
- [ ] **P2** [`SEC-48`](ledger/SEC/SEC-48.md) Un appel facturé à un fournisseur n'a pas de quota par compte. Aperçus GPX datés (API-153) : 20 à venir par…
- [ ] **P2** [`SEC-46`](ledger/SEC/SEC-46.md) Un chemin d'envoi de trace échappe à la borne de taille posée par `SEC-6`
- [ ] **P2** [`SEC-45`](ledger/SEC/SEC-45.md) Une bibliothèque d'analyse de fichiers de trace n'est pas protégée contre l'expansion d'entités
- [ ] **P2** [`SEC-40`](ledger/SEC/SEC-40.md) La CSP complète du site n'est encore que rapportée (`Content-Security-Policy-Report-Only`) : lire les…
- [ ] **P2** [`SEC-13`](ledger/SEC/SEC-13.md) Durcissement des workflows GitHub Actions — permissions minimales posées sur les quatre workflows d'alors…
- [ ] **P3** [`SEC-52`](ledger/SEC/SEC-52.md) La clé de cloisonnement du moteur de parcours circule en clair sur le réseau partagé des piles, et le moteur…
- [ ] **P3** [`SEC-49`](ledger/SEC/SEC-49.md) Un quota d'envoi suit le motif compter-puis-insérer (même famille que `SEC-35` et `SEC-39`)
- [ ] **P3** [`SEC-39`](ledger/SEC/SEC-39.md) Deux autres émissions de jetons par e-mail gardent le motif compter-puis-insérer que `SEC-35` a fermé pour…
- [ ] **P3** [`SEC-12`](ledger/SEC/SEC-12.md) Voir la table des constats faibles de l'audit ; L1 et L5 à L9 sont livrés sous `SEC-20`, L12 et L13 sous…

## AUD — Suivi de l'audit d'infrastructure de février

Contexte du domaine : [`ledger/AUD/README.md`](ledger/AUD/README.md).

- [ ] **P2** [`AUD-26`](ledger/AUD/AUD-26.md) `loadResource()` dans `onUpdate()` ; état comparé à une chaîne localisée ; `_tokenCallback` partagé entre…
- [ ] **P2** [`AUD-25`](ledger/AUD/AUD-25.md) `BASE_URL` de production en dur (`ApiClient.mc`) : bloque le multi-tenant
- [ ] **P2** [`AUD-15`](ledger/AUD/AUD-15.md) `FetchType.EAGER` sur neuf `@ManyToOne` (`Ride`, `RideGroup`, `Trip`, `TripStage`, `UserTeam`)
- [ ] **P2** [`AUD-10`](ledger/AUD/AUD-10.md) Aucune procédure de rotation des secrets dans `OPERATIONS.md` (clés JWT, `ENCRYPTION_KEY`, mots de passe…
- [ ] **P2** [`AUD-9`](ledger/AUD/AUD-9.md) imgproxy sans signature d'URL (ni `IMGPROXY_KEY` ni `IMGPROXY_SALT`) — même brique que les URLs signées…
- [ ] **P3** [`AUD-30`](ledger/AUD/AUD-30.md) Aucune limite **CPU** dans les compose (la mémoire est bornée : `AUD-7`). À poser une fois les charges…
- [ ] **P3** [`AUD-27`](ledger/AUD/AUD-27.md) Pas de `slow_down` (le backend n'en émet aucun à ce jour — relevé le 30 septembre 2026 : `grep slow_down…
- [ ] **P3** [`AUD-24`](ledger/AUD/AUD-24.md) Pas de `slow_down` (RFC 8628 — le backend n'en émet aucun à ce jour, voir `AUD-27`)…
- [ ] **P3** [`AUD-21`](ledger/AUD/AUD-21.md) Pas de hors-ligne — voir `API-22` à `API-25`
- [ ] **P3** [`AUD-20`](ledger/AUD/AUD-20.md) Lints Flutter par défaut seulement (`analysis_options.yaml`)
- [ ] **P3** [`AUD-6`](ledger/AUD/AUD-6.md) `forwardedHeaders.insecure=true` sur Traefik (atténué par les règles `DOCKER-USER` qui ne laissent que Caddy…

## LEGAL — Politique de confidentialité

Contexte du domaine : [`ledger/LEGAL/README.md`](ledger/LEGAL/README.md).

- [ ] **P2** [`LEGAL-28`](ledger/LEGAL/LEGAL-28.md) La politique ne parle pas des applications externes autorisées par OAuth (S)
- [ ] **P3** [`LEGAL-30`](ledger/LEGAL/LEGAL-30.md) La politique ne nomme pas les tags parmi le contenu créé (XS)
- [ ] **P3** [`LEGAL-26`](ledger/LEGAL/LEGAL-26.md) Revêtement des parcours : ODbL et mention de VersaTiles côté serveur (S)

## BILL — Monétisation

Contexte du domaine : [`ledger/BILL/README.md`](ledger/BILL/README.md).

- [ ] **P2** [`BILL-1`](ledger/BILL/BILL-1.md) Décider, vérifier, puis poser le socle (M)

### Offre gratuite : audit du 28 novembre 2026

- [ ] **P2** [`BILL-14`](ledger/BILL/BILL-14.md) planner_saves garde le user_id après l'effacement d'un compte (S) · *decision*

## Ce qui ne se ferme pas par du code

Les mêmes entrées que plus haut, par ce qu'elles attendent : relire le code ne les fait pas avancer.

### À constater à la main (`recette`)

- **P2** [`MOB-213`](ledger/MOB/MOB-213.md) Cartes : voir les points de parcours et le choix d'un tracé sous maplibre 0.4
- **P2** [`MOB-202`](ledger/MOB/MOB-202.md) Recette iOS et thème clair des corrections de MOB-175
- **P2** [`MOB-198`](ledger/MOB/MOB-198.md) Carte d'un voyage vide sur iPad en français
- **P2** [`MOB-191`](ledger/MOB/MOB-191.md) « Ouvrir avec Pédalons » : un .gpx reçu d'une autre app
- **P2** [`MOB-185`](ledger/MOB/MOB-185.md) Retoucher un parcours depuis l'app : ajuster la distance, déplacer l'arrivée
- **P2** [`MOB-184`](ledger/MOB/MOB-184.md) « GPS » dans l'en-tête d'une sortie sur l'app, comme sur le site
- **P2** [`MOB-178`](ledger/MOB/MOB-178.md) Les outils GPX dans l'app : recette sur appareil
- **P2** [`MOB-170`](ledger/MOB/MOB-170.md) Tracer et modifier un parcours sur la carte dans l'app : recette sur appareil
- **P2** [`MOB-163`](ledger/MOB/MOB-163.md) Éditeur de voyage : recette sur appareil, test Patrol et restes
- **P2** [`MOB-154`](ledger/MOB/MOB-154.md) Générer un parcours depuis l'app
- **P2** [`MOB-146`](ledger/MOB/MOB-146.md) Listes homogènes : recette sur appareil de `MOB-143`
- **P2** [`MOB-135`](ledger/MOB/MOB-135.md) Refonte des écrans de détail : recette sur appareil de `MOB-134`
- **P2** [`MOB-130`](ledger/MOB/MOB-130.md) Contrôles de carte : recette sur appareil de `MOB-129`
- **P2** [`MOB-95`](ledger/MOB/MOB-95.md) La météo sur la carte : recette sur appareil des paliers 1 à 3
- **P2** [`MOB-86`](ledger/MOB/MOB-86.md) Points de parcours : recette sur appareil
- **P2** [`MOB-77`](ledger/MOB/MOB-77.md) Éditeur de sortie, modèles et parcours : recette sur appareil
- **P2** [`MOB-73`](ledger/MOB/MOB-73.md) Vérifier l'APK sur un Android sans Google Play Services
- **P2** [`MOB-20`](ledger/MOB/MOB-20.md) Performance
- **P2** [`MOB-15`](ledger/MOB/MOB-15.md) Profil (33)
- **P2** [`MOB-13`](ledger/MOB/MOB-13.md) Trombinoscope (34)
- **P2** [`MOB-5`](ledger/MOB/MOB-5.md) Exploration de parcours (21)
- **P3** [`MOB-218`](ledger/MOB/MOB-218.md) Le build 120 lit `expired` comme obligatoire : la boîte de réception casse face à un backend antérieur au contrat 16.22.0
- **P3** [`MOB-192`](ledger/MOB/MOB-192.md) Outils GPX en onglet d'Explorer : recette sur appareil
- **P3** [`MOB-159`](ledger/MOB/MOB-159.md) Éditeur d'annonce : déclarer l'adresse sur les deux stores, recette sur appareil et test Patrol
- **P3** [`MOB-141`](ledger/MOB/MOB-141.md) Cartes homogènes : recette sur appareil de `MOB-139`
- **P1** [`WEB-250`](ledger/WEB/WEB-250.md) Feuille de sortie : trois réponses sur place et un seul panneau pour choisir un parcours
- **P1** [`WEB-249`](ledger/WEB/WEB-249.md) Feuille de sortie : les groupes et leurs parcours en blocs, sur une seule page
- **P2** [`WEB-261`](ledger/WEB/WEB-261.md) Feuille de sortie : une seule liste de parcours dans le panneau, filtrée par distance, pratique et vent, triée par récence ou réutilisation
- **P2** [`WEB-253`](ledger/WEB/WEB-253.md) Feuille de sortie : brouillon enregistré au fil de l'eau, « Publier les modifications », parcours à venir
- **P2** [`WEB-252`](ledger/WEB/WEB-252.md) Créer une sortie : un modèle, une sortie récente à refaire ou une sortie vierge
- **P2** [`WEB-251`](ledger/WEB/WEB-251.md) Feuille de sortie : l'arrivée de la sortie, le constat par parcours, le recalage sur proposition
- **P2** [`WEB-248`](ledger/WEB/WEB-248.md) Le site s'abonne au canal de changements
- **P2** [`WEB-242`](ledger/WEB/WEB-242.md) Formulaire de sortie : rayon à 300 m, « Dérivé de » au curseur, écart à 100 m et « Recaler l'arrivée »
- **P2** [`WEB-238`](ledger/WEB/WEB-238.md) Formulaire de sortie : voir le parcours choisi dans un nouvel onglet, le modifier dans une modale
- **P2** [`WEB-237`](ledger/WEB/WEB-237.md) Formulaire de sortie : « Importer un GPX » crée le parcours sans repasser par la modale
- **P2** [`WEB-236`](ledger/WEB/WEB-236.md) Formulaire de parcours : « Importer un fichier GPX » ouvre le sélecteur de fichier
- **P2** [`WEB-209`](ledger/WEB/WEB-209.md) En-têtes de pages, lot 5 : une carte transactionnelle commune
- **P2** [`WEB-202`](ledger/WEB/WEB-202.md) Planificateur : refonte du volet de réglages du tracé (pratique, calcul, circulation, côtes, recalcul)
- **P2** [`WEB-201`](ledger/WEB/WEB-201.md) Retoucher un parcours sur le site : ajuster la distance, déplacer l'arrivée
- **P2** [`WEB-183`](ledger/WEB/WEB-183.md) Planificateur embarquable dans l'app : recette iOS et poids du bundle
- **P3** [`WEB-241`](ledger/WEB/WEB-241.md) Menu de parcours d'une sortie : « Dérivé de » grisé avec sa raison, « Même parcours que » une ligne par parcours
- **P3** [`WEB-240`](ledger/WEB/WEB-240.md) Formulaire de sortie : ouvrir, modifier et retirer dans la carte du parcours
- **P3** [`WEB-239`](ledger/WEB/WEB-239.md) Formulaire de sortie : le parcours d'un groupe a la même carte que celui de la sortie
- **P3** [`WEB-206`](ledger/WEB/WEB-206.md) En-têtes de pages, lot 2 : un DetailHeader commun aux pages de détail
- **P3** [`WEB-176`](ledger/WEB/WEB-176.md) Listes homogènes : recette en navigateur de `WEB-175`
- **P3** [`WEB-172`](ledger/WEB/WEB-172.md) Cartes homogènes : recette en navigateur de `WEB-167`
- **P3** [`WEB-161`](ledger/WEB/WEB-161.md) Contrôles de carte : recette à l'œil de `WEB-157`
- **P3** [`WEB-119`](ledger/WEB/WEB-119.md) La météo sur la carte : recette navigateur des paliers 1 à 3
- **P3** [`WEB-61`](ledger/WEB/WEB-61.md) Météo des sorties : recette navigateur de ce que `WEB-94` n'a pas vu
- **P3** [`WEB-56`](ledger/WEB/WEB-56.md) Profil refondu (`WEB-55`, `WEB-57`) : recette navigateur
- **P2** [`API-239`](ledger/API/API-239.md) Récupération météo lancée dès la demande du point de départ, à instance unique
- **P2** [`API-236`](ledger/API/API-236.md) Rattrapage HD dès l'enregistrement pour l'offre Illimitée
- **P2** [`API-122`](ledger/API/API-122.md) L'état « déjà chez le service GPS » de « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge
- **P2** [`API-119`](ledger/API/API-119.md) « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge
- **P2** [`API-63`](ledger/API/API-63.md) Onboarding d'un Karoo refait de bout en bout (M, backend + web + mobile + Karoo)
- **P3** [`API-249`](ledger/API/API-249.md) Migration V102 : un groupe dont le parcours propre était supprimé a perdu le repli sur celui de la sortie
- **P3** [`API-151`](ledger/API/API-151.md) Passage à osm-route-details : banc de D+ et crédit web
- **P1** [`OPS-4`](ledger/OPS/OPS-4.md) Les quatre gabarits d'invitation en production : les recevoir
- **P2** [`OPS-29`](ledger/OPS/OPS-29.md) Météo des sorties en production : ce qui reste
- **P3** [`OPS-75`](ledger/OPS/OPS-75.md) Après le rebase de NOTIF-15 : une base qui a appliqué l'ancienne V102 refuse de démarrer ; le banc static-map est resté en 2.9.1
- **P3** [`OPS-41`](ledger/OPS/OPS-41.md) Mesure d'audience du site : consigner la recette, puis relire au bout d'un mois
- **P3** [`OPS-3`](ledger/OPS/OPS-3.md) Le relais de contact en production : regarder un message reçu
- **P3** [`NOTIF-1`](ledger/NOTIF/NOTIF-1.md) Recette du webhook d'équipe
- **P2** [`BRAND-12`](ledger/BRAND/BRAND-12.md) Palette des tracés par ton de fond de carte, liseré et ombrage sous les routes

### Dépend d'un tiers ou d'une opération hors du dépôt (`externe`)

- **P1** [`MOB-64`](ledger/MOB/MOB-64.md) Publier Pédalons sur Google Play
- **P2** [`MOB-193`](ledger/MOB/MOB-193.md) Carte quittée pendant le chargement de son style : double dispose dans maplibre_native
- **P3** [`MOB-149`](ledger/MOB/MOB-149.md) Basculer l'app sur `material_ui` / `cupertino_ui` quand les dépendances y seront
- **P3** [`API-229`](ledger/API/API-229.md) Retirer les champs dépréciés des drapeaux d'équipe et leurs colonnes, une fois le mobile republié
- **P2** [`OPS-56`](ledger/OPS/OPS-56.md) Vérifier en prod le plateau du heap après `OPS-55`
- **P2** [`OPS-35`](ledger/OPS/OPS-35.md) Publier l'app Garmin sur le Connect IQ Store
- **P2** [`OPS-33`](ledger/OPS/OPS-33.md) Publier l'extension Karoo dans l'Extension Library de Hammerhead
- **P2** [`OPS-30`](ledger/OPS/OPS-30.md) Check Healthchecks du rafraîchissement des données des relecteurs des stores
- **P3** [`OPS-47`](ledger/OPS/OPS-47.md) Un `robots.txt` pour `auth.pedalons.fr`
- **P3** [`OPS-46`](ledger/OPS/OPS-46.md) (Optionnel) Alerte sur la taille du cache de tuiles du backend
- **P3** [`OPS-34`](ledger/OPS/OPS-34.md) Faire revalider la Search Console après `WEB-85`, `WEB-86` et `API-109`
- **P1** [`MIG-1`](ledger/MIG/MIG-1.md) Passage réel
- **P2** [`MIG-7`](ledger/MIG/MIG-7.md) Avant l'arrêt de biketeam
- **P3** [`MIG-2`](ledger/MIG/MIG-2.md) Redirections 302 → 301
- **P3** [`BRAND-11`](ledger/BRAND/BRAND-11.md) Un design system Pédalons pour /design

### Attend une décision (`decision`)

- **P3** [`MOB-206`](ledger/MOB/MOB-206.md) Confirmation « Annuler le voyage ? » : « Annuler » et « Annuler le voyage » côte à côte
- **P3** [`MOB-205`](ledger/MOB/MOB-205.md) Agenda d'équipe en vue Calendrier : la liste du jour cachée sous la grille dépliée
- **P3** [`MOB-204`](ledger/MOB/MOB-204.md) « Pluie probable … à 0,0 mi » pour une pluie au départ
- **P3** [`MOB-203`](ledger/MOB/MOB-203.md) Où mène le retour après « Connecter un compteur » et après une suppression
- **P3** [`MOB-52`](ledger/MOB/MOB-52.md) Météo : garder ou non la ligne « Météo dès le … » sur les cartes du fil
- **P3** [`WEB-81`](ledger/WEB/WEB-81.md) GPX à plusieurs traces : profil empilé et synchro faussée (S, priorité basse)
- **P1** [`API-203`](ledger/API/API-203.md) Ce qu'un jeton d'application ou d'appareil peut faire sans le membre (S, décision d'abord)
- **P2** [`API-160`](ledger/API/API-160.md) iCal : une étape n'a pas d'heure de départ (à trancher)
- **P2** [`API-140`](ledger/API/API-140.md) `/api/admin/teams` sans domaine forcé : décision produit à prendre
- **P3** [`API-248`](ledger/API/API-248.md) Le numéro d'un modèle est consommé dès le brouillon, et la création d'une sortie n'est pas idempotente
- **P3** [`API-202`](ledger/API/API-202.md) Une application externe dans un navigateur ne peut pas appeler l'API (S, décision d'abord)
- **P3** [`API-23`](ledger/API/API-23.md) `updatedAt` en liste + `?updatedSince=`
- **P3** [`API-17`](ledger/API/API-17.md) `?format=polyline` sur la géométrie de parcours
- **P3** [`OPS-54`](ledger/OPS/OPS-54.md) Images Docker publiées sur un registry public, construites par la CI (étude)
- **P3** [`NOTIF-2`](ledger/NOTIF/NOTIF-2.md) Décision produit sur l'e-mail
- **P2** [`BILL-14`](ledger/BILL/BILL-14.md) planner_saves garde le user_id après l'effacement d'un compte

## Tests e2e à écrire ou à faire passer

Le champ `e2e` des entrées ouvertes : ce qui manque dans chaque suite. Une entrée sans ce champ n'a
pas encore été jugée ; `none` dit qu'aucun e2e n'a de sens pour elle.

### Web (Playwright, `frontend/e2e/`) : à écrire (`web:todo`)

- **P1** [`WEB-264`](ledger/WEB/WEB-264.md) Feuille de sortie : « Le supprimer » efface un parcours que la sortie utilise encore
- **P1** [`WEB-263`](ledger/WEB/WEB-263.md) Feuille de sortie : une sortie créée depuis un modèle garde les identifiants des groupes du modèle
- **P1** [`WEB-262`](ledger/WEB/WEB-262.md) Feuille de sortie : l'ancien formulaire et l'application écrasent sans erreur un brouillon tenu par la feuille
- **P1** [`WEB-231`](ledger/WEB/WEB-231.md) La carte d'une retouche s'ouvre sans la trace ni le cadrage du parcours
- **P1** [`WEB-36`](ledger/WEB/WEB-36.md) Un tap juste après l'affichage d'une page, sous charge, est ignoré
- **P2** [`WEB-273`](ledger/WEB/WEB-273.md) Feuille de sortie : la clé d'un bloc sans parcours suit sa position, et l'état d'une variante passe à un autre groupe
- **P2** [`WEB-271`](ledger/WEB/WEB-271.md) Créer une sortie : « Refaire une sortie » échoue sur un parcours supprimé ou une personne capitaine partie, et peut copier une sortie sans groupe
- **P2** [`WEB-270`](ledger/WEB/WEB-270.md) Créer une sortie : le jour proposé pour un modèle dépend de la page affichée des sorties récentes
- **P2** [`WEB-269`](ledger/WEB/WEB-269.md) Créer une sortie : « Enregistrer comme modèle » ne rattache pas la sortie, perd l'heure de départ et crée des homonymes
- **P2** [`WEB-268`](ledger/WEB/WEB-268.md) Feuille de sortie : le pied de page ment ou se tait sur ce qui n'est pas enregistré (conflit, saisie invalide, réseau)
- **P2** [`WEB-267`](ledger/WEB/WEB-267.md) Feuille de sortie : l'adresse de la sortie se fige sur un nom à moitié tapé
- **P2** [`WEB-266`](ledger/WEB/WEB-266.md) Feuille de sortie : la feuille est remontée à la création du brouillon, au changement d'adresse et à la bascule entre formulaires, et perd ce qui est en cours
- **P2** [`WEB-265`](ledger/WEB/WEB-265.md) Feuille de sortie : un groupe ou un bloc ne peut pas remonter au-dessus d'un bloc de deux groupes ou plus
- **P2** [`WEB-256`](ledger/WEB/WEB-256.md) Feuille de sortie : bascule du défaut, puis suppression de l'ancien formulaire de sortie
- **P2** [`WEB-247`](ledger/WEB/WEB-247.md) La trace colorée selon la difficulté : pente et vent ensemble
- **P2** [`WEB-100`](ledger/WEB/WEB-100.md) Éditeur de parcours web, desktop et web mobile (L, en quatre lots)
- **P3** [`WEB-277`](ledger/WEB/WEB-277.md) Feuille de sortie : ce que les e2e ne couvrent pas ou couvrent mal
- **P3** [`WEB-276`](ledger/WEB/WEB-276.md) « Parcours à venir » ne s'affiche pas pour qui lit par lien une sortie publique d'une équipe privée
- **P3** [`WEB-272`](ledger/WEB/WEB-272.md) Feuille de sortie : la file de recalage de l'arrivée se dérègle quand un parcours quitte la sortie ou que la limite est atteinte
- **P3** [`WEB-260`](ledger/WEB/WEB-260.md) Feuille de sortie : suites du panneau de parcours (variante d'un bloc, copie à la modification, tracé pré-posé, questions à l'annulation)
- **P2** [`API-246`](ledger/API/API-246.md) Feuille de sortie : filiation, « créé pour cette sortie », usages et vent des parcours côté API
- **P2** [`API-237`](ledger/API/API-237.md) Réglages par équipe : taille des groupes et capitaine
- **P2** [`API-207`](ledger/API/API-207.md) Générateur de parcours au-delà du réseau de l'équipe : le catalogue (lot 7) et `SEC-52`
- **P2** [`API-24`](ledger/API/API-24.md) URLs d'images signées
- **P2** [`API-18`](ledger/API/API-18.md) Voyage comme événement multi-jour au calendrier (`CalendarEventType`, toujours `RIDE`/`TRIP_STAGE`)
- **P3** [`API-234`](ledger/API/API-234.md) Lieux de départ et d'arrivée par défaut de l'équipe
- **P3** [`API-233`](ledger/API/API-233.md) Lieu de départ et d'arrivée du modèle de sortie
- **P3** [`API-216`](ledger/API/API-216.md) Carte de chaleur des parcours, pondérée par les sorties roulées
- **P3** [`API-209`](ledger/API/API-209.md) Carte des parcours en fréquentation : nombre de parcours par arête OSM, coloré selon le compte
- **P3** [`API-103`](ledger/API/API-103.md) Pas de réglage d'unités pour le Royaume-Uni (S, contrat + web + mobile)
- **P3** [`API-26`](ledger/API/API-26.md) Carte multi-entités `GET /api/map/features`
- **P2** [`NOTIF-18`](ledger/NOTIF/NOTIF-18.md) Une invitation acceptée ou un signalement traité reste non lu
- **P2** [`ISSUE-5`](ledger/ISSUE/ISSUE-5.md) Visiteurs non connectés
- **P3** [`ISSUE-4`](ledger/ISSUE/ISSUE-4.md) Boucler avec le membre
- **P3** [`MIG-8`](ledger/MIG/MIG-8.md) Après l'arrêt de biketeam
- **P2** [`SEC-40`](ledger/SEC/SEC-40.md) La CSP complète du site n'est encore que rapportée (`Content-Security-Policy-Report-Only`) : lire les…

### Web (Playwright, `frontend/e2e/`) : écrits, pas encore verts (`web:written`)

- **P3** [`WEB-235`](ledger/WEB/WEB-235.md) Sélecteur de lieu de l'équipe : une liste dès l'ouverture, cherchable, un seul composant web et mobile
- **P2** [`API-245`](ledger/API/API-245.md) Une sortie n'a plus de parcours propre, seulement ceux de ses groupes

### Mobile (Patrol, `mobile/patrol_test/`) : à écrire (`mobile:todo`)

- **P2** [`MOB-210`](ledger/MOB/MOB-210.md) L'app s'abonne au canal de changements
- **P2** [`MOB-26`](ledger/MOB/MOB-26.md) Clés d'accès
- **P3** [`MOB-161`](ledger/MOB/MOB-161.md) Éditeur riche : insérer un tableau et en ajouter ou retirer lignes et colonnes
- **P2** [`API-237`](ledger/API/API-237.md) Réglages par équipe : taille des groupes et capitaine
- **P2** [`API-24`](ledger/API/API-24.md) URLs d'images signées
- **P2** [`API-18`](ledger/API/API-18.md) Voyage comme événement multi-jour au calendrier (`CalendarEventType`, toujours `RIDE`/`TRIP_STAGE`)
- **P3** [`API-234`](ledger/API/API-234.md) Lieux de départ et d'arrivée par défaut de l'équipe
- **P3** [`API-233`](ledger/API/API-233.md) Lieu de départ et d'arrivée du modèle de sortie
- **P3** [`API-216`](ledger/API/API-216.md) Carte de chaleur des parcours, pondérée par les sorties roulées
- **P3** [`API-200`](ledger/API/API-200.md) OAuth des applications externes : l'écran de consentement dans l'app mobile
- **P3** [`API-103`](ledger/API/API-103.md) Pas de réglage d'unités pour le Royaume-Uni (S, contrat + web + mobile)
- **P3** [`API-8`](ledger/API/API-8.md) Voisins de publication (`prev`/`next`) — absents de tout le contrat `11.5.1` (balayage de tous les schémas le…
- **P1** [`NOTIF-17`](ledger/NOTIF/NOTIF-17.md) Les clients ne distinguent pas une notification expirée

### Mobile (Patrol, `mobile/patrol_test/`) : écrits, pas encore verts (`mobile:written`)

- **P2** [`MOB-193`](ledger/MOB/MOB-193.md) Carte quittée pendant le chargement de son style : double dispose dans maplibre_native
- **P3** [`MOB-62`](ledger/MOB/MOB-62.md) Profil refondu (`MOB-48`, `WEB-57`) : finitions
- **P2** [`API-245`](ledger/API/API-245.md) Une sortie n'a plus de parcours propre, seulement ceux de ses groupes

## Recettes à faire

Le champ `recette` des entrées ouvertes : ce qui reste à constater à la main, surface par surface.
Une surface reste `todo` tant qu'il y reste quelque chose à voir ; ce qui est déjà vu est dans l'entrée.

### Navigateur de bureau (`browser`)

- **P1** [`WEB-250`](ledger/WEB/WEB-250.md) Feuille de sortie : trois réponses sur place et un seul panneau pour choisir un parcours
- **P1** [`WEB-231`](ledger/WEB/WEB-231.md) La carte d'une retouche s'ouvre sans la trace ni le cadrage du parcours
- **P2** [`WEB-261`](ledger/WEB/WEB-261.md) Feuille de sortie : une seule liste de parcours dans le panneau, filtrée par distance, pratique et vent, triée par récence ou réutilisation
- **P2** [`WEB-253`](ledger/WEB/WEB-253.md) Feuille de sortie : brouillon enregistré au fil de l'eau, « Publier les modifications », parcours à venir
- **P2** [`WEB-252`](ledger/WEB/WEB-252.md) Créer une sortie : un modèle, une sortie récente à refaire ou une sortie vierge
- **P2** [`WEB-251`](ledger/WEB/WEB-251.md) Feuille de sortie : l'arrivée de la sortie, le constat par parcours, le recalage sur proposition
- **P2** [`WEB-248`](ledger/WEB/WEB-248.md) Le site s'abonne au canal de changements
- **P2** [`WEB-247`](ledger/WEB/WEB-247.md) La trace colorée selon la difficulté : pente et vent ensemble
- **P2** [`WEB-242`](ledger/WEB/WEB-242.md) Formulaire de sortie : rayon à 300 m, « Dérivé de » au curseur, écart à 100 m et « Recaler l'arrivée »
- **P2** [`WEB-238`](ledger/WEB/WEB-238.md) Formulaire de sortie : voir le parcours choisi dans un nouvel onglet, le modifier dans une modale
- **P2** [`WEB-237`](ledger/WEB/WEB-237.md) Formulaire de sortie : « Importer un GPX » crée le parcours sans repasser par la modale
- **P2** [`WEB-236`](ledger/WEB/WEB-236.md) Formulaire de parcours : « Importer un fichier GPX » ouvre le sélecteur de fichier
- **P2** [`WEB-232`](ledger/WEB/WEB-232.md) Formulaire de sortie : météo au départ, menu de choix du parcours, sélecteur filtré, écart départ/arrivée, pratique du groupe
- **P2** [`WEB-209`](ledger/WEB/WEB-209.md) En-têtes de pages, lot 5 : une carte transactionnelle commune
- **P2** [`WEB-100`](ledger/WEB/WEB-100.md) Éditeur de parcours web, desktop et web mobile (L, en quatre lots)
- **P3** [`WEB-275`](ledger/WEB/WEB-275.md) Feuille de sortie : accessibilité (annonce de l'enregistrement, focus, noms accessibles, cibles) et table de couleurs locale du vent
- **P3** [`WEB-241`](ledger/WEB/WEB-241.md) Menu de parcours d'une sortie : « Dérivé de » grisé avec sa raison, « Même parcours que » une ligne par parcours
- **P3** [`WEB-240`](ledger/WEB/WEB-240.md) Formulaire de sortie : ouvrir, modifier et retirer dans la carte du parcours
- **P3** [`WEB-239`](ledger/WEB/WEB-239.md) Formulaire de sortie : le parcours d'un groupe a la même carte que celui de la sortie
- **P3** [`WEB-235`](ledger/WEB/WEB-235.md) Sélecteur de lieu de l'équipe : une liste dès l'ouverture, cherchable, un seul composant web et mobile
- **P3** [`WEB-234`](ledger/WEB/WEB-234.md) Premier rendu en anglais en dev : « Group 1 », « Describe the ride… » dans le formulaire de sortie
- **P3** [`WEB-233`](ledger/WEB/WEB-233.md) Éditeur de parcours bloqué sur « Calcul de l'itinéraire… » avec une proposition, en dev seulement
- **P3** [`WEB-176`](ledger/WEB/WEB-176.md) Listes homogènes : recette en navigateur de `WEB-175`
- **P3** [`WEB-170`](ledger/WEB/WEB-170.md) Servir la police Inter sur le site
- **P3** [`WEB-161`](ledger/WEB/WEB-161.md) Contrôles de carte : recette à l'œil de `WEB-157`
- **P3** [`WEB-133`](ledger/WEB/WEB-133.md) La météo des aperçus GPX : recette navigateur
- **P3** [`WEB-119`](ledger/WEB/WEB-119.md) La météo sur la carte : recette navigateur des paliers 1 à 3
- **P3** [`WEB-61`](ledger/WEB/WEB-61.md) Météo des sorties : recette navigateur de ce que `WEB-94` n'a pas vu
- **P3** [`WEB-56`](ledger/WEB/WEB-56.md) Profil refondu (`WEB-55`, `WEB-57`) : recette navigateur
- **P2** [`API-237`](ledger/API/API-237.md) Réglages par équipe : taille des groupes et capitaine
- **P2** [`BRAND-12`](ledger/BRAND/BRAND-12.md) Palette des tracés par ton de fond de carte, liseré et ombrage sous les routes
- **P2** [`SEC-40`](ledger/SEC/SEC-40.md) La CSP complète du site n'est encore que rapportée (`Content-Security-Policy-Report-Only`) : lire les…

### Site sur un téléphone (`phone-web`)

- **P1** [`WEB-250`](ledger/WEB/WEB-250.md) Feuille de sortie : trois réponses sur place et un seul panneau pour choisir un parcours
- **P1** [`WEB-249`](ledger/WEB/WEB-249.md) Feuille de sortie : les groupes et leurs parcours en blocs, sur une seule page
- **P1** [`WEB-96`](ledger/WEB/WEB-96.md) La carte s'initialise au chargement et bloque le fil principal
- **P1** [`WEB-36`](ledger/WEB/WEB-36.md) Un tap juste après l'affichage d'une page, sous charge, est ignoré
- **P2** [`WEB-261`](ledger/WEB/WEB-261.md) Feuille de sortie : une seule liste de parcours dans le panneau, filtrée par distance, pratique et vent, triée par récence ou réutilisation
- **P2** [`WEB-253`](ledger/WEB/WEB-253.md) Feuille de sortie : brouillon enregistré au fil de l'eau, « Publier les modifications », parcours à venir
- **P2** [`WEB-252`](ledger/WEB/WEB-252.md) Créer une sortie : un modèle, une sortie récente à refaire ou une sortie vierge
- **P2** [`WEB-251`](ledger/WEB/WEB-251.md) Feuille de sortie : l'arrivée de la sortie, le constat par parcours, le recalage sur proposition
- **P2** [`WEB-248`](ledger/WEB/WEB-248.md) Le site s'abonne au canal de changements
- **P2** [`WEB-242`](ledger/WEB/WEB-242.md) Formulaire de sortie : rayon à 300 m, « Dérivé de » au curseur, écart à 100 m et « Recaler l'arrivée »
- **P2** [`WEB-238`](ledger/WEB/WEB-238.md) Formulaire de sortie : voir le parcours choisi dans un nouvel onglet, le modifier dans une modale
- **P2** [`WEB-237`](ledger/WEB/WEB-237.md) Formulaire de sortie : « Importer un GPX » crée le parcours sans repasser par la modale
- **P2** [`WEB-236`](ledger/WEB/WEB-236.md) Formulaire de parcours : « Importer un fichier GPX » ouvre le sélecteur de fichier
- **P2** [`WEB-232`](ledger/WEB/WEB-232.md) Formulaire de sortie : météo au départ, menu de choix du parcours, sélecteur filtré, écart départ/arrivée, pratique du groupe
- **P2** [`WEB-209`](ledger/WEB/WEB-209.md) En-têtes de pages, lot 5 : une carte transactionnelle commune
- **P2** [`WEB-100`](ledger/WEB/WEB-100.md) Éditeur de parcours web, desktop et web mobile (L, en quatre lots)
- **P3** [`WEB-275`](ledger/WEB/WEB-275.md) Feuille de sortie : accessibilité (annonce de l'enregistrement, focus, noms accessibles, cibles) et table de couleurs locale du vent
- **P3** [`WEB-240`](ledger/WEB/WEB-240.md) Formulaire de sortie : ouvrir, modifier et retirer dans la carte du parcours
- **P3** [`WEB-239`](ledger/WEB/WEB-239.md) Formulaire de sortie : le parcours d'un groupe a la même carte que celui de la sortie
- **P3** [`WEB-206`](ledger/WEB/WEB-206.md) En-têtes de pages, lot 2 : un DetailHeader commun aux pages de détail
- **P3** [`WEB-170`](ledger/WEB/WEB-170.md) Servir la police Inter sur le site
- **P3** [`WEB-161`](ledger/WEB/WEB-161.md) Contrôles de carte : recette à l'œil de `WEB-157`
- **P3** [`WEB-119`](ledger/WEB/WEB-119.md) La météo sur la carte : recette navigateur des paliers 1 à 3
- **P3** [`WEB-61`](ledger/WEB/WEB-61.md) Météo des sorties : recette navigateur de ce que `WEB-94` n'a pas vu
- **P2** [`SEC-40`](ledger/SEC/SEC-40.md) La CSP complète du site n'est encore que rapportée (`Content-Security-Policy-Report-Only`) : lire les…

### Application Android (`android`)

- **P2** [`MOB-213`](ledger/MOB/MOB-213.md) Cartes : voir les points de parcours et le choix d'un tracé sous maplibre 0.4
- **P2** [`MOB-211`](ledger/MOB/MOB-211.md) Équipe complète : message coincé dans la barre du haut, formulation différente du site
- **P2** [`MOB-210`](ledger/MOB/MOB-210.md) L'app s'abonne au canal de changements
- **P2** [`MOB-202`](ledger/MOB/MOB-202.md) Recette iOS et thème clair des corrections de MOB-175
- **P2** [`MOB-201`](ledger/MOB/MOB-201.md) Pastilles météo coupées par le bord de la carte ou cachées sous ⓘ
- **P2** [`MOB-200`](ledger/MOB/MOB-200.md) L'invite de recherche des parcours coupée à côté de « Créer »
- **P2** [`MOB-191`](ledger/MOB/MOB-191.md) « Ouvrir avec Pédalons » : un .gpx reçu d'une autre app
- **P2** [`MOB-185`](ledger/MOB/MOB-185.md) Retoucher un parcours depuis l'app : ajuster la distance, déplacer l'arrivée
- **P2** [`MOB-178`](ledger/MOB/MOB-178.md) Les outils GPX dans l'app : recette sur appareil
- **P2** [`MOB-154`](ledger/MOB/MOB-154.md) Générer un parcours depuis l'app
- **P2** [`MOB-146`](ledger/MOB/MOB-146.md) Listes homogènes : recette sur appareil de `MOB-143`
- **P2** [`MOB-135`](ledger/MOB/MOB-135.md) Refonte des écrans de détail : recette sur appareil de `MOB-134`
- **P2** [`MOB-95`](ledger/MOB/MOB-95.md) La météo sur la carte : recette sur appareil des paliers 1 à 3
- **P2** [`MOB-86`](ledger/MOB/MOB-86.md) Points de parcours : recette sur appareil
- **P2** [`MOB-77`](ledger/MOB/MOB-77.md) Éditeur de sortie, modèles et parcours : recette sur appareil
- **P2** [`MOB-73`](ledger/MOB/MOB-73.md) Vérifier l'APK sur un Android sans Google Play Services
- **P2** [`MOB-20`](ledger/MOB/MOB-20.md) Performance
- **P2** [`MOB-15`](ledger/MOB/MOB-15.md) Profil (33)
- **P2** [`MOB-13`](ledger/MOB/MOB-13.md) Trombinoscope (34)
- **P2** [`MOB-5`](ledger/MOB/MOB-5.md) Exploration de parcours (21)
- **P3** [`MOB-141`](ledger/MOB/MOB-141.md) Cartes homogènes : recette sur appareil de `MOB-139`
- **P2** [`WEB-253`](ledger/WEB/WEB-253.md) Feuille de sortie : brouillon enregistré au fil de l'eau, « Publier les modifications », parcours à venir
- **P2** [`WEB-202`](ledger/WEB/WEB-202.md) Planificateur : refonte du volet de réglages du tracé (pratique, calcul, circulation, côtes, recalcul)
- **P3** [`WEB-235`](ledger/WEB/WEB-235.md) Sélecteur de lieu de l'équipe : une liste dès l'ouverture, cherchable, un seul composant web et mobile
- **P2** [`API-237`](ledger/API/API-237.md) Réglages par équipe : taille des groupes et capitaine
- **P2** [`API-235`](ledger/API/API-235.md) L'envoi d'un aperçu GPX vers un service GPS répond 200 quand il échoue
- **P2** [`API-63`](ledger/API/API-63.md) Onboarding d'un Karoo refait de bout en bout (M, backend + web + mobile + Karoo)
- **P2** [`OPS-29`](ledger/OPS/OPS-29.md) Météo des sorties en production : ce qui reste
- **P2** [`NOTIF-12`](ledger/NOTIF/NOTIF-12.md) Le mobile enregistre ses push par une API dépréciée
- **P2** [`BRAND-12`](ledger/BRAND/BRAND-12.md) Palette des tracés par ton de fond de carte, liseré et ombrage sous les routes

### Application iOS (`ios`)

- **P2** [`MOB-213`](ledger/MOB/MOB-213.md) Cartes : voir les points de parcours et le choix d'un tracé sous maplibre 0.4
- **P2** [`MOB-211`](ledger/MOB/MOB-211.md) Équipe complète : message coincé dans la barre du haut, formulation différente du site
- **P2** [`MOB-210`](ledger/MOB/MOB-210.md) L'app s'abonne au canal de changements
- **P2** [`MOB-202`](ledger/MOB/MOB-202.md) Recette iOS et thème clair des corrections de MOB-175
- **P2** [`MOB-201`](ledger/MOB/MOB-201.md) Pastilles météo coupées par le bord de la carte ou cachées sous ⓘ
- **P2** [`MOB-198`](ledger/MOB/MOB-198.md) Carte d'un voyage vide sur iPad en français
- **P2** [`MOB-191`](ledger/MOB/MOB-191.md) « Ouvrir avec Pédalons » : un .gpx reçu d'une autre app
- **P2** [`MOB-185`](ledger/MOB/MOB-185.md) Retoucher un parcours depuis l'app : ajuster la distance, déplacer l'arrivée
- **P2** [`MOB-184`](ledger/MOB/MOB-184.md) « GPS » dans l'en-tête d'une sortie sur l'app, comme sur le site
- **P2** [`MOB-178`](ledger/MOB/MOB-178.md) Les outils GPX dans l'app : recette sur appareil
- **P2** [`MOB-170`](ledger/MOB/MOB-170.md) Tracer et modifier un parcours sur la carte dans l'app : recette sur appareil
- **P2** [`MOB-163`](ledger/MOB/MOB-163.md) Éditeur de voyage : recette sur appareil, test Patrol et restes
- **P2** [`MOB-154`](ledger/MOB/MOB-154.md) Générer un parcours depuis l'app
- **P2** [`MOB-146`](ledger/MOB/MOB-146.md) Listes homogènes : recette sur appareil de `MOB-143`
- **P2** [`MOB-135`](ledger/MOB/MOB-135.md) Refonte des écrans de détail : recette sur appareil de `MOB-134`
- **P2** [`MOB-130`](ledger/MOB/MOB-130.md) Contrôles de carte : recette sur appareil de `MOB-129`
- **P2** [`MOB-95`](ledger/MOB/MOB-95.md) La météo sur la carte : recette sur appareil des paliers 1 à 3
- **P2** [`MOB-86`](ledger/MOB/MOB-86.md) Points de parcours : recette sur appareil
- **P2** [`MOB-77`](ledger/MOB/MOB-77.md) Éditeur de sortie, modèles et parcours : recette sur appareil
- **P2** [`MOB-20`](ledger/MOB/MOB-20.md) Performance
- **P2** [`MOB-15`](ledger/MOB/MOB-15.md) Profil (33)
- **P2** [`MOB-13`](ledger/MOB/MOB-13.md) Trombinoscope (34)
- **P2** [`MOB-5`](ledger/MOB/MOB-5.md) Exploration de parcours (21)
- **P3** [`MOB-192`](ledger/MOB/MOB-192.md) Outils GPX en onglet d'Explorer : recette sur appareil
- **P3** [`MOB-159`](ledger/MOB/MOB-159.md) Éditeur d'annonce : déclarer l'adresse sur les deux stores, recette sur appareil et test Patrol
- **P3** [`MOB-141`](ledger/MOB/MOB-141.md) Cartes homogènes : recette sur appareil de `MOB-139`
- **P2** [`WEB-183`](ledger/WEB/WEB-183.md) Planificateur embarquable dans l'app : recette iOS et poids du bundle
- **P2** [`API-63`](ledger/API/API-63.md) Onboarding d'un Karoo refait de bout en bout (M, backend + web + mobile + Karoo)
- **P2** [`OPS-29`](ledger/OPS/OPS-29.md) Météo des sorties en production : ce qui reste
- **P2** [`NOTIF-12`](ledger/NOTIF/NOTIF-12.md) Le mobile enregistre ses push par une API dépréciée
- **P2** [`BRAND-12`](ledger/BRAND/BRAND-12.md) Palette des tracés par ton de fond de carte, liseré et ombrage sous les routes

### Karoo (`karoo`)

- **P2** [`API-190`](ledger/API/API-190.md) Karoo : finir le filet de tests
- **P2** [`API-189`](ledger/API/API-189.md) Karoo : l'étape Hammerhead ne rend jamais la main
- **P2** [`API-187`](ledger/API/API-187.md) Karoo : les touches agissent sous l'écran affiché
- **P2** [`API-122`](ledger/API/API-122.md) L'état « déjà chez le service GPS » de « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge
- **P2** [`API-119`](ledger/API/API-119.md) « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge
- **P2** [`API-63`](ledger/API/API-63.md) Onboarding d'un Karoo refait de bout en bout (M, backend + web + mobile + Karoo)
- **P3** [`API-77`](ledger/API/API-77.md) Météo sur Karoo et Garmin
- **P2** [`OPS-33`](ledger/OPS/OPS-33.md) Publier l'extension Karoo dans l'Extension Library de Hammerhead
- **P3** [`SEC-12`](ledger/SEC/SEC-12.md) Voir la table des constats faibles de l'audit ; L1 et L5 à L9 sont livrés sous `SEC-20`, L12 et L13 sous…
- **P3** [`AUD-24`](ledger/AUD/AUD-24.md) Pas de `slow_down` (RFC 8628 — le backend n'en émet aucun à ce jour, voir `AUD-27`)…

### Garmin (`garmin`)

- **P2** [`WEB-100`](ledger/WEB/WEB-100.md) Éditeur de parcours web, desktop et web mobile (L, en quatre lots)
- **P1** [`API-61`](ledger/API/API-61.md) Mettre l'intégration Garmin OAuth 2.0 en conformité
- **P2** [`API-196`](ledger/API/API-196.md) Garmin : fuseau de la sortie, lieu, équipe, état — ce que `details=true` donnerait
- **P2** [`API-122`](ledger/API/API-122.md) L'état « déjà chez le service GPS » de « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge
- **P2** [`API-119`](ledger/API/API-119.md) « Prochaines sorties » éprouvé sur un vrai Karoo et un vrai Edge
- **P3** [`API-111`](ledger/API/API-111.md) App Garmin sur les montres qui suivent un parcours
- **P3** [`API-110`](ledger/API/API-110.md) App Garmin : rendre les Edge plus anciens éligibles
- **P3** [`API-77`](ledger/API/API-77.md) Météo sur Karoo et Garmin
- **P2** [`OPS-35`](ledger/OPS/OPS-35.md) Publier l'app Garmin sur le Connect IQ Store
- **P2** [`AUD-26`](ledger/AUD/AUD-26.md) `loadResource()` dans `onUpdate()` ; état comparé à une chaîne localisée ; `_tokenCallback` partagé entre…
- **P2** [`AUD-25`](ledger/AUD/AUD-25.md) `BASE_URL` de production en dur (`ApiClient.mc`) : bloque le multi-tenant
- **P3** [`AUD-27`](ledger/AUD/AUD-27.md) Pas de `slow_down` (le backend n'en émet aucun à ce jour — relevé le 30 septembre 2026 : `grep slow_down…

### En production (`prod`)

- **P3** [`MOB-218`](ledger/MOB/MOB-218.md) Le build 120 lit `expired` comme obligatoire : la boîte de réception casse face à un backend antérieur au contrat 16.22.0
- **P2** [`WEB-201`](ledger/WEB/WEB-201.md) Retoucher un parcours sur le site : ajuster la distance, déplacer l'arrivée
- **P1** [`API-61`](ledger/API/API-61.md) Mettre l'intégration Garmin OAuth 2.0 en conformité
- **P2** [`API-239`](ledger/API/API-239.md) Récupération météo lancée dès la demande du point de départ, à instance unique
- **P2** [`API-236`](ledger/API/API-236.md) Rattrapage HD dès l'enregistrement pour l'offre Illimitée
- **P2** [`API-221`](ledger/API/API-221.md) Le backend vient de passer à Quarkus 4.0.0
- **P2** [`API-125`](ledger/API/API-125.md) Les restes d'`API-120` : nom envoyé, envoi manuel d'une route suivie, étape 0
- **P3** [`API-249`](ledger/API/API-249.md) Migration V102 : un groupe dont le parcours propre était supprimé a perdu le repli sur celui de la sortie
- **P3** [`API-151`](ledger/API/API-151.md) Passage à osm-route-details : banc de D+ et crédit web
- **P1** [`OPS-58`](ledger/OPS/OPS-58.md) osm-route-details dans la pile partagée : à régler
- **P1** [`OPS-4`](ledger/OPS/OPS-4.md) Les quatre gabarits d'invitation en production : les recevoir
- **P2** [`OPS-70`](ledger/OPS/OPS-70.md) Accélérer le match d'une retouche dans osm-route-details (P90 ≈ 2,1 s pour 200 ms visés)
- **P3** [`OPS-75`](ledger/OPS/OPS-75.md) Après le rebase de NOTIF-15 : une base qui a appliqué l'ancienne V102 refuse de démarrer ; le banc static-map est resté en 2.9.1
- **P3** [`OPS-47`](ledger/OPS/OPS-47.md) Un `robots.txt` pour `auth.pedalons.fr`
- **P3** [`OPS-41`](ledger/OPS/OPS-41.md) Mesure d'audience du site : consigner la recette, puis relire au bout d'un mois
- **P3** [`OPS-3`](ledger/OPS/OPS-3.md) Le relais de contact en production : regarder un message reçu
- **P3** [`NOTIF-1`](ledger/NOTIF/NOTIF-1.md) Recette du webhook d'équipe
- **P1** [`MIG-1`](ledger/MIG/MIG-1.md) Passage réel
- **P2** [`SEC-40`](ledger/SEC/SEC-40.md) La CSP complète du site n'est encore que rapportée (`Content-Security-Policy-Report-Only`) : lire les…
- **P2** [`AUD-9`](ledger/AUD/AUD-9.md) imgproxy sans signature d'URL (ni `IMGPROXY_KEY` ni `IMGPROXY_SALT`) — même brique que les URLs signées…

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
- [`API-205`](ledger/API/API-205.md) Finir le générateur Java d'équipe
- [`API-201`](ledger/API/API-201.md) OAuth : enregistrer les applications, vérifier `redirect_uri`, des scopes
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
