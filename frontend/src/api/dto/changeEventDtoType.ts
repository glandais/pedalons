/**
 * Kind of object that changed
 */
export type ChangeEventDtoType = (typeof ChangeEventDtoType)[keyof typeof ChangeEventDtoType]

export const ChangeEventDtoType = {
  ROUTE: 'ROUTE',
  RIDE: 'RIDE',
  TRIP: 'TRIP',
  PREVIEW: 'PREVIEW',
} as const
