import { wholeDistanceText } from '@/utils/unitFormat'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { keepPreviousData } from '@tanstack/react-query'
import { useDebouncedValue } from '@mantine/hooks'
import {
  Button,
  Chip,
  Divider,
  Drawer,
  Group,
  Loader,
  NativeSelect,
  NumberInput,
  Stack,
  Switch,
  Text,
  Title,
  UnstyledButton,
} from '@mantine/core'
import { IconFileUpload, IconMap, IconSearchOff, IconSparkles } from '@tabler/icons-react'
import { Practice, WindDirection, type RouteDto } from '@/api/dto'
import { useListRoutes } from '@/api/endpoints/routes/routes'
import { PlannerQuotaMessage } from '@/components/planner/PlannerQuotaModal'
import { useMediaMatch } from '@/hooks/useResponsive'
import { useUnits } from '@/hooks/useUnits'
import { isEndFar } from '@/lib/routeGenerator'
import { windDirectionToCompass } from '@/lib/routePickerContext'
import { EmptyState } from '../../common/EmptyState'
import { Pagination } from '../../common/Pagination'
import { SearchInput } from '../../common/SearchInput'
import { SheetRouteRow } from './SheetRouteRow'
import { SHEET_LIST_SIZE, sheetRoutesParams, type SheetSort } from './sheetRoutes'
import type { PanelRequest, SheetRouteCore } from './useSheetRouteActions'

const MILE_M = 1609.344
const METRIC_CHOICES = [40, 60, 80, 100, 120]
const IMPERIAL_CHOICES = [25, 35, 50, 60, 75]
const PRACTICES = [Practice.ROAD, Practice.GRAVEL, Practice.MTB]
const WIND_SECTORS = Object.values(WindDirection)
const DEFAULT_GENERATOR_KM = 50

interface RouteChoicePanelProps {
  request: PanelRequest
  onClose: () => void
  routes: SheetRouteCore
  /** The generator or the planner is open over the panel: Escape belongs to it. */
  childOpen?: boolean
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack gap="xs" component="section" aria-label={title}>
      <Title order={3} size="h5">
        {title}
      </Title>
      {children}
    </Stack>
  )
}

function NewRouteButton({
  icon,
  title,
  hint,
  disabled,
  onClick,
  testId,
}: {
  icon: ReactNode
  title: string
  hint: string
  disabled?: boolean
  onClick: () => void
  testId: string
}) {
  return (
    <UnstyledButton
      data-testid={testId}
      disabled={disabled}
      onClick={onClick}
      w="100%"
      p="sm"
      style={{
        border: '1px solid var(--mantine-color-default-border)',
        borderRadius: 'var(--mantine-radius-md)',
        opacity: disabled ? 0.5 : 1,
        cursor: disabled ? 'not-allowed' : 'pointer',
      }}
    >
      <Group wrap="nowrap" gap="sm" align="flex-start">
        {icon}
        <Stack gap={2}>
          <Text fw={600} size="sm">
            {title}
          </Text>
          <Text size="xs" c="dimmed">
            {hint}
          </Text>
        </Stack>
      </Group>
    </UnstyledButton>
  )
}

/**
 * « Choisir un parcours »: the one panel for « Un autre parcours », « Changer pour les N groupes »
 * and « Donner un autre parcours à ce groupe » (docs/LEDGER_*.md WEB-250). Ranked by intention: the
 * team's routes, one list filtered by distance, practice, wind and name (docs/LEDGER_*.md WEB-261),
 * limited to those leaving from the ride's start, then making
 * one (the generator, drawing, a GPX file) with its cost in quota said before. It knows the ride's
 * start, finish, day, forecast wind and the groups' practice; nothing here opens a route form.
 */
