-- The route generator's nightly catalog (docs/LEDGER_*.md API-207, lot 7, plan
-- docs/plans/2026-11-15-generateur-parcours-osm.md §10.2 and §12 nonies): for the usual start of
-- each served team, one loop per bearing, distance band and ride type, chosen among several
-- generations for the smallest share of the team's roads. Served to the team's members only by
-- GET /api/teams/{slug}/route-generator/catalog.
--
-- Rolling deploy: purely additive, a new table the previous release neither reads nor writes. The
-- pass (RouteGeneratorCatalogJob) runs under an advisory lock and rewrites the same rows when it is
-- run again. Deleting a team takes its rows with it; the pass deletes those of a team no longer
-- served and any row older than pedalons.route-generator.catalog.max-age.
create table route_generator_catalog (
  id                      bigint primary key,
  team_id                 bigint           not null references teams (id) on delete cascade,
  domain_id               bigint           not null references domains (id) on delete cascade,
  ride_type               varchar(20)      not null,
  distance_km             integer          not null,
  bearing                 varchar(2)       not null,
  start_lat               double precision not null,
  start_lon               double precision not null,
  seed                    bigint           not null,
  discovery               double precision not null,
  polyline                text             not null,
  distance_m              double precision not null,
  ascent_m                double precision,
  descent_m               double precision,
  bearing_deviation_deg   double precision,
  team_share              double precision not null,
  unpaved_share           double precision not null,
  unpaved_target          double precision,
  unpaved_target_reached  boolean,
  shared_m                double precision not null,
  crossings               integer          not null,
  min_lon                 double precision not null,
  min_lat                 double precision not null,
  max_lon                 double precision not null,
  max_lat                 double precision not null,
  graph_id                text,
  prepared_at             timestamptz      not null,
  constraint uk_route_generator_catalog_cell unique (team_id, ride_type, distance_km, bearing)
);

-- The purge of rows older than max-age
create index idx_route_generator_catalog_prepared_at on route_generator_catalog (prepared_at);
