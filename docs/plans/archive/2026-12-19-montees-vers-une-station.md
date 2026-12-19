# Nommer une montée qui finit dans une station (`OPS-92`)

> **Écarté le 2026-12-19**, après le lot 0 : rien n'est codé, ni dans osm-route-details ni dans le backend.
> Le lot 0 (§4.1) retrouve 8 ou 9 des 12 arrivées en station des voyages mesurés, sans faux nom, mais
> seulement avec deux conditions ajoutées après coup sur ces mêmes montées. Ce gain ne paie pas un changement
> de format du moteur, une reconstruction de la planète et un rattrapage (§8, point 4). Les lots 1 et 2
> restent décrits pour qui rouvrirait le sujet.

Écrit le 19 décembre 2026. Suite de ledger `API-282`, qui a livré le nom d'après la ville ou le village
au sommet et constaté que les stations ne pouvaient pas être nommées avec ce que rend osm-route-details
1.19 (ledger `OPS-84`).

## 1. Le problème

L'Alpe d'Huez, Plateau de Beille ou Superbagnères ne finissent ni à un col, ni à un sommet, ni au
centre d'un village. Ces montées restent « Montée N ».

Le moteur rend bien les stations (`landuse=winter_sports`, relations `site=piste`), mais réduites au
**centre de leurs nœuds**, cherché à 1 km de la trace. Ce centre est au milieu des pistes, pas à
l'arrivée de la route. Mesuré sur 2 738 montées de vrais parcours (`API-282`) :

- Superbagnères sort à 354 m du haut et 184 m plus bas ; Pont d'Espagne 143 m plus haut ; le Belchen
  93 m plus bas. Aucun contrôle de distance et d'altitude ne les retient sans retenir aussi des faux.
- L'Alpe d'Huez ne sort pas du tout : le centre du domaine est à plus de 1,5 km du haut de la montée.
- Un téléski isolé est aussi une « station » (« Skilift Mühldorf », « Lanalift Anras »).

## 2. Ce qu'OSM place vraiment à une arrivée en station

