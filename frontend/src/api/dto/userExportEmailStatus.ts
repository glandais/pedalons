export type UserExportEmailStatus =
  (typeof UserExportEmailStatus)[keyof typeof UserExportEmailStatus]

export const UserExportEmailStatus = {
  PENDING: 'PENDING',
  SENT: 'SENT',
  ABANDONED: 'ABANDONED',
} as const
