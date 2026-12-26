package fr.pedalons.enums;

/**
 * Who reads a conversation (docs/LEDGER_*.md MSG-1). Everywhere but in the last two, the audience
 * is computed from the rights of the moment and never copied. Stored by name: never rename a value.
 */
public enum ConversationReadPolicy {
  /** Every member of the team. */
  TEAM,
  /** The team's organizers and administrators. */
  ORGANIZERS,
  /** The team's administrators. */
  ADMINS,
  /** Who is registered to the ride, the group or the trip, and the team's organizers. */
  REGISTERED,
  /** The people listed in {@code conversation_members}. */
  MEMBERS,
  /** A channel of the site: the accounts that joined it, listed in {@code conversation_members}. */
  DOMAIN
}
