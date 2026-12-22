-- FeedbackGithubWorker spaces out its retries and no longer counts an outage of GitHub or an expired
-- token against the row (docs/LEDGER_*.md ISSUE-13): github_failures is the calls that failed in a
-- row, github_retry_at the instant before which the row is left alone. github_attempts now counts
-- the refusals of the content only. The defaults are for the previous release, whose inserts do not
-- name the columns (rolling deploy).
alter table error_signatures add column github_failures integer not null default 0;
alter table error_signatures add column github_retry_at timestamp(6) with time zone;
alter table feedback_reports add column github_failures integer not null default 0;
alter table feedback_reports add column github_retry_at timestamp(6) with time zone;

-- The rows given up so far, most likely over an outage: nothing says why, so all get another chance.
-- Content GitHub does refuse ends up FAILED again, this time logged.
update error_signatures set github_status = 'PENDING', github_attempts = 0 where github_status = 'FAILED';
update feedback_reports set github_status = 'PENDING', github_attempts = 0 where github_status = 'FAILED';

-- The attempts of the rows still waiting counted outages too: they must not add up with refusals.
update error_signatures set github_attempts = 0 where github_status = 'PENDING' and github_attempts > 0;
update feedback_reports set github_attempts = 0 where github_status = 'PENDING' and github_attempts > 0;
