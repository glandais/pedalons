# Le trafic à attendre sur l'asphalte

Plan du 23 décembre 2026. Quatre niveaux, `secondary` et `primary` séparées : demande de Gaby du même jour. Lots 1 et 2 codés. Ledger `OPS-103` (moteur), `API-337` (backend), `WEB-403` (site), `MOB-305` (app).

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
- **À contrôler avant le lot 3** : comparer les niveaux aux comptages d'un ou deux départements. La correspondance
  ci-dessus est un choix raisonné, pas encore une mesure.

## Lot 1 : moteur (osm-route-details 1.21.0, API 1.20) — codé

- `segments[].road_class` : la classe OSM d'une route, absente ailleurs ; `enums.road_class` dans les capacités.
- Les segments se coupent aussi sur elle, **après** tout le reste : revêtement, ouvrages, points de rupture et `summary` ne
  changent pas. Une portion de moins de 20 m prend la classe de sa voisine.
- Déploiement sur la pile partagée, donc staging et production ensemble. **Point d'arrêt : accord avant.**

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

## Lot 3 : site

- Carte, profil, infobulle, panneau « Légende » et répartition : les niveaux présents, à la suite, à la place de « Asphalte ».
- Couleurs essayées dans `contracts/map-colors.yaml` au vérificateur (`check-map-colors.mjs`), daltonisme compris : aucun
  conflit entre les classes ; un avertissement de plus, le violet étant proche des pistes cyclables du fond IGN :

  | | Faible | Modéré | Soutenu | Dense |
  |---|---|---|---|---|
  | Fonds clairs | `cyan.7` | `gray.9` (l'asphalte actuel) | `violet.6` | `pink.6` |
  | Fonds sombres | `cyan.6` | `gray.2` (l'asphalte actuel) | `violet.4` | `pink.5` |

  Réserve : ce rose est aussi celui de la montée ouverte (`climbSelected`), qui est un liseré plus large ; à voir à l'écran.
- Détail d'une montée, sorties et voyages suivent, puisqu'ils partagent `trackSurface.ts`.
- La suggestion du type de parcours (`suggestSurfaceType`) ne change pas.

## Lot 4 : app

- Mêmes niveaux, mêmes couleurs générées, mêmes textes. Une version installée continue d'afficher « Asphalte ».

## Hors de ce chantier

- Le planificateur en cours de tracé : son routeur ne dit que revêtu ou non.
- Le générateur, qui pèse déjà les grandes routes dans son propre coût.
- Un filtre ou un tri des parcours par trafic : à ouvrir si les niveaux tiennent à l'usage.
