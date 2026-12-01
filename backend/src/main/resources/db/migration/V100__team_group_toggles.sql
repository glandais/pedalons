-- Two per-team switches: group sizes (ride_groups.max_participants, ride_template_groups.max_participants)
-- and the group capitaine (ride_groups.leader_id). On for every existing team: nothing changes until
-- a team's administrators switch one off. NOT NULL DEFAULT TRUE: the previous release, which neither
-- reads nor writes them, still inserts teams during the start-first deploy. docs/LEDGER_*.md API-237
alter table teams
  add column enable_group_capacity boolean not null default true,
  add column enable_group_leader boolean not null default true;
