# Inverser une trace avec le moteur Pédalons : mesure

Mesure du 21 décembre 2026 pour `WEB-350`. Question : le moteur vélo Pédalons (osm-route-details, `API-217`) sait-il
recaler une trace inversée (sens uniques, ronds-points), ou faut-il `map_match/v1` de Stadia
([essais d'octobre](2026-10-17-stadia-map-matching.md)) ?

## Réponse

- **Avec l'endpoint actuel, non.** `POST /v1/router/route`, appelé entre des points de passage pris sur la trace
  inversée, allonge le parcours et fait des demi-tours, ou quitte la trace.
- **Avec le graphe du moteur, oui**, par un endpoint à écrire : apparier la ligne au graphe sans regarder le sens, puis
  remplacer chaque passage interdit par le plus court chemin légal, au plus près de la trace. Écart de longueur médian de
  +0,3 %, environ 0,1 s de calcul par parcours, aucune requête facturée.
- Stadia n'est donc pas nécessaire. Le repli reste la géométrie inversée avec un avertissement (Q6).

## Données et méthode

Export du réseau de prod (14 novembre 2026), graphe France du 15 novembre 2026. Une trace distincte sur quatre, tirée par
hachage : 847 traces entières, 52 237 km (médiane 53 km). Tout est local et hors ligne ; seuls des agrégats sont écrits
ici. Une sonde jetable a servi, rien n'est ajouté au moteur.

La chaîne essayée, de bout en bout, ne reçoit que la ligne, simplifiée à 5 m :

1. Appariement de type Viterbi, un point tous les 20 m, arêtes à 15 m au plus, sens ignorés.
2. Morceaux disjoints reliés par le plus court chemin légal, s'il ne dépasse pas 1,5 × le vol d'oiseau + 300 m.
3. Chaque suite d'arêtes à contresens remplacée par le plus court chemin légal, où une arête hors de la trace coûte
   trois fois sa longueur. Quatre passes, de 30 à 600 m de marge : un détour long n'est accepté qu'à la dernière.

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

| 847 traces, 52 237 km | Témoin (sens d'origine) | **Inversées** | Inversées, bruit GPS de 5 m |
|---|---|---|---|
| Longueur, total | +0,36 % | **+0,51 %** | +0,88 % |
| Longueur par trace, médiane / p90 / p99 | +0,1 / +1,4 / +4,6 % | **+0,3 / +2,1 / +4,8 %** | +0,7 / +2,6 / +5,8 % |
| Longueur encore à contresens | 0,014 % | **0,129 %** | 0,122 % |
| Trace à plus de 50 m du résultat | 0,19 % | **1,13 %** | 0,98 % |
| Trace à plus de 500 m du résultat | 0,001 % | **0,10 %** | 0,05 % |
| Traces avec au moins un raccord en ligne droite | 35,3 % | **35,5 %** | 36,6 % |
| Demi-tours, total | 1 221 | **1 007** | 1 979 |
| Calcul par trace, médiane / p99 | 89 / 189 ms | **100 / 240 ms** | 128 / 345 ms |

- L'appariement seul, vérifié sur des suites d'arêtes connues (60 traces, 1 250 km) : 99,6 % de la longueur retrouvée
  depuis une ligne simplifiée à 5 m, 97,8 % avec un bruit de 5 m.
- Inverser n'ajoute ni demi-tour ni raccord : le témoin en a autant.
- À titre de comparaison, Stadia donnait +0,1 à +2,6 % sur 4 traces, avec 1 ou 2 requêtes par geste.

## Ce qui reste imparfait

- **Un tiers des traces garde un raccord en ligne droite** (560 au total, 0,25 % de la longueur, 230 m en moyenne), dans
  les deux sens. La cause n'a pas été classée ; l'hypothèse est une voie absente du graphe vélo. À garder tel
  quel et à montrer, pas à inventer.
- **40 % des traces inversées passent quelque part à plus de 200 m de l'original**, 10 % à plus de 500 m (témoin : 16 % et
  2 %). Ces détours sont légaux d'après OSM, mais doivent être signalés, comme prévu en octobre.
- **0,13 % reste à contresens** : aucun chemin légal trouvé, souvent au bout de la trace. À compter dans l'avertissement.
- Le graphe ignore les restrictions de virage et les barrières (`API-294`) : « légal » veut dire « sens de circulation ».

## Limites de la mesure

- France seulement ; VTT à peine représenté.
- Les lignes de l'export sont déjà posées sur le réseau. Le bruit ajouté imite un GPX importé, il ne le remplace pas.
- Aucun résultat n'a été regardé sur une carte, et Stadia n'a pas été rejoué sur ces traces.
- Les seuils (15 m, facteur 3, 30 à 600 m) sont réglés sur l'échantillon même qui les mesure.

## Proposition (rien n'est validé)

1. **osm-route-details** : `POST /v1/router/match`, qui prend une polyligne et un type de parcours, avec une capacité
   annoncée. L'index spatial existe (`CellIndex` d'`ord-graph-match`). L'appariement existant (`match_geometry`) ne
   convient pas : il écarte une ligne à plus de 3 m du réseau, or le planificateur simplifie. La réponse porte la ligne
   et les étendues à signaler : raccords, contresens restants, détours.
2. **Backend** : `POST /api/router/match`, sans Stadia ; moteur indisponible ou hors couverture → repli du client.
3. **Client** : la branche `feat/web-100-b2b1-inverser` (15 décembre 2026, jamais fusionnée) a déjà « Inverser le sens » et
   « Aller-retour » par la géométrie, avec leurs tests. Il reste à y mettre la ligne recalée et à réserver
   l'avertissement au repli et aux étendues signalées.
