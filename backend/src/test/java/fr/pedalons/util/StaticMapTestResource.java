package fr.pedalons.util;

import io.quarkus.test.common.QuarkusTestResourceLifecycleManager;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Map;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.HttpWaitStrategy;
import org.testcontainers.images.builder.ImageFromDockerfile;

/**
 * Quarkus test resource that starts the static-map service (docs/LEDGER_*.md API-238) for the
 * thumbnail tests. The image is built from the module's own Dockerfile (static-map/, filtered by its
 * .dockerignore): the first build takes about a minute, then the layers are cached. The renders are
 * real, so the service reaches tiles.versatiles.org over the network, as the tileserver did.
 */
public class StaticMapTestResource implements QuarkusTestResourceLifecycleManager {

  private GenericContainer<?> staticMap;

  @Override
  public Map<String, String> start() {
    Path dockerfile = Path.of("../static-map/Dockerfile").toAbsolutePath().normalize();

    staticMap =
        new GenericContainer<>(
                new ImageFromDockerfile("pedalons-static-map-test", false)
                    .withDockerfile(dockerfile))
            .withExposedPorts(8080)
            .waitingFor(
                new HttpWaitStrategy()
                    .forPath("/health")
                    .forPort(8080)
                    .withStartupTimeout(Duration.ofMinutes(2)));
    staticMap.start();

    return Map.of(
        "static-map.url", "http://" + staticMap.getHost() + ":" + staticMap.getMappedPort(8080));
  }

  @Override
  public void stop() {
    if (staticMap != null) {
      staticMap.stop();
    }
  }
}
