package fr.pedalons.api.gps;

import fr.pedalons.enums.GpsConnectReturn;
import fr.pedalons.enums.GpsServiceType;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/**
 * The page a GPS OAuth callback shows when the mobile app started the connection (docs/LEDGER_*.md
 * SEC-47): it reopens the app with what the provider answered, and the app completes the connection
 * with its own session.
 *
 * <p>A page and not a redirect: a browser may refuse to leave for an application without a tap
 * (Chrome on Android, when the provider answers on its own), and would then stay on a blank page.
 * The link is followed by itself where the browser allows it, and can be tapped otherwise.
 *
 * <p>The scheme is declared by the app ({@code AndroidManifest.xml}, {@code Info.plist}) and read by
 * {@code gps_oauth_return.dart}: the three must agree. Another application claiming it would get a
 * code it cannot use, the exchange needing the session of the account that started.
 */
final class GpsAppReturn {

  static final String LINK_PREFIX = "pedalons://gps/callback";

  private GpsAppReturn() {}

  /** The link carrying the provider's code and the state. */
  static String codeLink(
      GpsServiceType serviceType, GpsConnectReturn returnTo, String code, String state) {
    return link(serviceType, returnTo) + "&code=" + encode(code) + "&state=" + encode(state);
  }

  /** The link carrying one of the callback's fixed error keys. */
  static String errorLink(GpsServiceType serviceType, GpsConnectReturn returnTo, String errorKey) {
    return link(serviceType, returnTo) + "&error=" + encode(errorKey);
  }

  private static String link(GpsServiceType serviceType, GpsConnectReturn returnTo) {
    return LINK_PREFIX + "?service=" + serviceType.name() + "&returnTo=" + returnTo.name();
  }

  /** The page reopening the app on {@code link}, whose values are all percent-encoded. */
  static String page(String link, String language) {
    boolean english = "en".equals(language);
    String title = english ? "Back to the app" : "Retour dans l'application";
    String text =
        english
            ? "To finish connecting the service, go back to the app you started from."
            : "Pour terminer la connexion du service, revenez dans l'application d'où vous l'avez"
                + " lancée.";
    String action = english ? "Open the app" : "Ouvrir l'application";
    String href = link.replace("&", "&amp;");
    return """
    <!DOCTYPE html>
    <html lang="%s">
    <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light dark">
    <meta name="robots" content="noindex">
    <meta http-equiv="refresh" content="0;url=%s">
    <title>%s</title>
    <style>
    body{font-family:system-ui,sans-serif;max-width:26rem;margin:20vh auto 0;padding:0 1.5rem;text-align:center}
    a{display:inline-block;margin-top:1rem;padding:.9rem 1.5rem;border:2px solid;border-radius:.75rem;color:inherit;font-weight:600;text-decoration:none}
    </style>
    </head>
    <body>
    <h1>%s</h1>
    <p>%s</p>
    <a href="%s">%s</a>
    </body>
    </html>
    """
        .formatted(english ? "en" : "fr", href, title, title, text, href, action);
  }

  private static String encode(String value) {
    // %20 and not +: the app reads the link as a URI, not as a form.
    return URLEncoder.encode(value, StandardCharsets.UTF_8).replace("+", "%20");
  }
}
