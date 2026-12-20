-- docs/LEDGER_*.md API-305: the resource (RFC 8707) an application asked for, kept on the code
-- and on the session so that every access token names it. Nullable columns only: the previous
-- release, which shares the database during a rolling deploy, never reads them.
alter table oauth_authorization_codes add column resource varchar(300);
alter table auth_sessions add column resource varchar(300);
