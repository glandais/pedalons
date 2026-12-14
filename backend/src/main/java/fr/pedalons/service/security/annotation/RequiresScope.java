package fr.pedalons.service.security.annotation;

import fr.pedalons.enums.OAuthScope;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * The scopes an external application's token must hold to call this method (docs/LEDGER_*.md
 * API-270), all of them. Read by {@link fr.pedalons.service.security.DelegatedScopeFilter} on the
 * sessions an application opened through OAuth only: the site, the app, a team's own domain, a Karoo
 * or a Garmin are never asked. A scope never grants a right: the caller's real role in each team
 * still decides.
 */
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.METHOD)
public @interface RequiresScope {
  OAuthScope[] value();
}