export function RouteChoicePanel({
  request,
  onClose,
  routes,
  childOpen = false,
}: RouteChoicePanelProps) {
  const { t, i18n } = useTranslation()
  const { distance, distanceFromDisplay, unitSystem, config } = useUnits()
  const isMobile = useMediaMatch('(max-width: 48em)')
  const { target, intent } = request
  const { context, creation } = routes
  const info = routes.targetInfo(target)
  const imperial = config.distanceUnit === 'mi'

  // --- The distance wanted: one choice, « Toutes » by default ---
  const [choice, setChoice] = useState('any')
  const [otherValue, setOtherValue] = useState<string | number>('')
  let targetM: number | undefined
  if (choice === 'other') {
    const meters = otherValue === '' ? undefined : distanceFromDisplay(otherValue)
    targetM = meters !== undefined && Number.isFinite(meters) && meters > 0 ? meters : undefined
  } else if (choice !== 'any') {
    targetM = Number(choice) * (imperial ? MILE_M : 1000)
  }

  // --- The team's routes: one list, filtered; panel-local state (a drawer in a form, not a list page) ---
  const [practices, setPractices] = useState<Practice[]>(() =>
    info.practice ? [info.practice] : []
  )
  // The forecast arrives after the panel may have opened: it preselects until the person chooses
  const [windChoice, setWindChoice] = useState<string | undefined>(undefined)
  const wind = windChoice ?? context.wind ?? ''
  const setWind = (value: string) => setWindChoice(value)
  const [sort, setSort] = useState<SheetSort>(context.canSortByLastUsed ? 'reuse' : 'recent')
  const [searchInput, setSearchInput] = useState('')
  const [search] = useDebouncedValue(searchInput.trim(), 300)
  const [page, setPage] = useState(0)
  const list = useListRoutes(
    context.teamSlug,
    sheetRoutesParams({
      start: context.start,
      practices,
      targetM,
      wind: wind ? (wind as WindDirection) : undefined,
      sort,
      canSortByLastUsed: context.canSortByLastUsed,
      search,
      exceptRideSlug: context.rideSlug,
      page,
    }),
    { query: { placeholderData: keepPreviousData } }
  )
  const listRoutes = list.data?.routes ?? []
  const filtered = practices.length > 0 || wind !== '' || targetM !== undefined || search.length > 0
  const clearFilters = () => {
    setPractices([])
    setWind('')
    setChoice('any')
    setOtherValue('')
    setSearchInput('')
    setPage(0)
  }

  // --- The generator ---
  const generatorKm =
    targetM !== undefined ? targetM / 1000 : (context.longestKm ?? DEFAULT_GENERATOR_KM)
  const endFar = isEndFar(context.weatherPoint, context.end, generatorKm)
  const canFaceWind = !!context.wind && !endFar
  const [faceWind, setFaceWind] = useState(true)
  const windName = context.wind ? t(`routes.list.filters.windDirection.${context.wind}`) : ''

  const use = (slug: string) => {
    routes.setTargetRoute(target, slug)
    onClose()
  }
  const useRoute = (route: RouteDto) => use(route.slug)

  // An import is asked from the panel and ends elsewhere (the file dialog): the panel goes with it
  const pending = creation.pending !== null
  // A creation already under way when the panel opened is not the panel's: it does not close it
  const wasPending = useRef(false)
  const pendingAtOpen = useRef(pending)
  useEffect(() => {
    if (wasPending.current && !pending && !pendingAtOpen.current) onClose()
    if (!pending) pendingAtOpen.current = false
    wasPending.current = pending
  }, [pending, onClose])

  const sameAs = intent === 'add' ? [] : routes.sameAsFor(target)
  const cost = creation.cost
  const spent = cost.kind === 'spent'
  const quota = routes.team.plannerQuota
  const loopLike = !context.end

  const contextLine = [
    context.startName
      ? context.end || context.endName
        ? t('rides.sheet.panel.fromTo', {
            start: context.startName,
            end: context.endName ?? context.startName,
          })
        : t('rides.sheet.panel.loop', { start: context.startName })
      : undefined,
    context.dateLabel || undefined,
    context.wind && context.windSpeedText
      ? t('rides.sheet.panel.wind', { direction: windName, speed: context.windSpeedText })
      : undefined,
  ]
    .filter(Boolean)
    .join(' · ')

  const choices = imperial ? IMPERIAL_CHOICES : METRIC_CHOICES

  return (
    <Drawer
      closeButtonProps={{ 'aria-label': t('aria.closeDialog') }}
      opened
      onClose={onClose}
      position="right"
      size={isMobile ? '100%' : 620}
      zIndex={200}
      closeOnEscape={!childOpen}
      title={t('rides.sheet.panel.title', { name: info.subject })}
      data-testid="sheet-route-panel"
    >
      <Stack gap="lg">
        {contextLine && (
          <Text size="sm" c="dimmed" data-testid="sheet-panel-context">
            {contextLine}
          </Text>
        )}
        <Section title={t('rides.sheet.panel.distance')}>
          <Chip.Group
            multiple={false}
            value={choice}
            onChange={(v) => {
              setChoice(v)
              setPage(0)
            }}
          >
            <Group gap="xs" role="group" aria-label={t('rides.sheet.panel.distance')}>
              <Chip value="any" data-testid="sheet-panel-distance-any">
                {t('rides.sheet.panel.distanceAny')}
              </Chip>
              {choices.map((n) => (
                <Chip key={n} value={String(n)} data-testid={`sheet-panel-distance-${n}`}>
                  {wholeDistanceText(n * (imperial ? MILE_M : 1000), unitSystem, i18n.language)}
                </Chip>
              ))}
              <Chip value="other" data-testid="sheet-panel-distance-other">
                {t('rides.sheet.panel.distanceOther')}
              </Chip>
            </Group>
          </Chip.Group>
          {choice === 'other' && (
            <NumberInput
              aria-label={t('rides.sheet.panel.distance')}
              value={otherValue}
              onChange={(v) => {
                setOtherValue(v)
                setPage(0)
              }}
              min={1}
              decimalScale={1}
              rightSection={<Text size="sm">{imperial ? 'mi' : 'km'}</Text>}
              rightSectionWidth={36}
              w={160}
              data-testid="sheet-panel-distance-input"
            />
          )}
        </Section>

        {sameAs.length > 0 && (
          <Section title={t('rides.sheet.panel.sameAs')}>
            {sameAs.map((source) => (
              <Button
                key={source.key}
                variant="default"
                fullWidth
                justify="flex-start"
                // A long group name wraps instead of being cut at the edge (WEB-260)
                h="auto"
                mih={36}
                py={6}
                styles={{ label: { whiteSpace: 'normal', textAlign: 'start', lineHeight: 1.3 } }}
                disabled={routes.busy}
                data-testid={`sheet-panel-same-${source.key}`}
                onClick={() => use(source.routeSlug)}
              >
                {source.distanceM != null
                  ? t('rides.sheet.answer.sameAs', {
                      name: source.label,
                      distance: distance(source.distanceM),
                    })
                  : t('rides.sheet.answer.sameAsNoDistance', { name: source.label })}
              </Button>
            ))}
          </Section>
        )}

        <Section title={t('rides.sheet.panel.listTitle')}>
          <SearchInput
            id="sheet-panel-search"
            fullWidth
            value={searchInput}
            onChange={(value) => {
              setSearchInput(value)
              setPage(0)
            }}
            placeholder={t('rides.sheet.panel.search')}
          />
          <Chip.Group
            multiple
            value={practices}
            onChange={(v) => {
              setPractices(v as Practice[])
              setPage(0)
            }}
          >
            <Text size="sm" fw={500} id="sheet-panel-practice-label">
              {t('rides.sheet.panel.practice')}
            </Text>
            <Group gap="xs" role="group" aria-labelledby="sheet-panel-practice-label">
              {PRACTICES.map((p) => (
                <Chip key={p} value={p} data-testid={`sheet-panel-practice-${p}`}>
                  {t(`practice.${p}`)}
                </Chip>
              ))}
            </Group>
          </Chip.Group>
          <Group gap="sm" grow align="flex-end">
            <NativeSelect
              label={t('rides.sheet.panel.windLabel')}
              data-testid="sheet-panel-wind"
              value={wind}
              onChange={(event) => {
                setWind(event.currentTarget.value)
                setPage(0)
              }}
              data={[
                { value: '', label: t('rides.sheet.panel.windAll') },
                ...WIND_SECTORS.map((w) => {
                  const name = t(`routes.list.filters.windDirection.${w}`)
                  return {
                    value: w,
                    label:
                      w === context.wind ? t('rides.sheet.panel.windForecast', { name }) : name,
                  }
                }),
              ]}
            />
            <NativeSelect
              label={t('rides.sheet.panel.sortLabel')}
              data-testid="sheet-panel-sort"
              value={sort}
              onChange={(event) => {
                setSort(event.currentTarget.value as SheetSort)
                setPage(0)
              }}
              data={[
                ...(context.canSortByLastUsed
                  ? [{ value: 'reuse', label: t('rides.sheet.panel.sortReuse') }]
                  : []),
                { value: 'recent', label: t('rides.sheet.panel.sortRecent') },
              ]}
            />
          </Group>
          {context.start ? (
            <Text size="xs" c="dimmed" data-testid="sheet-panel-near-start">
              {t('rides.sheet.panel.nearStart')}
            </Text>
          ) : (
            <Text size="xs" c="dimmed" data-testid="sheet-panel-no-start">
              {t('rides.sheet.panel.noStart')}
            </Text>
          )}
          {list.isPending ? (
            <Loader size="sm" />
          ) : listRoutes.length === 0 ? (
            <div data-testid="sheet-panel-empty">
              {filtered ? (
                <EmptyState
                  variant="filtered"
                  order={4}
                  icon={<IconSearchOff size={48} />}
                  title={t('rides.sheet.panel.empty')}
                  actions={
                    <Button
                      variant="default"
                      data-testid="sheet-panel-clear"
                      onClick={clearFilters}
                    >
                      {t('common.clearFilters')}
                    </Button>
                  }
                />
              ) : (
                <Text size="sm" c="dimmed" data-testid="sheet-panel-empty-unfiltered">
                  {context.start
                    ? t('rides.sheet.panel.emptyHere')
                    : t('rides.sheet.panel.emptyTeam')}
                </Text>
              )}
            </div>
          ) : (
            <Stack
              gap="xs"
              data-testid="sheet-panel-list"
              aria-busy={list.isPlaceholderData}
              style={{ opacity: list.isPlaceholderData ? 0.5 : 1 }}
            >
              {listRoutes.map((route) => (
                <SheetRouteRow
                  key={route.slug}
                  route={route}
                  context={context}
                  current={route.slug === info.routeSlug}
                  onUse={useRoute}
                  disabled={routes.busy}
                />
              ))}
              <Pagination
                variant="compact"
                currentPage={page}
                totalPages={Math.ceil((list.data?.total ?? 0) / SHEET_LIST_SIZE)}
                onPageChange={setPage}
              />
            </Stack>
          )}
        </Section>

        <Divider />

        <Section title={t('rides.sheet.panel.newTitle')}>
          <NewRouteButton
            testId="sheet-panel-generate"
            icon={<IconSparkles size={20} />}
            title={
              targetM !== undefined || context.longestKm !== undefined
                ? t('rides.sheet.panel.generateDistance', {
                    distance: wholeDistanceText(generatorKm * 1000, unitSystem, i18n.language),
                  })
                : t('rides.sheet.panel.generate')
            }
            hint={
              loopLike
                ? t('rides.sheet.panel.generateHintLoop')
                : t('rides.sheet.panel.generateHint')
            }
            disabled={spent}
            onClick={() =>
              routes.openGenerator(target, {
                distanceKm: generatorKm,
                bearing:
                  faceWind && canFaceWind && context.wind
                    ? windDirectionToCompass(context.wind)
                    : undefined,
              })
            }
          />
          {canFaceWind && (
            <Switch
              size="sm"
              checked={faceWind}
              onChange={(event) => setFaceWind(event.currentTarget.checked)}
              label={t('rides.sheet.panel.faceWind', { direction: windName })}
              data-testid="sheet-panel-face-wind"
            />
          )}
          <NewRouteButton
            testId="sheet-panel-draw"
            icon={<IconMap size={20} />}
            title={t('rides.sheet.panel.draw')}
            hint={t('rides.sheet.panel.drawHint')}
            disabled={spent}
            onClick={() => routes.openDraw(target)}
          />
          <NewRouteButton
            testId="sheet-panel-import"
            icon={<IconFileUpload size={20} />}
            title={t('rides.sheet.panel.import')}
            hint={t('rides.sheet.panel.importHint')}
            onClick={() => creation.importGpx(target)}
          />
          {cost.kind === 'counted' && (
            <Text size="xs" c="dimmed" data-testid="sheet-panel-cost">
              {t('rides.sheet.panel.cost', { limit: cost.limit, remaining: cost.remaining })}
            </Text>
          )}
          {spent && quota?.limit != null && (
            <PlannerQuotaMessage
              scope="TEAM"
              limit={quota.limit}
              resetsOn={quota.resetsOn}
              teamName={routes.team.name}
              help
            />
          )}
        </Section>

        <Text size="xs" c="dimmed">
          {t('rides.sheet.panel.footer', { name: info.subject })}
        </Text>
      </Stack>
    </Drawer>
  )
}
