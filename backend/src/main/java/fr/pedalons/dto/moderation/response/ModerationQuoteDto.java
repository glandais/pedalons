package fr.pedalons.dto.moderation.response;

import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.service.messaging.MessageReports.Quoted;
import java.time.Instant;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "One message of what a report of a message quotes")
@ValidateSchema
public record ModerationQuoteDto(
    @Schema(description = "Name of its author when it was reported", required = true)
        String authorName,
    @Nullable
        @Schema(description = "Its text; null when the reporter did not see it (deleted, hidden)")
        String text,
    @Schema(description = "When it was sent", required = true) Instant sentAt,
    @Schema(description = "Whether it is the reported one", required = true) boolean reported) {

  public static ModerationQuoteDto from(Quoted quoted) {
    return new ModerationQuoteDto(
        quoted.authorName(), quoted.text(), quoted.sentAt(), quoted.reported());
  }
}
