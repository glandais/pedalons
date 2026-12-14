-- docs/LEDGER_*.md API-269: a team's own domain (DomainAlias) signs in through its main site.
-- Nullable columns and an index only: the previous release, which shares the database during a
-- rolling deploy, neither maps nor writes them (Hibernate validates the columns it maps, and
-- ignores the others).

-- The alias whose central sign-in opened the session; null for the main site, the app, the
-- devices and the applications. Such a session is refreshed on its own alias only, and disabling
-- the alias ends it. Aliases are soft-deleted: the cascade only guards a manual deletion.
alter table auth_sessions
    add column alias_id bigint references domain_aliases(id) on delete cascade;
create index idx_auth_sessions_alias on auth_sessions (alias_id) where alias_id is not null;

-- Where a sign-up or a password reset started from a team's site goes back once its e-mailed
-- link is followed, on whatever device.
alter table auth_tokens
    add column return_alias_id bigint references domain_aliases(id) on delete set null,
    add column return_path varchar(1000);
