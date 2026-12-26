-- Internal messaging, foundations (docs/LEDGER_*.md MSG-1). Additive: nothing writes here yet, and
-- the previous release does not see the tables.
-- No CHECK on the enum columns, like the other recent tables: a new value must not need a migration.
create table conversations
(
    id              bigint                      not null,
    domain_id       bigint                      not null,
    kind            varchar(16)                 not null,
    team_id         bigint,
    team_entity_id  bigint,
    -- No foreign key: a deleted group must not turn its conversation into the whole ride's.
    ride_group_id   bigint,
    natural_key     varchar(80),
    title           varchar(80),
    read_policy     varchar(16)                 not null,
    write_policy    varchar(16)                 not null,
    listed          boolean                     not null,
    state           varchar(12)                 not null,
    first_seq       bigint                      not null,
    last_seq        bigint                      not null,
    last_rev        bigint                      not null,
    last_message_at timestamp(6) with time zone,
    created_at      timestamp(6) with time zone not null,
    primary key (id),
    constraint uk_conversations_natural_key unique (domain_id, natural_key)
);
alter table conversations add constraint fk_conversations_domain
    foreign key (domain_id) references domains on delete cascade;
alter table conversations add constraint fk_conversations_team
    foreign key (team_id) references teams on delete cascade;
alter table conversations add constraint fk_conversations_team_entity
    foreign key (team_entity_id) references team_entities on delete cascade;
create index idx_conversations_team on conversations (team_id, kind);
create index idx_conversations_team_entity on conversations (team_entity_id);

create table conversation_members
(
    id               bigint      not null,
    conversation_id  bigint      not null,
    user_id          bigint      not null,
    membership       varchar(12),
    last_read_seq    bigint      not null,
    visible_from_seq bigint      not null,
    notify_level     varchar(10),
    muted_until      timestamp(6) with time zone,
    primary key (id),
    constraint uk_conversation_members unique (conversation_id, user_id)
);
alter table conversation_members add constraint fk_conversation_members_conversation
    foreign key (conversation_id) references conversations on delete cascade;
alter table conversation_members add constraint fk_conversation_members_user
    foreign key (user_id) references users on delete cascade;
create index idx_conversation_members_user on conversation_members (user_id);

create table messages
(
    id                   bigint                      not null,
    conversation_id      bigint                      not null,
    seq                  bigint                      not null,
    rev                  bigint                      not null,
    author_id            bigint,
    client_id            uuid                        not null,
    kind                 varchar(12)                 not null,
    body                 bytea,
    reply_to_seq         bigint,
    edited_at            timestamp(6) with time zone,
    deleted_at           timestamp(6) with time zone,
    moderation_hidden_at timestamp(6) with time zone,
    created_at           timestamp(6) with time zone not null,
    primary key (id),
    constraint uk_messages_seq unique (conversation_id, seq),
    constraint uk_messages_client unique (conversation_id, author_id, client_id)
);
alter table messages add constraint fk_messages_conversation
    foreign key (conversation_id) references conversations on delete cascade;
alter table messages add constraint fk_messages_author
    foreign key (author_id) references users;
create index idx_messages_rev on messages (conversation_id, rev);
create index idx_messages_author on messages (author_id);
