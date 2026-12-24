# Le trafic à attendre sur l'asphalte

Plan du 23 décembre 2026. Quatre niveaux, `secondary` et `primary` séparées : demande de Gaby du même jour. Les quatre lots sont codés. Ledger `OPS-103` (moteur), `API-337` (backend), `WEB-403` (site), `MOB-305` (app).

## Le manque

En mode « Revêtement », une voie communale et une départementale chargée ont le même gris : « Asphalte ». Pour choisir un
parcours sur route, c'est pourtant la première question. On subdivise donc cette classe, et elle seule, selon le trafic à
attendre.

## D'où vient l'information

OpenStreetMap ne porte pas de comptage. Il porte la classe de la route (`highway`), qui en est un indice.

| Source | Pour | Contre |
|---|---|---|
| **Classe OSM** (retenue) | déjà dans les tuiles que lit le moteur, partout dans le monde, aucun coût d'appel | un indice : une communale peut servir de raccourci chargé, une secondaire de montagne être déserte |
| Comptages publics (moyenne journalière) | une vraie mesure | publiés département par département, par fichiers différents ([Isère](https://www.data.gouv.fr/datasets/trafics-routiers-sur-la-voirie-departementale-de-lisere), [Haute-Garonne](https://www.data.gouv.fr/datasets/comptage-routier-sur-la-voirie-departementale-en-haute-garonne), [Lozère](https://www.data.gouv.fr/datasets/trafic-moyen-journalier-annuel)…), sans les voies communales, à apparier au réseau |
| Classe OSM corrigée par la population et les zones d'activité, comme [BRouter](https://zod.github.io/brouter/developers/environmental_considerations_and_pseudo_tags.html) | plus fin que la classe seule | un calcul sur tout le réseau à construire et à entretenir |

Le moteur connaît la classe mais la réduit à `major_road` / `minor_road` : `tertiary` y est rangée avec `primary`. C'est ce
que le lot 1 corrige.

## Les niveaux

| Niveau | Libellé fr | Voies OSM |
|---|---|---|
| `CALM` | Asphalte, trafic faible | `unclassified`, `residential`, `living_street`, `service`, `road`, et toute voie asphaltée qui n'est pas une route (cyclable, voie verte, chemin) |
| `MODERATE` | Asphalte, trafic modéré | `tertiary` |
| `BUSY` | Asphalte, trafic soutenu | `secondary` |
| `HEAVY` | Asphalte, trafic dense | `primary`, `trunk`, `motorway`, `busway` |
| absent | Asphalte | classe inconnue : parcours pas encore rattrapé |

- La classe brute est stockée, jamais le niveau : changer un seuil ne demande aucun nouvel appel au moteur.
- Les textes disent « trafic à attendre », et l'aide explique que c'est déduit du type de route. Jamais un nombre de véhicules.

### Contrôle sur de vrais comptages

Véhicules motorisés par jour, comptages manuels de 2015 à 2025 (hors 2020 et 2021) du
[ministère britannique des transports](https://roadtraffic.dft.gov.uk), chaque point rattaché à la route OSM la plus proche (moins de
20 m, classe lue dans [Overture Maps](https://overturemaps.org)), sur cinq zones surtout rurales : Devon, Yorkshire, pays de
Galles, Lincolnshire, Norfolk et Suffolk.

| Niveau | Points | 1er quart | Médiane | 3e quart |
|---|---|---|---|---|
| Faible (`residential`, `unclassified`, `living_street`) | 1 102 | 135 | 332 | 811 |
| Modéré (`tertiary`) | 569 | 639 | 1 362 | 3 064 |
| Soutenu (`secondary`) | 252 | 1 521 | 2 829 | 5 455 |
| Dense, `primary` seule | 468 | 5 405 | 9 335 | 14 616 |
| Dense, `trunk` seule | 619 | 7 874 | 13 780 | 26 655 |

L'ordre des niveaux tient, et séparer `secondary` de `primary` se justifie : la médiane y triple. Les niveaux se
recouvrent : une route « faible » sur dix dépasse 1 800 véhicules par jour. D'où « à attendre », jamais un chiffre.

**Limite** : ce sont des routes britanniques. Les comptages français n'ont pas pu être lus (data.gouv.fr refuse la lecture
automatique de ces fichiers) ; la correspondance reste à vérifier sur un département français.

## Lot 1 : moteur (osm-route-details 1.21.0, API 1.20) — livré, en service le 2026-12-24

- `segments[].road_class` : la classe OSM d'une route, absente ailleurs ; `enums.road_class` dans les capacités.
- Les segments se coupent aussi sur elle, **après** tout le reste : revêtement, ouvrages, points de rupture et `summary` ne
  changent pas. Une portion de moins de 20 m prend la classe de sa voisine.
- Déploiement sur la pile partagée, donc staging et production ensemble. Fait le 2026-12-24 avec l'accord de Gaby.

## Lot 2 : backend (contrat 22.8.0) — codé

- `WayRange` gagne un neuvième élément, `roadClass`. Le document reste en version 2 : une version antérieure du backend ignore
  ce qui suit les éléments qu'elle connaît, donc déploiement progressif et retour arrière restent sûrs.
- `SurfaceSpanDto.traffic`, nullable, calculé à la lecture en croisant `surfaces` et `ways`. Un champ et non de nouvelles valeurs
  de `TrackSurface` : une app installée lirait celles-ci « Inconnu », alors qu'elle ignore le champ et voit deux portions
  d'asphalte à la suite.
- Un parcours déjà enregistré connaît `minor_road` : il montre tout de suite `CALM` ; une `major_road` reste sans niveau jusqu'au
  rattrapage.
- Une portion de moins de 20 m prend le niveau de sa voisine : traverser une départementale ne fait pas une portion.
- Rattrapage (`RoadClassesBackfill`) : un appel `fast` par trace sur ses points stockés, à la manière de
  `NamedFeaturesBackfill` (éteint par défaut, cadence horaire, verrou). Il n'ajoute que la classe aux voies déjà stockées : ni
  revêtement, ni fichier, ni altitude ne changent, et rien ne part aux compteurs GPS. `roadClasses` dans le document dit
  qu'une trace a été demandée.

## Lot 3 : site — codé

- Carte, profil, infobulle, panneau « Légende » et répartition : les niveaux présents, à la suite, à la place de « Asphalte ».
- Couleurs dans `contracts/map-colors.yaml`, sans erreur au vérificateur (`check-map-colors.mjs`). La première version (cyan,
  gris, violet, rose) ne se lisait pas à côté des chemins et des sentiers : palette « carte routière », choisie par Gaby le
  2026-12-24 parmi quatre. L'asphalte prend le code des cartes routières et d'OpenStreetMap, en trait plein ; tout le reste
  est en bruns et en tiretés, donc le revêtu se reconnaît avant même la couleur.

  | | Faible | Modéré | Soutenu | Dense | Gravier | Terre | Sentier |
  |---|---|---|---|---|---|---|---|
  | Fonds clairs | `#6c7f94` | `#ba8c03` | `#cc5402` | `#ca224a` | `#ab7c4e` | `#7c4510` | `#3e2410` |
  | Fonds sombres | `#edeff1` | `#fee068` | `#fea035` | `#f95874` | `#dab78c` | `#bd8141` | `#936136` |

  Réserve : pour une personne daltonienne, modéré et soutenu restent proches sur les fonds clairs (7,3 pour 8 visés). Les
  libellés doublent toujours la couleur. Le profil n'a pas de tiretés : seule la couleur y distingue les classes.
- Détail d'une montée, sorties et voyages suivent, puisqu'ils partagent `trackSurface.ts`.
- La suggestion du type de parcours (`suggestSurfaceType`) ne change pas.

## Lot 4 : app — codé, reste à voir sur téléphone

- Mêmes niveaux, mêmes couleurs générées, mêmes textes. Une version installée continue d'afficher « Asphalte ».

## Hors de ce chantier

- Le planificateur en cours de tracé : son routeur ne dit que revêtu ou non.
- Le générateur, qui pèse déjà les grandes routes dans son propre coût.
- Un filtre ou un tri des parcours par trafic : à ouvrir si les niveaux tiennent à l'usage.
