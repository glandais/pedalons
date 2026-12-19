package fr.pedalons.enums;

/** Where the name of a climb comes from (docs/LEDGER_*.md API-281, API-282). */
public enum ClimbNameSource {
  /** A waypoint the route's author put near the top of the climb. */
  WAYPOINT,

  /** The OpenStreetMap pass, saddle or peak at the top of the climb, else its town or village. */
  OSM
}
