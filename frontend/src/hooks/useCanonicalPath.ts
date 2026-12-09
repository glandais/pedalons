import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/**
 * Hook that redirects to the canonical path if it differs from the current URL.
 *
 * Checked on the first path the data gives, then again only when that path changes **while the
 * URL stays where it was**: the object got a new address under the open page (a slug changed by
 * someone else, read again through the change stream — docs/LEDGER_*.md API-260). A path that
 * changes because the URL moved (a link to another ride in the same page component, a form that
 * navigated itself) is not checked: the data still describes the previous page for a moment, and
 * redirecting on it would send the visitor back.
 *
 * @param canonicalPath - The expected path (e.g., paths.ad(team.slug, ad.slug))
 *                        Pass undefined/null while data is still loading
 *
 * @example
 * // In a detail page:
 * useCanonicalPath(team && ad ? paths.ad(team.slug, ad.slug) : undefined)
 *
 * @example
 * // In a create page (optional - can skip for create pages):
 * useCanonicalPath(team ? paths.adNew(team.slug) : undefined)
 */
export function useCanonicalPath(canonicalPath: string | undefined | null): void {
  const navigate = useNavigate()
  const location = useLocation()
  const lastRef = useRef<{ canonical: string; pathname: string } | null>(null)

  useEffect(() => {
    if (!canonicalPath) return

    const last = lastRef.current
    lastRef.current = { canonical: canonicalPath, pathname: location.pathname }
    if (last && (last.canonical === canonicalPath || last.pathname !== location.pathname)) return

    // Compare against the router pathname, not window.location: on a pinned single-team host the
    // address bar is the stripped path while canonicalPath (from paths.xxx()) is prefixed, so a raw
    // window.location comparison would always mismatch and force a spurious redirect.
    if (canonicalPath !== location.pathname) {
      // Keep the query string: it carries the page's filters.
      navigate(canonicalPath + location.search + location.hash, { replace: true })
    }
  }, [canonicalPath, navigate, location.pathname, location.search, location.hash])
}
