-- Fills one synthetic data set of route-tile-plan-bench.sh, on the schema of Flyway's migrations.
--   kind   concentre  every loop of the two big teams leaves from the same point (HeatTileBench)
--          disperse   the same volumes, the starts spread evenly over France
--          realiste   fourteen teams, each in its town, at production's volumes
--   scale  multiplies the routes of concentre and disperse

select setseed(0.309);

create temp table bench_teams (n int, routes int, lon float8, lat float8, visibility text);
insert into bench_teams
select * from (values
  (1, 2696 * :scale, -1.55, 47.2, 'PUBLIC'),
  (2, 3382 * :scale, -1.55, 47.2, 'PUBLIC'),
  -- « Petite équipe »: neither big team can stand for one.
  (3, 40, -1.55, 47.2, 'PUBLIC')) v
where :'kind' <> 'realiste';
-- Production's volumes on 2026-12-20: 2 780 and 484 routes, about 4 040 in all; the twelve small
-- teams share the rest. A quarter of the teams private: a hypothesis.
insert into bench_teams
select * from (values
  (1, 2780, -1.55, 47.2, 'PUBLIC'), (2, 484, 2.35, 48.85, 'PUBLIC'),
  (3, 200, -1.68, 48.11, 'PUBLIC'), (4, 150, 4.84, 45.76, 'TEAM'),
  (5, 110, 1.44, 43.60, 'PUBLIC'), (6, 80, -0.58, 44.84, 'PUBLIC'),
  (7, 60, 3.06, 50.63, 'TEAM'), (8, 50, 7.75, 48.57, 'PUBLIC'),
  (9, 40, -1.55, 47.2, 'PUBLIC'), (10, 30, 5.72, 45.19, 'PUBLIC'),
  (11, 25, 0.69, 47.39, 'TEAM'), (12, 15, 3.88, 43.61, 'PUBLIC'),
  (13, 10, -4.49, 48.39, 'PUBLIC'), (14, 6, 6.18, 48.69, 'PUBLIC')) v
where :'kind' = 'realiste';

insert into domains (id, active, deleted, single_team, created_at, updated_at, domain, name, base_url)
values (1, true, false, false, now(), now(), 'bench.test', 'Bench', 'https://bench.test');

insert into users (id, deleted, email_verified, created_at, updated_at, created_by_id, domain_id,
                   display_name, email)
select 10 + n, false, true, now(), now(), 11, 1, 'Bench ' || n, 'bench' || n || '@bench.test'
from generate_series(1, 400) n;

insert into teams (id, deleted, enable_ads, enable_trips, created_at, updated_at, created_by_id,
                   domain_id, visibility, name, slug)
select 1000 + n, false, true, true, now(), now(), 11, 1, visibility, 'Equipe ' || n, 'equipe-' || n
from bench_teams;

-- The first member of each team administers it; some thirty plain members follow. User 20 is a
-- plain member of the biggest team and of the last one.
insert into user_teams (id, created_at, updated_at, joined_at, created_by_id, team_id, user_id, role)
select 100000 + row_number() over (), now(), now(), now(), 11, 1000 + t.n, 10 + m,
       case when m = 1 then 'ADMIN' else 'MEMBER' end
from bench_teams t, generate_series(1, 400) m
where m = 1 or m % 14 = t.n % 14 or (m = 10 and t.n in (1, (select max(n) from bench_teams)));

-- Where each route starts; g numbers the routes of the whole database, team after team, as an
-- import team by team leaves them.
create temp table bench_routes as
select row_number() over (order by t.n, k) as g, t.n as team, s.lon, s.lat,
       case when :'kind' = 'realiste' and random() < 0.4 then 'TEAM' else 'PUBLIC' end as visibility
from bench_teams t
cross join lateral generate_series(1, t.routes) k
cross join lateral (
  select case
           when :'kind' = 'concentre' then t.lon
           when :'kind' = 'disperse' then -1.5 + 8 * random()
           -- Hypothesis: 80 % within a kilometre or two of the team's usual start, 20 % on trips.
           when d.draw < 0.8 then t.lon + random_normal(0, 0.012)
           else t.lon + 3 * (random() - 0.5)
         end as lon,
         case
           when :'kind' = 'concentre' then t.lat
           when :'kind' = 'disperse' then 44 + 5 * random()
           when d.draw < 0.8 then t.lat + random_normal(0, 0.008)
           else t.lat + 2 * (random() - 0.5)
         end as lat
  from (select random() as draw, k) d) s;

insert into team_entities (id, deleted, entity_type, created_at, updated_at, date_time, created_by_id,
                           team_id, status, visibility, name, slug, markdown, timezone, distance,
                           elevation_gain, elevation_loss, hilliness, surface_type, wind_direction)
select 1000000000 + g, false, 2, now(), now(), now() - g * interval '1 hour', 11, 1000 + team,
       'PUBLISHED', visibility, 'Parcours ' || g, 'parcours-' || g, '', 'Europe/Paris',
       61000 + 1000 * (g % 20), 400, 400, 6, 'ROAD', 1
from bench_routes;

-- The other rows of the table: production's 1 451 rides, 77 trips and 578 stages, all as rides.
insert into team_entities (id, deleted, entity_type, created_at, updated_at, date_time, created_by_id,
                           team_id, status, visibility, name, slug, markdown, timezone)
select 5000000000 + n, false, 1, now(), now(), now() - n * interval '8 hours', 11,
       1001 + n % (select count(*) from bench_teams), 'PUBLISHED', 'TEAM', 'Sortie ' || n,
       'sortie-' || n, '', 'Europe/Paris'
from generate_series(1, 2106 * :scale) n;

-- HeatTileBench.loop(): 684 points, 37 to 85 km, direction, size and wobble set by g.
insert into gpx_tracks (id, created_at, updated_at, created_by_id, route_id, name, distance,
                        elevation_gain, elevation_loss, climbs, track_points, geometry)
select 3000000000 + r.g, now(), now(), 11, 1000000000 + r.g, 'Trace', 61000, 400, 400, '[]', '[]',
       l.geometry
from bench_routes r
cross join lateral (select r.g * 2.399963 as theta,
                           0.087 * (0.6 + 0.8 * (r.g * 0.381966 - floor(r.g * 0.381966))) as size) p
cross join lateral (
  select st_setsrid(st_makeline(st_makepoint(
           r.lon + 1.47 * w.radius * (cos(p.theta + a.t) - cos(p.theta)),
           r.lat + w.radius * (sin(p.theta + a.t) - sin(p.theta))) order by k), 4326) as geometry
  from generate_series(0, 683) k
  cross join lateral (select 2 * pi() * k / 683.0 as t) a
  cross join lateral (select p.size * (1 + 0.08 * sin((5 + r.g % 7) * a.t)) as radius) w) l
order by r.g;

vacuum analyze;
