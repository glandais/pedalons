-- Internal notes on a place, visible and editable by the team's organizers and admins only.
-- Nullable and additive: the previous release ignores the column.
ALTER TABLE places ADD COLUMN notes TEXT;
