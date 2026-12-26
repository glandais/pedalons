package fr.pedalons.service.gpx;

import fr.pedalons.common.GeoPoint;
import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.common.exception.NotFoundException;
import fr.pedalons.common.planner.PlannerState;
import fr.pedalons.domain.asset.TrackExtent;
import fr.pedalons.domain.gpx.GpxPreview;
import fr.pedalons.domain.gpx.GpxPreview.PreviewTrack;
import fr.pedalons.domain.gpx.PreviewNamedFeaturesDocument;
import fr.pedalons.domain.gpx.PreviewRawLinesDocument;
import fr.pedalons.domain.gpx.PreviewSurfacesDocument;
import fr.pedalons.domain.gpx.PreviewWaypointDetail;
import fr.pedalons.domain.gpx.PreviewWaypointsDocument;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.route.PlannerStateDocument;
import fr.pedalons.domain.route.TrackSurfaceDocument;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.common.EventDateTime;
import fr.pedalons.dto.common.PedalonsPage;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.gps.response.RouteUploadResponse;
import fr.pedalons.dto.gpx.request.PreviewDepartureEdit;
import fr.pedalons.dto.gpx.response.GpxPreviewDto;
import fr.pedalons.dto.gpx.response.GpxPreviewListResponse;
import fr.pedalons.dto.gpx.response.GpxPreviewSummaryDto;
import fr.pedalons.dto.routes.request.RouteRequest;
import fr.pedalons.dto.routes.request.WaypointRequest;
import fr.pedalons.dto.routes.response.PlannerStateResponse;
import fr.pedalons.dto.routes.response.RouteDto;
import fr.pedalons.dto.weather.response.RideWeatherAnswer;
import fr.pedalons.dto.weather.response.RideWeatherDto;
import fr.pedalons.dto.weather.response.WeatherAttributionDto;
import fr.pedalons.enums.ActionType;
import fr.pedalons.enums.ElevationQuality;
import fr.pedalons.enums.ElevationState;
import fr.pedalons.enums.EntityType;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.enums.ImageFrame;
import fr.pedalons.enums.WeatherStatus;
import fr.pedalons.infrastructure.gps.RouteMeta;
import fr.pedalons.infrastructure.gpx.CoursePoint;
import fr.pedalons.infrastructure.imgproxy.ImgProxyService;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoGateway;
import fr.pedalons.infrastructure.storage.StorageService;
import fr.pedalons.repository.gpx.GpxPreviewRepository;
import fr.pedalons.repository.gpx.PreviewWeatherRow;
import fr.pedalons.service.asset.AssetService;
import fr.pedalons.service.change.ChangeNature;
import fr.pedalons.service.change.ChangeType;
import fr.pedalons.service.change.ContentChanges;
import fr.pedalons.service.elevation.ElevationRefreshService;
import fr.pedalons.service.gps.GpsService;
import fr.pedalons.service.limits.PlanLimits;
import fr.pedalons.service.limits.PlannerQuota;
import fr.pedalons.service.limits.PreviewForecastQuota;
import fr.pedalons.service.route.GpxLimits;
import fr.pedalons.service.route.GpxProcessingService;
import fr.pedalons.service.route.GpxProcessingService.ComputedGpx;
import fr.pedalons.service.route.RouteService;
import fr.pedalons.service.route.planner.PlannerStates;
import fr.pedalons.service.route.planner.PolylineCodec;
import fr.pedalons.service.route.response.TrackMetadata;
import fr.pedalons.service.route.waypoint.AnchoredWaypoint;
import fr.pedalons.service.route.waypoint.TrackAxis;
import fr.pedalons.service.route.waypoint.WaypointAnchoring;
import fr.pedalons.service.route.waypoint.WaypointDraft;
import fr.pedalons.service.route.waypoint.WaypointDrafts;
import fr.pedalons.service.route.waypoint.WaypointExports;
import fr.pedalons.service.route.waypoint.WaypointPlan;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.SecurityVerifier;
import fr.pedalons.service.security.annotation.Logged;
import fr.pedalons.service.security.annotation.Public;
import fr.pedalons.service.surface.SurfaceRefreshService;
import fr.pedalons.service.surface.TrackSurfaceReadout;
import fr.pedalons.service.team.TeamService;
import fr.pedalons.service.thumbnail.ThumbnailService;
import fr.pedalons.service.weather.RideWeatherService;
import fr.pedalons.service.weather.WeatherEtag;
import fr.pedalons.service.weather.WeatherFetchWake;
import fr.pedalons.service.weather.WeatherPlanner;
import io.github.glandais.engine.gpx.GpxDocument;
import io.hypersistence.tsid.TSID;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.LockModeType;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.core.Response;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.geolatte.geom.G2D;
import org.geolatte.geom.LineString;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import tools.jackson.databind.ObjectMapper;

/**
 * GPX previews: files uploaded through the GPX tools page, analysed and rendered without ever
 * becoming a {@code Route}.
 *
 * <p>Files live in S3 under {@code gpx-previews/{publicId}/}, written through {@link
 * StorageService} rather than {@code AssetService} — an {@code Asset} requires a team, and a
 * preview has none. Those keys carry no domain prefix, so <b>every</b> access must resolve the
 * preview through {@link GpxPreviewRepository#findByPublicId} first: that domain-filtered lookup is
 * the only thing standing between a leaked identifier and a cross-tenant read.
 *
 * <p>The three track files (original GPX, filtered GPX, FIT) live under {@code
 * gpx-previews/{publicId}/{filesRevision}/}: every save of the track writes a <b>new</b> revision,
 * switched in the final transaction, and the old one is deleted after commit, so the HD catch-up
 * ({@code ElevationRefreshService}, docs/LEDGER_*.md API-131) can tell whether the track it read is
 * still the current one. A {@code null} {@link GpxPreview#getFilesRevision()} is the flat layout
 * ({@code gpx-previews/{publicId}/original.gpx}) of the previews that predate it; <b>every</b> key
 * of a track file goes through {@link #trackKey} to honour both. The thumbnail stays flat.
 */
@ApplicationScoped
public class GpxPreviewService {

  private static final Logger LOG = Logger.getLogger(GpxPreviewService.class);

  private static final String KEY_PREFIX = "gpx-previews/";
  private static final String ORIGINAL_GPX = "original.gpx";
  private static final String FILTERED_GPX = "filtered.gpx";
  private static final String FIT = "route.fit";

  /** A WebP since version 4: the key kept its name, the previews already stored are under it. */
  private static final String THUMBNAIL_LIGHT = "thumbnail-light.png";

  private static final List<String> TRACK_FILES = List.of(ORIGINAL_GPX, FILTERED_GPX, FIT);
  private static final String GPX_CONTENT_TYPE = "application/gpx+xml";
  private static final String FIT_CONTENT_TYPE = "application/vnd.ant.fit";

  /** Previews are throwaway artifacts; keep them for a month, like biketeam's /gpxtool. */
  public static final int RETENTION_DAYS = 30;

  @Inject PlannerQuota plannerQuota;

  @Inject GpxProcessingService gpxProcessingService;

  @Inject GpxPreviewRepository gpxPreviewRepository;

  @Inject StorageService storageService;

  @Inject GpsService gpsService;

  @Inject RouteService routeService;

  @Inject TeamService teamService;

  @Inject SecurityVerifier securityVerifier;

  @Inject ThumbnailService thumbnailService;

  @Inject ImgProxyService imgProxyService;

  @Inject PedalonsQueryContext pedalonsContext;

  @Inject ElevationRefreshService elevationRefreshService;

  @Inject AssetService assetService;

  @Inject PlannerStates plannerStates;

  @Inject SurfaceRefreshService surfaceRefreshService;

  @Inject PreviewDepartures previewDepartures;

  @Inject PreviewForecastQuota previewForecastQuota;

  @Inject WeatherPlanner weatherPlanner;

  @Inject WeatherFetchWake weatherFetchWake;

  @Inject PlanLimits planLimits;

  @Inject ContentChanges contentChanges;

  @Inject RideWeatherService rideWeatherService;

  @Inject ObjectMapper objectMapper;

  /**
   * Parses and analyses an uploaded GPX file, stores it, and returns the persisted preview.
   *
   * <p>Deliberately not {@code @Transactional}: the pipeline (elevation, Douglas-Peucker, climb
   * detection) and the two S3 uploads run with no DB connection held, and only the final insert
   * opens a transaction.
   */
  public GpxPreview create(Path gpxPath, String fallbackName) {
    return create(gpxProcessingService.parseGpx(gpxPath), fallbackName);
  }

