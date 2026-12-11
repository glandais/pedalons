package fr.pedalons.util;

import io.quarkus.test.common.QuarkusTestResourceLifecycleManager;
import java.util.Map;

/** Hands the application the addresses of the {@link TestContainers}. */
public class TestContainersResource implements QuarkusTestResourceLifecycleManager {

  @Override
  public Map<String, String> start() {
    return TestContainers.awaitShared();
  }

  /** Nothing: the containers outlive a restart of the application, and Ryuk removes them. */
  @Override
  public void stop() {}
}
