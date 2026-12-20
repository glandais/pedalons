# Tuile de chaleur : le poids réécrit, mesure avant/après (20 décembre 2026, `API-216`)

Suite de la [mesure du 16 décembre](2026-12-16-mesure-tuile-chaleur.md), qui proposait de calculer le poids une seule
fois par requête. C'est fait (`RouteRideCount`, `RouteRepository.heatTile`), **avec les mêmes comptes**, et mesuré ici
par le vrai HQL des deux formes.

**Le gain est là, à une condition trouvée en mesurant.** À la taille de la plus grosse équipe, la tuile de chaleur
passe de 665-790 ms à 170-240 ms en régime établi, et ne dépend presque plus du nombre de voyages (170 ms sans voyage,
203 ms avec 150, contre 399 et 1 077 ms avant). À cinq fois cette taille : 0,8 à 1,2 s contre 8 à 9,7 s.

**La condition : la requête doit être planifiée avec ses vraies valeurs.** Laissée au plan générique de PostgreSQL,
la nouvelle forme était *plus lente* que l'ancienne (842 ms contre 651). `heatTile` pose donc
`set local plan_cache_mode = force_custom_plan` dans sa transaction. Détail plus bas : c'est le constat le plus utile
de cette note, et il touche aussi la tuile ordinaire (ledger `API-309`).

**Les millisecondes ne se comparent pas à celles du 16** : autre machine, autre image PostgreSQL, temps pris dans la
JVM. Seuls les rapports avant/après, mesurés ici dans les mêmes conditions, comptent. **Sur une copie de la vraie base,
le gain est bien plus petit** : voir « Sur une copie de la base de prod ».

## Conditions

- `HeatTileBench` (sources de test du backend, hors suite ordinaire), sur le conteneur PostgreSQL des tests : image du
  `docker-compose.yml`, PostgreSQL 18.1 et PostGIS 3.6.1 (Alpine/musl), `shared_buffers` 128 Mo, `work_mem` 4 Mo, `jit`
  activé — les réglages par défaut, qui sont aussi ceux de la production. Données sur `tmpfs`, `fsync` coupé (sans
  effet sur une lecture).
- Portable AMD Ryzen 7 4800H, 16 fils, 30 Go ; d'autres programmes tournaient. **Le bruit est visible** : la tuile
  ordinaire, que rien n'a changé, varie de 411 à 998 ms d'une ligne à l'autre du balayage.
- Schéma monté par **Flyway** (les 136 migrations, donc les vrais index), pas par Hibernate comme dans les tests.
- **HQL réel des deux côtés** : « avant » est l'ancienne expression recopiée mot pour mot (`LegacyRouteRideCount`) dans
  l'ancien corps de `heatTile` ; « après » est `RouteRepository.heatTile` tel que livré. Lu par un membre ordinaire.
- Temps pris **autour de l'appel, dans la JVM** : base, pilote JDBC et Hibernate compris, hors HTTP.
- Par mesure, sur une même connexion : 6 exécutions dont la première écartée (« premières », le protocole du 16), 8
  ignorées, puis 6 (« établi »). Médianes, en ms. Les trois formes ne sont pas entrelacées.
- Avant tout chronométrage, à chaque volume : les deux tuiles sont décodées et doivent porter les mêmes `rides` pour
  les mêmes parcours, et les deux formes sont comparées parcours par parcours hors tuile.

