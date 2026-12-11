package fr.pedalons.util;

import io.quarkus.test.junit.QuarkusTest;
import java.util.stream.Stream;
import org.junit.platform.engine.discovery.ClassSelector;
import org.junit.platform.engine.discovery.MethodSelector;
import org.junit.platform.launcher.LauncherDiscoveryListener;
import org.junit.platform.launcher.LauncherDiscoveryRequest;

/**
 * Starts the {@link TestContainers} as soon as JUnit is asked for a {@code @QuarkusTest}: Quarkus
 * then spends several seconds building the application, which needs no container. A run of plain
 * JUnit tests starts none. A request this does not understand (a whole package, from an IDE) only
 * loses the head start: {@link TestContainersResource} starts what is not.
 *
 * <p>Registered through {@code
 * META-INF/services/org.junit.platform.launcher.LauncherDiscoveryListener}.
 */
public class TestContainersPreStart implements LauncherDiscoveryListener {

  @Override
  public void launcherDiscoveryStarted(LauncherDiscoveryRequest request) {
    Stream<String> classes =
        Stream.concat(
            request.getSelectorsByType(ClassSelector.class).stream()
                .map(ClassSelector::getClassName),
            request.getSelectorsByType(MethodSelector.class).stream()
                .map(MethodSelector::getClassName));
    if (classes.anyMatch(TestContainersPreStart::isQuarkusTest)) {
      TestContainers.startShared();
    }
  }

  private static boolean isQuarkusTest(String className) {
    try {
      // This loader, not the thread's: Quarkus' own would build the application to load the class
      return Class.forName(className, false, TestContainersPreStart.class.getClassLoader())
          .isAnnotationPresent(QuarkusTest.class);
    } catch (ClassNotFoundException | LinkageError e) {
      return false;
    }
  }
}
