package fr.pedalons.dto.moderation.request;

import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.ReportReason;
import fr.pedalons.enums.ReportTargetType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "A report of a comment, a publication, an ad, a route or a member")
@ValidateSchema
public record ReportRequest(
    @Schema(
            description =
                "The team the target belongs to. Its organizers and administrators moderate the"
                    + " report.",
            required = true)
        @NotBlank
        String teamSlug,
    @Schema(description = "What is reported", required = true) ReportTargetType targetType,
    @Schema(
            description =
                "ID (TSID) of the comment, message, publication, ad or route — or of the user for a"
                    + " MEMBER. Reporting a MESSAGE shows the moderators its text and that of the"
                    + " five messages before it",
            required = true)
        @NotBlank
        String targetId,
    @Schema(description = "Why", required = true) ReportReason reason,
    @Nullable
        @Schema(description = "Optional free text for the moderators, up to 500 characters")
        @Size(max = 500)
        String message,
    @Nullable
        @Schema(
            description =
                "For a MEMBER report only: ID of a notification of the reporter carrying a message"
                    + " that member wrote to the people registered to a ride (changes MESSAGE), of"
                    + " the same team. The moderators then read the message. Since 22.13.0")
        String notificationId,
    @Nullable
        @Schema(
            description =
                "For a MEMBER report only: ID of a pending request to join the team, made by that"
                    + " user (not a member). Team administrators only; the report, which quotes the"
                    + " request's message, is seen by them alone. Not with notificationId. Since"
                    + " 23.4.0")
        String joinRequestId,
    @Nullable
        @Schema(
            description =
                "For a MEMBER report only: ID of a ride group whose after-ride text that user wrote"
                    + " last, of the same team. The moderators then read the text. Not with"
                    + " notificationId nor joinRequestId. Since 23.5.0")
        String rideGroupId) {

  /** A report that quotes no after-ride text. */
  public ReportRequest(
      String teamSlug,
      ReportTargetType targetType,
      String targetId,
      ReportReason reason,
      @Nullable String message,
      @Nullable String notificationId,
      @Nullable String joinRequestId) {
    this(teamSlug, targetType, targetId, reason, message, notificationId, joinRequestId, null);
  }

  /** A report that quotes no message. */
  public ReportRequest(
      String teamSlug,
      ReportTargetType targetType,
      String targetId,
      ReportReason reason,
      @Nullable String message) {
    this(teamSlug, targetType, targetId, reason, message, null, null, null);
  }

  /** A report that quotes at most a message of a ride. */
  public ReportRequest(
      String teamSlug,
      ReportTargetType targetType,
      String targetId,
      ReportReason reason,
      @Nullable String message,
      @Nullable String notificationId) {
    this(teamSlug, targetType, targetId, reason, message, notificationId, null, null);
  }
}
