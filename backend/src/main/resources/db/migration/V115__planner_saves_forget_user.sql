-- docs/LEDGER_*.md BILL-14: the planner journal no longer names an erased account.
--
-- A save in a team stays, for the team's quota, without its author: user_id becomes nullable. The
-- previous release only counts these rows and always writes a user: it runs on this schema as is.
alter table planner_saves alter column user_id drop not null;

-- The accounts erased before this release (AccountErasureService gives them an address under
-- erased.invalid). A save in the GPX tools only ever counted against its own author: it goes.
delete from planner_saves
where team_id is null
  and user_id in (select id from users where email like '%@erased.invalid');

update planner_saves
set user_id = null
where user_id in (select id from users where email like '%@erased.invalid');
