import type { ReactNode } from 'react'
import type { UseFormReturnType } from '@mantine/form'
import { useTranslation } from 'react-i18next'
import { ActionIcon, Box, NumberInput, SimpleGrid, Stack, Text, TextInput } from '@mantine/core'
import { TimeInput } from '@mantine/dates'
import { IconX } from '@tabler/icons-react'
import { Status, Visibility } from '@/api/dto'
import type { PublicUserDto, RideRequest, TeamDetailDto } from '@/api/dto'
import { useUnits } from '@/hooks/useUnits'
import { TagPicker } from '@/components/tag'
import { VisibilitySelector } from '@/components/visibility/VisibilitySelector'
import { allowedVisibilitiesFor } from '@/components/visibility/visibilityLabels'
import { WallDateTimePicker } from '@/components/common/WallDateTimePicker'
import { MediaEditor } from '../../common/MediaEditor'
import { PlaceSelect } from '../../common/PlaceSelect'
import { PracticeSelect } from '../PracticeSelect'
import { GroupLeaderField } from './GroupLeaderField'
import { RideFormWeather } from '../RideFormWeather'
import type { RideFormDerived } from './useRideFormDerived'
import { groupNameId } from '../sheet/groupBlocks'

// Every component here returns a fragment: the fields stay direct children of the sheet's own
// stack.

type RideForm = UseFormReturnType<RideRequest>

export function RideTitleField({ form }: { form: RideForm }) {
  const { t } = useTranslation()
  return (
    <TextInput
      label={
        <>
          {t('rides.create.form.title.label')}{' '}
          <Text span c="red">
            *
          </Text>
        </>
      }
      placeholder={t('rides.create.form.title.placeholder')}
      {...form.getInputProps('name')}
    />
  )
}

export function RideDescriptionField({ form, teamSlug }: { form: RideForm; teamSlug: string }) {
  const { t } = useTranslation()
  return (
    <Stack gap="xs">
      <Text size="sm" fw={500}>
        {t('form.description')}
      </Text>
      <MediaEditor
        value={form.values.media}
        onChange={(val) => form.setFieldValue('media', val)}
        placeholder={t('rides.create.form.description.placeholder')}
        minHeight="150px"
        ariaLabel={t('form.description')}
        teamSlug={teamSlug}
      />
    </Stack>
  )
}

/** The date, the two places and the forecast at departure. */
export function RideWhenWhereFields({
  form,
  teamSlug,
  derived,
  dateExtra,
  endExtra,
}: {
  form: RideForm
  teamSlug: string
  derived: RideFormDerived
  /** Under the date: the ride sheet's flag of a group leaving before it (docs/LEDGER_*.md WEB-404). */
  dateExtra?: ReactNode
  /** Under the finish place: the ride sheet's shortcuts and realignment (docs/LEDGER_*.md WEB-251). */
  endExtra?: ReactNode
}) {
  const { t } = useTranslation()
  const { rideZone, weatherAt } = derived
  return (
    <>
      <WallDateTimePicker
        label={
          <>
            {t('startDateTime')}{' '}
            <Text span c="red">
              *
            </Text>
          </>
        }
        value={form.values.dateTime}
        onChange={(wall) => {
          if (wall) form.setFieldValue('dateTime', wall)
        }}
        zone={rideZone}
        error={form.errors.dateTime}
      />
      {dateExtra}

      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <Stack gap="xs">
          <Text size="sm" fw={500}>
            {t('rides.create.form.startPlace.label')}
          </Text>
          <PlaceSelect
            teamSlug={teamSlug}
            value={form.values.startPlaceId}
            onChange={(placeId) => form.setFieldValue('startPlaceId', placeId)}
            filterStart={true}
            placeholder={t('rides.create.form.startPlace.placeholder')}
          />
        </Stack>
        <Stack gap="xs">
          <Text size="sm" fw={500}>
            {t('rides.create.form.endPlace.label')}
          </Text>
          <PlaceSelect
            teamSlug={teamSlug}
            value={form.values.endPlaceId}
            onChange={(placeId) => form.setFieldValue('endPlaceId', placeId)}
            filterEnd={true}
            placeholder={t('rides.create.form.endPlace.placeholder')}
          />
          {endExtra}
        </Stack>
      </SimpleGrid>

      {weatherAt && (
        <RideFormWeather
          state={derived.weather}
          source={derived.weatherSource}
          routeName={derived.firstGroupRoute?.name}
          at={weatherAt.toISOString()}
          zone={rideZone}
        />
      )}
    </>
  )
}

