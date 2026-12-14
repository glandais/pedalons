package fr.pedalons.api.weather;

import fr.pedalons.common.QueryInstants;
import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.dto.weather.response.PointWeatherAnswer;
import fr.pedalons.dto.weather.response.PointWeatherDto;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.service.security.annotation.RequiresScope;
import fr.pedalons.service.weather.PointWeatherService;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.EntityTag;
import jakarta.ws.rs.core.HttpHeaders;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Request;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.parameters.Parameter;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponses;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

@Path("/api/teams/{teamSlug}/weather")
@Produces(MediaType.APPLICATION_JSON)
@RolesAllowed("user")
@Tag(name = "Weather", description = "Forecasts read from the server's cache")
public class TeamWeatherResource {

  @Inject PointWeatherService pointWeatherService;

  @GET
  @RequiresScope(OAuthScope.READ)
  @Path("/departure")
  @Operation(
      operationId = "getDepartureWeather",
      summary = "Get the weather at a point and time",
      description =
          "The forecast at a point at an instant within the next seven days, for the ride form."
              + " Read from the server's cache only: a missing or stale forecast is asked for and"
              + " the answer is UNAVAILABLE or STALE — read again a few seconds later. 200 in"
              + " every state (OUT_OF_RANGE for a past instant, NOT_YET_AVAILABLE beyond seven"
              + " days). Cache-Control: private, no-cache with an ETag (304 when unchanged);"
              + " no-store when UNAVAILABLE. Organisers and above; 60 reads per 15 minutes per"
              + " account.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Weather at the point, in whatever state it is",
        content = @Content(schema = @Schema(implementation = PointWeatherDto.class))),
    @APIResponse(responseCode = "304", description = "Unchanged since the ETag sent"),
    @APIResponse(
        responseCode = "400",
        description = "Latitude, longitude or instant invalid",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "User is not an organiser of the team",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "429",
        description = "Too many reads (DEPARTURE_WEATHER_RATE_LIMITED), with a Retry-After",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response getDepartureWeather(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Latitude of the point", required = true)
          @QueryParam("lat")
          @NotNull
          @DecimalMin("-90")
          @DecimalMax("90")
          Double lat,
      @Parameter(description = "Longitude of the point", required = true)
          @QueryParam("lon")
          @NotNull
          @DecimalMin("-180")
          @DecimalMax("180")
          Double lon,
      @Parameter(description = "The instant (ISO 8601)", required = true) @QueryParam("at") @NotNull
          String at,
      @Context Request request) {
    PointWeatherAnswer answer =
        pointWeatherService.departure(teamSlug, lat, lon, QueryInstants.parse(at));
    String etag = answer.etag();
    if (etag == null) {
      // UNAVAILABLE offers a retry: nothing may keep it, not even to revalidate.
      return Response.ok(answer.body()).header(HttpHeaders.CACHE_CONTROL, "no-store").build();
    }
    EntityTag entityTag = new EntityTag(etag, true);
    Response.ResponseBuilder notModified = request.evaluatePreconditions(entityTag);
    Response.ResponseBuilder builder =
        notModified != null ? notModified : Response.ok(answer.body());
    return builder.tag(entityTag).header(HttpHeaders.CACHE_CONTROL, "private, no-cache").build();
  }
}
