package fr.pedalons.service.messaging;

import fr.pedalons.domain.messaging.Conversation;

/**
 * The proof that the caller of this request may read this conversation (docs/LEDGER_*.md MSG-1).
 *
 * <p>The message queries take nothing else, and the constructor is only reachable from this
 * package, where {@link ConversationAccess} is the one class allowed to call it ({@code
 * ArchitectureTest}). Valid for the request it was made in: never keep one in a cache or a field.
 */
public final class ReadableConversation {

  private final Conversation conversation;
  private final long firstVisibleSeq;
  private final boolean organizer;
  private final boolean writable;

  ReadableConversation(
      Conversation conversation, long firstVisibleSeq, boolean organizer, boolean writable) {
    this.conversation = conversation;
    this.firstVisibleSeq = firstVisibleSeq;
    this.organizer = organizer;
    this.writable = writable;
  }

  public Long id() {
    return conversation.getId();
  }

  /** The first message the caller may see: where a guest of a private channel came in. */
  public long firstVisibleSeq() {
    return firstVisibleSeq;
  }

  /** The caller organizes the conversation's team: they delete the messages of others in it. */
  public boolean isOrganizer() {
    return organizer;
  }

  /** What {@link ConversationAccess#requireWritable} would answer, to tell a client. */
  public boolean isWritable() {
    return writable;
  }

  Conversation conversation() {
    return conversation;
  }
}
