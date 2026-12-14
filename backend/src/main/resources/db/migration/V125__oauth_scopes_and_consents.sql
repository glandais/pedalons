-- docs/LEDGER_*.md API-270: the scopes an application's session holds, and the consent a member
-- gave each application. A nullable column and a new table only: the previous release, which shares
-- the database during a rolling deploy, never reads them. A session it opens meanwhile has no scope,
-- which this release reads as every scope (what that release grants).

alter table auth_sessions add column scope varchar(100);

create table oauth_consents (
    id bigint primary key,
    user_id bigint not null references users(id) on delete cascade,
    oauth_client_id bigint not null references oauth_clients(id) on delete cascade,
    scopes text[] not null check (cardinality(scopes) between 1 and 7),
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now(),
    last_used_at timestamp with time zone not null default now(),
    unique (user_id, oauth_client_id)
);

create index idx_oauth_consents_client on oauth_consents (oauth_client_id);
