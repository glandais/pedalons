import * as zod from 'zod'

/**
 * Every domain, newest first, with their member.
 * @summary List the Android beta sign-ups
 */
export const listAndroidBetaSignupsQueryPageDefault = 0
export const listAndroidBetaSignupsQuerySizeDefault = 20

export const ListAndroidBetaSignupsQueryParams = zod.object({
  page: zod
    .int()
    .default(listAndroidBetaSignupsQueryPageDefault)
    .describe('Page number (0-indexed)'),
  size: zod.int().default(listAndroidBetaSignupsQuerySizeDefault).describe('Page size'),
})

export const ListAndroidBetaSignupsResponse = zod
  .object({
    items: zod
      .array(
        zod
          .object({
            id: zod.string().describe('Sign-up ID (TSID)'),
            userId: zod.string().describe('Member ID (TSID)'),
            displayName: zod.string(),
            email: zod.string(),
            domainName: zod.string().describe('Domain hostname'),
            createdAt: zod.iso.datetime({ offset: true }),
            groupAddedAt: zod.iso
              .datetime({ offset: true })
              .optional()
              .describe("When an admin ticked the member as added to the testers' Google group"),
            linkDueAt: zod.iso
              .datetime({ offset: true })
              .optional()
              .describe('When the store link is to be mailed; absent when none is owed'),
            linkSentAt: zod.iso
              .datetime({ offset: true })
              .optional()
              .describe('The last time the store link was mailed'),
          })
          .describe('Admin view of an Android beta sign-up, with its member')
      )
      .describe('Sign-ups, newest first'),
    total: zod.int().describe('Total number of sign-ups'),
    page: zod.int().describe('Current page number'),
    size: zod.int().describe('Page size'),
  })
  .describe('Paginated Android beta sign-up list response')

/**
 * The group itself is managed by hand on Google Groups. Once ticked, the store link is mailed to the member an hour later, unless it already was; unticking cancels it.
 * @summary Tell whether a member was added to the testers' Google group
 */
export const SetAndroidBetaGroupParams = zod.object({
  signupId: zod.string().describe('Sign-up ID (TSID)'),
})

export const SetAndroidBetaGroupBody = zod
  .object({
    added: zod.boolean(),
  })
  .describe("Whether the member is in the testers' Google group")

export const SetAndroidBetaGroupResponse = zod
  .object({
    id: zod.string().describe('Sign-up ID (TSID)'),
    userId: zod.string().describe('Member ID (TSID)'),
    displayName: zod.string(),
    email: zod.string(),
    domainName: zod.string().describe('Domain hostname'),
    createdAt: zod.iso.datetime({ offset: true }),
    groupAddedAt: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe("When an admin ticked the member as added to the testers' Google group"),
    linkDueAt: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe('When the store link is to be mailed; absent when none is owed'),
    linkSentAt: zod.iso
      .datetime({ offset: true })
      .optional()
      .describe('The last time the store link was mailed'),
  })
  .describe('Admin view of an Android beta sign-up, with its member')

/**
 * For the first time or again. Cancels the automatic mail still owed, if any.
 * @summary Mail the store link to a member now
 */
export const SendAndroidBetaLinkParams = zod.object({
  signupId: zod.string().describe('Sign-up ID (TSID)'),
})

export const SendAndroidBetaLinkResponse = zod.void()
