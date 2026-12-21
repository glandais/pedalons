package fr.pedalons.api.router;

import fr.pedalons.api.gpx.GpxUploads;
import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.dto.router.request.LineElevationRequest;
import fr.pedalons.dto.router.request.RouteMatchRequest;
import fr.pedalons.dto.router.request.RouterRequest;
import fr.pedalons.dto.router.response.GpxImportResponse;
import fr.pedalons.dto.router.response.LineElevationResponse;
import fr.pedalons.dto.router.response.RouteMatchResponse;
import fr.pedalons.dto.router.response.RouterEnginesResponse;
import fr.pedalons.dto.router.response.RouterResponse;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.service.router.GpxImportService;
import fr.pedalons.service.router.LineElevationService;
import fr.pedalons.service.router.RouteMatchService;
import fr.pedalons.service.router.RouterService;
import fr.pedalons.service.security.annotation.RequiresScope;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponses;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import org.jboss.resteasy.reactive.RestForm;
import org.jboss.resteasy.reactive.multipart.FileUpload;
import org.jspecify.annotations.Nullable;

@Path("/api/router")
@Produces(MediaType.APPLICATION_JSON)
@RolesAllowed("user")
@Tag(name = "Router", description = "Route calculation using the Stadia Maps routing API")
public class RouterResource {

  @Inject RouterService routerService;

  @Inject GpxImportService gpxImportService;

  @Inject LineElevationService lineElevationService;

  @Inject RouteMatchService routeMatchService;

