import * as zod from 'zod'

/**
 * The Pédalons team adds the account's address to the testers' Google group by hand; the Play Store link follows by e-mail. Asking again has no effect.
 * @summary Ask to join the Android app's closed test
 */
export const JoinAndroidBetaResponse = zod
  .object({
    signedUp: zod.boolean().describe('Whether they asked to join it'),
    linkSent: zod.boolean().describe('Whether the Play Store link was sent to them by e-mail'),
  })
  .describe("Where the current user stands with the Android app's closed test")

/**
 * @summary Whether I asked to join the Android app's closed test
 */
export const GetMyAndroidBetaResponse = zod
  .object({
    signedUp: zod.boolean().describe('Whether they asked to join it'),
    linkSent: zod.boolean().describe('Whether the Play Store link was sent to them by e-mail'),
  })
  .describe("Where the current user stands with the Android app's closed test")
