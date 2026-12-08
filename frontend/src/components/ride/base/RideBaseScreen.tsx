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
import { getGetRideQueryOptions } from '@/api/endpoints/rides/rides'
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
import { dayChoices, defaultDayFor, type RideBaseChoice } from '@/pages/ride/rideBase'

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
  onContinue: (choice: RideBaseChoice, dateTime: WallTime) => void
  onCancel: () => void
}

const BLANK = 'blank'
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
 * blank ride; the default selection is the first of them.
 */
export function RideBaseScreen({
  team,
  teamSlug,
  templates,
  recentRides,
  recentPage,
  recentTotalPages,
  onRecentPageChange,
  onContinue,
  onCancel,
}: RideBaseScreenProps) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState<string | null>(null)
  // The ride picked, kept whole: its page of the list may no longer be the one shown.
  const [selectedRide, setSelectedRide] = useState<RideDto | null>(null)
  const { listTopRef, scrollToListTop } = useScrollToListTop()
  const [dayPick, setDayPick] = useState('0')
  const [otherDay, setOtherDay] = useState<WallTime | undefined>(undefined)
  const [saveRideSlug, setSaveRideSlug] = useState<string | null>(null)

  const defaultValue = templates[0]
    ? `template:${templates[0].id}`
    : recentRides[0]
      ? `ride:${recentRides[0].slug}`
      : BLANK
  const value = selected ?? defaultValue

  const choice: RideBaseChoice = (() => {
    if (value.startsWith('template:')) {
      const template = templates.find((x) => `template:${x.id}` === value)
      if (template) return { kind: 'template', template }
    }
    if (value.startsWith('ride:')) {
      const ride =
        recentRides.find((x) => `ride:${x.slug}` === value) ??
        (selectedRide && `ride:${selectedRide.slug}` === value ? selectedRide : undefined)
      if (ride) return { kind: 'ride', ride }
    }
    return { kind: 'blank' }
  })()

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
    setSelected(next)
    setDayPick('0')
    setOtherDay(undefined)
    setSelectedRide(recentRides.find((x) => `ride:${x.slug}` === next) ?? null)
    if (next.startsWith('ride:')) {
      // The editor reads the full ride: start the request now.
      void queryClient.prefetchQuery(getGetRideQueryOptions(teamSlug, next.slice(5)))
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
                        value={`template:${template.id}`}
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
                <Anchor component={Link} to={paths.rideTemplates(teamSlug)} size="sm">
                  {t('rides.base.templates.manage')}
                </Anchor>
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
                      value={`ride:${ride.slug}`}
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
              <Radio.Card value={BLANK} p="md" radius="md" style={CARD_STYLE}>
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
            disabled={dayLoading}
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
