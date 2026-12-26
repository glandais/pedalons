# Nom des montées près d'un point d'eau ou d'un danger : les trois options

*Étude du 26 décembre 2026 pour la décision `API-335`. L'option 2 est codée dans une PR en brouillon,
comme proposition.*

## Recommandation

**Option 2.** C'est la seule qui corrige le cas constaté (« Eau » sans col connu d'OpenStreetMap), et elle suit la règle d'`API-281` :
« Un nom faux est pire que pas de nom ». Elle garde les cols importés sans type. Son prix : un vrai nom de col porté par un point
« Regroupement » ou « Danger » est perdu quand OpenStreetMap ne connaît pas ce col (cas 7 et 9).

## Les options

1. **Garder la règle** : un point « Col, sommet » à moins de 300 m du sommet, sinon le point nommé le plus proche, quel que soit son type.
2. **Écarter les types qui ne sont pas des lieux** : eau, ravitaillement, toilettes, danger, magasin, regroupement, séparation. Un point
   sans type (`INFO`) nomme toujours.
3. **Comme 2, mais seulement quand OpenStreetMap nomme la montée** ; sinon, comme 1.

## Résultats

Noms obtenus en exécutant `ClimbNaming` sur une trace synthétique. L'option 2 est le code de la branche ; l'option 1 est simulée en
passant les types écartés comme `INFO`, l'option 3 en choisissant 1 ou 2 selon qu'OpenStreetMap nomme ou non la montée.
« — » : pas de nom, les clients affichent « Montée N ». Sauf mention contraire, le point est à 50 m du sommet.

| # | Points près du sommet | OSM | Option 1 | Option 2 | Option 3 |
|---|---|---|---|---|---|
| 1 | « Eau » (eau) | rien | Eau | — | Eau |
| 2 | « Eau » (eau) | Col du Galibier | Eau | Col du Galibier | Col du Galibier |
| 3 | « Col de la Croix de Fer » importé sans type | rien | Col de la Croix de Fer | Col de la Croix de Fer | Col de la Croix de Fer |
| 4 | « Col de la Croix de Fer » importé sans type | Col du Galibier | Col de la Croix de Fer | Col de la Croix de Fer | Col de la Croix de Fer |
| 5 | « Eau » (eau) et, à 200 m, « Col de la Croix de Fer » sans type | rien | Eau | Col de la Croix de Fer | Eau |
| 6 | « Eau » (eau) et, à 200 m, « Mon col » (col, sommet) | rien | Mon col | Mon col | Mon col |
| 7 | « Col de la Croix de Fer » (regroupement, ou `Flag, Blue` importé) | rien | Col de la Croix de Fer | — | Col de la Croix de Fer |
| 8 | le même | Col de la Croix de Fer | Col de la Croix de Fer | Col de la Croix de Fer (source OSM) | Col de la Croix de Fer (source OSM) |
| 9 | « Côte de Domancy » importé `steep_incline` (danger) | rien | Côte de Domancy | — | Côte de Domancy |
| 10 | « Café » (café) | Col du Galibier | Café | Café | Café |

- L'option 1 donne un nom faux dans les cas 1, 2, 5 et 10.
- L'option 3 corrige le cas 2, mais laisse les cas 1 et 5.
- L'option 2 corrige les cas 1, 2 et 5, et perd le nom dans les cas 7 et 9.
- Aucune ne corrige le cas 10.

La fréquence de ces cas sur les parcours réels n'a pas été mesurée.

## À trancher

1. L'option.
2. **Café, point de vue, départ réel** : la fiche n'en parle pas, ils nomment donc encore une montée. Les écarter tient en une ligne de
   `ClimbNaming.canNameAClimb`.
3. **Regroupement** : l'écarter comme la fiche le propose, ou le garder, parce qu'un regroupement se donne souvent à un col (cas 7) ?
   Le garder ferait aussi d'un point « Regroupement » le nom d'une montée.

## Si l'option 2 est retenue

- Lancer les tests avant de fusionner : `mvn test -Dtest='ClimbNamingTest,RouteClimbNamesTest'`. Ils sont compilés, mais pas exécutés.
- Réécrire la description de `ClimbDto.name`, augmenter `pedalons.api.version`, régénérer le contrat et les clients (skill
  `contract-first-api`).
- Préciser « Trouver un parcours » dans l'aide, en français et en anglais (`find-route.fr.md`, `find-route.en.md`).
- Nuancer dans `API-281` la décision « Le waypoint de l'auteur gagne toujours ».
- Clore `API-335`.

Aucune migration : le nom est choisi à chaque lecture. Si l'option 1 est retenue, il suffit d'abandonner la branche et de passer la
fiche en `out`.
