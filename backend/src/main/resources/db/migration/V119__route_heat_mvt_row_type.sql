-- Composite type used as the row argument of ST_AsMVT for a team's route heat tile, where each
-- track carries how many rides and trips rode it (docs/LEDGER_*.md API-216). A type of its own
-- rather than a column added to route_mvt_row: during a rolling deploy the previous release still
-- builds its tiles with route_mvt_row, and a wider type would break its cast.
-- Kept in sync with backend/src/main/resources/import-test.sql (tests run without Flyway).
CREATE TYPE route_heat_mvt_row AS
(
    geom  geometry,
    slug  text,
    name  text,
    rides integer
);
