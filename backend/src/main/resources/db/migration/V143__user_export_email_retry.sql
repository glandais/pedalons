-- docs/LEDGER_*.md API-330: the "export ready" mail is retried at growing intervals, then given up.
-- email_attempts counts the sends, email_next_attempt_at says when a recorded failure may be retried;
-- null on a failed row means now, which is what a row written before this migration, or by the previous
-- release during a rolling deploy, gets. The previous release maps neither column: hence the default.
alter table user_exports add column email_attempts integer not null default 0;
alter table user_exports add column email_next_attempt_at timestamp(6) with time zone;
