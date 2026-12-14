package fr.pedalons.service.security.annotation;

import jakarta.ws.rs.NameBinding;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Refused on a team's own domain (a DomainAlias): signing in, signing up, the mails that lead to it
 * and the passkey ceremonies happen on the main site only (docs/LEDGER_*.md API-269). See {@link
 * fr.pedalons.service.security.MainSiteFilter}.
 */
@NameBinding
@Retention(RetentionPolicy.RUNTIME)
@Target({ElementType.METHOD, ElementType.TYPE})
public @interface MainSiteOnly {}
