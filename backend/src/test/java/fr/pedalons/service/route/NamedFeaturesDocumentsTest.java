package fr.pedalons.service.route;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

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
  void onlyPassSaddleAndPeak_areKept() {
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
                    feature("glacier", "Glacier", null))),
            "fast",
            NOW);

    assertEquals(NamedFeaturesDocument.STATUS_OK, doc.status());
    assertEquals(
        List.of("pass", "saddle", "peak"), doc.features().stream().map(Feature::type).toList());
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
