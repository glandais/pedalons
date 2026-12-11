import type { ClientContextDto, ClientLogEntryDto } from '@/api/dto'

/**
 * What the site sends of a visitor without a session: nothing personal (docs/LEDGER_*.md ISSUE-5).
 *
 * The server rebuilds all this from an allow-list whatever it receives (`VisitorRedactor`), and
 * stays the judge. It is done here too so that the preview shown before sending tells the truth, so
 * keep both in step — and the app's `visitor_context.dart` with them (docs/LEDGER_*.md ISSUE-11). It also keeps a report under the 128 KB an anonymous body may weigh.
 */

const MAX_LOGS = 50
const CUT = '…'
const SEGMENT = /^[a-z][a-z-]{0,39}$/
/** `POST /api/auth/login 500 INTERNAL_ERROR`, as axiosInstance logs a failed call. */
const HTTP_ENTRY = /^([A-Z]{3,7}) (\/\S*) (\d{3}|[A-Za-z_]{1,40})( [A-Z][A-Z0-9_]{1,60})?$/

function segments(path: string): string[] {
  return path.split(/[?#]/, 1)[0].split('/').filter(Boolean)
}

/** `/equipes/mon-club/sorties` becomes `/equipes/…`: a slug can name a private team. */
export function visitorRoute(route: string): string {
  const [first, ...rest] = segments(route)
  if (first === undefined) return '/'
  if (!SEGMENT.test(first)) return `/${CUT}`
  return `/${first}${rest.length > 0 ? `/${CUT}` : ''}`
}

/** `/api/auth/…` in full, as it holds fixed words only; `/api/teams/…` otherwise. */
export function visitorApiPath(path: string): string {
  const all = segments(path)
  let kept = ''
  for (const [i, segment] of all.entries()) {
    const fixed = i === 0 ? segment === 'api' : i === 1 || (i <= 4 && all[1] === 'auth')
    if (!fixed || !SEGMENT.test(segment)) return `${kept}/${CUT}`
    kept += `/${segment}`
  }
  return kept || '/'
}

/** In this order: every one of them also claims to be the next ones. */
const FAMILIES: [string, RegExp][] = [
  ['Edge', /(?:Edg|EdgA|EdgiOS)\/(\d{1,4})/],
  ['Opera', /OPR\/(\d{1,4})/],
  ['Samsung Internet', /SamsungBrowser\/(\d{1,4})/],
  ['Firefox', /(?:Firefox|FxiOS)\/(\d{1,4})/],
  ['Chrome', /(?:Chrome|CriOS)\/(\d{1,4})/],
  ['Safari', /Version\/(\d{1,4})\S* (?:Mobile\/\S+ )?Safari\//],
]

const SYSTEMS: [string, RegExp][] = [
  ['Android', /Android/],
  ['iOS', /iPhone|iPad/],
  ['Windows', /Windows/],
  ['macOS', /Macintosh/],
  ['ChromeOS', /CrOS/],
  ['Linux', /Linux/],
]

/** `Chrome 103 · macOS`: what tells an old browser's bug, and nothing that identifies. */
export function visitorBrowser(userAgent: string): string | undefined {
  for (const [family, pattern] of FAMILIES) {
    const version = pattern.exec(userAgent)?.[1]
    if (version === undefined) continue
    const system = SYSTEMS.find(([, token]) => token.test(userAgent))?.[0]
    return `${family} ${version}${system ? ` · ${system}` : ''}`
  }
  return undefined
}

export function visitorContext(context: ClientContextDto): ClientContextDto {
  return {
    platform: context.platform,
    appVersion: context.appVersion,
    userAgent: context.userAgent ? visitorBrowser(context.userAgent) : undefined,
    route: context.route ? visitorRoute(context.route) : undefined,
    locale: context.locale,
  }
}

/** The failed API calls only: the rest of the log holds team slugs and arbitrary text. */
export function visitorLogs(entries: ClientLogEntryDto[]): ClientLogEntryDto[] {
  return entries
    .flatMap((entry) => {
      const match = entry.source === 'http' ? HTTP_ENTRY.exec(entry.message) : null
      if (!match) return []
      const [, method, path, status, code = ''] = match
      return [{ ...entry, message: `${method} ${visitorApiPath(path)} ${status}${code}` }]
    })
    .slice(-MAX_LOGS)
}

/** Declared robots. `[^u]`: CUBOT is a phone. */
const ROBOT = /(?:^|[^u])bot|crawl|spider|slurp|lighthouse/i

/**
 * Whether an unhandled error of a visitor is worth sending. The public pages draw robots, and
 * scripts injected into the page whose errors are not ours: only a stack going through our own
 * code counts, as in `ErrorFingerprint`.
 */
export function isVisitorErrorRelevant(stack: string | undefined): boolean {
  if (ROBOT.test(navigator.userAgent)) return false
  const { origin } = window.location
  return !!stack && (stack.includes(`${origin}/assets/`) || stack.includes(`${origin}/src/`))
}