/** Tags, visibility and the scheduled publication. The status is the sheet's foot (« Publier »). */
export function RidePublicationFields({
  form,
  team,
  teamSlug,
  allowedVisibilities,
  rideZone,
}: {
  form: RideForm
  team: TeamDetailDto
  teamSlug: string
  allowedVisibilities?: Visibility[]
  rideZone: string
}) {
  const { t } = useTranslation()
  return (
    <>
      <TagPicker
        teamSlug={teamSlug}
        type="RIDE"
        value={form.values.tagIds}
        onChange={(ids) => form.setFieldValue('tagIds', ids)}
      />

      <VisibilitySelector
        allowed={allowedVisibilities ?? allowedVisibilitiesFor(team, 'ride')}
        value={form.values.visibility}
        onChange={(v) => form.setFieldValue('visibility', v)}
        error={form.errors.visibility}
        teamPrivate={team.visibility === Visibility.TEAM}
      />

      {form.values.status === Status.DRAFT && (
        <WallDateTimePicker
          label={t('rides.create.form.publishAt.label')}
          description={t('form.publishAtHint')}
          value={form.values.publishAt}
          onChange={(wall) => form.setFieldValue('publishAt', wall)}
          zone={rideZone}
          error={form.errors.publishAt}
          clearable
        />
      )}
    </>
  )
}

/** The inputs of one group: name, time, speed, capacity, practice and leader. Not its route. */
export function RideGroupFields({
  form,
  index,
  team,
  teamSlug,
  leaderNames,
  onLeaderPicked,
}: {
  form: RideForm
  index: number
  team: TeamDetailDto
  teamSlug: string
  leaderNames: Record<string, PublicUserDto>
  onLeaderPicked: (user: PublicUserDto) => void
}) {
  const { t } = useTranslation()
  const { config, decimalSeparator, speedToDisplay, speedFromDisplay } = useUnits()
  const group = form.values.groups[index]
  if (!group) return null
  return (
    <>
      <SimpleGrid cols={{ base: 1, xs: 2 }} spacing={{ base: 'xs', sm: 'xs' }}>
        <TextInput
          id={groupNameId(index)}
          label={t('rides.sheet.field.name')}
          placeholder={t('rides.create.form.groups.name.placeholder')}
          {...form.getInputProps(`groups.${index}.name`)}
        />
        <Box pos="relative">
          <TimeInput
            label={t('rides.sheet.field.time')}
            description={group.time ? undefined : t('rides.sheet.field.timeOfRide')}
            value={form.values.groups[index]?.time || ''}
            onChange={(e) =>
              form.setFieldValue(`groups.${index}.time`, e.currentTarget.value || undefined)
            }
            rightSection={
              group.time ? (
                <ActionIcon
                  variant="subtle"
                  size="sm"
                  aria-label={t('rides.sheet.field.clearTime')}
                  onClick={() => form.setFieldValue(`groups.${index}.time`, undefined)}
                >
                  <IconX size={14} />
                </ActionIcon>
              ) : undefined
            }
          />
        </Box>
        <NumberInput
          label={t('rides.sheet.field.speed')}
          placeholder={t('rides.create.form.groups.speed.placeholder', {
            unit: config.speedUnit,
          })}
          min={0}
          suffix={` ${config.speedUnit}`}
          decimalSeparator={decimalSeparator}
          value={speedToDisplay(form.values.groups[index]?.averageSpeed) ?? ''}
          onChange={(val) =>
            form.setFieldValue(`groups.${index}.averageSpeed`, speedFromDisplay(val))
          }
        />
        {team.enableGroupCapacity && (
          <NumberInput
            label={t('rides.sheet.field.capacity')}
            placeholder={t('rides.create.form.groups.maxParticipants.placeholder')}
            min={1}
            value={form.values.groups[index]?.maxParticipants ?? ''}
            onChange={(val) =>
              form.setFieldValue(
                `groups.${index}.maxParticipants`,
                val === '' ? undefined : Number(val)
              )
            }
          />
        )}
      </SimpleGrid>

      <Box mt="sm">
        <PracticeSelect
          withHint
          value={group.practice}
          onChange={(p) => form.setFieldValue(`groups.${index}.practice`, p)}
          data-testid={`group-practice-${index}`}
        />
      </Box>

      {team.enableGroupLeader && (
        <GroupLeaderField
          teamSlug={teamSlug}
          leaderId={group.leaderId}
          leaderNames={leaderNames}
          onPick={onLeaderPicked}
          onClear={() => form.setFieldValue(`groups.${index}.leaderId`, undefined)}
        />
      )}
    </>
  )
}
