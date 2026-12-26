import { safeNextPath } from './safeNextPath'

/**
 * The `Location` of a redirect the server answers (docs/LEDGER_*.md WEB-378): always a path of this
 * site. Its targets are built from slugs of the requested URL, unencoded, and lose their
 * `/equipes/<slug>` prefix on a pinned host: one that a browser would read as another origin
 * (`//evil.example`) becomes the home page.
 */
export function siteRedirect(target: string): string {
  return safeNextPath(target) ?? '/'
}
