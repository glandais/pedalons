-- The last step of the retirement of Garmin's OAuth 1.0a (docs/LEDGER_*.md API-253): V108 emptied
-- these columns, and nothing reads them any more.
--
-- Safe under a start-first deploy only because the previous release (contract 17.0.0) no longer maps
-- them: dropped while a release still mapped them, they would have failed every query that release
-- made on these tables. For the same reason, no rollback to a release older than that one.
alter table domain_gps_credentials
    drop column oauth_version,
    drop column legacy_oauth1_secret_encrypted;
alter table gps_service_connections drop column access_token_secret_encrypted;
alter table gps_oauth_states drop column request_token_secret_encrypted;
