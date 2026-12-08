package fr.pedalons.util;

import io.quarkus.test.common.QuarkusTestResourceLifecycleManager;
import java.time.Duration;
import java.util.Map;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.HttpWaitStrategy;

/**
 * Quarkus test resource that starts the static-map service (docs/LEDGER_*.md API-238) for the
 * thumbnail tests. The image is the published one, at the version docker-compose.yml deploys. The renders are
 * real, so the service reaches tiles.versatiles.org over the network, as the tileserver did.
 */
public class StaticMapTestResource implements QuarkusTestResourceLifecycleManager {

  private GenericContainer<?> staticMap;

  @Override
  public Map<String, String> start() {
    staticMap =
        new GenericContainer<>(ContainerImages.compose("static-map"))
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
