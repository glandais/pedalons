package fr.pedalons.service.security.annotation;

import jakarta.ws.rs.NameBinding;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Marks the endpoints only the member's own session may call, on the site or in the app: an
 * external application (OAuth) or a paired device (Karoo, Garmin) is answered 403, see {@link
 * fr.pedalons.service.security.MemberSessionFilter} (docs/LEDGER_*.md API-203).
 *
 * <p>For what decides who holds the account (address, passkeys, deletion, export), what opens or
 * closes another access (pairing, consent, sign-out everywhere, GPS services), and what hands out
 * an access that outlives the application's revocation (calendar feed token).
 */
@NameBinding
@Retention(RetentionPolicy.RUNTIME)
@Target({ElementType.METHOD, ElementType.TYPE})
public @interface MemberSessionOnly {}
