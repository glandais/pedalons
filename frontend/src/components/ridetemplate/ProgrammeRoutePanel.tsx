import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  Anchor,
  Button,
  Center,
  Drawer,
  Loader,
  NativeSelect,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { notifications } from '@mantine/notifications'
import { IconInfoCircle, IconSearchOff } from '@tabler/icons-react'
import {
  ErrorCode,
  type IncompatibleRouteDto,
  type Practice,
  type RideDto,
  type RouteDto,
} from '@/api/dto'
import { getGetRideQueryKey, useGetRide, useUpdateRide } from '@/api/endpoints/rides/rides'
import { useListRoutes } from '@/api/endpoints/routes/routes'
import { EmptyState } from '@/components/common/EmptyState'
import { Pagination } from '@/components/common/Pagination'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { QueryStateBoundary } from '@/components/common/QueryStateBoundary'
import { SearchInput } from '@/components/common/SearchInput'
import { DistanceFilter, PracticeFilter } from '@/components/ride/sheet/RouteFilters'
import { SheetRouteRow } from '@/components/ride/sheet/SheetRouteRow'
import {
  SHEET_LIST_SIZE,
  sheetRoutesParams,
  type SheetSort,
} from '@/components/ride/sheet/sheetRoutes'
import { useDistanceChoice } from '@/components/ride/sheet/useDistanceChoice'
import { useVisibilityAlignment } from '@/components/visibility/useVisibilityAlignment'
import { paths } from '@/config/paths'
import { useRendezvousFormat } from '@/hooks/useRendezvousFormat'
import { useMediaMatch } from '@/hooks/useResponsive'
import { apiErrorCode } from '@/lib/apiError'
import type { TranslationKey } from '@/lib/i18nUtils'
import { LIST_QUERY, LIST_REQUEST } from '@/lib/listQuery'
import { geoPointOf } from '@/lib/rideRouteGap'
import { invalidateRouteQueries } from '@/lib/routeCacheInvalidation'
import { invalidateTeamPublications } from '@/lib/teamDashboardCache'
import { invalidateRideWeather } from '@/pages/ride/rideDetailData'
import {
  programmeChoiceRefusal,
  programmeRouteRequest,
  type ProgrammeChoiceRefusal,
} from '@/pages/ridetemplate/programmeRouteChoice'

/** The cell a route is chosen for: one group of one ride of the table. */
export interface ProgrammeRouteTarget {
  ride: Pick<RideDto, 'slug' | 'dateTime' | 'timezone'>
  group: { id: string; name: string }
}

interface ProgrammeRoutePanelProps {
  teamSlug: string
  target: ProgrammeRouteTarget
  /** Closed without a choice. */
  onClose: () => void
  /** The route is saved on the group: the panel is to close, the table is being read again. */
  onChosen: () => void
}

const REFUSALS: Record<ProgrammeChoiceRefusal, TranslationKey> = {
  notDraft: 'rideProgram.panel.refused.notDraft',
  notEditable: 'rideProgram.panel.refused.notEditable',
  groupGone: 'rideProgram.panel.refused.groupGone',
  hasRoute: 'rideProgram.panel.refused.hasRoute',
}

/**
 * « Choisir un parcours » from a cell of the programme (docs/LEDGER_*.md WEB-254, plan
 * docs/plans/2026-12-15-programme-de-sorties.md §7): the team's routes leaving near the ride's
 * start, those ridden the longest ago first, beside the table. Choosing one saves it on that one
 * group of the draft and closes. Built from the pieces of the ride sheet's panel
 * (`RouteChoicePanel`), which needs the sheet's form; making a route stays in the sheet.
 */
