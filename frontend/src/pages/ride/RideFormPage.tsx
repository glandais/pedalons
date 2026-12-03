import { useEffect, useRef, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { CreateRidePage } from './CreateRidePage'
import { EditRidePage } from './EditRidePage'

/** The draft this page created: the address it moved to, and the editor that holds it. */
interface OwnedDraft {
  slug: string
  key: string
  /**
   * The address the draft had before a rename, until the router shows the new one: a data router
   * renders once with the old address and the new draft in between (the edit route's loader).
   */
  previousSlug?: string
}

/**
 * The one component both ride-form routes render — « Créer une sortie » and « Modifier la sortie ».
 *
 * The ride sheet creates its draft as the name is typed, and the address then becomes the draft's
 * own. Two pages under two routes would unmount the sheet at that moment, with whatever was open in
 * it (a route panel, the planner, an import). Both routes render this same component, which React
 * Router keeps mounted from one to the other, and which keeps rendering the creation page — at the
 * same place of the tree, so the sheet is not remounted — for as long as the address is that of
 * the draft it created or renamed (docs/LEDGER_*.md WEB-266). Any other address is the edit page's.
 */
export function RideFormPage() {
  const { rideSlug } = useParams<{ rideSlug?: string }>()
  const location = useLocation()
  const [owned, setOwned] = useState<OwnedDraft | null>(null)
  // The address of the draft was seen in the router: leaving it from now on is leaving the draft
  const seen = useRef(false)
  useEffect(() => {
    if (!owned) return
    if (rideSlug === owned.slug) {
      seen.current = true
      if (owned.previousSlug) setOwned({ slug: owned.slug, key: owned.key })
    } else if (seen.current && !(rideSlug && rideSlug === owned.previousSlug)) {
      seen.current = false
      setOwned(null)
    }
  }, [owned, rideSlug])

  const onOwnAddress =
    !!owned && (rideSlug === owned.slug || (!!rideSlug && rideSlug === owned.previousSlug))
  if (rideSlug && !onOwnAddress) return <EditRidePage />
  return (
    <CreateRidePage
      // While the router still shows the old address, that one is the draft's too
      ownedSlug={rideSlug && rideSlug === owned?.previousSlug ? rideSlug : owned?.slug}
      editorKey={rideSlug && owned ? owned.key : location.key}
      onAddress={(slug, key) => {
        seen.current = false
        setOwned((current) =>
          slug
            ? {
                slug,
                key,
                previousSlug:
                  current && current.slug !== slug ? current.slug : current?.previousSlug,
              }
            : null
        )
      }}
    />
  )
}
