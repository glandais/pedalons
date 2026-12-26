import Axios from 'axios'
import { ErrorCode } from '@/api/dto'
import type { ErrorResponse } from '@/api/dto'

export class ApiClientError extends Error {
  constructor(
    public status: number,
    public error: ErrorResponse,
    /**
     * Seconds to wait, read from the `Retry-After` response header when the server sent one.
     * Only the quota responses declare it, so treat its absence as normal and fall back on a
     * message without a figure.
     */
    public retryAfterSeconds?: number
  ) {
    super(error.code)
    this.name = 'ApiClientError'
  }
}

/** Parses a `Retry-After` header holding a delta-seconds value. HTTP-date form is not used here. */
export function parseRetryAfter(value: unknown): number | undefined {
  const seconds = Number(value)
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined
}

/**
 * The API error code carried by a failed call, whatever shape it failed in: the mutator turns an
 * error response into an `ApiClientError`, except a 401, which it rethrows as the raw axios error.
 */
export function apiErrorCode(error: unknown): ErrorCode | undefined {
  if (error instanceof ApiClientError) return error.error.code
  if (Axios.isAxiosError(error)) return (error.response?.data as ErrorResponse | undefined)?.code
  return undefined
}

/**
 * The HTTP status of a failed call. `axiosMutator` only wraps an error in `ApiClientError` when
 * the body carries a `code`; a bare 404 or a non-JSON 5xx arrives as the raw axios error.
 * Undefined when there was no response at all (network down).
 */
export function apiErrorStatus(error: unknown): number | undefined {
  if (error instanceof ApiClientError) return error.status
  if (Axios.isAxiosError(error)) return error.response?.status
  return undefined
}

/**
 * A call that never got an answer — the network is down, or the browser says it is offline — as
 * opposed to a server that answered with a failure. A list says « Pas de connexion » for the first,
 * « Chargement impossible » for the second (docs/LEDGER_*.md WEB-175, RL11).
 */
export function isNetworkError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true
  return Axios.isAxiosError(error) && !Axios.isCancel(error) && !error.response
}

/**
 * The codes whose refusal the screen that made the call renders itself — a dialog that lists what
 * is in the way — so the mutator's generic toast stays quiet for them (`axiosMutator`). Every call
 * that can receive one must handle it: the ride and trip editors and their status actions, the
 * restore of a ride or a trip, the permanent deletion of a route (`ROUTE_IN_USE`, listed by
 * `useRouteInUseRefusal`), the route editor (docs/LEDGER_*.md WEB-166). A ride or a trip saved over another save (`RIDE_VERSION_CONFLICT`,
 * `TRIP_VERSION_CONFLICT`) is told by the sheet's foot; a change of status that loses the race says it
 * itself (`usePublicationStatusActions`). A spent planner quota
 * opens PlannerQuotaModal from every planner call: the route and GPX preview editors, the promotion
 * of a preview, the route calculation (docs/LEDGER_*.md BILL-10). The five `OAUTH_*` codes of the
 * declared applications (docs/LEDGER_*.md API-201, WEB-316) are told by their screen: the consent
 * screen for an unknown client or an unregistered return address, the form of « Mes applications »
 * for the others. `OAUTH_REAUTHENTICATION_REQUIRED` opens the sign-in form of the consent screen
 * (docs/LEDGER_*.md API-275).
 */
export const CALLER_RENDERED_ERROR_CODES: ReadonlySet<ErrorCode> = new Set([
  ErrorCode.CENTRAL_SIGN_IN_INVALID,
  ErrorCode.INCOMPATIBLE_VISIBILITY,
  ErrorCode.OAUTH_CLIENT_LIMIT_REACHED,
  ErrorCode.OAUTH_CLIENT_NAME_INVALID,
  ErrorCode.OAUTH_CLIENT_UNKNOWN,
  ErrorCode.OAUTH_CONSENT_REQUIRED,
  ErrorCode.OAUTH_REAUTHENTICATION_REQUIRED,
  ErrorCode.OAUTH_REDIRECT_URI_INVALID,
  ErrorCode.OAUTH_REDIRECT_URI_NOT_REGISTERED,
  ErrorCode.OAUTH_REQUEST_UNSUPPORTED,
  ErrorCode.OAUTH_SCOPE_INVALID,
  ErrorCode.OAUTH_TARGET_INVALID,
  ErrorCode.PLANNER_QUOTA_REACHED,
  ErrorCode.RIDE_VERSION_CONFLICT,
  ErrorCode.ROUTE_IN_USE,
  ErrorCode.TRIP_VERSION_CONFLICT,
])
