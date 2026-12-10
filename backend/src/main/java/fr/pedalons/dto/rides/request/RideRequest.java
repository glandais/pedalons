package fr.pedalons.dto.rides.request;

import fr.pedalons.dto.common.EventDateTime;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.common.request.WithVisibility;
import fr.pedalons.dto.validation.AcceptableText;
import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.Visibility;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "Ride request")
@ValidateSchema
public record RideRequest(
    @Schema(description = "Ride name", examples = "Sunday Morning Ride", required = true)
        @NotBlank
        @Size(min = 3, max = 200)
        @AcceptableText
        String name,
    @Schema(description = "Ride media", required = true) @Valid MediaDto media,
    @Schema(
            description =
                "Ride date/time: a wall time without offset, read in the ride's zone (start place,"
                    + " else the first route of its groups, else team).",
            required = true)
        EventDateTime dateTime,
    @Schema(description = "Ride status", required = true) Status status,
    @Schema(description = "Visibility level", required = true) Visibility visibility,
    @Nullable @Schema(description = "Start place ID (TSID)") String startPlaceId,
    @Nullable @Schema(description = "End place ID (TSID)") String endPlaceId,
    @Nullable
        @Schema(
            description =
                "Publication time (for scheduled publishing), a wall time in the ride's zone like"
                    + " dateTime.")
        EventDateTime publishAt,
    @Schema(description = "Ride groups to create", required = true)
        List<@Valid GroupRequest> groups,
    @Nullable
        @Schema(
            description =
                "IDs (TSID) of the team's RIDE tags the ride carries, replacing the whole set — at"
                    + " most 10, each a tag of this team and of kind RIDE, else 400 (TAG_INVALID,"
                    + " TOO_MANY_TAGS). An empty list removes them all. Omitted: none on a"
                    + " creation, left as they are on an update.")
        List<String> tagIds,
    @Nullable
        @Schema(
            description =
                "ID (TSID) of the team's template the ride is created from. On a creation, raises"
                    + " the template's nextNumber by one when it has one. On an update, attaches"
                    + " the ride to that template when it is not already (same nextNumber raise);"
                    + " omitted, it never detaches. Ignored when the template no longer exists or"
                    + " is another team's.")
        String templateId,
    @Nullable
        @Schema(
            description =
                "When the ride is not TEAM and uses TEAM routes (its groups'), the save is"
                    + " refused with INCOMPATIBLE_VISIBILITY, listing them. Replayed with true, it"
                    + " raises those routes to PUBLIC_UNLISTED in the same transaction, then saves."
                    + " Omitted or false: refused as before.")
        Boolean alignVisibility,
    @Nullable
        @Schema(
            description =
                "The RideDto.version the caller last read. On an update, when it is no longer the"
                    + " ride's (someone saved it since, or a scheduled publication ran), the save"
                    + " is refused with 409 RIDE_VERSION_CONFLICT and nothing changes. Omitted: no"
                    + " check, the last save wins. Ignored on a creation.")
        Long expectedVersion,
    @Nullable
        @Schema(
            description =
                "Routes the caller made for this ride from the ride sheet. Each one that one of"
                    + " this request's groups names, that was created by the caller and that is"
                    + " made for no ride yet is marked as made for this ride"
                    + " (RouteDto.createdForRideId), once and for good. Any other is ignored,"
                    + " without error. Omitted or empty: nothing. At most 50.")
        @Size(max = 50)
        List<@NotBlank @Size(max = 200) String> createdRouteSlugs)
    implements WithVisibility {

  /** Without the routes made for the ride: the shape this record had before API-246. */
  public RideRequest(
      String name,
      MediaDto media,
      EventDateTime dateTime,
      Status status,
      Visibility visibility,
      @Nullable String startPlaceId,
      @Nullable String endPlaceId,
      @Nullable EventDateTime publishAt,
      List<GroupRequest> groups,
      @Nullable List<String> tagIds,
      @Nullable String templateId,
      @Nullable Boolean alignVisibility,
      @Nullable Long expectedVersion) {
    this(
        name,
        media,
        dateTime,
        status,
        visibility,
        startPlaceId,
        endPlaceId,
        publishAt,
        groups,
        tagIds,
        templateId,
        alignVisibility,
        expectedVersion,
        null);
  }

  /** Without the alignment: the shape this record had before docs/LEDGER_*.md API-176, lot 3. */
  public RideRequest(
      String name,
      MediaDto media,
      EventDateTime dateTime,
      Status status,
      Visibility visibility,
      @Nullable String startPlaceId,
      @Nullable String endPlaceId,
      @Nullable EventDateTime publishAt,
      List<GroupRequest> groups,
      @Nullable List<String> tagIds,
      @Nullable String templateId) {
    this(
        name,
        media,
        dateTime,
        status,
        visibility,
        startPlaceId,
        endPlaceId,
        publishAt,
        groups,
        tagIds,
        templateId,
        null,
        null);
  }

  /** Without the expected version: the shape this record had before WEB-253. */
  public RideRequest(
      String name,
      MediaDto media,
      EventDateTime dateTime,
      Status status,
      Visibility visibility,
      @Nullable String startPlaceId,
      @Nullable String endPlaceId,
      @Nullable EventDateTime publishAt,
      List<GroupRequest> groups,
      @Nullable List<String> tagIds,
      @Nullable String templateId,
      @Nullable Boolean alignVisibility) {
    this(
        name,
        media,
        dateTime,
        status,
        visibility,
        startPlaceId,
        endPlaceId,
        publishAt,
        groups,
        tagIds,
        templateId,
        alignVisibility,
        null);
  }

  /** Whether the TEAM routes of the ride are to be raised rather than refused (API-176). */
  public boolean alignsVisibility() {
    return Boolean.TRUE.equals(alignVisibility);
  }

  /** Without a template: the shape this record had before API-108. */
  public RideRequest(
      String name,
      MediaDto media,
      EventDateTime dateTime,
      Status status,
      Visibility visibility,
      @Nullable String startPlaceId,
      @Nullable String endPlaceId,
      @Nullable EventDateTime publishAt,
      List<GroupRequest> groups,
      @Nullable List<String> tagIds) {
    this(
        name,
        media,
        dateTime,
        status,
        visibility,
        startPlaceId,
        endPlaceId,
        publishAt,
        groups,
        tagIds,
        null,
        null,
        null);
  }
}
