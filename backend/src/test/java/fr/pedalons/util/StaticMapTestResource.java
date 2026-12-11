package fr.pedalons.util;

import io.quarkus.test.common.QuarkusTestResourceLifecycleManager;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Map;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.HttpWaitStrategy;
import org.testcontainers.utility.MountableFile;

/**
 * Quarkus test resource that starts the static-map service (docs/LEDGER_*.md API-238) for the
 * thumbnail tests. The image is the published one, at the version docker-compose.yml deploys. The renders are
 * real. The tiles come from {@link #TILES}, in Git LFS, rebuilt by {@code scripts/test-tiles.sh}: keep
 * the tracks the tests draw inside its box, around Nantes (longitude -1.61 to -0.86, latitude 47.0 to
 * 47.51); outside it, the service asks tiles.versatiles.org. Sprites and glyphs still come from the
 * network.
 */
public class StaticMapTestResource implements QuarkusTestResourceLifecycleManager {

  private static final Path TILES = Path.of("src/test/tiles/nantes.versatiles");
  private static final String TILES_IN_CONTAINER = "/tiles/nantes.versatiles";

  private GenericContainer<?> staticMap;

  @Override
  public Map<String, String> start() {
    requireTiles();
    staticMap =
        new GenericContainer<>(ContainerImages.compose("static-map"))
            .withExposedPorts(8080)
            .withCopyFileToContainer(
                MountableFile.forHostPath(TILES.toAbsolutePath(), 0644), TILES_IN_CONTAINER)
            .withEnv("TILES_FILE", TILES_IN_CONTAINER)
            .waitingFor(
                new HttpWaitStrategy()
                    .forPath("/health")
                    .forPort(8080)
                    .withStartupTimeout(Duration.ofMinutes(2)));
    staticMap.start();

    return Map.of(
        "static-map.url", "http://" + staticMap.getHost() + ":" + staticMap.getMappedPort(8080));
  }

  /** A checkout without Git LFS holds a pointer of a hundred bytes, on which the service exits. */
  private static void requireTiles() {
    try {
      if (Files.size(TILES) > 10_000) {
        return;
      }
    } catch (IOException e) {
      throw new IllegalStateException("Cannot read " + TILES.toAbsolutePath(), e);
    }
    throw new IllegalStateException(
        TILES + " is a Git LFS pointer: run git lfs pull --include='backend/src/test/tiles/*'");
  }

  @Override
  public void stop() {
    if (staticMap != null) {
      staticMap.stop();
    }
  }
}
