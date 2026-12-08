package fr.pedalons.infrastructure.gpx;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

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
}
