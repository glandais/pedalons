import { useRef, useState } from 'react'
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
  SegmentedControl,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { notifications } from '@mantine/notifications'
import { IconInfoCircle, IconSearchOff } from '@tabler/icons-react'
import {
  ErrorCode,
  RouteGeneratorType,
  type GeneratedRouteDto,
  type IncompatibleRouteDto,
  type Practice,
  type RideDto,
  type TeamDetailDto,
} from '@/api/dto'
import { getGetRideQueryKey, useGetRide, useUpdateRide } from '@/api/endpoints/rides/rides'
import { useCreateRoute, useListRoutes } from '@/api/endpoints/routes/routes'
import { EmptyState } from '@/components/common/EmptyState'
import { Pagination } from '@/components/common/Pagination'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { QueryStateBoundary } from '@/components/common/QueryStateBoundary'
import { SearchInput } from '@/components/common/SearchInput'
import { DistanceFilter, PracticeFilter } from '@/components/ride/sheet/RouteFilters'
import { SheetRouteRow } from '@/components/ride/sheet/SheetRouteRow'
import {
  plannerSaveCost,
  SHEET_LIST_SIZE,
  sheetRoutesParams,
  type SaveCost,
  type SheetSort,
} from '@/components/ride/sheet/sheetRoutes'
import { useDistanceChoice } from '@/components/ride/sheet/useDistanceChoice'
import { usePlannerQuotaRefusal } from '@/components/planner/usePlannerQuotaRefusal'
import { useRouteGeneratorCatalog } from '@/components/routeGenerator/useRouteGeneratorCatalog'
import { useVisibilityAlignment } from '@/components/visibility/useVisibilityAlignment'
import { paths } from '@/config/paths'
import { useRendezvousFormat } from '@/hooks/useRendezvousFormat'
import { useMediaMatch } from '@/hooks/useResponsive'
import { apiErrorCode } from '@/lib/apiError'
import type { TranslationKey } from '@/lib/i18nUtils'
import { LIST_QUERY, LIST_REQUEST } from '@/lib/listQuery'
import { invalidatePlannerQuota } from '@/lib/plannerQuota'
import { geoPointOf } from '@/lib/rideRouteGap'
import { invalidateRouteQueries } from '@/lib/routeCacheInvalidation'
import { invalidateTeamPublications } from '@/lib/teamDashboardCache'
import { invalidateRideWeather } from '@/pages/ride/rideDetailData'
import {
  programmeChoiceRefusal,
  programmeRouteRequest,
  proposalDistanceKm,
  proposalRouteRequest,
  proposalType,
  type ProgrammeChoiceRefusal,
} from '@/pages/ridetemplate/programmeRouteChoice'
import { selectIsPlatformAdmin, useAuthStore } from '@/store/authStore'
import { ProgrammeStudyList } from './ProgrammeStudyList'

/** What a group is given: a route of the team, or one just made from a proposal. */
interface ChosenRoute {
  slug: string
  name: string
}

/** The cell a route is chosen for: one group of one ride of the table. */
export interface ProgrammeRouteTarget {
  ride: Pick<RideDto, 'slug' | 'dateTime' | 'timezone'>
  group: { id: string; name: string }
}

interface ProgrammeRoutePanelProps {
  team: TeamDetailDto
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
 * (`RouteChoicePanel`), which needs the sheet's form; drawing or importing a route stays in the
 * sheet. Lot 3 (plan §8): beside the team's routes, the proposals « à étudier », the loops the
 * generator prepared during the night from the usual start; putting one into the programme creates
 * the route and gives it to the group, marked as made for the ride.
 */
export function ProgrammeRoutePanel({ team, target, onClose, onChosen }: ProgrammeRoutePanelProps) {
  const { t, i18n } = useTranslation()
  const teamSlug = team.slug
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
  const createRoute = useCreateRoute()
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)
  const quotaRefusal = usePlannerQuotaRefusal(teamSlug, team.role === 'ADMIN' || isPlatformAdmin)
  const cost = plannerSaveCost(team.plannerQuota, isPlatformAdmin)
  const saving = update.isPending || createRoute.isPending
  const alignment = useVisibilityAlignment('ride', update.isPending)
  // The visibility question is open over the panel: Escape belongs to it
  const [asking, setAsking] = useState(false)
  const [conflict, setConflict] = useState(false)
  const date = formatDepartureDay(target.ride.dateTime)
  // The routes already made from a proposal here, by loop: a retry after a failed save gives the
  // same route again, never a second one counted in the quota.
  const made = useRef(new Map<string, ChosenRoute>())
  // Taken at the click: `saving` is a render late, and two clicks would make two routes
  const putting = useRef(false)

