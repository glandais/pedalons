package fr.pedalons.infrastructure.imgproxy;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.Locale;
import org.junit.jupiter.api.Test;

/** docs/LEDGER_*.md WEB-382. */
class CardCropTest {

  @Test
  void widthOfTheExtentLeadsForAWideTrack() {
    // 0.5 wide, 0.5 / (1200/630) = 0.2625 high
    assertEquals(new CardCrop("0.5000", "0.2625", 1200, 630), CardCrop.of(0.5, 0.2, 1200));
  }

  @Test
  void heightOfTheExtentLeadsForATallTrack_roundedUp() {
    // 0.286 × 1200/630 = 0.54476…
    assertEquals(new CardCrop("0.5448", "0.2860", 1200, 630), CardCrop.of(0.347, 0.286, 1200));
  }

  @Test
  void aCropAsWideAsThePictureIsZero_neverOne() {
    assertEquals(new CardCrop("0", "0.5250", 1200, 630), CardCrop.of(1, 0.2, 1200));
    assertEquals(new CardCrop("0", "0.5250", 1200, 630), CardCrop.of(0.99999, 0.2, 1200));
    assertEquals(new CardCrop("0", "0.5250", 1200, 630), CardCrop.of(0.3, 0.9, 1200));
  }

  @Test
  void theSizeFollowsTheOneAskedFor_upToTheCardWidth() {
    assertEquals(new CardCrop("0.5000", "0.2625", 600, 315), CardCrop.of(0.5, 0.2, 600));
    assertEquals(new CardCrop("0.5000", "0.2625", 1200, 630), CardCrop.of(0.5, 0.2, 100_000));
  }

  @Test
  void numbersDoNotFollowTheLocale() {
    Locale previous = Locale.getDefault();
    try {
      Locale.setDefault(Locale.FRANCE);
      assertEquals("0.5000", CardCrop.of(0.5, 0.2, 1200).cropWidth());
    } finally {
      Locale.setDefault(previous);
    }
  }
}
