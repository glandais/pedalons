-- docs/LEDGER_*.md API-299: the members who asked for the Android app while it is in closed test on
-- Google Play. An admin adds each one to the testers' Google group by hand, ticks group_added_at,
-- and the link follows by e-mail an hour later. notice_due_at / link_due_at are the send queues:
-- null when nothing is owed. To be dropped once the app is on the Play Store (MOB-64).
create table android_beta_signups
(
    id             bigint                      not null,
    user_id        bigint                      not null,
    language       varchar(5)                  not null,
    created_at     timestamp(6) with time zone not null,
    notice_due_at  timestamp(6) with time zone,
    group_added_at timestamp(6) with time zone,
    link_due_at    timestamp(6) with time zone,
    link_sent_at   timestamp(6) with time zone,
    primary key (id)
);
alter table android_beta_signups
    add constraint uk_android_beta_signups_user unique (user_id);
alter table android_beta_signups
    add constraint fk_android_beta_signups_user foreign key (user_id) references users;
