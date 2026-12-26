-- Whether a post was published once: published again after a return to draft, it keeps the date of
-- its first publication (docs/LEDGER_*.md API-323). On team_entities (single-table inheritance), only
-- posts read it. The default lets the previous release insert without knowing the column; what it
-- publishes meanwhile is caught when the post leaves PUBLISHED (Post.noteStatusChange).
alter table team_entities add column ever_published boolean not null default false;

update team_entities set ever_published = true where entity_type = 3 and status = 'PUBLISHED';

-- A post withdrawn or cancelled today says nothing of its past; its notification does, for 90 days.
update team_entities t set ever_published = true
 where t.entity_type = 3 and not t.ever_published
   and exists (select 1 from notification_events e
                where e.type = 'POST_PUBLISHED' and (e.payload ->> 'postId')::bigint = t.id);
