package fr.pedalons.service.route.network;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

/**
 * Identifies a proposal of the generator or of a retouch: the first 16 hexadecimal characters of
 * the SHA-256 of its polyline (precision 6). Not a secret: saving a proposal replays the request
 * on the server and looks the proposal up by this value, so the geometry stored is always the one
 * the server has just computed (docs/LEDGER_*.md API-308).
 */
public final class ProposalFingerprint {
  private ProposalFingerprint() {}

  public static String of(String polyline) {
    try {
      byte[] digest =
          MessageDigest.getInstance("SHA-256").digest(polyline.getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(digest, 0, 8);
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }
}