  /**
   * Shared core: analyses an already-parsed {@link GpxDocument} (from an uploaded file or from
   * planner points), stores it, and returns the persisted preview. See {@link #create(Path,
   * String)} for why this is deliberately not {@code @Transactional}.
   */
  public GpxPreview create(GpxDocument gpx, String fallbackName) {
    return create(gpx, fallbackName, false);
  }

  /**
   * As {@link #create(GpxDocument, String)}, recording whether the track was {@code drawn} in the
   * planner (true) or comes from an imported file (false).
   */
  public GpxPreview create(GpxDocument gpx, String fallbackName, boolean drawn) {
    return create(gpx, fallbackName, drawn, null);
  }

  /**
   * As {@link #create(GpxDocument, String, boolean)}, also keeping the planner {@code state} the
   * track was derived from, for the edit page to read back (docs/LEDGER_*.md WEB-100, C4a).
   */
  public GpxPreview create(
      GpxDocument gpx, String fallbackName, boolean drawn, @Nullable PlannerState state) {
    return create(gpx, fallbackName, drawn, state, WaypointPlan.FROM_DOCUMENT);
  }

  /**
   * As {@link #create(GpxDocument, String, boolean, PlannerState)}, placing the waypoints of {@code
   * plan} (docs/LEDGER_*.md WEB-100, C3c): the file's, or the editor's list.
   */
  public GpxPreview create(
      GpxDocument gpx,
      String fallbackName,
      boolean drawn,
      @Nullable PlannerState state,
      WaypointPlan plan) {
    return create(gpx, fallbackName, drawn, state, plan, PreviewDepartureEdit.KEEP);
  }

  /**
   * As {@link #create(GpxDocument, String, boolean, PlannerState, WaypointPlan)}, also taking the
   * departure date and average speed (docs/LEDGER_*.md API-153). Dated, the weather cells it needs
   * are asked for once the row is committed, so the forecast does not wait for the next planner
   * pass.
   *
   * <p>A {@code drawn} preview is a save of a drawn track: it counts against the creator's personal
   * planner quota, in the transaction of the insert, and is refused when that quota is spent
   * (docs/LEDGER_*.md BILL-10).
   */
  public GpxPreview create(
      GpxDocument gpx,
      String fallbackName,
      boolean drawn,
      @Nullable PlannerState state,
      WaypointPlan plan,
      PreviewDepartureEdit edit) {
    return create(gpx, fallbackName, drawn, state, plan, edit, true, drawn, null);
  }

  /**
   * As {@link #create(GpxDocument, String, boolean, PlannerState, WaypointPlan,
   * PreviewDepartureEdit)}; {@code documentNameFirst} false names the preview {@code fallbackName}
   * whatever the file says — a copy of a route keeps the route's title (docs/LEDGER_*.md API-180).
   * {@code countedSave} records a save against the creator's personal planner quota: false for a
   * copy of a route, which keeps the route's {@code drawn} flag but draws nothing — like a
   * duplicate of a route, which the team quota does not count either (docs/LEDGER_*.md BILL-10).
   */
  private GpxPreview create(
      GpxDocument gpx,
      String fallbackName,
      boolean drawn,
      @Nullable PlannerState state,
      WaypointPlan plan,
      PreviewDepartureEdit edit,
      boolean documentNameFirst,
      boolean countedSave,
      @Nullable List<@Nullable TrackSurfaceDocument> surfacesOverride) {
    User creator = pedalonsContext.getUser();
    Domain domain = pedalonsContext.getDomain();
    UUID publicId = UUID.randomUUID();
    long revision = newRevision();
    ElevationQuality quality = elevationRefreshService.saveQuality();

    List<PreviewTrack> tracks;
    List<String> rawLines;
    List<PreviewWaypointDetail> waypoints;
    TrackMetadata metadata;
    List<@Nullable TrackSurfaceDocument> surfaces;
    @Nullable PreviewNamedFeaturesDocument namedFeatures;
    double fallbackKm;
    try (ComputedGpx computed = gpxProcessingService.computeGpx(gpx, quality, plan)) {
      uploadTrackFiles(
          publicId, revision, computed.originalGpx(), computed.filteredGpx(), computed.fitFile());

      tracks = toPreviewTracks(computed);
      rawLines = toRawLines(computed);
      waypoints = PreviewWaypoints.toDetails(computed.waypoints());
      metadata = computed.aggregated();
      surfaces =
          surfacesOverride != null && surfacesOverride.size() == computed.tracks().size()
              ? surfacesOverride
              : gpxProcessingService.surfaceDocuments(computed, state);
      namedFeatures = namedFeaturesOf(revision, computed);
      fallbackKm = computed.fallbackAfterErrorKm();
    } catch (IOException e) {
      deleteFiles(publicId, revision);
      throw new BusinessException(ErrorCode.GPX_FAILURE, e);
    } catch (RuntimeException e) {
      deleteFiles(publicId, revision);
      throw e;
    }

    String name = documentNameFirst ? documentName(gpx, fallbackName) : fallbackName;
    GpxPreview preview =
        new GpxPreview(
            publicId,
            domain,
            creator,
            truncateName(name),
            metadata.distance(),
            metadata.elevationGain(),
            metadata.elevationLoss(),
            metadata.hilliness(),
            tracks,
            PreviewWaypoints.legacy(waypoints));
    preview.setWaypointDetails(new PreviewWaypointsDocument(revision, waypoints));
    preview.setRawLines(new PreviewRawLinesDocument(revision, rawLines));
    preview.setNamedFeatures(namedFeatures);
    TrackExtent trackExtent = renderAndUploadThumbnail(publicId, tracks);
    preview.setHasThumbnail(trackExtent != null);
    preview.setTrackExtent(trackExtent);
    preview.setDrawn(drawn);
    preview.setFilesRevision(revision);
    preview.setElevationState(stateOf(quality));
    previewDepartures.apply(preview, edit);
    preview.setElevationPipeline(pipelineOf(quality, fallbackKm));
    if (state != null) {
      preview.setPlannerState(new PlannerStateDocument(revision, state));
    }
    if (surfaces != null) {
      preview.setSurfaces(new PreviewSurfacesDocument(revision, surfaces));
    }

    try {
      QuarkusTransaction.requiringNew()
          .run(() -> {
            gpxPreviewRepository.persist(preview);
            // Client signal only: WeatherReplanObserver ignores a preview but its HD write
            contentChanges.emit(ChangeType.PREVIEW, preview.getId(), ChangeNature.CREATED);
            if (countedSave) {
              plannerQuota.recordPersonalSave(preview.getId());
            }
            previewForecastQuota.recordSave(null, preview.getDepartureAt(), true);
            if (quality == ElevationQuality.FAST) {
              // The row first: the request points at it
              gpxPreviewRepository.flush();
              elevationRefreshService.requestPreview(preview, revision);
            }
          });
    } catch (RuntimeException e) {
      deleteFiles(publicId, revision);
      throw e;
    }
    LOG.infov("Created GPX preview {0}", publicId);
    if (preview.getDepartureAt() != null) {
      weatherPlanner.requestPreview(preview.getId());
      wakeWeatherFetch();
    }
    return preview;
  }

  /** Analyses an uploaded GPX file. Entry point for the API layer. */
  @Logged
  public GpxPreviewDto createPreview(Path gpxPath, String fallbackName) {
    return createPreview(gpxPath, fallbackName, PreviewDepartureEdit.KEEP);
  }

  /** As {@link #createPreview(Path, String)}, with a departure date and average speed. */
  @Logged
  public GpxPreviewDto createPreview(
      Path gpxPath, String fallbackName, PreviewDepartureEdit departure) {
    return toDtoJustSaved(
        create(
            gpxProcessingService.parseGpx(gpxPath),
            fallbackName,
            false,
            null,
            WaypointPlan.FROM_DOCUMENT,
            departure));
  }

  /**
   * Merges several uploaded GPX files into one track ({@link GpxTrackMerger}: the order and
   * direction of the tracks minimising the gaps between them), then runs the same pipeline as a
   * single upload. Entry point for the API layer (docs/LEDGER_*.md API-112).
   *
   * <p>Each file is parsed — and bounded like a single upload — in turn; the distance bound is
   * checked again on the merged track, gaps included, before the pipeline resamples it. Named after
   * the files' own names (or their file names) joined by « + »: the member renames it afterwards.
   *
   * @param gpxPaths the uploaded files, in upload order
   * @param fileNames their client-side names, same order (an entry may be null)
   */
  @Logged
  public GpxPreviewDto createMergedPreview(List<Path> gpxPaths, List<@Nullable String> fileNames) {
    return createMergedPreview(gpxPaths, fileNames, PreviewDepartureEdit.KEEP);
  }

