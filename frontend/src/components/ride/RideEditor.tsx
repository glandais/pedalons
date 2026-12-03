import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import type { RideRequest } from '@/api/dto'
import { Stack, Group, Button, Text, Paper, Box } from '@mantine/core'
import { SlugEditor } from '../common/SlugEditor'
import { paths } from '@/config/paths'
import { ReorderControls } from '../common/ReorderControls'
import { RouteQuickActions } from '../route/RouteQuickActions'
import { RoutePreviewCard } from '../route/RoutePreview'
import { RouteGapNotice } from './RouteGapNotice'
import { RealignEndButton } from './RealignEndButton'
import { PracticeBadge } from './PracticeBadge'
import { RideRouteMenu } from './routeMenu/RideRouteMenu'
import type { RideFormProps } from './form/rideFormTypes'
import { useRideForm } from './form/useRideForm'
import { useRideFormDerived } from './form/useRideFormDerived'
import { useRideRouteActions } from './form/useRideRouteActions'
import { useRideGroupList } from './form/useRideGroupList'
import { rideGroupName } from './form/rideRouteSources'
import {
  RideDescriptionField,
  RideGroupFields,
  RidePublicationFields,
  RideTitleField,
  RideWhenWhereFields,
} from './form/RideFormFields'

export type RideEditorProps = RideFormProps

/**
 * The previous ride form, a single long column. Frozen: it is built on the modules of `./form`
 * that the ride sheet shares (docs/LEDGER_*.md WEB-249, WEB-256).
 */
export function RideEditor({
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
  reportDirty,
}: RideFormProps) {
  const { t } = useTranslation()
  const { form, zoneRef, leaderNames, rememberLeader } = useRideForm(
    initialValues,
    timezone ?? team.timezone,
    initialLeaders
  )
  const derived = useRideFormDerived({ form, team, teamSlug, timezone, initialValues, zoneRef })
  const dirty = form.isDirty()
  useEffect(() => reportDirty?.(dirty), [dirty, reportDirty])
  const groups = form.values.groups
  const groupName = (index: number) => rideGroupName(groups, index, t)
  const routes = useRideRouteActions({ form, team, teamSlug, derived, label: groupName })
  const groupList = useRideGroupList({ form, participantCounts })
  const { routesBySlug, isGroupRouteLoading, groupGap, groupTimesMention } = derived

  const handleSubmit = (values: RideRequest) => {
    onSubmit(values)
  }

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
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

        <RideDescriptionField form={form} teamSlug={teamSlug} isPending={isPending} />

        <RideWhenWhereFields form={form} teamSlug={teamSlug} derived={derived} />

        <RidePublicationFields
          form={form}
          team={team}
          teamSlug={teamSlug}
          allowedVisibilities={allowedVisibilities}
          isPending={isPending}
          rideZone={derived.rideZone}
        />

        {/* Groups */}
        <Stack gap="xs">
          <Group justify="space-between">
            <Group gap="xs" align="baseline">
              <Text size="sm" fw={500}>
                {t('rides.create.form.groups.label')}
              </Text>
              {/* Group times are wall times of the ride's zone too (docs/LEDGER_*.md API-60). */}
              {groupTimesMention && (
                <Text size="xs" c="dimmed">
                  {groupTimesMention}
                </Text>
              )}
            </Group>
            <Button variant="subtle" size="xs" onClick={() => groupList.add()}>
              {t('groups.add')}
            </Button>
          </Group>

          <Stack gap="sm">
            {groups.map((group, index) => (
              <Paper key={index} withBorder p="sm">
                <Group justify="space-between" mb="sm">
                  <Group gap="xs">
                    <ReorderControls
                      index={index}
                      total={groups.length}
                      onMove={(dir) => groupList.move(index, dir)}
                    />
                    <Text size="sm" fw={500}>
                      {groupName(index)}
                    </Text>
                    <PracticeBadge practice={group.practice} />
                  </Group>
                  <Button
                    variant="subtle"
                    size="xs"
                    color="danger"
                    onClick={() => groupList.remove(index)}
                  >
                    {t('rides.create.form.groups.remove')}
                  </Button>
                </Group>

                <RideGroupFields
                  form={form}
                  index={index}
                  team={team}
                  teamSlug={teamSlug}
                  leaderNames={leaderNames}
                  onLeaderPicked={(user) => {
                    rememberLeader(user)
                    form.setFieldValue(`groups.${index}.leaderId`, user.id)
                  }}
                />

                <Box
                  mt="sm"
                  pt="sm"
                  style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}
                >
                  <Group justify="space-between" mb={4}>
                    <Text size="xs" c="dimmed">
                      {t('rides.create.form.groups.route.label')}
                    </Text>
                    <Group gap="xs">
                      <RideRouteMenu
                        {...routes.routeMenuProps(
                          { indices: [index] },
                          `group-route-menu-${index}`
                        )}
                      />
                    </Group>
                  </Group>
                  {group.routeSlug ? (
                    <Stack gap="xs">
                      <RoutePreviewCard
                        route={routesBySlug.get(group.routeSlug)}
                        isLoading={isGroupRouteLoading(group.routeSlug)}
                        actions={
                          <RouteQuickActions
                            teamSlug={teamSlug}
                            routeSlug={group.routeSlug}
                            canEdit={!!routesBySlug.get(group.routeSlug)?.permissions?.canEdit}
                            onEdit={() => routes.openEdit(group.routeSlug ?? '')}
                            onRemove={() => routes.setTargetRoute({ indices: [index] }, undefined)}
                            removeLabel={t('rides.routeActions.remove')}
                            testId={`group-route-${index}`}
                          />
                        }
                      />
                      <RouteGapNotice
                        gap={groupGap(group.routeSlug)}
                        action={
                          groupGap(group.routeSlug)?.end !== undefined && (
                            <RealignEndButton
                              teamSlug={teamSlug}
                              routeSlug={group.routeSlug}
                              onRealign={(offer) =>
                                routes.openRealign(
                                  { indices: [index] },
                                  group.routeSlug ?? '',
                                  offer
                                )
                              }
                              testId={`group-route-${index}-realign`}
                            />
                          )
                        }
                      />
                    </Stack>
                  ) : (
                    <Text size="xs" c="dimmed" fs="italic">
                      {t('noRouteSelected')}
                    </Text>
                  )}
                </Box>
              </Paper>
            ))}
            {groups.length === 0 && (
              <Text size="sm" c="dimmed" fs="italic">
                {t('rides.create.form.groups.empty')}
              </Text>
            )}
          </Stack>
          <Text size="xs" c="dimmed">
            {t('rides.routeMenu.groupsHint')}
          </Text>
        </Stack>

        <Group justify="flex-end" pt="md">
          <Button variant="default" onClick={onCancel}>
            {cancelButtonText || t('actions.cancelAction')}
          </Button>
          <Button type="submit" disabled={isPending || !form.isValid()} loading={isPending}>
            {submitButtonText || t('actions.save')}
          </Button>
        </Group>

        {routes.modals}
        {groupList.confirmDialog}
      </Stack>
    </form>
  )
}
