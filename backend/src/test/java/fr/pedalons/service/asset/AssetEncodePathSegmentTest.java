package fr.pedalons.service.asset;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

/**
 * The file name of an asset URL is one path segment (docs/LEDGER_*.md SEC-20, audit L9): a {@code
 * ?}, a {@code #} or a {@code /} in an uploaded name must not cut the URL short or send it
 * elsewhere (docs/LEDGER_*.md API-313).
 */
class AssetEncodePathSegmentTest {

  @Test
  void aPlainNameIsUntouched() {
    assertEquals("sortie-1_v2.gpx", AssetService.encodePathSegment("sortie-1_v2.gpx"));
  }

  @Test
  void theCharactersThatEndOrMoveAPathAreEncoded() {
    assertEquals("a%3Fb%23c%2Fd.gpx", AssetService.encodePathSegment("a?b#c/d.gpx"));
    assertEquals("..%2F..%2Fetc", AssetService.encodePathSegment("../../etc"));
  }

  @Test
  void aSpaceIsPercentTwentyNeverAPlus() {
    assertEquals("Grande%20boucle.gpx", AssetService.encodePathSegment("Grande boucle.gpx"));
    assertEquals("1%2B1.gpx", AssetService.encodePathSegment("1+1.gpx"));
  }

  @Test
  void accentsAreEncodedAsUtf8() {
    assertEquals("%C3%89tienne.gpx", AssetService.encodePathSegment("Étienne.gpx"));
  }
}