export function ProgrammeRoutePanel({
  teamSlug,
  target,
  onClose,
  onChosen,
}: ProgrammeRoutePanelProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const isMobile = useMediaMatch('(max-width: 48em)')
  const { formatDepartureDay } = useRendezvousFormat(target.ride.timezone)
  const { slug: rideSlug } = target.ride

  // Read again at each opening: the save rewrites the whole ride from this answer, at its version
  const ride = useGetRide(teamSlug, rideSlug, {
    query: { refetchOnMount: 'always' },
    request: LIST_REQUEST,
  })
  const update = useUpdateRide()
  const alignment = useVisibilityAlignment('ride', update.isPending)
  // The visibility question is open over the panel: Escape belongs to it
  const [asking, setAsking] = useState(false)
  const [conflict, setConflict] = useState(false)
  const date = formatDepartureDay(target.ride.dateTime)

  const use = async (route: RouteDto, aligned?: IncompatibleRouteDto[]) => {
    const data = ride.data && programmeRouteRequest(ride.data, target.group.id, route.slug)
    if (!data) return
    setConflict(false)
    try {
      await update.mutateAsync({
        teamSlug,
        rideSlug,
        data: { ...data, alignVisibility: aligned ? true : undefined },
      })
    } catch (error) {
      if (apiErrorCode(error) === ErrorCode.RIDE_VERSION_CONFLICT) {
        setConflict(true)
        void ride.refetch()
        invalidateTeamPublications(queryClient, teamSlug)
        return
      }
      // Before the offer: a refusal with no list to ask about calls the dismissal at once
      setAsking(true)
      const asked = alignment.offer(
        error,
        (routes) => {
          setAsking(false)
          void use(route, routes)
        },
        () => setAsking(false)
      )
      if (!asked) setAsking(false)
      return
    }
    onChosen()
    notifications.show({
      message: t('rideProgram.notifications.routeChosen', {
        route: route.name,
        group: target.group.name,
        date,
      }),
      color: 'green',
    })
    void queryClient.invalidateQueries({ queryKey: getGetRideQueryKey(teamSlug, rideSlug) })
    void invalidateRideWeather(queryClient, teamSlug, rideSlug)
    invalidateTeamPublications(queryClient, teamSlug)
    // Its last use is now this ride's; the routes raised with it changed visibility
    invalidateRouteQueries(queryClient, teamSlug, route.slug)
    aligned?.forEach((raised) => invalidateRouteQueries(queryClient, teamSlug, raised.slug))
  }

  return (
    <>
      <Drawer
        closeButtonProps={{ 'aria-label': t('aria.closeDialog') }}
        opened
        // Not while saving: a refusal would have nowhere to be said
        onClose={() => {
          if (!update.isPending) onClose()
        }}
        closeOnEscape={!asking}
        position="right"
        size={isMobile ? '100%' : 620}
        title={t('rideProgram.panel.title', { group: target.group.name, date })}
        data-testid="programme-route-panel"
      >
        <QueryStateBoundary
          isLoading={ride.isLoading}
          isError={ride.isError && !ride.data}
          error={ride.error}
          onRetry={() => void ride.refetch()}
          skeleton={
            <Center py="xl">
              <Loader />
            </Center>
          }
        >
          {ride.data && (
            <RouteChoice
              teamSlug={teamSlug}
              ride={ride.data}
              groupId={target.group.id}
              conflict={conflict}
              busy={ride.isFetching || update.isPending}
              onUse={(route) => void use(route)}
            />
          )}
        </QueryStateBoundary>
      </Drawer>
      {alignment.dialog}
    </>
  )
}

