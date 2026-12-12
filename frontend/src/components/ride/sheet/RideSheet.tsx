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
import { useGroupKeys } from './groupKeys'
import { carryGroupIds, invalidFields, namedGroups } from './rideAutosave'
import { RideSheetBlock } from './RideSheetBlock'
import { RideSheetFooter } from './RideSheetFooter'
import { SheetFinishField } from './SheetFinishField'
import { useRideAutosave } from './useRideAutosave'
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

  // Saving (WEB-253): a draft as it goes, a ride already out when asked; no `sheet`, the previous
  // form's single « Enregistrer »
  /** The questions about the routes the last save released (« Garder ce parcours ? »). */
  const asking = useRef<Promise<void>>(Promise.resolve())
  const mounted = useRef(true)
  // The draft exists: its routes are the ride's, leaving asks nothing about them
  const created = useRef(!!sheet.ride)
  if (sheet.ride) created.current = true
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
    auto: sheet.mode === 'draft',
    ride: sheet.ride,
    // The routes made here and named by the groups sent go with the save: the server marks them
    // as made for this ride (`createdRouteSlugs`), and `settle` only once it answered
    save: async (request, ctx) => {
      const slugs = routes.creation.unsentFor(request.groups)
      const ride = await sheet.save(
        slugs.length > 0 ? { ...request, createdRouteSlugs: slugs } : request,
        ctx
      )
      routes.creation.settle(slugs)
      return ride
    },
    onSaved: (ride: RideDto, sent, aligned) => {
      // The ids of the groups the server created go back in the form, or the next save makes them again
      carryGroupIds(sent.groups, ride.groups, form.getValues().groups).forEach((id, index) =>
        form.setFieldValue(`groups.${index}.id`, id)
      )
      // The removal of a route is saved: only now may « Le supprimer » delete it
      asking.current = routes.confirmSaved(ride.groups.map((group) => group.routeSlug))
      sheet.onSaved?.(ride, sent, aligned)
    },
    onCreated: (ride: RideDto) => {
      created.current = true
      // Left meanwhile (another form, another page): the address is no longer this sheet's to change
      if (mounted.current) sheet.onCreated?.(ride)
    },
    onRefused: sheet.onRefused,
  })
  const onDirtyChange = sheet.onDirtyChange
  useEffect(() => {
    onDirtyChange?.(autosave.dirty)
  }, [autosave.dirty, onDirtyChange])
  // Gone (another page): nothing of this sheet is left to lose
  const dirtyListener = useRef(onDirtyChange)
  dirtyListener.current = onDirtyChange
  useEffect(() => () => dirtyListener.current?.(false), [])
  // Left before the draft exists (docs/LEDGER_*.md WEB-260): no draft deletion will ever ask about
  // the routes made here, so the page's guard asks « Garder ce parcours ? » once leaving is decided
  const leaving = useRef({ routes, groups })
  leaving.current = { routes, groups }
  const onLeaveQuestions = sheet.onLeaveQuestions
  useEffect(() => {
    onLeaveQuestions?.({
      pending: () => {
        if (created.current) return false
        const { routes: here, groups: now } = leaving.current
        return (
          here.releaseWaiting() ||
          now.some(
            (group) =>
              !!group.routeSlug &&
              here.creation.isCreatedHere(group.routeSlug) &&
              here.creation.canDelete(group.routeSlug)
          )
        )
      },
      run: async () => {
        // Leaving: no draft may be created under the questions (it would name the routes asked about)
        autosave.halt()
        await autosave.whenIdle()
        if (created.current) return
        await leaving.current.routes.askAboutRoutes(
          form.getValues().groups.map((group) => group.routeSlug)
        )
      },
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- told once; everything is read live
  }, [onLeaveQuestions])
  // « Fermer »: a draft saves what waits first, and says what is still not saved to the page's guard
  const close = async () => {
    if (sheet.mode === 'draft') {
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
    setPublishing(true)
    const ride = await autosave.saveNow(
      sheet.mode === 'draft' ? { status: Status.PUBLISHED } : undefined
    )
    // The page leaves with the publication, and would take the questions with it
    if (ride) {
      await asking.current
      await routes.whenAnswered()
    }
    setPublishing(false)
    if (ride) sheet.onPublished(ride)
  }
  const deleteDraft = async () => {
    if (!sheet.ride) return
    // Out of the way of the questions about the routes
    setConfirmingDelete(false)
    setDeleting(true)
    try {
      // The ride first: a route deleted while the ride still names it would break the ride that
      // stays if the deletion fails (docs/LEDGER_*.md WEB-264)
      try {
        await sheet.onDeleteDraft()
      } catch {
        // Refused or failed (announced): the draft and its routes stay as they are
        return
      }
      autosave.halt()
      await routes.askAboutRoutes(groups.map((group) => group.routeSlug))
      sheet.onDeleted?.()
    } finally {
      setDeleting(false)
    }
  }
  // Renamed while a draft waits to be saved: it goes first, or its version would be stale
  const changeSlug = onSlugChange
    ? async (slug: string) => {
        if (sheet.mode === 'draft') {
          autosave.flush()
          await autosave.whenIdle()
        }
        await onSlugChange(slug)
      }
    : undefined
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
          onPublish={() => void publish()}
          onDiscard={() => {
            form.reset()
            form.clearErrors()
            setOpenGroup(null)
          }}
          onDeleteDraft={() => setConfirmingDelete(true)}
          onReload={sheet.onReload}
          onRetry={autosave.retry}
          onClose={() => void close()}
        />
        <ConfirmDialog
          testId="sheet-delete-dialog"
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
