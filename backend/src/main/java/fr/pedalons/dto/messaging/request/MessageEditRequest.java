package fr.pedalons.dto.messaging.request;

import fr.pedalons.dto.validation.AcceptableText;
import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.service.messaging.MessageService;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "The corrected text of a message")
@ValidateSchema
public record MessageEditRequest(
    @Schema(description = "The text, plain", required = true)
        @NotBlank
        @Size(max = MessageService.MAX_LENGTH)
        @AcceptableText
        String text) {

  /** Without the text: a message must not end up in a log. */
  @Override
  public String toString() {
    return "MessageEditRequest[]";
  }
}
