-- One open report per reporter, team and target, instead of one report ever (docs/LEDGER_*.md MOD-7):
-- the second team a member was reported in, and a report filed after a dismissal, were lost in silence.
-- The previous release inserts with "on conflict do nothing" and no target, so it runs on either.
-- Nothing to clean first: the old constraint is stricter than the new index.
create unique index uk_content_reports_open
    on content_reports (reporter_id, team_id, target_type, target_id) where status = 'OPEN';
alter table content_reports drop constraint uk_content_reports_reporter_target;
