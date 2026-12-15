import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  Box,
  Button,
  Group,
  ScrollArea,
  SegmentedControl,
  Select,
  Skeleton,
  Slider,
  Stack,
  Text,
  useMantineTheme,
} from '@mantine/core'
import { IconAlertTriangle, IconInfoCircle, IconRefresh, IconRoute2 } from '@tabler/icons-react'
import { CompassPoint, RouteGeneratorType, RouteGeneratorUnpaved } from '@/api/dto'
import type { GeneratedRouteDto, GeoPoint, TeamDetailDto } from '@/api/dto'
import { EmptyState } from '@/components/common/EmptyState'
import { useMediaMatch } from '@/hooks/useResponsive'
import { HEADER_OFFSET } from '@/hooks/useScrollToListTop'
import { useUnits } from '@/hooks/useUnits'
import {
  generatorErrorMessage,
  isRetryableGeneratorError,
  pointToParam,
  type GeneratorParams,
} from '@/lib/routeGenerator'
import { useFormattedDate } from '@/utils/dateFormat'
import { isPlannerQuotaSpent, teamPlannerQuotaReason } from '@/lib/plannerQuota'
import { selectIsPlatformAdmin, useAuthStore } from '@/store/authStore'
import { useGeneratorPlaces, type GeneratorPlace } from '@/pages/route/routeGeneratorData'
import { GENERATOR_MAX_KM, GENERATOR_MIN_KM } from '@/hooks/filters/routeGeneratorFilters'
import { tRegister, type TranslationKey } from '@/lib/i18nUtils'
import { CatalogRose } from './CatalogRose'
import { CompassPicker } from './CompassPicker'
import { GeneratedRouteCard } from './GeneratedRouteCard'
import { RouteGeneratorMap, type GeneratorClickMode } from './RouteGeneratorMap'
import { teamPoint, useRouteGenerator } from './useRouteGenerator'
import { shownIndex, useRouteGeneratorCatalog } from './useRouteGeneratorCatalog'

/** What the panel changes: the parameters of the request, never the results. */
export type GeneratorParamPatch = Partial<
  Pick<
    GeneratorParams,
    'start' | 'end' | 'bearing' | 'distanceKm' | 'discovery' | 'type' | 'unpaved'
  >
>

export interface RouteGeneratorPanelParams extends GeneratorParams {
  go: boolean
  selected: number
}

/** The names of a ride's start and end places that have no position. */
export interface UnplacedPlaces {
  start?: string
  end?: string
}

interface RouteGeneratorPanelProps {
  team: TeamDetailDto
  params: RouteGeneratorPanelParams
  /** A changed parameter drops the results: the host clears `go`, `seed` and `selected`. */
  onParamsChange: (patch: GeneratorParamPatch) => void
  onGenerate: () => void
  onMoreProposals: () => void
  onSelect: (index: number) => void
  onOpen: (candidate: GeneratedRouteDto, type: RouteGeneratorType) => void
  /** `page`: the map is 70 % of the viewport; `modal`: the panel fills the dialog under its header. */
  layout: 'page' | 'modal'
  /**
   * The host's places without a position (the ride form's). An unplaced end opens on « Ailleurs »
   * with no point, so nothing is generated before an end is chosen: a loop is not what was asked.
   */
  unplaced?: UnplacedPlaces
  /**
   * Show the rose of the usual start, the loops the generator prepared during the night, while there
   * is no result on screen (ledger `WEB-312`). The page only: the modal's starts are a ride's.
   */
  catalog?: boolean
}

const TYPE_LABEL_KEYS: Record<RouteGeneratorType, TranslationKey> = {
  ROAD: tRegister('routes.surfaceType.ROAD'),
  GRAVEL: tRegister('routes.surfaceType.GRAVEL'),
  MTB: tRegister('routes.surfaceType.MTB'),
}

const UNPAVED_LABEL_KEYS: Record<RouteGeneratorUnpaved, TranslationKey> = {
  LOW: tRegister('routeGenerator.unpaved.low'),
  USUAL: tRegister('routeGenerator.unpaved.usual'),
  HIGH: tRegister('routeGenerator.unpaved.high'),
}

const DISCOVERY_STOPS: TranslationKey[] = [
  tRegister('routeGenerator.discovery.stop0'),
  tRegister('routeGenerator.discovery.stop1'),
  tRegister('routeGenerator.discovery.stop2'),
  tRegister('routeGenerator.discovery.stop3'),
  tRegister('routeGenerator.discovery.stop4'),
]

