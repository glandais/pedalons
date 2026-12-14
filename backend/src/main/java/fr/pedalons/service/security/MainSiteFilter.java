package fr.pedalons.service.security;

import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.service.security.annotation.MainSiteOnly;
import jakarta.annotation.Priority;
import jakarta.inject.Inject;
import jakarta.ws.rs.Priorities;
import jakarta.ws.rs.container.ContainerRequestContext;
import jakarta.ws.rs.container.ContainerRequestFilter;
import jakarta.ws.rs.ext.Provider;

/**
 * Answers 403 {@code SIGN_IN_ON_MAIN_SITE} on the methods carrying {@link MainSiteOnly} when the
 * request arrived on a team's own domain (docs/LEDGER_*.md API-269). A host that resolves to
 * nothing passes: the method then fails with {@code DOMAIN_NOT_FOUND}, as it always did.
 */
@Provider
@MainSiteOnly
@Priority(Priorities.AUTHORIZATION)
public class MainSiteFilter implements ContainerRequestFilter {

  @Inject DomainResolver domainResolver;

  @Override
  public void filter(ContainerRequestContext ctx) {
    ResolvedSite site = domainResolver.getResolvedSiteNullable();
    if (site != null && site.isAlias()) {
      throw new ForbiddenException(ErrorCode.SIGN_IN_ON_MAIN_SITE);
    }
  }
}