  @POST
  @RequiresScope(OAuthScope.CONTENT)
  @Operation(
      summary = "Calculate route",
      description =
          "Calculate a route between two points using the Stadia Maps routing API, or, with engine"
              + " PEDALONS on a bicycle profile, the engine of osm-route-details, which falls back"
              + " silently on Stadia Maps when it cannot answer. Each call is"
              + " billed against a monthly quota, so the checks come first: with teamSlug, the"
              + " caller must be allowed to create routes in that team and the team must have the"
              + " route planner enabled; without it, the domain's GPX planner must be enabled."
              + " Otherwise ROUTE_PLANNER_DISABLED. Once the planner quota the save would draw on"
              + " is spent — the team's with teamSlug, the caller's own without — the calculation"
              + " is refused with PLANNER_QUOTA_REACHED (403); past the caller's calculations of"
              + " the UTC day, whatever the plan, with ROUTING_DAILY_LIMIT_REACHED (429,"
              + " Retry-After). Routing failures have their own codes: ROUTING_SEGMENT_TOO_LONG and"
              + " ROUTING_NO_ROUTE (400), ROUTING_QUOTA_EXCEEDED and ROUTING_UNAVAILABLE (503).")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Route calculated successfully",
        content = @Content(schema = @Schema(implementation = RouterResponse.class))),
    @APIResponse(
        responseCode = "400",
        description =
            "Invalid request parameters, planner disabled (ROUTE_PLANNER_DISABLED), segment too"
                + " long (ROUTING_SEGMENT_TOO_LONG) or no route between the points"
                + " (ROUTING_NO_ROUTE)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description =
            "User may not create routes in the team (FORBIDDEN), or the planner quota is spent"
                + " (PLANNER_QUOTA_REACHED, with PlannerQuotaDetails)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team not found in this domain",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "429",
        description =
            "Too many route calculations today (ROUTING_DAILY_LIMIT_REACHED); Retry-After gives"
                + " the seconds to the next UTC day",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "503",
        description =
            "Routing service unavailable (ROUTING_UNAVAILABLE) or its monthly quota is spent"
                + " (ROUTING_QUOTA_EXCEEDED)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response route(@Valid RouterRequest request) {
    RouterResponse resp = routerService.getRoute(request);
    return Response.ok(resp).build();
  }

  @GET
  @RequiresScope(OAuthScope.CONTENT)
  @Path("/engines")
  @Operation(
      operationId = "routerEngines",
      summary = "List the routing engines on offer",
      description =
          "The engines the planner can ask for a leg and the profiles each calculates. STADIA is"
              + " always there with every profile; PEDALONS (BIKE, FASTBIKE, GRAVEL and MTB) only"
              + " when the service behind it is configured and announces itself ready, read on its"
              + " cached capabilities. Same rights as the route calculation: with teamSlug, the"
              + " caller must be allowed to create routes in that team and the team must have the"
              + " route planner enabled; without it, the domain's GPX planner must be enabled."
              + " Calls no engine and counts for nothing in the daily calculations.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "The engines on offer",
        content = @Content(schema = @Schema(implementation = RouterEnginesResponse.class))),
    @APIResponse(
        responseCode = "400",
        description = "Planner disabled (ROUTE_PLANNER_DISABLED)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "User may not create routes in the team",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team not found in this domain",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response engines(@QueryParam("teamSlug") @Nullable @Size(max = 250) String teamSlug) {
    return Response.ok(routerService.engines(teamSlug)).build();
  }

  @POST
  @RequiresScope(OAuthScope.CONTENT)
  @Path("/import-gpx")
  @Consumes(MediaType.MULTIPART_FORM_DATA)
  @Operation(
      operationId = "importGpx",
      summary = "Load a GPX file into the route editor",
      description =
          "Processes a GPX file with the FAST elevations and returns its tracks as polylines, with"
              + " the ascent accumulated up to each point. Nothing is stored and the routing"
              + " provider is not called. Same rights as the route calculation: with teamSlug, the"
              + " caller must be allowed to create routes in that team and the team must have the"
              + " route planner enabled; without it, the domain's GPX planner must be enabled.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "GPX file processed",
        content = @Content(schema = @Schema(implementation = GpxImportResponse.class))),
    @APIResponse(
        responseCode = "400",
        description =
            "No file (FILE_REQUIRED), oversized (FILE_TOO_LARGE), unparseable (GPX_FAILURE),"
                + " without any track (GPX_EMPTY), too long (GPX_TOO_LONG), planner disabled"
                + " (ROUTE_PLANNER_DISABLED), or more than 8 tracks or 100 000 points once"
                + " simplified (PLANNER_IMPORT_TOO_LARGE)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "User may not create routes in the team",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team not found in this domain",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response importGpx(
      @RestForm("gpxFile") @Nullable FileUpload gpxFile,
      @RestForm("teamSlug") @Nullable @Size(max = 250) String teamSlug) {
    // Rights first (inside the service), then the file, its size, and the read.
    GpxImportResponse resp =
        gpxImportService.importGpx(
            teamSlug,
            () -> {
              if (gpxFile == null) {
                throw new BusinessException(ErrorCode.FILE_REQUIRED);
              }
              return GpxUploads.uploadedGpx(gpxFile);
            },
            gpxFile == null ? null : gpxFile.fileName());
    return Response.ok(resp).build();
  }

  @POST
  @RequiresScope(OAuthScope.CONTENT)
  @Path("/elevation")
  @Consumes(MediaType.APPLICATION_JSON)
  @Operation(
      operationId = "lineElevation",
      summary = "Read the relief of straight lines",
      description =
          "Processes each straight line with the FAST elevations, as a routed leg, and returns its"
              + " densified track with the ascent accumulated up to each point. Nothing is stored"
              + " and the routing provider is not called. Same rights as the route calculation:"
              + " with teamSlug, the caller must be allowed to create routes in that team and the"
              + " team must have the route planner enabled; without it, the domain's GPX planner"
              + " must be enabled.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Relief of the lines, in the order of the request",
        content = @Content(schema = @Schema(implementation = LineElevationResponse.class))),
    @APIResponse(
        responseCode = "400",
        description =
            "Invalid request (no line, more than 50, coordinates out of bounds), planner disabled"
                + " (ROUTE_PLANNER_DISABLED), or a line over 100 km or lines over 200 km together"
                + " (ROUTING_SEGMENT_TOO_LONG)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "User may not create routes in the team",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team not found in this domain",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response lineElevation(@Valid @NotNull LineElevationRequest request) {
    return Response.ok(lineElevationService.lineElevation(request)).build();
  }

  @POST
  @RequiresScope(OAuthScope.CONTENT)
  @Path("/match")
  @Consumes(MediaType.APPLICATION_JSON)
  @Operation(
      operationId = "routerMatch",
      summary = "Fit lines on the road graph",
      description =
          "Fits each line, already in the direction it will be ridden (reversing a route, a"
              + " round trip), on the road graph of the engine of osm-route-details so that it can"
              + " be ridden that way, and flags what the engine could not make legal. 1 to 8 lines:"
              + " straight lines drawn on purpose stay as they are, the client only sends the"
              + " pieces between them. Bicycle profiles only (BIKE, FASTBIKE, GRAVEL, MTB). Never"
              + " falls back on Stadia Maps: the engine not offered (GET /api/router/engines lists"
              + " the option MATCH), too old, overloaded or too slow is ROUTING_UNAVAILABLE (503);"
              + " a line the engine cannot fit is ROUTING_NO_ROUTE (400). All or nothing. Same"
              + " checks as the route calculation, once per request whatever the number of lines:"
              + " with teamSlug, the caller must be allowed to create routes in that team and the"
              + " team must have the route planner enabled; without it, the domain's GPX planner"
              + " must be enabled (ROUTE_PLANNER_DISABLED); once the planner quota is spent,"
              + " PLANNER_QUOTA_REACHED (403); the request takes ONE point of the caller's daily"
              + " calculations (ROUTING_DAILY_LIMIT_REACHED, 429). Nothing is stored. A route"
              + " saved from fitted lines keeps counting in the planner quota: the client marks"
              + " the source generated (PlannerSource.generated).")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "The lines fitted, in the order of the request",
        content = @Content(schema = @Schema(implementation = RouteMatchResponse.class))),
    @APIResponse(
        responseCode = "400",
        description =
            "Invalid request (no line, more than 8, a profile that is not a bicycle, an unreadable"
                + " line or one with under two distinct points: VALIDATION), planner disabled"
                + " (ROUTE_PLANNER_DISABLED), a line too large (ROUTING_SEGMENT_TOO_LONG), or one"
                + " the engine cannot fit (ROUTING_NO_ROUTE)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description =
            "User may not create routes in the team (FORBIDDEN), or the planner quota is spent"
                + " (PLANNER_QUOTA_REACHED, with PlannerQuotaDetails)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team not found in this domain",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "429",
        description =
            "Too many route calculations today (ROUTING_DAILY_LIMIT_REACHED); Retry-After gives"
                + " the seconds to the next UTC day",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "503",
        description =
            "The engine cannot fit lines now: not offered, too old, overloaded, too slow or"
                + " unreadable (ROUTING_UNAVAILABLE)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response match(@Valid @NotNull RouteMatchRequest request) {
    return Response.ok(routeMatchService.match(request)).build();
  }
}
