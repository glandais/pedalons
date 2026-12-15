package fr.pedalons.infrastructure.routedetails;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.infrastructure.routedetails.RouteDetailsResponse.NamedFeature;
import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Freezes the parsing of an answer with {@code options.named_features} (docs/LEDGER_*.md API-281,
 * osm-route-details api 1.18), the fixture written by hand from the published contract: the Col du
 * Tourmalet, a village, a type the client does not know and a peak whose OSM {@code ele} is
 * missing.
 */
class RouteDetailsNamedFeaturesParsingTest {

  private static final ObjectMapper MAPPER = new ObjectMapper();

  private static RouteDetailsResponse fixture() throws IOException {
    try (InputStream in =
        RouteDetailsNamedFeaturesParsingTest.class.getResourceAsStream(
            "/routedetails/named-features-tourmalet.json")) {
      assertNotNull(in);
      return MAPPER.readValue(in, RouteDetailsResponse.class);
    }
  }

  @Test
  void aRecordedAnswerWithNamedFeatures_isRead() throws IOException {
    RouteDetailsResponse r = fixture();

    assertEquals("1.18", r.meta().apiVersion());
    assertEquals("2026-12-10", r.meta().dataVersions().get("named_features").asString());
    List<NamedFeature> features = r.namedFeatures();
    assertEquals(4, features.size());

    NamedFeature pass = features.get(1);
    assertEquals("pass", pass.type());
    assertEquals("Col du Tourmalet", pass.name());
    assertNull(pass.nameFr());
    assertEquals(2115.0, pass.ele());
    assertEquals(2116.0, pass.eleDem());
    assertEquals("mapterhorn", pass.eleDemOrigin());
    assertEquals("node", pass.osmType());
    assertEquals(331244511L, pass.osmId());
    assertEquals("Q3318566", pass.wikidata());
    assertEquals(42.90878, pass.lat(), 1e-9);
    assertEquals(0.14487, pass.lon(), 1e-9);
    assertEquals(21803.9, pass.dM(), 1e-9);
    assertEquals(34.0, pass.offsetM(), 1e-9);
    assertTrue(pass.onWay());
    assertTrue(pass.onRoute());
    assertEquals(RouteDetailsResponse.TYPE_PASS, pass.type());
  }

  @Test
  void aVillage_aPeakWithoutOsmEle_andAnUnknownType_areRead() throws IOException {
    List<NamedFeature> features = fixture().namedFeatures();

    NamedFeature village = features.get(0);
    assertEquals("village", village.type());
    assertFalse(village.onRoute());

    NamedFeature glacier = features.get(2);
    assertEquals("glacier", glacier.type(), "an unknown type stays a string");
    assertNull(glacier.ele());
    assertNull(glacier.eleDem());
    assertNull(glacier.eleDemOrigin());
    assertNull(glacier.wikidata());

    NamedFeature peak = features.get(3);
    assertEquals(RouteDetailsResponse.TYPE_PEAK, peak.type());
    assertNull(peak.ele());
    assertEquals(2872.0, peak.eleDem());
    assertEquals("relation", peak.osmType());
  }

  @Test
  void anAnswerWithoutTheList_hasNone() throws IOException {
    RouteDetailsResponse r =
        MAPPER.readValue(
            "{\"meta\":{\"api_version\":\"1.18\"},\"status\":\"complete\","
                + "\"quality\":{\"warnings\":[{\"code\":\"named_features_unavailable\"}]}}",
            RouteDetailsResponse.class);

    assertNull(r.namedFeatures());
    assertEquals(
        RouteDetailsResponse.WARNING_NAMED_FEATURES_UNAVAILABLE,
        r.quality().warnings().getFirst().code());
  }

  private static RouteDetailsCapabilities capabilities(String apiVersion, String section)
      throws IOException {
    return MAPPER.readValue(
        "{\"api_version\":\""
            + apiVersion
            + "\",\"limits\":{\"max_points\":16000,"
            + "\"max_length_m\":200000},\"named_features\":"
            + section
            + "}",
        RouteDetailsCapabilities.class);
  }

  @Test
  void capabilities_announceNamedFeatures() throws IOException {
    RouteDetailsCapabilities c =
        capabilities(
            "1.18",
            "{\"enabled\":true,\"types\":[{\"type\":\"pass\",\"radius_m\":300},"
                + "{\"type\":\"village\",\"radius_m\":1000}],\"on_route_m\":25,"
                + "\"data_version\":\"2026-12-10\"}");

    assertTrue(c.supportsNamedFeatures());
    assertTrue(c.namedFeaturesEnabled());
    assertEquals(2, c.namedFeatures().types().size());
    assertEquals(300.0, c.namedFeatures().types().getFirst().radiusM());
    assertEquals(25.0, c.namedFeatures().onRouteM());
  }

  @Test
  void capabilities_beforeApi118_orWithoutTheTable_donotServeThem() throws IOException {
    RouteDetailsCapabilities old =
        capabilities("1.17", "{\"enabled\":true,\"types\":[],\"on_route_m\":25}");
    assertFalse(old.supportsNamedFeatures());
    assertFalse(old.namedFeaturesEnabled());

    RouteDetailsCapabilities noTable =
        capabilities("1.18", "{\"enabled\":false,\"types\":[],\"on_route_m\":25}");
    assertTrue(noTable.supportsNamedFeatures());
    assertFalse(noTable.namedFeaturesEnabled());

    RouteDetailsCapabilities absent =
        MAPPER.readValue("{\"api_version\":\"1.18\"}", RouteDetailsCapabilities.class);
    assertFalse(absent.supportsNamedFeatures());
    assertFalse(absent.namedFeaturesEnabled());
  }

  @Test
  void theOptionIsLeftOutOfTheJson_unlessAsked() {
    RouteDetailsOptions plain = RouteDetailsOptions.of(RouteDetailsProfile.FAST, true);
    JsonNode without = MAPPER.valueToTree(plain);
    assertFalse(without.has("named_features"));
    assertFalse(plain.wantsNamedFeatures());

    RouteDetailsOptions asked = plain.withNamedFeatures(true);
    JsonNode with = MAPPER.valueToTree(asked);
    assertTrue(with.get("named_features").asBoolean());
    assertTrue(asked.wantsNamedFeatures());

    assertFalse(MAPPER.valueToTree(asked.withNamedFeatures(false)).has("named_features"));
  }

  @Test
  void theOtherCopies_keepTheOption() {
    RouteDetailsOptions asked =
        RouteDetailsOptions.of(RouteDetailsProfile.FAST, true).withNamedFeatures(true);

    assertTrue(asked.withEdges(true).wantsNamedFeatures());
    assertTrue(asked.withSections(List.of(RouteDetailsSection.SUMMARY)).wantsNamedFeatures());
    assertTrue(RouteDetailsGateway.forSlicing(asked).wantsNamedFeatures());
    assertTrue(RouteDetailsOptions.namedFeaturesOnly().wantsNamedFeatures());
  }
}
