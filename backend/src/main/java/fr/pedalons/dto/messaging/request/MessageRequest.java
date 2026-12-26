package fr.pedalons.dto.messaging.request;

import fr.pedalons.dto.validation.AcceptableText;
import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.service.messaging.MessageService;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "A message to send")
@ValidateSchema
public record MessageRequest(
    @Schema(
            description =
                "Drawn by the device for this message and kept until it is answered: sent again"
                    + " under the same id, it is still one message",
            required = true)
        @NotNull
        UUID clientId,
    @Schema(description = "The text, plain", required = true)
        @NotBlank
        @Size(max = MessageService.MAX_LENGTH)
        @AcceptableText
        String text,
    @Nullable @Schema(description = "Place (seq) of the message it answers") Long replyToSeq) {

  /** Without the text: a message must not end up in a log. */
  @Override
  public String toString() {
    return "MessageRequest[clientId=" + clientId + "]";
  }
}