  /** As {@link #createMergedPreview(List, List)}, with a departure date and average speed. */
  @Logged
  public GpxPreviewDto createMergedPreview(
      List<Path> gpxPaths, List<@Nullable String> fileNames, PreviewDepartureEdit departure) {
    if (gpxPaths.size() < GpxLimits.MIN_MERGE_FILES
        || gpxPaths.size() > GpxLimits.MAX_MERGE_FILES) {
      throw new BusinessException(ErrorCode.GPX_MERGE_FILE_COUNT);
    }
    List<GpxDocument> docs = new ArrayList<>();
    List<String> names = new ArrayList<>();
    for (int i = 0; i < gpxPaths.size(); i++) {
      GpxDocument doc = gpxProcessingService.parseGpx(gpxPaths.get(i));
      docs.add(doc);
      names.add(documentName(doc, baseName(i < fileNames.size() ? fileNames.get(i) : null)));
    }
    String name = truncateName(String.join(" + ", names));
    GpxDocument merged = GpxTrackMerger.merge(docs, name);
    GpxLimits.checkTracks(merged);
    return toDtoJustSaved(create(merged, name, false, null, WaypointPlan.FROM_DOCUMENT, departure));
  }

  /** A client-side file name without its {@code .gpx} extension, or "GPX" when there is none. */
  private static String baseName(@Nullable String fileName) {
    if (fileName == null || fileName.isBlank()) {
      return "GPX";
    }
    String trimmed = fileName.strip();
    return trimmed.toLowerCase(Locale.ROOT).endsWith(".gpx") && trimmed.length() > 4
        ? trimmed.substring(0, trimmed.length() - 4)
        : trimmed;
  }

  /**
   * Builds a preview from scratch from planner points (routing already done on the frontend), then
   * runs the same elevation/climb pipeline as an uploaded file. Entry point for the API layer.
   */
  @Logged
  public GpxPreviewDto createPreviewFromPoints(String name, List<GeoPoint> points) {
    return createPreviewFromPoints(name, points, null);
  }

  /**
   * As {@link #createPreviewFromPoints(String, List)}, from the planner state instead of points:
   * the track is derived from the state, which is kept for the edit page (docs/LEDGER_*.md WEB-100,
   * C4a). Points and a state together are refused, and so is neither.
   */
  @Logged
  public GpxPreviewDto createPreviewFromPoints(
      String name, @Nullable List<GeoPoint> points, @Nullable PlannerState plannerState) {
    return createPreviewFromPoints(name, points, plannerState, null);
  }

  /**
   * As {@link #createPreviewFromPoints(String, List, PlannerState)}, with the waypoints the editor
   * placed on the drawing (docs/LEDGER_*.md WEB-100, C3c).
   */
  @Logged
  public GpxPreviewDto createPreviewFromPoints(
      String name,
      @Nullable List<GeoPoint> points,
      @Nullable PlannerState plannerState,
      @Nullable List<WaypointRequest> waypoints) {
    return createPreviewFromPoints(
        name, points, plannerState, waypoints, PreviewDepartureEdit.KEEP);
  }

  /** As above, with a departure date and average speed (docs/LEDGER_*.md API-153). */
  @Logged
  public GpxPreviewDto createPreviewFromPoints(
      String name,
      @Nullable List<GeoPoint> points,
      @Nullable PlannerState plannerState,
      @Nullable List<WaypointRequest> waypoints,
      PreviewDepartureEdit departure) {
    boolean hasPoints = points != null && !points.isEmpty();
    if (hasPoints && plannerState != null) {
      throw new BusinessException(ErrorCode.PLANNER_STATE_INVALID);
    }
    if (!hasPoints && plannerState == null) {
      throw new BusinessException(ErrorCode.GPX_EMPTY);
    }
    checkPlannerAllowed();
    if (plannerState == null || plannerState.drawn()) {
      // Before the pipeline: a spent quota costs nothing (docs/LEDGER_*.md BILL-10)
      plannerQuota.requirePersonalRoom();
    }
    WaypointPlan plan =
        waypoints == null
            ? WaypointPlan.FROM_DOCUMENT
            : new WaypointPlan(WaypointDrafts.fromRequest(waypoints, List.of(), null), false);
    if (plannerState == null) {
      return toDtoJustSaved(
          create(gpxProcessingService.fromPoints(name, points), name, true, null, plan, departure));
    }
    GpxDocument gpx =
        gpxProcessingService.fromPoints(name, plannerStates.validateAndDerive(plannerState));
    return toDtoJustSaved(create(gpx, name, plannerState.drawn(), plannerState, plan, departure));
  }

  /**
   * Refuse a drawn track when the domain's planner is closed. Uploading a {@code .gpx} to the tools,
   * reading and exporting stay open — the flag governs drawing only.
   */
  private void checkPlannerAllowed() {
    if (!pedalonsContext.getDomain().isEnableGpxPlanner()) {
      throw new BusinessException(ErrorCode.ROUTE_PLANNER_DISABLED);
    }
  }

  /**
   * The file's own name — metadata, then first track ({@link GpxProcessingService#documentName}) —
   * else the caller's fallback, the client-side file name.
   */
  private static String documentName(GpxDocument gpx, String fallbackName) {
    String name = GpxProcessingService.documentName(gpx);
    return name != null ? name : fallbackName;
  }

  /**
   * Renames a preview and, when a new GPX file or planner points are supplied, replays the full
   * pipeline to recompute its track and overwrite the stored files. Only the creator may edit.
   *
   * <p>Like {@link #create}, the heavy work (pipeline + S3) runs with no DB connection held; only
   * the final reload-and-mutate opens a transaction. The DTO is built inside that transaction so the
   * lazy {@code createdBy} association resolves while the session is open.
   */
  @Logged
  public GpxPreviewDto updatePreview(
      String publicId, String name, @Nullable Path gpxPath, @Nullable List<GeoPoint> points) {
    return updatePreview(publicId, name, gpxPath, points, null);
  }

  /**
   * As {@link #updatePreview(String, String, Path, List)}, also taking the planner state the new
   * track is derived from (docs/LEDGER_*.md WEB-100, C4a). A file wins over it, and the state is
   * then ignored. Every replacement of the track rewrites or clears the stored state; a rename
   * leaves it.
   */
  @Logged
  public GpxPreviewDto updatePreview(
      String publicId,
      String name,
      @Nullable Path gpxPath,
      @Nullable List<GeoPoint> points,
      @Nullable PlannerState plannerState) {
    return updatePreview(publicId, name, gpxPath, points, plannerState, null);
  }

  /**
   * As {@link #updatePreview(String, String, Path, List, PlannerState)}, also taking the complete
   * list of the waypoints (docs/LEDGER_*.md WEB-100, C3c). With a new track they are placed on it;
   * alone, they rewrite the filtered GPX and the FIT in place and leave the track, its revision and
   * everything computed from it alone. Omitted, they stay (placed again when the track changes; a
   * new file replaces the imported ones and keeps the author's).
   */
  @Logged
  public GpxPreviewDto updatePreview(
      String publicId,
      String name,
      @Nullable Path gpxPath,
      @Nullable List<GeoPoint> points,
      @Nullable PlannerState plannerState,
      @Nullable List<WaypointRequest> waypoints) {
    return updatePreview(
        publicId, name, gpxPath, points, plannerState, waypoints, PreviewDepartureEdit.KEEP);
  }

