import * as zod from 'zod'

/**
 * Called by the main site's sign-in screen with the parameters /api/auth/central/start put on it: which team site asks, and where « Annuler » goes. Anonymous: the screen shows it before anyone signs in. Refused on a team's own domain (SIGN_IN_ON_MAIN_SITE).
 * @summary Read a team site's sign-in request
 */
export const CentralSignInRequestQueryParams = zod.object({
  client_id: zod.string().optional(),
  code_challenge: zod.string().optional(),
  code_challenge_method: zod.string().optional(),
  state: zod.string().optional(),
})

export const CentralSignInRequestResponse = zod
  .object({
    siteName: zod.string().describe("The team site's name, as the platform registered it"),
    siteHost: zod.string().describe("The team site's host, where the browser goes back"),
    cancelUri: zod
      .string()
      .describe('Where « Annuler » sends the browser: the team site, signed out'),
  })
  .describe("What the main site's sign-in screen shows for a team site's request")

/**
 * The member confirmed on the main site: mints a two-minute, single-use code for the team site's callback and answers where to send the browser. Only the member's own session of the site may call it, never an application's or a device's token. Refused on a team's own domain (SIGN_IN_ON_MAIN_SITE).
 * @summary Sign a team site in as the current member
 */
export const authorizeCentralSignInBodyClientIdMax = 40

export const authorizeCentralSignInBodyClientIdRegExp = new RegExp('\\S')
export const authorizeCentralSignInBodyStateMax = 100

export const authorizeCentralSignInBodyStateRegExp = new RegExp('\\S')
export const authorizeCentralSignInBodyCodeChallengeMax = 100

export const authorizeCentralSignInBodyCodeChallengeRegExp = new RegExp('\\S')
export const authorizeCentralSignInBodyCodeChallengeMethodMax = 10

export const authorizeCentralSignInBodyCodeChallengeMethodRegExp = new RegExp('\\S')

export const AuthorizeCentralSignInBody = zod
  .object({
    clientId: zod
      .string()
      .max(authorizeCentralSignInBodyClientIdMax)
      .regex(authorizeCentralSignInBodyClientIdRegExp)
      .describe('alias:<id>, from the request'),
    state: zod
      .string()
      .max(authorizeCentralSignInBodyStateMax)
      .regex(authorizeCentralSignInBodyStateRegExp),
    codeChallenge: zod
      .string()
      .max(authorizeCentralSignInBodyCodeChallengeMax)
      .regex(authorizeCentralSignInBodyCodeChallengeRegExp),
    codeChallengeMethod: zod
      .string()
      .max(authorizeCentralSignInBodyCodeChallengeMethodMax)
      .regex(authorizeCentralSignInBodyCodeChallengeMethodRegExp)
      .describe('S256'),
  })
  .describe('The member confirms signing a team site in')

export const AuthorizeCentralSignInResponse = zod
  .object({
    redirectUri: zod.string(),
  })
  .describe("Where to send the browser: the team site's callback, with a code")

/**
 * Where the main site sends the browser back with a code. Exchanges it here, inside the server, against the cookie /api/auth/central/start set in this browser, then opens a session of this site and sends the browser back to the page it came from. A navigation, never an API call. Any failure sends the browser to the sign-in page with signin_error.
 * @summary Finish signing in on a team's own domain
 */
export const CompleteCentralSignInQueryParams = zod.object({
  code: zod.string().optional(),
  error: zod.string().optional(),
  iss: zod.string().optional(),
  state: zod.string().optional(),
})

export const CompleteCentralSignInHeader = zod.object({
  'X-Forwarded-For': zod.string().optional(),
  'X-Real-IP': zod.string().optional(),
})

export const CompleteCentralSignInResponse = zod.void()

/**
 * Called by the page of an e-mailed link (activation, password reset) that no longer works — expired, already used or invalid — with the link's site parameter: the team site's name and the URL of its /api/auth/central/start, at the site's root, in the given mode (register or forgot). 404 when the link named no site or the site is no longer usable. Anonymous. Refused on a team's own domain (SIGN_IN_ON_MAIN_SITE).
 * @summary Where to start again on the team site a dead e-mailed link came from
 */
