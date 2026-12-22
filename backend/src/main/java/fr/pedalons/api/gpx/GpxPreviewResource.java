package fr.pedalons.api.gpx;

import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.dto.common.EventDateTime;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.dto.gps.response.RouteUploadResponse;
import fr.pedalons.dto.gpx.request.GpxPreviewCopyRequest;
import fr.pedalons.dto.gpx.request.GpxPreviewFromPointsRequest;
import fr.pedalons.dto.gpx.request.GpxPreviewUpdateRequest;
import fr.pedalons.dto.gpx.request.PreviewDepartureEdit;
import fr.pedalons.dto.gpx.response.GpxPreviewDto;
import fr.pedalons.dto.gpx.response.GpxPreviewListResponse;
import fr.pedalons.dto.routes.request.RouteRequest;
import fr.pedalons.dto.routes.response.PlannerStateResponse;
import fr.pedalons.dto.routes.response.RouteDto;
import fr.pedalons.dto.weather.response.RideWeatherAnswer;
import fr.pedalons.dto.weather.response.RideWeatherDto;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.enums.ImageFrame;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.service.gpx.GpxPreviewService;
import fr.pedalons.service.route.GpxLimits;
import fr.pedalons.service.security.annotation.NoScopeRequired;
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
import java.math.BigDecimal;
import java.time.DateTimeException;
import java.util.ArrayList;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.enums.SchemaType;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.parameters.Parameter;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponses;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import org.jboss.resteasy.reactive.PartType;
import org.jboss.resteasy.reactive.RestForm;
import org.jboss.resteasy.reactive.multipart.FileUpload;
import org.jspecify.annotations.Nullable;

/**
 * REST API for the GPX tools page: analyse a GPX file without attaching it to a team.
 */
@Path("/api/gpx-previews")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Tag(name = "GPX previews", description = "Analyse a GPX file outside of any team")
public class GpxPreviewResource {

  @Inject GpxPreviewService gpxPreviewService;

