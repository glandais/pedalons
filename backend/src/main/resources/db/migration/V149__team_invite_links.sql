-- The team's invitation link, one per team at most, to paste in the club's messaging
-- (docs/LEDGER_*.md API-340). Additive: the previous release does not see it.
--
-- The token is kept as it is, unlike the hash of an e-mail invitation: managers must be able to copy
-- the link again, or every lost link would mean a new one and the death of the one already pasted.
-- What it gives is small (the Member role in one team, 90 days at most, revocable), and whoever
-- reads this database already has the team's content. The row is deleted on revocation and, after
-- its end date, by the nightly sweep.
create table team_invite_links
(
    id            bigint                      not null,
    team_id       bigint                      not null,
    token         varchar(64)                 not null,
    expires_at    timestamp(6) with time zone not null,
    created_by_id bigint                      not null,
    created_at    timestamp(6) with time zone not null,
    updated_at    timestamp(6) with time zone not null,
    version       bigint,
    primary key (id)
);

alter table team_invite_links add constraint uk_team_invite_links_team unique (team_id);
alter table team_invite_links add constraint uk_team_invite_links_token unique (token);
alter table team_invite_links add constraint fk_team_invite_links_team
    foreign key (team_id) references teams on delete cascade;
alter table team_invite_links add constraint fk_team_invite_links_creator
    foreign key (created_by_id) references users;
