# Fréquentation par arête OSM : mesure sur des données synthétiques (17 décembre 2026, `API-209`)

**Le compte direct décrit par la fiche est trop lent, et rien n'a été codé.** Pour la plus grosse équipe, il prend
450 à 980 ms du zoom 5 au zoom 11, contre 130 à 230 ms pour la tuile ordinaire ; le seuil était de 200 ms. C'est le nombre
de lignes à regrouper qui coûte (1,2 à 1,8 million à bas zoom), pas la géométrie ni le poids.

**Une variante s'en approche de très près** : des arêtes grossières jusqu'au zoom 10, et une ligne par parcours au lieu
d'une par trace. Sur la carte d'une équipe, elle ne dépasse le seuil que deux fois, de moins de 5 %. Sur la carte de toutes
les équipes, elle le dépasse de 4 à 35 % à quatre endroits. Elle change le modèle de données : c'est à décider.

**La part des traces non recalées n'est pas connue.** Des données synthétiques ne peuvent pas la donner. La requête à
lancer sur une copie de la base est prête ([plus bas](#sur-une-copie-de-la-vraie-base)), et elle passe avant le reste : si
beaucoup de parcours disparaissent de ce mode, la vitesse n'importe plus.

## Conditions

- PostgreSQL 18.6 et PostGIS 3.6.4, Apple M1, 8 Go. `shared_buffers` 128 Mo et `work_mem` 4 Mo comme en production, le
  reste par défaut. Les 131 migrations du dépôt, donc les vrais index.
- Six exécutions par requête, la première écartée, **médiane des cinq autres**. Temps de la base seule, une requête à la
  fois. Une seconde passe des requêtes principales redonne presque toujours les mêmes temps à 10 % près ;
  principale exception, A au zoom 7 toutes équipes confondues : 115 puis 255 ms.
- La machine n'était pas au repos (charge d'environ 4) et n'est pas le serveur : les écarts entre requêtes comptent plus
  que les valeurs.
- Requêtes **transcrites à la main du HQL**, vues par un membre. La moitié des parcours sont publics (hypothèse).
- La tuile mesurée est la plus chargée de chaque zoom.

| | Production, 14 novembre 2026 | Banc |
|---|---|---|
| Grande équipe : traces | 2 726 | 2 726 |
| Observations d'arêtes | 1 967 881 | 1,98 million |
| Réseau | 14 979 km | 15 629 km |
| Arêtes distinctes | inconnu (69 458 après contraction) | **76 000** ou **188 000** |
| Équipe moyenne : traces, réseau | 446, 2 865 km | 446, 3 059 km |
| Toute la base | | 6 078 traces, 4,3 millions de lignes |

Le nombre d'arêtes distinctes étant inconnu, tout est mesuré aux deux bornes. Le réseau est une grille irrégulière, les
parcours des boucles partant de quelques points communs et préférant certains axes.

**Seuil, fixé avant la mesure** : 200 ms, ou le temps de la tuile ordinaire si elle est plus lente ; 500 ko compressés ; à
tous les zooms de 5 à 14.

## Les requêtes

| Nom | Ce que c'est |
|---|---|
| Ordinaire | La tuile actuelle, en référence |
| Direct | La fiche : `count(distinct parcours)` par arête |
| Direct, sans test du tracé | Le même, sans `st_intersects` sur la trace entière, que le test sur l'arête rend inutile |
| B | Une ligne par parcours : `count(*)`, et `gpx_tracks` n'est plus lue |
| C | Les identifiants dans un tableau par trace |
| A | Des arêtes grossières par zoom : le segment entre deux cellules de 4 pixels d'écran (6 au zoom 11) |
| A+B | Les deux, cellules de 6 pixels (8 aux zooms 11 et 12) |

## Résultats

Millisecondes ; **en gras, au-delà du seuil**.

**188 000 arêtes, carte de la grande équipe**

| Zoom | Ordinaire | Direct | Sans test du tracé | B | C | A | A+B |
|---|---|---|---|---|---|---|---|
| 5 | 177 | **942** | **624** | **485** | **927** | 101 | 76 |
| 6 | 170 | **912** | **639** | **491** | **931** | 100 | 75 |
| 7 | 179 | **895** | **602** | **457** | **877** | 176 | 127 |
| 8 | 204 | **786** | **529** | **400** | **750** | 114 | 112 |
| 9 | 219 | **725** | **512** | **388** | **734** | 173 | 149 |
| 10 | 138 | **507** | **439** | **343** | **2348** | **248** | **207** |
| 11 | 230 | **445** | 178 | 143 | **363** | 206 | 217 |
| 12 | 186 | **262** | 96 | 71 | **202** | – | **229** |
| 13 | 161 | 190 | 110 | 36 | 118 | – | – |
| 14 | 116 | 141 | 35 | 13 | 69 | – | – |

**76 000 arêtes, carte de la grande équipe**

| Zoom | Ordinaire | Direct | Sans test du tracé | B | C | A | A+B |
|---|---|---|---|---|---|---|---|
| 5 | 167 | **848** | **534** | **373** | **811** | 88 | 67 |
| 6 | 166 | **804** | **527** | **362** | **798** | 87 | 66 |
| 7 | 173 | **799** | **510** | **359** | **774** | 156 | 114 |
| 8 | 190 | **958** | **494** | **336** | **740** | 91 | 72 |
| 9 | 199 | **984** | **486** | **332** | **733** | 137 | 110 |
| 10 | 131 | **680** | **463** | **228** | **2284** | 183 | 153 |
| 11 | 226 | **605** | **286** | 163 | **568** | 162 | 163 |
| 12 | 190 | **317** | **242** | **208** | **274** | – | 185 |
| 13 | 156 | **277** | **380** | 123 | 185 | – | – |
| 14 | 152 | 190 | 134 | 44 | 125 | – | – |

**Carte de toutes les équipes** (188 000 / 76 000 arêtes)

| Zoom | Ordinaire | Direct | B | A | A+B |
|---|---|---|---|---|---|
| 5 | 125 / 121 | **960** / **753** | **811** / **558** | 138 / 123 | 146 / 120 |
| 6 | 125 / 123 | **908** / **750** | **779** / **544** | 138 / 122 | 146 / 120 |
| 7 | 132 / 128 | **865** / **730** | **725** / **530** | 115 / 85 | **207** / 86 |
| 8 | 155 / 134 | **693** / **773** | **540** / **456** | 132 / 109 | 121 / 91 |
| 9 | 148 / 138 | **628** / **788** | **519** / **449** | **217** / 168 | 181 / 139 |
| 10 | 157 / 149 | **684** / **974** | **427** / **451** | **319** / **228** | **266** / 174 |
| 11 | 273 / 260 | **333** / **331** | 177 / **349** | **283** / 210 | **300** / 227 |
| 12 | 212 / 218 | 196 / **370** | 101 / **280** | – | **646** / **278** |
| 13 | 176 / 179 | **225** / **208** | 71 / 164 | – | – |
| 14 | 126 / 171 | 170 / **288** | 39 / 76 | – | – |

**Équipe moyenne (446 traces).** Le direct échoue aussi : 365 à 521 ms du zoom 5 au 9 avec beaucoup d'arêtes, environ
375 ms aux zooms 6 à 8 avec peu. B, A et A+B passent partout.

### Ce que les chiffres disent

- **Le poids ne pose pas de problème** : 461 ko compressés au pire pour le direct, 54 pour les arêtes grossières. La tuile
  ordinaire, elle, dépasse déjà 500 ko (jusqu'à 1,6 Mo toutes équipes confondues, au zoom 10).
- **Se limiter aux 10 000 arêtes les plus fréquentées n'aide pas** : le tri vient après le regroupement, qui est le coût.
  Stocker la géométrie en 3857 ne change rien non plus.
- **À bas zoom, le direct ne dessine presque plus rien** si les arêtes sont courtes : au zoom 5, 129 sur 106 345, les
  autres étant plus petites qu'un pixel de tuile. Même instantané, il faudrait autre chose.
- **Les réglages de PostgreSQL n'y changent rien** : avec `work_mem` à 64 Mo, le direct sans test du tracé
  reste entre 407 et 669 ms aux zooms essayés de 5 à 10. Ces temps utilisent deux processus parallèles ; sans eux, ils montent de moitié à plus du double. Plusieurs
  personnes sur la carte auraient donc pire que ces tableaux.
- Les comptes sont bons : deux requêtes écrites différemment rendent les mêmes valeurs, arête par arête (zooms 8 et 11,
  aux deux bornes).

## Les variantes, et leur coût

Tailles pour toute la base du banc (188 000 arêtes), index compris.

| | Tables | Verdict | Ce que ça coûte |
|---|---|---|---|
| Direct | 436 Mo + 80 Mo d'arêtes | Échoue aux zooms 5 à 11 partout où l'équipe est grosse | Le modèle de SPEC.md |
| A | + 684 Mo + 90 Mo | Passe, sauf zooms 9 à 11 par endroits ; rien au-delà du zoom 11 | Une table par niveau, remplie en même temps |
| B | 436 Mo + 80 Mo | Échoue aux zooms 5 à 10, passe presque partout ensuite | L'ancien tracé ne s'efface plus tout seul par cascade |
| C | 39 Mo + 80 Mo | Le plus compact, mais échoue jusqu'au zoom 12 | Il faut déplier chaque trace entière, même au zoom 14 |
| **A jusqu'au zoom 10, B ensuite** | ~ 700 Mo + ~ 110 Mo (estimé) | **Six dépassements sur quarante** | Les coûts de A et de B |

Les six dépassements de la dernière ligne :

| Carte | Arêtes | Zoom | Temps | Permis |
|---|---|---|---|---|
| Équipe | 188 000 | 10 | 207 | 200 |
| Équipe | 76 000 | 12 | 208 | 200 |
| Toutes | 188 000 | 7 | 207 | 200 |
| Toutes | 188 000 | 10 | 266 | 200 |
| Toutes | 76 000 | 11 | 349 | 260 |
| Toutes | 76 000 | 12 | 280 | 218 |

**Indexer une trace** coûte environ 13 ms en médiane, 30 ms au 95ᵉ centile (document lu, identifiants, géométrie, deux
tables) : de l'ordre de deux minutes pour 6 078 traces. Ce n'est pas un obstacle. Les niveaux grossiers ne sont pas comptés.

**L'aspect des arêtes grossières.** Reliées au centre des cellules, elles dessinent un escalier visible. Reliées à la
moyenne des carrefours de la cellule, elles redonnent des routes plausibles, avec autant de lignes. C'est vu sur une image
du banc (`draw.py`) ; les temps ci-dessus sont ceux des centres. Deux routes proches de moins de 6 pixels s'y confondent.

## Recommandation

1. **Lancer d'abord la requête ci-dessous** sur une copie de la base : part perdue, puis nombre réel d'arêtes.
2. Si la part perdue est acceptable, retenir **A jusqu'au zoom 10 et B ensuite**, d'abord **sur la carte d'une équipe
   seulement** : c'est là que le seuil est tenu à 5 % près. La carte de toutes les équipes peut attendre.
3. Sinon, en rester à la carte de chaleur (`API-216`), qui répond à une question voisine sans ces tables.

À régler avant de coder A+B : avec une ligne par parcours, remplacer un tracé doit effacer ses anciennes lignes
explicitement ; le point d'une cellule doit être fixé une fois, et pas d'après un seul parcours privé.

## Sur une copie de la vraie base

Lecture seule ; elle donne l'état des documents, les kilomètres perdus, les raisons, puis les observations et arêtes
distinctes des cinq plus grosses équipes :

```bash
psql -d COPIE -f tools/edge-frequency-bench/real-share.sql
```

Elle a tourné sur 151 documents synthétiques, pas sur de vrais. Le banc se rejoue avec le
[README de l'outil](../../tools/edge-frequency-bench/README.md).
