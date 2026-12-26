package fr.pedalons.dto.teams.response;

import fr.pedalons.common.MarkdownExcerpt;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.team.TeamPage;
import fr.pedalons.dto.common.GeoJsonPoint;
import fr.pedalons.dto.common.asset.AssetDto;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.limits.response.PlannerQuotaDto;
import fr.pedalons.dto.pages.response.TeamPageSummaryDto;
import fr.pedalons.dto.places.response.PlaceDetailDto;
import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.TeamTier;
import fr.pedalons.enums.Visibility;
import fr.pedalons.service.asset.AssetService;
import fr.pedalons.service.common.ContentVisibilityRules;
import fr.pedalons.service.limits.TeamLimits;
import fr.pedalons.service.team.response.TeamAndRole;
import fr.pedalons.service.team.response.TeamStats;
import java.time.Instant;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.geolatte.geom.G2D;
import org.geolatte.geom.Point;
import org.jspecify.annotations.Nullable;

@Schema(description = "Detailed team information")
@ValidateSchema
public record TeamDetailDto(
    @Schema(description = "Team ID (TSID)", examples = "0h4a8xzk8jv80", required = true) String id,
    @Schema(description = "Team name", required = true) String name,
    @Schema(description = "Team URL slug", required = true) String slug,
    @Schema(description = "About page content", required = true) MediaDto about,
    @Nullable
        @Schema(
            description =
                "Plain-text opening of the about page, flattened and cut on a word boundary at"
                    + " about 200 characters. Null when the about page holds no text. Lets a team"
                    + " card render its two lines without parsing the markdown client-side.")
        String excerpt,
    @Nullable
        @Schema(
            description =
                "URL template of the team's logo, when it has one. Same picture as"
                    + " about.assets.logo, hoisted so a card does not have to walk the asset"
                    + " inventory to find it. Opaque URL: may carry a query string; substitute"
                    + " {size} only.")
        String logoUrl,
    @Schema(description = "Additional team pages") List<TeamPageSummaryDto> pages,
    @Schema(description = "Whether the team is public", required = true) Visibility visibility,
    @Schema(description = "Trips enabled", required = true) boolean enableTrips,
    @Schema(description = "Ads enabled", required = true) boolean enableAds,
    @Schema(description = "Posts enabled", required = true) boolean enablePosts,
    @Schema(description = "Rides enabled", required = true) boolean enableRides,
    @Schema(description = "Routes enabled", required = true) boolean enableRoutes,
    @Schema(
            description =
                "Whether the member directory is readable by every member and not just by"
                    + " administrators. Clients use it to decide whether to offer the directory at"
                    + " all: an entry that always leads to a 403 is worse than no entry. Organisers"
                    + " see the directory whatever its value, but only get each member's role and"
                    + " join date when it is true.",
            required = true)
        boolean enableMemberDirectory,
    @Schema(
            description =
                "Whether ride groups carry a maximum size. Clients hide the size field when false;"
                    + " the ride DTOs then carry null maxParticipants and false full. Only the"
                    + " team's administrators change it (PUT /teams/{slug}).",
            required = true)
        boolean enableGroupCapacity,
    @Schema(
            description =
                "Whether a ride group may have a capitaine. Clients hide the capitaine picker when"
                    + " false; RideGroupDto.leader is then null. Only the team's administrators"
                    + " change it (PUT /teams/{slug}).",
            required = true)
        boolean enableGroupLeader,
    @Schema(
            description =
                "Whether captains and organizers may tell, after a ride, who came and how it went."
                    + " Clients hide the after-ride section when false. Since 23.5.0",
            required = true)
        boolean enableRideStories,
    @Schema(
            description =
                "Whether the team's rides have discussions, and their groups channels, instead of"
                    + " comments. Set by the platform's administrators. Since 23.8.0",
            required = true)
        boolean messagingEnabled,
    @Schema(
            description =
                "Whether captains and organizers may tick, at the start of a ride, who is there."
                    + " Since 23.6.0",
            required = true)
        boolean enableRollCall,
    @Schema(
            description =
                "Whether a new post starts signed by the team rather than by its author — the"
                    + " initial value of the editor's « on behalf of the team » box.",
            required = true)
        boolean postsAsTeamByDefault,
    @Nullable
        @Schema(
            description =
                "Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds"
                    + " that require it, removed later.",
            deprecated = true)
        Boolean visibilityEditable,
    @Schema(
            description =
                "Whether any domain user can join this team freely. Only meaningful for a public"
                    + " or unlisted team; set by the team's admins through TeamRequest.joinable.",
            required = true)
        boolean joinable,
    @Nullable
        @Schema(
            description =
                "Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds"
                    + " that require it, removed later.",
            deprecated = true)
        Boolean addMemberAllowed,
    @Nullable
        @Schema(
            description =
                "Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds"
                    + " that require it, removed later.",
            deprecated = true)
        Boolean enableRoutePlanner,
    @Schema(description = "Number of team members", required = true) long memberCount,
    @Schema(
            description =
                "Rides of this team dated in the future that the caller may open. Follows the same"
                    + " visibility rules as the ride listing, so it never announces more than the"
                    + " caller can actually see.",
            required = true)
        long upcomingRideCount,
    @Schema(
            description =
                "Routes of this team the caller may open, under the same visibility rules as the"
                    + " route listing.",
            required = true)
        long routeCount,
    @Schema(
            description =
                "Trips of this team starting in the future that the caller may open, under the"
                    + " same visibility rules as the trip listing. 0 when trips are disabled.",
            required = true)
        long upcomingTripCount,
    @Schema(
            description =
                "Published posts of this team dated within the last 7 days (and not in the"
                    + " future) that the caller may open, under the same visibility rules as the"
                    + " post listing. Feeds the activity line of a member's team card. 0 when"
                    + " posts are disabled.",
            required = true)
        long recentPostCount,
    @Nullable
        @Schema(
            description =
                "Members per role. Only for the team's administrators (platform admins included):"
                    + " null for everyone else, and in the team listings.")
        MemberCountByRoleDto memberCountByRole,
    @Nullable
        @Schema(
            description =
                "Current user's role (null if not a member). The real membership, platform admins"
                    + " included: their extra rights come from the platform role of /api/me, not"
                    + " from this field.")
        TeamRole role,
    @Schema(
            description =
                "What the caller may create in the team, or change of it: role and scopes of the"
                    + " token crossed by the server. An application reads this, not role, to know"
                    + " which of its calls would be accepted.",
            required = true)
        TeamPermissionsDto permissions,
    @Schema(description = "Team creation timestamp", required = true) Instant createdAt,
    @Nullable
        @Schema(
            description = "Team location coordinates [longitude, latitude]",
            implementation = GeoJsonPoint.class)
        Point<G2D> geometry,
    @Schema(
            description =
                "The team's IANA zone: the one its rides, trips and posts fall back on when no"
                    + " place locates them. Administrators change it through TeamRequest.timezone.",
            examples = "Europe/Paris",
            required = true)
        String timezone,
    @Schema(
            description =
                "The visibilities the team accepts for each type of content: what a creation form"
                    + " offers. The same for every caller who may read the team — the server"
                    + " still decides who may write. Every team, private included, may publish as"
                    + " TEAM, PUBLIC_UNLISTED or PUBLIC (in a private team the last two mean"
                    + " readable by link only); ads stay TEAM.",
            required = true)
        ContentVisibilitiesDto allowedContentVisibilities,
    @Schema(
            description =
                "The visibility a creation form starts from: the team's own, so TEAM for a private"
                    + " team. Not for ads, which are always TEAM.",
            required = true)
        Visibility defaultContentVisibility,
    @Nullable
        @Schema(
            description =
                "Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds"
                    + " that require it, removed later.",
            deprecated = true)
        Boolean publicContentAllowed,
    @Schema(
            description =
                "The team's plan, set by a platform admin only. FREE caps the members and the"
                    + " route planner saves, UNLOCKED lifts both caps.",
            required = true)
        TeamTier tier,
    @Nullable
        @Schema(
            description =
                "The most members the team may hold, pending invitations included; null when"
                    + " unlimited. Compare with memberCount.",
            examples = "25")
        Integer memberLimit,
    @Nullable
        @Schema(
            description =
                "Where the team's route planner quota stands this month: the saves of a track drawn"
                    + " on the map, against the plan's limit (null when unlimited). Only for a"
                    + " caller who may create routes in the team, and only when one team is read:"
                    + " null for everyone else and in the team listings. Clients show no counter;"
                    + " they close « draw on the map » when used >= limit already.")
        PlannerQuotaDto plannerQuota,
    @Nullable
        @Schema(
            description =
                "Default start place of a new ride. Places are organizer-only data: filled only"
                    + " when one team is read by someone who may list its places, null for everyone"
                    + " else and in the team listings.")
        PlaceDetailDto defaultStartPlace,
    @Nullable
        @Schema(
            description =
                "Default end place of a new ride. Same visibility rule as defaultStartPlace.")
        PlaceDetailDto defaultEndPlace,
    @Nullable
        @Schema(
            description =
                "Where the caller's own request to join stands, for a signed-in non-member:"
                    + " PENDING, or DECLINED with the date from which they may ask again. Null"
                    + " otherwise. Read on a single team only. Since 23.4.0")
        JoinRequestDto joinRequest) {
  public static TeamDetailDto from(
      TeamAndRole teamAndRole,
      TeamPermissionsDto permissions,
      AssetService assetService,
      boolean seeAllPages,
      TeamLimits limits) {
    return from(teamAndRole, permissions, assetService, seeAllPages, TeamStats.EMPTY, limits);
  }

  /**
   * @param permissions the caller's rights in the team, from {@code TeamPermissions.of} — role and
   *     the session's scopes, no query (docs/LEDGER_*.md API-279)
   * @param stats the content counters, bulk-loaded for the whole page by {@code TeamStatsRepository}
   *     — never fetched here, or a directory of thirty teams would run sixty queries
   */
  public static TeamDetailDto from(
      TeamAndRole teamAndRole,
      TeamPermissionsDto permissions,
      AssetService assetService,
      boolean seeAllPages,
      TeamStats stats,
      TeamLimits limits) {
    return from(teamAndRole, permissions, assetService, seeAllPages, stats, null, limits, null);
  }

  /**
   * @param seeAllPages whether every additional page goes into the menu, drafts and members-only
   *     ones included: a platform admin opening the team. Never changes {@code role}, which is the
   *     caller's real one (docs/LEDGER_*.md API-137)
   * @param memberCountByRole the split of the members per role, loaded only for an administrator;
   *     null leaves it out
   * @param limits the caps of the team's plan, from {@code PlanLimits.forTeam} — computed from the
   *     team alone, no query
   * @param plannerQuota the team's planner quota this month, from {@code PlannerQuota.teamQuota} —
   *     one query, so for a single team read by someone who may create routes in it; null otherwise
   */
  public static TeamDetailDto from(
      TeamAndRole teamAndRole,
      TeamPermissionsDto permissions,
      AssetService assetService,
      boolean seeAllPages,
      TeamStats stats,
      @Nullable MemberCountByRoleDto memberCountByRole,
      TeamLimits limits,
      @Nullable PlannerQuotaDto plannerQuota) {
    return from(
        teamAndRole,
        permissions,
        assetService,
        seeAllPages,
        stats,
        memberCountByRole,
        limits,
        plannerQuota,
        false,
        null);
  }

  /**
   * @param withPlaces whether the caller may list the team's places: only then are the default
   *     places rendered (places are organizer-only data)
   */
  public static TeamDetailDto from(
      TeamAndRole teamAndRole,
      TeamPermissionsDto permissions,
      AssetService assetService,
      boolean seeAllPages,
      TeamStats stats,
      @Nullable MemberCountByRoleDto memberCountByRole,
      TeamLimits limits,
      @Nullable PlannerQuotaDto plannerQuota,
      boolean withPlaces,
      @Nullable JoinRequestDto joinRequest) {
    Team team = teamAndRole.team();
    List<TeamPageSummaryDto> pages =
        team.getAdditionalPages().stream()
            .filter(page -> isListed(page, team, teamAndRole.teamRole(), seeAllPages))
            .map(TeamPageSummaryDto::from)
            .toList();
    // Built once: the excerpt and the logo are read back out of it rather than re-walking the
    // about page and its assets.
    MediaDto about = MediaDto.from(team.getAboutPage(), assetService);
    AssetDto logo = about.assets().logo();
    return new TeamDetailDto(
        TsidUtils.toString(team.getId()),
        team.getName(),
        team.getSlug(),
        about,
        MarkdownExcerpt.of(about.markdown()),
        logo != null ? logo.imageUrl() : null,
        pages,
        team.getVisibility(),
        team.isEnableTrips(),
        team.isEnableAds(),
        team.isEnablePosts(),
        team.isEnableRides(),
        team.isEnableRoutes(),
        team.isEnableMemberDirectory(),
        team.isEnableGroupCapacity(),
        team.isEnableGroupLeader(),
        team.isEnableRideStories(),
        team.isMessagingEnabled() && !team.getDomain().isMessagingSuspended(),
        team.isEnableRollCall(),
        team.isPostsAsTeamByDefault(),
        true,
        team.isJoinable(),
        true,
        true,
        teamAndRole.memberCount(),
        stats.upcomingRideCount(),
        stats.routeCount(),
        stats.upcomingTripCount(),
        stats.recentPostCount(),
        memberCountByRole,
        // The real role, null for a non-member — a platform admin included (docs/LEDGER_*.md
        // API-137). Clients add the platform role of /me for the rights it grants.
        teamAndRole.teamRole(),
        permissions,
        team.getCreatedAt(),
        team.getGeometry(),
        team.getTimezone(),
        // From the team alone, so no query whatever the page: the rule its writes validate
        // against (docs/LEDGER_*.md API-176).
        ContentVisibilitiesDto.of(team),
        ContentVisibilityRules.defaultVisibility(team),
        true,
        team.getTier(),
        limits.memberLimit(),
        plannerQuota,
        withPlaces && team.getDefaultStartPlace() != null
            ? PlaceDetailDto.from(team.getDefaultStartPlace())
            : null,
        withPlaces && team.getDefaultEndPlace() != null
            ? PlaceDetailDto.from(team.getDefaultEndPlace())
            : null,
        joinRequest);
  }

  /**
   * Whether the caller may see this page in the team's menu — the rule of {@code
   * TeamPageService.listPages} (TeamEntityRepository's listing clauses), applied to the pages the
   * team already holds. Without it every visitor, anonymous included, received the title and slug
   * of the members-only pages and the drafts; only their content was guarded.
   */
  static boolean isListed(TeamPage page, Team team, @Nullable TeamRole role, boolean seeAllPages) {
    if (seeAllPages) {
      return true;
    }
    boolean moderator = role == TeamRole.ORGANIZER || role == TeamRole.ADMIN;
    if (page.getModerationHiddenAt() != null && !moderator) {
      return false;
    }
    boolean live = page.getStatus() == Status.PUBLISHED || page.getStatus() == Status.CANCELLED;
    if (role == TeamRole.ADMIN) {
      return true;
    }
    if (role != null) {
      return live;
    }
    return live
        && team.getVisibility() != Visibility.TEAM
        && page.getVisibility() == Visibility.PUBLIC;
  }
}
