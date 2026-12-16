-- NOTIF-22: what the team webhook's announcement of a ride or a trip adds, frozen at the fan-out.
-- Both nullable, no backfill: a previous release ignores them, and an event fanned out before this
-- migration is announced without groups or end.
ALTER TABLE notification_events ADD COLUMN group_names jsonb;
ALTER TABLE notification_events ADD COLUMN subject_end_date date;
