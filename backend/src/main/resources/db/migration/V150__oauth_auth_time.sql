-- When the person last proved who they are: on a session, and on an authorization code, which carries
-- it to the token endpoint where the site's session is no longer known (docs/LEDGER_*.md API-275).
-- Additive and nullable, no backfill: the previous release does not see them. A null on a session of
-- the site or the app reads as created_at; on any other row, the time is unknown.
alter table auth_sessions add column auth_time timestamp(6) with time zone;
alter table oauth_authorization_codes add column auth_time timestamp(6) with time zone;
