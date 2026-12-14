package fr.pedalons.service.security.annotation;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * The method reads no member's identity, or authenticates otherwise (a token in the URL or the
 * form, a signature, a cookie of its own): an application's token reaching it is worth no more than
 * no token (docs/LEDGER_*.md API-270). Only on a {@code @PermitAll} method ({@code
 * ArchitectureTest}).
 */
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.METHOD)
public @interface NoScopeRequired {}
