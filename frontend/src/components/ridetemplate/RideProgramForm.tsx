import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Group,
  NumberInput,
  Paper,
  SegmentedControl,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { IconCalendarPlus, IconPlus } from '@tabler/icons-react'
import type { RideDto, RideTemplateDto, TeamDetailDto } from '@/api/dto'
import { useCreateRidesFromTemplate } from '@/api/endpoints/ride-templates/ride-templates'
import { getListPublicationsQueryKey } from '@/api/endpoints/publications/publications'
import { Rendezvous } from '@/components/common/Rendezvous'
import { WallDateTimePicker } from '@/components/common/WallDateTimePicker'
import { refreshRideTemplates } from '@/lib/rideTemplateCache'
import { invalidateTeamDashboard } from '@/lib/teamDashboardCache'
import { defaultDayFor, templateLosses } from '@/pages/ride/rideBase'
import {
  MAX_PROGRAMME_DATES,
  datesToCreate,
  firstProgrammeDate,
  programmeDates,
  programmedDays,
  wallDay,
  type ProgrammeRhythm,
} from '@/pages/ridetemplate/rideProgram'
import { wallTimeToInstant, type WallTime } from '@/utils/wallTime'

interface RideProgramFormProps {
  team: TeamDetailDto
  template: RideTemplateDto
  /** The template's upcoming rides already loaded: what « Déjà au programme » is judged on. */
  rides: RideDto[]
  /** The template's latest past rides: whose day and hour, with no upcoming one (WEB-408). */
  pastRides: RideDto[]
}

const DEFAULT_COUNT = 8

/**
 * « Programmer des dates » (docs/LEDGER_*.md WEB-254, plan 2026-12-15-programme-de-sorties §3): a
 * first date and time, a rhythm and a number propose a list of dates, each with its checkbox; a date
 * of a day already in the programme comes unchecked, and an isolated date can be added. One call
 * creates one draft per checked date, all or nothing. No drag and drop, every button labelled
 * (plan 2026-12-01 §5).
 */
