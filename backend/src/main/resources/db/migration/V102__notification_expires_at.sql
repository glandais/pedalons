-- When a notification stops counting as unread (docs/LEDGER_*.md NOTIF-15): the start of its
-- rendezvous for the types about a ride or a trip someone is to leave on, frozen at the fan-out
-- from NotificationType.expiresAt; null for the others.
--
-- Nullable, no default, no backfill: the previous release, still running for the minute of a
-- start-first deploy, does not map the column and leaves it null on what it fans out, as on every
-- row before it. Null never expires, so those rows keep the meaning they had.
ALTER TABLE notifications ADD COLUMN expires_at timestamp(6) with time zone;

-- The unread count filters one recipient's rows on read_at and on this column.
CREATE INDEX idx_notifications_recipient_expires ON notifications (recipient_id, expires_at);
