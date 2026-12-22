package fr.pedalons.service.thumbnail;

import fr.pedalons.domain.asset.TrackExtent;
import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.route.GpxTrack;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.AssetType;
import fr.pedalons.infrastructure.storage.StorageService;
import fr.pedalons.repository.thumbnail.ThumbnailBackfillRepository;
import fr.pedalons.service.asset.AssetService;
import fr.pedalons.service.change.ChangeNature;
import fr.pedalons.service.change.ChangeType;
import fr.pedalons.service.change.ContentChanges;
import io.github.glandais.elevation.CoordinatesElevation;
import io.github.glandais.elevation.LatLonElevation;
import io.github.glandais.engine.path.Path;
import io.github.glandais.engine.path.PathJvm;
import io.hypersistence.tsid.TSID;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.io.File;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.hibernate.Hibernate;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

@ApplicationScoped
public class ThumbnailService {

  private static final Logger LOG = Logger.getLogger(ThumbnailService.class);

  @Inject MapThumbnailRenderer renderer;

  @Inject AssetService assetService;

  @Inject StorageService storageService;

  @Inject ThumbnailBackfillRepository backfillRepository;

  @Inject ThumbnailRequestWake requestWake;

  @Inject ContentChanges contentChanges;

  /** As {@link MapThumbnailRenderer}'s: {@link #extentToCome} frames what it will draw. */
  @ConfigProperty(name = "static-map.size", defaultValue = "512")
  int size;

  /**
   * What a ride's thumbnails are drawn from: its routes in drawing order, each with its tracks. A
   * track is never edited in place — a new GPX replaces the route's tracks with new rows — so their
   * ids change exactly when the geometry does. Read it before an edit, hand it to {@link
   * #requestRideThumbnails} after.
   */
  public static List<List<Long>> rideInput(Ride ride) {
    return input(collectRideRoutes(ride));
  }

  /** {@link #rideInput} for a trip: its own route, then its live stages' in order. */
  public static List<List<Long>> tripInput(Trip trip) {
    return input(collectTripRoutes(trip));
  }

  /**
   * Asks for a ride's thumbnails to be drawn once the save has answered ({@code
   * ThumbnailRequestWorker}, docs/LEDGER_*.md OPS-78), only when what they are drawn from changed
   * since {@code before} ({@link #rideInput}), or when they are missing — a render that failed
   * last time is retried. A migration replay rewrites every ride with the same routes: drawing them
   * again each time was its last cost (MIG-4). Runs in the save's transaction: a rollback takes the
   * request away. A ride left with no route has nothing to draw: its thumbnails are removed and it
   * is stamped at once, or by the worker when a request is waiting ({@link #requestOrStamp}).
   */
  public void requestRideThumbnails(Ride ride, List<List<Long>> before) {
    List<List<Long>> after = rideInput(ride);
    if (unchanged(ride, before, after, RIDE_TYPES) || awaited(ride, before, after)) {
      return;
    }
    requestOrStamp(ride, after);
  }

  /**
   * Same routes, thumbnails still missing because the request of an earlier save is waiting and has
   * not failed: that request draws the current routes already. Renewing it would roll back the
   * drawing in progress (stale), and the sheet's autosave every 2 s would keep a new ride without a
   * thumbnail for as long as someone types. A failed one is renewed: a save retries it at once.
   */
  private static boolean awaited(
      TeamEntity entity, List<List<Long>> before, List<List<Long>> after) {
    return before.equals(after)
        && entity.getThumbnailRequestedAt() != null
        && entity.getThumbnailAttempts() == 0;
  }

  /** {@link #requestRideThumbnails} for a trip. */
  public void requestTripThumbnails(Trip trip, List<List<Long>> before) {
    List<List<Long>> after = tripInput(trip);
    if (unchanged(trip, before, after, TRIP_TYPES) || awaited(trip, before, after)) {
      return;
    }
    requestOrStamp(trip, after);
  }

