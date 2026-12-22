-- docs/LEDGER_*.md NOTIF-27: the later ride edits folded into a waiting RIDE_UPDATED event, each with its
-- actor, instant and state before. Nullable, no default: the previous release does not map it, and its
-- folds leave it as is (rolling deploy).
alter table notification_events add column folded_edits jsonb;
