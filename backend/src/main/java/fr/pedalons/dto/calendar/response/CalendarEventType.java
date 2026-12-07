package fr.pedalons.dto.calendar.response;

/**
 * What an agenda row is. A trip is an event of its own, over all its days, beside one event per
 * stage: a trip with no stage is on the calendar too (docs/LEDGER_*.md API-18).
 */
public enum CalendarEventType {
  RIDE,
  TRIP,
  TRIP_STAGE
}
