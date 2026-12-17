package fr.pedalons.api.auth;

import static fr.pedalons.infrastructure.openapi.OAuthScopeOpenApiFilter.EXTENSION;
import static fr.pedalons.infrastructure.openapi.OAuthScopeOpenApiFilter.NEVER;
import static fr.pedalons.infrastructure.openapi.OAuthScopeOpenApiFilter.NONE;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import fr.pedalons.enums.OAuthScope;
import jakarta.ws.rs.Path;
import java.io.IOException;
import java.lang.reflect.Method;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.stream.Collectors;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Every operation of the committed contract says what an application's token needs there
 * (docs/LEDGER_*.md API-278). Compared with {@code oauth/operation-scopes.csv}, which {@link
 * DelegatedScopeInventoryTest} pins to the annotations, and not with the filter that writes the
 * values. Reads {@code contracts/openapi.json}: an endpoint added without regenerating the contract
 * fails here. No Quarkus.
 */
class OpenApiScopeContractTest {

  private static final java.nio.file.Path CONTRACT =
      java.nio.file.Path.of("..", "contracts", "openapi.json");

  private static final String REGENERATE =
      "\nRegenerate the contract: cd backend && mvn package -DskipTests (then bash regenerate.sh)";

  private static final Set<String> VERBS =
      Set.of("get", "post", "put", "patch", "delete", "head", "options", "trace");

  /** {@code GET /api/version} → its {@code x-oauth-scope}, empty when it says nothing. */
  private static Map<String, Optional<String>> fromTheContract() throws IOException {
    Map<String, Optional<String>> operations = new TreeMap<>();
    JsonNode paths = JsonMapper.shared().readTree(Files.readString(CONTRACT)).path("paths");
    for (Map.Entry<String, JsonNode> path : paths.properties()) {
      for (Map.Entry<String, JsonNode> operation : path.getValue().properties()) {
        if (!VERBS.contains(operation.getKey())) {
          continue;
        }
        JsonNode scope = operation.getValue().path(EXTENSION);
        operations.put(
            operation.getKey().toUpperCase(Locale.ROOT) + " " + path.getKey(),
            scope.isString() ? Optional.of(scope.stringValue()) : Optional.empty());
      }
    }
    assertFalse(operations.isEmpty(), CONTRACT + " lists no operation");
    return operations;
  }

  /** The same key → the value the classification of the file calls for. */
  private static Map<String, String> fromTheFile() throws IOException {
    Map<String, String> operations = new TreeMap<>();
    for (String line : DelegatedScopeInventoryTest.fromTheFile()) {
      String[] columns = line.split(";");
      String value =
          switch (columns[2]) {
            case "MSO", "ADMIN" -> NEVER;
            case "NONE" -> NONE;
            default -> columns[2].toLowerCase(Locale.ROOT).replace('+', ' ');
          };
      operations.put(columns[0] + " " + columns[1], value);
    }
    return operations;
  }

  private static Set<String> hiddenInTheCode() {
    Set<String> hidden = new TreeSet<>();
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
        String verb = DelegatedScopeInventoryTest.verb(method);
        Operation operation = method.getAnnotation(Operation.class);
        if (verb != null && operation != null && operation.hidden()) {
          hidden.add(verb + " " + DelegatedScopeInventoryTest.path(type, method));
        }
      }
    }
    return hidden;
  }

  @Test
  void everyOperationSaysWhatAnApplicationNeeds() throws IOException {
    List<String> silent =
        fromTheContract().entrySet().stream()
            .filter(e -> e.getValue().isEmpty())
            .map(Map.Entry::getKey)
            .collect(Collectors.toList());

    assertTrue(silent.isEmpty(), "Operations without " + EXTENSION + ": " + silent + REGENERATE);
  }

  @Test
  void everyValueIsTheOneOfTheClassification() throws IOException {
    Map<String, String> file = fromTheFile();
    List<String> wrong = new ArrayList<>();
    fromTheContract()
        .forEach((operation, scope) -> {
          String expected = file.get(operation);
          if (expected == null || !expected.equals(scope.orElse(null))) {
            wrong.add(operation + " says " + scope.orElse("nothing") + ", expected " + expected);
          }
        });

    assertTrue(wrong.isEmpty(), String.join("\n", wrong) + REGENERATE);
  }

  @Test
  void onlyTheHiddenOperationsAreMissingFromTheContract() throws IOException {
    Set<String> missing = new TreeSet<>(fromTheFile().keySet());
    missing.removeAll(fromTheContract().keySet());

    assertEquals(hiddenInTheCode(), missing, "Operations missing from the contract" + REGENERATE);
  }

  @Test
  void theTwoValuesThatAreNotScopesCannotBeTakenForOne() {
    Set<String> scopes =
        Arrays.stream(OAuthScope.values())
            .map(OAuthScope::protocolValue)
            .collect(Collectors.toSet());

    assertFalse(scopes.contains(NONE));
    assertFalse(scopes.contains(NEVER));
  }
}
