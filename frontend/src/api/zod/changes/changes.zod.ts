import * as zod from 'zod'

/**
 * Server-sent events. `event: change` carries a ChangeEventDto (a signal: read the object again, nothing else travels); `event: resync` (data `{}`) says signals may have been lost and everything computed must be read again; `event: message` (since 23.8.0, member sessions only) carries a MessageEventDto, `{conversationId, rev}`: a conversation the person reads changed, or, without rev, they read it on another device. A `: ping` comment is sent every 25 s. Team signals go to the team's members and platform administrators, a GPX preview's to its owner. The stream ends when the access token expires: reconnect with a fresh one. Event ids grow per backend and are not resumable.
 * @summary Stream change signals
 */
export const StreamResponse = zod.unknown()