  /** Asks for the thumbnails of a ride or trip just created, persisted, to be drawn after the save. */
  public void requestDraw(TeamEntity created) {
    requestOrStamp(
        created,
        switch (created) {
          case Ride ride -> rideInput(ride);
          case Trip trip -> tripInput(trip);
          default ->
              throw new IllegalArgumentException(
                  "No thumbnail request on " + created.getClass().getSimpleName());
        });
  }

  /**
   * Asks for the thumbnails of a route whose track is new to be drawn after the save. Nothing to
   * compare, unlike a ride: only a save that replaces the track comes here. The previous thumbnails
   * stay until the drawing, so do their URLs (docs/LEDGER_*.md API-128). Runs in the save's
   * transaction, once everything else is in place (the native update flushes).
   */
  public void requestRouteThumbnails(Route route) {
    backfillRepository.request(route.getId());
    requestWake.afterCommit();
  }

  /**
   * Where the tracks will be in the thumbnails of a route that has none yet, for the answer of its
   * save. Null when it has one: the extent sent with a picture is that picture's own, even when it
   * still shows the previous track.
   */
  public @Nullable TrackExtent extentToCome(Route route) {
    if (route.getAssets().stream().anyMatch(a -> THUMBNAIL_TYPES.contains(a.getType()))) {
      return null;
    }
    List<List<double[]>> tracks =
        route.getTracks().stream()
            .map(track ->
                track.getTrackPoints().stream()
                    .map(point -> new double[] {point.lng(), point.lat()})
                    .toList())
            .toList();
    return SquareFrame.extent(
        tracks,
        size,
        MapThumbnailRenderer.MARGIN,
        MapThumbnailRenderer.MAX_RATIO,
        MapThumbnailRenderer.WIDEN);
  }

  private void requestOrStamp(TeamEntity entity, List<List<Long>> input) {
    // A request already waiting may be being drawn, from the former routes: renewed even with no
    // route left, so that this drawing is stale and rolled back instead of storing the former track
    // after the save (docs/LEDGER_*.md API-322). The worker then removes the thumbnails; removing
    // them here too would deadlock with it, which locks their rows before the entity's.
    if (input.isEmpty() && entity.getThumbnailRequestedAt() == null) {
      // Nothing to draw and no call to static-map: removed and stamped, as the drawing would
      draw(entity, false, null);
      return;
    }
    backfillRepository.request(entity.getId());
    requestWake.afterCommit();
  }

  /**
   * The drawing of a request, by {@code ThumbnailRequestWorker}: what the save used to do inline.
   * A failed render leaves the entity without that thumbnail; a success stamps the version. The
   * thumbnails are authored by the entity's creator, no one being signed in.
   *
   * @return whether both thumbnails were drawn (or there was nothing to draw)
   */
  public boolean drawRequested(TeamEntity owner) {
    return draw(owner, false, owner.getCreatedBy());
  }

  /** Tells the clients the thumbnail of the entity changed (docs/LEDGER_*.md API-243). */
  public void announce(TeamEntity entity) {
    ChangeType type =
        switch (Hibernate.unproxy(entity)) {
          case Route r -> ChangeType.ROUTE;
          case Ride r -> ChangeType.RIDE;
          case Trip t -> ChangeType.TRIP;
          default -> null;
        };
    if (type != null) {
      contentChanges.emit(type, entity.getId(), ChangeNature.THUMBNAIL);
    }
  }