export const RestartOnTeamSiteQueryParams = zod.object({
  mode: zod.string().optional(),
  site: zod.string().optional(),
})

export const RestartOnTeamSiteResponse = zod
  .object({
    siteName: zod.string().describe("The team site's name"),
    url: zod.string().describe('Open it to sign the team site in'),
  })
  .describe('Where to continue on a team site after an activation or a password reset')

/**
 * On a team's own domain (an alias): sets a short cookie binding this browser to the sign-in, and sends it to the main site's sign-in screen, which hands a code back to /api/auth/central/callback. A navigation, never an API call. On the main site: sends the browser to its sign-in page.
 * @summary Start signing in on a team's own domain
 */
export const StartCentralSignInQueryParams = zod.object({
  mode: zod.string().optional(),
  next: zod.string().optional(),
})

export const StartCentralSignInResponse = zod.void()

/**
 * Apply an address change from its link. Opens no session: a signed-in client refreshes its user.
 * @summary Confirm a new address
 */
export const confirmEmailChangeBodyTokenMax = 100

export const confirmEmailChangeBodyTokenRegExp = new RegExp('\\S')

export const ConfirmEmailChangeBody = zod
  .object({
    token: zod
      .string()
      .max(confirmEmailChangeBodyTokenMax)
      .regex(confirmEmailChangeBodyTokenRegExp)
      .describe('Verification token'),
  })
  .describe('Token verification request')

export const ConfirmEmailChangeResponse = zod.void()

/**
 * Change the signed-in user's email address. Sends a verification link to the new address; the change applies once that link is followed. An address another account uses gets the same answer, and an email telling its holder so.
 * @summary Request email change
 */
export const requestEmailChangeBodyEmailMax = 250

export const requestEmailChangeBodyEmailRegExp = new RegExp('\\S')

export const RequestEmailChangeBody = zod
  .object({
    email: zod
      .string()
      .max(requestEmailChangeBodyEmailMax)
      .regex(requestEmailChangeBodyEmailRegExp)
      .describe('New email address'),
  })
  .describe("Request to change the signed-in user's email address")

export const RequestEmailChangeResponse = zod
  .object({
    message: zod.string().optional().describe('Response message'),
  })
  .describe('Simple message response')

/**
 * Send a 6-digit code to the user's email to reset their password
 * @summary Request password reset
 */
export const forgotPasswordBodyEmailMax = 250

export const forgotPasswordBodyEmailRegExp = new RegExp('\\S')
export const forgotPasswordBodyReturnToClientIdMax = 40

export const forgotPasswordBodyReturnToClientIdRegExp = new RegExp('\\S')
export const forgotPasswordBodyReturnToNextMax = 1000

export const ForgotPasswordBody = zod
  .object({
    email: zod
      .string()
      .max(forgotPasswordBodyEmailMax)
      .regex(forgotPasswordBodyEmailRegExp)
      .describe('Email address'),
    returnTo: zod
      .object({
        clientId: zod
          .string()
          .max(forgotPasswordBodyReturnToClientIdMax)
          .regex(forgotPasswordBodyReturnToClientIdRegExp)
          .describe('alias:<id>, the client_id of the sign-in request'),
        next: zod
          .string()
          .max(forgotPasswordBodyReturnToNextMax)
          .optional()
          .describe('A path on that site'),
      })
      .optional()
      .describe(
        "Only from the main site's sign-in screen opened by a team site: where to go back once the e-mailed link is followed (docs/LEDGER_*.md API-269). Ignored when it names no usable team site."
      ),
  })
  .describe('Forgot password request')

export const ForgotPasswordResponse = zod
  .object({
    message: zod.string().optional().describe('Response message'),
  })
  .describe('Simple message response')

/**
 * Authenticate using email and password
 * @summary Login with password
 */
export const LoginWithPasswordHeader = zod.object({
  'X-Forwarded-For': zod.string().optional(),
  'X-Real-IP': zod.string().optional(),
})

export const loginWithPasswordBodyEmailMax = 250

export const loginWithPasswordBodyEmailRegExp = new RegExp('\\S')
export const loginWithPasswordBodyPasswordMax = 100

