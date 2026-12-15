package fr.pedalons.service.route;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.domain.route.ClimbData;
import fr.pedalons.domain.route.GpxTrack;
import fr.pedalons.domain.route.NamedFeaturesDocument;
import fr.pedalons.domain.route.NamedFeaturesDocument.Feature;
import fr.pedalons.infrastructure.routedetails.RouteDetailsResponse;
import fr.pedalons.infrastructure.routedetails.RouteDetailsResponse.NamedFeature;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.node.JsonNodeFactory;

/** What an answer's named features become in the stored document (docs/LEDGER_*.md API-281). */
class NamedFeaturesDocumentsTest {

  private static final Instant NOW = Instant.parse("2026-12-15T10:00:00Z");

  private static NamedFeature feature(String type, @Nullable String name, @Nullable String nameFr) {
    return feature(type, name, nameFr, 1, 10);
  }

  private static NamedFeature feature(
      String type, @Nullable String name, @Nullable String nameFr, long osmId, double offset) {
    return new NamedFeature(
        type,
        name,
        nameFr,
        2115.0,
        2116.0,
        "mapterhorn",
        "node",
        osmId,
        "Q1",
        42.9,
        0.14,
        1000,
        offset,
        true,
        true);
  }

  private static RouteDetailsResponse answer(@Nullable List<NamedFeature> features) {
    return new RouteDetailsResponse(
        new RouteDetailsResponse.Meta(
            "1.18",
            "rules",
            "fast",
            JsonNodeFactory.instance.objectNode().put("named_features", "2026-12-10")),
        "complete",
        null,
        null,
        null,
        null,
        null,
        false,
        features);
  }

  @Test
  void reliefAndPlaces_areKept_localitiesAndOtherTypesAreNot() {
    NamedFeaturesDocument doc =
        NamedFeaturesDocuments.from(
            answer(
                List.of(
                    feature("pass", "Col du Tourmalet", null),
                    feature("saddle", "Selle", null),
                    feature("peak", "Pic", null),
                    feature("village", "Barèges", null),
                    feature("winter_sports", "La Mongie", null),
                    feature("hamlet", "Hameau", null),
                    feature("town", "Luz-Saint-Sauveur", null),
                    feature("locality", "Lieu-dit", null),
                    feature("glacier", "Glacier", null))),
            "fast",
            NOW);

    assertEquals(NamedFeaturesDocument.STATUS_OK, doc.status());
    // The places are all there until nearClimbs prunes them
    assertEquals(
        List.of("pass", "saddle", "peak", "village", "winter_sports", "hamlet", "town"),
        doc.features().stream().map(Feature::type).toList());
    assertEquals(NamedFeaturesDocument.VERSION, doc.v());
    assertEquals("fast", doc.profile());
    assertEquals("1.18", doc.api());
    assertEquals("2026-12-10", doc.dataVersion());
    assertEquals(NOW, doc.at());
  }

  @Test
  void emptyNames_areDropped() {
    NamedFeaturesDocument doc =
        NamedFeaturesDocuments.from(
            answer(
                List.of(
                    feature("pass", "", null),
                    feature("pass", "   ", null),
                    feature("pass", null, null),
                    feature("pass", " Col du Test ", null))),
            "fast",
            NOW);

    assertEquals(1, doc.features().size());
    assertEquals("Col du Test", doc.features().getFirst().name());
  }

  @Test
  void nameFr_emptyOrSameAsTheName_isNull() {
    NamedFeaturesDocument doc =
        NamedFeaturesDocuments.from(
            answer(
                List.of(
                    feature("pass", "Furkapass", "Col de la Furka"),
                    feature("pass", "Col A", ""),
                    feature("pass", "Col B", "  "),
                    feature("pass", "Col C", "Col C"))),
            "fast",
            NOW);

    assertEquals("Col de la Furka", doc.features().get(0).nameFr());
    assertNull(doc.features().get(1).nameFr());
    assertNull(doc.features().get(2).nameFr());
    assertNull(doc.features().get(3).nameFr());
  }

  @Test
  void noList_isNoDocument() {
    assertNull(NamedFeaturesDocuments.from(answer(null), "fast", NOW));
  }

  @Test
  void anEmptyList_isAnOkDocumentWithoutFeature() {
    NamedFeaturesDocument doc = NamedFeaturesDocuments.from(answer(List.of()), "full", NOW);

    assertEquals(NamedFeaturesDocument.STATUS_OK, doc.status());
    assertTrue(doc.features().isEmpty());
    assertEquals("full", doc.profile());
  }

  @Test
  void pastTheCap_theClosestToTheTrackStay_inTrackOrder() {
    List<NamedFeature> all = new ArrayList<>();
    int total = NamedFeaturesDocument.MAX_FEATURES + 20;
    for (int i = 0; i < total; i++) {
      // d grows with i, the offset shrinks: the last ones are the closest
      NamedFeature f = feature("peak", "Pic " + i, null, i, total - i);
      all.add(
          new NamedFeature(
              f.type(),
              f.name(),
              f.nameFr(),
              f.ele(),
              f.eleDem(),
              f.eleDemOrigin(),
              f.osmType(),
              f.osmId(),
              f.wikidata(),
              f.lat(),
              f.lon(),
              i,
              f.offsetM(),
              f.onWay(),
              f.onRoute()));
    }

    NamedFeaturesDocument doc = NamedFeaturesDocuments.from(answer(all), "fast", NOW);

    assertEquals(NamedFeaturesDocument.MAX_FEATURES, doc.features().size());
    assertEquals(20, doc.features().getFirst().osmId());
    assertEquals(total - 1, doc.features().getLast().osmId());
  }

