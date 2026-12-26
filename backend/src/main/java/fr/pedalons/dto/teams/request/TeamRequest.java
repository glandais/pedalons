package fr.pedalons.dto.teams.request;

import fr.pedalons.dto.common.GeoJsonPoint;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.validation.AcceptableText;
import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.Visibility;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.geolatte.geom.G2D;
import org.geolatte.geom.Point;
import org.jspecify.annotations.Nullable;

@Schema(description = "Team creation request")
@ValidateSchema
public record TeamRequest(
    @Schema(description = "Team name", examples = "Awesome Cycling Team", required = true)
        @NotBlank
        @Size(min = 1, max = 200)
        @AcceptableText
        String name,
    @Schema(description = "Media", required = true) @Valid MediaDto media,
    @Schema(
            description =
                "Team visibility. Any of the three, at creation and on update. Going private"
                    + " makes the team's public content team-only.",
            examples = "PUBLIC",
            required = true)
        Visibility visibility,
    @Schema(description = "Trips enabled for team", examples = "true", required = true)
        boolean enableTrips,
    @Schema(description = "Ads enabled for team", examples = "true", required = true)
        boolean enableAds,
    @Schema(description = "Posts enabled for team", examples = "true", required = true)
        boolean enablePosts,
    @Schema(description = "Rides enabled for team", examples = "true", required = true)
        boolean enableRides,
    @Schema(description = "Routes enabled for team", examples = "true", required = true)
        boolean enableRoutes,
    @Schema(
            description =
                "Member directory readable by every member, not just administrators. Organisers"
                    + " always see the directory; what this flag adds for them is the role and join"
                    + " date of each member.",
            examples = "false",
            required = true)
        boolean enableMemberDirectory,
    @Nullable
        @Schema(
            description =
                "Whether a new post starts signed by the team rather than by its author. Omitted:"
                    + " left as it is (on for a new team).")
        Boolean postsAsTeamByDefault,
    @Schema(
            description = "Team location coordinates [longitude, latitude]",
            implementation = GeoJsonPoint.class)
        @Nullable Point<G2D> geometry,
    @Nullable
        @Schema(
            description =
                "The team's IANA zone (Europe/Paris): the one its rides, trips and posts fall back"
                    + " on when no place locates them. Validated against the JDK's timezone"
                    + " database, else 400 INVALID_TIMEZONE. Omitted: Europe/Paris on a creation,"
                    + " left as it is on an update. Changing it keeps the wall time of the upcoming"
                    + " rides, trips and posts that no place locates.",
            examples = "Europe/Paris")
        @Size(max = 64)
        String timezone,
    @Nullable
        @Schema(
            description =
                "Whether anyone of the domain may join the team freely. Only meaningful for a"
                    + " public or unlisted team. Omitted: true on a creation, left as it is on an"
                    + " update.",
            examples = "true")
        Boolean joinable,
    @Nullable
        @Schema(
            description =
                "Default start place ID (TSID), a place of this team, else 404. Prefilled on a new"
                    + " ride. Null: none (on an update, clears it). Ignored on a creation.")
        String defaultStartPlaceId,
    @Nullable
        @Schema(
            description =
                "Default end place ID (TSID), a place of this team, else 404. Prefilled on a new"
                    + " ride. Null: none (on an update, clears it). Ignored on a creation.")
        String defaultEndPlaceId,
    @Nullable
        @Schema(
            description =
                "Whether ride groups carry a maximum size (GroupRequest.maxParticipants). Off: the"
                    + " size is hidden from every DTO, ignored on write (the stored values are"
                    + " kept) and never enforced. Omitted: true on a creation, left as it is on an"
                    + " update.",
            examples = "true")
        Boolean enableGroupCapacity,
    @Nullable
        @Schema(
            description =
                "Whether a ride group may have a capitaine (GroupRequest.leaderId,"
                    + " RideGroupDto.leader). Off: hidden, ignored on write (the stored values are"
                    + " kept), the capitaine is not notified. Omitted: true on a creation, left as"
                    + " it is on an update.",
            examples = "true")
        Boolean enableGroupLeader,
    @Nullable
        @Schema(
            description =
                "The team's meeting place, read on a creation only (ignored on an update). Creates"
                    + " a place of the team, usable as start and end, located at `geometry` of this"
                    + " request (without a position when it is absent), and sets it as the default"
                    + " start and end place. Null: no place is created.")
        @Valid
        TeamMeetingPlaceRequest meetingPlace,
    @Nullable
        @Schema(
            description =
                "Whether captains and organizers may tell, after a ride, who came and how it went."
                    + " Off: the texts already written are hidden but kept. Omitted: true on a"
                    + " creation, left as it is on an update. Since 23.5.0",
            examples = "true")
        Boolean enableRideStories,
    @Nullable
        @Schema(
            description =
                "Whether captains and organizers may tick, at the start of a ride, who is there."
                    + " Off: nothing shows; ticks already made are hidden, and still erased 30 days"
                    + " after the start. Omitted: false on a creation, left as it is on an update."
                    + " Since 23.6.0",
            examples = "true")
        Boolean enableRollCall) {

  /** Without {@code enableRollCall}: the shape this record had before it. */
  public TeamRequest(
      String name,
      MediaDto media,
      Visibility visibility,
      boolean enableTrips,
      boolean enableAds,
      boolean enablePosts,
      boolean enableRides,
      boolean enableRoutes,
      boolean enableMemberDirectory,
      @Nullable Boolean postsAsTeamByDefault,
      @Nullable Point<G2D> geometry,
      @Nullable String timezone,
      @Nullable Boolean joinable,
      @Nullable String defaultStartPlaceId,
      @Nullable String defaultEndPlaceId,
      @Nullable Boolean enableGroupCapacity,
      @Nullable Boolean enableGroupLeader,
      @Nullable TeamMeetingPlaceRequest meetingPlace,
      @Nullable Boolean enableRideStories) {
    this(
        name,
        media,
        visibility,
        enableTrips,
        enableAds,
        enablePosts,
        enableRides,
        enableRoutes,
        enableMemberDirectory,
        postsAsTeamByDefault,
        geometry,
        timezone,
        joinable,
        defaultStartPlaceId,
        defaultEndPlaceId,
        enableGroupCapacity,
        enableGroupLeader,
        meetingPlace,
        enableRideStories,
        null);
  }

  /** Without {@code enableRideStories}: the shape this record had before it. */
  public TeamRequest(
      String name,
      MediaDto media,
      Visibility visibility,
      boolean enableTrips,
      boolean enableAds,
      boolean enablePosts,
      boolean enableRides,
      boolean enableRoutes,
      boolean enableMemberDirectory,
      @Nullable Boolean postsAsTeamByDefault,
      @Nullable Point<G2D> geometry,
      @Nullable String timezone,
      @Nullable Boolean joinable,
      @Nullable String defaultStartPlaceId,
      @Nullable String defaultEndPlaceId,
      @Nullable Boolean enableGroupCapacity,
      @Nullable Boolean enableGroupLeader,
      @Nullable TeamMeetingPlaceRequest meetingPlace) {
    this(
        name,
        media,
        visibility,
        enableTrips,
        enableAds,
        enablePosts,
        enableRides,
        enableRoutes,
        enableMemberDirectory,
        postsAsTeamByDefault,
        geometry,
        timezone,
        joinable,
        defaultStartPlaceId,
        defaultEndPlaceId,
        enableGroupCapacity,
        enableGroupLeader,
        meetingPlace,
        null);
  }

  /** Without {@code meetingPlace}: the shape this record had before it. */
  public TeamRequest(
      String name,
      MediaDto media,
      Visibility visibility,
      boolean enableTrips,
      boolean enableAds,
      boolean enablePosts,
      boolean enableRides,
      boolean enableRoutes,
      boolean enableMemberDirectory,
      @Nullable Boolean postsAsTeamByDefault,
      @Nullable Point<G2D> geometry,
      @Nullable String timezone,
      @Nullable Boolean joinable,
      @Nullable String defaultStartPlaceId,
      @Nullable String defaultEndPlaceId,
      @Nullable Boolean enableGroupCapacity,
      @Nullable Boolean enableGroupLeader) {
    this(
        name,
        media,
        visibility,
        enableTrips,
        enableAds,
        enablePosts,
        enableRides,
        enableRoutes,
        enableMemberDirectory,
        postsAsTeamByDefault,
        geometry,
        timezone,
        joinable,
        defaultStartPlaceId,
        defaultEndPlaceId,
        enableGroupCapacity,
        enableGroupLeader,
        (TeamMeetingPlaceRequest) null);
  }

  /** Without the group toggles: the shape this record had before them. */
  public TeamRequest(
      String name,
      MediaDto media,
      Visibility visibility,
      boolean enableTrips,
      boolean enableAds,
      boolean enablePosts,
      boolean enableRides,
      boolean enableRoutes,
      boolean enableMemberDirectory,
      @Nullable Boolean postsAsTeamByDefault,
      @Nullable Point<G2D> geometry,
      @Nullable String timezone,
      @Nullable Boolean joinable,
      @Nullable String defaultStartPlaceId,
      @Nullable String defaultEndPlaceId) {
    this(
        name,
        media,
        visibility,
        enableTrips,
        enableAds,
        enablePosts,
        enableRides,
        enableRoutes,
        enableMemberDirectory,
        postsAsTeamByDefault,
        geometry,
        timezone,
        joinable,
        defaultStartPlaceId,
        defaultEndPlaceId,
        null,
        null,
        null);
  }

  /** Without default places: the shape this record had before them. */
  public TeamRequest(
      String name,
      MediaDto media,
      Visibility visibility,
      boolean enableTrips,
      boolean enableAds,
      boolean enablePosts,
      boolean enableRides,
      boolean enableRoutes,
      boolean enableMemberDirectory,
      @Nullable Boolean postsAsTeamByDefault,
      @Nullable Point<G2D> geometry,
      @Nullable String timezone,
      @Nullable Boolean joinable) {
    this(
        name,
        media,
        visibility,
        enableTrips,
        enableAds,
        enablePosts,
        enableRides,
        enableRoutes,
        enableMemberDirectory,
        postsAsTeamByDefault,
        geometry,
        timezone,
        joinable,
        null,
        null,
        null,
        null,
        null);
  }

  /** Without {@code joinable}: omitted, i.e. true on a creation and unchanged on an update. */
  public TeamRequest(
      String name,
      MediaDto media,
      Visibility visibility,
      boolean enableTrips,
      boolean enableAds,
      boolean enablePosts,
      boolean enableRides,
      boolean enableRoutes,
      boolean enableMemberDirectory,
      @Nullable Boolean postsAsTeamByDefault,
      @Nullable Point<G2D> geometry,
      @Nullable String timezone) {
    this(
        name,
        media,
        visibility,
        enableTrips,
        enableAds,
        enablePosts,
        enableRides,
        enableRoutes,
        enableMemberDirectory,
        postsAsTeamByDefault,
        geometry,
        timezone,
        null,
        null,
        null,
        null,
        null,
        null);
  }
}
