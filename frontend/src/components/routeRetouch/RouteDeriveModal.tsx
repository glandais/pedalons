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
}

/**
 * « Dérivé de » of the ride form: the retouch dialog over another group's route, to resize it into
 * a new route. No « Remplacer le tracé »: the original never changes. Loads the full route (the
 * dialog reads its track) only while opened.
 */
export function RouteDeriveModal({
  opened,
  onClose,
  team,
  routeSlug,
  offer,
  onOpen,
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
        initialMode="resize"
        plannerQuota={team.plannerQuota}
        onOpen={onOpen}
      />
    )
  }
  return (
    <Modal opened onClose={onClose} title={isError ? undefined : t('loading')}>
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
