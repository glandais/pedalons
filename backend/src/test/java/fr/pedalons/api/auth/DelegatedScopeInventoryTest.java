package fr.pedalons.api.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import fr.pedalons.service.security.annotation.Admin;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import fr.pedalons.service.security.annotation.NoScopeRequired;
import fr.pedalons.service.security.annotation.RequiresScope;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.PATCH;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import java.io.IOException;
import java.io.InputStream;
import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;

/**
 * What every operation of the API is to an external application (docs/LEDGER_*.md API-270): the
 * scopes it needs, or that it is never delegable, or that it needs none. Pins the table of
 * {@code oauth/operation-scopes.csv} to the annotations: an operation added, removed or
 * reclassified fails this test until the file is updated, so the review sees the line. No Quarkus
 * here, the resource classes are read from the classpath.
 */
class DelegatedScopeInventoryTest {

  private static final String FILE = "/oauth/operation-scopes.csv";

  /**
   * The totals of the design (§3.1), the 304 operations of the lot's start, the two it adds, the
   * programme of rides (docs/LEDGER_*.md WEB-254) and the restart of a dead link (API-291)
   * and the two operations on the applications in no table (API-307), and the two that save a
   * proposal of the generator or of a retouch (API-308), and the message to the people registered
   * to a ride (NOTIF-33), and the ticket of a new sign-in (API-275), and the two on what is told after a ride
   * (API-347), and the read and tick of the roll call at the start (API-348), and the two counts of the
   * people a push can reach (NOTIF-34).
   */
  private static final Map<String, Integer> TOTALS =
      Map.ofEntries(
          Map.entry("OPENID", 2),
          Map.entry("PROFILE", 1),
          Map.entry("PROFILE+EMAIL", 5),
          Map.entry("READ", 69),
          Map.entry("PARTICIPATE", 36),
          Map.entry("CONTENT", 59),
          Map.entry("TEAM_ADMIN", 12),
          Map.entry("MSO", 87),
          Map.entry("ADMIN", 39),
          Map.entry("NONE", 43));

  private static List<String> fromTheCode() {
    List<String> lines = new ArrayList<>();
    var classes =
        new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("fr.pedalons.api");
    for (JavaClass javaClass : classes) {
      if (!javaClass.isAnnotatedWith(Path.class)) {
        continue;
      }
      Class<?> type = javaClass.reflect();
      for (Method method : type.getDeclaredMethods()) {
        String verb = verb(method);
        if (verb == null) {
          continue;
        }
        lines.add(verb + ";" + path(type, method) + ";" + classification(method));
      }
    }
    return lines.stream().sorted().collect(Collectors.toList());
  }

  static String verb(Method method) {
    if (method.isAnnotationPresent(GET.class)) return "GET";
    if (method.isAnnotationPresent(POST.class)) return "POST";
    if (method.isAnnotationPresent(PUT.class)) return "PUT";
    if (method.isAnnotationPresent(PATCH.class)) return "PATCH";
    if (method.isAnnotationPresent(DELETE.class)) return "DELETE";
    return null;
  }

  static String path(Class<?> type, Method method) {
    StringBuilder path = new StringBuilder();
    for (String part :
        List.of(
            type.getAnnotation(Path.class).value(),
            method.isAnnotationPresent(Path.class)
                ? method.getAnnotation(Path.class).value()
                : "")) {
      String trimmed = part.replaceAll("^/+|/+$", "");
      if (!trimmed.isEmpty()) {
        path.append('/').append(trimmed);
      }
    }
    return path.isEmpty() ? "/" : path.toString();
  }

  private static String classification(Method method) {
    List<String> found = new ArrayList<>();
    RequiresScope scopes = method.getAnnotation(RequiresScope.class);
    if (scopes != null) {
      // Enum order, so that the identity scopes read PROFILE+EMAIL
      found.add(
          Arrays.stream(scopes.value())
              .sorted()
              .map(Enum::name)
              .distinct()
              .collect(Collectors.joining("+")));
    }
    if (method.isAnnotationPresent(MemberSessionOnly.class)) found.add("MSO");
    if (method.isAnnotationPresent(Admin.class)) found.add("ADMIN");
    if (method.isAnnotationPresent(NoScopeRequired.class)) found.add("NONE");
    return found.size() == 1 ? found.get(0) : "INVALID(" + String.join(",", found) + ")";
  }

  static List<String> fromTheFile() throws IOException {
    try (InputStream in = DelegatedScopeInventoryTest.class.getResourceAsStream(FILE)) {
      assertTrue(in != null, FILE + " is missing");
      return new String(in.readAllBytes(), StandardCharsets.UTF_8)
          .lines()
          .filter(l -> !l.isBlank())
          .sorted()
          .collect(Collectors.toList());
    }
  }

  @Test
  void everyOperationIsClassifiedAsTheFileSays() throws IOException {
    List<String> code = fromTheCode();
    List<String> file = fromTheFile();

    List<String> onlyInTheCode = new ArrayList<>(code);
    onlyInTheCode.removeAll(file);
    List<String> onlyInTheFile = new ArrayList<>(file);
    onlyInTheFile.removeAll(code);

    assertTrue(
        onlyInTheCode.isEmpty() && onlyInTheFile.isEmpty(),
        "operation-scopes.csv is out of date.\nIn the code only: "
            + onlyInTheCode
            + "\nIn the file only: "
            + onlyInTheFile);
    assertEquals(file, code);
  }

  @Test
  void noOperationIsLeftWithoutExactlyOneClassification() {
    List<String> invalid =
        fromTheCode().stream().filter(l -> l.contains(";INVALID(")).collect(Collectors.toList());

    assertTrue(invalid.isEmpty(), "Operations without exactly one classification: " + invalid);
  }

  @Test
  void theTotalsAreTheOnesOfTheDesign() {
    Map<String, Integer> counted = new TreeMap<>();
    for (String line : fromTheCode()) {
      counted.merge(line.substring(line.lastIndexOf(';') + 1), 1, Integer::sum);
    }

    assertEquals(new TreeMap<>(TOTALS), counted);
    assertEquals(353, fromTheCode().size());
  }
}
