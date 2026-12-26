package fr.pedalons.dto.messaging.response;

import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.ConversationNotifyLevel;
import fr.pedalons.enums.ConversationReadPolicy;
import fr.pedalons.enums.ConversationState;
import java.time.Instant;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "A conversation the caller reads, and where they are in it")
@ValidateSchema
public record ConversationDto(
    @Schema(description = "Conversation ID (TSID)", required = true) String id,
    @Schema(description = "Slug of its team", required = true) String teamSlug,
    @Schema(description = "Name of its team", required = true) String teamName,
    @Schema(description = "Slug of the ride it is about", required = true) String rideSlug,
    @Schema(description = "Name of the ride it is about", required = true) String rideName,
    @Schema(description = "When that ride leaves", required = true) Instant rideDateTime,
    @Nullable @Schema(description = "ID (TSID) of the ride's group; null for the whole ride")
        String groupId,
    @Nullable
        @Schema(description = "Name of that group; null for the whole ride, or a deleted group")
        String groupName,
    @Schema(
            description = "Who reads it: TEAM, everybody in it; REGISTERED, the group's people",
            required = true)
        ConversationReadPolicy audience,
    @Nullable
        @Schema(description = "How many people read it, the caller included; absent from a list")
        Integer readerCount,
    @Schema(description = "OPEN, or closed by an organizer", required = true)
        ConversationState state,
    @Schema(
            description =
                "Whether the caller writes in it: false once closed, or 30 days after the ride",
            required = true)
        boolean canWrite,
    @Schema(
            description = "Whether the caller closes it and deletes anyone's message",
            required = true)
        boolean canModerate,
    @Schema(description = "Place of the last message", required = true) long lastSeq,
    @Schema(description = "Number of the last change, for sinceRev", required = true) long lastRev,
    @Schema(description = "Place of the last message the caller read", required = true)
        long lastReadSeq,
    @Schema(description = "How many messages they have not read", required = true) long unread,
    @Schema(
            description =
                "Whether it is about something they take part in: its unread messages count on the"
                    + " badge, the others only show a dot",
            required = true)
        boolean followed,
    @Schema(description = "What is pushed to them, their choice or the default", required = true)
        ConversationNotifyLevel notifyLevel,
    @Nullable @Schema(description = "Until when they paused the pushes of this conversation")
        Instant mutedUntil,
    @Nullable @Schema(description = "When the last message was sent") Instant lastMessageAt,
    @Nullable @Schema(description = "The last message; absent outside a list")
        MessageDto lastMessage) {}