Vérifié le 2026-12-19 par Overpass sur 17 hauts de montée : 12 vraies arrivées en station, 1 cas
douteux, 4 faux (un téléski près d'une côte). Les coordonnées sont celles des hauts détectés sur les
traces, sauf deux approchées de mémoire (marquées ≈).

| Haut de montée | Dans l'emprise `winter_sports` | Remontée la plus proche | Relation `site=piste` par ses remontées |
|---|---|---|---|
| Superbagnères | oui (« Luchon-Superbagnères ») | 361 m (centre d'un téléski) | « Superbagnères » |
| L'Alpe d'Huez, haut de la trace | oui (« Alpe d'Huez Grand Domaine ») | 511 m | aucune |
| L'Alpe d'Huez, arrivée du Tour ≈ | oui (même emprise) | 237 m | aucune |
| Pont d'Espagne | non | 121 m | « Cauterets Pont d'Espagne » |
| Peyragudes (Peyresourde-Balestas) | non | 1 310 m | aucune à portée |
| Belchen | oui (« Belchen ») | 75 m | « Belchen » |
| Mottarone | oui (« Mottarone Ski Park ») | 56 m | « Mottarone » |
| Bielmonte | non (centre à 701 m) | 170 m | aucune |
| Rucas | oui (« Rucas di Bagnolo ») | 105 m | « Rucaski » |
| Schauinsland | non | 106 m | « Schauinsland - Hofsgrund » |
| Montgenèvre | oui (« Montgenèvre ») | 124 m | aucune |
| Plateau de Beille ≈ | oui (« Station de Beille ») | 121 m | « Plateau de Beille » à 296 m |
| Carezza (douteux) | non | 360 m | aucune |
| Skilift Mühldorf (faux) | non | 263 m (un seul téléski) | aucune |
| Skilift Compedal (faux) | non | aucune à 600 m | aucune |
| Lanalift Anras (faux) | non | 383 m (un seul téléski) | « Lanalift Anras » |
| Les Gollières (faux) | non | 125 m | aucune |

Ce que le tableau établit :

- **Être dans l'emprise est le signal le plus propre** : 8 vraies arrivées sur 12, aucun des 4 faux.
- **Une remontée à 300 m au plus** en retrouve 10 sur 12, mais aussi 2 des 4 faux. Seule, elle ne
  suffit pas ; avec un seuil de taille (plusieurs remontées), elle rattrape Pont d'Espagne, Schauinsland
  et Bielmonte.
- **L'un ou l'autre** : 11 sur 12. Peyragudes échappe aux deux (le haut est au hameau, loin du domaine).
- **Le nom de l'emprise n'est pas celui de la montée** : « Alpe d'Huez Grand Domaine », « Station de
  Beille », « Mottarone Ski Park », « Luchon-Superbagnères ». Celui de la relation `site=piste` est
  souvent meilleur (« Superbagnères », « Plateau de Beille », « Mottarone »), pas toujours (« Rucaski »,
  « Cauterets Pont d'Espagne »).

Limite de cette vérification : 17 points, dont une seule arrivée du Tour de France approchée. Elle
oriente la conception, elle ne la valide pas (lot 0).

## 3. Le principe retenu

Une station n'est pas un point. Le moteur doit dire si la trace **entre dans l'empreinte** de la
station, et non à quelle distance elle passe de son centre.

**Empreinte** d'une station, calculée à la construction du fichier `.ordn` :

- le contour simplifié d'une aire `landuse=winter_sports` (way fermée ou multipolygone) ;
- pour une relation `site=piste`, les lignes de ses remontées et de ses pistes membres.

La trace est « dans la station » quand elle est dans le contour, ou à 300 m au plus d'une ligne de
l'empreinte. Le moteur rend ce fait et de quoi juger la station ; le backend décide du nom à la
lecture, comme pour le reste (`ClimbNaming`).

Écartées :

- **Rapprocher le rayon ou jouer sur l'altitude du centre** : mesuré, ne sépare pas les vrais des faux.
- **Les gares de remontée comme points d'ancrage**, sans emprise : 2 faux sur 4, et il faut de toute
  façon rattacher la gare à une station pour avoir un nom.
- **Une liste de référence** (montées du Tour de France dans Wikidata) à la place d'OSM : la piste
  d'`API-282` reste non vérifiée, et ne couvrirait que les montées de course. À garder comme jeu de
  contrôle du lot 0, pas comme source.

## 4. Lot 0 — mesurer avant de construire

Sans code livré. Il répond à deux questions que les 17 points ne tranchent pas.

1. **Rappel** sur une liste de référence d'une quarantaine d'arrivées en station (Tour, Giro, Vuelta,
   stations nordiques comme Beille), chacune avec une vraie trace : combien sont dans une empreinte, et
   quel nom OSM y lit-on ?
2. **Faux noms** sur les 2 738 montées déjà mesurées : combien de hauts de montée sans nom tombent dans
   une empreinte sans être une arrivée en station (une bosse sur la route qui traverse un domaine) ?

Moyen : un prototype hors service (un binaire d'essai dans osm-route-details, sur l'extrait des Alpes
et des Pyrénées) qui lit les empreintes et répond pour une liste de points. Les traces de référence
sont à réunir ; les 2 738 montées se rejouent depuis l'export déjà fait, à refaire en lecture seule.

**Critère pour continuer** : au moins 30 des 40 arrivées nommées juste, et aucun faux nom sur les
montées de plus de 100 m de dénivelé du jeu mesuré. En dessous, on écarte (`status: out`) et les
stations restent « Montée N ».

### 4.1 Résultat du lot 0 (2026-12-19)

À la demande de l'utilisateur, la référence est ses propres voyages, et non une liste d'arrivées de
course : les 2 738 montées des 304 étapes déjà mesurées. Le prototype est un script hors dépôt, pas un
binaire du moteur. Il lit les stations, les pistes et les remontées des extraits Geofabrik des Alpes, de
la France, de l'Espagne, d'Andorre et du Bade-Wurtemberg, filtrés par `osmium` (1 117 aires, 665
relations `site=piste`, 11 236 remontées), et les revêtements stockés des traces. Données et scripts :
`~/.cache/osm-route-details/lot0-ops92/`. Overpass a été abandonné en route : ses serveurs publics
refusent l'usage automatisé et avaient rendu des lots sans aucune relation.

Les voyages hors de ces extraits (îles Britanniques, Kirghizistan, Autriche hors Alpes) ne sont pas
couverts.

**Douze montées finissent vraiment dans une station** sans autre nom, à mon jugement : L'Alpe d'Huez,
Mottarone, Pont d'Espagne, Superbagnères, Belchen, Montgenèvre, Rucas, Sappada, Font-Romeu Pyrénées
2000, Schauinsland, Bielmonte et Peyragudes.

**La règle du §6 seule ne suffit pas.** Sur les montées de plus de 100 m sans nom, elle en nomme 13 :
9 justes, 2 fausses et 2 douteuses.

- Les deux fausses montent au sommet du domaine, pas à la station : le Pic du Midi par la piste, dans
  l'aire « Grand Tourmalet » (1 966 m de dénivelé), et le Plomb du Cantal dans l'aire « Le Lioran ». La
  condition « point le plus haut de la trace dans la station » ne les écarte pas ; elle écarte bien une
  bosse dans Grandvalira.
- Les deux douteuses sont de petites montées qui entrent dans un bourg au pied des pistes (Scuol, 138 m ;
  Münstertal-Wieden, 124 m).

**Deux conditions de plus les écartent toutes les quatre**, trouvées sur ces mêmes montées :

- le dernier kilomètre de la montée est goudronné (revêtement stocké, connu des seules traces HD) : une
  arrivée en station se fait par la route, un sommet de domaine par une piste ;
- la montée gagne au moins 150 m, au lieu de 100.

Avec elles : **8 montées nommées juste sur 12, aucune fausse, aucune douteuse.** Les quatre perdues :

| Montée | Pourquoi |
|---|---|
| Superbagnères | montée par la piste sur cette trace : écartée par la condition du goudron |
| Schauinsland | nom double dans OSM (« Schauinsland - Hofsgrund ») |
| Bielmonte | le haut est à 82 m hors du contour, et la station n'a pas de relation |
| Peyragudes | le haut est au hameau, à 510 m du domaine |

Une tolérance de 100 m autour du contour rattrape Bielmonte et rien d'autre sur ce jeu : 9 sur 12.

**Noms lus** : « Mottarone », « Cauterets Pont d'Espagne », « Belchen », « Montgenèvre », « Sappada »,
« Font-Romeu Pyrénées 2000 », « Rucaski » (la relation ; l'aire dit « Rucas di Bagnolo »), et « Alpe
d'Huez » une fois « Grand Domaine » retiré.

**Autres faits utiles au lot 1** :

- Le Belchen n'a qu'une remontée : la condition « deux remontées » ne vaut que pour une station sans
  contour.
- Une station sort souvent deux fois, comme aire et comme relation, sous deux noms.
- Les aires vont de 0,6 km² à 278 km² (« Dolomiti Superski »). L'Alpe d'Huez fait 58,8 km² : un plafond
  de surface l'écarterait. Il vaut mieux prendre la plus petite station qui contient le haut que plafonner.
- Sous 100 m de dénivelé, 3 montées sans nom tombent dans une empreinte, aucune n'est une arrivée.

**Lecture au regard du critère** : il demandait 30 arrivées sur 40 (75 %) et aucun faux nom. On a 67 %,
ou 75 % avec la tolérance de 100 m, et aucun faux nom, mais les deux conditions qui retirent les faux ont
été réglées sur les 15 montées qu'elles jugent. Rien ne les valide sur d'autres parcours. Le gain est
de 8 ou 9 noms sur 2 738 montées.

## 5. Lot 1 — osm-route-details (api 1.19)

- **Extraction** (`ord-graph::named::extract_named`) : garder, pour une station, la géométrie au lieu
  du seul centre. Le contour est simplifié (tolérance de l'ordre de 25 m). Pour une relation
  `site=piste`, les ways membres avec leur rôle (remontée ou piste), et le nombre de remontées.
- **Fichier** `.ordn` **format 2** : un bloc de géométries après les chaînes, référencé par
  enregistrement. Le service 1.19 lit les deux formats ; un fichier au format 1 garde le comportement
  actuel et annonce `named_features.footprints: false` dans les capacités.
- **Recherche** (`NamedIndex::along`) : pour une station, la distance est celle de la trace à
  l'empreinte (0 dans le contour), dans un rayon de 300 m, au lieu de 1 km autour du centre. Un
  passage devient un **intervalle** : la trace peut rester 5 km dans un domaine.
- **Réponse**, pour un élément `winter_sports`, en plus des champs actuels :
  - `footprint` : `area` ou `lines` ;
  - `inside` : la trace entre dans le contour ;
  - `span` : `from` et `to`, chacun avec `lat`, `lon` et `d_m`, les bouts de l'intervalle ;
  - `lifts` : nombre de remontées de la station (membres de la relation, ou dans le contour) ;
  - `area_km2` pour un contour.
  `lat` et `lon` restent le centre, `offset_m` devient la distance à l'empreinte. Une valeur ajoutée
  ne casse pas le contrat (règle de la CI du moteur depuis 1.19.0).
- **Coût** : une passe de plus sur les ways à l'extraction (28 min pour la planète aujourd'hui, à
  remesurer sur pc-fixe), quelques dizaines de Mo de plus dans le fichier et en mémoire, à mesurer.

## 6. Lot 2 — backend

- **Stockage** : `NamedFeaturesDocument` passe en `VERSION` 2 avec les nouveaux champs. À l'import,
  `NamedFeaturesDocuments.nearClimbs` ne garde une station que si le haut d'une montée tombe dans son
  intervalle. L'intervalle est rapproché de la trace par les positions de ses bouts, jamais par `d_m`
  seul (l'axe du moteur n'est pas celui des montées).
- **Rattrapage** : le changement de version le relance sur toutes les traces (environ 4 040 en
  production, 34 heures à 120 traces par heure, appels `fast`).
- **Règle** (`ClimbNaming`), en dernier rang, après la ville ou le village :
  1. le haut de la montée est dans l'empreinte d'une station ;
  2. la station a au moins deux remontées, ou un contour (les stations nordiques n'ont pas de
     remontée) ; un téléski seul ne nomme rien ;
  3. le haut est le point le plus haut de la trace dans l'intervalle, à 30 m près : une bosse sur la
     route qui traverse un domaine n'est pas l'arrivée ;
  4. la montée gagne au moins 150 m (100 m avant le lot 0) ;
  5. son dernier kilomètre est goudronné, d'après le revêtement stocké (ajout du lot 0) ; sans
     revêtement connu, pas de nom ;
  6. entre plusieurs stations, la plus petite ; pas de plafond de surface (lot 0 : L'Alpe d'Huez fait
     58,8 km²).
- **Nom** (arbitré, §8) : le nom de la
  relation `site=piste` avant celui de l'aire, débarrassé d'un mot générique en tête ou en queue
  (« Station de », « Ski Park », « Grand Domaine ») ; un nom double ou d'une autre écriture ne nomme
  rien, comme pour un village. Forme « Montée de X » (`placeClimbName`).
- **Doublons** : une même station sort comme aire et comme relation (« Belchen », « Jaunpass ») ; on
  garde un nom par montée, la relation d'abord.
- **Contrat** : description de `ClimbDto.name` seulement.

## 7. Ce que ça rapporte

Sur le jeu mesuré, 8 à 9 montées sur 2 738 finissent dans une station sans autre nom. C'est peu en
nombre, mais ce sont de grandes montées : environ une sur six des montées de plus de 600 m de dénivelé
encore sans nom après `API-281` et `API-282`. Le lot 0 dira ce qu'il en est sur des parcours de course.

Coût estimé : lot 0 de taille S, lot 1 de taille M (format de fichier, géométrie, reconstruction de la
planète, déploiement de la pile partagée), lot 2 de taille S à M (version du document, rattrapage).

## 8. Arbitrages

Rendus par l'utilisateur le 2026-12-19.

1. **Le lot 0 se fait.** Les lots 1 et 2 ne commencent que si son critère est atteint (§4).
2. **Le nom est celui qu'OSM donne à la station** : la relation `site=piste` d'abord, sinon l'aire,
   débarrassé des mots génériques (§6). On accepte « Montée de Rucaski ». Le moteur ne rattache pas les
   lieux habités à une empreinte.
3. **Peyragudes et les stations sans domaine au sommet** : à décider après le lot 0, qui doit donc
   compter les arrivées de référence dans ce cas (le haut hors de toute empreinte, un hameau au sommet).
4. **Après le lot 0 : écarté.** Aucun faux nom et les arrivées les plus connues retrouvées, mais 8 ou
   9 noms seulement pour un changement de format du moteur, une reconstruction de la planète et un
   rattrapage, avec des conditions réglées sur le jeu qui les juge. Une montée qui finit dans une station
   reste « Montée N ». Le point 3 (Peyragudes, un seul cas sur douze) tombe avec : sans nom.