export const loginWithPasswordBodyPasswordRegExp = new RegExp('\\S')

export const LoginWithPasswordBody = zod
  .object({
    email: zod
      .string()
      .max(loginWithPasswordBodyEmailMax)
      .regex(loginWithPasswordBodyEmailRegExp)
      .describe('Email address'),
    password: zod
      .string()
      .max(loginWithPasswordBodyPasswordMax)
      .regex(loginWithPasswordBodyPasswordRegExp)
      .describe('Password'),
  })
  .describe('Password login request')

export const LoginWithPasswordResponse = zod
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
 * Logout and invalidate the refresh token
 * @summary Logout
 */
export const LogoutHeader = zod.object({
  'X-Refresh-Token': zod.string().optional(),
})

export const LogoutResponse = zod.void()

/**
 * Logout from all devices by invalidating all refresh tokens
 * @summary Logout all sessions
 */
export const LogoutAllResponse = zod.void()

/**
 * Send a 6-digit OTP code to the user's email for passwordless login
 * @summary Request OTP
 */
export const requestOtpBodyEmailMax = 250

export const requestOtpBodyEmailRegExp = new RegExp('\\S')

export const RequestOtpBody = zod
  .object({
    email: zod
      .string()
      .max(requestOtpBodyEmailMax)
      .regex(requestOtpBodyEmailRegExp)
      .describe('Email address'),
  })
  .describe('OTP request')

export const RequestOtpResponse = zod
  .object({
    message: zod.string().optional().describe('Response message'),
  })
  .describe('Simple message response')

/**
 * Verify OTP code and authenticate
 * @summary Verify OTP
 */
export const VerifyOtpHeader = zod.object({
  'X-Forwarded-For': zod.string().optional(),
  'X-Real-IP': zod.string().optional(),
})

export const verifyOtpBodyEmailMax = 250

export const verifyOtpBodyEmailRegExp = new RegExp('\\S')
export const verifyOtpBodyCodeRegExp = new RegExp('^\\d{6}$')

export const VerifyOtpBody = zod
  .object({
    email: zod
      .string()
      .max(verifyOtpBodyEmailMax)
      .regex(verifyOtpBodyEmailRegExp)
      .describe('Email address'),
    code: zod.string().regex(verifyOtpBodyCodeRegExp).describe('6-digit OTP code'),
  })
  .describe('OTP verification request')

export const VerifyOtpResponse = zod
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
 * Get a new access token from the refresh token (cookie on the web, X-Refresh-Token header on mobile). The refresh token is rotated: the new one comes back in the cookie, or in refreshToken for the header flow, and the one presented is then only honoured for a short grace, without rotating again (refreshToken absent). Presented after that grace, it is rotated again from itself: the successor it had (lost by the client) is dropped, and it is refused once the new one is presented.
 * @summary Refresh access token
 */
export const RefreshHeader = zod.object({
  'X-Forwarded-For': zod.string().optional(),
  'X-Real-IP': zod.string().optional(),
  'X-Refresh-Token': zod.string().optional(),
})

export const RefreshResponse = zod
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
 * Register a new user. A verification email will be sent; an address that already has an account gets the same answer, and an email telling its holder so.
 * @summary Register new user
 */
export const registerBodyEmailMax = 250

export const registerBodyEmailRegExp = new RegExp('\\S')
export const registerBodyDisplayNameMin = 1
export const registerBodyDisplayNameMax = 200

export const registerBodyDisplayNameRegExp = new RegExp('\\S')
export const registerBodyReturnToClientIdMax = 40

export const registerBodyReturnToClientIdRegExp = new RegExp('\\S')
export const registerBodyReturnToNextMax = 1000

