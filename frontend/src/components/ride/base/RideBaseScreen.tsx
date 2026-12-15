import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import {
  Anchor,
  Button,
  Chip,
  Container,
  Flex,
  Group,
  Radio,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { IconArrowRight } from '@tabler/icons-react'
import { PublicationType, Status } from '@/api/dto'
import type { RideDto, RideTemplateDto, TeamDetailDto } from '@/api/dto'
import { getGetRideQueryOptions, useGetRide } from '@/api/endpoints/rides/rides'
import { useListPublications } from '@/api/endpoints/publications/publications'
import { templateLastRideParams } from '@/pages/ride/rideFormData'
import { useScrollToListTop } from '@/hooks/useScrollToListTop'
import { LIST_REQUEST } from '@/lib/listQuery'
import { paths } from '@/config/paths'
import { formatDepartureDay } from '@/utils/dateFormat'
import { wallTimeToInstant, type WallTime } from '@/utils/wallTime'
import { Pagination } from '@/components/common/Pagination'
import { WallDateTimePicker } from '@/components/common/WallDateTimePicker'
import { SaveAsTemplateModal } from '@/components/ridetemplate/SaveAsTemplateModal'
import {
  BLANK_BASE,
  dayChoices,
  defaultDayFor,
  rideBaseKey,
  slugOfBase,
  templateBaseKey,
  type RideBaseChoice,
} from '@/pages/ride/rideBase'

interface RideBaseScreenProps {
  team: TeamDetailDto
  teamSlug: string
  /** Empty when the list failed or was refused. */
  templates: RideTemplateDto[]
  /** List rows (`view=COMPACT`): the full ride is read once one is chosen. */
  recentRides: RideDto[]
  recentPage: number
  recentTotalPages: number
  onRecentPageChange: (page: number) => void
  /** The base the address names (`?base=`); undefined, the default one. */
  base?: string
  onBaseChange: (base: string | undefined) => void
  onContinue: (choice: RideBaseChoice, dateTime: WallTime) => void
  onCancel: () => void
}

const OTHER_DAY = 'other'
const CARD_STYLE = { minHeight: 44 } as const

/** The departure time of a template's first group, by sort order. */
function firstGroupTime(template: RideTemplateDto): string | undefined {
  const first = [...template.groups].sort((a, b) => a.sortOrder - b.sortOrder)[0]
  return first?.time ? first.time.slice(0, 5) : undefined
}

/**
 * « Sur quelle base » then « Quel jour »: the first screen of « Créer une sortie » (ledger WEB-252,
 * plan 2026-12-01-feuille-de-sortie §4.1). Templates first, then the recent rides to redo, then a
 * blank ride; the default selection is the first of them. The base picked is in the address, so a
 * return to the screen finds it again (ledger WEB-270).
 */
export function RideBaseScreen({
  team,
  teamSlug,
  templates,
  recentRides,
  recentPage,
  recentTotalPages,
  onRecentPageChange,
  base,
  onBaseChange,
  onContinue,
  onCancel,
}: RideBaseScreenProps) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  // Held here too, against the rule for filters: writing the address is a navigation, which waits
  // for the route's prefetch, and a card must answer at once. Undefined is the default base.
  const [selected, setSelected] = useState(base)
  const [seenBase, setSeenBase] = useState(base)
  // The ride picked, kept whole: its page of the list may no longer be the one shown.
  const [selectedRide, setSelectedRide] = useState<RideDto | null>(null)
  const { listTopRef, scrollToListTop } = useScrollToListTop()
  const [dayPick, setDayPick] = useState('0')
  const [otherDay, setOtherDay] = useState<WallTime | undefined>(undefined)
  const [saveRideSlug, setSaveRideSlug] = useState<string | null>(null)

  // The address moved: it caught up with the card picked, or it was left for another one (a link
  // to the bare screen) and the selection follows.
  if (base !== seenBase) {
    setSeenBase(base)
    if (base !== selected) {
      setSelected(base)
      setDayPick('0')
      setOtherDay(undefined)
    }
  }
  // « Continuer » now would leave behind an entry of the history that names the previous base
  const addressPending = selected !== base

  const rideSlug = slugOfBase('ride', selected)
  const knownRide =
    recentRides.find((x) => x.slug === rideSlug) ??
    (selectedRide?.slug === rideSlug ? selectedRide : undefined)
  // Named by the address and not on the page of the list shown: read by itself
  const readRide = useGetRide(teamSlug, rideSlug ?? '', {
    query: { enabled: !!rideSlug && !knownRide, retry: false },
  })
  const rideLoading = !!rideSlug && !knownRide && readRide.isLoading

  const selectedTemplate = templates.find((x) => x.slug === slugOfBase('template', selected))
  const selectedRideRow = rideSlug ? (knownRide ?? readRide.data) : undefined
  // A base that cannot be found (deleted, a tampered address) leaves the default one: the first
  // template, else the first recent ride
  const choice: RideBaseChoice = selectedTemplate
    ? { kind: 'template', template: selectedTemplate }
    : selectedRideRow
      ? { kind: 'ride', ride: selectedRideRow }
      : selected === BLANK_BASE || rideLoading
        ? { kind: 'blank' }
        : templates[0]
          ? { kind: 'template', template: templates[0] }
          : recentRides[0]
            ? { kind: 'ride', ride: recentRides[0] }
            : { kind: 'blank' }
  const value =
    selected && rideLoading
      ? selected
      : choice.kind === 'template'
        ? templateBaseKey(choice.template.slug)
        : choice.kind === 'ride'
          ? rideBaseKey(choice.ride.slug)
          : BLANK_BASE

  // The template's latest ride by a request of its own: the page of recent rides shown says
  // nothing of it (WEB-270)
  const templateRides = useListPublications(
    teamSlug,
    templateLastRideParams(choice.kind === 'template' ? choice.template.name : ''),
    { query: { enabled: choice.kind === 'template' }, request: LIST_REQUEST }
  )
  const templateRideRows = (templateRides.data?.publications ?? []).filter(
    (p): p is RideDto => p.type === PublicationType.RIDE
  )
  // Wait for it: « Continuer » would otherwise send the default day while the habitual one loads
  const dayLoading = choice.kind === 'template' && templateRides.isLoading
  const proposed = defaultDayFor(choice, [...templateRideRows, ...recentRides], team)
  const days = dayChoices(proposed.dateTime)
  const dateTime =
    dayPick === OTHER_DAY ? (otherDay ?? proposed.dateTime) : (days[Number(dayPick)] ?? days[0])

  const chooseBase = (next: string) => {
    const nextRideSlug = slugOfBase('ride', next)
    // The default goes unwritten, like any filter's; but a ride is only the first of the page shown
    const defaultTemplate = templates[0] && templateBaseKey(templates[0].slug)
    const key = next === defaultTemplate ? undefined : next
    setSelected(key)
    onBaseChange(key)
    setDayPick('0')
    setOtherDay(undefined)
    setSelectedRide(recentRides.find((x) => x.slug === nextRideSlug) ?? null)
    if (nextRideSlug) {
      // The editor reads the full ride: start the request now.
      void queryClient.prefetchQuery(getGetRideQueryOptions(teamSlug, nextRideSlug))
    }
  }

  const dayLabel = (wall: WallTime) =>
    formatDepartureDay(wallTimeToInstant(wall, proposed.zone), i18n.language, proposed.zone, t)

  return (
    <Container size="md" py="xl">
      <Stack gap="xl">
        <Stack gap="xs">
          <Title order={1}>{t('rides.create.title')}</Title>
          <Text c="dimmed">{t('rides.base.subtitle')}</Text>
        </Stack>

        <Radio.Group
          value={value}
          onChange={chooseBase}
          aria-labelledby="ride-base-question"
          name="ride-base"
        >
          <Stack gap="xl">
            <Title order={2} size="h3" id="ride-base-question">
              {t('rides.base.question.base')}
            </Title>

            {templates.length > 0 && (
              <Stack gap="sm" data-testid="ride-base-templates">
                <Title order={3} size="h4">
                  {t('rides.base.templates.title')}
                </Title>
                <Text size="sm" c="dimmed">
                  {t('rides.base.templates.hint')}
                </Text>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                  {templates.map((template) => {
                    const time = firstGroupTime(template)
                    return (
                      <Radio.Card
                        key={template.id}
                        value={templateBaseKey(template.slug)}
                        p="md"
                        radius="md"
                        style={CARD_STYLE}
                      >
                        <Group wrap="nowrap" align="flex-start">
                          <Radio.Indicator />
                          <Stack gap={2} style={{ minWidth: 0 }}>
                            <Text fw={500}>{template.name}</Text>
                            <Text size="sm" c="dimmed">
                              {[
                                t('groups.groupCount', { count: template.groupCount }),
                                time ? t('rides.base.templates.departure', { time }) : null,
                                template.startPlace?.name ?? null,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </Text>
                            <Text size="sm" c="dimmed">
                              {template.nextNumber != null
                                ? t('rides.base.templates.number', { number: template.nextNumber })
                                : t('rides.base.templates.unnumbered')}
                            </Text>
                          </Stack>
                        </Group>
                      </Radio.Card>
                    )
                  })}
                </SimpleGrid>
                <Group gap="lg" wrap="wrap">
                  <Anchor component={Link} to={paths.rideTemplates(teamSlug)} size="sm">
                    {t('rides.base.templates.manage')}
                  </Anchor>
                  {/* Several dates at once from a template (docs/LEDGER_*.md WEB-254). */}
                  <Anchor component={Link} to={paths.rideProgram(teamSlug)} size="sm">
                    {t('rides.base.templates.programme')}
                  </Anchor>
                </Group>
              </Stack>
            )}

            {recentRides.length > 0 && (
              <Stack gap="sm" data-testid="ride-base-recent" ref={listTopRef}>
                <Title order={3} size="h4">
                  {t('rides.base.recent.title')}
                </Title>
                <Text size="sm" c="dimmed">
                  {t('rides.base.recent.hint')}
                </Text>
                {recentRides.map((ride) => (
                  // Under the card on a phone: beside it, the action left the ride's name a
                  // quarter of the width, one word per line.
                  <Flex
                    key={ride.id}
                    direction={{ base: 'column', xs: 'row' }}
                    align={{ base: 'flex-start', xs: 'stretch' }}
                    gap={{ base: 0, xs: 'xs' }}
                  >
                    <Radio.Card
                      value={rideBaseKey(ride.slug)}
                      p="md"
                      radius="md"
                      style={{ ...CARD_STYLE, flex: '1 1 auto', minWidth: 0 }}
                    >
                      <Group wrap="nowrap" align="flex-start">
                        <Radio.Indicator />
                        <Stack gap={2} style={{ minWidth: 0 }}>
                          <Text fw={500}>
                            {ride.name} ·{' '}
                            {formatDepartureDay(ride.dateTime, i18n.language, ride.timezone, t)}
                          </Text>
                          <Text size="sm" c="dimmed">
                            {[
                              t('groups.groupCount', { count: ride.groupCount }),
                              ride.endPlace
                                ? t('rides.base.recent.endPlace', { place: ride.endPlace.name })
                                : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </Text>
                        </Stack>
                      </Group>
                    </Radio.Card>
                    {ride.status !== Status.DRAFT && (
                      <Button
                        variant="subtle"
                        style={{ minHeight: 44, height: 'auto' }}
                        aria-label={t('rides.saveAsTemplate.actionFor', { name: ride.name })}
                        onClick={() => setSaveRideSlug(ride.slug)}
                      >
                        {t('rides.saveAsTemplate.action')}
                      </Button>
                    )}
                  </Flex>
                ))}
                <Pagination
                  currentPage={recentPage}
                  totalPages={recentTotalPages}
                  onPageChange={(page) => {
                    onRecentPageChange(page)
                    scrollToListTop()
                  }}
                  variant="compact"
                />
              </Stack>
            )}

            <Stack gap="sm">
              <Title order={3} size="h4">
                {t('rides.base.blank.title')}
              </Title>
              <Radio.Card value={BLANK_BASE} p="md" radius="md" style={CARD_STYLE}>
                <Group wrap="nowrap" align="flex-start">
                  <Radio.Indicator />
                  <Stack gap={2}>
                    <Text fw={500}>{t('rides.base.blank.name')}</Text>
                    <Text size="sm" c="dimmed">
                      {t('rides.base.blank.hint')}
                    </Text>
                  </Stack>
                </Group>
              </Radio.Card>
            </Stack>
          </Stack>
        </Radio.Group>

        <Stack gap="sm">
          <Title order={2} size="h3" id="ride-base-day">
            {t('rides.base.question.day')}
          </Title>
          <Chip.Group multiple={false} value={dayPick} onChange={setDayPick}>
            <Group gap="xs" aria-labelledby="ride-base-day" role="group">
              {days.map((wall, index) => (
                <Chip key={wall} value={String(index)} size="md">
                  {dayLabel(wall)}
                </Chip>
              ))}
              <Chip value={OTHER_DAY} size="md">
                {t('rides.base.day.other')}
              </Chip>
            </Group>
          </Chip.Group>
          {dayPick === OTHER_DAY && (
            <WallDateTimePicker
              label={t('rides.base.day.otherLabel')}
              value={otherDay ?? proposed.dateTime}
              onChange={(wall) => setOtherDay(wall)}
              zone={proposed.zone}
            />
          )}
          <Text size="sm" c="dimmed">
            {t('rides.base.day.time', { time: dateTime.slice(11, 16) })}
          </Text>
        </Stack>

        <Group>
          <Button
            rightSection={<IconArrowRight size={16} />}
            disabled={dayLoading || rideLoading || addressPending}
            onClick={() => onContinue(choice, dateTime)}
          >
            {t('rides.base.continue')}
          </Button>
          <Button variant="subtle" onClick={onCancel}>
            {t('actions.cancelAction')}
          </Button>
        </Group>
      </Stack>

      {saveRideSlug && (
        <SaveAsTemplateModal
          opened
          teamSlug={teamSlug}
          rideSlug={saveRideSlug}
          onClose={() => setSaveRideSlug(null)}
        />
      )}
    </Container>
  )
}
