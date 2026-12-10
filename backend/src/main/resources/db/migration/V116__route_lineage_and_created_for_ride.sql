-- Route lineage (the route this one is a variant of, and the metres they share) and the ride a
-- route was made for in the ride sheet (docs/LEDGER_*.md API-246). Nullable, no default: the
-- previous release does not map them and ignores them in reads and writes (rolling deploy).
alter table team_entities
  add column derived_from_id bigint references team_entities(id) on delete set null,
  add column shared_with_parent_m real,
  add column created_for_ride_id bigint references team_entities(id) on delete set null;

create index idx_team_entities_derived_from
  on team_entities(derived_from_id) where derived_from_id is not null;
create index idx_team_entities_created_for_ride
  on team_entities(created_for_ride_id) where created_for_ride_id is not null;