/** The panel's body once the ride is read: its start and the group's practice preset the list. */
function RouteChoice({
  teamSlug,
  ride,
  groupId,
  conflict,
  busy,
  onUse,
}: {
  teamSlug: string
  ride: RideDto
  groupId: string
  /** The last choice was refused: the ride had changed, and has been read again since. */
  conflict: boolean
  busy: boolean
  onUse: (route: RouteDto) => void
}) {
  const { t } = useTranslation()
  const refusal = programmeChoiceRefusal(ride, groupId)
  const start = geoPointOf(ride.startPlace?.geometry)
  // An organizer's page: whoever reads it may sort by last use. No wind: a programme is prepared
  // weeks ahead, the forecast stops at seven days.
  const context = { start, end: geoPointOf(ride.endPlace?.geometry), canSortByLastUsed: true }

  const wanted = useDistanceChoice()
  const [practices, setPractices] = useState<Practice[]>(() => {
    const practice = ride.groups.find((g) => g.id === groupId)?.practice
    return practice ? [practice] : []
  })
  const [sort, setSort] = useState<SheetSort>('reuse')
  const [searchInput, setSearchInput] = useState('')
  const [search] = useDebouncedValue(searchInput.trim(), 300)
  const [page, setPage] = useState(0)
  const list = useListRoutes(
    teamSlug,
    sheetRoutesParams({
      start,
      practices,
      targetM: wanted.targetM,
      sort,
      canSortByLastUsed: true,
      search,
      exceptRideSlug: ride.slug,
      page,
    }),
    { query: LIST_QUERY, request: LIST_REQUEST }
  )
  const routes = list.data?.routes ?? []
  const filtered = practices.length > 0 || wanted.targetM !== undefined || search.length > 0
  const clearFilters = () => {
    setPractices([])
    wanted.clear()
    setSearchInput('')
    setPage(0)
  }

  const openSheet = (
    <Anchor component={PrefetchLink} to={paths.rideEdit(teamSlug, ride.slug)} size="sm">
      {t('rideProgram.table.openSheet')}
    </Anchor>
  )

  return (
    <Stack gap="lg">
      {refusal ? (
        <Alert
          color="orange"
          icon={<IconInfoCircle size={16} />}
          role="alert"
          data-testid="programme-route-refused"
        >
          <Stack gap="xs" align="flex-start">
            <Text size="sm">{t(REFUSALS[refusal])}</Text>
            {openSheet}
          </Stack>
        </Alert>
      ) : (
        conflict && (
          <Alert
            color="orange"
            icon={<IconInfoCircle size={16} />}
            role="alert"
            data-testid="programme-route-conflict"
          >
            {t('rideProgram.panel.conflict')}
          </Alert>
        )
      )}

      <Stack gap="xs" component="section" aria-label={t('rides.sheet.panel.distance')}>
        <Title order={3} size="h5">
          {t('rides.sheet.panel.distance')}
        </Title>
        <DistanceFilter wanted={wanted} onChange={() => setPage(0)} />
      </Stack>

      <Stack gap="xs" component="section" aria-label={t('rides.sheet.panel.listTitle')}>
        <Title order={3} size="h5">
          {t('rides.sheet.panel.listTitle')}
        </Title>
        <SearchInput
          id="programme-route-search"
          fullWidth
          value={searchInput}
          onChange={(value) => {
            setSearchInput(value)
            setPage(0)
          }}
          placeholder={t('rides.sheet.panel.search')}
        />
        <PracticeFilter
          value={practices}
          onChange={(value) => {
            setPractices(value)
            setPage(0)
          }}
        />
        <NativeSelect
          label={t('rides.sheet.panel.sortLabel')}
          data-testid="programme-route-sort"
          value={sort}
          onChange={(event) => {
            setSort(event.currentTarget.value as SheetSort)
            setPage(0)
          }}
          data={[
            { value: 'reuse', label: t('rideProgram.panel.sortLeastRidden') },
            { value: 'recent', label: t('rides.sheet.panel.sortRecent') },
          ]}
        />
        {sort === 'reuse' && (
          <Text size="xs" c="dimmed">
            {t('rideProgram.panel.neverLast')}
          </Text>
        )}
        <Text size="xs" c="dimmed">
          {start ? t('rides.sheet.panel.nearStart') : t('rides.sheet.panel.noStart')}
        </Text>
        <QueryStateBoundary
          isLoading={list.isLoading}
          isError={list.isError}
          error={list.error}
          onRetry={() => void list.refetch()}
          isRefreshing={list.isPlaceholderData}
          skeleton={<Loader size="sm" />}
          isEmpty={routes.length === 0}
          empty={
            filtered ? (
              <EmptyState
                variant="filtered"
                order={4}
                icon={<IconSearchOff size={48} />}
                title={t('rides.sheet.panel.empty')}
                actions={
                  <Button variant="default" mih={44} onClick={clearFilters}>
                    {t('common.clearFilters')}
                  </Button>
                }
              />
            ) : (
              <Stack gap="xs" align="flex-start" data-testid="programme-route-empty">
                <Text size="sm" c="dimmed">
                  {start ? t('rideProgram.panel.emptyHere') : t('rideProgram.panel.emptyTeam')}
                </Text>
                {openSheet}
              </Stack>
            )
          }
        >
          <Stack gap="xs" data-testid="programme-route-list">
            {routes.map((route) => (
              <SheetRouteRow
                key={route.slug}
                route={route}
                context={context}
                current={false}
                onUse={onUse}
                disabled={busy || !!refusal}
                useButtonMih={44}
              />
            ))}
            <Pagination
              variant="compact"
              currentPage={page}
              totalPages={Math.ceil((list.data?.total ?? 0) / SHEET_LIST_SIZE)}
              onPageChange={setPage}
            />
          </Stack>
        </QueryStateBoundary>
      </Stack>
    </Stack>
  )
}
