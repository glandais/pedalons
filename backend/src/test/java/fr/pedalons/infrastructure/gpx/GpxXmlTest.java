package fr.pedalons.infrastructure.gpx;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import io.github.glandais.engine.gpx.GpxWriterJvm;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

/** docs/LEDGER_*.md SEC-45: no entity of a GPX is ever expanded. */
class GpxXmlTest {

  private static String gpx(String doctype, String name) {
    return """
    <?xml version="1.0" encoding="UTF-8"?>%s
    <gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1">
      <metadata><name>%s</name></metadata>
      <trk><trkseg><trkpt lat="47.2" lon="-1.5"/><trkpt lat="47.3" lon="-1.5"/></trkseg></trk>
    </gpx>
    """
        .formatted(doctype, name);
  }

  private static void assertRefused(String xml) {
    assertThrows(IllegalArgumentException.class, () -> GpxXml.parse(xml));
  }

  @Test
  void nestedEntities_areRefused() {
    StringBuilder dtd = new StringBuilder("<!DOCTYPE gpx [<!ENTITY e0 \"0123456789\">");
    for (int i = 1; i <= 9; i++) {
      dtd.append("<!ENTITY e%d \"%s\">".formatted(i, ("&e" + (i - 1) + ";").repeat(10)));
    }
    assertRefused(gpx(dtd.append("]>").toString(), "&e9;"));
  }

  @Test
  void aSingleEntity_isRefusedToo() {
    assertRefused(gpx("<!DOCTYPE gpx [<!ENTITY a \"hello\">]>", "&a;"));
    assertRefused(gpx("<!doctype gpx SYSTEM \"http://localhost/gpx.dtd\">", "x"));
  }

  /** The repair removes the control character, and would spell the declaration out. */
  @Test
  void aDeclarationHiddenFromTheFirstCheck_isRefusedAfterTheRepair() {
    assertRefused(gpx("<!DOC\u0001TYPE gpx [<!ENTITY a \"hello\">]>", "&a;"));
  }

  @Test
  void anOrdinaryFile_isRead_repairIncluded() {
    assertEquals("Boucle", GpxXml.parse(gpx("", "Boucle")).getName());
    assertEquals("A & B", GpxXml.parse(gpx("", "A &amp; B")).getName());
    // A bare ampersand: not XML, repaired.
    assertEquals("A & B", GpxXml.parse(gpx("", "A & B")).getName());
    assertEquals("<b>", GpxXml.parse(gpx("<!-- note -->", "<![CDATA[<b>]]>")).getName());
  }

  /** docs/LEDGER_*.md API-352: the encoding is decided once, for every caller. */
  @Test
  void theBytesOfAFile_areReadInTheirOwnEncoding() {
    String utf8 = gpx("", "Côte à 5 € d’Œuilly");
    assertEquals(
        "Côte à 5 € d’Œuilly", GpxXml.parse(utf8.getBytes(StandardCharsets.UTF_8)).getName());
    // Says UTF-8, holds windows-1252
    assertEquals(
        "Côte à 5 € d’Œuilly",
        GpxXml.parse(utf8.getBytes(Charset.forName("windows-1252"))).getName());
    assertEquals(
        "Côte à 5 € d'Œuilly",
        GpxXml.parse(
                gpx("", "Côte à 5 € d'Œuilly")
                    .replace("UTF-8", "ISO-8859-15")
                    .getBytes(Charset.forName("ISO-8859-15")))
            .getName());
    assertEquals(
        "Côte",
        GpxXml.parse(gpx("", "Côte").replace("UTF-8", "UTF-16").getBytes(StandardCharsets.UTF_16))
            .getName());
  }

  @Test
  void aDeclarationInUtf16_isRefusedToo() {
    byte[] utf16 =
        gpx("<!DOCTYPE gpx [<!ENTITY a \"hello\">]>", "&a;")
            .replace("UTF-8", "UTF-16")
            .getBytes(StandardCharsets.UTF_16);
    assertThrows(IllegalArgumentException.class, () -> GpxXml.parse(utf16));
  }

  /** An exporter that copies the points of a Garmin file without the namespaces of its root. */
  @Test
  void anExtensionPrefixWithoutItsDeclaration_isRead() {
    String xml =
        gpx("", "Boucle")
            .replace(
                "<trkpt lat=\"47.2\" lon=\"-1.5\"/>",
                "<trkpt lat=\"47.2\" lon=\"-1.5\"><extensions><gpxtpx:TrackPointExtension>"
                    + "<gpxtpx:hr>120</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt>");
    assertEquals(2, GpxXml.parse(xml).getTracks().getFirst().getPoints().size());
  }

  @Test
  void aControlCharacterInAName_doesNotReachTheWrittenFile() {
    var doc = GpxXml.parse(gpx("", "Bou\u0001cle"));
    assertEquals("Boucle", GpxXml.parse(GpxWriterJvm.write(doc)).getName());
  }
}
