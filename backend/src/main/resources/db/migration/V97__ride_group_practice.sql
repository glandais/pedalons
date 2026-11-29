-- docs/LEDGER_*.md API-232 (plan docs/plans/2026-11-29-sortie-choix-du-parcours.md §3.4, §8.1):
-- the practice of a ride group and of a template group. Nullable without default: the previous
-- release neither reads nor writes it during the start-first deploy.
alter table ride_groups
  add column practice varchar(16) check (practice in ('ROAD', 'GRAVEL', 'MTB'));
alter table ride_template_groups
  add column practice varchar(16) check (practice in ('ROAD', 'GRAVEL', 'MTB'));

-- docs/LEDGER_*.md API-232, plan §8.2: RouteSortBy.LAST_USED and RouteDto.lastUsedAt look a route's
-- rides up by route_id, through the ride's own route and its groups'. Neither column had an index.
create index idx_team_entities_route on team_entities (route_id) where route_id is not null;
create index idx_ride_groups_route on ride_groups (route_id) where route_id is not null;