  /**
   * As above, also taking what the save says of the departure date and the average speed
   * (docs/LEDGER_*.md API-153). Each is kept when left out; a date follows the track when it moves
   * to another zone, keeping its local time. A value together with its removal is a 400. Once
   * saved, a dated preview asks for its weather cells right away, hence a speed change too: it
   * moves the passages.
   */
  @Logged
  public GpxPreviewDto updatePreview(
      String publicId,
      String name,
      @Nullable Path gpxPath,
      @Nullable List<GeoPoint> points,
      @Nullable PlannerState plannerState,
      @Nullable List<WaypointRequest> waypoints,
      PreviewDepartureEdit edit) {
    GpxPreview preview = getByPublicId(publicId);
    if (!preview.getCreatedBy().getId().equals(pedalonsContext.getUserId())) {
      throw new ForbiddenException();
    }
    if (edit.isContradictory()) {
      throw new BadRequestException(ErrorCode.BAD_REQUEST);
    }
    UUID pid = preview.getPublicId();
    boolean hasPoints = points != null && !points.isEmpty();
    if (hasPoints && plannerState != null) {
      throw new BusinessException(ErrorCode.PLANNER_STATE_INVALID);
    }

    GpxDocument gpx = null;
    // A file replaces the track with an import, points replace it with a drawing: the origin
    // follows the last one (A10). A file also wins over a planner state.
    boolean drawn = false;
    PlannerState newState = null;
    if (gpxPath != null) {
      gpx = gpxProcessingService.parseGpx(gpxPath);
    } else if (plannerState != null) {
      checkPlannerAllowed();
      drawn = plannerState.drawn();
      if (drawn) {
        plannerQuota.requirePersonalRoom();
      }
      gpx = gpxProcessingService.fromPoints(name, plannerStates.validateAndDerive(plannerState));
      newState = plannerState;
    } else if (hasPoints) {
      checkPlannerAllowed();
      plannerQuota.requirePersonalRoom();
      gpx = gpxProcessingService.fromPoints(name, points);
      drawn = true;
    }

    Long previewId = preview.getId();
    if (gpx == null && waypoints != null) {
      return withForecastRequested(
          previewId, replaceWaypointsOnly(publicId, previewId, name, waypoints, edit));
    }
    if (gpx == null) {
      // Rename only: nothing to recompute, no request, no new revision. The row is locked first,
      // or this flush of every column could undo the switch of a catch-up committing meanwhile.
      return withForecastRequested(
          previewId,
          QuarkusTransaction.requiringNew()
              .call(() -> {
                lockForUpdate(previewId);
                GpxPreview managed = getByPublicId(publicId);
                managed.setName(truncateName(name));
                applyDeparture(managed, edit, false);
                contentChanges.emit(ChangeType.PREVIEW, previewId, ChangeNature.EDITED);
                return toDto(managed, surfaceRefreshService.readPreview(managed));
              }));
    }

    // Outside the heavy work: a malformed list is a 400 with nothing uploaded
    WaypointPlan plan = updatePlan(preview, waypoints, gpxPath != null);

    // Read on the old track's zone, close enough to refuse before anything is written; the save
    // itself counts, on the final date
    previewForecastQuota.requireRoom(
        preview.getDepartureAt(), previewDepartures.expected(preview, edit), true);

    long revision = newRevision();
    ElevationQuality quality = elevationRefreshService.saveQuality();
    List<PreviewTrack> tracks;
    List<String> rawLines;
    List<PreviewWaypointDetail> placed;
    TrackMetadata metadata;
    List<@Nullable TrackSurfaceDocument> surfaces;
    @Nullable PreviewNamedFeaturesDocument namedFeatures;
    double fallbackKm;
    try (ComputedGpx computed = gpxProcessingService.computeGpx(gpx, quality, plan)) {
      uploadTrackFiles(
          pid, revision, computed.originalGpx(), computed.filteredGpx(), computed.fitFile());
      tracks = toPreviewTracks(computed);
      rawLines = toRawLines(computed);
      placed = PreviewWaypoints.toDetails(computed.waypoints());
      metadata = computed.aggregated();
      surfaces = gpxProcessingService.surfaceDocuments(computed, newState);
      namedFeatures = namedFeaturesOf(revision, computed);
      fallbackKm = computed.fallbackAfterErrorKm();
    } catch (IOException e) {
      deleteTrackFiles(pid, revision);
      throw new BusinessException(ErrorCode.GPX_FAILURE, e);
    } catch (RuntimeException e) {
      deleteTrackFiles(pid, revision);
      throw e;
    }

    TrackExtent trackExtent = renderAndUploadThumbnail(pid, tracks);
    boolean newDrawn = drawn;
    PlannerState stateToStore = newState;
    List<@Nullable TrackSurfaceDocument> computedSurfaces = surfaces;
    PreviewNamedFeaturesDocument computedNamedFeatures = namedFeatures;
    double computedFallbackKm = fallbackKm;

    return withForecastRequested(
        previewId,
        QuarkusTransaction.requiringNew()
            .call(() -> {
              // Whatever happens below, the new revision must not outlive a rollback
              deleteTrackFilesUnlessCommitted(pid, revision);
              lockForUpdate(previewId);
              if (newDrawn) {
                // A redraw is a save of a drawn track, counted with it (docs/LEDGER_*.md BILL-10)
                plannerQuota.recordPersonalSave(previewId);
              }
              GpxPreview managed = getByPublicId(publicId);
              // Read under the lock: a catch-up may have switched revisions since the load
              // above
              Long previous = managed.getFilesRevision();
              managed.setName(truncateName(name));
              managed.setFilesRevision(revision);
              managed.setElevationState(stateOf(quality));
              managed.setElevationPipeline(pipelineOf(quality, computedFallbackKm));
              managed.setDistance(metadata.distance());
              managed.setElevationGain(metadata.elevationGain());
              managed.setElevationLoss(metadata.elevationLoss());
              managed.setHilliness(metadata.hilliness());
              managed.setTracks(tracks);
              // Written with the track it describes, never left over a new one (API-149)
              managed.setRawLines(new PreviewRawLinesDocument(revision, rawLines));
              // Likewise, and cleared when the service gave none (docs/LEDGER_*.md API-281)
              managed.setNamedFeatures(computedNamedFeatures);
              // After the tracks: the zone of the date is the one of the new start
              applyDeparture(managed, edit, true);
              managed.setWaypoints(PreviewWaypoints.legacy(placed));
              managed.setWaypointDetails(new PreviewWaypointsDocument(revision, placed));
              managed.setHasThumbnail(trackExtent != null);
              managed.setTrackExtent(trackExtent);
              managed.setDrawn(newDrawn);
              // Written or cleared with the track it describes, never left over a new one
              managed.setPlannerState(
                  stateToStore == null ? null : new PlannerStateDocument(revision, stateToStore));
              // The surface of the old track left with it (WEB-100, C1b); an HD save has its
              // own, a fast one waits for the catch-up, which writes it (docs/LEDGER_*.md
              // API-150)
              managed.setSurfaces(
                  computedSurfaces == null
                      ? null
                      : new PreviewSurfacesDocument(revision, computedSurfaces));
              if (quality == ElevationQuality.FAST) {
                gpxPreviewRepository.flush();
                elevationRefreshService.requestPreview(managed, revision);
              }
              deleteTrackFilesAfterCommit(pid, previous);
              contentChanges.emit(ChangeType.PREVIEW, previewId, ChangeNature.EDITED);
              return toDto(
                  managed,
                  surfaceRefreshService.savedReadouts(
                      computedSurfaces, tracks.size(), stateOf(quality)));
            }));
  }

  /**
   * What the save says of the date and the speed, then the daily cap on the saves asking for new
   * forecasts (docs/LEDGER_*.md API-154). In the transaction of the save, under the row lock.
   */
  private void applyDeparture(GpxPreview managed, PreviewDepartureEdit edit, boolean newTrack) {
    Instant before = managed.getDepartureAt();
    previewDepartures.apply(managed, edit);
    previewForecastQuota.recordSave(before, managed.getDepartureAt(), newTrack);
  }

  /**
   * Once a save has committed: a dated preview asks for its weather cells now. Runs after the
   * transaction, no lock held; never fails.
   */
  private GpxPreviewDto withForecastRequested(Long previewId, GpxPreviewDto saved) {
    if (saved.departureTime() != null) {
      weatherPlanner.requestPreview(previewId);
      wakeWeatherFetch();
    }
    return saved;
  }

  /**
   * The fast lane of the Illimitée plan (docs/LEDGER_*.md API-240): fetches the cells just asked
   * for at once, for who organizes or administers an {@code UNLOCKED} team — the caller, who owns
   * the preview. Planning at the save stays for everyone. Runs after the save's transaction, so the
   * wake-up starts straight away; never fails.
   */
  private void wakeWeatherFetch() {
    try {
      if (planLimits.immediateWeather(pedalonsContext.getUserId(), pedalonsContext.getDomainId())) {
        weatherFetchWake.wakeAfterCommit();
      }
    } catch (RuntimeException e) {
      LOG.warn("Weather fetch wake-up of a preview failed", e);
    }
  }

