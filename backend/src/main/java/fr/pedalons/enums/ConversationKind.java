package fr.pedalons.enums;

/** Where a conversation lives (docs/LEDGER_*.md MSG-1). Stored by name: never rename a value. */
public enum ConversationKind {
  /** On a ride, one of its groups, a trip or a stage. */
  CONTEXT,
  /** A channel of a team. */
  TEAM,
  /** A channel of the whole site. */
  PLATFORM,
  /** Between two members, or a few. */
  PRIVATE
}
