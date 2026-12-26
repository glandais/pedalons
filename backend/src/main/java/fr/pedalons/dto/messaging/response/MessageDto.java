package fr.pedalons.dto.messaging.response;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.dto.users.response.PublicUserDto;
import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.MessageKind;
import fr.pedalons.enums.MessageMask;
import fr.pedalons.service.messaging.MessageService.MessageView;
import java.time.Instant;
import java.util.UUID;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "A message of a conversation, as this reader gets it")
@ValidateSchema
public record MessageDto(
    @Schema(description = "Message ID (TSID)", required = true) String id,
    @Schema(description = "Its place in the conversation, without a gap", required = true) long seq,
    @Schema(description = "Number of its last change", required = true) long rev,
    @Schema(description = "What it is", required = true) MessageKind kind,
    @Nullable @Schema(description = "Who wrote it; null for a line of the site itself")
        PublicUserDto author,
    @Nullable @Schema(description = "The id its author's device drew for it; to its author only")
        UUID clientId,
    @Nullable @Schema(description = "Its text, plain; null when mask says why it is not shown")
        String text,
    @Nullable @Schema(description = "Place of the message it answers") Long replyToSeq,
    @Schema(description = "When it was sent", required = true) Instant createdAt,
    @Nullable @Schema(description = "When its author last corrected it") Instant editedAt,
    @Nullable
        @Schema(
            description =
                "Why the text is not shown: DELETED, HIDDEN by reports, REPORTED by this reader, or"
                    + " BLOCKED, its author being someone they blocked")
        MessageMask mask) {

  public static MessageDto from(MessageView view) {
    return new MessageDto(
        TsidUtils.toString(view.id()),
        view.seq(),
        view.rev(),
        view.kind(),
        view.author() == null ? null : PublicUserDto.from(view.author()),
        view.clientId(),
        view.text(),
        view.replyToSeq(),
        view.createdAt(),
        view.editedAt(),
        view.mask());
  }

  /** Without the text: a message must not end up in a log. */
  @Override
  public String toString() {
    return "MessageDto[id=" + id + "]";
  }
}
