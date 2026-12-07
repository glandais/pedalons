import { useTranslation } from 'react-i18next'
import { Center, Loader, Modal, Text } from '@mantine/core'
import type { RouteRetouchOfferDto, TeamDetailDto } from '@/api/dto'
import { useGetRoute } from '@/api/endpoints/routes/routes'
import type { GeneratedHandoff } from '@/lib/routeGenerator'
import { RouteRetouchModal } from './RouteRetouchModal'

export interface RouteDeriveModalProps {
  opened: boolean
  onClose: () => void
  team: TeamDetailDto
  /** The other group's route; its retouch offer (available, with RESIZE) is already known. */
  routeSlug: string
  offer: RouteRetouchOfferDto
  /** The proposal chosen: the host opens CreateRouteModal with it — a new route, the original stays. */
  onOpen: (handoff: GeneratedHandoff) => void
  /**
   * `derive` (« Dérivé de »): another distance, aimed with the slider, no finish to move.
   * `realign` (« Recaler l'arrivée »): the finish moved to `endPlaceId`, asked at once, no distance
   * tab (docs/LEDGER_*.md WEB-242).
   */
  variant?: 'derive' | 'realign'
  /** The ride's finish (its start for a loop), for `realign`. */
  endPlaceId?: string
  /** « Remplacer le tracé » of the route itself; absent: only a new route. */
  onEdit?: (handoff: GeneratedHandoff) => void
  /** `derive` only: a distance already asked, km (see RouteRetouchModal). */
  initialTargetKm?: number
  /** The other proposal already looked at (see RouteRetouchModal). */
  initialSeed?: number
  /** The hand-off button's label and the sentence under it (the ride sheet creates the route at once). */
  openLabel?: string
  openHelp?: string
  /** See RouteRetouchModal: the proposal and its answer, told just before `onOpen`. */
  onChoose?: React.ComponentProps<typeof RouteRetouchModal>['onChoose']
}

/**
 * The ride form's retouch dialogs, over a route of the ride: « Dérivé de » resizes another group's
 * route into a new route (no « Remplacer le tracé »: the original never changes); « Recaler
 * l'arrivée » moves a route's finish to the ride's. Loads the full route (the dialog reads its
 * track) only while opened.
 */
export function RouteDeriveModal({
  opened,
  onClose,
  team,
  routeSlug,
  offer,
  onOpen,
  variant = 'derive',
  endPlaceId,
  onEdit,
  initialTargetKm,
  initialSeed,
  openLabel,
  openHelp,
  onChoose,
}: RouteDeriveModalProps) {
  const { t } = useTranslation()
  const { data, isError } = useGetRoute(team.slug, routeSlug, { query: { enabled: opened } })
  if (!opened) return null
  if (data) {
    return (
      <RouteRetouchModal
        opened
        onClose={onClose}
        teamSlug={team.slug}
        route={data}
        offer={offer}
        plannerQuota={team.plannerQuota}
        onOpen={onOpen}
        onEdit={onEdit}
        openLabel={openLabel}
        openHelp={openHelp}
        onChoose={onChoose}
        {...(variant === 'realign'
          ? {
              initialMode: 'moveEnd',
              modes: ['moveEnd'],
              initialEndPlaceId: endPlaceId,
              initialSeed,
            }
          : {
              initialMode: 'resize',
              modes: ['resize'],
              distanceInput: 'slider',
              initialTargetKm,
              initialSeed,
            })}
      />
    )
  }
  return (
    <Modal
      closeButtonProps={{ 'aria-label': t('aria.closeDialog') }}
      opened
      onClose={onClose}
      title={isError ? undefined : t('loading')}
    >
      {isError ? (
        <Text c="red">{t('error.loading')}</Text>
      ) : (
        <Center py="xl">
          <Loader />
        </Center>
      )}
    </Modal>
  )
}
