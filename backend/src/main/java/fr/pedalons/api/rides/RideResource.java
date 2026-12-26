package fr.pedalons.api.rides;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.dto.common.request.SlugChangeRequest;
import fr.pedalons.dto.common.request.StatusChangeRequest;
import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.dto.notifications.response.PushReachDto;
import fr.pedalons.dto.rides.request.*;
import fr.pedalons.dto.rides.response.*;
import fr.pedalons.dto.users.response.ParticipantListResponse;
import fr.pedalons.dto.weather.response.RideWeatherAnswer;
import fr.pedalons.dto.weather.response.RideWeatherDto;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.service.calendar.PublicationIcsService;
import fr.pedalons.service.ride.RideService;
import fr.pedalons.service.ride.RideStoryService;
import fr.pedalons.service.ride.RollCallService;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import fr.pedalons.service.security.annotation.RequiresScope;
import jakarta.annotation.security.PermitAll;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.EntityTag;
import jakarta.ws.rs.core.HttpHeaders;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Request;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.enums.SchemaType;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.parameters.Parameter;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponses;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import org.jspecify.annotations.Nullable;

@Path("/api/teams/{teamSlug}/rides")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Tag(name = "Rides", description = "Ride management and participation operations")
public class RideResource {

  @Inject RideService rideService;
  @Inject PublicationIcsService publicationIcsService;
  @Inject RideStoryService rideStoryService;
  @Inject RollCallService rollCallService;

