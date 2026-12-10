-- Feedback from visitors without a session (docs/LEDGER_*.md ISSUE-5): a report or an error
-- occurrence without a member.
--
-- Rolling deploy: the previous release keeps writing a user_id. Its GitHub worker does not expect a
-- row without one, though: rolled back for good, it would stumble on such a row at every pass. Before
-- a rollback, delete what visitors left unpublished (docs/OPERATIONS.md, « Visitors' feedback »):
--   delete from feedback_reports where user_id is null and github_status = 'PENDING';
--   delete from error_occurrences where user_id is null and signature_id in
--     (select id from error_signatures where github_status = 'PENDING');
alter table error_occurrences alter column user_id drop not null;
alter table feedback_reports alter column user_id drop not null;