const TEAM_OPTION = 'team'
const MAP_OPTION = 'map'
const placeOption = (place: GeneratorPlace) => `place:${place.id}`

/**
 * The list a start or an end is picked from: the team's location when it has one, then its places
 * with a position, then « Point choisi sur la carte » when the point is none of them. A place is
 * recognised by its point, the only thing the query string keeps: one that stands exactly at the
 * team's location takes its place in the list, or picking it would change nothing one could see
 * (docs/LEDGER_*.md WEB-301).
 */
function pointChoices(
  param: string | undefined,
  teamParam: string | undefined,
  places: GeneratorPlace[]
): {
  value: string | null
  options: { kind: 'team' | 'place' | 'map'; value: string; label?: string }[]
} {
  const options: { kind: 'team' | 'place' | 'map'; value: string; label?: string }[] = []
  const placed = places.find((p) => pointToParam(p.point) === param)
  const teamIsPlace = places.some((p) => pointToParam(p.point) === teamParam)
  if (teamParam && !teamIsPlace) options.push({ kind: 'team', value: TEAM_OPTION })
  for (const place of places)
    options.push({ kind: 'place', value: placeOption(place), label: place.name })
  let value: string | null = null
  if (param !== undefined) {
    if (placed) value = placeOption(placed)
    else value = param === teamParam ? TEAM_OPTION : MAP_OPTION
    if (value === MAP_OPTION) options.push({ kind: 'map', value: MAP_OPTION })
  }
  return { value, options }
}

/**
 * The route generator: controls, proposals and map (ledger `WEB-179`). It owns no parameter: they
 * live in the query string on the page and in a reducer in the editor's modal. The only state here
 * is transient, what a click on the map places and which card is hovered.
 */
