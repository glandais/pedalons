import { useTranslation } from 'react-i18next'
import { Button, Center, SimpleGrid, Stack, Text, Title } from '@mantine/core'
import type {
  CompassPoint,
  GeneratedRouteDto,
  Instant,
  RouteGeneratorCatalogEntryDto,
  RouteGeneratorType,
} from '@/api/dto'
import { useUnits } from '@/hooks/useUnits'
import { multiTrackStroke, useMapPalette } from '@/lib/mapPalette'
import { useFormattedDate } from '@/utils/dateFormat'
import { wholeDistanceText } from '@/utils/unitFormat'
import { TraceSwatch } from '../map/TraceSwatch'
import { COMPASS, COMPASS_GRID } from './compassPoints'
import { shownIndex } from './useRouteGeneratorCatalog'
import { GeneratedRouteCard } from './GeneratedRouteCard'

interface CatalogRoseProps {
  routes: RouteGeneratorCatalogEntryDto[]
  /** The distance band served, in km. */
  band: number
  preparedAt?: Instant
  /** The bearing in the query string. */
  bearing: CompassPoint | undefined
  type: RouteGeneratorType
  onBearing: (bearing: CompassPoint) => void
  /** Hover highlights the line on the map (the index in `routes`). */
  onHover: (index: number | null) => void
  onOpen: (route: GeneratedRouteDto) => void
  openLabel: string
  openDisabled?: boolean
  openDisabledReason?: string
  /** The heading and its sentence, where the generator's (« lancez la génération ») does not fit. */
  title?: string
  text?: string
}

/**
 * The rose of the usual start (ledger `WEB-312`): the loops the generator prepared during the night,
 * one per bearing, laid out like the `CompassPicker`. A petal chooses its loop (the bearing goes in
 * the query string, it is also the next generation's direction); the chosen loop is presented as a
 * proposal and opened in the editor like one.
 */
export function CatalogRose({
  routes,
  band,
  preparedAt,
  bearing,
  type,
  onBearing,
  onHover,
  onOpen,
  openLabel,
  openDisabled,
  openDisabledReason,
  title,
  text,
}: CatalogRoseProps) {
  const { t, i18n } = useTranslation()
  const { distance, percent, unitSystem } = useUnits()
  const { formatDate } = useFormattedDate()
  const palette = useMapPalette()
  const shown = shownIndex(routes, bearing)
  const shownEntry = routes[shown]
  // A band is a round figure (« 80 km »), a loop keeps its tenth
  const bandText = wholeDistanceText(band * 1000, unitSystem, i18n.language)

  return (
    <Stack gap="sm" data-testid="catalog-rose">
      <Stack gap={2}>
        <Title order={3} size="h5">
          {title ?? t('routeGenerator.catalog.title')}
        </Title>
        <Text size="sm" c="dimmed">
          {text ?? t('routeGenerator.catalog.text', { distance: bandText })}
        </Text>
      </Stack>
      <SimpleGrid cols={3} spacing={4} role="group" aria-label={t('routeGenerator.catalog.rose')}>
        {COMPASS_GRID.map((point) => {
          if (point === null) {
            return (
              <Center key="band">
                <Text size="sm" fw={600}>
                  {bandText}
                </Text>
              </Center>
            )
          }
          const index = routes.findIndex((entry) => entry.bearing === point)
          if (index < 0) {
            return (
              <Button
                key={point}
                variant="default"
                h="auto"
                py={6}
                disabled
                aria-label={t('routeGenerator.catalog.empty', { bearing: t(COMPASS[point].full) })}
              >
                <Stack gap={0} align="center">
                  <Text size="sm" fw={600}>
                    {t(COMPASS[point].short)}
                  </Text>
                  <Text size="xs">—</Text>
                </Stack>
              </Button>
            )
          }
          const { route } = routes[index]
          const { color, dashed } = multiTrackStroke(palette, index)
          const selected = index === shown
          const share = percent(route.teamShare * 100)
          return (
            <Button
              key={point}
              variant={selected ? 'light' : 'default'}
              h="auto"
              py={6}
              px={4}
              aria-pressed={selected}
              aria-label={t('routeGenerator.catalog.petal', {
                bearing: t(COMPASS[point].full),
                distance: distance(route.distanceM),
                share,
              })}
              onClick={() => onBearing(point)}
              onMouseEnter={() => onHover(index)}
              onMouseLeave={() => onHover(null)}
              style={{
                borderColor: selected ? 'var(--mantine-primary-color-filled)' : undefined,
              }}
            >
              <Stack gap={2} align="center">
                <Text size="sm" fw={600} inherit>
                  {t(COMPASS[point].short)}
                </Text>
                <TraceSwatch variant="bar" size={20} color={color} dashed={dashed} />
                <Text size="xs" inherit>
                  {distance(route.distanceM)}
                </Text>
                <Text size="xs" c="dimmed">
                  {share}
                </Text>
              </Stack>
            </Button>
          )
        })}
      </SimpleGrid>
      {shownEntry && (
        <GeneratedRouteCard
          candidate={shownEntry.route}
          index={shown}
          type={type}
          selected
          title={t('routeGenerator.catalog.cardTitle', {
            bearing: t(COMPASS[shownEntry.bearing].full),
          })}
          onHover={onHover}
          onSelect={() => onBearing(shownEntry.bearing)}
          onOpen={onOpen}
          openLabel={openLabel}
          openDisabled={openDisabled}
          openDisabledReason={openDisabledReason}
        />
      )}
      {preparedAt && (
        <Text size="sm" c="dimmed">
          {t('routeGenerator.catalog.preparedAt', { date: formatDate(preparedAt) })}
        </Text>
      )}
    </Stack>
  )
}
