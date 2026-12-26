package fr.pedalons.enums;

/** What a listed person is in a conversation (docs/LEDGER_*.md MSG-1). Stored by name. */
public enum ConversationMembership {
  MEMBER(true),
  /** A member who also runs the conversation. */
  MANAGER(true),
  /** Invited, not in yet: reads nothing. */
  INVITED(false),
  /** Asked to join: reads nothing. */
  REQUESTED(false);

  private final boolean joined;

  ConversationMembership(boolean joined) {
    this.joined = joined;
  }

  public boolean isJoined() {
    return joined;
  }
}
