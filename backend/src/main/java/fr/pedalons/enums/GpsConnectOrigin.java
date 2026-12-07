package fr.pedalons.enums;

/**
 * What starts a GPS service connection, hence how its OAuth return is tied to whoever started it
 * (docs/LEDGER_*.md SEC-47).
 */
public enum GpsConnectOrigin {
  /** The site: the browser that starts is the one that comes back, a cookie proves it. */
  WEB,
  /**
   * The mobile app: the provider's page opens in the system browser, which shares nothing with the
   * app. The callback hands the code back to the app, which completes with its own session.
   */
  APP
}
