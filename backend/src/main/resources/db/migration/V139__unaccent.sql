-- Accent-insensitive searches: « Etienne » finds « Étienne » (docs/LEDGER_*.md API-313).
create extension if not exists unaccent;
