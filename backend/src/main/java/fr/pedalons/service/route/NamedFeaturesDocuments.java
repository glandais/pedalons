package fr.pedalons.service.route;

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
   * <p>Only the types a climb is named after are kept ({@link
   * NamedFeaturesDocument#STORED_TYPES}), with a name; {@code name_fr} only when it adds something.
   * Past {@link NamedFeaturesDocument#MAX_FEATURES} the closest to the track stay.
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
    for (NamedFeature f : all) {
      if (f == null || f.type() == null || !NamedFeaturesDocument.STORED_TYPES.contains(f.type())) {
        continue;
      }
      String name = f.name() == null ? "" : f.name().strip();
      if (name.isEmpty()) {
        continue;
      }
      String nameFr = f.nameFr() == null ? "" : f.nameFr().strip();
      kept.add(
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