  private static final Set<AssetType> RIDE_TYPES =
      Set.of(AssetType.RIDE_THUMBNAIL_LIGHT, AssetType.RIDE_THUMBNAIL_DARK);
  private static final Set<AssetType> TRIP_TYPES =
      Set.of(AssetType.TRIP_THUMBNAIL_LIGHT, AssetType.TRIP_THUMBNAIL_DARK);
  private static final Set<AssetType> THUMBNAIL_TYPES =
      EnumSet.of(
          AssetType.ROUTE_THUMBNAIL_LIGHT,
          AssetType.ROUTE_THUMBNAIL_DARK,
          AssetType.RIDE_THUMBNAIL_LIGHT,
          AssetType.RIDE_THUMBNAIL_DARK,
          AssetType.TRIP_THUMBNAIL_LIGHT,
          AssetType.TRIP_THUMBNAIL_DARK);

  private static boolean unchanged(
      TeamEntity entity, List<List<Long>> before, List<List<Long>> after, Set<AssetType> types) {
    if (!before.equals(after)) {
      return false;
    }
    Set<AssetType> present = new HashSet<>();
    for (var asset : entity.getAssets()) {
      present.add(asset.getType());
    }
    // No route, nothing to draw — but a thumbnail still there is of a former track, to remove
    if (after.isEmpty()) {
      return Collections.disjoint(present, types);
    }
    return present.containsAll(types);
  }

  private static List<List<Long>> input(List<Route> routes) {
    List<List<Long>> input = new ArrayList<>();
    for (Route route : routes) {
      List<Long> ids = new ArrayList<>();
      ids.add(route.getId());
      route.getTracks().stream().map(GpxTrack::getId).sorted().forEach(ids::add);
      input.add(ids);
    }
    return input;
  }

  /**
   * Redraws a route's thumbnails at once from the track geometry in the database, for fixing them:
   * a save asks for its drawing instead ({@link #requestRouteThumbnails}).
   */
  public void generateRouteThumbnails(Route route) {
    draw(route, false, null);
  }

  /**
   * Redraws the thumbnails of a route, a ride or a trip from the geometry in the database, the way
   * the admin regeneration wants it: a failed render leaves the entity without that thumbnail. A
   * success stamps the entity with {@link MapThumbnailRenderer#VERSION}.
   *
   * @return whether both thumbnails were drawn (or there was nothing to draw)
   */
  public boolean redraw(TeamEntity owner) {
    return redraw(owner, false);
  }

  /**
   * As {@link #redraw}, for the catch-up of the fleet ({@code ThumbnailBackfill}): a failure must
   * <b>keep</b> the existing thumbnails, a restyle being no reason to lose a good one (and a
   * static-map outage must not wipe the fleet's). Both files are drawn and uploaded first; only
   * when both made it are they stored, otherwise nothing is touched. With nothing to draw the
   * existing thumbnails stay too.
   *
   * @return whether the entity is up to date: false when a render or an upload failed
   */
  public boolean redrawKeepingOnFailure(TeamEntity owner) {
    return redraw(owner, true);
  }

  private boolean redraw(TeamEntity owner, boolean keepOnFailure) {
    boolean drawn = draw(owner, keepOnFailure, null);
    // Drawn on the admin's request or by a job, but the entity's own thumbnail: keep the admin,
    // possibly from another domain, out of its creator's data export
    owner.getAssets().stream()
        .filter(a -> THUMBNAIL_TYPES.contains(a.getType()))
        .forEach(a -> a.setCreatedBy(owner.getCreatedBy()));
    return drawn;
  }

  private boolean draw(TeamEntity owner, boolean keepOnFailure, @Nullable User creator) {
    return switch (owner) {
      case Route route ->
          generateThumbnails(
              route,
              List.of(route),
              AssetType.ROUTE_THUMBNAIL_LIGHT,
              AssetType.ROUTE_THUMBNAIL_DARK,
              MapThumbnailRenderer.Palette.TRACK,
              keepOnFailure,
              creator);
      case Ride ride ->
          generateThumbnails(
              ride,
              collectRideRoutes(ride),
              AssetType.RIDE_THUMBNAIL_LIGHT,
              AssetType.RIDE_THUMBNAIL_DARK,
              MapThumbnailRenderer.Palette.MULTI_TRACK,
              keepOnFailure,
              creator);
      case Trip trip ->
          generateThumbnails(
              trip,
              collectTripRoutes(trip),
              AssetType.TRIP_THUMBNAIL_LIGHT,
              AssetType.TRIP_THUMBNAIL_DARK,
              MapThumbnailRenderer.Palette.MULTI_TRACK,
              keepOnFailure,
              creator);
      default ->
          throw new IllegalArgumentException(
              "No thumbnail on " + owner.getClass().getSimpleName() + " " + owner.getId());
    };
  }

