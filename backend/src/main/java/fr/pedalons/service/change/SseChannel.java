package fr.pedalons.service.change;

import java.util.concurrent.CompletionStage;

/**
 * What the {@link ChangeHub} needs from a client stream, so that the hub does not depend on the
 * JAX-RS SSE types (and can be tested without a server).
 */
public interface SseChannel {

  /** Sends a named event; the stage fails if the client is gone. */
  CompletionStage<?> send(String event, String id, String data);

  /** Sends a comment line ({@code : text}), the keep-alive. */
  CompletionStage<?> comment(String text);

  boolean isClosed();

  void close();
}