export function RideProgramForm({ team, template, rides, pastRides }: RideProgramFormProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [rhythm, setRhythm] = useState<ProgrammeRhythm>(1)
  // The field's own value: it may be emptied while a new number is typed; an empty field proposes
  // nothing.
  const [countInput, setCountInput] = useState<number | string>(DEFAULT_COUNT)
  const count = typeof countInput === 'number' ? countInput : 0
  const [initial] = useState(() =>
    firstProgrammeDate(rides, 1, defaultDayFor({ kind: 'template', template }, pastRides, team))
  )
  const zone = initial.zone
  const [first, setFirst] = useState<WallTime | undefined>(initial.dateTime)
  // The boxes the person flipped, against each date's default (checked, unless already programmed).
  const [toggled, setToggled] = useState<Set<WallTime>>(new Set())
  const [added, setAdded] = useState<WallTime[]>([])
  const [toAdd, setToAdd] = useState<WallTime | undefined>(undefined)

  const lost = templateLosses(template)
  const programmed = useMemo(() => programmedDays(rides), [rides])
  const proposed = useMemo(
    () => (first ? programmeDates(first, rhythm, count) : []),
    [first, rhythm, count]
  )
  const isChecked = (date: WallTime) => programmed.has(wallDay(date)) === toggled.has(date)
  const unchecked = new Set(proposed.filter((d) => !isChecked(d)))
  const dates = datesToCreate(proposed, unchecked, added)
  const tooMany = dates.length > MAX_PROGRAMME_DATES

  const toggle = (date: WallTime) =>
    setToggled((previous) => {
      const next = new Set(previous)
      if (next.has(date)) next.delete(date)
      else next.add(date)
      return next
    })

  const mutation = useCreateRidesFromTemplate()
  const submit = () => {
    mutation.mutate(
      { teamSlug: team.slug, templateSlug: template.slug, data: { dateTimes: dates } },
      {
        onSuccess: (response) => {
          void queryClient.invalidateQueries({ queryKey: getListPublicationsQueryKey(team.slug) })
          // The template's next number moved on.
          refreshRideTemplates(queryClient, team.slug)
          invalidateTeamDashboard(queryClient, team.slug)
          // Whether a route is still to choose, as the drafts themselves say
          const routed = response.rides.every((r) => r.groupSummaries.every((g) => g.routeSlug))
          const count = response.rides.length
          notifications.show({
            message: routed
              ? t('rideProgram.notifications.createdWithRoutes', { count })
              : t('rideProgram.notifications.created', { count }),
            color: 'green',
          })
          // A date left out stays out: a second click must not create it. The others are in the
          // programme now, so unchecked by default.
          setToggled(
            (previous) => new Set([...previous].filter((d) => !programmed.has(wallDay(d))))
          )
          setAdded([])
        },
      }
    )
  }

  const dateLabel = (date: WallTime) => (
    <Group gap="xs" wrap="wrap">
      <Rendezvous date={wallTimeToInstant(date, zone)} zone={zone} format="dateTime" />
      {programmed.has(wallDay(date)) && (
        <Badge variant="light" color="gray" data-testid="ride-program-already">
          {t('rideProgram.form.already')}
        </Badge>
      )}
    </Group>
  )

  return (
    <Paper withBorder p="md" data-testid="ride-program-form">
      <Stack>
        <Title order={3}>{t('rideProgram.form.title')}</Title>
        <Group align="flex-end" wrap="wrap">
          <WallDateTimePicker
            label={t('rideProgram.form.first')}
            value={first}
            onChange={setFirst}
            zone={zone}
            valueFormat="DD/MM/YYYY HH:mm"
            style={{ minWidth: 220 }}
            data-testid="ride-program-first"
          />
          <Stack gap={4}>
            <Text size="sm" fw={500} id="ride-program-rhythm-label">
              {t('rideProgram.form.rhythm')}
            </Text>
            <SegmentedControl
              aria-labelledby="ride-program-rhythm-label"
              value={String(rhythm)}
              onChange={(value) => setRhythm(value === '2' ? 2 : 1)}
              data={[
                { value: '1', label: t('rideProgram.form.everyWeek') },
                { value: '2', label: t('rideProgram.form.everyTwoWeeks') },
              ]}
            />
          </Stack>
          <NumberInput
            label={t('rideProgram.form.count')}
            value={countInput}
            onChange={setCountInput}
            min={1}
            max={MAX_PROGRAMME_DATES}
            clampBehavior="strict"
            allowDecimal={false}
            w={140}
          />
        </Group>

        {proposed.length > 0 && (
          <Stack gap="xs" data-testid="ride-program-dates">
            {proposed.map((date) => (
              <Checkbox
                key={date}
                checked={isChecked(date)}
                onChange={() => toggle(date)}
                label={dateLabel(date)}
                size="md"
              />
            ))}
            {added.map((date) => (
              <Checkbox
                key={`added-${date}`}
                checked
                onChange={() => setAdded((previous) => previous.filter((d) => d !== date))}
                label={dateLabel(date)}
                size="md"
              />
            ))}
          </Stack>
        )}

        <Group align="flex-end" wrap="wrap">
          <WallDateTimePicker
            label={t('rideProgram.form.addDate')}
            value={toAdd}
            onChange={setToAdd}
            zone={zone}
            valueFormat="DD/MM/YYYY HH:mm"
            clearable
            style={{ minWidth: 220 }}
          />
          <Button
            variant="default"
            leftSection={<IconPlus size={16} />}
            disabled={!toAdd}
            onClick={() => {
              if (toAdd) setAdded((previous) => [...new Set([...previous, toAdd])])
              setToAdd(undefined)
            }}
          >
            {t('rideProgram.form.add')}
          </Button>
        </Group>

        {tooMany && (
          <Text c="danger" size="sm">
            {t('rideProgram.form.tooMany', { max: MAX_PROGRAMME_DATES })}
          </Text>
        )}
        <Text size="sm" c="dimmed">
          {t('rideProgram.form.hint')}
        </Text>
        {(lost.routes > 0 || lost.leaders > 0) && (
          <Alert color="yellow" data-testid="ride-program-losses">
            {[
              lost.routes > 0
                ? t('rides.create.templateLosses.routes', { count: lost.routes })
                : null,
              lost.leaders > 0
                ? t('rides.create.templateLosses.leaders', { count: lost.leaders })
                : null,
            ]
              .filter(Boolean)
              .join(' ')}
          </Alert>
        )}
        <Group>
          <Button
            size="md"
            leftSection={<IconCalendarPlus size={18} />}
            disabled={dates.length === 0 || tooMany}
            loading={mutation.isPending}
            onClick={submit}
            data-testid="ride-program-submit"
          >
            {dates.length === 0
              ? t('rideProgram.form.noDate')
              : t('rideProgram.form.submit', { count: dates.length })}
          </Button>
        </Group>
      </Stack>
    </Paper>
  )
}
