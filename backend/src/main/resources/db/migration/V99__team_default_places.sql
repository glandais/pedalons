-- A team carries an optional default start and end place, prefilled on the rides created in it.
-- Nullable without default: the previous release neither reads nor writes them during the
-- start-first deploy. Deleting a place leaves the team without it.
alter table teams
  add column default_start_place_id bigint references places (id) on delete set null,
  add column default_end_place_id bigint references places (id) on delete set null;
create index idx_teams_default_start_place on teams (default_start_place_id) where default_start_place_id is not null;
create index idx_teams_default_end_place on teams (default_end_place_id) where default_end_place_id is not null;
