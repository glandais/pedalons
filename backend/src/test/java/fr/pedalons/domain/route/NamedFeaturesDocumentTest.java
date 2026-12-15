package fr.pedalons.domain.route;

import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.domain.route.NamedFeaturesDocument.Feature;
import fr.pedalons.infrastructure.hibernate.JsonbMapper;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * The stored shape of {@link NamedFeaturesDocument} (docs/LEDGER_*.md API-281): it round-trips
 * through the mapper of the JSONB columns, and a release reads what a later one wrote (a rolling
 * deploy), which the mapper only does where {@code ignoreUnknown} is declared.
 */
class NamedFeaturesDocumentTest {

  private static NamedFeaturesDocument document() {
    return new NamedFeaturesDocument(
        NamedFeaturesDocument.VERSION,
        Instant.parse("2026-12-15T10:00:00Z"),
        NamedFeaturesDocument.STATUS_OK,
        "fast",
        "1.18",
        "2026-12-10",
        List.of(
            new Feature(
                "pass",
                "Col du Tourmalet",
                "Col du Tourmalet",
                2115.0,
                2116.0,
                "mapterhorn",
                "node",
                123456L,
                "Q123",
                42.908,
                0.145,
                12345.6,
                34.0,
                true,
                true),
            new Feature(
                "peak", "Pic", null, null, null, null, null, 7L, null, 42.0, 0.1, 5, 12, false,
                false)));
  }

  @Test
  void aDocument_roundTrips() {
    NamedFeaturesDocument doc = document();

    String json = JsonbMapper.INSTANCE.toString(doc);
    NamedFeaturesDocument back = JsonbMapper.INSTANCE.fromString(json, NamedFeaturesDocument.class);

    assertEquals(doc, back);
  }

  @Test
  void aLaterReleasesDocument_withUnknownProperties_isStillRead() {
    String json =
        JsonbMapper.INSTANCE
            .toString(document())
            .replaceFirst("\\{", "{\"future\":{\"a\":1},")
            .replaceFirst("\"type\":\"pass\"", "\"type\":\"pass\",\"newField\":[1,2]");

    NamedFeaturesDocument back = JsonbMapper.INSTANCE.fromString(json, NamedFeaturesDocument.class);

    assertEquals(document(), back);
  }

  @Test
  void anUnknownStatus_isKept_andUsesNothing() {
    String json =
        JsonbMapper.INSTANCE
            .toString(document())
            .replace("\"status\":\"ok\"", "\"status\":\"something_new\"");

    NamedFeaturesDocument back = JsonbMapper.INSTANCE.fromString(json, NamedFeaturesDocument.class);

    assertEquals("something_new", back.status());
    assertEquals(List.of(), NamedFeaturesDocument.usable(back));
  }
}
