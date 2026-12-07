import type { GpsConnectOrigin } from './gpsConnectOrigin.ts'
import type { GpsConnectReturn } from './gpsConnectReturn.ts'

export type GetConnectUrlParams = {
  /** What starts the connection. WEB when absent. */
  origin?: GpsConnectOrigin
  /** Where the OAuth callback sends the browser back to. PROFILE when absent. */
  returnTo?: GpsConnectReturn
}
