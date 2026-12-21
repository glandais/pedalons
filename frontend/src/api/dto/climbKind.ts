export type ClimbKind = (typeof ClimbKind)[keyof typeof ClimbKind]

export const ClimbKind = {
  COTE: 'COTE',
  MONTEE: 'MONTEE',
} as const
