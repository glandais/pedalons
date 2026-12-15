export type ClimbNameSource = (typeof ClimbNameSource)[keyof typeof ClimbNameSource]

export const ClimbNameSource = {
  WAYPOINT: 'WAYPOINT',
  OSM: 'OSM',
} as const
