package fr.pedalons.service.route;

import fr.pedalons.domain.route.ClimbData;
import fr.pedalons.domain.route.GpxTrack;
import fr.pedalons.domain.route.NamedFeaturesDocument;
import fr.pedalons.domain.route.NamedFeaturesDocument.Feature;
import fr.pedalons.infrastructure.routedetails.RouteDetailsResponse;
import fr.pedalons.infrastructure.routedetails.RouteDetailsResponse.NamedFeature;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;
import tools.jackson.databind.JsonNode;

/**
 * Turns the {@code named_features[]} of an osm-route-details answer into the document stored with a
 * track (docs/LEDGER_*.md API-281). Pure.
 */
public final class NamedFeaturesDocuments {
  private static final Logger LOG = Logger.getLogger(NamedFeaturesDocuments.class);

  private NamedFeaturesDocuments() {}

  /**
   * The document of {@code response}, null when it says nothing: the option was not sent, or the
   * service answered the {@code named_features_unavailable} warning (no list). An empty list is an
   * answer: {@code ok}, no feature.
   *
   * <p>The relief a climb is named after ({@link NamedFeaturesDocument#STORED_TYPES}) and the places
   * that may be kept near its ends ({@link NamedFeaturesDocument#TOP_PLACE_TYPES}, which holds
   * {@link NamedFeaturesDocument#FOOT_PLACE_TYPES}), with a name; {@code name_fr} only when it adds
   * something. Past {@link NamedFeaturesDocument#MAX_FEATURES} relief objects the closest to the
   * track stay. <b>The places are all there</b>: {@link #nearClimbs} must prune them before the
   * document is stored, once the climbs are known.
   *
   * @param profile the profile the call ran in ({@code fast} or {@code full})
   */
  public static @Nullable NamedFeaturesDocument from(
      RouteDetailsResponse response, @Nullable String profile, Instant now) {
    List<NamedFeature> all = response.namedFeatures();
    if (all == null) {
      return null;
    }
    List<Feature> kept = new ArrayList<>();
    List<Feature> places = new ArrayList<>();
    for (NamedFeature f : all) {
      if (f == null || f.type() == null) {
        continue;
      }
      boolean relief = NamedFeaturesDocument.STORED_TYPES.contains(f.type());
      if (!relief && !NamedFeaturesDocument.TOP_PLACE_TYPES.contains(f.type())) {
        continue;
      }
      String name = f.name() == null ? "" : f.name().strip();
      if (name.isEmpty()) {
        continue;
      }
      String nameFr = f.nameFr() == null ? "" : f.nameFr().strip();
      (relief ? kept : places)
          .add(
              new Feature(
                  f.type(),
                  name,
                  nameFr.isEmpty() || nameFr.equals(name) ? null : nameFr,
                  f.ele(),
                  f.eleDem(),
                  f.eleDemOrigin(),
                  f.osmType(),
                  f.osmId(),
                  f.wikidata(),
                  f.lat(),
                  f.lon(),
                  f.dM(),
                  f.offsetM(),
                  f.onWay(),
                  f.onRoute()));
    }
    if (kept.size() > NamedFeaturesDocument.MAX_FEATURES) {
      LOG.warnf(
          "osm-route-details named %d features, the %d closest to the track kept",
          kept.size(), NamedFeaturesDocument.MAX_FEATURES);
      kept.sort(Comparator.comparingDouble(Feature::offset));
      kept = new ArrayList<>(kept.subList(0, NamedFeaturesDocument.MAX_FEATURES));
      kept.sort(Comparator.comparingDouble(Feature::d));
    }
    if (!places.isEmpty()) {
      kept.addAll(places);
      kept.sort(Comparator.comparingDouble(Feature::d));
    }
    RouteDetailsResponse.Meta meta = response.meta();
    return new NamedFeaturesDocument(
        NamedFeaturesDocument.VERSION,
        now,
        NamedFeaturesDocument.STATUS_OK,
        profile,
        meta == null ? null : meta.apiVersion(),
        meta == null ? null : dataVersion(meta.dataVersions()),
        List.copyOf(kept));
  }

  /**
   * {@code doc} with only the places near the ends of {@code climbs} (docs/LEDGER_*.md API-282):
   * within {@link NamedFeaturesDocument#PLACE_RADIUS_M} of a climb's top for {@link
   * NamedFeaturesDocument#TOP_PLACE_TYPES}, of its foot for {@link
   * NamedFeaturesDocument#FOOT_PLACE_TYPES}. The relief is kept as is. A track without climbs keeps
   * no place.
   *
   * @param points the points of the track the climbs were detected on, in distance order
   */
  public static @Nullable NamedFeaturesDocument nearClimbs(
      @Nullable NamedFeaturesDocument doc,
      List<ClimbData> climbs,
      List<GpxTrack.TrackPoint> points) {
    if (doc == null || doc.features() == null) {
      return doc;
    }
    List<GpxTrack.TrackPoint> tops = new ArrayList<>(climbs.size());
    List<GpxTrack.TrackPoint> feet = new ArrayList<>(climbs.size());
    if (!points.isEmpty()) {
      for (ClimbData climb : climbs) {
        tops.add(ClimbNaming.pointAt(points, climb.endDist()));
        feet.add(ClimbNaming.pointAt(points, climb.startDist()));
      }
    }
    List<Feature> kept = new ArrayList<>(doc.features().size());
    for (Feature f : doc.features()) {
      if (NamedFeaturesDocument.STORED_TYPES.contains(f.type())
          || (NamedFeaturesDocument.TOP_PLACE_TYPES.contains(f.type()) && near(f, tops))
          || (NamedFeaturesDocument.FOOT_PLACE_TYPES.contains(f.type()) && near(f, feet))) {
        kept.add(f);
      }
    }
    if (kept.size() == doc.features().size()) {
      return doc;
    }
    return new NamedFeaturesDocument(
        doc.v(),
        doc.at(),
        doc.status(),
        doc.profile(),
        doc.api(),
        doc.dataVersion(),
        List.copyOf(kept));
  }

  private static boolean near(Feature f, List<GpxTrack.TrackPoint> anchors) {
    for (GpxTrack.TrackPoint p : anchors) {
      if (ClimbNaming.distanceMeters(p.lat(), p.lng(), f.lat(), f.lon())
          <= NamedFeaturesDocument.PLACE_RADIUS_M) {
        return true;
      }
    }
    return false;
  }

  /** {@code data_versions.named_features} as text, null when absent. */
  private static @Nullable String dataVersion(@Nullable JsonNode dataVersions) {
    if (dataVersions == null) {
      return null;
    }
    JsonNode node = dataVersions.get("named_features");
    if (node == null || node.isNull() || node.isMissingNode()) {
      return null;
    }
    return node.isString() ? node.asString() : node.toString();
  }
}
