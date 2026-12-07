export type GpsConnectOrigin = (typeof GpsConnectOrigin)[keyof typeof GpsConnectOrigin]

export const GpsConnectOrigin = {
  WEB: 'WEB',
  APP: 'APP',
} as const