  private static List<Route> collectRideRoutes(Ride ride) {
    LinkedHashSet<Long> seenIds = new LinkedHashSet<>();
    List<Route> routes = new ArrayList<>();

    ride.getGroups().stream()
        .sorted(Comparator.comparing(RideGroup::getSortOrder))
        .map(RideGroup::getRoute)
        .filter(r -> r != null && seenIds.add(r.getId()))
        .forEach(routes::add);

    return routes;
  }

  private static List<Route> collectTripRoutes(Trip trip) {
    LinkedHashSet<Long> seenIds = new LinkedHashSet<>();
    List<Route> routes = new ArrayList<>();

    if (trip.getRoute() != null) {
      seenIds.add(trip.getRoute().getId());
      routes.add(trip.getRoute());
    }

    trip.getStages().stream()
        .filter(s -> !s.isDeleted())
        .sorted(Comparator.comparing(TripStage::getSortOrder))
        .map(TripStage::getRoute)
        .filter(r -> r != null && seenIds.add(r.getId()))
        .forEach(routes::add);

    return routes;
  }

  private boolean generateThumbnails(
      TeamEntity entity,
      List<Route> routes,
      AssetType lightType,
      AssetType darkType,
      MapThumbnailRenderer.Palette palette,
      boolean keepOnFailure,
      @Nullable User creator) {
    if (routes.isEmpty()) {
      if (!keepOnFailure) {
        // The former routes' map must not outlive them (docs/LEDGER_*.md API-322)
        removeExistingThumbnails(entity, lightType, darkType);
      }
      stamp(entity);
      return true;
    }

    // Build combined GPX with one path per route track
    List<ThumbnailTrack> tracks = new ArrayList<>();
    for (Route route : routes) {
      for (GpxTrack track : route.getTracks()) {
        tracks.add(new ThumbnailTrack(track.getName(), track.getTrackPoints()));
      }
    }

    List<Path> paths = buildPaths(tracks);
    if (paths.isEmpty()) {
      if (!keepOnFailure) {
        // One that no longer matches the routes is worse than none, which the clients replace with
        // their own placeholder
        removeExistingThumbnails(entity, lightType, darkType);
      }
      stamp(entity);
      return true;
    }

    boolean drawn;
    if (keepOnFailure) {
      drawn = generateThumbnailPair(entity, paths, palette, lightType, darkType, creator);
    } else {
      boolean light =
          generateThumbnail(
              entity,
              paths,
              MapThumbnailRenderer.Tone.LIGHT,
              palette,
              lightType,
              fileName(entity, "thumbnail-light.webp"),
              creator);
      boolean dark =
          generateThumbnail(
              entity,
              paths,
              MapThumbnailRenderer.Tone.DARK,
              palette,
              darkType,
              fileName(entity, "thumbnail-dark.webp"),
              creator);
      drawn = light && dark;
    }
    if (drawn) {
      stamp(entity);
    }
    return drawn;
  }

  /**
   * A route's files are named after its slug, like its GPX and FIT. Named here only: a save never
   * writes a thumbnail's row, which a drawing in progress may hold (docs/LEDGER_*.md OPS-78).
   */
  private static String fileName(TeamEntity entity, String fallback) {
    String slug = entity.getSlug();
    return entity instanceof Route && slug != null && !slug.isBlank() ? slug + ".webp" : fallback;
  }

