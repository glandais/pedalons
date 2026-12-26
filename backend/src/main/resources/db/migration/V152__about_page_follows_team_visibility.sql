-- The about page follows its team's visibility (docs/LEDGER_*.md API-350). A team that went private
-- then public again kept its about page TEAM, which no screen could undo: its logo and the images of
-- that page answered 403 to everyone but its members.
--
-- Opens no page a team chose to close: no endpoint has ever set the about page's visibility
-- (TeamPageService refuses it), and its text is already served by GET team to whoever reads the
-- team. The team's other pages and content, whose visibility is chosen one by one, are untouched.
--
-- Safe during a rolling deploy: the previous release reads both values.
UPDATE team_entities te
SET visibility = t.visibility
FROM teams t
WHERE t.description_id = te.id
  AND te.visibility = 'TEAM'
  AND t.visibility <> 'TEAM';
