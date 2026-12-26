package fr.pedalons.enums;

/** Why a message is shown to a reader without its text (docs/LEDGER_*.md MSG-2). */
public enum MessageMask {
  /** Its author, or an organizer, deleted it. */
  DELETED,
  /** Enough people reported it: hidden from everyone until a moderator decides. */
  HIDDEN,
  /** This reader reported it. */
  REPORTED,
  /** This reader blocked its author. */
  BLOCKED
}