  @POST
  @RequiresScope(OAuthScope.CONTENT)
  @Consumes(MediaType.MULTIPART_FORM_DATA)
  @Operation(
      summary = "Analyse a GPX file",
      description =
          "Uploads a GPX file, runs the elevation and climb pipeline, and stores the result under"
              + " an unguessable identifier for 30 days")
  @APIResponses({
    @APIResponse(
        responseCode = "201",
        description = "GPX analysed successfully",
        content = @Content(schema = @Schema(implementation = GpxPreviewDto.class))),
    @APIResponse(
        responseCode = "400",
        description =
            "Missing, oversized (FILE_TOO_LARGE), too long (GPX_TOO_LONG) or unparseable GPX file,"
                + " or a date past the number of previews with a departure to come an account may"
                + " hold (PREVIEW_UPCOMING_DATED_LIMIT_REACHED)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "429",
        description =
            "Too many saves of dated previews asking for new forecasts today"
                + " (PREVIEW_FORECAST_DAILY_LIMIT_REACHED); Retry-After gives the seconds to the"
                + " next UTC day. The same save without a date passes",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response createPreview(
      @RestForm("gpxFile") @Nullable FileUpload gpxFile,
      @RestForm("departure") @Nullable String departure,
      @RestForm("averageSpeed") @Nullable String averageSpeed) {
    if (gpxFile == null) {
      throw new BusinessException(ErrorCode.FILE_REQUIRED);
    }
    // The form fields are read before the file is touched: a bad one is a 400 with nothing done
    PreviewDepartureEdit edit =
        PreviewDepartureEdit.of(departure(departure), averageSpeed(averageSpeed));
    GpxPreviewDto preview =
        gpxPreviewService.createPreview(GpxUploads.uploadedGpx(gpxFile), gpxFile.fileName(), edit);
    return Response.status(Response.Status.CREATED).entity(preview).build();
  }

  @POST
  @RequiresScope(OAuthScope.CONTENT)
  @Path("/merge")
  @Consumes(MediaType.MULTIPART_FORM_DATA)
  @Operation(
      summary = "Merge several GPX files into one analysed GPX file",
      description =
          "Uploads 2 to 10 GPX files (10 MB together at most) and merges all their tracks into a"
              + " single track, choosing the order of the tracks and the direction each one is"
              + " ridden in so that the summed straight-line gaps between them are as short as"
              + " possible. The result then runs the same pipeline as a single upload and is stored"
              + " the same way, for 30 days")
  @APIResponses({
    @APIResponse(
        responseCode = "201",
        description = "GPX files merged and analysed successfully",
        content = @Content(schema = @Schema(implementation = GpxPreviewDto.class))),
    @APIResponse(
        responseCode = "400",
        description =
            "No file (FILE_REQUIRED), fewer than 2 or more than 10 files (GPX_MERGE_FILE_COUNT),"
                + " more than 16 tracks together (GPX_MERGE_TOO_MANY_TRACKS), a file without any"
                + " point (GPX_EMPTY), oversized — one file or all of them together over 10 MB"
                + " (FILE_TOO_LARGE), too long (GPX_TOO_LONG) or"
                + " unparseable (GPX_FAILURE), or a date past the number of previews with a"
                + " departure to come an account may hold (PREVIEW_UPCOMING_DATED_LIMIT_REACHED)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "429",
        description =
            "Too many saves of dated previews asking for new forecasts today"
                + " (PREVIEW_FORECAST_DAILY_LIMIT_REACHED); Retry-After gives the seconds to the"
                + " next UTC day. The same save without a date passes",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response mergePreviews(
      @RestForm("gpxFiles") @Nullable List<FileUpload> gpxFiles,
      @RestForm("departure") @Nullable String departure,
      @RestForm("averageSpeed") @Nullable String averageSpeed) {
    if (gpxFiles == null || gpxFiles.isEmpty()) {
      throw new BusinessException(ErrorCode.FILE_REQUIRED);
    }
    if (gpxFiles.size() > GpxLimits.MAX_MERGE_FILES) {
      // Refused before any file is touched; the service checks the lower bound too.
      throw new BusinessException(ErrorCode.GPX_MERGE_FILE_COUNT);
    }
    long totalSize = 0;
    for (FileUpload upload : gpxFiles) {
      totalSize += upload.size();
    }
    if (totalSize > GpxLimits.MAX_MERGE_TOTAL_BYTES) {
      // All the files together are bound like a single upload (SEC-6), before any of them is read.
      throw new BusinessException(ErrorCode.FILE_TOO_LARGE);
    }
    PreviewDepartureEdit edit =
        PreviewDepartureEdit.of(departure(departure), averageSpeed(averageSpeed));
    List<java.nio.file.Path> paths = new ArrayList<>();
    List<@Nullable String> fileNames = new ArrayList<>();
    for (FileUpload upload : gpxFiles) {
      paths.add(GpxUploads.uploadedGpx(upload));
      fileNames.add(upload.fileName());
    }
    GpxPreviewDto preview = gpxPreviewService.createMergedPreview(paths, fileNames, edit);
    return Response.status(Response.Status.CREATED).entity(preview).build();
  }

  @POST
  @RequiresScope(OAuthScope.CONTENT)
  @Path("/from-points")
  @Operation(
      summary = "Create an analysed GPX file from planner points",
      description =
          "Builds a preview from a route drawn with the planner (no GPX file; drawn = true), runs"
              + " the elevation and climb pipeline, and stores the result under an unguessable"
              + " identifier for 30 days")
  @APIResponses({
    @APIResponse(
        responseCode = "201",
        description = "Preview created successfully",
        content = @Content(schema = @Schema(implementation = GpxPreviewDto.class))),
    @APIResponse(
        responseCode = "400",
        description =
            "Invalid request, or a date past the number of previews with a departure to come an"
                + " account may hold (PREVIEW_UPCOMING_DATED_LIMIT_REACHED)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description =
            "The caller's personal planner quota is spent (PLANNER_QUOTA_REACHED, scope PERSONAL,"
                + " with PlannerQuotaDetails): whoever organizes or administers no unlocked team"
                + " has a monthly number of saves of a drawn track in the GPX tools",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "429",
        description =
            "Too many saves of dated previews asking for new forecasts today"
                + " (PREVIEW_FORECAST_DAILY_LIMIT_REACHED); Retry-After gives the seconds to the"
                + " next UTC day. The same save without a date passes",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response createPreviewFromPoints(@Valid @NotNull GpxPreviewFromPointsRequest request) {
    GpxPreviewDto preview =
        gpxPreviewService.createPreviewFromPoints(
            request.name(),
            request.points(),
            request.plannerState(),
            request.waypoints(),
            PreviewDepartureEdit.of(request.departure(), request.averageSpeed()));
    return Response.status(Response.Status.CREATED).entity(preview).build();
  }

  @GET
  @RequiresScope(OAuthScope.READ)
  @Operation(
      summary = "List the current user's analysed GPX files",
      description =
          "Returns the current user's previews still within the 30-day retention window, most"
              + " recent first")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Previews listed successfully",
        content = @Content(schema = @Schema(implementation = GpxPreviewListResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public GpxPreviewListResponse listMyPreviews(
      @Parameter(description = "Zero-based page number") @QueryParam("page") @DefaultValue("0")
          int page,
      @Parameter(description = "Page size") @QueryParam("size") @DefaultValue("20") int size) {
    return gpxPreviewService.listMine(page, size);
  }

  @GET
  @NoScopeRequired
  @Path("/{previewId}")
  @Operation(
      summary = "Get an analysed GPX file",
      description =
          "Anyone holding the link may read the preview: the unguessable identifier is what grants"
              + " access. Creating and deleting require an account.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Preview retrieved successfully",
        content = @Content(schema = @Schema(implementation = GpxPreviewDto.class))),
    @APIResponse(
        responseCode = "404",
        description = "Preview not found or expired",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @PermitAll
  public GpxPreviewDto getPreview(
      @Parameter(description = "Public preview identifier") @PathParam("previewId")
          String previewId) {
    return gpxPreviewService.getPreview(previewId);
  }

  @GET
  @NoScopeRequired
  @Path("/{previewId}/weather")
  @Operation(
      operationId = "getPreviewWeather",
      summary = "Get the weather of an analysed GPX file",
      description =
          "The forecast along the track when the preview has a departure date: at the start, then"
              + " at each estimated passage (the average speed given, else 25 km/h). Anyone holding"
              + " the link may read it. Read from the server's cache only — the forecast is"
              + " refreshed in the background, never on request — and always 200: the state is in"
              + " status (OUT_OF_RANGE without a date or once it is past). Cache-Control: private,"
              + " no-cache with an ETag (revalidate with If-None-Match, 304 when unchanged);"
              + " no-store when status is UNAVAILABLE.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Preview weather, in whatever state it is",
        content = @Content(schema = @Schema(implementation = RideWeatherDto.class))),
    @APIResponse(responseCode = "304", description = "Unchanged since the ETag sent"),
    @APIResponse(
        responseCode = "404",
        description = "Preview not found or expired",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @PermitAll
  public Response getPreviewWeather(
      @Parameter(description = "Public preview identifier") @PathParam("previewId")
          String previewId,
      @Context Request request) {
    RideWeatherAnswer answer = gpxPreviewService.getWeather(previewId);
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

  @GET
  @RequiresScope(OAuthScope.READ)
  @Path("/{previewId}/planner-state")
  @Operation(
      operationId = "getPreviewPlannerState",
      summary = "Get the planner state of an analysed GPX file",
      description =
          "The control points, routed pieces and imported ranges the preview was last saved with,"
              + " for its edit page. Only the creator may read it. 'state' is absent when there is"
              + " none to read back.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "State retrieved (or absent)",
        content = @Content(schema = @Schema(implementation = PlannerStateResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "User is not the creator",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Preview not found or expired",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response getPlannerState(
      @Parameter(description = "Public preview identifier") @PathParam("previewId")
          String previewId) {
    return Response.ok(gpxPreviewService.getPlannerState(previewId))
        .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
        .build();
  }

  @GET
  @NoScopeRequired
  @Path("/{previewId}/thumbnail/{size}")
  @Operation(
      operationId = "getGpxPreviewThumbnail",
      summary = "Download the map thumbnail of an analysed GPX file",
      description =
          "The preview's map thumbnail, resized to the requested size and encoded in the best"
              + " format the Accept header allows. Whoever holds the preview identifier may read"
              + " it.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Thumbnail image",
        content =
            @Content(
                mediaType = "image/*",
                schema = @Schema(type = SchemaType.STRING, format = "binary"))),
    @APIResponse(
        responseCode = "404",
        description = "Preview not found, expired, or has no thumbnail",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @PermitAll
  public Response getThumbnail(
      @HeaderParam("Accept") String accept,
      @Parameter(description = "Public preview identifier") @PathParam("previewId")
          String previewId,
      @Parameter(description = "Requested square size in pixels") @PathParam("size") int size,
      @Parameter(
              description =
                  "card: a picture size wide and size × 630/1200 high framed on the tracks, for"
                      + " link previews (size is then capped at 1200); the square when the preview"
                      + " does not know where its tracks are.")
          @QueryParam("frame")
          @Nullable ImageFrame frame) {
    return gpxPreviewService.getThumbnail(previewId, size, accept, frame);
  }

  @GET
  @NoScopeRequired
  @Path("/{previewId}/gpx")
  // The wildcard for the app, which sends « Accept: application/json » with every request: with the
  // file's type alone it got a 406 (docs/LEDGER_*.md MOB-184). The answer is always the file's
  // type.
  @Produces({"application/gpx+xml", MediaType.WILDCARD})
  @Operation(
      operationId = "downloadGpxPreviewGpx",
      summary = "Download an analysed GPX file as GPX",
      description = "Whoever holds the preview identifier may download it.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "GPX file",
        content =
            @Content(
                mediaType = "application/gpx+xml",
                schema = @Schema(type = SchemaType.STRING, format = "binary"))),
    @APIResponse(
        responseCode = "404",
        description = "Preview not found or expired",
        content =
            @Content(
                mediaType = MediaType.APPLICATION_JSON,
                schema = @Schema(implementation = ErrorResponse.class)))
  })
  @PermitAll
  public Response downloadGpx(
      @Parameter(description = "Public preview identifier") @PathParam("previewId")
          String previewId) {
    return gpxPreviewService.downloadGpx(previewId);
  }

  @GET
  @NoScopeRequired
  @Path("/{previewId}/fit")
  // The wildcard: see downloadGpx
  @Produces({"application/vnd.ant.fit", MediaType.WILDCARD})
  @Operation(
      operationId = "downloadGpxPreviewFit",
      summary = "Download an analysed GPX file as FIT",
      description = "Whoever holds the preview identifier may download it.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "FIT file",
        content =
            @Content(
                mediaType = "application/vnd.ant.fit",
                schema = @Schema(type = SchemaType.STRING, format = "binary"))),
    @APIResponse(
        responseCode = "404",
        description = "Preview not found or expired",
        content =
            @Content(
                mediaType = MediaType.APPLICATION_JSON,
                schema = @Schema(implementation = ErrorResponse.class)))
  })
  @PermitAll
  public Response downloadFit(
      @Parameter(description = "Public preview identifier") @PathParam("previewId")
          String previewId) {
    return gpxPreviewService.downloadFit(previewId);
  }

  @PUT
  @RequiresScope(OAuthScope.CONTENT)
  @Path("/{previewId}")
  @Consumes(MediaType.MULTIPART_FORM_DATA)
  @Operation(
      summary = "Update an analysed GPX file",
      description =
          "Rename the preview and, when a new GPX file or planner points are provided, replay the"
              + " pipeline to replace its track. Only the creator may edit.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Preview updated successfully",
        content = @Content(schema = @Schema(implementation = GpxPreviewDto.class))),
    @APIResponse(
        responseCode = "400",
        description =
            "Invalid request or GPX file, or a date past the number of previews with a departure"
                + " to come an account may hold (PREVIEW_UPCOMING_DATED_LIMIT_REACHED)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description =
            "User is not the creator (FORBIDDEN), or the new track is drawn and the caller's"
                + " personal planner quota is spent (PLANNER_QUOTA_REACHED, scope PERSONAL)",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Preview not found or expired",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "429",
        description =
            "Too many saves of dated previews asking for new forecasts today"
                + " (PREVIEW_FORECAST_DAILY_LIMIT_REACHED); Retry-After gives the seconds to the"
                + " next UTC day. The same save without a date passes",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public GpxPreviewDto updatePreview(
      @Parameter(description = "Public preview identifier") @PathParam("previewId")
          String previewId,
      @RestForm("preview") @PartType(MediaType.APPLICATION_JSON) @Valid @NotNull
          GpxPreviewUpdateRequest request,
      @RestForm("gpxFile") @Nullable FileUpload gpxFile) {
    return gpxPreviewService.updatePreview(
        previewId,
        request.name(),
        GpxUploads.uploadedGpx(gpxFile),
        request.points(),
        request.plannerState(),
        request.waypoints(),
        new PreviewDepartureEdit(
            request.departure(),
            Boolean.TRUE.equals(request.clearDeparture()),
            request.averageSpeed(),
            Boolean.TRUE.equals(request.clearAverageSpeed())));
  }

  /** The {@code departure} form field: a wall time without offset, else a 400. */
  private static @Nullable EventDateTime departure(@Nullable String text) {
    if (text == null || text.isBlank()) {
      return null;
    }
    try {
      return EventDateTime.parse(text);
    } catch (DateTimeException e) {
      throw new BadRequestException(ErrorCode.BAD_REQUEST, e);
    }
  }

  /**
   * The {@code averageSpeed} form field, km/h within the bounds of {@link GpxLimits}, else a 400.
   * {@link BigDecimal} and not {@code Float.valueOf}, which reads « NaN », « Infinity » and « 25f ».
   */
  private static @Nullable Float averageSpeed(@Nullable String text) {
    if (text == null || text.isBlank()) {
      return null;
    }
    String trimmed = text.trim();
    // Before parsing: BigDecimal's cost is quadratic in the digits, and a form field may be huge.
    if (trimmed.length() > GpxLimits.MAX_AVERAGE_SPEED_CHARS) {
      throw new BadRequestException(ErrorCode.BAD_REQUEST);
    }
    float speed;
    try {
      speed = new BigDecimal(trimmed).floatValue();
    } catch (NumberFormatException e) {
      throw new BadRequestException(ErrorCode.BAD_REQUEST, e);
    }
    if (speed < GpxLimits.MIN_AVERAGE_SPEED_KMH || speed > GpxLimits.MAX_AVERAGE_SPEED_KMH) {
      throw new BadRequestException(ErrorCode.BAD_REQUEST);
    }
    return speed;
  }

  @DELETE
  @RequiresScope(OAuthScope.CONTENT)
  @Path("/{previewId}")
  @Operation(summary = "Delete an analysed GPX file", description = "Only the creator may delete")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "Preview deleted successfully"),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "User is not the creator",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Preview not found or expired",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response deletePreview(
      @Parameter(description = "Public preview identifier") @PathParam("previewId")
          String previewId) {
    gpxPreviewService.delete(previewId);
    return Response.noContent().build();
  }

  @POST
  @RequiresScope(OAuthScope.PARTICIPATE)
  @Path("/{previewId}/gps/{serviceType}")
  @Operation(
      summary = "Send an analysed GPX file to a GPS service",
      description =
          "Uploads the preview to the current user's connected Garmin, Hammerhead or Wahoo")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Upload completed",
        content = @Content(schema = @Schema(implementation = RouteUploadResponse.class))),
    @APIResponse(
        responseCode = "400",
        description = "GPS service not connected",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "409",
        description =
            "GPS_RECONNECT_REQUIRED: the service refuses the user's token, or (Garmin) the course"
                + " permission was withdrawn; only connecting the service again helps",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "429",
        description = "GPS_RATE_LIMITED: the service asked to wait; Retry-After gives the seconds",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "503",
        description = "GPS_UPLOAD_FAILED: the service failed or refused the upload",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Preview not found or expired",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public RouteUploadResponse uploadToGpsService(
      @Parameter(description = "Public preview identifier") @PathParam("previewId")
          String previewId,
      @Parameter(description = "GPS service type") @PathParam("serviceType")
          GpsServiceType serviceType) {
    return gpxPreviewService.uploadToGpsService(previewId, serviceType);
  }

  @POST
  @RequiresScope(OAuthScope.CONTENT)
  @Path("/{previewId}/routes/{teamSlug}")
  @Operation(
      summary = "Save an analysed GPX file as a route",
      description =
          "Creates a team route from the preview's original upload. A preview that was drawn in the"
              + " route planner (drawn = true) is refused with ROUTE_PLANNER_DISABLED when the team"
              + " has no route planner; an imported GPX file can become a route of any team.")
  @APIResponses({
    @APIResponse(
        responseCode = "201",
        description = "Route created successfully",
        content = @Content(schema = @Schema(implementation = RouteDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "Invalid request, or drawn preview and team without route planner",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description =
            "User is not a team member, or the preview was drawn and the team's route planner"
                + " quota is spent (PLANNER_QUOTA_REACHED, scope TEAM): the promotion of a drawn"
                + " preview counts one save of the team",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Preview or team not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response createRouteFromPreview(
      @Parameter(description = "Public preview identifier") @PathParam("previewId")
          String previewId,
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Valid @NotNull RouteRequest request) {
    RouteDto route = gpxPreviewService.createRoute(previewId, teamSlug, request);
    return Response.status(Response.Status.CREATED).entity(route).build();
  }

  @POST
  @RequiresScope(OAuthScope.CONTENT)
  @Path("/{previewId}/copy")
  @Operation(
      operationId = "copyGpxPreview",
      summary = "Copy an analysed GPX file",
      description =
          "Creates a new preview owned by the caller from any preview they have the link of, under"
              + " the given name: same track, surface and waypoints, and the average speed and"
              + " departure date when still to come. The planner state is private to the creator:"
              + " only a copy by the creator keeps it. A copy counts no planner save, whatever the"
              + " personal quota. Kept 30 days from its creation; the source is left as it is.")
  @APIResponses({
    @APIResponse(
        responseCode = "201",
        description = "Preview copied successfully",
        content = @Content(schema = @Schema(implementation = GpxPreviewDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "Invalid name",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Preview not found or expired",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response copyPreview(
      @Parameter(description = "Public preview identifier") @PathParam("previewId")
          String previewId,
      @Valid @NotNull GpxPreviewCopyRequest request) {
    GpxPreviewDto copy = gpxPreviewService.copy(previewId, request.name());
    return Response.status(Response.Status.CREATED).entity(copy).build();
  }
}
