package fr.pedalons.infrastructure.gpx;

import io.github.glandais.engine.gpx.GpxDocument;
import io.github.glandais.engine.gpx.GpxParserJvm;
import io.github.glandais.engine.gpx.GpxXmlRepair;

/**
 * The only way in to vcyclist's GPX parser: it refuses a document type declaration first
 * (docs/LEDGER_*.md SEC-45).
 *
 * <p>The parser expands the entities a DTD declares, without any bound: a file of a few hundred
 * bytes nesting them ("billion laughs"), or repeating a long one, exhausted the heap of the shared
 * backend whatever {@code GpxLimits} says of the file's size. GPX is defined by a schema and never
 * needs a DTD, so the declaration is refused rather than its entities counted. {@code
 * ArchitectureTest} keeps every other class away from the parser.
 */
public final class GpxXml {

  private static final String DOCTYPE = "<!DOCTYPE";

  private GpxXml() {}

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
