package fr.pedalons.service.messaging;

/**
 * The proof that the caller may also write in it: see {@link ReadableConversation}. The state can
 * still change until the row is locked, which {@code ConversationRepository.lock} rereads.
 */
public final class WritableConversation {

  private final ReadableConversation readable;

  WritableConversation(ReadableConversation readable) {
    this.readable = readable;
  }

  public Long id() {
    return readable.id();
  }

  public ReadableConversation readable() {
    return readable;
  }
}
