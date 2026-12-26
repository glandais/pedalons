package fr.pedalons.util;

import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.platform.DomainAlias;
import fr.pedalons.domain.user.User;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import io.quarkus.arc.Arc;
import io.quarkus.arc.InjectableContext.ContextState;
import io.quarkus.arc.ManagedContext;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.util.concurrent.Callable;
import org.jspecify.annotations.Nullable;

/**
 * Runs something as a given caller, in a request of its own: what one remembers of the caller's
 * roles never leaks to the next.
 */
@ApplicationScoped
public class AsCaller {

  @Inject DomainResolver domainResolver;
  @Inject PedalonsQueryContext pedalonsContext;

  /**
   * @param user null for an anonymous caller
   * @param alias the team's own domain the request arrives on, null for the main site
   * @param delegated through an external application or a paired device
   */
  public record Caller(
      Domain domain, @Nullable User user, @Nullable DomainAlias alias, boolean delegated) {

    public static Caller of(Domain domain, @Nullable User user) {
      return new Caller(domain, user, null, false);
    }
  }

  public <T> T call(Caller caller, Callable<T> body) {
    ManagedContext requestContext = Arc.container().requestContext();
    ContextState outer = requestContext.getStateIfActive();
    requestContext.activate();
    try {
      if (caller.alias() == null) {
        domainResolver.setDomainForTest(caller.domain());
      } else {
        domainResolver.setAliasForTest(caller.alias());
      }
      if (caller.delegated()) {
        pedalonsContext.setDelegatedUserForTest(caller.user());
      } else {
        pedalonsContext.setUserForTest(caller.user());
      }
      return body.call();
    } catch (RuntimeException e) {
      throw e;
    } catch (Exception e) {
      throw new IllegalStateException(e);
    } finally {
      requestContext.terminate();
      if (outer != null) {
        requestContext.activate(outer);
      }
    }
  }
}
