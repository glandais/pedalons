import * as zod from 'zod'

/**
 * List all passkeys registered for the current user
 * @summary List passkeys
 */
export const ListPasskeysResponseItem = zod
  .object({
    id: zod.string().optional().describe('Passkey ID'),
    credentialId: zod.string().optional().describe('Credential ID (base64url)'),
    deviceName: zod.string().optional().describe('Device name'),
    transports: zod.array(zod.string()).optional().describe('Transport methods'),
    createdAt: zod.iso.datetime({ offset: true }).optional().describe('Created timestamp'),
    lastUsedAt: zod.iso.datetime({ offset: true }).optional().describe('Last used timestamp'),
  })
  .describe('Passkey information')
export const ListPasskeysResponse = zod.array(ListPasskeysResponseItem)

/**
 * Authenticate using a passkey
 * @summary Authenticate with passkey
 */
export const AuthenticateHeader = zod.object({
  'X-Forwarded-For': zod.string().optional(),
  'X-Real-IP': zod.string().optional(),
})

export const AuthenticateBody = zod.record(zod.string(), zod.unknown())

export const AuthenticateResponse = zod
  .object({
    accessToken: zod.string().optional().describe('JWT access token'),
    expiresIn: zod.int().optional().describe('Token expiry in seconds'),
    user: zod
      .object({
        id: zod.string().describe('User ID (TSID)'),
        email: zod.string().describe('User email address'),
        displayName: zod.string().describe('User display name'),
        avatarUrl: zod.string().optional().describe('User avatar URL'),
        createdAt: zod.iso
          .datetime({ offset: true })
          .optional()
          .describe('Account creation timestamp'),
        unitSystem: zod
          .enum(['METRIC', 'IMPERIAL', 'UK'])
          .optional()
          .describe(
            'Preferred unit system (metric, imperial, or UK: miles and feet with °C and mm)'
          ),
        theme: zod
          .enum(['SYSTEM', 'LIGHT', 'DARK'])
          .optional()
          .describe(
            'Preferred colour scheme. Null means the user never chose one — distinct from SYSTEM, which they did choose — so a client is free to follow the device.'
          ),
        language: zod
          .string()
          .optional()
          .describe(
            'Preferred language as a BCP-47 tag. Null means the user never chose one; the client then follows the device or the domain.'
          ),
        timezone: zod
          .string()
          .optional()
          .describe(
            "Preferred IANA timezone (e.g. 'Europe/Paris'). Null means the user never chose one; the client then follows the browser."
          ),
        contactableByMembers: zod
          .boolean()
          .describe(
            'Whether team members may reach this user through the classified-ad relay. True unless they explicitly opted out, so an account that predates the preference is contactable.'
          ),
        platformRole: zod
          .enum(['PLATFORM_ADMIN'])
          .optional()
          .describe(
            "Platform role (null if regular user, and always null for an application's token: it holds no platform right)"
          ),
        emailVerified: zod.boolean().describe("Whether the account's email has been verified"),
        connectedServices: zod
          .array(
            zod
              .object({
                serviceType: zod
                  .enum(['HAMMERHEAD', 'GARMIN', 'WAHOO'])
                  .describe('Service type identifier'),
                displayName: zod.string().describe('Display name of the service'),
                connectedAt: zod.iso
                  .datetime({ offset: true })
                  .describe('When the service was connected'),
                autoSync: zod
                  .boolean()
                  .describe(
                    'Whether the routes of the rides the user is registered in are sent to this service automatically, and kept in sync (new route, corrected GPX, another group), from 7 days before the departure until a day after it'
                  ),
                autoSyncState: zod
                  .enum(['OFF', 'UP_TO_DATE', 'PENDING', 'FAILING', 'RECONNECT_REQUIRED'])
                  .describe(
                    'Where the automatic sync stands. OFF when autoSync is false; RECONNECT_REQUIRED is only cleared by connecting the service again'
                  ),
                autoSyncRouteCount: zod
                  .int()
                  .describe(
                    'How many routes the automatic sync currently has at the service (removed after the ride, or when the sync is turned off)'
                  ),
                lastAutoSyncAt: zod.iso
                  .datetime({ offset: true })
                  .optional()
                  .describe('When the automatic sync last sent a route to this service'),
              })
              .describe('GPS service connection information')
          )
          .optional()
          .describe(
            "Connected GPS services; always empty for an application's token, which reads them as available services under the read scope"
          ),
        plannerQuota: zod
          .object({
            limit: zod
              .int()
              .optional()
              .describe('Saves of a drawn track allowed per calendar month; null when unlimited'),
            used: zod.int().describe('Saves of a drawn track counted this month'),
            resetsOn: zod.iso
              .date()
              .describe(
                "The day the count starts again: the first day of next month, in the team's zone for a team, in UTC for the personal quota"
              ),
          })
          .describe(
            "Where the user's personal route planner quota stands this month: the saves of a track drawn on the map in the GPX tools (docs/LEDGER_*.md BILL-10). limit is null — unlimited — for an organizer or an administrator of an unlocked team of this site. Clients show no counter; they close « create a route » in the GPX tools when used >= limit already."
          ),
      })
      .optional()
      .describe('Authenticated user'),
    refreshToken: zod
      .string()
      .optional()
      .describe(
        'Refresh token, for mobile clients; absent when the request comes from a browser (it sent an Origin header), which has the HttpOnly cookie. On a refresh, the rotated token — absent when the refresh came within the grace of a rotation made by another one, whose token stands.'
      ),
    continueTo: zod
      .object({
        siteName: zod.string().describe("The team site's name"),
        url: zod.string().describe('Open it to sign the team site in'),
      })
      .optional()
      .describe(
        'After an activation or a password reset started on a team site: where to continue. Absent otherwise (docs/LEDGER_*.md API-269).'
      ),
  })
  .describe('Authentication response')

/**
 * Get WebAuthn options for authenticating with a passkey
 * @summary Get authentication options
 */
export const getAuthenticationOptionsBodyEmailMax = 250

export const GetAuthenticationOptionsBody = zod
  .object({
    email: zod
      .string()
      .max(getAuthenticationOptionsBodyEmailMax)
      .optional()
      .describe('Ignored: the options are the same for everyone'),
  })
  .describe('Request for passkey authentication options')

export const GetAuthenticationOptionsResponse = zod.unknown()

/**
 * Verify and register a new passkey for the current user
 * @summary Register passkey
 */
export const RegisterPasskeyQueryParams = zod.object({
  deviceName: zod.string().optional(),
})

export const RegisterPasskeyBody = zod.record(zod.string(), zod.unknown())

export const RegisterPasskeyResponse = zod
  .object({
    id: zod.string().optional().describe('Passkey ID'),
    credentialId: zod.string().optional().describe('Credential ID (base64url)'),
    deviceName: zod.string().optional().describe('Device name'),
    transports: zod.array(zod.string()).optional().describe('Transport methods'),
    createdAt: zod.iso.datetime({ offset: true }).optional().describe('Created timestamp'),
    lastUsedAt: zod.iso.datetime({ offset: true }).optional().describe('Last used timestamp'),
  })
  .describe('Passkey information')

/**
 * Get WebAuthn options for registering a new passkey
 * @summary Get registration options
 */
export const GetRegistrationOptionsResponse = zod.unknown()

/**
 * Delete a passkey
 * @summary Delete passkey
 */
export const DeletePasskeyParams = zod.object({
  id: zod.string(),
})

export const DeletePasskeyResponse = zod.void()
