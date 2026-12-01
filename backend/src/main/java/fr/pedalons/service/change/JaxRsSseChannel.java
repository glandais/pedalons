package fr.pedalons.service.change;

import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.sse.OutboundSseEvent;
import jakarta.ws.rs.sse.Sse;
import jakarta.ws.rs.sse.SseEventSink;
import java.util.concurrent.CompletionStage;

/** {@link SseChannel} over a JAX-RS {@link SseEventSink}. */
final class JaxRsSseChannel implements SseChannel {

  private final SseEventSink sink;
  private final Sse sse;

  JaxRsSseChannel(SseEventSink sink, Sse sse) {
    this.sink = sink;
    this.sse = sse;
  }

  @Override
  public CompletionStage<?> send(String event, String id, String data) {
    OutboundSseEvent built =
        sse.newEventBuilder()
            .name(event)
            .id(id)
            // Already JSON: written as text, with no body writer to look up for the element type
            .mediaType(MediaType.TEXT_PLAIN_TYPE)
            .data(String.class, data)
            .build();
    return sink.send(built);
  }

  @Override
  public CompletionStage<?> comment(String text) {
    return sink.send(sse.newEventBuilder().comment(text).build());
  }

  @Override
  public boolean isClosed() {
    return sink.isClosed();
  }

  @Override
  public void close() {
    if (!sink.isClosed()) {
      try {
        sink.close();
      } catch (Exception e) {
        // already gone
      }
    }
  }
}
