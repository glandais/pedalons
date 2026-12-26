-- Internal messaging, first lot (docs/LEDGER_*.md MSG-2). Additive: the previous release sees none
-- of this, and no team has messaging until a platform administrator turns it on.
alter table teams add column messaging_enabled_at timestamp(6) with time zone;

-- The emergency switch: closes every conversation of the site at once, erasing nothing.
alter table domains add column messaging_suspended boolean not null default false;

-- Messages up to here were comments taken over: nobody has them to catch up on.
alter table conversations add column initial_seq bigint not null default 0;

-- A reported message and the few before it, encrypted like the messages themselves.
alter table content_reports add column quote bytea;

-- Who is waiting for a push about which conversation: one row each, whatever the number of messages.
create table conversation_pushes
(
    id              bigint                      not null,
    conversation_id bigint                      not null,
    user_id         bigint                      not null,
    author_id       bigint                      not null,
    from_seq        bigint                      not null,
    to_seq          bigint                      not null,
    reply           boolean                     not null,
    due_at          timestamp(6) with time zone not null,
    primary key (id),
    constraint uk_conversation_pushes unique (conversation_id, user_id)
);
alter table conversation_pushes add constraint fk_conversation_pushes_conversation
    foreign key (conversation_id) references conversations on delete cascade;
alter table conversation_pushes add constraint fk_conversation_pushes_user
    foreign key (user_id) references users on delete cascade;
alter table conversation_pushes add constraint fk_conversation_pushes_author
    foreign key (author_id) references users on delete cascade;
create index idx_conversation_pushes_due on conversation_pushes (due_at);
create index idx_conversation_pushes_user on conversation_pushes (user_id);
create index idx_messages_created on messages (created_at);
