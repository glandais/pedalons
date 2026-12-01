package fr.pedalons.service.change;

/** What kind of content a {@link ContentChange} is about (docs/LEDGER_*.md API-242). */
public enum ChangeType {
  ROUTE,
  RIDE,
  TRIP,
  PREVIEW
}
