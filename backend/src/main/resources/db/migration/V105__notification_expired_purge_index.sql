-- Serves the nightly purge of expired reminders (docs/LEDGER_*.md NOTIF-15,
-- NotificationRepository.findIdsExpiredBefore: type = ? and expires_at < ? order by expires_at).
-- The indexes leading with recipient_id cannot serve a filter on type and expires_at alone, so
-- every slice of 500 would scan the whole table.
--
-- Partial on expires_at not null: posts and comments never carry one, and the strict comparison of
-- the query implies the predicate even with bound parameters. Not declared on the entity, which
-- cannot express a partial index.
CREATE INDEX idx_notifications_type_expires ON notifications (type, expires_at)
  WHERE expires_at IS NOT NULL;