  /**
   * Gives the route to the group. `created`: it was just made from a proposal, and is marked as
   * made for the ride; when the save fails, it stays in the team's routes, and that is said (F13).
   */
  const give = async (route: ChosenRoute, aligned?: IncompatibleRouteDto[], created = false) => {
    const data = ride.data && programmeRouteRequest(ride.data, target.group.id, route.slug, created)
    if (!data) {
      if (created) unused(route)
      return
    }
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
        if (created) unused(route)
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
          void give(route, routes, created)
        },
        () => {
          setAsking(false)
          if (created) unused(route)
        }
      )
      if (!asked) {
        setAsking(false)
        if (created) unused(route)
        // The save may have gone through, its answer lost: the next try starts from what is stored
        void ride.refetch()
      }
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

  /** The route made from a proposal went to nobody: it is in the team's routes all the same. */
  const unused = (route: ChosenRoute) => {
    notifications.show({
      message: t('rideProgram.study.createdUnused', { name: route.name }),
      color: 'orange',
    })
  }

  /**
   * « Mettre au programme » (plan §8, F11): the proposal becomes a route of the team (counted in
   * the planner quota), then the group's route, at the version read. Two calls, as in the sheet.
   */
  const put = async (proposal: GeneratedRouteDto, type: RouteGeneratorType) => {
    if (putting.current || saving) return
    putting.current = true
    try {
      const route = await routeOf(proposal, type)
      if (route) await give(route, undefined, true)
    } finally {
      putting.current = false
    }
  }

  /** The team's route of a proposal, made at the first try; undefined when it cannot be. */
  const routeOf = async (proposal: GeneratedRouteDto, type: RouteGeneratorType) => {
    if (!ride.data || programmeChoiceRefusal(ride.data, target.group.id)) return undefined
    const loop = `${type}:${proposal.polyline}`
    const known = made.current.get(loop)
    if (known) return known
    const request = proposalRouteRequest({
      ride: ride.data,
      groupId: target.group.id,
      team,
      route: proposal,
      type,
      dateLabel: date,
      language: i18n.language,
      t,
    })
    let answer
    try {
      answer = await createRoute.mutateAsync({ teamSlug, data: { route: request } })
    } catch (error) {
      // PLANNER_QUOTA_REACHED has no toast: the dialog says it; any other error was announced
      quotaRefusal.offer(error)
      return undefined
    }
    invalidateRouteQueries(queryClient, teamSlug)
    invalidatePlannerQuota(queryClient, teamSlug)
    const route: ChosenRoute = { slug: answer.slug, name: answer.name }
    made.current.set(loop, route)
    return route
  }

  return (
    <>
      <Drawer
        closeButtonProps={{ 'aria-label': t('aria.closeDialog') }}
        opened
        // Not while saving: a refusal would have nowhere to be said
        onClose={() => {
          if (!saving) onClose()
        }}
        closeOnEscape={!asking && !quotaRefusal.opened}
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
              team={team}
              ride={ride.data}
              groupId={target.group.id}
              conflict={conflict}
              busy={ride.isFetching || saving}
              cost={cost}
              quotaSpent={cost.kind === 'spent'}
              onUse={(route) => void give(route)}
              onPut={(proposal, type) => void put(proposal, type)}
            />
          )}
        </QueryStateBoundary>
      </Drawer>
      {alignment.dialog}
      {quotaRefusal.modal}
    </>
  )
}

/** The panel's body once the ride is read: its start and the group's practice preset the list. */
function RouteChoice({
  team,
  ride,
  groupId,
  conflict,
  busy,
  cost,
  quotaSpent,
  onUse,
  onPut,
}: {
  team: TeamDetailDto
  ride: RideDto
  groupId: string
  /** The last choice was refused: the ride had changed, and has been read again since. */
  conflict: boolean
  busy: boolean
  cost: SaveCost
  quotaSpent: boolean
  onUse: (route: ChosenRoute) => void
  onPut: (proposal: GeneratedRouteDto, type: RouteGeneratorType) => void
}) {
  const { t } = useTranslation()
  const teamSlug = team.slug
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

  // The proposals « à étudier » (plan §8): the night's loops from the usual start, for the type and
  // distance filtered on. No section while there is nothing to study (F7, F8, F10): no start, a
  // start elsewhere, MTB only, the catalog off, empty or failing, the quota spent.
  const type = proposalType(practices)
  const [targetM] = useDebouncedValue(wanted.targetM, 300)
  const studyable = !!start && !refusal && !quotaSpent
  const catalog = useRouteGeneratorCatalog(team, {
    type: type ?? RouteGeneratorType.ROAD,
    distanceKm: proposalDistanceKm(targetM),
    start,
    enabled: !!type && studyable,
    keepPrevious: true,
  })
  const [view, setView] = useState<'team' | 'study'>('team')
  // Once there, filters that leave no loop say so rather than showing the team's routes instead
  const studying = view === 'study' && studyable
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

      {(catalog || studying) && (
        <SegmentedControl
          fullWidth
          data-testid="programme-route-view"
          value={studying ? 'study' : 'team'}
          onChange={(value) => setView(value as 'team' | 'study')}
          data={[
            { value: 'team', label: t('rideProgram.study.viewTeam') },
            { value: 'study', label: t('rideProgram.study.viewStudy') },
          ]}
        />
      )}

      <Stack gap="xs" component="section" aria-label={t('rides.sheet.panel.distance')}>
        <Title order={3} size="h5">
          {t('rides.sheet.panel.distance')}
        </Title>
        <DistanceFilter wanted={wanted} onChange={() => setPage(0)} />
      </Stack>

      {studying ? (
        <Stack gap="xs" component="section" aria-label={t('rideProgram.study.viewStudy')}>
          <PracticeFilter
            value={practices}
            onChange={(value) => {
              setPractices(value)
              setPage(0)
            }}
          />
          {catalog && type ? (
            <ProgrammeStudyList
              catalog={catalog}
              type={type}
              start={start}
              cost={cost}
              // The loops on screen are the previous filters' while the new ones load
              disabled={busy || catalog.stale === true}
              onPut={(proposal) => onPut(proposal, type)}
            />
          ) : (
            <Text size="sm" c="dimmed" role="status" data-testid="programme-study-none">
              {t('rideProgram.study.none')}
            </Text>
          )}
        </Stack>
      ) : (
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
      )}
    </Stack>
  )
}