export const RegisterBody = zod
  .object({
    email: zod
      .string()
      .max(registerBodyEmailMax)
      .regex(registerBodyEmailRegExp)
      .describe('Email address'),
    displayName: zod
      .string()
      .min(registerBodyDisplayNameMin)
      .max(registerBodyDisplayNameMax)
      .regex(registerBodyDisplayNameRegExp)
      .describe('Display name'),
    acceptTerms: zod
      .boolean()
      .describe(
        'The member accepted the terms of service. Required, and must be true: the sign-up form asks for it with a checkbox.'
      ),
    returnTo: zod
      .object({
        clientId: zod
          .string()
          .max(registerBodyReturnToClientIdMax)
          .regex(registerBodyReturnToClientIdRegExp)
          .describe('alias:<id>, the client_id of the sign-in request'),
        next: zod
          .string()
          .max(registerBodyReturnToNextMax)
          .optional()
          .describe('A path on that site'),
      })
      .optional()
      .describe(
        "Only from the main site's sign-in screen opened by a team site: where to go back once the e-mailed link is followed (docs/LEDGER_*.md API-269). Ignored when it names no usable team site."
      ),
  })
  .describe('User registration request')

export const RegisterResponse = zod
  .object({
    message: zod.string().optional().describe('Response message'),
  })
  .describe('Simple message response')

/**
 * Verify the reset token and set a new password
 * @summary Reset password
 */
export const ResetPasswordHeader = zod.object({
  'X-Forwarded-For': zod.string().optional(),
  'X-Real-IP': zod.string().optional(),
})

export const resetPasswordBodyTokenMax = 100

export const resetPasswordBodyTokenRegExp = new RegExp('\\S')
export const resetPasswordBodyNewPasswordMin = 8
export const resetPasswordBodyNewPasswordMax = 100

export const resetPasswordBodyNewPasswordRegExp = new RegExp('\\S')

export const ResetPasswordBody = zod
  .object({
    token: zod
      .string()
      .max(resetPasswordBodyTokenMax)
      .regex(resetPasswordBodyTokenRegExp)
      .describe('Password reset token'),
    newPassword: zod
      .string()
      .min(resetPasswordBodyNewPasswordMin)
      .max(resetPasswordBodyNewPasswordMax)
      .regex(resetPasswordBodyNewPasswordRegExp)
      .describe('New password (min 8 chars)'),
  })
  .describe('Reset password request')

export const ResetPasswordResponse = zod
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
 * Complete a sign-up from its verification link: the password is chosen here, then the new account is signed in.
 * @summary Activate an account
 */
export const ActivateAccountHeader = zod.object({
  'X-Forwarded-For': zod.string().optional(),
  'X-Real-IP': zod.string().optional(),
})

export const activateAccountBodyTokenMax = 100

export const activateAccountBodyTokenRegExp = new RegExp('\\S')
export const activateAccountBodyPasswordMin = 8
export const activateAccountBodyPasswordMax = 100

export const activateAccountBodyPasswordRegExp = new RegExp('\\S')

export const ActivateAccountBody = zod
  .object({
    token: zod
      .string()
      .max(activateAccountBodyTokenMax)
      .regex(activateAccountBodyTokenRegExp)
      .describe('Verification token'),
    password: zod
      .string()
      .min(activateAccountBodyPasswordMin)
      .max(activateAccountBodyPasswordMax)
      .regex(activateAccountBodyPasswordRegExp)
      .describe('Password (min 8 chars)'),
  })
  .describe(
    'Activates an account from its verification link: the password is chosen here, by whoever holds the mailbox, never at sign-up.'
  )

export const ActivateAccountResponse = zod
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
 * The address a sign-up or address-change link verifies, and what following it does. Does not spend the link: the page shows the address before anything happens.
 * @summary Read a verification link
 */
export const previewEmailLinkBodyTokenMax = 100

export const previewEmailLinkBodyTokenRegExp = new RegExp('\\S')

export const PreviewEmailLinkBody = zod
  .object({
    token: zod
      .string()
      .max(previewEmailLinkBodyTokenMax)
      .regex(previewEmailLinkBodyTokenRegExp)
      .describe('Verification token'),
  })
  .describe('Token verification request')

export const PreviewEmailLinkResponse = zod
  .object({
    email: zod.string().describe('The address the link verifies'),
    kind: zod.enum(['SIGN_UP', 'EMAIL_CHANGE']).describe('What following the link does'),
  })
  .describe(
    "What a verification link is about, read without spending it: the page shows the address before anything happens, so that nobody activates someone else's account unaware."
  )
