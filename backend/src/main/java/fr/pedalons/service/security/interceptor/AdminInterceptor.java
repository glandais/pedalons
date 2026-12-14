package fr.pedalons.service.security.interceptor;

import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.Admin;
import jakarta.annotation.Priority;
import jakarta.inject.Inject;
import jakarta.interceptor.AroundInvoke;
import jakarta.interceptor.Interceptor;
import jakarta.interceptor.InvocationContext;

/**
 * Refuses a caller who is not a platform admin on the methods annotated {@link Admin}. The
 * annotation is read on the method only ({@code ctx.getMethod().getAnnotation}): an {@code @Admin}
 * on a class binds this interceptor and checks nothing, which is why the resources carry it on each
 * method and {@code DelegatedScopeFilter} reads it there too (docs/LEDGER_*.md API-270).
 */
@Admin
@Interceptor
@Priority(Interceptor.Priority.APPLICATION)
public class AdminInterceptor {

  @Inject PedalonsQueryContext pedalonsQueryContext;

  @AroundInvoke
  public Object check(InvocationContext ctx) throws Exception {
    Admin ann = ctx.getMethod().getAnnotation(Admin.class);
    if (ann != null && !pedalonsQueryContext.isPlatformAdmin()) {
      throw new ForbiddenException();
    }
    return ctx.proceed();
  }
}
