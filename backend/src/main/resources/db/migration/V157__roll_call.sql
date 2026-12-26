-- Who was there when the group left, ticked by its capitaine or an organizer
-- (docs/LEDGER_*.md API-348). Off for every team until its administrators turn it on.
-- Additive: the previous release writes neither column.
alter table teams add column enable_roll_call boolean not null default false;
alter table ride_participations add column present_at timestamp(6) with time zone;
-- The nightly erasure reads only what is ticked.
create index idx_ride_participations_present on ride_participations (present_at)
    where present_at is not null;
