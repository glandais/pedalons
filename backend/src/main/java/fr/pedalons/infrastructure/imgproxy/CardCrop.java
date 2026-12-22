package fr.pedalons.infrastructure.imgproxy;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * The link-preview card cut out of a square map thumbnail: the largest window of the card's ratio
 * holding the tracks' extent, centred like the tracks themselves (docs/LEDGER_*.md WEB-382).
 *
 * @param cropWidth imgproxy's crop width: a fraction of the source, {@code 0} for all of it — 1 or
 *     more would be read as pixels
 * @param cropHeight imgproxy's crop height, a fraction of the source
 * @param width width of the picture served
 * @param height height of the picture served
 */
record CardCrop(String cropWidth, String cropHeight, int width, int height) {

  private static final double CARD_WIDTH = 1200;
  private static final double CARD_HEIGHT = 630;
  private static final double RATIO = CARD_WIDTH / CARD_HEIGHT;

  /**
   * The crop is enlarged to the size asked for, so that size is capped: anyone may call the public
   * download, and imgproxy would draw whatever it is told to.
   */
  private static final int MAX_SIZE = 1200;

  /**
   * @param extentWidth fraction of the side the tracks take, in ]0, 1]
   * @param extentHeight fraction of the side the tracks take, in ]0, 1]
   * @param size width asked for
   */
  static CardCrop of(double extentWidth, double extentHeight, int size) {
    int width = Math.min(size, MAX_SIZE);
    int height = (int) Math.round(width * CARD_HEIGHT / CARD_WIDTH);
    double crop = Math.max(extentWidth, extentHeight * RATIO);
    BigDecimal cropWidth = fraction(crop);
    if (cropWidth.compareTo(BigDecimal.ONE) >= 0) {
      return new CardCrop("0", fraction(1 / RATIO).toPlainString(), width, height);
    }
    return new CardCrop(
        cropWidth.toPlainString(), fraction(crop / RATIO).toPlainString(), width, height);
  }

  /** Four decimals, rounded up so that the tracks stay whole. No locale involved. */
  private static BigDecimal fraction(double value) {
    return BigDecimal.valueOf(value).setScale(4, RoundingMode.CEILING);
  }
}
