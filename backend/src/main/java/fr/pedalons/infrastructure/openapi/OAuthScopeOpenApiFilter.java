package fr.pedalons.infrastructure.openapi;

import fr.pedalons.enums.OAuthScope;
import fr.pedalons.service.security.annotation.Admin;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import fr.pedalons.service.security.annotation.NoScopeRequired;
import fr.pedalons.service.security.annotation.RequiresScope;
import io.quarkus.smallrye.openapi.OpenApiFilter;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.PATCH;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import java.lang.annotation.Annotation;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.eclipse.microprofile.openapi.OASFilter;
import org.eclipse.microprofile.openapi.models.OpenAPI;
import org.eclipse.microprofile.openapi.models.PathItem;
import org.jboss.jandex.AnnotationInstance;
import org.jboss.jandex.AnnotationTarget;
import org.jboss.jandex.ClassInfo;
import org.jboss.jandex.IndexView;
import org.jboss.jandex.MethodInfo;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

/**
 * Writes {@code x-oauth-scope} on every operation of the contract (docs/LEDGER_*.md API-278): what
 * an external application's token needs there, as {@link
 * fr.pedalons.service.security.DelegatedScopeFilter} applies it. The scopes of {@link
 * RequiresScope}, space separated as in the challenge of a 403 (all of them are needed), {@value
 * #NONE} for {@link NoScopeRequired}, {@value #NEVER} for {@link MemberSessionOnly} and {@link
 * Admin}.
 *
 * <p>It describes, it grants nothing. {@code BUILD} and not the annotation's default, a runtime
 * stage: only what is written at build reaches {@code contracts/openapi.*}.
 *
 * <p>An operation it cannot classify gets no value, never a default one, which would lie: {@code
 * OpenApiScopeContractTest} fails on it.
 */
@OpenApiFilter(stages = OpenApiFilter.RunStage.BUILD)
public class OAuthScopeOpenApiFilter implements OASFilter {

  public static final String EXTENSION = "x-oauth-scope";

  /** No scope is asked for. */
  public static final String NONE = "none";

  /** An application's token is refused, whatever its scopes. */
  public static final String NEVER = "never";

  private static final Logger LOG = Logger.getLogger(OAuthScopeOpenApiFilter.class);

  private static final Map<Class<? extends Annotation>, PathItem.HttpMethod> VERBS =
      Map.of(
          GET.class, PathItem.HttpMethod.GET,
          POST.class, PathItem.HttpMethod.POST,
          PUT.class, PathItem.HttpMethod.PUT,
          PATCH.class, PathItem.HttpMethod.PATCH,
          DELETE.class, PathItem.HttpMethod.DELETE);

  /** {@code GET /api/teams/{teamSlug}} → the value of the extension. */
  private final Map<String, String> scopes = new HashMap<>();

  /** Called by SmallRye with the index of the application. */
  public OAuthScopeOpenApiFilter(IndexView index) {
    collect(index, RequiresScope.class, OAuthScopeOpenApiFilter::scopesOf);
    collect(index, NoScopeRequired.class, a -> NONE);
    collect(index, MemberSessionOnly.class, a -> NEVER);
    collect(index, Admin.class, a -> NEVER);
  }

  @Override
  public void filterOpenAPI(OpenAPI openAPI) {
    if (openAPI.getPaths() == null || openAPI.getPaths().getPathItems() == null) {
      return;
    }
    openAPI
        .getPaths()
        .getPathItems()
        .forEach((path, item) ->
            item.getOperations()
                .forEach((verb, operation) -> {
                  String value = scopes.get(key(verb, path));
                  if (value == null) {
                    LOG.warnf("No %s for %s %s: no classification", EXTENSION, verb, path);
                  } else {
                    operation.addExtension(EXTENSION, value);
                  }
                }));
  }

  private void collect(
      IndexView index,
      Class<? extends Annotation> annotation,
      Function<AnnotationInstance, String> value) {
    for (AnnotationInstance instance : index.getAnnotations(annotation)) {
      // On the method only, as DelegatedScopeFilter reads them; services carry @Admin too.
      if (instance.target().kind() != AnnotationTarget.Kind.METHOD) {
        continue;
      }
      MethodInfo method = instance.target().asMethod();
      PathItem.HttpMethod verb = verb(method);
      String path = path(method);
      if (verb != null && path != null) {
        scopes.put(key(verb, path), value.apply(instance));
      }
    }
  }

  private static String scopesOf(AnnotationInstance requiresScope) {
    Set<OAuthScope> needed =
        Arrays.stream(requiresScope.value().asEnumArray())
            .map(OAuthScope::valueOf)
            .collect(Collectors.toSet());
    return OAuthScope.format(needed);
  }

  private static PathItem.@Nullable HttpMethod verb(MethodInfo method) {
    for (var verb : VERBS.entrySet()) {
      if (method.hasDeclaredAnnotation(verb.getKey())) {
        return verb.getValue();
      }
    }
    return null;
  }

  private static @Nullable String path(MethodInfo method) {
    ClassInfo resource = method.declaringClass();
    AnnotationInstance root = resource.declaredAnnotation(Path.class);
    if (root == null) {
      return null;
    }
    AnnotationInstance own = method.declaredAnnotation(Path.class);
    String path =
        segment(root.value().asString()) + (own == null ? "" : segment(own.value().asString()));
    return path.isEmpty() ? "/" : path;
  }

  private static String segment(String path) {
    String trimmed = path.replaceAll("^/+|/+$", "");
    return trimmed.isEmpty() ? "" : "/" + trimmed;
  }

  /** The contract drops the regular expression of a path parameter: {@code {id: \d+}} → {id}. */
  private static String key(PathItem.HttpMethod verb, String path) {
    return verb + " " + path.replaceAll("\\{\\s*([^:}\\s]+)\\s*:(?:[^{}]|\\{[^{}]*})*}", "{$1}");
  }
}
