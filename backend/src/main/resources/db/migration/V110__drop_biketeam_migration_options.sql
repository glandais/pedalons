-- The trial and reset options of a biketeam migration (docs/LEDGER_*.md MIG-17): no release has
-- written or read these columns since contract 14.0.0 (MIG-16), V88 only kept them, with a default,
-- for the release before it. No rollback to a release older than that one.
alter table biketeam_migrations
    drop column dry_run,
    drop column reset;