  // ------------------------------------------------------------------ places near the climbs

  /** A track due north from 45°N, 0°E, a point every 100 m (about 0.0009° of latitude). */
  private static List<GpxTrack.TrackPoint> northbound(int count) {
    List<GpxTrack.TrackPoint> points = new ArrayList<>();
    for (int i = 0; i < count; i++) {
      points.add(new GpxTrack.TrackPoint(45 + i * 100 / 111_195.0, 0, 500 + i * 5, i * 100.0));
    }
    return points;
  }

  /** A climb from {@code startDist} to {@code endDist}. */
  private static ClimbData climb(double startDist, double endDist) {
    return new ClimbData(
        startDist, 500, endDist, 1000, endDist - startDist, 500, 500, 0, 5, 5, List.of());
  }

  /** A feature {@code eastM} metres east of the track point at {@code dist}. */
  private static Feature placed(
      String type, String name, List<GpxTrack.TrackPoint> points, double dist, double eastM) {
    GpxTrack.TrackPoint p = ClimbNaming.pointAt(points, dist);
    double lon = eastM / (111_320.0 * Math.cos(Math.toRadians(p.lat())));
    return new Feature(
        type,
        name,
        null,
        null,
        1000.0,
        "ign",
        "node",
        name.hashCode(),
        null,
        p.lat(),
        lon,
        dist,
        eastM,
        false,
        false);
  }

  private static NamedFeaturesDocument documentOf(List<Feature> features) {
    return new NamedFeaturesDocument(
        NamedFeaturesDocument.VERSION,
        NOW,
        NamedFeaturesDocument.STATUS_OK,
        "fast",
        "1.18",
        null,
        features);
  }

  private static List<String> names(NamedFeaturesDocument doc) {
    return doc.features().stream().map(Feature::name).toList();
  }

  @Test
  void nearClimbs_keepsTheReliefEverywhere_andThePlacesNearTheEndsOfAClimb() {
    List<GpxTrack.TrackPoint> points = northbound(201); // 20 km
    List<ClimbData> climbs = List.of(climb(5_000, 12_000));
    NamedFeaturesDocument doc =
        documentOf(
            List.of(
                placed("peak", "Pic lointain", points, 18_000, 200),
                placed("village", "Pied", points, 5_000, 800),
                placed("town", "Bourg du pied", points, 5_200, 400),
                placed("hamlet", "Hameau du pied", points, 5_000, 300),
                placed("winter_sports", "Station", points, 12_000, 900),
                placed("hamlet", "Hameau du haut", points, 11_800, 200),
                placed("village", "Trop loin du haut", points, 12_000, 1_200),
                placed("village", "Au milieu", points, 8_500, 100)));

    NamedFeaturesDocument kept = NamedFeaturesDocuments.nearClimbs(doc, climbs, points);

    // A hamlet names no side: at the foot only towns and villages are kept
    assertEquals(
        List.of("Pic lointain", "Pied", "Bourg du pied", "Station", "Hameau du haut"), names(kept));
    assertEquals(doc.at(), kept.at());
    assertEquals(doc.status(), kept.status());
  }

  @Test
  void nearClimbs_withoutClimbs_keepsNoPlace_andANullDocumentStaysNull() {
    List<GpxTrack.TrackPoint> points = northbound(51);
    NamedFeaturesDocument doc =
        documentOf(
            List.of(
                placed("pass", "Col", points, 2_000, 10),
                placed("village", "Village", points, 2_000, 10)));

    assertEquals(List.of("Col"), names(NamedFeaturesDocuments.nearClimbs(doc, List.of(), points)));
    assertNull(NamedFeaturesDocuments.nearClimbs(null, List.of(climb(0, 1_000)), points));
  }

  @Test
  void nearClimbs_withNothingToPrune_returnsTheSameDocument() {
    List<GpxTrack.TrackPoint> points = northbound(51);
    NamedFeaturesDocument doc = documentOf(List.of(placed("saddle", "Selle", points, 2_000, 10)));

    assertTrue(doc == NamedFeaturesDocuments.nearClimbs(doc, List.of(), points));
  }

  @Test
  void usable_isEmptyUnlessOk() {
    assertTrue(NamedFeaturesDocument.usable(null).isEmpty());
    assertTrue(NamedFeaturesDocument.usable(NamedFeaturesDocument.tooShort(NOW)).isEmpty());
    assertTrue(NamedFeaturesDocument.usable(NamedFeaturesDocument.error(NOW)).isEmpty());
    assertEquals(
        1,
        NamedFeaturesDocument.usable(
                NamedFeaturesDocuments.from(
                    answer(List.of(feature("pass", "Col", null))), "fast", NOW))
            .size());
  }
}
