import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { keepPreviousData } from '@tanstack/react-query'
import {
  IconMap,
  IconArrowsMaximize,
  IconArrowUp,
  IconChevronDown,
  IconChevronUp,
  IconSearchOff,
} from '@tabler/icons-react'
import {
  Chip,
  Pill,
  Popover,
  Select,
  SegmentedControl,
  Stack,
  Group,
  Button,
  Text,
  SimpleGrid,
  Image,
  Center,
  Loader,
  Modal,
  Box,
} from '@mantine/core'
import { useListRoutes } from '@/api/endpoints/routes/routes'
import type { RouteDto } from '@/api/dto'
import { MarkdownDisplay } from '../../components/common/MarkdownDisplay'
import { Pagination } from '../common/Pagination'
import { useScrollToListTopWithinContainer } from '@/hooks/useScrollToListTop'
import { SearchInput } from '../common/SearchInput'
import { useUnits } from '@/hooks/useUnits'
import { wholeDistanceText } from '@/utils/unitFormat'
import { useResolvedColorScheme } from '@/hooks/useResolvedColorScheme'
import { RangeInput } from '@/components/common/RangeInput'
import { EmptyState } from '@/components/common/EmptyState'
import { ResultCount } from '@/components/common/ResultCount'
import { RoutePickerCard } from './RoutePickerCard'
import { SortDirection, RouteSortBy, SurfaceType, WindDirection } from '@/api/dto'
import { practiceSurfaces } from '@/lib/practice'
import type { RoutePickerContext } from '@/lib/routePickerContext'
import {
  PICKER_PAGE_SIZE,
  PICKER_RADIUS_CHOICES_M,
  activePresets,
  hasFilters,
  liftAll,
  liftPreset,
  pickerListParams,
  pickerPresets,
  type PickerFilters,
  type PickerPreset,
} from '@/lib/routePickerFilters'

interface RoutePickerModalProps {
  isOpen: boolean
  onClose: () => void
  onSelect: (route: RouteDto | null) => void
  teamSlug: string
  selectedRouteSlug?: string | null
  title?: string
  onCreateNew?: () => void
  /** The ride form's context (plan §4.2). Absent: the picker as it was — TripEditor keeps it. */
  context?: RoutePickerContext
  /** The filtered empty state's « Générer un parcours … »; absent: no such button. */
  onGenerate?: () => void
}