  /**
   * Records that the entity's thumbnails are drawn with the current version, by a native update
   * (the entity's own version is not bumped). Not for an entity not persisted yet.
   */
  private void stamp(TeamEntity entity) {
    if (entity.getId() != null) {
      backfillRepository.stamp(entity.getId());
    }
  }

  /** Track geometry reduced to what the map renderer needs — decoupled from {@code Asset}/team. */
  public record ThumbnailTrack(String name, List<GpxTrack.TrackPoint> points) {}

  /**
   * Renders track geometry to a light-style map image at {@code output}, the same way ride/route
   * thumbnails are drawn, but to a plain file instead of an {@code Asset}. GPX previews have no team
   * and therefore no asset to hang a thumbnail on, so they render straight to storage. Returns
   * the tracks' extent, or {@code null} (leaving no usable file) when there is nothing to draw or rendering fails —
   * callers treat a thumbnail as best-effort.
   */
  public @Nullable TrackExtent renderLightThumbnail(File output, List<ThumbnailTrack> tracks) {
    List<Path> paths = buildPaths(tracks);
    if (paths.isEmpty()) {
      return null;
    }
    try {
      return renderer.render(
          output, paths, MapThumbnailRenderer.Tone.LIGHT, MapThumbnailRenderer.Palette.TRACK);
    } catch (Exception e) {
      LOG.warnv("Preview thumbnail generation failed: {0}", e.getMessage());
      return null;
    }
  }

  /**
   * Rebuilds renderable geometry from stored track points.
   */
  static List<Path> buildPaths(List<ThumbnailTrack> tracks) {
    List<Path> paths = new ArrayList<>();
    for (ThumbnailTrack track : tracks) {
      List<CoordinatesElevation> coordinates = new ArrayList<>(track.points().size());
      for (GpxTrack.TrackPoint tp : track.points()) {
        coordinates.add(new LatLonElevation(tp.lat(), tp.lng(), tp.ele()));
      }
      if (coordinates.isEmpty()) {
        continue;
      }
      paths.add(PathJvm.fromCoordinates(coordinates));
    }
    return paths;
  }

  /**
   * Draws first, and only then touches the asset: a failed render leaves the entity without this
   * thumbnail rather than with an asset whose file is missing or wrong. The asset row of a previous
   * thumbnail is kept and given the new file, so the URLs already published stay valid
   * (docs/LEDGER_*.md API-128). Runs in the caller's transaction: {@code replaceStoredFile} cleans
   * the files up according to its outcome.
   */
  private boolean generateThumbnail(
      TeamEntity entity,
      List<Path> paths,
      MapThumbnailRenderer.Tone tone,
      MapThumbnailRenderer.Palette palette,
      AssetType assetType,
      String fileName,
      @Nullable User creator) {
    File rendered = null;
    File temp = null;
    long fileId = TSID.Factory.getTsid().toLong();
    AssetService.UploadedFile stored;
    try {
      rendered = File.createTempFile("thumbnail-", ".webp");
      TrackExtent extent = renderer.render(rendered, paths, tone, palette);
      temp = assetService.createTempFile(fileId);
      Files.move(rendered.toPath(), temp.toPath(), StandardCopyOption.REPLACE_EXISTING);
      stored =
          assetService
              .uploadRenderedMapTempFileToS3(entity.getTeam(), assetType, fileId, fileName)
              .withTrackExtent(extent);
    } catch (Exception e) {
      LOG.warnv(
          "Thumbnail generation ({0}) failed for {1} {2}, left without one: {3}",
          tone, entity.getClass().getSimpleName(), entity.getId(), e.getMessage());
      // A missing thumbnail beats a wrong one
      assetService.removeAssetsOfTypes(entity, List.of(assetType));
      return false;
    } finally {
      if (rendered != null) {
        rendered.delete();
      }
      // Still there only when the upload did not complete (or does not delete it itself).
      if (temp != null) {
        temp.delete();
      }
    }
    assetService.putStoredFile(
        entity.getTeam(), entity, assetType, fileId, fileName, stored, false, creator);
    LOG.infov(
        "Generated {0} thumbnail for {1} {2}",
        tone, entity.getClass().getSimpleName(), entity.getId());
    return true;
  }

