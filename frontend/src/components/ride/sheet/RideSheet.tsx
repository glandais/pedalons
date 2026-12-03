import { useEffect, useRef, useState } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { Box, Button, Group, Stack, Text, Title } from '@mantine/core'
import { IconPlus } from '@tabler/icons-react'
import { Status } from '@/api/dto'
import type { RideDto, RideRequest } from '@/api/dto'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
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
import { carryGroupIds, namedGroups } from './rideAutosave'
import { RideSheetBlock } from './RideSheetBlock'
import { RideSheetFooter } from './RideSheetFooter'
import { SheetFinishField } from './SheetFinishField'
import { moveCreatedHere, forgetCreatedHere } from './sheetMemory'
import { useRideAutosave } from './useRideAutosave'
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
  const routes = useSheetRouteActions({
    form,
    team,
    teamSlug,
    derived,
    label,
    currentSlug,
    rideId: sheet?.ride?.id,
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

  // Saving (WEB-253): a draft as it goes, a ride already out when asked; no `sheet`, the previous
  // form's single « Enregistrer »
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const autosave = useRideAutosave({
    values: form.values,
    getValues: () => form.getValues(),
    valid: form.isValid(),
    auto: sheet?.mode === 'draft',
    ride: sheet?.ride,
    save: sheet?.save ?? (() => Promise.reject(new Error('no saving'))),
    onSaved: (ride: RideDto, sent, aligned) => {
      // The ids of the groups the server created go back in the form, or the next save makes them again
      carryGroupIds(sent.groups, ride.groups, form.getValues().groups).forEach((id, index) =>
        form.setFieldValue(`groups.${index}.id`, id)
      )
      sheet?.onSaved?.(ride, sent, aligned)
    },
    onCreated: (ride: RideDto) => {
      moveCreatedHere(ride.id)
      // Left meanwhile (another form, another page): the address is no longer this sheet's to change
      if (mounted.current) sheet?.onCreated?.(ride)
    },
    onRefused: sheet?.onRefused,
  })
  const onDirtyChange = sheet?.onDirtyChange
  useEffect(() => {
    onDirtyChange?.(autosave.dirty)
  }, [autosave.dirty, onDirtyChange])
  // Gone (the previous form took over): nothing of this sheet is left to lose
  const dirtyListener = useRef(onDirtyChange)
  dirtyListener.current = onDirtyChange
  useEffect(() => () => dirtyListener.current?.(false), [])
  // « Fermer »: a draft saves what waits first, and says what is still not saved to the page's guard
  const close = async () => {
    if (sheet?.mode === 'draft') {
      autosave.flush()
      await autosave.whenIdle()
      onDirtyChange?.(autosave.unsaved())
    }
    onCancel()
  }
  const [publishing, setPublishing] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const publish = async () => {
    if (!sheet) return
    setPublishing(true)
    const ride = await autosave.saveNow(
      sheet.mode === 'draft' ? { status: Status.PUBLISHED } : undefined
    )
    setPublishing(false)
    if (ride) sheet.onPublished(ride)
  }
  const deleteDraft = async () => {
    if (!sheet?.ride) return
    // Out of the way of the questions about the routes
    setConfirmingDelete(false)
    setDeleting(true)
    try {
      await routes.askAboutRoutes(groups.map((group) => group.routeSlug))
      await sheet.onDeleteDraft()
      forgetCreatedHere(sheet.ride.id)
    } finally {
      setDeleting(false)
    }
  }
  const upcoming = team.enableRoutes
    ? namedGroups(groups).filter((group) => !group.routeSlug).length
    : 0

  return (
    <form
      onSubmit={form.onSubmit((values) => {
        if (!sheet) void onSubmit(values)
      })}
    >
      <Stack gap="xl">
        <Stack>
          {/* Leaving the name saves a draft that does not exist yet, without waiting for the pause */}
          <div onBlurCapture={() => autosave.flushSoon()}>
            <RideTitleField form={form} />
          </div>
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
              showStatus={!sheet}
            />
          </Stack>
        </Box>

        {sheet ? (
          <RideSheetFooter
            mode={sheet.mode}
            status={sheet.ride?.status ?? form.values.status}
            state={autosave.state}
            dirty={autosave.dirty}
            valid={form.isValid()}
            exists={!!sheet.ride}
            groupsWithoutRoute={upcoming}
            busy={publishing || deleting}
            disabled={importing}
            onPublish={() => void publish()}
            onDiscard={() => {
              form.reset()
              form.clearErrors()
              setOpenGroup(null)
            }}
            onDeleteDraft={() => setConfirmingDelete(true)}
            onReload={sheet.onReload}
            onClose={() => void close()}
          />
        ) : (
          <Group justify="flex-end" pt="md">
            <Button variant="default" onClick={onCancel}>
              {cancelButtonText || t('actions.cancelAction')}
            </Button>
            <Button type="submit" disabled={isPending || !form.isValid()} loading={isPending}>
              {submitButtonText || t('actions.save')}
            </Button>
          </Group>
        )}
        <ConfirmDialog
          isOpen={confirmingDelete}
          onClose={() => !deleting && setConfirmingDelete(false)}
          onConfirm={() => void deleteDraft()}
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
