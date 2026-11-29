import type { NotificationPreferencesRequest, NotificationType } from '../../src/api/dto'
import { apiPut, type AuthResponse } from './api'
import { mailbox, waitForNewMail } from './mailpit'
import { DISPATCH_TIMEOUT_MS } from './notifications'

/**
 * The e-mail channel of the notifications (notifications-email.e2e.ts, docs/LEDGER_*.md NOTIF-4).
 *
 * The channel is off in production (docs/LEDGER_*.md NOTIF-2) and on in the e2e stack's `.env.e2e`.
 * An e-mail leaves one dispatcher cycle after its event (15 s), then the delivery's own: allow for
 * both, and a busy tick.
 */
const MAIL_TIMEOUT_MS = DISPATCH_TIMEOUT_MS + 30_000

/** Turns the e-mail of one notification type off (or on) for `who`, through the preferences API. */
export const setEmailPreference = (who: AuthResponse, type: NotificationType, enabled: boolean) =>
  apiPut(who, '/api/notifications/preferences', {
    preferences: [{ type, channel: 'EMAIL', enabled }],
  } satisfies NotificationPreferencesRequest)

/** The ids of the mail `email` has already received: snapshot before the action that notifies. */
export const mailboxOf = (who: AuthResponse) => mailbox(who.user.email)

/**
 * The text of the notification mail a member receives with a subject matching `subject`; fails when
 * none arrives in time.
 */
export const waitForNotificationMail = (who: AuthResponse, seen: Set<string>, subject: RegExp) =>
  waitForNewMail(who.user.email, seen, {
    timeoutMs: MAIL_TIMEOUT_MS,
    subject,
    notification: true,
  })
