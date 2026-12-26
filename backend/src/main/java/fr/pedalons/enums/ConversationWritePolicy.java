package fr.pedalons.enums;

/** Who, among the readers, writes (docs/LEDGER_*.md MSG-1). Stored by name: never rename a value. */
public enum ConversationWritePolicy {
  /** Whoever reads. */
  READERS,
  /** The team's organizers and administrators. */
  ORGANIZERS,
  /** The team's administrators; on a channel of the site, the platform's. */
  ADMINS,
  /** The managers of the conversation. */
  MANAGERS
}
