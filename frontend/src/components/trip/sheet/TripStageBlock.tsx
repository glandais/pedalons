import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { UseFormReturnType } from '@mantine/form'
import {
  Badge,
  Box,
  Button,
  Flex,
  Group,
  NumberInput,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import {
  IconArrowRight,
  IconCalendar,
  IconChevronUp,
  IconMapPin,
  IconPencil,
  IconRoute,
  IconTrash,
} from '@tabler/icons-react'
import type { StageRequest, TeamDetailDto, TripRequest } from '@/api/dto'
import { Rendezvous } from '@/components/common/Rendezvous'
import { WallDateTimePicker } from '@/components/common/WallDateTimePicker'
import { useUnits } from '@/hooks/useUnits'
import type { StageDateFinding } from '@/pages/trip/tripDates'
import { wallTimeToInstant, type WallTime } from '@/utils/wallTime'
import { ConfirmDialog } from '../../common/ConfirmDialog'
import { MediaEditor } from '../../common/MediaEditor'
import { PlaceSelect } from '../../common/PlaceSelect'
import { ReorderControls } from '../../common/ReorderControls'
import { SheetRouteFinish } from '../../ride/sheet/SheetRouteFinish'
import { RoutePreviewCard } from '../../route/RoutePreview'
import { RouteQuickActions } from '../../route/RouteQuickActions'
import { stageElementId, stageRouteGap } from './stageLinks'
import { StageDateNotice } from './TripDateNotices'
import { useStageRoutes, type TripRoutes } from './useStageRoutes'

interface StageLinkProps {
  index: number
  finding: StageDateFinding | undefined
  /** Meters from the previous stage's end to this one's start, when they are apart. */
  transferM: number | undefined
  onSort: () => void
}

/** What stands between a stage and the previous one: their dates, and the way from one to the other. */
export function StageLink({ index, finding, transferM, onSort }: StageLinkProps) {
  const { t } = useTranslation()
  const { distance } = useUnits()
  if (!finding && transferM === undefined) return null
  const transfer = transferM !== undefined && (
    <Text size="sm" c="dimmed" data-testid="stage-transfer">
      {t('trips.sheet.stage.transfer', {
        number: index + 1,
        previous: index,
        distance: distance(transferM),
      })}
    </Text>
  )
  const notice = <StageDateNotice finding={finding} number={index + 1} onSort={onSort} />
  const aside = (content: React.ReactNode) => (
    <Box ml={30} pl="md" style={{ borderLeft: '2px solid var(--mantine-color-default-border)' }}>
      {content}
    </Box>
  )
  if (finding?.kind === 'before-previous') {
    return (
      <Stack gap="xs" data-testid={`stage-link-${index}`}>
        {notice}
        {transfer && aside(transfer)}
      </Stack>
    )
  }
  return (
    <div data-testid={`stage-link-${index}`}>
      {aside(
        <>
          {notice}
          {transfer}
        </>
      )}
    </div>
  )
}

interface TripStageBlockProps {
  stageKey: string
  index: number
  total: number
  stage: StageRequest
  zone: string
  /** The stage's name, or « Étape 2 » while it has none. */
  label: string
  /** The form refuses something in this stage. */
  invalid: boolean
  form: UseFormReturnType<TripRequest>
  team: TeamDetailDto
  /** The stage before this one: where it starts from when it names no place. */
  previous: StageRequest | undefined
  tripRoutes: TripRoutes
  isRouteLoading: (slug: string | undefined) => boolean
  open: boolean
  onToggle: () => void
  onDateChange: (wall: WallTime) => void
  onMove: (direction: 'up' | 'down') => void
  onRemove: () => void
}

/**
 * A stage: read as a few lines on the left, its route on the right; « Modifier l'étape » opens its
 * fields across the block (docs/LEDGER_*.md WEB-360). One stage, one route: a block of its own rather
 * than the ride sheet's, which gathers the groups of a route.
 */
export function TripStageBlock({
  stageKey,
  index,
  total,
  stage,
  zone,
  label,
  invalid,
  form,
  team,
  previous,
  tripRoutes,
  isRouteLoading,
  open,
  onToggle,
  onDateChange,
  onMove,
  onRemove,
}: TripStageBlockProps) {
  const { t } = useTranslation()
  const { speed } = useUnits()
  const { placeOf, routeOf } = tripRoutes
  const route = routeOf(stage.routeSlug)
  const { target, gestures, overlays } = useStageRoutes({
    team,
    stageKey,
    stage,
    previous,
    zone,
    label,
    routes: tripRoutes,
  })
  const start = placeOf(stage.startPlaceId)
  const end = placeOf(stage.endPlaceId)
  const gap = stageRouteGap(stage, placeOf, () => route)
  const touch = { base: 44, sm: 0 }

  return (
    <Paper
      id={stageElementId(stageKey, 'block')}
      withBorder
      radius="md"
      p={0}
      style={{ overflow: 'hidden' }}
      role="group"
      aria-label={label}
      data-testid={`trip-stage-${index}`}
    >
      <Flex wrap="wrap">
        <Stack gap="xs" p="md" style={{ flex: '1 1 300px', minWidth: 0 }}>
          <Group gap="xs" wrap="nowrap" align="flex-start">
            <Badge size="lg" variant="light" color="primary" circle>
              {index + 1}
            </Badge>
            <Title order={3} size="h4" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              {label}
            </Title>
          </Group>
          <Group gap={6} wrap="nowrap" align="flex-start">
            <IconCalendar size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden />
            <Text size="sm" fw={600} data-testid="stage-date">
              <Rendezvous
                date={wallTimeToInstant(stage.dateTime, zone)}
                zone={zone}
                variant="detail"
              />
            </Text>
          </Group>
          {(start || end) && (
            <Group gap={6} c="dimmed">
              {start && (
                <Group gap={6} wrap="nowrap">
                  <IconMapPin size={16} style={{ flexShrink: 0 }} aria-hidden />
                  <Text size="sm">{start.name}</Text>
                </Group>
              )}
              {end && (
                <Group gap={6} wrap="nowrap">
                  <IconArrowRight size={16} style={{ flexShrink: 0 }} aria-hidden />
                  <Text size="sm">{end.name}</Text>
                </Group>
              )}
            </Group>
          )}
          {stage.averageSpeed != null && (
            <Text size="sm" c="dimmed">
              {speed(stage.averageSpeed)}
            </Text>
          )}
          {invalid && (
            <Text c="red" size="sm" data-testid="stage-invalid">
              {stage.name.trim()
                ? t('trips.sheet.stage.invalid')
                : t('trips.sheet.stage.nameMissing')}
            </Text>
          )}
          <Group gap="xs" mt="auto">
            <Button
              id={stageElementId(stageKey, 'edit')}
              variant="subtle"
              size="xs"
              mih={touch}
              leftSection={open ? <IconChevronUp size={14} /> : <IconPencil size={14} />}
              aria-expanded={open}
              aria-controls={stageElementId(stageKey, 'panel')}
              aria-label={t(open ? 'trips.sheet.stage.closeNamed' : 'trips.sheet.stage.editNamed', {
                name: label,
              })}
              onClick={onToggle}
            >
              {open ? t('trips.sheet.stage.close') : t('trips.sheet.stage.edit')}
            </Button>
            {total > 1 && (
              <ReorderControls
                index={index}
                total={total}
                showIndex={false}
                name={label}
                ids={{ up: stageElementId(stageKey, 'up'), down: stageElementId(stageKey, 'down') }}
                onMove={onMove}
              />
            )}
          </Group>
        </Stack>

        <Stack
          gap="xs"
          p="md"
          bg="light-dark(var(--mantine-color-gray-0), var(--mantine-color-dark-6))"
          style={{ flex: '1 1 400px', minWidth: 0 }}
        >
          {stage.routeSlug ? (
            <>
              <RoutePreviewCard
                large
                route={route}
                isLoading={isRouteLoading(stage.routeSlug)}
                actions={
                  <RouteQuickActions
                    teamSlug={team.slug}
                    routeSlug={stage.routeSlug}
                    canEdit={!!route?.permissions?.canEdit}
                    onEdit={() => gestures.openEdit(target, stage.routeSlug!)}
                    editLoading={gestures.editChecking === stage.routeSlug || gestures.busy}
                    onRemove={() => gestures.setTargetRoute(target, undefined)}
                    removeLabel={t('rides.routeActions.remove')}
                    testId={`stage-route-${index}`}
                  />
                }
              />
              <SheetRouteFinish
                slug={stage.routeSlug}
                target={target}
                first={index}
                routes={gestures}
                gap={{ start: gap.start, endIsLoop: false }}
              />
              <div>
                <Button
                  variant="light"
                  size="xs"
                  mih={touch}
                  aria-label={t('trips.sheet.stage.changeRouteNamed', { name: label })}
                  id={stageElementId(stageKey, 'route')}
                  data-testid={`sheet-route-${index}-change`}
                  loading={gestures.busy}
                  onClick={() => gestures.openPanel(target, 'changeBlock')}
                >
                  {t('rides.sheet.block.change')}
                </Button>
              </div>
            </>
          ) : (
            <>
              <Text fw={700}>{t('trips.sheet.stage.noRoute')}</Text>
              <Text size="sm" c="dimmed">
                {t('trips.sheet.stage.noRouteHint')}
              </Text>
              <div>
                <Button
                  variant="default"
                  leftSection={<IconRoute size={16} />}
                  aria-label={t('trips.sheet.stage.chooseRouteNamed', { name: label })}
                  id={stageElementId(stageKey, 'route')}
                  loading={gestures.busy}
                  onClick={() => gestures.openPanel(target, 'add')}
                >
                  {t('trips.sheet.stage.chooseRoute')}
                </Button>
              </div>
            </>
          )}
        </Stack>
      </Flex>

      {open && (
        <Box
          id={stageElementId(stageKey, 'panel')}
          p="md"
          style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}
          data-testid="stage-fields"
        >
          <StageFields
            stageKey={stageKey}
            index={index}
            stage={stage}
            zone={zone}
            label={label}
            form={form}
            teamSlug={team.slug}
            onDateChange={onDateChange}
            onRemove={onRemove}
          />
        </Box>
      )}
      {overlays}
    </Paper>
  )
}

