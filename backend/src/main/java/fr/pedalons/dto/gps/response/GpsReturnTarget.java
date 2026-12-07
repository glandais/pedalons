package fr.pedalons.dto.gps.response;

import fr.pedalons.enums.GpsConnectOrigin;
import fr.pedalons.enums.GpsConnectReturn;

/**
 * Where a GPS OAuth callback goes back to: a page, of the site or of the app. Handed by the service
 * to the resource, never serialized.
 */
public record GpsReturnTarget(GpsConnectReturn page, GpsConnectOrigin origin) {

  /** The profile on the site: what a callback without a known state gets. */
  public static final GpsReturnTarget DEFAULT =
      new GpsReturnTarget(GpsConnectReturn.PROFILE, GpsConnectOrigin.WEB);
}
