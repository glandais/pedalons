-- docs/LEDGER_*.md API-201: the applications a member declares for the OAuth flow, and the clean cut
-- of the unregistered ones (decision of 2026-12-12). A new table, an index and row deletions only:
-- the previous release, which shares the database during a rolling deploy, never reads the table,
-- and takes a deleted session or code for a revoked or unknown one.

create table oauth_clients (
    id bigint primary key,
    domain_id bigint not null references domains(id) on delete cascade,
    user_id bigint not null references users(id) on delete cascade,
    client_id varchar(40) not null unique,
    name varchar(60) not null,
    redirect_uris text[] not null check (cardinality(redirect_uris) between 1 and 5),
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now()
);

create index idx_oauth_clients_user on oauth_clients (user_id);

-- Revoking a client's accesses and counting its members look sessions up by device_client
-- ('oauth:<client_id>'); "is not null" is implied by "=", so the planner takes this index.
create index idx_auth_sessions_device_client on auth_sessions (device_client)
    where device_client is not null;

-- The cut: no code nor session of an unregistered application survives.
delete from oauth_authorization_codes;
delete from auth_sessions where starts_with(device_client, 'oauth:');