  /**
   * The waypoints placed on a track that is replaced: the editor's list when it sent one, else the
   * author's of the preview kept with the file's own (a new file), else all of them (a redraw).
   * Without a list the old track goes with them: they keep their distance when the new one only
   * extends it (docs/LEDGER_*.md API-334).
   */
  private static WaypointPlan updatePlan(
      GpxPreview preview, @Nullable List<WaypointRequest> waypoints, boolean newFile) {
    List<PreviewWaypointDetail> current = preview.readableWaypoints();
    Float oldTotal = preview.getDistance();
    if (waypoints != null) {
      return new WaypointPlan(
          WaypointDrafts.fromRequest(waypoints, PreviewWaypoints.known(current), oldTotal), false);
    }
    TrackAxis previousAxis =
        TrackAxis.ofPointLists(
            preview.getTracks().stream().map(PreviewTrack::trackPoints).toList());
    if (newFile) {
      return new WaypointPlan(
          PreviewWaypoints.drafts(current, oldTotal, true, PreviewWaypoints::isAuthor),
          true,
          previousAxis);
    }
    return new WaypointPlan(
        PreviewWaypoints.drafts(current, oldTotal, true, d -> true), false, previousAxis);
  }

  /**
   * The waypoints alone: placed on the stored track points, and, when the list differs from the
   * stored one, the filtered GPX and the FIT of the <b>current</b> revision are written again in
   * place, under the row lock. The revision is kept, so nothing computed from the track alone (HD
   * profile, surface, planner state, thumbnail) is invalidated. If the S3 write succeeds and the
   * commit fails the files are one save ahead of the row: harmless, the next save rewrites them.
   */
  private GpxPreviewDto replaceWaypointsOnly(
      String publicId,
      Long previewId,
      String name,
      List<WaypointRequest> requested,
      PreviewDepartureEdit edit) {
    return QuarkusTransaction.requiringNew()
        .call(() -> {
          lockForUpdate(previewId);
          GpxPreview managed = getByPublicId(publicId);
          managed.setName(truncateName(name));
          applyDeparture(managed, edit, false);
          List<PreviewWaypointDetail> current = managed.readableWaypoints();
          List<AnchoredWaypoint> anchored =
              WaypointAnchoring.anchor(
                  TrackAxis.ofPointLists(
                      managed.getTracks().stream().map(PreviewTrack::trackPoints).toList()),
                  WaypointDrafts.fromRequest(requested, PreviewWaypoints.known(current), null));
          if (!PreviewWaypoints.same(current, anchored)) {
            List<PreviewWaypointDetail> placed = PreviewWaypoints.toDetails(anchored);
            List<AnchoredWaypoint> placedAnchored = PreviewWaypoints.toAnchored(placed);
            GpxProcessingService.WaypointFileBytes content =
                GpxProcessingService.waypointFileBytes(
                    managed.getName(),
                    managed.getTracks().stream()
                        .map(t -> new GpxProcessingService.StoredTrack(t.name(), t.trackPoints()))
                        .toList(),
                    placedAnchored);
            byte[] gpxBytes = content.filteredGpx().getBytes(StandardCharsets.UTF_8);
            overwrite(trackKey(managed, FILTERED_GPX), gpxBytes, GPX_CONTENT_TYPE);
            overwrite(trackKey(managed, FIT), content.fit(), FIT_CONTENT_TYPE);
            managed.setWaypoints(PreviewWaypoints.legacy(placed));
            // The revision of the files, which did not change
            managed.setWaypointDetails(
                new PreviewWaypointsDocument(
                    Objects.requireNonNullElse(managed.getFilesRevision(), 0L), placed));
          }
          contentChanges.emit(ChangeType.PREVIEW, previewId, ChangeNature.EDITED);
          return toDto(managed, surfaceRefreshService.readPreview(managed));
        });
  }

  private void overwrite(String key, byte[] content, String contentType) {
    storageService.store(key, new ByteArrayInputStream(content), contentType, content.length);
  }

  /**
   * Reads a preview by its public identifier. Entry point for the API layer.
   *
   * <p>Open to anonymous visitors: the link is what grants access, and an unguessable UUID is what
   * makes it shareable. Creating and deleting still require an account.
   */
  @Public
  public GpxPreviewDto getPreview(String publicId) {
    GpxPreview preview = getByPublicId(publicId);
    return toDto(preview, surfaceRefreshService.readPreview(preview));
  }

  /**
   * The weather of a dated preview, read from the cache only (docs/LEDGER_*.md API-153): never a
   * call to the provider, never a write. Open to whoever holds the link, like {@link
   * #getPreview}; an unknown or malformed identifier, or one of another domain, is a 404. Same
   * answer as a ride's, with one leg and no group.
   */
  @Public
  public RideWeatherAnswer getWeather(String publicId) {
    PreviewWeatherRow row =
        gpxPreviewRepository
            .findWeatherRow(pedalonsContext.getDomainId(), parseUuid(publicId))
            .orElseThrow(() -> new NotFoundException(ErrorCode.GPX_NOT_FOUND));
    RideWeatherDto body =
        RideWeatherDto.from(
            rideWeatherService.forPreview(row),
            new WeatherAttributionDto(
                OpenMeteoGateway.ATTRIBUTION_NAME, OpenMeteoGateway.ATTRIBUTION_URL));
    return new RideWeatherAnswer(
        body,
        body.status() == WeatherStatus.UNAVAILABLE ? null : WeatherEtag.of(objectMapper, body));
  }

  /**
   * The planner state of a preview, for its edit page (docs/LEDGER_*.md WEB-100, C4a). Only the
   * creator reads it: a preview is readable by anyone holding its link, its editing state is not.
   * Null when there is none to read back, or when the track was replaced since by a path that does
   * not carry it ({@code files_revision} no longer matches).
   */
  @Logged
  @Transactional
  public PlannerStateResponse getPlannerState(String publicId) {
    GpxPreview preview = getByPublicId(publicId);
    if (!isCreator(preview)) {
      throw new ForbiddenException();
    }
    PlannerStateDocument document = readableState(preview);
    return new PlannerStateResponse(document == null ? null : document.state());
  }

  private boolean isCreator(GpxPreview preview) {
    return preview.getCreatedBy().getId().equals(pedalonsContext.getUserIdNullable());
  }

  /** The stored state when it still describes the current track of the preview, else null. */
  private static @Nullable PlannerStateDocument readableState(GpxPreview preview) {
    PlannerStateDocument document = preview.getPlannerState();
    Long revision = preview.getFilesRevision();
    if (document == null || revision == null || document.trackRevision() != revision) {
      return null;
    }
    return document;
  }

  /**
   * The stored surface documents when they still describe the current tracks of the preview (same
   * revision, same number of tracks), else null.
   */
  private @Nullable List<@Nullable TrackSurfaceDocument> readableSurfaces(GpxPreview preview) {
    PreviewSurfacesDocument document = gpxPreviewRepository.findSurfaces(preview.getId());
    Long revision = preview.getFilesRevision();
    if (document == null
        || revision == null
        || document.trackRevision() != revision
        || document.tracks().size() != preview.getTracks().size()) {
      return null;
    }
    return document.tracks();
  }

  /**
   * Lists the current user's previews still within the retention window, most recent first. Scoped
   * to the caller: only previews they created, in their domain.
   */
  @Logged
  public GpxPreviewListResponse listMine(int page, int size) {
    Instant cutoff = Instant.now().minus(RETENTION_DAYS, ChronoUnit.DAYS);
    PedalonsPage<GpxPreview> previews =
        gpxPreviewRepository.findByCreator(
            pedalonsContext.getDomainId(), pedalonsContext.getUserId(), cutoff, page, size);
    List<GpxPreviewSummaryDto> dtos =
        previews.items().stream().map(GpxPreviewSummaryDto::from).toList();
    return new GpxPreviewListResponse(dtos, previews.total(), page, size);
  }

  /** Resolves a preview within the current domain. Every read path goes through here. */
  public GpxPreview getByPublicId(String publicId) {
    return gpxPreviewRepository
        .findByPublicId(pedalonsContext.getDomainId(), parseUuid(publicId))
        .orElseThrow(() -> new NotFoundException(ErrorCode.GPX_NOT_FOUND));
  }

  /** The DTO of a preview, its surface read ({@link SurfaceRefreshService#readPreview}). */
  public GpxPreviewDto toDto(GpxPreview preview) {
    return toDto(preview, surfaceRefreshService.readPreview(preview));
  }

  /**
   * @param surfaces the surface of each track of the preview
   *     ({@link SurfaceRefreshService#readPreview})
   */
  public GpxPreviewDto toDto(GpxPreview preview, List<TrackSurfaceReadout> surfaces) {
    boolean owned = preview.getCreatedBy().getId().equals(pedalonsContext.getUserIdNullable());
    return GpxPreviewDto.from(preview, owned, surfaces);
  }

