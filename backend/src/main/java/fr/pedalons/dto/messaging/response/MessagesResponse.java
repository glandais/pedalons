package fr.pedalons.dto.messaging.response;

import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.service.messaging.MessageService.Changes;
import fr.pedalons.service.messaging.MessageService.Page;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "Messages of a conversation: a page of them, or what changed since a rev")
@ValidateSchema
public record MessagesResponse(
    @Schema(
            description =
                "With sinceRev only: too much changed, or the client is ahead of the server. Drop"
                    + " everything held of this conversation and read its last page again; messages"
                    + " is then empty",
            required = true)
        boolean reset,
    @Schema(description = "What to pass as sinceRev next time", required = true) long rev,
    @Schema(
            description = "The first message still kept: nothing to ask for before it",
            required = true)
        long firstSeq,
    @Schema(description = "The last message", required = true) long lastSeq,
    @Schema(
            description =
                "A page: most recent first. Changes: in the order they happened, each message once,"
                    + " as it is now",
            required = true)
        List<MessageDto> messages) {

  public static MessagesResponse from(Page page) {
    return new MessagesResponse(
        false,
        page.rev(),
        page.firstSeq(),
        page.lastSeq(),
        page.messages().stream().map(MessageDto::from).toList());
  }

  public static MessagesResponse from(Changes changes) {
    return new MessagesResponse(
        changes.reset(),
        changes.rev(),
        changes.firstSeq(),
        changes.lastSeq(),
        changes.messages().stream().map(MessageDto::from).toList());
  }
}
