# Tuile de chaleur : mesure sur des données synthétiques (16 décembre 2026, `API-216`)

> Suite : la réécriture proposée ici est livrée et mesurée dans la [note du 20 décembre](2026-12-20-mesure-tuile-chaleur-reecriture.md).

**Un compteur dénormalisé ne semble pas nécessaire.** À la taille de la plus grosse équipe, la requête
dépasse de peu le seuil de 200 ms de la fiche (216 à 246 ms), à cause d'un seul terme, celui des voyages. Calculer le
poids une seule fois par requête, sans rien stocker, la ramène sous 105 ms, moins que la tuile ordinaire.

**La mesure sur une copie de la vraie base reste à faire** : la requête est en fin de note. Ce qui
décidera est le nombre de voyages de l'équipe, qu'aucun document ne donne.

## Conditions

- PostgreSQL 18.6 et PostGIS 3.6 (mêmes versions majeures que la production), sur un Apple M1, `shared_buffers` 512 Mo,
  données en cache. Les 131 migrations Flyway du dépôt, donc les vrais index.
- Requête **transcrite à la main du HQL** (`RouteRepository.HEAT_SHAPE`, `RouteRideCount`, visibilité de
  `TeamEntityRepository`), vue par un membre. Ce n'est pas le texte exact que Hibernate envoie.
- `EXPLAIN (ANALYZE, BUFFERS)`, six exécutions, la première écartée, médiane des cinq autres. Temps de la base seule,
  hors réseau et hors Quarkus ; l'analyse du plan coûte 18 ms de plus. Un plan générique forcé donne le même temps
  (229 ms au zoom 8).

| | « prod » | « ×5 » |
|---|---|---|
| Équipe mesurée | 2 696 parcours, 557 sorties, 1 700 groupes | 13 480 parcours, 2 785 sorties, 8 370 groupes |
| Voyages (**hypothèse**) | 60 de 4 étapes | 300 de 4 étapes |
| Traces | 684 points et 61 km en moyenne | 679 points et 61 km |
| Toute la base | 6 078 pistes | 30 390 pistes |
| Parcours roulés au moins une fois | 1 050 | 5 171 |

Les parcours sont des boucles sinueuses partant toutes du même point, les favoris roulés bien plus souvent que les autres.
**Cas défavorable** : toute tuile qui contient ce point contient tous les parcours, même au zoom 11.

## Résultats

Médianes en ms, « une fois » étant la réécriture décrite plus bas.

| Zoom | « prod » : ordinaire | chaleur | une fois | « ×5 » : ordinaire | chaleur | une fois |
|---|---|---|---|---|---|---|
| 6 | 110 | **216** | 77 | 366 | **3 561** | 376 |
| 7 | 122 | **224** | 85 | 417 | **3 602** | 416 |
| 8 | 137 | **233** | 94 | 472 | **3 641** | 460 |
| 11 | 255 | **246** | 104 | 514 | **3 652** | 522 |

Le poids seul, sans géométrie, prend environ 150 ms en « prod » et 3 200 ms en « ×5 ».

**Le coût vient des voyages.** Même jeu « prod », zoom 8, en ne changeant que leur nombre :

| Voyages de l'équipe | 0 | 10 | 60 | 150 |
|---|---|---|---|---|
| Chaleur actuelle | 89 | 107 | 233 | 466 |
| Poids une fois | 81 | 83 | 94 | 114 |

Le plan le montre : pour chacun des 2 696 parcours, PostgreSQL relit les 60 voyages de l'équipe et cherche une étape,
soit 161 746 recherches d'index ; puis 62 986 de plus, parce que le poids est évalué deux fois (dans le `where` puis
dans le `select`). Le coût croît donc comme **parcours × voyages** : ×5 sur les deux donne ×22 sur le poids. Le terme des
sorties, servi par `idx_ride_groups_route`, reste négligeable.

## Avis

1. **Pas de compteur dénormalisé** sur ces chiffres. Il demanderait une migration, une mise à jour à la clôture d'une
   sortie et un rattrapage à chaque annulation, suppression ou masquage.
2. **Réécrire le poids** pour partir des publications de l'équipe et grouper une fois par parcours. Essayée en SQL, la
   réécriture donne **les mêmes comptes, parcours par parcours**, sur trois jeux (1 050, 5 171 et 1 276 parcours). Elle reste à
   écrire en HQL ; rien n'a été changé dans le backend.
3. En « ×5 », la réécriture coûte autant que la tuile ordinaire : la géométrie domine alors, et un compteur n'y
   changerait rien.
4. Sans voyage ou presque, la requête actuelle tient déjà sous 110 ms. Compter d'abord les voyages des grosses équipes.

## Comptage vérifié en SQL

