package fr.pedalons.infrastructure.imgproxy;

import io.quarkus.runtime.Startup;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.Base64;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.eclipse.microprofile.config.inject.ConfigProperty;

/**
 * Signs the URLs the backend asks imgproxy for. imgproxy reads any object of the bucket it is asked
 * for, so without a signature whoever reaches it on the stack's network reads every team's files,
 * past the access checks made here (docs/LEDGER_*.md AUD-9).
 *
 * <p>These URLs never leave the stack: what the API hands out is {@code /api/download/…}, checked
 * against the caller on every request and deliberately neither signed nor expiring
 * (docs/LEDGER_*.md API-24).
 *
 * <p>The signature covers the exact path. The source is therefore sent in base64url, not as {@code
 * plain/s3://…}: nothing between here and imgproxy has a character to escape or a double slash to
 * collapse. {@code @Startup}: a malformed key fails the boot, hence the rollout, instead of every
 * image.
 */
@Startup
@ApplicationScoped
public class ImgProxySigner {

  private static final String HMAC_ALGORITHM = "HmacSHA256";

  /** The size of {@code openssl rand -hex 32}, for the key as for the salt. */
  private static final int SECRET_BYTES = 32;

  private static final Base64.Encoder ENCODER = Base64.getUrlEncoder().withoutPadding();

  private final SecretKeySpec key;
  private final byte[] salt;

  @Inject
  public ImgProxySigner(
      @ConfigProperty(name = "pedalons.imgproxy.key") String key,
      @ConfigProperty(name = "pedalons.imgproxy.salt") String salt) {
    this.key = new SecretKeySpec(secret("pedalons.imgproxy.key", key), HMAC_ALGORITHM);
    this.salt = secret("pedalons.imgproxy.salt", salt);
  }

  /** {@code s3://bucket/key} as {@link ImgProxyClient} sends it. */
  public static String encodeSource(String s3Path) {
    return ENCODER.encodeToString(s3Path.getBytes(StandardCharsets.UTF_8));
  }

  /** The signature of {@link ImgProxyClient#getImage}, same path as its template. */
  public String signFit(int width, int height, String source) {
    return sign("/rs:fit:" + width + ":" + height + "/" + source);
  }

  /** The signature of {@link ImgProxyClient#getCroppedImage}, same path as its template. */
  public String signCrop(
      String cropWidth, String cropHeight, int width, int height, String source) {
    return sign(
        "/crop:"
            + cropWidth
            + ":"
            + cropHeight
            + ":ce/rs:fill:"
            + width
            + ":"
            + height
            + ":1/"
            + source);
  }

  /** The signature of {@link ImgProxyClient#reencode}, same path as its template. */
  public String signReencode(String source, String extension) {
    return sign("/sm:1/kcr:0/ar:1/q:90/" + source + "." + extension);
  }

  /** base64url(HMAC-SHA256(key, salt + path)), the path starting right after the signature. */
  String sign(String path) {
    try {
      Mac mac = Mac.getInstance(HMAC_ALGORITHM);
      mac.init(key);
      mac.update(salt);
      return ENCODER.encodeToString(mac.doFinal(path.getBytes(StandardCharsets.UTF_8)));
    } catch (GeneralSecurityException e) {
      throw new IllegalStateException("HMAC-SHA256 unavailable", e);
    }
  }

  private static byte[] secret(String property, String hex) {
    byte[] bytes;
    try {
      bytes = HexFormat.of().parseHex(hex);
    } catch (IllegalArgumentException e) {
      // Without the cause: its message quotes the value.
      throw new IllegalStateException(property + " must be hexadecimal (openssl rand -hex 32)");
    }
    if (bytes.length < SECRET_BYTES) {
      throw new IllegalStateException(
          property + " must be at least 32 bytes long (openssl rand -hex 32)");
    }
    return bytes;
  }
}
