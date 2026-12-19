import { useEffect, useRef, useState } from 'react'

/** The draft a page created: the address it moved to, and the editor that holds it. */
interface OwnedDraft {
  slug: string
  key: string
  /**
   * The address the draft had before a rename, until the router shows the new one: a data router
   * renders once with the old address and the new draft in between (the edit route's loader).
   */
  previousSlug?: string
}

export interface OwnedAddress {
  /** The draft held, whatever the address says now; null when none. */
  owned: OwnedDraft | null
  /** The address shown is that of the draft held (or was, until the router shows its rename). */
  onOwnAddress: boolean
  /** The draft is made, the router has not shown its address yet: the editor is still its own. */
  arriving: boolean
  /** How many drafts were left: part of an editor's key, so that the next one starts afresh. */
  left: number
  /** The address of the draft changed (created, renamed); none: it is let go. */
  onAddress: (slug: string | undefined, key: string) => void
}

/**
 * Keeps an editor mounted while the address becomes that of the draft it just created, or renamed
 * (docs/LEDGER_*.md WEB-266, WEB-363): a sheet creates its draft as the name is typed, and two pages
 * under two routes would unmount it at that moment, with whatever was open in it (a route panel, the
 * planner, an import). Both routes render one component, which React Router keeps mounted from one
 * to the other; it asks here whether the address is still that of its own draft.
 */
export function useOwnedAddress(slug: string | undefined): OwnedAddress {
  const [owned, setOwned] = useState<OwnedDraft | null>(null)
  const [left, setLeft] = useState(0)
  // The address of the draft was seen in the router: leaving it from now on is leaving the draft
  const seen = useRef(false)
  useEffect(() => {
    if (!owned) return
    if (slug === owned.slug) {
      seen.current = true
      if (owned.previousSlug) setOwned({ slug: owned.slug, key: owned.key })
    } else if (seen.current && !(slug && slug === owned.previousSlug)) {
      seen.current = false
      // Both in one render: the count told below already holds for this one
      setOwned(null)
      setLeft((count) => count + 1)
    }
  }, [owned, slug])

  const onOwnAddress = !!owned && (slug === owned.slug || (!!slug && slug === owned.previousSlug))
  return {
    owned,
    onOwnAddress,
    arriving: !!owned && !onOwnAddress && !seen.current,
    left: owned && !onOwnAddress && seen.current ? left + 1 : left,
    onAddress: (next, key) => {
      seen.current = false
      setOwned((current) =>
        next
          ? {
              slug: next,
              key,
              previousSlug: current && current.slug !== next ? current.slug : current?.previousSlug,
            }
          : null
      )
    },
  }
}
