package fr.pedalons.infrastructure.gps;

import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.common.exception.BusinessException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.xml.sax.SAXParseException;

/**
 * The course converter parses GPX with no DOCTYPE at all, hence no external entity and no entity
 * expansion (docs/LEDGER_*.md SEC-21, API-313).
 */
class GarminCourseConverterDoctypeTest {

  private static byte[] gpx(String prolog) {
    return (prolog
            + "<gpx version=\"1.1\" xmlns=\"http://www.topografix.com/GPX/1/1\"><trk><trkseg>"
            + "<trkpt lat=\"47.0\" lon=\"-1.5\"><ele>10</ele></trkpt>"
            + "<trkpt lat=\"47.001\" lon=\"-1.5\"><ele>12</ele></trkpt>"
            + "</trkseg></trk></gpx>")
        .getBytes(StandardCharsets.UTF_8);
  }

  private final GarminCourseConverter converter = new GarminCourseConverter();

  @Test
  void aFileWithoutDoctypeIsConverted() {
    String json = converter.convertToGarminCourse(gpx(""), "Boucle", List.of(), null);
    assertTrue(json.contains("Boucle"));
  }

  @Test
  void aFileWithAnEntityDeclarationIsRefused() {
    byte[] hostile = gpx("<!DOCTYPE gpx [<!ENTITY a \"hello\">]>");
    assertRefusedByTheParser(hostile);
  }

  @Test
  void aFileWithAnExternalDoctypeIsRefused() {
    byte[] hostile = gpx("<!DOCTYPE gpx SYSTEM \"http://localhost/gpx.dtd\">");
    assertRefusedByTheParser(hostile);
  }

  /** The parser's own refusal, not the failure to fetch a DTD (an {@code IOException}). */
  private void assertRefusedByTheParser(byte[] gpx) {
    BusinessException refusal =
        assertThrows(
            BusinessException.class,
            () -> converter.convertToGarminCourse(gpx, "Boucle", List.of(), null));
    assertInstanceOf(SAXParseException.class, refusal.getCause());
  }
}
