# Inverser une trace avec le moteur Pédalons : mesure

Mesure du 21 décembre 2026 pour `WEB-350`, corrigée le même jour après examen des tracés dessinés. Question : le moteur vélo Pédalons (osm-route-details, `API-217`) sait-il
recaler une trace inversée (sens uniques, ronds-points), ou faut-il `map_match/v1` de Stadia
([essais d'octobre](2026-10-17-stadia-map-matching.md)) ?

> **Livré** le 21 décembre 2026 (`API-317`, osm-route-details 1.20.0). Le code définitif fait un peu mieux que la sonde décrite
> ici : 0,5 % des traces inversées à plus de 500 m de l'original au lieu de 1,5 %. Ses chiffres sont dans `ord-match-lot1.md` §7 de ce
> dépôt ; la proposition en fin de page est réalisée, « à pied » compris.

## Réponse

- **Avec l'endpoint actuel, non.** `POST /v1/router/route`, appelé entre des points de passage pris sur la trace
  inversée, allonge le parcours et fait des demi-tours, ou quitte la trace.
- **Avec le graphe du moteur, oui**, par un endpoint à écrire : apparier la ligne au graphe sans regarder le sens, puis
  remplacer chaque passage interdit par le plus court chemin légal, au plus près de la trace. Écart de longueur médian de
  +0,3 %, environ 0,1 s de calcul par parcours, aucune requête facturée.
- Stadia n'est donc pas nécessaire. Le repli reste la géométrie inversée avec un avertissement (Q6).

## Données et méthode

Export du réseau de prod (14 novembre 2026), graphe France du 15 novembre 2026. Une trace distincte sur quatre, tirée par
hachage : 847 traces entières, 52 237 km (médiane 53 km), pour le réglage. **Un second quart, disjoint, pour la
validation** : 807 traces, 49 909 km. Tout est local et hors ligne ; seuls des agrégats sont écrits
ici. Une sonde jetable a servi, rien n'est ajouté au moteur.

La chaîne essayée, de bout en bout, ne reçoit que la ligne, simplifiée à 5 m :

1. Appariement de type Viterbi, un point tous les 20 m, arêtes à 15 m au plus, sens ignorés.
2. Morceaux disjoints reliés par le plus court chemin légal, s'il ne dépasse pas 1,5 × le vol d'oiseau + 300 m.
3. Chaque suite d'arêtes à contresens remplacée par le chemin légal le moins coûteux. Une arête de la trace coûte sa
   longueur ; une autre, 1,2 fois si elle reste à moins de 40 m de la trace, 5 fois sinon. Quatre passes, de 30 à 600 m de
   marge : un détour long n'est accepté qu'à la dernière.
4. Une voie absente de la vue vélo du moteur (trottoir, place) reste possible à trois fois son coût, jamais si
   l'accès y est interdit ou privé.

**Témoin** : la même chaîne sur les mêmes traces dans leur sens d'origine. Ce qui y apparaît ne vient pas de l'inversion.

## L'ampleur du problème

Sur les portions appariées, inverser met à contresens **8,7 % de la longueur en route** (6,4 passages pour 10 km) et
4,1 % en gravel. Presque aucune trace n'y échappe (0,5 % en route). La plupart des passages sont petits : pour 85 %, le
chemin de remplacement reste à moins de 50 m de la trace (rond-point pris dans l'autre sens, autre chaussée). 6 %
s'en écartent de plus de 150 m.

La géométrie inversée seule est donc fausse à presque chaque rond-point ; un avertissement ne suffit pas comme solution
définitive.

## L'endpoint actuel, de point en point

48 traces de route, 1 092 km, points de passage posés sur les carrefours de la trace (cas favorable) :

| Un point tous les | Longueur | Trace légale reprise | Demi-tours | Appels par 50 km |
|---|---|---|---|---|
| 500 m | +8,7 % | 98 % | 2,1 / 10 km | 100 |
| 1 km | +6,3 % | 96 % | 1,2 / 10 km | 50 |
| 2 km | +3,1 % | 92 % | 0,65 / 10 km | 25 |

Même défaut que Stadia en octobre : un point posé sur une chaussée à sens unique oblige à un détour pour le visiter.
Espacer les points réduit les détours mais fait perdre la trace.

## La chaîne sur le graphe

Sur l'échantillon de validation :

| 807 traces, 49 909 km | Témoin (sens d'origine) | **Inversées** |
|---|---|---|
| Longueur, total | +0,36 % | **+0,42 %** |
| Longueur par trace, médiane / p90 / p99 | +0,1 / +1,5 / +3,5 % | **+0,3 / +1,4 / +3,8 %** |
| Longueur encore à contresens | 0,006 % | **0,043 %** |
| Trace à plus de 50 m du résultat | 0,17 % | **0,53 %** |
| Traces avec un écart de plus de 200 m | 13,0 % | **20,9 %** |
| Traces avec un écart de plus de 500 m | 1,5 % | **1,5 %** |
| Traces avec au moins un raccord en ligne droite | 24,2 % | **24,0 %** |
| Demi-tours, total | 1 267 | **1 091** |
| Calcul par trace, médiane / p99 | 84 / 235 ms | **94 / 253 ms** |

- L'appariement seul, vérifié sur des suites d'arêtes connues (60 traces, 1 250 km) : 99,6 % de la longueur retrouvée
  depuis une ligne simplifiée à 5 m, 97,8 % avec un bruit de 5 m.
- Inverser n'ajoute ni demi-tour, ni raccord, ni écart de plus de 500 m : le témoin en a autant.
- À titre de comparaison, Stadia donnait +0,1 à +2,6 % sur 4 traces, avec 1 ou 2 requêtes par geste.

## Ce que les dessins ont corrigé

La première version donnait le même coût (× 3) à toute rue hors de la trace et refusait les voies hors de la vue vélo. Ses
moyennes étaient bonnes, mais 24 détours dessinés sur le graphe ont montré deux défauts :

- **Longues voies à chaussées séparées** : le résultat partait sur une autre route, à 1 km, plus courte, au lieu de prendre
  la chaussée d'en face. D'où le coût selon la distance. Traces à plus de 500 m : de 10,8 à 1,5 % sur la validation.
- **Raccords en ligne droite** : dans 431 cas sur 560, le bout d'un morceau touchait une voie hors de la vue, d'où la sonde
  ne pouvait pas repartir. Traces concernées : de 32,8 à 24,0 %. Ouvrir aussi les voies d'accès interdit ferait 10,9 % ;
  c'est refusé.

## Ce qui reste imparfait

- **Un quart des traces garde un raccord en ligne droite**, dans les deux sens. Sur l'échantillon de réglage, dans 165 cas sur
  287, la ligne d'origine était déjà un segment droit à cet endroit, sans voie OSM à 15 m : le raccord lui est fidèle. Les
  autres tiennent surtout à des voies d'accès interdit.
- **Petits contresens, longs détours** : 17 traces sur 847 font plus de 300 m en plus pour éviter moins de 200 m interdits,
  jusqu'à 1,1 km pour 36 m (aller au rond-point suivant et revenir). C'est légal, mais on y mettrait pied à terre. À décider :
  garder le détour, ou garder le passage et le signaler « à pied ».
- **0,04 % reste à contresens**, à compter dans l'avertissement.
- Le graphe ignore les restrictions de virage et les barrières (`API-294`) : « légal » veut dire « sens de circulation ».

## Limites de la mesure

- France seulement ; VTT à peine représenté.
- Les lignes de l'export sont déjà posées sur le réseau. Le bruit ajouté imite un GPX importé, il ne le remplace pas.
- 24 détours de la version finale ont été regardés, dont les 12 pires, dessinés sur le graphe et non sur le terrain.
- Stadia n'a pas été rejoué sur ces traces. Les essais avec bruit GPS datent de la première version.

## Proposition (rien n'est validé)

1. **osm-route-details** : `POST /v1/router/match`, qui prend une polyligne et un type de parcours, avec une capacité
   annoncée. L'index spatial existe (`CellIndex` d'`ord-graph-match`). L'appariement existant (`match_geometry`) ne
   convient pas : il écarte une ligne à plus de 3 m du réseau, or le planificateur simplifie. La réponse porte la ligne
   et les étendues à signaler : raccords, contresens restants, détours.
2. **Backend** : `POST /api/router/match`, sans Stadia ; moteur indisponible ou hors couverture → repli du client.
3. **Client** : la branche `feat/web-100-b2b1-inverser` (15 décembre 2026, jamais fusionnée) a déjà « Inverser le sens » et
   « Aller-retour » par la géométrie, avec leurs tests. Il reste à y mettre la ligne recalée et à réserver
   l'avertissement au repli et aux étendues signalées.
