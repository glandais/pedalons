import { useEffect, useState } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { Box, Button, Group, Stack, Text, Title } from '@mantine/core'
import { IconPlus } from '@tabler/icons-react'
import type { RideDto, RideRequest } from '@/api/dto'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { useDraftSheet } from '@/components/common/draft/useDraftSheet'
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
import { EarlyGroupNotice } from './EarlyGroupNotice'
import { blockOrder, groupBlocks, inBlockOrder } from './groupBlocks'
import { useGroupKeys } from './groupKeys'
import { carryGroupIds, invalidFields, namedGroups } from './rideAutosave'
import { RideSheetBlock } from './RideSheetBlock'
import { RideSheetFooter } from './RideSheetFooter'
import { SheetFinishField } from './SheetFinishField'
import { RIDE_AUTOSAVE } from './useRideAutosave'
import { useRecentFinishes } from './useRecentFinishes'
import { useSheetReveal } from './useSheetReveal'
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
 * their routes side by side, the announcement (docs/LEDGER_*.md WEB-249). The only ride form since
 * the previous one went (docs/LEDGER_*.md WEB-256).
 */
export function RideSheet({
  team,
  allowedVisibilities,
  teamSlug,
  initialValues,
  onCancel,
  currentSlug,
  onSlugChange,
  canEditSlug = false,
  initialLeaders,
  participantCounts,
  timezone,
  persistence: sheet,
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
  const groupKeys = useGroupKeys(groups)
  // A route change can leave a block's groups apart in the form (A r1, B, C r1): the sheet shows
  // them together, so the form takes the sheet's order — what is saved is what is seen. Not during
  // an import, which aims at indices.
  const order = blockOrder(groups)
  const inOrder = order.every((from, to) => from === to)
  // Where the page goes after an action that reorders or remounts blocks (WEB-262…)
  const reveal = useSheetReveal({ groupKeys, inOrder })
  const routes = useSheetRouteActions({
    form,
    team,
    teamSlug,
    derived,
    label,
    currentSlug,
    rideId: sheet.ride?.id,
    knownPlaces: finishes.known,
    reveal,
    groupKeys,
  })
  const groupList = useRideGroupList({ form, participantCounts, keepOne: true })
  const [openGroup, setOpenGroup] = useState<number | null>(null)
  const blocks = groupBlocks(groups, groupKeys)
  const importing = routes.busy
  reveal.busy.current = importing
  useEffect(() => {
    if (inOrder || importing) return
    form.setFieldValue('groups', inBlockOrder(form.values.groups))
    form.clearErrors()
    setOpenGroup(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `form` changes on every render
  }, [inOrder, importing])

  // Saving (WEB-253): a draft as it goes, a ride already out when asked
  const { ride: entity, ...persistence } = sheet
  const { creation } = routes
  const slugsOf = (list: RideRequest['groups']) => list.map((group) => group.routeSlug)
  const life = useDraftSheet<RideRequest, RideDto>({
    persistence: { ...persistence, entity },
    values: form.values,
    getValues: () => form.getValues(),
    valid: form.isValid(),
    ...RIDE_AUTOSAVE,
    routes: {
      unsent: (request) => creation.unsentFor(request.groups),
      settle: creation.settle,
      savedBy: (ride) => ride.groups.map((group) => group.routeSlug),
      confirmSaved: routes.confirmSaved,
      whenAnswered: routes.whenAnswered,
      askAbout: routes.askAboutRoutes,
      named: () => slugsOf(form.getValues().groups),
      // Once the draft exists its routes are the ride's: leaving asks nothing about them
      leftBehind: (exists) =>
        exists
          ? []
          : slugsOf(form.getValues().groups).filter(
              (slug) => !!slug && creation.isCreatedHere(slug) && creation.canDelete(slug)
            ),
      waiting: (exists) => !exists && routes.releaseWaiting(),
    },
    onStored: (ride, sent) =>
      // The ids of the groups the server created go back in the form, or the next save makes them again
      carryGroupIds(sent.groups, ride.groups, form.getValues().groups).forEach((id, index) =>
        form.setFieldValue(`groups.${index}.id`, id)
      ),
    onClose: onCancel,
  })
  const { autosave, publishing, deleting } = life
  const changeSlug = life.renaming(onSlugChange)
  const upcoming = team.enableRoutes
    ? namedGroups(groups).filter((group) => !group.routeSlug).length
    : 0

  return (
    <form
      // Saved as it goes or at « Publier »: Enter in a field only shows what is missing
      onSubmit={form.onSubmit(() => {})}
    >
      <Stack gap="xl">
        {/* What is typed while « Publier » is under way would be lost with the page: the fields wait */}
        <Box
          component="fieldset"
          disabled={publishing}
          style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
        >
          <Stack gap="xl">
            <Stack>
              {/* Leaving the name saves a draft that does not exist yet, without waiting for the pause */}
              <div onBlurCapture={() => autosave.flushSoon()}>
                <RideTitleField form={form} />
              </div>
              {currentSlug && changeSlug && (
                <SlugEditor
                  currentSlug={currentSlug}
                  baseUrl={paths.ride(teamSlug, '')}
                  onSlugChange={changeSlug}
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
                  dateExtra={<EarlyGroupNotice form={form} label={label} />}
                  endExtra={
                    <SheetFinishField form={form} recent={finishes.recent} routes={routes} />
                  }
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
                    id="sheet-add-group"
                    data-testid="sheet-add-group"
                    disabled={importing}
                    onClick={() => {
                      const index = groupList.add()
                      setOpenGroup(index)
                      reveal.request({
                        index,
                        part: 'name',
                        focus: true,
                        priority: 'last',
                      })
                    }}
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
                <RideDescriptionField form={form} teamSlug={teamSlug} />
                <RidePublicationFields
                  form={form}
                  team={team}
                  teamSlug={teamSlug}
                  allowedVisibilities={allowedVisibilities}
                  rideZone={derived.rideZone}
                />
              </Stack>
            </Box>
          </Stack>
        </Box>

        <RideSheetFooter
          mode={sheet.mode}
          status={sheet.ride?.status ?? form.values.status}
          // Deleting the draft moves its version, which the page reads again while the question
          // about its routes is on screen: not « modifiée ailleurs », this very deletion.
          state={deleting && autosave.state.kind === 'conflict' ? { kind: 'idle' } : autosave.state}
          dirty={autosave.dirty}
          valid={form.isValid()}
          missing={form.isValid() ? undefined : invalidFields(form.values)}
          exists={!!sheet.ride}
          groupsWithoutRoute={upcoming}
          busy={publishing || deleting}
          disabled={importing}
          onPublish={() => void life.publish()}
          onDiscard={() => {
            form.reset()
            form.clearErrors()
            setOpenGroup(null)
          }}
          onDeleteDraft={() => life.setConfirmingDelete(true)}
          onReload={sheet.onReload}
          onRetry={autosave.retry}
          onClose={() => void life.close()}
        />
        <ConfirmDialog
          testId="sheet-delete-dialog"
          isOpen={life.confirmingDelete}
          onClose={() => !deleting && life.setConfirmingDelete(false)}
          onConfirm={() => void life.deleteDraft()}
          title={t('rides.sheet.footer.deleteDraft')}
          message={t('rides.sheet.footer.deleteConfirm')}
          confirmText={t('actions.delete')}
          variant="danger"
          isLoading={deleting}
        />

        {routes.overlays}
        {groupList.confirmDialog}
      </Stack>
    </form>
  )
}
