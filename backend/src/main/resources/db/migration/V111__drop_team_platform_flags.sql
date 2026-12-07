-- The four per-team platform flags of docs/LEDGER_*.md API-228 (API-229): not mapped since V96
-- (contract 16.11.0), always true. The API still answers them as constants for the installed mobile
-- builds, without reading any column. No rollback to a release older than 16.11.0.
alter table teams
    drop column visibility_editable,
    drop column add_member_allowed,
    drop column enable_route_planner,
    drop column public_content_allowed;
