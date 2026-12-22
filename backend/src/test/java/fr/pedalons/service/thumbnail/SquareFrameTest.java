package fr.pedalons.service.thumbnail;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

import fr.pedalons.domain.asset.TrackExtent;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * docs/LEDGER_*.md OPS-78: the values of static-map 1.1.1's own {@code squareFrame} for the same
 * tracks. The comparison with the service itself is in {@link MapThumbnailRendererTest}.
 */
class SquareFrameTest {

  private static TrackExtent extent(double[]... points) {
    TrackExtent extent = SquareFrame.extent(List.of(List.of(points)), 512, 0.1, 3.5, 2);
    assertNotNull(extent);
    return extent;
  }

  private static double[] at(double lng, double lat) {
    return new double[] {lng, lat};
  }

  private static void assertExtent(double width, double height, TrackExtent actual) {
    assertEquals(width, actual.width(), 1e-6, "width");
    assertEquals(height, actual.height(), 1e-6, "height");
  }

  @Test
  void aTrackTallerThanWide_takesTheFullHeightOfTheWidestBox() {
    assertExtent(0.202286, 1 / 3.5, extent(at(-1.55, 47.2), at(-1.45, 47.3)));
  }

  @Test
  void anEastWestTrack_takesHalfTheWidth() {
    assertExtent(0.5, 0.045455, extent(at(-1.6, 47.2), at(-1.4, 47.2)));
  }

  @Test
  void aNorthSouthTrack_isThin() {
    assertExtent(0.025974, 1 / 3.5, extent(at(-1.5, 47.1), at(-1.5, 47.3)));
  }

  /** The zoom is bounded: the map around a tiny track stays, its margin grows. */
  @Test
  void aTrackOfAFewMetres_isNotMagnified() {
    assertExtent(0.288288, 0.285664, extent(at(-1.5, 47.2), at(-1.4999, 47.2)));
    assertExtent(1 / 3.5, 1 / 3.5, extent(at(-1.5, 47.2), at(-1.5, 47.2)));
  }

  @Test
  void severalTracks_areFramedTogether_andNoPointHasNoExtent() {
    assertEquals(
        extent(at(-1.55, 47.2), at(-1.45, 47.3)),
        SquareFrame.extent(
            List.of(List.of(at(-1.55, 47.2)), List.of(at(-1.45, 47.3))), 512, 0.1, 3.5, 2));
    assertNull(SquareFrame.extent(List.of(List.of()), 512, 0.1, 3.5, 2));
  }
}