Écarts avec le protocole du 16 : pas d'`EXPLAIN ANALYZE` (temps de bout en bout, pas temps de la base seule) ; un
« régime établi » en plus ; un générateur de données réécrit (celui du 16 n'est pas dans le dépôt).

| | « prod » | « ×5 » |
|---|---|---|
| Équipe mesurée | 2 696 parcours, 557 sorties, 1 700 groupes | 13 480 parcours, 2 785 sorties, 8 370 groupes |
| Voyages (**hypothèse**) | 60 de 4 étapes (balayage : 0, 10, 60, 150) | 300 de 4 étapes |
| Traces | 684 points et 70 km en moyenne | 684 points et 70 km |
| Toute la base | 6 079 pistes | 30 391 pistes |
| Parcours roulés au moins une fois | 1 149 (1 845 passages, 39 au plus) | 5 834 (9 092 passages, 84 au plus) |

Comme le 16, des boucles sinueuses partant toutes du même point, les favoris roulés bien plus souvent : **cas
défavorable**, toute tuile qui contient ce point contient tous les parcours. Un voyage sur deux a un parcours propre, que
sa première étape reprend (le cas « parcours du voyage et d'une étape »). Une sortie ou un voyage sur vingt est à venir.

## Résultats

« prod », 60 voyages :

| Zoom | Ordinaire, premières | Avant, premières | Après, premières | Ordinaire, établi | Avant, établi | Après, établi |
|---|---|---|---|---|---|---|
| 6 | 640 | 831 | **211** | 622 | 788 | **174** |
| 7 | 568 | 654 | **262** | 599 | 690 | **236** |
| 8 | 654 | 675 | **182** | 628 | 665 | **182** |
| 11 | 661 | 718 | **214** | 661 | 728 | **213** |

« prod », zoom 8, en ne changeant que le nombre de voyages :

| Voyages de l'équipe | 0 | 10 | 60 | 150 |
|---|---|---|---|---|
| Ordinaire, premières exécutions | 602 | 602 | 583 | 411 |
| Chaleur avant, premières exécutions | 407 | 450 | 645 | 1 941 |
| Chaleur après, premières exécutions | **168** | **200** | **195** | **206** |
| Ordinaire, régime établi | 998 | 803 | 571 | 537 |
| Chaleur avant, régime établi | 399 | 519 | 739 | 1 077 |
| Chaleur après, régime établi | **170** | **199** | **212** | **203** |

« ×5 », 300 voyages :

| Zoom | Ordinaire, premières | Avant, premières | Après, premières | Ordinaire, établi | Avant, établi | Après, établi |
|---|---|---|---|---|---|---|
| 6 | 2 635 | 8 090 | **822** | 3 085 | 7 987 | **821** |
| 7 | 2 594 | 8 037 | **838** | 2 592 | 7 993 | **1 086** |
| 8 | 2 718 | 9 495 | **1 391** | 2 698 | 9 683 | **897** |
| 11 | 3 270 | 8 533 | **1 033** | 3 251 | 8 562 | **1 206** |

Ce qu'on peut en dire, et pas plus :

1. **« Après » est sous « avant » partout**, d'un facteur 2,5 à 4,5 en « prod » à 60 voyages, 5 à 9 à 150 voyages, 7 à 11 en
   « ×5 ».
2. **« Après » est presque plat de 0 à 150 voyages** (168 à 212 ms) : le coût parcours × voyages a disparu. « Avant »
   y passe de 400 à 1 077 ms, et à 1 941 ms aux premières exécutions (JIT, voir plus bas).
3. **La tuile de chaleur est maintenant plus rapide que la tuile ordinaire**, ce qui est normal : elle ne dessine que
   les parcours roulés (1 149 sur 2 696). Ce qui reste est de la géométrie ; le calcul des poids lui-même prend
   environ 37 ms dans le plan relevé.
4. **Les ~200 ms visés par la fiche sont tenus de justesse en « prod » sur cette machine**, dans le cas défavorable.
   Sur le M1 du 16, la tuile ordinaire allait trois à cinq fois plus vite qu'ici ; la marge y serait sans doute large,
   mais rien ici ne le prouve.
5. Sans voyage, l'ancienne requête coûtait déjà 400 ms ici, contre 170 : l'évaluation en double du poids (dans le
   `where` puis dans le `select`) comptait aussi.

## Le piège : le plan générique

Premier passage du banc, avant correction : « après » à **814 ms** en « prod » au zoom 8, contre 653 « avant ». Les
plans, relevés par `auto_explain`, expliquent tout.

- Le pilote JDBC prépare une requête côté serveur à partir de sa cinquième exécution sur une connexion. PostgreSQL
  planifie alors cinq fois avec les valeurs, puis adopte un **plan générique** s'il le juge aussi bon. Un backend à
  connexions en pool y arrive en quelques minutes : c'est le régime de la production.
- Sans connaître l'emprise de la tuile, le plan générique estime qu'**une seule trace** la croise. Il part donc de
  l'index spatial, puis joint la table des poids par une boucle imbriquée sans index : chaque trace de la tuile, toutes
  équipes confondues, contre chaque parcours roulé. En « prod » : 6 079 × 1 040, soit **6,3 millions de comparaisons**.
  Mesuré à 842 et 796 ms sur deux lancements. Le produit croît comme traces × parcours roulés ; il n'a pas été
  mesuré en « ×5 ».
- Planifiée avec ses valeurs, la même requête part des parcours de l'équipe, calcule les poids une fois (37 ms) et les
  joint par hachage : 241 ms sous `auto_explain`.
- D'où `set local plan_cache_mode = force_custom_plan` dans `heatTile`, devenue `@Transactional`. `set local` ne
  dépasse pas la transaction ; l'instruction refuse de tourner hors transaction, donc elle ne peut ni fuir sur une
  connexion du pool ni être sautée en silence. Coût : une planification par tuile, incluse dans les chiffres.

Deux autres constats des mêmes plans :

- **Le JIT pénalisait l'ancienne requête.** Son plan « valeurs » dépasse le seuil de coût du JIT : 1 057 ms de
  compilation sur 2 292 ms dans le plan relevé. D'où 1 500 à 1 700 ms aux premières exécutions du mode rapide, et les
  1 941 ms à 150 voyages. La nouvelle requête reste loin sous le seuil (coût estimé 1 894 contre un seuil de 100 000).
- **La tuile ordinaire subit le même passage au plan générique**, sans table de poids pour l'aggraver : 431 à 464 ms
  aux premières exécutions du mode rapide, 537 à 656 ms une fois établie. Elle n'a pas été touchée ; ledger `API-309`.

La note du 16 ne pouvait voir ni l'un ni l'autre : sa requête, jouée dans `psql` avec des valeurs littérales, est
toujours planifiée avec ses valeurs, et le M1 n'avait peut-être pas le JIT.

## Comptes

Identiques entre les deux formes, parcours par parcours :

- 12 cas nommés et un jeu tiré au sort à graine fixe (30 parcours, 70 sorties, 60 voyages, deux équipes) dans
  `RouteRideCountEquivalenceTest`, dont « parcours du voyage et d'une étape », « et de deux étapes », « deux étapes
  sans parcours propre » ;
- les cinq jeux du banc (« prod » à 150, 60, 10 et 0 voyages, « ×5 ») : 1 042 à 5 834 parcours roulés ;
- les tuiles elles-mêmes, décodées, à chaque zoom mesuré.

Le test sait échouer : avec `union all` à la place de `union`, cinq de ses treize tests tombent.

Un constat en passant : `team_entities.date_time` est `NOT NULL`, donc une étape « sans date » n'existe pas en base
(créée sans date, elle prend celle de son voyage). Le `coalesce` de la règle ne rencontre jamais de nul ; il est gardé.

## Sur une copie de la base de prod

Faite le même jour, avant le merge : `pg_dump` de la prod restauré dans un conteneur jetable sur optiplex (même image
PostgreSQL, 4 cœurs, données en `tmpfs`, réglages par défaut), avec les seules tables que lit la requête. Les requêtes sont une
**transcription SQL à la main** du HQL des deux formes, préparées par `PREPARE` et jouées 16 fois dans `psql` : ni
Hibernate, ni le pilote JDBC, et les signalements de contenu vides. Médianes des exécutions 2 à 6, puis 11 à 16.

Base : 4 041 parcours, 1 451 sorties, 5 254 groupes, 77 voyages, 578 étapes.

**Comptes** : aucune différence, parcours par parcours, sur 42 tuiles (14 équipes, zooms 6, 8 et 11). Les quatre tuiles
comparées en entier ont la même taille à l'octet près.

| Équipe | Zoom | Avant, premières | Après, premières | Avant, établi | Après, établi |
|---|---|---|---|---|---|
| 2 780 parcours, 1 voyage | 6 | 913 | **694** | 876 | **736** |
| | 8 | 952 | **765** | 922 | **765** |
| | 11 | 1 205 | **1 049** | 1 182 | **1 037** |
| 484 parcours, 45 voyages | 6 | 76 | **54** | 68 | **54** |
| | 8 | 15 | 16 | 11 | 16 |
| | 11 | 8 | 8 | 4 | 7 |

- **Le gain réel est de 12 à 17 % en régime établi pour la plus grosse équipe**, pas d'un facteur 3 à 4. L'hypothèse des
  60 voyages était fausse pour elle (un seul), et 2 577 de ses 2 780 parcours sont roulés : il reste surtout de la géométrie.
- **Le réglage est indispensable** : sans lui, au zoom 6, la même tuile prend 721 ms aux premières exécutions, puis
  **5 230 ms** une fois le plan générique adopté.
- Sur les petites tuiles, la planification à chaque appel coûte 3 à 5 ms de plus.

## Rejouer

Depuis `backend/` (Docker requis, environ vingt-cinq minutes, dont la plus grande part pour « avant » en « ×5 ») :

```bash
mvn test -Dtest=HeatTileBench
```

Le rapport est imprimé et écrit dans `target/heat-tile-bench.md`. Variantes :

```bash
mvn test -Dtest=HeatTileBench -Dheatbench.quick=true                          # « prod », 60 voyages, zoom 8 : quelques minutes
mvn test -Dtest=HeatTileBench -Dheatbench.quick=true -Dheatbench.explain=true # + plans établis dans le journal PostgreSQL
mvn test -Dtest=HeatTileBench -Dheatbench.jit=off                             # sans JIT
```

Les plans vont dans le journal du conteneur PostgreSQL des tests (`docker logs`), qui disparaît avec lui : le suivre
pendant le lancement. La variante sans JIT n'a pas été lancée cette nuit.

## Reste

- La tuile ordinaire sous plan générique (`API-309`).
- Le piège en « ×5 » sans le réglage n'a pas été chiffré ; rien ne dit non plus ce que donne `jit = off`.
