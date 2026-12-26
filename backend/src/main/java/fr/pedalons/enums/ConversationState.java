package fr.pedalons.enums;

/** Whether a conversation takes messages (docs/LEDGER_*.md MSG-1). Stored by name. */
public enum ConversationState {
  OPEN,
  /** Read only: closed by an organizer. */
  LOCKED,
  /** Read only: its ride or trip is long over. */
  ARCHIVED
}
