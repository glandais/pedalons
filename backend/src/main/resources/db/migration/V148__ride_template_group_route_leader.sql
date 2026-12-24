-- docs/LEDGER_*.md API-339: a template's group may keep a route and a leader; rides get a copy.
-- Nullable without default: the previous release neither reads nor writes them during the
-- start-first deploy. A purged route or a deleted user leaves the group without it.
alter table ride_template_groups
  add column route_id bigint references team_entities (id) on delete set null,
  add column leader_id bigint references users (id) on delete set null;
create index idx_ride_template_groups_route on ride_template_groups (route_id)
  where route_id is not null;
create index idx_ride_template_groups_leader on ride_template_groups (leader_id)
  where leader_id is not null;
