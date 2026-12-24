export type NotificationChange = (typeof NotificationChange)[keyof typeof NotificationChange]

export const NotificationChange = {
  DATE_TIME: 'DATE_TIME',
  START_PLACE: 'START_PLACE',
  ROUTE: 'ROUTE',
  ROUTE_CHANGED: 'ROUTE_CHANGED',
  REINSTATED: 'REINSTATED',
  MESSAGE: 'MESSAGE',
} as const
