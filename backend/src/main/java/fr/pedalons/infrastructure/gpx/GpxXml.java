package fr.pedalons.infrastructure.gpx;

import io.github.glandais.engine.gpx.GpxDocument;
import io.github.glandais.engine.gpx.GpxParserJvm;
import io.github.glandais.engine.gpx.GpxText;
import io.github.glandais.engine.gpx.GpxXmlRepair;

/**
 * The only way in to vcyclist's GPX parser: it refuses a document type declaration first
 * (docs/LEDGER_*.md SEC-45).
 *
 * <p>The XML reader expands the entities a DTD declares, without any bound: a file of a few hundred
 * bytes nesting them ("billion laughs"), or repeating a long one, exhausted the heap of the shared
 * backend whatever {@code GpxLimits} says of the file's size. GPX is defined by a schema and never
 * needs a DTD, so the declaration is refused rather than its entities counted. Since 6.17 vcyclist
 * refuses a declaration with an internal subset itself; this one refuses them all, and does not
 * depend on the library's version. {@code ArchitectureTest} keeps every other class away from the
 * parser.
 */
public final class GpxXml {

  private static final String DOCTYPE = "<!DOCTYPE";

  private GpxXml() {}

  /**
   * {@link #parse(String)} on the bytes of a file, the one place where a GPX's encoding is decided
   * (docs/LEDGER_*.md API-352): UTF-16 when a byte-order mark says so, UTF-8 when the bytes are
   * valid UTF-8, else the Latin encoding the file declares, windows-1252 by default. Files
   * inherited from biketeam are frequently Latin-1.
   *
   * @throws IllegalArgumentException as {@link #parse(String)}
   */
  public static GpxDocument parse(byte[] gpx) {
    return parse(GpxText.INSTANCE.decode(gpx));
  }

  /**
   * {@link GpxParserJvm#parse(String)}, repair of approximate files included. The repair runs here
   * rather than inside the parser: it removes illegal characters, so it can bring together a
   * declaration the source text did not spell out, and its result is checked again.
   *
   * @throws IllegalArgumentException when the text is not a readable GPX, or declares a DTD
   */
  public static GpxDocument parse(String xml) {
    refuseDoctype(xml);
    try {
      return GpxParserJvm.parse(xml, false);
    } catch (IllegalArgumentException e) {
      String repaired = GpxXmlRepair.INSTANCE.repair(xml);
      refuseDoctype(repaired);
      return GpxParserJvm.parse(repaired, false);
    }
  }

  private static void refuseDoctype(String xml) {
    int last = xml.length() - DOCTYPE.length();
    for (int i = xml.indexOf("<!"); i >= 0 && i <= last; i = xml.indexOf("<!", i + 2)) {
      if (xml.regionMatches(true, i, DOCTYPE, 0, DOCTYPE.length())) {
        throw new IllegalArgumentException("GPX with a document type declaration");
      }
    }
  }
}
