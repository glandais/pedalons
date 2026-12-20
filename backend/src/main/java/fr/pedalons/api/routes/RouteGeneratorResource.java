package fr.pedalons.api.routes;

import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.dto.routes.request.RouteGeneratorRequest;
import fr.pedalons.dto.routes.request.SaveGeneratedRouteRequest;
import fr.pedalons.dto.routes.response.RouteDto;
import fr.pedalons.dto.routes.response.RouteGeneratorCatalogResponse;
import fr.pedalons.dto.routes.response.RouteGeneratorResponse;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.enums.RouteGeneratorType;
import fr.pedalons.service.route.network.RouteGeneratorCatalogService;
import fr.pedalons.service.route.network.RouteGeneratorService;
import fr.pedalons.service.route.network.RouteProposalSaveService;
import fr.pedalons.service.security.annotation.RequiresScope;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.enums.ParameterIn;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.parameters.Parameter;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponses;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import org.jspecify.annotations.Nullable;

@Path("/api/teams/{teamSlug}/route-generator")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RolesAllowed("user")
@Tag(name = "Route generator", description = "Routes that favour the roads a team already rides")
public class RouteGeneratorResource {

  @Inject RouteGeneratorService routeGeneratorService;
  @Inject RouteGeneratorCatalogService catalogService;
  @Inject RouteProposalSaveService proposalSaveService;

  @POST
  @RequiresScope(OAuthScope.CONTENT)
  @Operation(
      operationId = "generateRoutes",
      summary = "Propose routes that favour the team's own roads",
      description =
          "Proposes one to three routes, loops or one-way, from the roads a route of the team"
              + " already rides (prepared every night for the generator) and the rest of the map:"
              + " the cursor `discovery` goes from the team's roads only (0) to no preference (1),"
              + " default 0.25. The engine is osm-route-details and covers one region for now"
              + " (GENERATOR_OUT_OF_COVERAGE elsewhere); each route was checked by an independent"
              + " checker of the engine and by a geometric sanity check here. Ascent and descent"
              + " are computed from the fast elevation profile and are absent when it was not ready"
              + " in time. Same rights as the route planner: the caller must be allowed to create"
              + " routes in the team and the team must have its route planner on"
              + " (ROUTE_PLANNER_DISABLED otherwise). Nothing is stored, no routing provider is"
              + " called and nothing is counted, but a team whose planner quota of the month is"
              + " spent is refused (PLANNER_QUOTA_REACHED, 403, scope TEAM). Failures have their"
              + " own codes, all 400: GENERATOR_START_TOO_FAR and GENERATOR_END_TOO_FAR (no"
              + " suitable road near), GENERATOR_DISTANCE_TOO_SHORT, GENERATOR_NETWORK_TOO_SMALL,"
              + " GENERATOR_OUT_OF_COVERAGE, GENERATOR_NETWORK_NOT_READY (the team's roads are not"
              + " prepared yet; discovery needs no preparation) and GENERATOR_NO_ROUTE. At most 30"
              + " requests per user in 15 minutes (ROUTE_GENERATOR_RATE_LIMITED, 429 with"
              + " Retry-After); ROUTE_GENERATOR_BUSY (503) when the engine has no free slot or took"
              + " too long, GENERATOR_UNAVAILABLE (503) when it is off or unreachable.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Routes proposed",
        content = @Content(schema = @Schema(implementation = RouteGeneratorResponse.class))),
    @APIResponse(
        responseCode = "400",
        description =
            "Invalid request, planner disabled (ROUTE_PLANNER_DISABLED), or no route"
                + " (GENERATOR_START_TOO_FAR, GENERATOR_END_TOO_FAR, GENERATOR_DISTANCE_TOO_SHORT,"
                + " GENERATOR_NETWORK_TOO_SMALL, GENERATOR_OUT_OF_COVERAGE,"
                + " GENERATOR_NETWORK_NOT_READY, GENERATOR_NO_ROUTE)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description =
            "User may not create routes in the team, or the team's planner quota of the month is"
                + " spent (PLANNER_QUOTA_REACHED)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team not found in this domain",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "429",
        description =
            "Too many requests (ROUTE_GENERATOR_RATE_LIMITED); Retry-After gives the seconds",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "503",
        description =
            "The engine has no free slot or took too long (ROUTE_GENERATOR_BUSY), or is off or"
                + " unreachable (GENERATOR_UNAVAILABLE)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response generate(
      @PathParam("teamSlug") String teamSlug, @Valid @NotNull RouteGeneratorRequest request) {
    return Response.ok(routeGeneratorService.generate(teamSlug, request)).build();
  }

