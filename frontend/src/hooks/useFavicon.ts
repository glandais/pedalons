import { useEffect } from 'react'

const TEAM_ICON_ID = 'team-favicon'

/** The site's own icons (index.html), set aside while a team's logo stands in for them. */
let siteIcons: HTMLLinkElement[] = []

/**
 * Shows a team's logo as the tab's icon; without a logo, the site's own icons.
 *
 * index.html declares two icons, and the browser picks one of them: the logo has to replace both, or
 * `/icon.svg` may win over it (docs/LEDGER_*.md WEB-425).
 *
 * Does not restore on unmount to avoid unnecessary downloads during route transitions.
 */
export function useFavicon(url: string | null | undefined) {
  useEffect(() => {
    const current = document.getElementById(TEAM_ICON_ID) as HTMLLinkElement | null

    if (!url) {
      current?.remove()
      document.head.append(...siteIcons)
      siteIcons = []
      return
    }

    // Only touch the document if the icon actually changed, to avoid unnecessary downloads
    if (current?.getAttribute('href') === url) return

    const others = document.querySelectorAll<HTMLLinkElement>(
      `link[rel~='icon']:not(#${TEAM_ICON_ID})`
    )
    siteIcons.push(...others)
    others.forEach((link) => link.remove())
    current?.remove()

    const link = document.createElement('link')
    link.id = TEAM_ICON_ID
    link.rel = 'icon'
    link.href = url
    document.head.append(link)
  }, [url])
}
