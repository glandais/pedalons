-- What a RIDE_UPDATED says changed for this recipient (docs/LEDGER_*.md NOTIF-20): the change names,
-- comma-separated like notification_events.changes, when they differ from the event's (which keeps
-- the union, read by the team's webhook and by the previous release).
--
-- Nullable, no default, no backfill: the previous release does not map the column, leaves it null
-- on what it fans out and reads the event's changes, as it always did. Null means the event's.
ALTER TABLE notifications ADD COLUMN changes varchar(100);
