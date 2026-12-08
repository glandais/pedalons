package fr.pedalons.infrastructure.push;

import java.util.regex.Pattern;

/**
 * The two addresses an app install may register with, told apart by their shape
 * (docs/LEDGER_*.md NOTIF-12).
 *
 * <p>A <em>Firebase Installation ID</em> is what {@code register()} gives since firebase_messaging
 * 17: 22 base64url characters, the first one among {@code c d e f} (its four fixed leading bits). A
 * <em>registration token</em>, deprecated by Firebase but still what the site and the installs not
 * updated yet send, is that same FID, a colon, then a longer secret. The shape is enough: there is
 * nothing for a client to declare, nor for the database to store beside the address.
 */
public final class FcmAddress {

  private static final Pattern INSTALLATION_ID = Pattern.compile("[cdef][A-Za-z0-9_-]{21}");

  private FcmAddress() {}

  public static boolean isInstallationId(String address) {
    return INSTALLATION_ID.matcher(address).matches();
  }

  /** What the registration tokens of the install {@code installationId} start with. */
  public static String tokenPrefix(String installationId) {
    return installationId + ":";
  }

  /** The field of an FCM v1 {@code Message} that targets this address. */
  static String targetField(String address) {
    return isInstallationId(address) ? "fid" : "token";
  }
}
