import { useLocation, useParams } from 'react-router-dom'
import { useOwnedAddress } from '@/hooks/useOwnedAddress'
import { CreateRidePage } from './CreateRidePage'
import { EditRidePage } from './EditRidePage'

/**
 * The one component both ride-form routes render — « Créer une sortie » and « Modifier la sortie ».
 *
 * The creation page keeps being rendered — at the same place of the tree, so the sheet is not
 * remounted — for as long as the address is that of the draft it created or renamed
 * (`useOwnedAddress`, docs/LEDGER_*.md WEB-266). Any other address is the edit page's.
 */
export function RideFormPage() {
  const { rideSlug } = useParams<{ rideSlug?: string }>()
  const location = useLocation()
  const { owned, onOwnAddress, onAddress } = useOwnedAddress(rideSlug)

  if (rideSlug && !onOwnAddress) return <EditRidePage />
  return (
    <CreateRidePage
      // While the router still shows the old address, that one is the draft's too
      ownedSlug={rideSlug && rideSlug === owned?.previousSlug ? rideSlug : owned?.slug}
      editorKey={rideSlug && owned ? owned.key : location.key}
      onAddress={onAddress}
    />
  )
}
