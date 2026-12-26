-- Test profile runs with schema-management.strategy=drop-and-create and no Flyway, so database
-- objects Hibernate does not create must be declared here too. Mirrors V23__route_mvt_row_type.sql.
-- Hibernate splits this file on semicolons, so each statement must be a single semicolon-free
-- statement: no DO blocks, no dollar quoting. DROP first, since the type outlives drop-and-create.
DROP TYPE IF EXISTS route_mvt_row CASCADE;
CREATE TYPE route_mvt_row AS (geom geometry, slug text, name text, team_slug text, distance real, elevation_gain real);
-- Mirrors V119__route_heat_mvt_row_type.sql (docs/LEDGER_*.md API-216).
DROP TYPE IF EXISTS route_heat_mvt_row CASCADE;
CREATE TYPE route_heat_mvt_row AS (geom geometry, slug text, name text, rides integer);
-- Mirrors the partial unique index of V43__biketeam_live_migration.sql: one active job per biketeam
-- team. Hibernate cannot express a partial index, and the trigger's 409 relies on it.
CREATE UNIQUE INDEX uk_biketeam_migrations_active ON biketeam_migrations (biketeam_team_id) WHERE status IN ('QUEUED', 'RUNNING');
-- Mirrors V61__weather_cache.sql: the cell key is NULLS NOT DISTINCT (the departure cell has no
-- elevation band) and the forecast rows go with their cell. Hibernate can express neither.
CREATE UNIQUE INDEX uk_weather_cells_key ON weather_cells (lat_idx, lon_idx, ele_band) NULLS NOT DISTINCT;
ALTER TABLE weather_hourly ADD CONSTRAINT fk_weather_hourly_cell FOREIGN KEY (cell_id) REFERENCES weather_cells ON DELETE CASCADE;
ALTER TABLE weather_daily ADD CONSTRAINT fk_weather_daily_cell FOREIGN KEY (cell_id) REFERENCES weather_cells ON DELETE CASCADE;
-- Mirrors V146__weather_meteofrance.sql.
ALTER TABLE weather_hourly_meteofrance ADD CONSTRAINT fk_weather_hourly_meteofrance_cell FOREIGN KEY (cell_id) REFERENCES weather_cells ON DELETE CASCADE;
-- Mirrors V71__gps_route_autosync.sql: one tracked manual upload per (connection, route), which the
-- manual upload's upsert relies on. Hibernate cannot express a partial index.
CREATE UNIQUE INDEX uk_gps_route_syncs_manual ON gps_route_syncs (connection_id, desired_route_id) WHERE ride_id IS NULL;
-- Mirrors V74__elevation_refresh.sql: one request per target (Hibernate cannot express a partial index) and
-- exactly one target per row. The tests' upsert relies on the first index.
CREATE UNIQUE INDEX elevation_refresh_route ON elevation_refresh (route_id) WHERE route_id IS NOT NULL;
CREATE UNIQUE INDEX elevation_refresh_preview ON elevation_refresh (preview_id) WHERE preview_id IS NOT NULL;
ALTER TABLE elevation_refresh ADD CONSTRAINT ck_elevation_refresh_target CHECK ((route_id IS NULL) <> (preview_id IS NULL));
-- Mirrors V77__surface_backfill.sql: the partial index of the catch-up (Hibernate cannot express it).
CREATE INDEX gpx_tracks_surface_missing ON gpx_tracks (route_id) WHERE surfaces IS NULL;
-- Mirrors V82__raw_track_backfill.sql: the partial index of the raw line catch-up (Hibernate cannot
-- express it). Its table, raw_track_backfill_skip, is an entity, cascade included.
CREATE INDEX gpx_tracks_raw_missing ON gpx_tracks (route_id) WHERE raw_geometry IS NULL;
-- Mirrors V83__route_details_pipeline.sql: the default the previous release and the upsert rely on.
ALTER TABLE elevation_refresh ALTER COLUMN backfill SET DEFAULT false;
-- Mirrors V90__planner_saves.sql: the two partial indexes the quotas count on and the three foreign
-- keys, which the entity cannot express without a relation (docs/LEDGER_*.md API-226).
CREATE INDEX idx_planner_saves_team ON planner_saves (team_id, saved_at) WHERE team_id IS NOT NULL;
CREATE INDEX idx_planner_saves_user ON planner_saves (user_id, saved_at) WHERE team_id IS NULL;
ALTER TABLE planner_saves ADD CONSTRAINT fk_planner_saves_domain FOREIGN KEY (domain_id) REFERENCES domains;
ALTER TABLE planner_saves ADD CONSTRAINT fk_planner_saves_user FOREIGN KEY (user_id) REFERENCES users;
ALTER TABLE planner_saves ADD CONSTRAINT fk_planner_saves_team FOREIGN KEY (team_id) REFERENCES teams;
ALTER TABLE router_daily_calls ADD CONSTRAINT fk_router_daily_calls_user FOREIGN KEY (user_id) REFERENCES users;
-- Mirrors V113__preview_weather_caps.sql.
ALTER TABLE weather_cells ALTER COLUMN preview_only SET DEFAULT false;
ALTER TABLE preview_forecast_daily_saves ADD CONSTRAINT fk_preview_forecast_daily_saves_user FOREIGN KEY (user_id) REFERENCES users;
-- Mirrors V139__unaccent.sql: every text search goes through unaccent (docs/LEDGER_*.md API-313).
CREATE EXTENSION IF NOT EXISTS unaccent;
ALTER TABLE geocode_daily_credits ADD CONSTRAINT fk_geocode_daily_credits_user FOREIGN KEY (user_id) REFERENCES users;
-- Mirrors V156__content_reports_one_open_per_team.sql: one open report per reporter, team and target,
-- which insertIfAbsent relies on (docs/LEDGER_*.md MOD-7). Hibernate cannot express a partial index.
CREATE UNIQUE INDEX uk_content_reports_open ON content_reports (reporter_id, team_id, target_type, target_id) WHERE status = 'OPEN';
