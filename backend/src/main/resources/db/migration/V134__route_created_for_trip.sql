-- The trip a route was made for in the trip sheet (docs/LEDGER_*.md API-301), beside the ride's
-- created_for_ride_id (V116). Nullable, no default: the previous release does not map it and ignores
-- it in reads and writes (rolling deploy).
alter table team_entities
  add column created_for_trip_id bigint references team_entities(id) on delete set null;

create index idx_team_entities_created_for_trip
  on team_entities(created_for_trip_id) where created_for_trip_id is not null;
