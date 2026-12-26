package fr.pedalons.enums;

/** What a message is (docs/LEDGER_*.md MSG-1). Stored by name: never rename a value. */
public enum MessageKind {
  TEXT,
  /** A line of the site itself (the start moved, the route changed): no author. */
  SYSTEM,
  /** From the organizers to everyone registered. */
  ANNOUNCEMENT
}