Les scénarios de comptage des tests `heatTile_*` (sorties passées, future, brouillon, annulée, supprimée, masquée, trois
groupes, groupe pas encore parti, voyages et étapes, parcours jamais roulé, sortie d'une autre équipe) ont été rejoués
sur la même base : les deux requêtes rendent les valeurs attendues. **Cela ne remplace pas les tests Java**, qui n'ont pas
tourné : ni le HQL, ni les 403, ni le jeton de tuile ne sont couverts ici.

## Requête à rejouer sur une copie de la base

Trouver l'équipe et ses volumes :

```sql
select team_id, count(*) filter (where entity_type = 2) parcours, count(*) filter (where entity_type = 1) sorties,
       count(*) filter (where entity_type = 5) voyages
from team_entities where not deleted group by 1 order by 2 desc limit 5;
```

Puis, dans `psql`, avec un membre de cette équipe et la tuile qui la couvre (ici Nantes au zoom 8) :

```sql
\set team 0
\set user 0
\set domain 0
\set z 8
\set x 126
\set y 89
explain (analyze, buffers)
select st_asmvt(cast(row(st_asmvtgeom(st_simplify(st_transform(gt.geometry, 3857), 40075016.6855785 / (power(2, :z) * 4096), true), st_tileenvelope(:z,:x,:y), 4096, 64, true), te.slug, te.name, cast(((select count(distinct g.ride_id) from ride_groups g join team_entities r on r.id = g.ride_id
    where g.route_id = te.id and r.team_id = te.team_id and r.deleted = false and r.status = 'PUBLISHED'
      and r.moderation_hidden_at is null and g.start_at <= now())
  + (select count(t.id) from team_entities t
    where t.entity_type = 5 and t.team_id = te.team_id and t.deleted = false and t.status = 'PUBLISHED'
      and t.moderation_hidden_at is null
      and ((t.route_id = te.id and t.date_time <= now())
        or exists (select 1 from team_entities s where s.entity_type = 6 and s.trip_id = t.id and s.route_id = te.id
            and s.deleted = false and s.status = 'PUBLISHED' and s.moderation_hidden_at is null
            and coalesce(s.date_time, t.date_time) <= now())))) as integer)) as route_heat_mvt_row), 'heat')
from gpx_tracks gt join team_entities te on te.id = gt.route_id
  join teams tm on tm.id = te.team_id
  left join user_teams ut on ut.team_id = te.team_id and ut.user_id = :user
where ((te.visibility in ('PUBLIC','PUBLIC_UNLISTED') and te.status in ('PUBLISHED','CANCELLED') and tm.visibility in ('PUBLIC','PUBLIC_UNLISTED'))
    or (ut.id is not null and te.status in ('PUBLISHED','CANCELLED'))
    or (ut.id is not null and te.entity_type = 7 and te.created_by_id = :user)
    or (ut.role = 'ORGANIZER' and te.entity_type <> 4 and te.entity_type <> 7)
    or (ut.role = 'ADMIN' and te.entity_type <> 7))
  and (te.moderation_hidden_at is null or ut.role in ('ORGANIZER','ADMIN'))
  and te.id not in (select c.target_id from content_reports c where c.reporter_id = :user)
  and ((te.entity_type <> 3 and te.entity_type <> 7) or te.created_by_id not in (select b.blocked_id from user_blocks b where b.blocker_id = :user))
  and te.deleted = false and tm.domain_id = :domain and tm.deleted = false
  and (te.entity_type <> 5 or (tm.enable_trips and tm.enable_routes)) and (te.entity_type <> 7 or tm.enable_ads)
  and (te.entity_type <> 3 or tm.enable_posts) and (te.entity_type <> 1 or (tm.enable_rides and tm.enable_routes))
  and te.team_id in (:team)
  and st_intersects(gt.geometry, st_transform(st_tileenvelope(:z,:x,:y),4326)) = true
  and ((select count(distinct g.ride_id) from ride_groups g join team_entities r on r.id = g.ride_id
    where g.route_id = te.id and r.team_id = te.team_id and r.deleted = false and r.status = 'PUBLISHED'
      and r.moderation_hidden_at is null and g.start_at <= now())
  + (select count(t.id) from team_entities t
    where t.entity_type = 5 and t.team_id = te.team_id and t.deleted = false and t.status = 'PUBLISHED'
      and t.moderation_hidden_at is null
      and ((t.route_id = te.id and t.date_time <= now())
        or exists (select 1 from team_entities s where s.entity_type = 6 and s.trip_id = t.id and s.route_id = te.id
            and s.deleted = false and s.status = 'PUBLISHED' and s.moderation_hidden_at is null
            and coalesce(s.date_time, t.date_time) <= now())))) > 0;
```

La réécriture, valable tant que la tuile ne porte que sur une équipe, remplace les deux sous-requêtes par cette table, jointe par `join ridden w on w.route_id = te.id`, et
`cast(w.n as integer)` dans la tuile :

```sql
with ridden as (
  select route_id, count(*) n from (
    select distinct g.route_id, r.id from ride_groups g join team_entities r on r.id = g.ride_id
     where r.entity_type = 1 and r.team_id in (:team) and r.deleted = false and r.status = 'PUBLISHED' and r.moderation_hidden_at is null and g.start_at <= now() and g.route_id is not null
    union
    select t.route_id, t.id from team_entities t
     where t.entity_type = 5 and t.team_id in (:team) and t.deleted = false and t.status = 'PUBLISHED' and t.moderation_hidden_at is null and t.date_time <= now() and t.route_id is not null
    union
    select s.route_id, t.id from team_entities s join team_entities t on t.id = s.trip_id
     where s.entity_type = 6 and t.entity_type = 5 and t.team_id in (:team) and t.deleted = false and t.status = 'PUBLISHED' and t.moderation_hidden_at is null
       and s.deleted = false and s.status = 'PUBLISHED' and s.moderation_hidden_at is null and coalesce(s.date_time, t.date_time) <= now() and s.route_id is not null) u
  group by route_id)
```
