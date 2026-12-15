package fr.pedalons.dto.teams.response;

import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * What the caller may create in one team, or change of it, computed by the server
 * (docs/LEDGER_*.md API-279): the team's counterpart of the entities' {@code
 * ContentPermissionsDto}. Each flag crosses the caller's role with the scope of the session behind
 * the request, so an application's token never sees a control that would answer 403. Built by
 * {@code TeamPermissions} from the access checkers' own rules.
 *
 * <p>Carries no name, member id or role: only what the caller can do.
 */
@Schema(
    description =
        "What the caller may create in this team, or change of it, computed by the server from"
            + " the caller's role in the team and the scopes of the token: an application's token"
            + " that lacks the scope of the matching endpoint gets false, whatever the role. A"
            + " scope never grants a right the role does not hold. A creation flag is false when"
            + " its module is off, for a platform admin too (stricter than the server, which lets"
            + " a platform admin create content its listings then hide). Always present; all false"
            + " for an anonymous caller or a non-member.")
@ValidateSchema
public record TeamPermissionsDto(
    @Schema(
            description =
                "Whether the caller may create a ride (POST /teams/{slug}/rides): an organizer or a"
                    + " platform admin, rides and routes on, scope content.",
            required = true)
        boolean canCreateRide,
    @Schema(
            description =
                "Whether the caller may create a trip (POST /teams/{slug}/trips): an organizer or a"
                    + " platform admin, trips and routes on, scope content.",
            required = true)
        boolean canCreateTrip,
    @Schema(
            description =
                "Whether the caller may create a route (POST /teams/{slug}/routes): an organizer or"
                    + " a platform admin, routes on, scope content.",
            required = true)
        boolean canCreateRoute,
    @Schema(
            description =
                "Whether the caller may create a post (POST /teams/{slug}/posts): an organizer or a"
                    + " platform admin, posts on, scope content.",
            required = true)
        boolean canCreatePost,
    @Schema(
            description =
                "Whether the caller may create an ad (POST /teams/{slug}/classifieds): a member or"
                    + " a platform admin, ads on, scope participate.",
            required = true)
        boolean canCreateAd,
    @Schema(
            description =
                "Whether the caller may change the team (PUT /teams/{slug}) and its pages: an"
                    + " administrator of the team or a platform admin, scope team_admin. Inviting"
                    + " people or changing roles is never open to an application's token, whatever"
                    + " this says.",
            required = true)
        boolean canEditTeam) {

  /** Nothing: an anonymous caller, a non-member, or a token without the scopes. */
  public static final TeamPermissionsDto NONE =
      new TeamPermissionsDto(false, false, false, false, false, false);
}