  /**
   * The DTO of a preview just saved, whose entity is detached, so its lazy surface stays unread: a
   * fast save has none, it comes with the catch-up (docs/LEDGER_*.md API-150), and only an HD save
   * has anything to read back, in a query of its own.
   */
  private GpxPreviewDto toDtoJustSaved(GpxPreview preview) {
    ElevationState state = preview.getElevationState();
    PreviewSurfacesDocument stored =
        state == ElevationState.HD
            ? QuarkusTransaction.requiringNew()
                .call(() -> gpxPreviewRepository.findSurfaces(preview.getId()))
            : null;
    return toDto(
        preview,
        surfaceRefreshService.savedReadouts(
            stored == null ? null : stored.tracks(), preview.getTracks().size(), state));
  }

  /** Sends a preview's filtered GPX to one of the current user's connected GPS services. */
  @Logged
  public RouteUploadResponse uploadToGpsService(String publicId, GpsServiceType serviceType) {
    GpxPreview preview = getByPublicId(publicId);
    // The course points ride along in the call: the GPX alone cannot tell a service where a point
    // sits on the route (docs/LEDGER_*.md WEB-100, C3c)
    List<CoursePoint> coursePoints =
        WaypointExports.coursePoints(PreviewWaypoints.toAnchored(preview.readableWaypoints()));
    return gpsService.uploadGpx(
        serviceType,
        getFilteredGpxContent(preview),
        RouteMeta.manual(preview.getName(), coursePoints));
  }

  /**
   * Turns a preview into a real route on a team.
   *
   * <p>Replays the pipeline on the original upload rather than reusing the preview's computed
   * tracks, so the route gets its own FIT file and thumbnails and stays independent of whatever
   * processing the preview happened to receive.
   *
   * <p>Team authorization is enforced by {@code RouteService.createRoute}'s {@code @CheckAccess}.
   * A preview that was drawn in the planner is refused here, before the download, when the team has
   * no route planner ({@code ROUTE_PLANNER_DISABLED}): the route is rebuilt from the original GPX,
   * so {@code RouteService} would see a file and let the drawing through. An imported file stays
   * open to every team, like {@code RouteService.checkPlannerAllowed}. Members' rights are checked
   * first, so the flag is not revealed to a non-member.
   *
   * <p>Not watertight, by decision: the GPX of a preview is public, so a drawn track can be exported
   * and re-imported as a file ({@code drawn=false}). Only the drawing is governed
   * (docs/LEDGER_*.md API-127). Same for a planner state made only of imported pieces
   * ({@code PlannerState#drawn()} is false): its source geometry comes from the client, which the
   * server cannot tell from a file it stored, and the effect is that of exporting and re-importing
   * the GPX. Deliberate, owner's decision (WEB-100, C4a).
   */
  @Logged
  public RouteDto createRoute(String publicId, String teamSlug, RouteRequest request) {
    GpxPreview preview = getByPublicId(publicId);
    boolean drawn = preview.isDrawn();
    if (drawn) {
      securityVerifier.verifyAccess(EntityType.ROUTE, ActionType.CREATE, List.of(teamSlug));
      Team team = teamService.getTeam(teamSlug);
      // Before the download; RouteService counts the save against the team's quota
      // (docs/LEDGER_*.md BILL-10)
      plannerQuota.requireTeamRoom(team);
    }
    // Only the creator takes the planner state along: promoting someone else's preview must not
    // make its editing state readable by the editors of the team (WEB-100, C4a).
    PlannerState copied =
        isCreator(preview)
            ? QuarkusTransaction.requiringNew()
                .call(() -> {
                  PlannerStateDocument document = readableState(getByPublicId(publicId));
                  return document == null ? null : document.state();
                })
            : null;
    // The surface, on the other hand, is public on the page of the preview: any caller takes it
    // along, and the route then asks for no computation of its own (WEB-100, C1b)
    List<@Nullable TrackSurfaceDocument> copiedSurfaces =
        QuarkusTransaction.requiringNew().call(() -> readableSurfaces(getByPublicId(publicId)));
    // The waypoints are public on the page of the preview, like the surface: any caller takes them
    // along. original.gpx carries none, so without this a promoted route lost them (API-134).
    List<WaypointDraft> copiedWaypoints =
        QuarkusTransaction.requiringNew()
            .call(() -> {
              GpxPreview current = getByPublicId(publicId);
              return PreviewWaypoints.drafts(
                  current.readableWaypoints(), current.getDistance(), false, d -> true);
            });
    // The raw lines need no copy (docs/LEDGER_*.md API-149): original.gpx is the sanitized raw
    // tracks, and the route recomputes its own raw geometry from it, point for point.
    Path gpxPath = downloadOriginalGpx(preview);
    try {
      return routeService.createRoute(
          teamSlug, request, gpxPath, copied, copiedSurfaces, copiedWaypoints, drawn);
    } finally {
      try {
        Files.deleteIfExists(gpxPath);
      } catch (IOException e) {
        LOG.warnf(e, "Failed to delete temp GPX %s", gpxPath);
      }
    }
  }

  /**
   * A preview made from a team's route, for a caller who may read the route but not edit it
   * (docs/LEDGER_*.md API-180): the route's original GPX, its title, its planner state and its
   * waypoints. The preview is the caller's, like any other: only they edit it and read its planner
   * state. The route is left as it is.
   *
   * <p>The planner state is kept only when the domain's planner is open, as for {@link
   * #createPreviewFromPoints}: its edit page could not use it otherwise. The caller owns {@code
   * gpxPath}.
   */
  @Logged
  public GpxPreviewDto createFromRoute(
      Path gpxPath, String name, @Nullable PlannerState state, List<WaypointDraft> waypoints) {
    PlannerState kept =
        state != null && pedalonsContext.getDomain().isEnableGpxPlanner() ? state : null;
    return toDtoJustSaved(
        create(
            gpxProcessingService.parseGpx(gpxPath),
            name,
            kept != null && kept.drawn(),
            kept,
            new WaypointPlan(waypoints, false),
            PreviewDepartureEdit.KEEP,
            false,
            false,
            null));
  }

  /** What a copy takes from its source, read in one short transaction. */
  private record CopySource(
      @Nullable PlannerState state,
      @Nullable List<@Nullable TrackSurfaceDocument> surfaces,
      List<WaypointDraft> waypoints,
      PreviewDepartureEdit departure) {}

  /**
   * A copy of any preview the caller has the link of (docs/LEDGER_*.md API-197): the original GPX
   * replayed under {@code name}, with what the page of the preview shows — its surface, its
   * waypoints, its average speed and its departure date when still to come. The copy is the
   * caller's, like any other; the source is left as it is.
   *
   * <p>The planner state is private ({@link #getPlannerState}): only the creator's copy keeps it,
   * and only when the domain's planner is open, as in {@link #createFromRoute}; the {@code drawn}
   * flag follows the state kept. A copy draws nothing, so it counts no personal save and is not
   * refused when the quota is spent (docs/LEDGER_*.md BILL-10, as the duplicate of a route).
   *
   * <p>Not {@code @Transactional}, like every creation: the source is read in a short transaction
   * of its own, the pipeline and the uploads hold no connection.
   */
  @Logged
  public GpxPreviewDto copy(String publicId, String name) {
    GpxPreview preview = getByPublicId(publicId);
    CopySource source =
        QuarkusTransaction.requiringNew().call(() -> readCopySource(getByPublicId(publicId)));
    // The download holds no connection, like createRoute
    Path gpxPath = downloadOriginalGpx(preview);
    try {
      PlannerState kept =
          source.state() != null && pedalonsContext.getDomain().isEnableGpxPlanner()
              ? source.state()
              : null;
      return toDtoJustSaved(
          create(
              gpxProcessingService.parseGpx(gpxPath),
              name,
              kept != null && kept.drawn(),
              kept,
              new WaypointPlan(source.waypoints(), false),
              source.departure(),
              false,
              false,
              source.surfaces()));
    } finally {
      try {
        Files.deleteIfExists(gpxPath);
      } catch (IOException e) {
        LOG.warnf(e, "Failed to delete temp GPX %s", gpxPath);
      }
    }
  }