export function RoutePickerModal({
  isOpen,
  onClose,
  onSelect,
  teamSlug,
  selectedRouteSlug,
  title,
  onCreateNew,
  context,
  onGenerate,
}: RoutePickerModalProps) {
  const { t, i18n } = useTranslation()
  const { distance, elevation, config, distanceUnit, unitSystem } = useUnits()
  // A radius is round: « 15 km », not « 15,0 km »; under a kilometre, in metres (« 300 m »)
  const radius = (m: number) =>
    m < 1000 ? elevation(m) : wholeDistanceText(m, unitSystem, i18n?.language ?? 'fr')
  const colorScheme = useResolvedColorScheme()
  const [page, setPage] = useState(0)
  const { listTopRef, scrollToListTop } = useScrollToListTopWithinContainer()
  const [searchInput, setSearchInput] = useState('')
  // What the organiser changed in this opening; null: the ride's presets, read from the context
  // on every render. Nothing is copied into state on opening: a render-phase reset (« adjust state
  // when a prop changes ») could be dropped by an interrupted render right after hydration, and the
  // first list went out without the practice's surfaces (docs/LEDGER_*.md WEB-232).
  const [edited, setEdited] = useState<PickerFilters | null>(null)
  const [search, setSearch] = useState('')
  const filters: PickerFilters = { ...(edited ?? pickerPresets(context)), search }
  const setFilters = (next: PickerFilters) => setEdited(next)

  // Each opening starts again from what the ride presets: closing forgets this opening's changes.
  useEffect(() => {
    if (isOpen) return
    setEdited(null)
    setSearch('')
    setSearchInput('')
    setPage(0)
  }, [isOpen])

  const applyFilters = (next: PickerFilters) => {
    setEdited(next)
    setSearch(next.search)
    setSearchInput(next.search)
    setPage(0)
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput)
      setPage(0)
    }, 300)

    return () => clearTimeout(timer)
  }, [searchInput])

  const {
    data: routesResponse,
    isPending,
    error,
  } = useListRoutes(teamSlug, pickerListParams(filters, context, page), {
    // The editors mount this modal for the whole edit session, closed. Without `enabled` it
    // queried the team's route list on every ride and trip form load — a list most visitors
    // never open, and the one query the SSR audit kept reporting on `rideNew`/`rideEdit`/
    // `tripNew`/`tripEdit`. Prefetching it would have been the wrong fix: the right one is not
    // to ask at all until the visitor opens the picker.
    query: { placeholderData: keepPreviousData, enabled: isOpen },
  })

  const totalPages = Math.ceil((routesResponse?.total ?? 0) / PICKER_PAGE_SIZE)

  const handleClose = () => {
    setSearchInput('')
    setPage(0)
    onClose()
  }

  const routes = routesResponse?.routes || []
  const presets = activePresets(filters, context)

  const presetLabel = (preset: PickerPreset): string => {
    switch (preset) {
      case 'near':
        return t('routes.picker.chip.near', { distance: radius(filters.radiusM ?? 0) })
      case 'wind':
        return t(`routes.picker.chip.wind.${filters.wind ?? WindDirection.NORTH}`)
      case 'surface': {
        const practice = context?.practice
        const sameAsPractice =
          practice &&
          [...practiceSurfaces(practice)].sort().join() === [...filters.surfaces].sort().join()
        return sameAsPractice
          ? t(`routes.picker.chip.practice.${practice}`)
          : filters.surfaces.map((s) => t(`routes.surfaceType.${s}`)).join(', ')
      }
    }
  }

  const sortBy = filters.sortBy ?? RouteSortBy.DATE_TIME
  const sortOptions = [
    ...(context?.canSortByLastUsed ? [RouteSortBy.LAST_USED] : []),
    RouteSortBy.DATE_TIME,
    RouteSortBy.DISTANCE,
    RouteSortBy.ELEVATION_GAIN,
    RouteSortBy.HILLINESS,
  ]
  const direction = filters.sortDir === SortDirection.ASC ? 'ASC' : 'DESC'

  const filtered = hasFilters(filters)
  const generateLabel = context?.practice
    ? t(`routes.picker.generate.${context.practice}`)
    : t('routeGenerator.title')

  return (
    <Modal
      opened={isOpen}
      onClose={handleClose}
      title={title || t('routes.picker.title')}
      size="xl"
    >
      <Box data-testid="route-picker">
        {context && (
          <Text size="sm" c="dimmed" mb="xs">
            {context.subject.kind === 'group'
              ? t('routes.picker.forGroup', { name: context.subject.name })
              : t('routes.picker.forRide')}
          </Text>
        )}
        <Group mb="md" align="flex-end" wrap="wrap">
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            placeholder={t('routes.picker.search')}
            fullWidth
            style={{ flex: 1 }}
          />
          {context && (
            <Group gap="xs" wrap="nowrap">
              <Select
                aria-label={t('routes.list.filters.sort.label')}
                value={sortBy}
                onChange={(value) => {
                  if (!value) return
                  setFilters({ ...filters, sortBy: value as RouteSortBy })
                  setPage(0)
                }}
                allowDeselect={false}
                w={200}
                data={sortOptions.map((sort) => ({
                  value: sort,
                  label: t(`routes.list.filters.sort.${sort}`),
                }))}
              />
              <Button
                variant="default"
                px="xs"
                onClick={() => {
                  setFilters({
                    ...filters,
                    sortBy,
                    sortDir:
                      filters.sortDir === SortDirection.ASC
                        ? SortDirection.DESC
                        : SortDirection.ASC,
                  })
                  setPage(0)
                }}
                aria-label={t(`routes.list.filters.sort.${direction}`)}
              >
                {direction === 'ASC' ? <IconChevronUp size={16} /> : <IconChevronDown size={16} />}
              </Button>
            </Group>
          )}
          {onCreateNew && <Button onClick={onCreateNew}>{t('routes.create.title')}</Button>}
        </Group>
        {context && (
          <Stack gap="xs" mb="md">
            {presets.length > 0 && (
              <Group gap="xs" wrap="wrap">
                {presets.map((preset) => {
                  const label = presetLabel(preset)
                  return (
                    <Pill
                      key={preset}
                      size="md"
                      withRemoveButton
                      data-testid={`route-picker-chip-${preset}`}
                      removeButtonProps={{
                        // Mantine hides the cross from assistive tech and the tab order: here it is the control.
                        'aria-hidden': false,
                        tabIndex: 0,
                        'aria-label': t('routes.picker.chip.remove', { label }),
                      }}
                      onRemove={() => applyFilters(liftPreset(filters, preset))}
                    >
                      {label}
                    </Pill>
                  )
                })}
              </Group>
            )}
            <Group gap="xs" wrap="wrap">
              <Popover position="bottom-start" withArrow shadow="md">
                <Popover.Target>
                  <Button variant="default" size="xs">
                    {t('routes.list.filters.distance.label')}
                  </Button>
                </Popover.Target>
                <Popover.Dropdown>
                  <RangeInput
                    label={t('routes.list.filters.distance.label')}
                    minValue={filters.minDistance}
                    maxValue={filters.maxDistance}
                    onMinChange={(v) => applyFilters({ ...filters, minDistance: v })}
                    onMaxChange={(v) => applyFilters({ ...filters, maxDistance: v })}
                    minPlaceholder={t('routes.list.filters.distance.min')}
                    maxPlaceholder={t('routes.list.filters.distance.max')}
                    unit={distanceUnit()}
                    step={5}
                    displayMultiplier={config.distanceMultiplier}
                  />
                </Popover.Dropdown>
              </Popover>
              {context.start && (
                <Popover position="bottom-start" withArrow shadow="md">
                  <Popover.Target>
                    <Button variant="default" size="xs">
                      {t('routes.picker.radius')}
                    </Button>
                  </Popover.Target>
                  <Popover.Dropdown>
                    <SegmentedControl
                      size="xs"
                      aria-label={t('routes.picker.radius')}
                      value={String(filters.radiusM ?? '')}
                      onChange={(value) =>
                        applyFilters({ ...filters, radiusM: value ? Number(value) : undefined })
                      }
                      data={[
                        { value: '', label: t('routes.picker.radiusAny') },
                        ...PICKER_RADIUS_CHOICES_M.map((m) => ({
                          value: String(m),
                          label: radius(m),
                        })),
                      ]}
                    />
                  </Popover.Dropdown>
                </Popover>
              )}
              <Popover position="bottom-start" withArrow shadow="md">
                <Popover.Target>
                  <Button variant="default" size="xs">
                    {t('routes.list.filters.surfaceType.label')}
                  </Button>
                </Popover.Target>
                <Popover.Dropdown>
                  <Chip.Group
                    multiple
                    value={filters.surfaces}
                    onChange={(value) =>
                      applyFilters({ ...filters, surfaces: value as SurfaceType[] })
                    }
                  >
                    <Group gap="xs">
                      {Object.values(SurfaceType).map((surface) => (
                        <Chip key={surface} value={surface} size="xs">
                          {t(`routes.surfaceType.${surface}`)}
                        </Chip>
                      ))}
                    </Group>
                  </Chip.Group>
                </Popover.Dropdown>
              </Popover>
              <Popover position="bottom-start" withArrow shadow="md">
                <Popover.Target>
                  <Button variant="default" size="xs">
                    {t('routes.list.filters.windDirection.label')}
                  </Button>
                </Popover.Target>
                <Popover.Dropdown>
                  <Select
                    aria-label={t('routes.list.filters.windDirection.label')}
                    clearable
                    value={filters.wind ?? null}
                    onChange={(value) =>
                      applyFilters({
                        ...filters,
                        wind: (value as WindDirection | null) ?? undefined,
                      })
                    }
                    data={Object.values(WindDirection).map((w) => ({
                      value: w,
                      label: t(`routes.list.filters.windDirection.${w}`),
                    }))}
                  />
                </Popover.Dropdown>
              </Popover>
              {filtered && (
                <Button
                  variant="subtle"
                  size="xs"
                  data-testid="route-picker-clear-all"
                  onClick={() => applyFilters(liftAll(filters))}
                >
                  {t('routes.picker.clearAll')}
                </Button>
              )}
            </Group>
            {presets.length > 0 && (
              <Text size="xs" c="dimmed">
                {t('routes.picker.presetHint')}
              </Text>
            )}
            <ResultCount
              total={routesResponse?.total}
              resource="routes"
              order={
                filters.sortBy === RouteSortBy.LAST_USED && filters.sortDir !== SortDirection.ASC
                  ? t('routes.picker.sortHint.LAST_USED')
                  : undefined
              }
            />
          </Stack>
        )}
        {isPending ? (
          <Center py="xl">
            <Stack align="center">
              <Loader />
              <Text c="dimmed">{t('loading')}</Text>
            </Stack>
          </Center>
        ) : error ? (
          <Center py="xl">
            <Text c="red">{t('error.loading')}</Text>
          </Center>
        ) : routes.length === 0 ? (
          context && filtered ? (
            <Box data-testid="route-picker-empty">
              <EmptyState
                variant="filtered"
                icon={<IconSearchOff size={48} />}
                title={t('routes.picker.filteredEmpty.title')}
                description={
                  presets.length > 0
                    ? t('routes.picker.filteredEmpty.description')
                    : t('routes.picker.filteredEmpty.descriptionOwn')
                }
                actions={
                  <>
                    <Button onClick={() => applyFilters(liftAll(filters))}>
                      {t('routes.picker.filteredEmpty.clear')}
                    </Button>
                    {onGenerate && (
                      <Button variant="light" onClick={onGenerate}>
                        {generateLabel}
                      </Button>
                    )}
                  </>
                }
              />
            </Box>
          ) : (
            <Center py="xl">
              <Stack align="center">
                <IconMap size={48} color="var(--mantine-color-dimmed)" />
                <Text c="dimmed">{t('routes.picker.noResults')}</Text>
                {selectedRouteSlug && (
                  <Button variant="subtle" onClick={() => onSelect(null)}>
                    {t('routes.picker.clearSelection')}
                  </Button>
                )}
              </Stack>
            </Center>
          )
        ) : (
          <Stack>
            <SimpleGrid ref={listTopRef} cols={{ base: 1, md: 2 }} spacing="md">
              {routes.map((route) =>
                context ? (
                  <RoutePickerCard
                    key={route.id}
                    route={route}
                    context={context}
                    selected={route.slug === selectedRouteSlug}
                    onChoose={onSelect}
                  />
                ) : (
                  <Button
                    key={route.id}
                    variant="default"
                    h="auto"
                    p="md"
                    onClick={() => onSelect(route)}
                    style={{
                      textAlign: 'left',
                      border:
                        route.slug === selectedRouteSlug
                          ? '2px solid var(--mantine-primary-color-filled)'
                          : undefined,
                      backgroundColor:
                        route.slug === selectedRouteSlug
                          ? 'var(--mantine-primary-color-light)'
                          : undefined,
                    }}
                  >
                    <Stack gap="xs" w="100%">
                      <Image
                        src={(colorScheme === 'dark'
                          ? route.media.assets.thumbnailDark
                          : route.media.assets.thumbnailLight
                        )?.imageUrl?.replace('{size}', '256')}
                        alt={route.name}
                        h={128}
                        fit="cover"
                        radius="sm"
                        loading="lazy"
                      />
                      <Text fw={500} truncate>
                        {route.name}
                      </Text>
                      <MarkdownDisplay
                        markdown={route.media.markdown}
                        preview={true}
                        maxLength={120}
                      />
                      <Group>
                        <Group gap={4}>
                          <IconArrowsMaximize size={14} />
                          <Text size="xs" c="dimmed">
                            {distance(route.distance)}
                          </Text>
                        </Group>
                        <Group gap={4}>
                          <IconArrowUp size={14} />
                          <Text size="xs" c="dimmed">
                            {elevation(route.elevationGain)}
                          </Text>
                        </Group>
                      </Group>
                    </Stack>
                  </Button>
                )
              )}
            </SimpleGrid>

            <Pagination
              currentPage={page}
              totalPages={totalPages}
              onPageChange={(nextPage) => {
                setPage(nextPage)
                scrollToListTop()
              }}
              variant="compact"
            />
          </Stack>
        )}
        <Box mt="md">
          {selectedRouteSlug && (
            <Button variant="subtle" color="danger" onClick={() => onSelect(null)}>
              {t('routes.picker.clearSelection')}
            </Button>
          )}
          <Button variant="default" onClick={handleClose}>
            {t('actions.cancelAction')}
          </Button>
        </Box>
      </Box>
    </Modal>
  )
}
