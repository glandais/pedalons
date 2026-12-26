-- Requests to join a visible team that is not open to free joining (docs/LEDGER_*.md API-341).
-- Additive: the previous release sees neither the table nor the column.
-- No CHECK on status, like the other recent tables: a new value must not need a migration first.
create table team_join_requests
(
    id            bigint                      not null,
    team_id       bigint                      not null,
    user_id       bigint                      not null,
    status        varchar(20)                 not null,
    message       varchar(280),
    closed_at     timestamp(6) with time zone,
    created_at    timestamp(6) with time zone not null,
    primary key (id)
);
alter table team_join_requests add constraint fk_team_join_requests_team
    foreign key (team_id) references teams on delete cascade;
alter table team_join_requests add constraint fk_team_join_requests_user
    foreign key (user_id) references users;
create unique index uk_team_join_requests_pending
    on team_join_requests (team_id, user_id) where status = 'PENDING';
create index idx_team_join_requests_team on team_join_requests (team_id, status, created_at);
create index idx_team_join_requests_user on team_join_requests (user_id, created_at);

-- A report quoting a join request is for administrators only: organizers do not see requests.
-- Default for the previous release, whose insert does not name the column.
alter table content_reports add column admin_only boolean not null default false;