  @POST
  @RequiresScope(OAuthScope.CONTENT)
  @Operation(summary = "Create ride", description = "Create a new ride with optional groups")
  @APIResponses({
    @APIResponse(
        responseCode = "201",
        description = "Ride created successfully",
        content = @Content(schema = @Schema(implementation = RideDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "Invalid request",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "User is not a team member",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response createRide(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Valid RideRequest request) {

    RideDto ride = rideService.createRide(teamSlug, request);

    return Response.status(Response.Status.CREATED).entity(ride).build();
  }

  @GET
  @RequiresScope(OAuthScope.READ)
  @Path("/{rideSlug}")
  @PermitAll
  @Operation(
      summary = "Get ride details",
      description = "Get detailed ride information including groups")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Ride retrieved successfully",
        content = @Content(schema = @Schema(implementation = RideDto.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team or ride not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response getRide(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Ride URL slug") @PathParam("rideSlug") String rideSlug) {

    RideDto ride = rideService.getDto(teamSlug, rideSlug);
    // registered / registeredGroupId make this answer specific to the caller.
    return Response.ok(ride).header(HttpHeaders.CACHE_CONTROL, "private, no-store").build();
  }

  @GET
  @RequiresScope(OAuthScope.READ)
  @Path("/{rideSlug}/weather")
  @PermitAll
  @Operation(
      summary = "Get ride weather",
      description =
          "The forecast for the ride: at the meeting point when it leaves, then along each group's"
              + " route at its estimated passages (group speed, else 25 km/h). Read from the"
              + " server's cache only — the forecast is refreshed in the background, never on"
              + " request. Readable by whoever may read the ride, and then always 200: the state is"
              + " in status. Cache-Control: private, no-cache with an ETag (revalidate with"
              + " If-None-Match, 304 when unchanged); no-store when status is UNAVAILABLE.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Ride weather, in whatever state it is",
        content = @Content(schema = @Schema(implementation = RideWeatherDto.class))),
    @APIResponse(responseCode = "304", description = "Unchanged since the ETag sent"),
    @APIResponse(
        responseCode = "404",
        description = "Team or ride not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response getRideWeather(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Ride URL slug") @PathParam("rideSlug") String rideSlug,
      @Context Request request) {

    RideWeatherAnswer answer = rideService.getWeather(teamSlug, rideSlug);
    String etag = answer.etag();
    if (etag == null) {
      // UNAVAILABLE offers « Réessayer »: nothing may keep it, not even to revalidate.
      return Response.ok(answer.body()).header(HttpHeaders.CACHE_CONTROL, "no-store").build();
    }
    // private: who may read the ride decides who may read this. no-cache: revalidate every time,
    // the forecast moves underneath — and the 304 spares the body.
    EntityTag entityTag = new EntityTag(etag, true);
    Response.ResponseBuilder notModified = request.evaluatePreconditions(entityTag);
    Response.ResponseBuilder builder =
        notModified != null ? notModified : Response.ok(answer.body());
    return builder.tag(entityTag).header(HttpHeaders.CACHE_CONTROL, "private, no-cache").build();
  }

  @GET
  @RequiresScope(OAuthScope.READ)
  @Path("/{rideSlug}/participants")
  @RolesAllowed("user")
  @Operation(
      summary = "List ride participants",
      description =
          "One page of the people registered to the ride, or to one of its groups, earliest"
              + " registrations first, searchable by display name. The ride detail only embeds the"
              + " first few; this is the whole list, with its total. Members of the team only (and"
              + " platform administrators): member names are never sent to anyone else.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Participants retrieved successfully",
        content = @Content(schema = @Schema(implementation = ParticipantListResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Not signed in",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "Not a member of the team: member names are never sent to anyone else",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team or ride not found (or group not in this ride)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response getRideParticipants(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Ride URL slug") @PathParam("rideSlug") String rideSlug,
      @Parameter(description = "Only this group of the ride (TSID); every group when absent")
          @QueryParam("groupId")
          @Nullable String groupId,
      @Parameter(description = "Search by display name") @QueryParam("search")
          @Nullable String search,
      @Parameter(description = "Page number (0-based)") @QueryParam("page") @DefaultValue("0")
          int page,
      @Parameter(description = "Page size") @QueryParam("size") @DefaultValue("50") int size) {

    ParticipantListResponse participants =
        rideService.getParticipants(
            teamSlug,
            rideSlug,
            groupId != null ? TsidUtils.toLong(groupId) : null,
            search,
            page,
            size);
    // Who may read the ride decides who may read this: not a shared-cache answer.
    return Response.ok(participants).header(HttpHeaders.CACHE_CONTROL, "private, no-store").build();
  }

  @PUT
  @RequiresScope(OAuthScope.CONTENT)
  @Path("/{rideSlug}")
  @Operation(
      summary = "Update ride",
      description = "Update ride information. Requires organizer permissions.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Ride updated successfully",
        content = @Content(schema = @Schema(implementation = RideDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "Invalid request",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "User is not authorized to update this ride",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team or ride not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "409",
        description =
            "The ride changed since the version sent in expectedVersion (RIDE_VERSION_CONFLICT)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response updateRide(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Ride URL slug") @PathParam("rideSlug") String rideSlug,
      @Valid RideRequest request) {

    RideDto updatedRide = rideService.updateRide(teamSlug, rideSlug, request);

    return Response.ok(updatedRide).build();
  }

  @DELETE
  @RequiresScope(OAuthScope.CONTENT)
  @Path("/{rideSlug}")
  @Operation(
      summary = "Delete ride",
      description = "Soft delete a ride. Requires organizer permissions.")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "Ride deleted successfully"),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "User is not authorized to delete this ride",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team or ride not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response deleteRide(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Ride URL slug") @PathParam("rideSlug") String rideSlug) {

    rideService.deleteRide(teamSlug, rideSlug);
    return Response.noContent().build();
  }

  @POST
  @RequiresScope(OAuthScope.CONTENT)
  @Path("/{rideSlug}/undelete")
  @Operation(
      operationId = "undeleteRide",
      summary = "Restore ride",
      description = "Restore a soft-deleted ride. Requires organizer permissions.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Ride restored successfully",
        content = @Content(schema = @Schema(implementation = RideDto.class))),
    @APIResponse(
        responseCode = "400",
        description =
            "INCOMPATIBLE_VISIBILITY: the ride is not TEAM and one of its routes went TEAM"
                + " while it was deleted; errorDetails.routes lists them",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "User is not authorized to restore this ride",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team or ride not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response undeleteRide(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Ride URL slug") @PathParam("rideSlug") String rideSlug) {
    RideDto dto = rideService.undeleteRide(teamSlug, rideSlug);
    return Response.ok(dto).build();
  }

  @DELETE
  @MemberSessionOnly
  @Path("/{rideSlug}/permanent")
  @Operation(
      operationId = "purgeRide",
      summary = "Permanently delete ride",
      description =
          "Erase a soft-deleted ride and everything that hangs off it (groups, participations,"
              + " comments, files). Same rights as restoring it. Irreversible. The plain delete"
              + " stays a soft delete.")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "Permanently deleted"),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description =
            "Not allowed, or removed by moderation and the caller is not a platform admin",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team or ride not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "409",
        description = "ENTITY_NOT_DELETED: the ride is not in the trash",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response purgeRide(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Ride URL slug") @PathParam("rideSlug") String rideSlug) {
    rideService.purgeRide(teamSlug, rideSlug);
    return Response.noContent().build();
  }

  @GET
  @MemberSessionOnly
  @Path("/{rideSlug}/cancellation-reach")
  @Operation(
      operationId = "getRideCancellationReach",
      summary = "Who a cancellation can reach by push, counted",
      description =
          "How many of the people a cancellation would notify (registered members whose group has"
              + " not left, the caller left out) can get it as a push notification. A number only,"
              + " rounded down to ten; none when it could point at someone, or once the group of"
              + " someone registered has left. Zero people for a ride that is not published."
              + " Requires the right to edit the ride. Since 23.7.0.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "The count",
        content = @Content(schema = @Schema(implementation = PushReachDto.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "Not allowed to edit the ride",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team or ride not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response getCancellationReach(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Ride URL slug") @PathParam("rideSlug") String rideSlug) {
    return Response.ok(rideService.cancellationReach(teamSlug, rideSlug)).build();
  }

  @POST
  @MemberSessionOnly
  @Path("/{rideSlug}/messages")
  @Operation(
      operationId = "sendRideMessage",
      summary = "Message the people registered",
      description =
          "Send a short plain-text message to the people registered to a published ride, all of"
              + " them or one group, among the groups that have not left. Each receives it in their"
              + " notifications (a RIDE_UPDATED whose changes are MESSAGE) and, unless turned off,"
              + " as a push notification; never by e-mail. The sender does not receive it. It"
              + " cannot be edited or withdrawn. Limited per ride and per person over 24 hours."
              + " Requires the right to edit the ride.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Message sent",
        content = @Content(schema = @Schema(implementation = RideMessageAnswer.class))),
    @APIResponse(
        responseCode = "400",
        description = "Blank or too long message, or CONTENT_REJECTED",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "Not allowed to edit the ride",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team or ride not found, or the group is not one of this ride",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "409",
        description =
            "RIDE_MESSAGE_CLOSED (draft, cancelled, or left) or RIDE_MESSAGE_NO_RECIPIENT",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "429",
        description = "RIDE_MESSAGE_RATE_LIMITED, with a Retry-After in seconds",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response sendMessage(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Ride URL slug") @PathParam("rideSlug") String rideSlug,
      @Valid RideMessageRequest request) {
    return Response.ok(rideService.sendMessage(teamSlug, rideSlug, request)).build();
  }

  // ── After the ride (docs/LEDGER_*.md API-347) ─────────────────────────────────────────────

  @GET
  @MemberSessionOnly
  @Path("/{rideSlug}/stories")
  @Operation(
      operationId = "getRideStories",
      summary = "What was written after a ride",
      description =
          "Who came and how it went, per group that has left. Team members and platform"
              + " administrators only; never open to an application or a device.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "The groups' texts",
        content = @Content(schema = @Schema(implementation = RideStoriesResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "Not a member of the team",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team or ride not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response getStories(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Ride URL slug") @PathParam("rideSlug") String rideSlug) {
    return Response.ok(rideStoryService.list(teamSlug, rideSlug))
        .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
        .build();
  }

  @PUT
  @MemberSessionOnly
  @Path("/{rideSlug}/groups/{groupId}/story")
  @Operation(
      operationId = "saveRideStory",
      summary = "Tell how a group's ride went",
      description =
          "Writes the whole after-ride text of one group, once it has left; both fields empty"
              + " removes it. Organizers, or the group's capitaine while a member of the team.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Text saved",
        content = @Content(schema = @Schema(implementation = RideGroupStoryDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "Too long, or CONTENT_REJECTED",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "Neither an organizer nor the group's capitaine",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team or ride not found, or the group is not one of this ride",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "409",
        description = "RIDE_STORY_CLOSED or RIDE_STORY_CONFLICT",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response saveStory(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Ride URL slug") @PathParam("rideSlug") String rideSlug,
      @Parameter(description = "Group ID (TSID)") @PathParam("groupId") String groupId,
      @NotNull @Valid RideStoryRequest request) {
    return Response.ok(
            rideStoryService.save(teamSlug, rideSlug, TsidUtils.toLong(groupId), request))
        .build();
  }

  // ── Roll call at the start (docs/LEDGER_*.md API-348) ─────────────────────────────────────

  @GET
  @MemberSessionOnly
  @Path("/{rideSlug}/groups/{groupId}/roll-call")
  @Operation(
      operationId = "getRollCall",
      summary = "Read a group's roll call",
      description =
          "Everyone registered in the group, ticked or not. Organizers, platform administrators,"
              + " or the group's capitaine while a member of the team; never open to an"
              + " application or a device. Open from 3 hours before the group's start to 30 days"
              + " after it. Since 23.6.0")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "The group's roll call",
        content = @Content(schema = @Schema(implementation = RollCallDto.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "Neither an organizer nor the group's capitaine",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team or ride not found, or the group is not one of this ride",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "409",
        description =
            "ROLL_CALL_CLOSED: the team has it off, the ride is not published, or now is outside"
                + " the window",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response getRollCall(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Ride URL slug") @PathParam("rideSlug") String rideSlug,
      @Parameter(description = "Group ID (TSID)") @PathParam("groupId") String groupId) {
    return Response.ok(rollCallService.get(teamSlug, rideSlug, TsidUtils.toLong(groupId)))
        .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
        .build();
  }

  @PATCH
  @MemberSessionOnly
  @Path("/{rideSlug}/groups/{groupId}/roll-call")
  @Operation(
      operationId = "markRollCall",
      summary = "Tick who is there",
      description =
          "Ticks or unticks the named people and answers the whole list read again; whoever is no"
              + " longer registered in the group is ignored. Same rights and window as the read."
              + " Since 23.6.0")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "The group's roll call",
        content = @Content(schema = @Schema(implementation = RollCallDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "No mark, more than 200, or a person named twice",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "Neither an organizer nor the group's capitaine",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team or ride not found, or the group is not one of this ride",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "409",
        description = "ROLL_CALL_CLOSED",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response markRollCall(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Ride URL slug") @PathParam("rideSlug") String rideSlug,
      @Parameter(description = "Group ID (TSID)") @PathParam("groupId") String groupId,
      @NotNull @Valid RollCallRequest request) {
    return Response.ok(rollCallService.mark(teamSlug, rideSlug, TsidUtils.toLong(groupId), request))
        .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
        .build();
  }

  // ── Status alone, and calendar file (docs/LEDGER_DONE.md WEB-33) ──────────────────────────

  @PATCH
  @RequiresScope(OAuthScope.CONTENT)
  @Path("/{rideSlug}/status")
  @Operation(
      operationId = "changeRideStatus",
      summary = "Change ride status",
      description =
          "Change the ride's status and nothing else — what a list row can do without the full"
              + " ride. Same side effects as a status change through the update. Requires organizer"
              + " permissions.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Status changed",
        content = @Content(schema = @Schema(implementation = RideDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "Invalid status",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "User is not authorized to change this ride's status",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team or ride not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response changeStatus(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Ride URL slug") @PathParam("rideSlug") String slug,
      @Valid StatusChangeRequest request) {
    RideDto ride = rideService.updateStatus(teamSlug, slug, request.status());
    return Response.ok(ride).build();
  }

  @GET
  @RequiresScope(OAuthScope.READ)
  @Path("/{rideSlug}/ics")
  @Produces("text/calendar")
  @Operation(
      operationId = "downloadRideIcs",
      summary = "Download ride as a calendar file",
      description =
          "One VEVENT for the ride, to add it on its own to a calendar. Readable by whoever may"
              + " read the ride; no calendar token. It starts when the caller's group leaves when"
              + " they are registered, at the ride's start otherwise; LOCATION is the start"
              + " place's name, when the ride has one.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "iCalendar file",
        content =
            @Content(mediaType = "text/calendar", schema = @Schema(type = SchemaType.STRING))),
    @APIResponse(
        responseCode = "404",
        description = "Team or ride not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @PermitAll
  public Response downloadRideIcs(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Ride URL slug") @PathParam("rideSlug") String slug) {
    String ics = publicationIcsService.rideIcs(teamSlug, slug);
    // The start is the caller's group's when they are registered: not a shared-cache answer.
    return Response.ok(ics)
        .type("text/calendar; charset=utf-8")
        .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
        .header("Content-Disposition", "attachment; filename=\"" + slug + ".ics\"")
        .build();
  }

  @PATCH
  @RequiresScope(OAuthScope.CONTENT)
  @Path("/{rideSlug}/slug")
  @Operation(
      operationId = "changeRideSlug",
      summary = "Change ride slug",
      description = "Change ride URL slug. Requires organizer permissions.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Slug changed successfully",
        content = @Content(schema = @Schema(implementation = RideDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "Invalid slug format",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "User is not authorized to change this ride's slug",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team or ride not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "409",
        description = "Slug already in use",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response changeSlug(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Current ride URL slug") @PathParam("rideSlug") String currentSlug,
      @Valid SlugChangeRequest request) {

    RideDto ride = rideService.updateSlug(teamSlug, currentSlug, request.slug());
    return Response.ok(ride).build();
  }

  @POST
  @RequiresScope(OAuthScope.PARTICIPATE)
  @Path("/{rideSlug}/groups/{groupId}/join")
  @Operation(summary = "Join ride group", description = "Join a ride group")
  @APIResponses({
    @APIResponse(
        responseCode = "201",
        description = "Successfully joined group",
        content = @Content(schema = @Schema(implementation = RideParticipationDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "Group is full or user already joined",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team, ride, or group not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response joinGroup(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Ride URL slug") @PathParam("rideSlug") String rideSlug,
      @Parameter(description = "Group ID (TSID)") @PathParam("groupId") String groupId) {

    RideParticipationDto participation =
        rideService.joinGroup(teamSlug, rideSlug, TsidUtils.toLong(groupId));

    return Response.status(Response.Status.CREATED).entity(participation).build();
  }

  @POST
  @RequiresScope(OAuthScope.PARTICIPATE)
  @Path("/{rideSlug}/groups/{groupId}/switch")
  @Operation(
      summary = "Switch ride group",
      description =
          "Moves the caller from their group of the ride to this one, in one transaction: on any"
              + " refusal the registration stays where it was. The same checks as join for the"
              + " group joined (full, already left, ride cancelled or not readable). Switching to"
              + " the group already joined changes nothing (200). The organisers are told of the"
              + " new group as of a join.")
  @APIResponses({
    @APIResponse(
        responseCode = "201",
        description = "Registered in this group, no longer in the previous one",
        content = @Content(schema = @Schema(implementation = RideParticipationDto.class))),
    @APIResponse(
        responseCode = "200",
        description = "Already registered in this group: nothing changed",
        content = @Content(schema = @Schema(implementation = RideParticipationDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "NOT_REGISTERED: the caller is in no group of this ride — join instead",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "Not allowed to join this ride (not a member, ride not published)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team, ride, or group not found — a group of another ride included",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "409",
        description = "GROUP_FULL or RIDE_PAST (the group has left): the registration is unchanged",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response switchGroup(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Ride URL slug") @PathParam("rideSlug") String rideSlug,
      @Parameter(description = "Group to move to (TSID)") @PathParam("groupId") String groupId) {

    RideSwitchAnswer result =
        rideService.switchGroup(teamSlug, rideSlug, TsidUtils.toLong(groupId));

    return Response.status(result.created() ? Response.Status.CREATED : Response.Status.OK)
        .entity(result.participation())
        .build();
  }

  @POST
  @RequiresScope(OAuthScope.PARTICIPATE)
  @Path("/{rideSlug}/groups/{groupId}/leave")
  @Operation(summary = "Leave ride group", description = "Leave a ride group")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "Successfully left group"),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team, ride, group, or participation not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response leaveGroup(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Ride URL slug") @PathParam("rideSlug") String rideSlug,
      @Parameter(description = "Group ID (TSID)") @PathParam("groupId") String groupId) {

    rideService.leaveGroup(teamSlug, rideSlug, TsidUtils.toLong(groupId));

    return Response.noContent().build();
  }
}
