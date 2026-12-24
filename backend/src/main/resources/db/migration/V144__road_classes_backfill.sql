-- docs/LEDGER_*.md API-337: what RoadClassesBackfill looks for, the surface documents whose road
-- classes nobody has asked for yet. An index only: the classes live in the surfaces document, whose
-- previous readers ignore what they do not know, so the start-first rolling deploy is safe.
create index gpx_tracks_road_classes_missing on gpx_tracks (route_id)
  where surfaces->>'status' = 'ok' and surfaces->>'roadClasses' is null;