  @GET
  @RequiresScope(OAuthScope.CONTENT)
  @Path("/catalog")
  @Operation(
      operationId = "getRouteGeneratorCatalog",
      summary = "The loops the generator prepared during the night from the team's usual start",
      description =
          "Every night, for the usual start of the team (its default start place, otherwise its"
              + " location), the generator prepares one loop per bearing (8), per distance band"
              + " (50, 80 and 110 km by default) and per ride type (ROAD, and GRAVEL when the team"
              + " rides gravel or MTB routes), kept among several generations as the one with the"
              + " smallest share of the team's roads, at the default cursor: routes unlike the"
              + " ones the team already rides, the team's roads first all the same. This returns"
              + " those of the ride type asked (ROAD by default; MTB has none) and of the band"
              + " nearest the distance asked (10 to 200 km, 50 by default). Empty when nothing is"
              + " prepared: the catalog is off, the start moved since the night, a new team."
              + " Instant: nothing is computed, no engine is called, nothing is counted and there"
              + " is no rate limit; the rights are those of the generation (the caller must be"
              + " allowed to create routes in the team, ROUTE_PLANNER_DISABLED when the generator"
              + " is off, PLANNER_QUOTA_REACHED when the team's planner quota of the month is"
              + " spent). Only the team's own routes, never another team's.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "The prepared loops, possibly none",
        content = @Content(schema = @Schema(implementation = RouteGeneratorCatalogResponse.class))),
    @APIResponse(
        responseCode = "400",
        description =
            "Distance out of bounds (VALIDATION) or generator off (ROUTE_PLANNER_DISABLED)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description =
            "User may not create routes in the team, or the team's planner quota of the month is"
                + " spent (PLANNER_QUOTA_REACHED)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team not found in this domain",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response catalog(
      @PathParam("teamSlug") String teamSlug,
      @Parameter(in = ParameterIn.QUERY, description = "Ride type, ROAD by default")
          @QueryParam("type")
          @Nullable RouteGeneratorType type,
      @Parameter(
              in = ParameterIn.QUERY,
              description = "Wished distance in kilometres, 10 to 200, 50 by default")
          @QueryParam("distanceKm")
          @Nullable Double distanceKm) {
    return Response.ok(catalogService.catalog(teamSlug, type, distanceKm)).build();
  }

  @POST
  @Path("/routes")
  @RequiresScope(OAuthScope.CONTENT)
  @Operation(
      operationId = "saveGeneratedRoute",
      summary = "Save a proposal of the generator as a route",
      description =
          "The body carries the request of generateRoutes and the fingerprint of the chosen"
              + " candidate. The server computes the generation again, which costs one request of"
              + " the shared window of 30 per 15 minutes and the time of a generation, and saves"
              + " the proposal whose fingerprint matches as a new route. Otherwise 409"
              + " ROUTE_PROPOSAL_CHANGED and nothing is stored (the team's roads prepared again in"
              + " the night, a new engine, an unpaved share searched for in limited time). The save"
              + " counts one planner save of the team, like the site's (PLANNER_QUOTA_REACHED, 403,"
              + " scope TEAM, once the quota is spent). Visibility defaults to TEAM in a private"
              + " team and PUBLIC_UNLISTED otherwise. Same rights as createRoute; the failures of"
              + " generateRoutes apply.")
  @APIResponses({
    @APIResponse(
        responseCode = "201",
        description = "Route created",
        content = @Content(schema = @Schema(implementation = RouteDto.class))),
    @APIResponse(
        responseCode = "400",
        description =
            "Invalid request (VALIDATION, INVALID_VISIBILITY), planner disabled"
                + " (ROUTE_PLANNER_DISABLED), or a failure of the generation (GENERATOR_*)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description =
            "User may not create routes in the team, or the team's planner quota of the month is"
                + " spent (PLANNER_QUOTA_REACHED)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team not found in this domain",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "409",
        description = "The proposal is no longer among the proposals (ROUTE_PROPOSAL_CHANGED)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "429",
        description =
            "Too many requests (ROUTE_GENERATOR_RATE_LIMITED); Retry-After gives the seconds",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "503",
        description =
            "The engine has no free slot or took too long (ROUTE_GENERATOR_BUSY), or is off or"
                + " unreachable (GENERATOR_UNAVAILABLE)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response save(
      @PathParam("teamSlug") String teamSlug, @Valid @NotNull SaveGeneratedRouteRequest request) {
    return Response.status(Response.Status.CREATED)
        .entity(proposalSaveService.saveGenerated(teamSlug, request))
        .build();
  }
}
