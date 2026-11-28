-- docs/LEDGER_*.md API-228. Four per-team platform flags are gone: visibility_editable,
-- add_member_allowed, enable_route_planner and public_content_allowed behave as always true.
-- The Team entity stops mapping them; the columns stay (dropped later, docs/LEDGER_*.md API-229)
-- and are brought to true here so that the previous release, still running during the start-first
-- rolling deploy and reading them, sees every team open. The default keeps a team that release
-- creates in that minute open too (it writes its own values explicitly).
alter table teams alter column visibility_editable set default true;
alter table teams alter column add_member_allowed set default true;
alter table teams alter column enable_route_planner set default true;
alter table teams alter column public_content_allowed set default true;
update teams set visibility_editable = true, add_member_allowed = true,
  enable_route_planner = true, public_content_allowed = true
 where not (visibility_editable and add_member_allowed and enable_route_planner
            and public_content_allowed);
