-- NOTIF-23 : un second webhook d'équipe, facultatif, pour les commentaires de ses sorties et de
-- ses voyages. Des tables à part plutôt qu'une colonne « purpose » sur team_webhooks : la version
-- précédente lit team_webhooks comme une ligne par équipe (findByTeam → firstResultOptional) et
-- réclame toute ligne PENDING de team_webhook_deliveries ; un webhook de commentaires y serait pris
-- pour celui des annonces, et une livraison de commentaire envoyée avec le texte de l'e-mail, qui
-- nomme son auteur. Ici, la version précédente ne lit jamais ces tables ; les « on delete cascade »
-- laissent passer ses propres suppressions d'événements (rétention, purge d'une sortie).
create table team_comment_webhooks
(
    id              bigint                      not null,
    team_id         bigint                      not null,
    url             varchar(1000)               not null,
    language        varchar(10)                 not null,
    enabled         boolean                     not null,
    last_status     varchar(20),
    last_error      varchar(500),
    last_attempt_at timestamp(6) with time zone,
    created_at      timestamp(6) with time zone not null,
    updated_at      timestamp(6) with time zone not null,
    primary key (id)
);
alter table team_comment_webhooks
    add constraint uk_team_comment_webhooks_team unique (team_id);
alter table team_comment_webhooks
    add constraint fk_team_comment_webhooks_team foreign key (team_id) references teams on delete cascade;

-- Un commentaire, posté vers le webhook des commentaires d'une équipe. comment_id sans clé
-- étrangère : un commentaire est supprimé pour de bon, et l'envoi vérifie qu'il existe encore.
create table team_comment_webhook_deliveries
(
    id              bigint                      not null,
    event_id        bigint                      not null,
    webhook_id      bigint                      not null,
    comment_id      bigint                      not null,
    status          varchar(20)                 not null,
    attempts        integer                     not null,
    next_attempt_at timestamp(6) with time zone not null,
    last_attempt_at timestamp(6) with time zone,
    sent_at         timestamp(6) with time zone,
    error_message   varchar(500),
    created_at      timestamp(6) with time zone not null,
    version         bigint,
    primary key (id)
);
alter table team_comment_webhook_deliveries
    add constraint uk_team_comment_webhook_deliveries_event_webhook unique (event_id, webhook_id);
alter table team_comment_webhook_deliveries
    add constraint fk_team_comment_webhook_deliveries_event foreign key (event_id) references notification_events on delete cascade;
alter table team_comment_webhook_deliveries
    add constraint fk_team_comment_webhook_deliveries_webhook foreign key (webhook_id) references team_comment_webhooks on delete cascade;
create index idx_team_comment_webhook_deliveries_queue on team_comment_webhook_deliveries (status, next_attempt_at);