  private CopySource readCopySource(GpxPreview preview) {
    PlannerStateDocument document = isCreator(preview) ? readableState(preview) : null;
    List<@Nullable TrackSurfaceDocument> surfaces = readableSurfaces(preview);
    List<WaypointDraft> waypoints =
        PreviewWaypoints.drafts(
            preview.readableWaypoints(), preview.getDistance(), false, d -> true);
    Instant at = preview.getDepartureAt();
    EventDateTime date = null;
    if (at != null
        && preview.getDepartureZone() != null
        && at.isAfter(Instant.now())
        && gpxPreviewRepository.countUpcomingDated(
                pedalonsContext.getDomainId(), pedalonsContext.getUserId(), Instant.now(), null)
            < GpxLimits.MAX_UPCOMING_DATED_PREVIEWS
        // A copy past either cap is made without the date rather than refused
        && !previewForecastQuota.isSpent()) {
      date =
          EventDateTime.local(LocalDateTime.ofInstant(at, ZoneId.of(preview.getDepartureZone())));
    }
    return new CopySource(
        document == null ? null : document.state(),
        surfaces,
        waypoints,
        PreviewDepartureEdit.of(date, preview.getAverageSpeed()));
  }

  /** Only the creator may delete a preview; anyone with the link may read it. */
  @Logged
  @Transactional
  public void delete(String publicId) {
    GpxPreview preview = getByPublicId(publicId);
    if (!preview.getCreatedBy().getId().equals(pedalonsContext.getUserId())) {
      throw new ForbiddenException();
    }
    lockFresh(preview);
    // Announced before the row goes: « Mes aperçus » on another device drops the line
    // (docs/LEDGER_*.md API-260).
    contentChanges.emit(ChangeType.PREVIEW, preview.getId(), ChangeNature.DELETED);
    gpxPreviewRepository.delete(preview);
    deleteFiles(preview);
  }

  /** The filtered GPX, as sent to GPS services. */
  public byte[] getFilteredGpxContent(GpxPreview preview) {
    return retrieveBytes(preview, FILTERED_GPX);
  }

  /** The FIT export, generated at upload time and stored alongside the GPX files. */
  public byte[] getFitContent(GpxPreview preview) {
    return retrieveBytes(preview, FIT);
  }

  private byte[] retrieveBytes(GpxPreview preview, String fileName) {
    try {
      return readBytes(trackKey(preview, fileName));
    } catch (NoSuchKeyException e) {
      GpxPreview fresh = reloadIfRevisionChanged(preview);
      if (fresh == null) {
        throw e;
      }
      try {
        return readBytes(trackKey(fresh, fileName));
      } catch (IOException ioe) {
        throw new BusinessException(ErrorCode.GPX_FAILURE, ioe);
      }
    } catch (IOException e) {
      throw new BusinessException(ErrorCode.GPX_FAILURE, e);
    }
  }

  private byte[] readBytes(String key) throws IOException {
    try (InputStream is = storageService.retrieve(key)) {
      return is.readAllBytes();
    }
  }

  /**
   * A reader that loaded the row just before an HD catch-up switched its revision asks for files
   * that commit has deleted. The preview as committed now, when it is on another revision; null
   * when it is not (the object is really missing).
   */
  private @Nullable GpxPreview reloadIfRevisionChanged(GpxPreview preview) {
    UUID publicId = preview.getPublicId();
    GpxPreview fresh =
        QuarkusTransaction.requiringNew().call(() -> getByPublicId(publicId.toString()));
    return Objects.equals(fresh.getFilesRevision(), preview.getFilesRevision()) ? null : fresh;
  }

  /**
   * Streams the preview's filtered GPX as an attachment download. Public, like {@link #getPreview}:
   * anyone holding the link may download it.
   */
  @Public
  public Response downloadGpx(String publicId) {
    GpxPreview preview = getByPublicId(publicId);
    return fileDownload(
        getFilteredGpxContent(preview), GPX_CONTENT_TYPE, preview.getName(), ".gpx");
  }

  /** Streams the preview's FIT export as an attachment download. Public, like {@link #downloadGpx}. */
  @Public
  public Response downloadFit(String publicId) {
    GpxPreview preview = getByPublicId(publicId);
    return fileDownload(getFitContent(preview), FIT_CONTENT_TYPE, preview.getName(), ".fit");
  }

  private static Response fileDownload(
      byte[] content, String contentType, String name, String extension) {
    return Response.ok(content)
        .type(contentType)
        .header(
            "Content-Disposition",
            "attachment; filename=\"" + downloadFileName(name, extension) + "\"")
        .build();
  }

  /** A safe download filename derived from the preview name, e.g. {@code "Col du Galibier.gpx"}. */
  private static String downloadFileName(String name, String extension) {
    String base = name.replaceAll("[^a-zA-Z0-9-_. ]", "_").strip();
    return (base.isEmpty() ? "track" : base) + extension;
  }

  /**
   * Downloads the stored original — the upload's full-resolution track, already stripped of
   * timestamps and sensor data ({@code GpxSanitizer}) — to a temp file, so route creation can
   * replay the full pipeline on it and produce its own FIT and thumbnails.
   *
   * <p>The caller owns the returned file and must delete it.
   */
  public Path downloadOriginalGpx(GpxPreview preview) {
    try {
      Path temp = Files.createTempFile("gpx-preview-", ".gpx");
      try {
        copyOriginal(trackKey(preview, ORIGINAL_GPX), temp);
      } catch (NoSuchKeyException e) {
        // The row was read just before a catch-up switched revisions: follow it once
        GpxPreview fresh = reloadIfRevisionChanged(preview);
        if (fresh == null) {
          Files.deleteIfExists(temp);
          throw e;
        }
        copyOriginal(trackKey(fresh, ORIGINAL_GPX), temp);
      }
      return temp;
    } catch (IOException e) {
      throw new BusinessException(ErrorCode.GPX_FAILURE, e);
    }
  }

  private void copyOriginal(String key, Path temp) throws IOException {
    try (InputStream is = storageService.retrieve(key)) {
      Files.copy(is, temp, StandardCopyOption.REPLACE_EXISTING);
    }
  }

  /** Purges previews past their retention window, S3 objects first. */
  @Transactional
  public int purgeExpired() {
    Instant cutoff = Instant.now().minus(RETENTION_DAYS, ChronoUnit.DAYS);
    List<GpxPreview> expired = gpxPreviewRepository.findExpired(cutoff);
    for (GpxPreview preview : expired) {
      lockFresh(preview);
      contentChanges.emit(ChangeType.PREVIEW, preview.getId(), ChangeNature.DELETED);
      deleteFiles(preview);
      gpxPreviewRepository.delete(preview);
    }
    return expired.size();
  }

  /** Deletes every preview a user uploaded, S3 objects first — part of an account erasure. */
  @Transactional
  public void forgetCreator(Long domainId, Long userId) {
    for (GpxPreview preview : gpxPreviewRepository.findAllByCreator(domainId, userId)) {
      lockFresh(preview);
      deleteFiles(preview);
      gpxPreviewRepository.delete(preview);
    }
  }

  /**
   * Serves the preview's rendered map thumbnail through imgproxy (used as the Open Graph image).
   * Public: like {@link #getPreview}, the unguessable link is what grants access, and the lookup is
   * domain-filtered. A preview without a stored thumbnail 404s rather than reaching imgproxy.
   */
  @Public
  public Response getThumbnail(
      String publicId, int size, String accept, @Nullable ImageFrame frame) {
    GpxPreview preview = getByPublicId(publicId);
    if (!preview.isHasThumbnail()) {
      throw new NotFoundException(ErrorCode.GPX_NOT_FOUND);
    }
    String thumbnail = key(preview.getPublicId(), THUMBNAIL_LIGHT);
    TrackExtent extent = preview.getTrackExtent();
    Response image =
        frame == ImageFrame.CARD && extent != null
            ? imgProxyService.getCard(accept, thumbnail, extent.width(), extent.height(), size)
            : imgProxyService.getPhoto(accept, thumbnail, size, size);
    return Response.fromResponse(image).build();
  }

