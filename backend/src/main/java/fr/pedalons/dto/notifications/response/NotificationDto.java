package fr.pedalons.dto.notifications.response;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.notification.Notification;
import fr.pedalons.domain.notification.NotificationEventEntry;
import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.NotificationChange;
import fr.pedalons.enums.NotificationSubjectType;
import fr.pedalons.enums.NotificationType;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/**
 * One inbox entry.
 *
 * <p>Structured, not pre-rendered: the client picks wording, icon and route from {@code type} and
 * {@code subjectType}, in its own language — the same contract as the error codes. The fields
 * describe the subject as it was when the notification was sent; the slugs still resolve after a
 * rename, through the slug redirects.
 */
@Schema(description = "A notification in the current user's inbox")
@ValidateSchema
public record NotificationDto(
    @Schema(description = "Notification identifier", required = true) String id,
    @Schema(description = "What happened", required = true) NotificationType type,
    @Schema(
            description =
                "Whether it counts as read: opened by the user, or expired (see expired). False"
                    + " exactly for the rows unreadCount counts and unreadOnly lists",
            required = true)
        boolean read,
    @Schema(
            description =
                "Whether its rendezvous has passed — the start of the ride or trip it is about,"
                    + " for a reminder, an announcement, a change or a cancellation; never for a"
                    + " post, a comment, an invitation or a report. An expired notification is no"
                    + " longer counted as unread, whether or not it was opened: show it as read"
                    + " and toned down. Computed by the server at the time of the response",
            required = true)
        boolean expired,
    @Schema(description = "When it was created", required = true) Instant createdAt,
    @Schema(
            description =
                "Display name of whoever caused it, when someone did (a scheduled publication has"
                    + " no actor)")
        @Nullable String actorName,
    @Schema(
            description =
                "User ID (TSID) of the person who wrote the message, on a RIDE_UPDATED whose"
                    + " changes are MESSAGE only — what reporting or blocking them needs; absent on"
                    + " every other notification. Since 22.13.0")
        @Nullable String actorId,
    @Schema(description = "Slug of the team it happened in", required = true) String teamSlug,
    @Schema(description = "Name of the team it happened in", required = true) String teamName,
    @Schema(
            description =
                "Kind of page the notification opens. TEAM on a RIDE_CANCELLED is a ride deleted"
                    + " or unpublished, whose page is gone: subjectName is still the ride's name,"
                    + " subjectSlug the team's; open the team's agenda",
            required = true)
        NotificationSubjectType subjectType,
    @Schema(
            description = "Slug of the ride, trip, post or route — of the team, for TEAM",
            required = true)
        String subjectSlug,
    @Schema(
            description = "Name of the ride, trip, post or route — of the team, for TEAM",
            required = true)
        String subjectName,
    @Schema(
            description =
                "Slug of the stage of the trip subjectSlug names whose thread the comment is on,"
                    + " for COMMENT_REPLY and COMMENT_ON_MY_PUBLICATION: open that stage rather"
                    + " than the trip. Absent for any other notification, and on those sent before"
                    + " 21.18.0")
        @Nullable String stageSlug,
    @Schema(
            description =
                "Date of the ride or trip, publication date of a post. For a ride, the start of"
                    + " the recipient's own group when it concerns them: the group they are"
                    + " registered to (reminder, cancellation, change), joined (RIDE_JOINED) or"
                    + " lost (RIDE_GROUP_REMOVED); the ride's otherwise")
        @Nullable Instant subjectDateTime,
    @Schema(
            description =
                "IANA zone subjectDateTime reads in — the subject's own, as RideDto.timezone: a"
                    + " rendezvous, shown in it with a mention when the reader's differs. Present"
                    + " when subjectDateTime is, except on notifications sent before 10.20.0, which"
                    + " read in the reader's zone",
            examples = "Asia/Tokyo")
        @Nullable String subjectTimezone,
    @Schema(
            description =
                "A short quote: the comment, for COMMENT_REPLY and COMMENT_ON_MY_PUBLICATION; the"
                    + " name of the group joined, for RIDE_JOINED; the whole message, as plain"
                    + " text, for a RIDE_UPDATED whose changes are MESSAGE")
        @Nullable String excerpt,
    @Schema(
            description =
                "What changed, for RIDE_UPDATED. MESSAGE, always alone, is not a change: the person"
                    + " named by actorName wrote to the people registered, and excerpt is their"
                    + " text. On a TEAM_INVITATION about a request to join: JOIN_REQUESTED"
                    + " (actorName asks to join), JOIN_ACCEPTED or JOIN_DECLINED (the reader's"
                    + " request), always alone, since 23.3.0. Empty otherwise",
            required = true)
        List<NotificationChange> changes) {

  /**
   * Expects the event join-fetched, and fanned out — only then is its snapshot set. {@code now} is
   * the instant the page's unread count was taken at, so {@code read} agrees with it row for row.
   */
  public static NotificationDto from(Notification notification, Instant now) {
    NotificationEventEntry event = notification.getEvent();
    boolean expired = notification.isExpired(now);
    return new NotificationDto(
        TsidUtils.toString(notification.getId()),
        notification.getType(),
        notification.getReadAt() != null || expired,
        expired,
        notification.getCreatedAt(),
        event.getActorName(),
        notification.changeList().contains(NotificationChange.MESSAGE) && event.getActorId() != null
            ? TsidUtils.toString(event.getActorId())
            : null,
        Objects.requireNonNull(event.getTeamSlug()),
        Objects.requireNonNull(event.getTeamName()),
        Objects.requireNonNull(event.getSubjectType()),
        Objects.requireNonNull(event.getSubjectSlug()),
        Objects.requireNonNull(event.getSubjectName()),
        event.getStageSlug(),
        notification.effectiveSubjectDateTime(),
        event.getSubjectTimezone(),
        event.getExcerpt(),
        notification.changeList());
  }
}
