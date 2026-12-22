package fr.pedalons.infrastructure.imgproxy;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

/**
 * docs/LEDGER_*.md AUD-9. The expected signatures were computed outside this code; that imgproxy
 * itself accepts the URLs is what every test storing or serving an image checks, against the signed
 * container of {@code TestContainers}.
 */
class ImgProxySignerTest {

  private static final String KEY =
      "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f";
  private static final String SALT =
      "202122232425262728292a2b2c2d2e2f303132333435363738393a3b3c3d3e3f";
  private static final String SOURCE = "czM6Ly9wZWRhbG9ucy90ZWFtcy8xLzI";

  private final ImgProxySigner signer = new ImgProxySigner(KEY, SALT);

  @Test
  void signsTheSaltThenThePath() {
    assertEquals(SOURCE, ImgProxySigner.encodeSource("s3://pedalons/teams/1/2"));
    assertEquals("Ma8r9rjLWMUYrMx5YCcHlQFXC7SgXuCmskpUMajNzgo", signer.signFit(200, 100, SOURCE));
    assertEquals(
        signer.sign("/crop:0.5450:0.2860:ce/rs:fill:1200:630:1/" + SOURCE),
        signer.signCrop("0.5450", "0.2860", 1200, 630, SOURCE));
    assertEquals("H6VZFV7Yw3Vz7EOugH1azT5v3Es_zmVmW-sZ-8Q45XE", signer.signReencode(SOURCE, "jpg"));
  }

  @Test
  void refusesAKeyThatIsNotHexadecimalOrTooShort_withoutQuotingIt() {
    for (String bad : new String[] {"########", "", "abcd"}) {
      assertThrows(IllegalStateException.class, () -> new ImgProxySigner(bad, SALT), bad);
      assertThrows(IllegalStateException.class, () -> new ImgProxySigner(KEY, bad), bad);
    }
    IllegalStateException e =
        assertThrows(
            IllegalStateException.class, () -> new ImgProxySigner("not-hexadecimal", SALT));
    assertFalse(e.getMessage().contains("not-hexadecimal"));
  }
}
