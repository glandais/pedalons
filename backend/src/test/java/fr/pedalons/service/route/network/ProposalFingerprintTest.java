package fr.pedalons.service.route.network;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class ProposalFingerprintTest {

  @Test
  void isStableAndSixteenLowercaseHexCharacters() {
    String polyline = "_p~iF~ps|U_ulLnnqC_mqNvxq`@";
    String first = ProposalFingerprint.of(polyline);
    assertEquals(first, ProposalFingerprint.of(polyline));
    assertTrue(first.matches("[0-9a-f]{16}"), first);
  }

  @Test
  void differsForAPolylineOneCharacterApart() {
    assertNotEquals(
        ProposalFingerprint.of("_p~iF~ps|U_ulLnnqC"), ProposalFingerprint.of("_p~iF~ps|U_ulLnnqD"));
  }
}