  /**
   * Renders a map thumbnail for the preview's tracks and stores it alongside the GPX files. Purely
   * best-effort: any failure logs and returns {@code null} so it never blocks preview creation —
   * the preview simply falls back to the default Open Graph image.
   */
  private @Nullable TrackExtent renderAndUploadThumbnail(UUID publicId, List<PreviewTrack> tracks) {
    List<ThumbnailService.ThumbnailTrack> thumbnailTracks =
        tracks.stream()
            .map(t -> new ThumbnailService.ThumbnailTrack(t.name(), t.trackPoints()))
            .toList();
    Path temp = null;
    try {
      temp = Files.createTempFile("gpx-preview-thumb-", ".webp");
      TrackExtent extent = thumbnailService.renderLightThumbnail(temp.toFile(), thumbnailTracks);
      if (extent == null) {
        return null;
      }
      try (InputStream is = new FileInputStream(temp.toFile())) {
        // As drawn, not re-encoded (docs/LEDGER_*.md API-265)
        storageService.storeRenderedMap(
            key(publicId, THUMBNAIL_LIGHT), is, temp.toFile().length(), Map.of());
      }
      return extent;
    } catch (Exception e) {
      LOG.warnf(e, "Thumbnail render/upload failed for GPX preview %s", publicId);
      return null;
    } finally {
      if (temp != null) {
        try {
          Files.deleteIfExists(temp);
        } catch (IOException e) {
          LOG.warnf(e, "Failed to delete temp thumbnail %s", temp);
        }
      }
    }
  }

  /**
   * The pipeline a save records: none for a fast profile, which the catch-up stamps when it
   * replaces it, nor for an HD one that fell back on part of the track, nor with the surface off;
   * all stay to recompute (docs/LEDGER_*.md API-150).
   */
  private @Nullable Short pipelineOf(ElevationQuality quality, double fallbackKm) {
    return quality == ElevationQuality.HD && fallbackKm == 0
        ? gpxProcessingService.hdPipeline()
        : null;
  }

  /** The state a save computed with {@code quality} leaves the preview in. */
  private static ElevationState stateOf(ElevationQuality quality) {
    return quality == ElevationQuality.FAST ? ElevationState.PENDING : ElevationState.HD;
  }

  /** A fresh token for a set of track files. */
  public static long newRevision() {
    return TSID.Factory.getTsid().toLong();
  }

  private void store(String key, File file, String contentType) throws IOException {
    try (InputStream is = new FileInputStream(file)) {
      storageService.store(key, is, contentType, file.length());
    }
  }

  /** Uploads the three track files under {@code revision}: no row points at them yet. */
  private void uploadTrackFiles(
      UUID publicId, long revision, File original, File filtered, File fit) throws IOException {
    store(trackKey(publicId, revision, ORIGINAL_GPX), original, GPX_CONTENT_TYPE);
    store(trackKey(publicId, revision, FILTERED_GPX), filtered, GPX_CONTENT_TYPE);
    store(trackKey(publicId, revision, FIT), fit, FIT_CONTENT_TYPE);
  }

  /**
   * Uploads the three track files of a preview under {@code revision}, for the HD catch-up. No row
   * points at them until the caller switches {@code files_revision}.
   */
  public void uploadTrackFilesForRefresh(
      UUID publicId, long revision, File original, File filtered, File fit) throws IOException {
    uploadTrackFiles(publicId, revision, original, filtered, fit);
  }

  /** Every file of a freshly created preview, which has no other revision. */
  private void deleteFiles(UUID publicId, @Nullable Long revision) {
    deleteTrackFiles(publicId, revision);
    deleteQuietly(key(publicId, THUMBNAIL_LIGHT));
  }

  /**
   * Every file of a stored preview. The current revision and the thumbnail by name, then whatever
   * else sits under the preview's folder: a revision orphaned by a crash between its upload and its
   * commit, or by a failed cleanup, would otherwise keep the user's full-resolution track forever
   * (erasure included).
   */
  private void deleteFiles(GpxPreview preview) {
    deleteFiles(preview.getPublicId(), preview.getFilesRevision());
    String prefix = KEY_PREFIX + preview.getPublicId() + "/";
    try {
      storageService.deleteByPrefix(prefix);
    } catch (Exception e) {
      LOG.warnf(e, "S3 prefix cleanup failed for GPX preview folder %s", prefix);
    }
  }

  /** Deletes the three track files of {@code revision} now ({@code null}: the flat layout). */
  public void deleteTrackFiles(UUID publicId, @Nullable Long revision) {
    for (String fileName : TRACK_FILES) {
      deleteQuietly(trackKey(publicId, revision, fileName));
    }
  }

  /** Deletes the track files of {@code revision} once the transaction has committed. */
  public void deleteTrackFilesAfterCommit(UUID publicId, @Nullable Long revision) {
    for (String fileName : TRACK_FILES) {
      assetService.deleteAfterCommit(trackKey(publicId, revision, fileName));
    }
  }

  /** Deletes the track files of {@code revision} unless the transaction commits. */
  public void deleteTrackFilesUnlessCommitted(UUID publicId, @Nullable Long revision) {
    for (String fileName : TRACK_FILES) {
      assetService.deleteUnlessCommitted(trackKey(publicId, revision, fileName));
    }
  }

  private void deleteQuietly(String key) {
    try {
      storageService.delete(key);
    } catch (Exception e) {
      LOG.warnf(e, "S3 cleanup failed for GPX preview file %s", key);
    }
  }

  /**
   * Locks the preview's row for the rest of the transaction and loads it from it. Called first in
   * a transaction that rewrites the row, so it starts from what a concurrent catch-up committed
   * and the flush does not overwrite its switch of revision.
   */
  private void lockForUpdate(Long previewId) {
    gpxPreviewRepository
        .getEntityManager()
        .find(GpxPreview.class, previewId, LockModeType.PESSIMISTIC_WRITE);
  }

  /** As {@link #lockForUpdate}, for an entity this transaction already holds: reloads it. */
  private void lockFresh(GpxPreview preview) {
    gpxPreviewRepository.getEntityManager().refresh(preview, LockModeType.PESSIMISTIC_WRITE);
  }

  /**
   * The stored files of a preview, as {@code fileName -> storage key}.
   *
   * <p>For the GDPR data export, which has to reach these objects without duplicating the key
   * layout. The thumbnail is left out: it is a rendering the server produced, not something the
   * user supplied or would recognise.
   */
  public Map<String, String> exportKeys(GpxPreview preview) {
    return Map.of(
        ORIGINAL_GPX, trackKey(preview, ORIGINAL_GPX),
        FILTERED_GPX, trackKey(preview, FILTERED_GPX),
        FIT, trackKey(preview, FIT));
  }

  /**
   * The storage key of a track file ({@code original.gpx}, {@code filtered.gpx}, {@code route.fit})
   * of a preview, in the revision it currently has: the one place that knows the flat layout of a
   * preview with no {@code files_revision}.
   */
  public static String trackKey(GpxPreview preview, String fileName) {
    return trackKey(preview.getPublicId(), preview.getFilesRevision(), fileName);
  }

  public static String trackKey(UUID publicId, @Nullable Long revision, String fileName) {
    return revision == null
        ? key(publicId, fileName)
        : KEY_PREFIX + publicId + "/" + revision + "/" + fileName;
  }

  private static String key(UUID publicId, String fileName) {
    return KEY_PREFIX + publicId + "/" + fileName;
  }

  private static UUID parseUuid(String publicId) {
    try {
      return UUID.fromString(publicId);
    } catch (IllegalArgumentException e) {
      throw new NotFoundException(ErrorCode.GPX_NOT_FOUND);
    }
  }

  private static String truncateName(String name) {
    return name.length() <= 250 ? name : name.substring(0, 250);
  }

  /**
   * The named features of a computed GPX's tracks for the files revision {@code revision}
   * (docs/LEDGER_*.md API-281); null when the service gave none for any track.
   */
  public static @Nullable PreviewNamedFeaturesDocument namedFeaturesOf(
      long revision, ComputedGpx computed) {
    return PreviewNamedFeaturesDocument.of(
        revision, computed.tracks().stream().map(t -> t.namedFeatures()).toList());
  }

  public static List<PreviewTrack> toPreviewTracks(ComputedGpx computed) {
    return computed.tracks().stream()
        .map(t ->
            new PreviewTrack(
                t.name(),
                t.trackPoints(),
                t.climbs(),
                t.metadata().distance(),
                t.metadata().elevationGain(),
                t.metadata().elevationLoss()))
        .toList();
  }

  /**
   * The raw line of every computed track (docs/LEDGER_*.md API-149), as a polyline of precision 6
   * — about 0.1 m, finer than any GPS fix.
   */
  private static List<String> toRawLines(ComputedGpx computed) {
    return computed.tracks().stream()
        .map(t -> {
          LineString<G2D> raw = t.raw();
          double[][] lngLat = new double[raw.getNumPositions()][];
          for (int i = 0; i < lngLat.length; i++) {
            G2D p = raw.getPositionN(i);
            lngLat[i] = new double[] {p.getLon(), p.getLat()};
          }
          return PolylineCodec.encode2(lngLat);
        })
        .toList();
  }
}
