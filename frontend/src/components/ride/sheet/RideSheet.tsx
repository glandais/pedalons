import { useEffect, useState } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { Box, Button, Group, Stack, Text, Title } from '@mantine/core'
import { IconPlus } from '@tabler/icons-react'
import type { RideRequest } from '@/api/dto'
import { paths } from '@/config/paths'
import { groupTitle } from '@/utils/groupTitle'
import { SlugEditor } from '../../common/SlugEditor'
import type { RideFormProps } from '../form/rideFormTypes'
import {
  RideDescriptionField,
  RidePublicationFields,
  RideTitleField,
  RideWhenWhereFields,
} from '../form/RideFormFields'
import { rideGroupName } from '../form/rideRouteSources'
import { useRideForm } from '../form/useRideForm'
import { useRideFormDerived } from '../form/useRideFormDerived'
import { useRideGroupList } from '../form/useRideGroupList'
import { blockOrder, groupBlocks, inBlockOrder } from './groupBlocks'
import { RideSheetBlock } from './RideSheetBlock'
import { SheetFinishField } from './SheetFinishField'
import { useRecentFinishes } from './useRecentFinishes'
import { useSheetRouteActions } from './useSheetRouteActions'

/** A ride always has a group: one without any gets « Groupe 1 ». */
function withAtLeastOneGroup(values: RideRequest, t: TFunction) {
  return values.groups.length
    ? { ...values, groups: inBlockOrder(values.groups) }
    : {
        ...values,
        groups: [{ name: t('rides.create.form.groups.defaultName', { number: 1 }) }],
      }
}

/**
 * « La feuille de sortie »: the ride form in three blocks without tabs — when and where, groups and
 * their routes side by side, the announcement. Same props and same request as `RideEditor`
 * (docs/LEDGER_*.md WEB-249).
 */
export function RideSheet({
  team,
  allowedVisibilities,
  teamSlug,
  initialValues,
  onSubmit,
  onCancel,
  isPending,
  submitButtonText,
  cancelButtonText,
  currentSlug,
  onSlugChange,
  canEditSlug = false,
  initialLeaders,
  participantCounts,
  timezone,
}: RideFormProps) {
  const { t } = useTranslation()
  const [initial] = useState(() => withAtLeastOneGroup(initialValues, t))
  const { form, zoneRef, leaderNames, rememberLeader } = useRideForm(
    initial,
    timezone ?? team.timezone,
    initialLeaders
  )
  const derived = useRideFormDerived({
    form,
    team,
    teamSlug,
    timezone,
    initialValues: initial,
    zoneRef,
  })
  const groups = form.values.groups
  const label = (i: number) => groupTitle(rideGroupName(groups, i, t), t)
  const finishes = useRecentFinishes(teamSlug, form.values.startPlaceId)
  const routes = useSheetRouteActions({
    form,
    team,
    teamSlug,
    derived,
    label,
    currentSlug,
    knownPlaces: finishes.known,
  })
  const groupList = useRideGroupList({ form, participantCounts, keepOne: true })
  const [openGroup, setOpenGroup] = useState<number | null>(null)
  const blocks = groupBlocks(groups)
  // A route change can leave a block's groups apart in the form (A r1, B, C r1): the sheet shows
  // them together, so the form takes the sheet's order — what is saved is what is seen. Not during
  // an import, which aims at indices.
  const order = blockOrder(groups)
  const inOrder = order.every((from, to) => from === to)
  const importing = routes.busy
  useEffect(() => {
    if (inOrder || importing) return
    form.setFieldValue('groups', inBlockOrder(form.values.groups))
    form.clearErrors()
    setOpenGroup(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `form` changes on every render
  }, [inOrder, importing])

  return (
    <form onSubmit={form.onSubmit((values) => onSubmit(values))}>
      <Stack gap="xl">
        <Stack>
          <RideTitleField form={form} />
          {currentSlug && onSlugChange && (
            <SlugEditor
              currentSlug={currentSlug}
              baseUrl={paths.ride(teamSlug, '')}
              onSlugChange={onSlugChange}
              disabled={!canEditSlug}
            />
          )}
        </Stack>

        <Box component="section">
          <Title order={2} size="h3" mb="sm">
            {t('rides.sheet.whenWhere.title')}
          </Title>
          <Stack>
            <RideWhenWhereFields
              form={form}
              teamSlug={teamSlug}
              derived={derived}
              endExtra={<SheetFinishField form={form} recent={finishes.recent} routes={routes} />}
            />
          </Stack>
        </Box>

        <Box component="section">
          <Group gap="xs" align="baseline" mb="xs">
            <Title order={2} size="h3">
              {t('rides.sheet.groups.title')}
            </Title>
            {derived.groupTimesMention && (
              <Text size="xs" c="dimmed">
                {derived.groupTimesMention}
              </Text>
            )}
          </Group>
          <Text size="sm" c="dimmed" mb="sm">
            {t('rides.sheet.groups.hint')}
          </Text>
          <Stack gap="md">
            {blocks.map((block) => (
              <RideSheetBlock
                key={block.key}
                block={block}
                team={team}
                teamSlug={teamSlug}
                form={form}
                derived={derived}
                routes={routes}
                blocks={blocks}
                groupList={groupList}
                label={label}
                openGroup={openGroup}
                onOpenGroup={setOpenGroup}
                leaderNames={leaderNames}
                rememberLeader={rememberLeader}
              />
            ))}
            {groups.length === 1 && (
              <Text size="xs" c="dimmed">
                {t('rides.sheet.groups.single')}
              </Text>
            )}
            <div>
              <Button
                variant="default"
                leftSection={<IconPlus size={16} />}
                data-testid="sheet-add-group"
                disabled={importing}
                onClick={() => setOpenGroup(groupList.add())}
              >
                {t('groups.add')}
              </Button>
            </div>
          </Stack>
        </Box>

        <Box component="section">
          <Title order={2} size="h3" mb="sm">
            {t('rides.sheet.announcement.title')}
          </Title>
          <Stack>
            <RideDescriptionField form={form} teamSlug={teamSlug} isPending={isPending} />
            <RidePublicationFields
              form={form}
              team={team}
              teamSlug={teamSlug}
              allowedVisibilities={allowedVisibilities}
              isPending={isPending}
              rideZone={derived.rideZone}
            />
          </Stack>
        </Box>

        <Group justify="flex-end" pt="md">
          <Button variant="default" onClick={onCancel}>
            {cancelButtonText || t('actions.cancelAction')}
          </Button>
          <Button type="submit" disabled={isPending || !form.isValid()} loading={isPending}>
            {submitButtonText || t('actions.save')}
          </Button>
        </Group>

        {routes.overlays}
        {groupList.confirmDialog}
      </Stack>
    </form>
  )
}
