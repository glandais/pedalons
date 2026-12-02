-- docs/LEDGER_*.md API-61: Garmin retires OAuth 1.0a on 2026-12-31. The OAuth 2.0 application has its
-- own client secret, while the token exchange that converts an existing connection is still signed
-- with the OAuth 1.0a consumer secret: when a domain's credential goes from OAuth 1.0a to OAuth 2.0
-- the old secret is kept here, encrypted, until every connection is converted.
-- Nullable and unused by the previous release, which keeps reading and writing the table during a
-- rolling deploy.
alter table domain_gps_credentials add column legacy_oauth1_secret_encrypted bytea;