  /** A thumbnail drawn and uploaded, waiting to become the file of its asset row. */
  private record Uploaded(
      AssetType type, long fileId, String fileName, AssetService.UploadedFile stored) {}

  /**
   * Both thumbnails of the catch-up, light and dark: drawn and uploaded first, stored only when
   * both made it, so a failure leaves the asset rows and their files exactly as they were (the
   * files already uploaded are deleted). Same transaction rules as {@link #generateThumbnail}.
   */
  private boolean generateThumbnailPair(
      TeamEntity entity,
      List<Path> paths,
      MapThumbnailRenderer.Palette palette,
      AssetType lightType,
      AssetType darkType,
      @Nullable User creator) {
    String owner = entity.getClass().getSimpleName() + " " + entity.getId();
    File light = null;
    File dark = null;
    List<Uploaded> uploaded = new ArrayList<>();
    try {
      light = File.createTempFile("thumbnail-", ".webp");
      TrackExtent lightExtent =
          renderer.render(light, paths, MapThumbnailRenderer.Tone.LIGHT, palette);
      dark = File.createTempFile("thumbnail-", ".webp");
      TrackExtent darkExtent =
          renderer.render(dark, paths, MapThumbnailRenderer.Tone.DARK, palette);
      uploaded.add(
          upload(entity, light, lightExtent, lightType, fileName(entity, "thumbnail-light.webp")));
      uploaded.add(
          upload(entity, dark, darkExtent, darkType, fileName(entity, "thumbnail-dark.webp")));
    } catch (Exception e) {
      LOG.warnv("Thumbnail redraw failed for {0}, kept as they were: {1}", owner, e.getMessage());
      for (Uploaded u : uploaded) {
        try {
          storageService.delete(assetService.getAssetKey(entity.getTeam(), u.fileId()));
        } catch (RuntimeException cleanup) {
          LOG.warnv(
              "Cleanup of an unused thumbnail failed for {0}: {1}", owner, cleanup.getMessage());
        }
      }
      return false;
    } finally {
      if (light != null) {
        light.delete();
      }
      if (dark != null) {
        dark.delete();
      }
    }
    // Both files are in the bucket: from here, a rollback (the transaction timing out, a store that
    // throws) must take both away, not only the one being stored
    for (Uploaded u : uploaded) {
      assetService.deleteUnlessCommitted(assetService.getAssetKey(entity.getTeam(), u.fileId()));
    }
    for (Uploaded u : uploaded) {
      assetService.putStoredFile(
          entity.getTeam(), entity, u.type(), u.fileId(), u.fileName(), u.stored(), false, creator);
    }
    LOG.infov("Redrawn thumbnails of {0}", owner);
    return true;
  }

  private Uploaded upload(
      TeamEntity entity, File rendered, TrackExtent extent, AssetType type, String fileName)
      throws Exception {
    long fileId = TSID.Factory.getTsid().toLong();
    File temp = assetService.createTempFile(fileId);
    try {
      Files.move(rendered.toPath(), temp.toPath(), StandardCopyOption.REPLACE_EXISTING);
      return new Uploaded(
          type,
          fileId,
          fileName,
          assetService
              .uploadRenderedMapTempFileToS3(entity.getTeam(), type, fileId, fileName)
              .withTrackExtent(extent));
    } finally {
      // Still there only when the upload did not complete
      temp.delete();
    }
  }

  private void removeExistingThumbnails(
      TeamEntity entity, AssetType lightType, AssetType darkType) {
    assetService.removeAssetsOfTypes(entity, List.of(lightType, darkType));
  }
}
