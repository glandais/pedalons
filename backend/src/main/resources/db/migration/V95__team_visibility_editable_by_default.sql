-- docs/LEDGER_*.md API-227. A team's visibility is its admins' to set, whatever the plan:
-- visibility_editable becomes a moderation lock the platform admin may close on an abusive team,
-- open by default. Every existing team gets it, the closed ones included: the flag only ever told
-- "never opened by the platform admin" apart from "opened", never "closed on purpose".
--
-- Compatible with the previous release during the start-first rolling deploy: it reads the column
-- as before. A team it creates in that minute is still born with the lock closed (it writes false);
-- the platform admin opens it by hand if need be.
alter table teams alter column visibility_editable set default true;
update teams set visibility_editable = true where visibility_editable = false;