export function RouteGeneratorPanel({
  team,
  params,
  onParamsChange,
  onGenerate,
  onMoreProposals,
  onSelect,
  onOpen,
  layout,
  unplaced,
  catalog = false,
}: RouteGeneratorPanelProps) {
  const { t, i18n } = useTranslation()
  const { formatDate } = useFormattedDate()
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)
  const theme = useMantineTheme()
  // Stacked (controls, map, results) on a touch screen or a window too narrow for the 360 px column
  // beside the map: the pointer alone left a narrow desktop window, or a phone reporting a fine
  // pointer, with a squeezed map
  const isCoarse = useMediaMatch('(pointer: coarse)')
  const isNarrow = useMediaMatch(`(max-width: ${theme.breakpoints.md})`)
  const stacked = isCoarse || isNarrow
  const { distance, config, distanceFromDisplay, distanceToDisplay } = useUnits()
  const isImperial = config.distanceUnit === 'mi'

  const [clickMode, setClickMode] = useState<GeneratorClickMode>(null)
  const [hovered, setHovered] = useState<number | null>(null)
  // « Ailleurs » without a point yet is a state of its own: nothing is written until the click
  const [endElsewhere, setEndElsewhere] = useState(params.end !== undefined || !!unplaced?.end)
  useEffect(() => {
    if (params.end !== undefined) setEndElsewhere(true)
  }, [params.end])
  // The distance follows the drag locally; the host is told when it is released (one history entry)
  const [distanceDraft, setDistanceDraft] = useState<number | null>(null)

  const generator = useRouteGenerator(team, { ...params, endPending: endElsewhere && !params.end })
  const quotaSpent = isPlannerQuotaSpent(team.plannerQuota, isPlatformAdmin)
  const teamStart = teamPoint(team)
  const teamHasLocation = !!teamStart
  const teamParam = teamStart ? pointToParam(teamStart) : undefined
  const { startPlaces, endPlaces } = useGeneratorPlaces(team.slug)
  // No start in the query string is the team's location, when it has one
  const startChoices = pointChoices(params.start ?? teamParam, teamParam, startPlaces)
  const endChoices = pointChoices(params.end, teamParam, endPlaces)
  const hasStartList = startChoices.options.length > 0
  const hasEndList = teamHasLocation || endPlaces.length > 0
  const generated = generator.data?.candidates ?? []

  // The night's loops: a loop from the usual start, of a type the catalog prepares (MTB has none),
  // with a quota left (the endpoint refuses otherwise), and only while nothing generated is on screen
  const typeKnown = params.type !== undefined || !generator.typePending
  const rose = useRouteGeneratorCatalog(team, {
    type: generator.type,
    distanceKm: params.distanceKm,
    start: generator.start,
    enabled:
      catalog &&
      !endElsewhere &&
      !params.end &&
      typeKnown &&
      generator.type !== RouteGeneratorType.MTB &&
      !quotaSpent,
  })
  const showRose =
    rose !== null && generated.length === 0 && !generator.isFetching && !generator.error
  const roseIndex = showRose ? shownIndex(rose.routes, params.bearing) : 0
  const roseRoutes = showRose ? rose.routes : null
  // Stable while the rose stays: a new array would frame the map again on every render
  const roseLines = useMemo(() => roseRoutes?.map((entry) => entry.route), [roseRoutes])
  const candidates = roseLines ?? generated
  const selected = showRose
    ? roseIndex
    : Math.min(params.selected, Math.max(0, candidates.length - 1))
  // A line of the rose chosen on the map is its bearing; a proposal is chosen by its index
  const selectLine = (index: number) => {
    if (showRose) onParamsChange({ bearing: rose.routes[index].bearing })
    else onSelect(index)
  }
  const distanceText = distance(params.distanceKm * 1000)

  const pick = (mode: 'start' | 'end', point: GeoPoint) => {
    setClickMode(null)
    onParamsChange(mode === 'start' ? { start: pointToParam(point) } : { end: pointToParam(point) })
  }

  // Slider in the reader's unit; the request is in km, within the backend's bounds. Past them the
  // query string falls back on its default (the thumb jumped back to 50 km) and the modal got a 400.
  const sliderMin = isImperial ? 5 : GENERATOR_MIN_KM
  const sliderMax = isImperial ? 120 : GENERATOR_MAX_KM
  const shownDistance = Math.round(distanceToDisplay(params.distanceKm * 1000) ?? sliderMin)
  const sliderValue = distanceDraft ?? Math.min(sliderMax, Math.max(sliderMin, shownDistance))
  const draftText = distance(kmOf(sliderValue) * 1000)
  function kmOf(display: number): number {
    const km = Math.round((distanceFromDisplay(display) ?? 0) / 1000)
    return Math.min(GENERATOR_MAX_KM, Math.max(GENERATOR_MIN_KM, km))
  }

  const blockerText =
    generator.blocker === 'noStart'
      ? hasStartList
        ? t('routeGenerator.start.missingList')
        : t('routeGenerator.start.missing')
      : generator.blocker === 'noEnd'
        ? hasEndList
          ? t('routeGenerator.end.missingList')
          : t('routeGenerator.end.missing')
        : null

  const choiceData = (choices: ReturnType<typeof pointChoices>) =>
    choices.options.map((option) => ({
      value: option.value,
      label:
        option.kind === 'team'
          ? t('routeGenerator.start.team')
          : option.kind === 'map'
            ? t('routeGenerator.start.picked')
            : option.label!,
    }))

  const onChoice = (mode: 'start' | 'end', value: string | null) => {
    if (!value || value === MAP_OPTION) return
    setClickMode(null)
    const places = mode === 'start' ? startPlaces : endPlaces
    const place = places.find((p) => placeOption(p) === value)
    const param = value === TEAM_OPTION ? teamParam : place && pointToParam(place.point)
    if (!param) return
    // The team's location as a start is no start at all: the query string stays tied to the team
    if (mode === 'start') onParamsChange({ start: value === TEAM_OPTION ? undefined : param })
    else onParamsChange({ end: param })
  }

  // Stacked, the map and the proposals are below the form: without this, « Générer » pressed at the
  // bottom of a phone's screen changed nothing one could see (docs/LEDGER_*.md WEB-250)
  const mapBoxRef = useRef<HTMLDivElement>(null)
  const generate = () => {
    onGenerate()
    if (!stacked) return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    mapBoxRef.current?.scrollIntoView?.({
      block: 'start',
      behavior: reduced ? 'auto' : 'smooth',
    })
  }

  const controls = (
    <Stack gap="md">
      {/* Départ */}
      <Stack gap={4}>
        <Text size="sm" fw={500}>
          {t('routeGenerator.start.label')}
        </Text>
        {unplaced?.start && !params.start && (
          <Alert color="yellow" variant="light" icon={<IconAlertTriangle />}>
            {t('routeGenerator.start.unplaced', { name: unplaced.start })}
          </Alert>
        )}
        {hasStartList ? (
          <Select
            size="sm"
            data={choiceData(startChoices)}
            value={startChoices.value}
            onChange={(value) => onChoice('start', value)}
            placeholder={t('routeGenerator.start.placeholder')}
            allowDeselect={false}
            searchable
            nothingFoundMessage={t('routeGenerator.place.nothingFound')}
            aria-label={t('routeGenerator.start.label')}
          />
        ) : params.start ? (
          <Text size="sm">{t('routeGenerator.start.picked')}</Text>
        ) : (
          <Alert color="blue" variant="light" icon={<IconInfoCircle />}>
            {t('routeGenerator.start.noLocation')}
          </Alert>
        )}
        <Group gap="xs">
          <Button variant="subtle" size="compact-sm" onClick={() => setClickMode('start')}>
            {t('routeGenerator.start.pick')}
          </Button>
        </Group>
      </Stack>

      {/* Arrivée */}
      <Stack gap={4}>
        <Text size="sm" fw={500}>
          {t('routeGenerator.end.label')}
        </Text>
        <SegmentedControl
          size="xs"
          value={endElsewhere ? 'elsewhere' : 'loop'}
          onChange={(value) => {
            if (value === 'loop') {
              setEndElsewhere(false)
              setClickMode(null)
              if (params.end) onParamsChange({ end: undefined })
            } else {
              setEndElsewhere(true)
              // With a list to pick from, the map waits for « Choisir sur la carte »
              if (!params.end && !hasEndList) setClickMode('end')
            }
          }}
          data={[
            { value: 'loop', label: t('routeGenerator.end.loop') },
            { value: 'elsewhere', label: t('routeGenerator.end.elsewhere') },
          ]}
          aria-label={t('routeGenerator.end.label')}
        />
        {unplaced?.end && endElsewhere && !params.end && (
          <Alert color="yellow" variant="light" icon={<IconAlertTriangle />}>
            {t('routeGenerator.end.unplaced', { name: unplaced.end })}
          </Alert>
        )}
        {endElsewhere && hasEndList && (
          <>
            <Select
              size="sm"
              data={choiceData(endChoices)}
              value={endChoices.value}
              onChange={(value) => onChoice('end', value)}
              placeholder={t('routeGenerator.end.placeholder')}
              allowDeselect={false}
              searchable
              nothingFoundMessage={t('routeGenerator.place.nothingFound')}
              aria-label={t('routeGenerator.end.choice')}
            />
            <Group gap="xs">
              <Button variant="subtle" size="compact-sm" onClick={() => setClickMode('end')}>
                {t('routeGenerator.start.pick')}
              </Button>
            </Group>
          </>
        )}
        {/* An end opened on « Ailleurs » (an unplaced ride end) has had no click armed */}
        {endElsewhere && !params.end && !hasEndList && clickMode !== 'end' && (
          <Group gap="xs">
            <Button variant="subtle" size="compact-sm" onClick={() => setClickMode('end')}>
              {t('routeGenerator.start.pick')}
            </Button>
          </Group>
        )}
        {params.end && !hasEndList && (
          <Group gap="xs">
            <Text size="sm">{t('routeGenerator.start.picked')}</Text>
            <Button variant="subtle" size="compact-sm" onClick={() => setClickMode('end')}>
              {t('routeGenerator.end.move')}
            </Button>
          </Group>
        )}
      </Stack>

      {/* Direction */}
      <Stack gap={4}>
        <Text size="sm" fw={500}>
          {t('routeGenerator.bearing.label')}
        </Text>
        <CompassPicker
          value={params.bearing}
          onChange={(bearing) => onParamsChange({ bearing: bearing as CompassPoint | undefined })}
          far={generator.far}
        />
      </Stack>

      {/* Distance */}
      <Stack gap={4}>
        <Group justify="space-between">
          <Text size="sm" fw={500}>
            {t('routeGenerator.distance.label')}
          </Text>
          <Text size="sm">{draftText}</Text>
        </Group>
        <Slider
          min={sliderMin}
          max={sliderMax}
          step={5}
          largeStep={20}
          value={sliderValue}
          label={null}
          onChange={setDistanceDraft}
          onChangeEnd={(value) => {
            setDistanceDraft(null)
            const km = kmOf(value)
            if (km !== params.distanceKm) onParamsChange({ distanceKm: km })
          }}
          thumbLabel={t('routeGenerator.distance.label')}
          thumbValueText={() => draftText}
        />
      </Stack>

      {/* From the team's roads to discovery */}
      <Stack gap={4}>
        <Text size="sm" fw={500}>
          {t('routeGenerator.discovery.label')}
        </Text>
        <Slider
          min={0}
          max={1}
          step={0.25}
          largeStep={0.5}
          marks={[{ value: 0 }, { value: 0.25 }, { value: 0.5 }, { value: 0.75 }, { value: 1 }]}
          label={null}
          value={params.discovery}
          onChange={(discovery) => onParamsChange({ discovery })}
          thumbLabel={t('routeGenerator.discovery.label')}
          thumbValueText={(value) => t(DISCOVERY_STOPS[Math.round(value * 4)])}
        />
        <Group justify="space-between" mt={8}>
          <Text size="xs" c="dimmed">
            {t('routeGenerator.discovery.low')}
          </Text>
          <Text size="xs" c="dimmed">
            {t('routeGenerator.discovery.high')}
          </Text>
        </Group>
      </Stack>

      {/* Type */}
      <Stack gap={4}>
        <Text size="sm" fw={500}>
          {t('routeGenerator.type.label')}
        </Text>
        {generator.typePending && params.type === undefined ? (
          <Skeleton h={30} />
        ) : (
          <SegmentedControl
            size="xs"
            value={generator.type}
            onChange={(value) => {
              const next = value as RouteGeneratorType
              // The dominant type is the default: it is not written
              onParamsChange({ type: next === generator.dominantType ? undefined : next })
            }}
            data={Object.values(RouteGeneratorType).map((type) => ({
              value: type,
              label: t(TYPE_LABEL_KEYS[type]),
            }))}
            aria-label={t('routeGenerator.type.label')}
          />
        )}
      </Stack>

      {/* The share of paths: only off the road */}
      {generator.type !== RouteGeneratorType.ROAD && (
        <Stack gap={4}>
          <Text size="sm" fw={500}>
            {t('routeGenerator.unpaved.label')}
          </Text>
          <SegmentedControl
            size="xs"
            value={params.unpaved ?? RouteGeneratorUnpaved.USUAL}
            onChange={(value) => {
              const next = value as RouteGeneratorUnpaved
              // The usual share is the default: it is not written
              onParamsChange({ unpaved: next === RouteGeneratorUnpaved.USUAL ? undefined : next })
            }}
            data={Object.values(RouteGeneratorUnpaved).map((level) => ({
              value: level,
              label: t(UNPAVED_LABEL_KEYS[level]),
            }))}
            aria-label={t('routeGenerator.unpaved.label')}
          />
        </Stack>
      )}

      <Stack gap={4}>
        <Button
          fullWidth
          onClick={generate}
          disabled={!generator.canGenerate}
          loading={generator.isFetching && !generator.isPlaceholder}
          loaderProps={{ type: 'dots' }}
        >
          {generator.isFetching && !generator.isPlaceholder
            ? t('routeGenerator.generating')
            : t('routeGenerator.generate')}
        </Button>
        {blockerText && (
          <Text size="xs" c="dimmed">
            {blockerText}
          </Text>
        )}
      </Stack>
    </Stack>
  )

  const openDisabledReason = teamPlannerQuotaReason(
    t,
    i18n.language,
    team.plannerQuota,
    team.name,
    isPlatformAdmin
  )
  const openLabel =
    layout === 'modal' ? t('routeGenerator.card.use') : t('routeGenerator.card.open')

  const results = (
    <Stack gap="sm" data-testid="route-generator-results">
      {generator.error ? (
        <Alert color="red" variant="light" icon={<IconAlertTriangle />}>
          <Stack gap="xs" align="flex-start">
            <Text size="sm">
              {generatorErrorMessage(generator.error, t, {
                distance: distanceText,
                minDistance: distance(GENERATOR_MIN_KM * 1000),
                maxDistance: distance(GENERATOR_MAX_KM * 1000),
              })}
            </Text>
            {isRetryableGeneratorError(generator.error) && (
              <Button size="compact-sm" variant="default" onClick={() => void generator.refetch()}>
                {t('routeGenerator.retry')}
              </Button>
            )}
          </Stack>
        </Alert>
      ) : generated.length > 0 ? (
        <>
          <Box
            style={
              stacked
                ? undefined
                : { display: 'flex', flexDirection: 'column', gap: 'var(--mantine-spacing-sm)' }
            }
          >
            {stacked ? (
              <ScrollArea type="auto" offsetScrollbars scrollFade="x">
                <Group wrap="nowrap" gap="sm" align="stretch">
                  {generated.map((candidate, i) => (
                    <Box key={i} w={260} style={{ display: 'flex' }}>
                      {renderCard(candidate, i)}
                    </Box>
                  ))}
                </Group>
              </ScrollArea>
            ) : (
              generated.map((candidate, i) => <div key={i}>{renderCard(candidate, i)}</div>)
            )}
          </Box>
          <Button
            variant="default"
            leftSection={<IconRefresh size={16} />}
            onClick={onMoreProposals}
            disabled={generator.isFetching}
          >
            {t('routeGenerator.more')}
          </Button>
          {generator.data?.networkPreparedAt && (
            <Text size="sm" c="dimmed">
              {t('routeGenerator.networkPreparedAt', {
                date: formatDate(generator.data.networkPreparedAt),
              })}
            </Text>
          )}
          {generator.data?.partialCoverage && (
            <Alert color="blue" variant="light" icon={<IconInfoCircle />}>
              {t('routeGenerator.partialCoverage')}
            </Alert>
          )}
        </>
      ) : generator.isFetching ? (
        <>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} h={120} data-testid="generated-route-skeleton" />
          ))}
          {generator.slow && (
            <Text size="sm" c="dimmed">
              {t('routeGenerator.slow')}
            </Text>
          )}
        </>
      ) : showRose ? (
        <CatalogRose
          routes={rose.routes}
          band={rose.band}
          preparedAt={rose.preparedAt}
          bearing={params.bearing}
          type={generator.type}
          onBearing={(bearing) => onParamsChange({ bearing })}
          onHover={setHovered}
          onOpen={(route) => onOpen(route, generator.type)}
          openLabel={openLabel}
          openDisabled={quotaSpent}
          openDisabledReason={openDisabledReason}
        />
      ) : (
        <EmptyState
          icon={<IconRoute2 size={48} />}
          title={t('routeGenerator.empty.title')}
          description={t('routeGenerator.empty.text')}
        />
      )}
    </Stack>
  )

  function renderCard(candidate: GeneratedRouteDto, i: number) {
    return (
      <GeneratedRouteCard
        candidate={candidate}
        index={i}
        type={generator.type}
        selected={i === selected}
        onHover={setHovered}
        onSelect={onSelect}
        onOpen={(c) => onOpen(c, generator.type)}
        openLabel={openLabel}
        openDisabled={quotaSpent}
        openDisabledReason={openDisabledReason}
        dimmed={generator.isPlaceholder}
      />
    )
  }

  const mapHeight = layout === 'modal' ? (stacked ? '50dvh' : '100%') : stacked ? '50dvh' : '70dvh'
  const map = (
    <RouteGeneratorMap
      start={generator.start}
      end={generator.end}
      candidates={candidates}
      selected={selected}
      hovered={hovered}
      clickMode={clickMode}
      endElsewhere={endElsewhere}
      onPick={pick}
      onCancelClickMode={() => setClickMode(null)}
      onSelect={selectLine}
      loading={generator.isFetching && generated.length === 0}
      height={mapHeight}
    />
  )

  if (stacked) {
    return (
      <Stack gap="md" p={layout === 'modal' ? 'md' : undefined}>
        {controls}
        <Box
          ref={mapBoxRef}
          style={{
            scrollMarginTop: layout === 'modal' ? 'var(--mantine-spacing-xs)' : HEADER_OFFSET,
          }}
        >
          {map}
        </Box>
        {results}
      </Stack>
    )
  }

  return (
    <Group
      align="flex-start"
      wrap="nowrap"
      gap="md"
      h={layout === 'modal' ? '100%' : undefined}
      p={layout === 'modal' ? 'md' : undefined}
    >
      <Stack
        w={360}
        gap="lg"
        style={{
          flexShrink: 0,
          maxHeight: layout === 'modal' ? '100%' : undefined,
          overflowY: 'auto',
        }}
      >
        {controls}
        {results}
      </Stack>
      <Box style={{ flex: 1, minWidth: 0, height: layout === 'modal' ? '100%' : undefined }}>
        {map}
      </Box>
    </Group>
  )
}