function StageFields({
  stageKey,
  index,
  stage,
  zone,
  label,
  form,
  teamSlug,
  onDateChange,
  onRemove,
}: Pick<
  TripStageBlockProps,
  'stageKey' | 'index' | 'stage' | 'zone' | 'label' | 'form' | 'onDateChange' | 'onRemove'
> & { teamSlug: string }) {
  const { t } = useTranslation()
  const { config, decimalSeparator, speedToDisplay, speedFromDisplay } = useUnits()
  const [confirmingRemoval, setConfirmingRemoval] = useState(false)

  return (
    <Stack>
      <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
        <TextInput
          id={stageElementId(stageKey, 'name')}
          label={t('trips.create.form.stages.name.label')}
          placeholder={t('trips.create.form.stages.name.placeholder')}
          {...form.getInputProps(`stages.${index}.name`)}
        />
        <WallDateTimePicker
          label={t('trips.create.form.stages.date.label')}
          value={stage.dateTime}
          onChange={(wall) => {
            if (wall) onDateChange(wall)
          }}
          zone={zone}
        />
        <NumberInput
          label={t('trips.create.form.stages.speed.label')}
          placeholder={t('trips.create.form.stages.speed.placeholder', { unit: config.speedUnit })}
          min={0}
          suffix={` ${config.speedUnit}`}
          decimalSeparator={decimalSeparator}
          value={speedToDisplay(stage.averageSpeed) ?? ''}
          onChange={(val) =>
            form.setFieldValue(`stages.${index}.averageSpeed`, speedFromDisplay(val))
          }
          error={form.errors[`stages.${index}.averageSpeed`]}
        />
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
        <Stack gap={4}>
          <Text size="sm" fw={500}>
            {t('trips.create.form.stages.startPlace.label')}
          </Text>
          <PlaceSelect
            teamSlug={teamSlug}
            value={stage.startPlaceId}
            onChange={(placeId) => form.setFieldValue(`stages.${index}.startPlaceId`, placeId)}
            filterStart={true}
            placeholder={t('trips.create.form.stages.startPlace.placeholder')}
          />
        </Stack>
        <Stack gap={4}>
          <Text size="sm" fw={500}>
            {t('trips.create.form.stages.endPlace.label')}
          </Text>
          <PlaceSelect
            teamSlug={teamSlug}
            value={stage.endPlaceId}
            onChange={(placeId) => form.setFieldValue(`stages.${index}.endPlaceId`, placeId)}
            filterEnd={true}
            placeholder={t('trips.create.form.stages.endPlace.placeholder')}
          />
        </Stack>
      </SimpleGrid>

      <Stack gap={4}>
        <Text size="sm" fw={500}>
          {t('form.description')}
        </Text>
        <MediaEditor
          value={stage.media}
          onChange={(val) => form.setFieldValue(`stages.${index}.media`, val)}
          placeholder={t('trips.create.form.stages.description.placeholder')}
          minHeight="120px"
          ariaLabel={t('form.description')}
          teamSlug={teamSlug}
        />
      </Stack>

      <div>
        <Button
          variant="subtle"
          size="xs"
          mih={{ base: 44, sm: 0 }}
          color="danger"
          leftSection={<IconTrash size={14} />}
          aria-label={t('trips.sheet.stage.removeNamed', { name: label })}
          onClick={() => setConfirmingRemoval(true)}
        >
          {t('trips.sheet.stage.remove')}
        </Button>
      </div>
      <ConfirmDialog
        testId="stage-remove-dialog"
        isOpen={confirmingRemoval}
        onClose={() => setConfirmingRemoval(false)}
        onConfirm={() => {
          setConfirmingRemoval(false)
          onRemove()
        }}
        title={t('trips.sheet.stage.removeConfirm.title', { name: label })}
        message={t('trips.sheet.stage.removeConfirm.message')}
        confirmText={t('trips.sheet.stage.remove')}
        variant="danger"
      />
    </Stack>
  )
}
