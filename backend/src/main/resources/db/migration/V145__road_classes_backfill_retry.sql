-- docs/LEDGER_*.md API-337: the first run of RoadClassesBackfill (2026-12-24) asked the engine for no
-- points and marked every track it took as an error, wrongly. They become candidates again. Nothing
-- else of the document changed, and roadClasses plays no part in what is served, so the previous
-- release runs on it unharmed.
update gpx_tracks
   set surfaces = surfaces - 'roadClasses'
 where surfaces->>'roadClasses' = 'error';
