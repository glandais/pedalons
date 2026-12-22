package fr.pedalons.api.assets;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.asset.Asset;
import fr.pedalons.domain.asset.TrackExtent;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.enums.AssetType;
import fr.pedalons.enums.Visibility;
import fr.pedalons.infrastructure.storage.StorageService;
import fr.pedalons.repository.asset.AssetRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * {@code frame=card} on an image download, decoded as imgproxy answers it (docs/LEDGER_*.md
 * WEB-382). The source is a white square with a black block where the tracks of a map would be: 0.5
 * of its width, 0.2 of its height, centred.
 */
@QuarkusTest
class CardFrameDownloadTest extends AbstractResourceTest {

  @Inject StorageService storageService;
  @Inject AssetRepository assetRepository;

  private Asset thumbnail;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    Ride ride =
        dataService.createRide(
            team1,
            user1,
            "Ride",
            "ride",
            Instant.now().plus(7, ChronoUnit.DAYS),
            Visibility.PUBLIC);
    thumbnail = dataService.attachAsset(ride, user1, AssetType.RIDE_THUMBNAIL_LIGHT, "map.png");
    store(thumbnail, squareMap());
  }

  @Test
  void card_ofAMapThatKnowsItsExtent_isFramedOnTheTracks() throws IOException {
    setExtent(new TrackExtent(0.5, 0.2));
    for (String prefix : new String[] {"public", "public_unlisted", "team"}) {
      BufferedImage card = download(prefix, 1200, "card");
      assertEquals(1200, card.getWidth());
      assertEquals(630, card.getHeight());
      // The block spans the whole width, in the middle; the map is still around it above
      assertEquals(Color.BLACK.getRGB(), card.getRGB(10, 315));
      assertEquals(Color.BLACK.getRGB(), card.getRGB(1190, 315));
      assertEquals(Color.WHITE.getRGB(), card.getRGB(600, 10));
    }
    BufferedImage small = download("public", 600, "card");
    assertEquals(600, small.getWidth());
    assertEquals(315, small.getHeight());
  }

  @Test
  void withoutFrame_theSquareIsServedAsBefore() throws IOException {
    setExtent(new TrackExtent(0.5, 0.2));
    BufferedImage square = download("public", 400, null);
    assertEquals(400, square.getWidth());
    assertEquals(400, square.getHeight());
  }

  @Test
  void card_withoutExtent_isTheSquare() throws IOException {
    BufferedImage square = download("public", 400, "card");
    assertEquals(400, square.getWidth());
    assertEquals(400, square.getHeight());
  }

  @Test
  void anUnknownFrame_isRefusedAsNotFound() {
    given().when().get(url("public", 400) + "?frame=poster").then().statusCode(404);
  }

  private String url(String prefix, int size) {
    return "/api/download/"
        + prefix
        + "/images/"
        + team1Slug
        + "/"
        + TsidUtils.toString(thumbnail.getId())
        + "/"
        + size;
  }

  private BufferedImage download(String prefix, int size, String frame) throws IOException {
    byte[] body =
        given()
            .header("Accept", "image/png")
            .when()
            .get(url(prefix, size) + (frame == null ? "" : "?frame=" + frame))
            .then()
            .statusCode(200)
            .extract()
            .asByteArray();
    return ImageIO.read(new ByteArrayInputStream(body));
  }

  private void setExtent(TrackExtent extent) {
    QuarkusTransaction.requiringNew()
        .run(() -> assetRepository.findById(thumbnail.getId()).setTrackExtent(extent));
  }

  private void store(Asset asset, byte[] content) {
    String id = TsidUtils.toString(asset.getFileId());
    String key =
        "assets/" + TsidUtils.toString(team1.getId()) + "/" + id.substring(0, 4) + "/" + id;
    storageService.store(key, new ByteArrayInputStream(content), "image/png", content.length);
  }

  private static byte[] squareMap() {
    BufferedImage image = new BufferedImage(1000, 1000, BufferedImage.TYPE_INT_RGB);
    Graphics2D g = image.createGraphics();
    g.setColor(Color.WHITE);
    g.fillRect(0, 0, 1000, 1000);
    g.setColor(Color.BLACK);
    g.fillRect(250, 400, 500, 200);
    g.dispose();
    try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
      ImageIO.write(image, "png", out);
      return out.toByteArray();
    } catch (IOException e) {
      throw new IllegalStateException(e);
    }
  }
}
