import { VisibilitySelector } from '@/components/visibility/VisibilitySelector'
import { allowedVisibilitiesFor } from '@/components/visibility/visibilityLabels'
import { Visibility } from '@/api/dto'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useForm } from '@mantine/form'
import { zodFormValidator } from '@/lib/formUtils'
import { useUnits } from '@/hooks/useUnits'
import {
  TextInput,
  Radio,
  Stack,
  Group,
  Button,
  Text,
  Paper,
  SimpleGrid,
  NumberInput,
  ActionIcon,
  Box,
} from '@mantine/core'
import { TimeInput } from '@mantine/dates'
import { IconX } from '@tabler/icons-react'
import { ReorderControls } from '../common/ReorderControls'
import { MarkdownEditor } from '../common/MarkdownEditor'
import type {
  PublicUserDto,
  RideTemplateGroupDto,
  RideTemplateRequest,
  TeamDetailDto,
} from '@/api/dto'
import { useRoutesBulk } from '@/hooks/useRoutesBulk'
import { GroupLeaderField } from '@/components/ride/form/GroupLeaderField'
import { RoutePickerModal } from '@/components/route/RoutePickerModal'
import { CreateTemplateBody } from '@/api/zod/ride-templates/ride-templates.zod'
import { TagPicker } from '@/components/tag'
import { PracticeBadge } from '@/components/ride/PracticeBadge'
import { PracticeSelect } from '@/components/ride/PracticeSelect'
import { PlaceSelect } from '../common/PlaceSelect'

interface RideTemplateEditorProps {
  team: TeamDetailDto
  /**
   * The visibilities this content may take, from the entity being edited
   * (`permissions.allowedVisibilities`); the team's list for its kind when absent (creation).
   */
  allowedVisibilities?: Visibility[]
  teamSlug: string
  initialValues: RideTemplateRequest
  /** The template's stored groups: its captains' names, and what it can no longer use. */
  storedGroups?: RideTemplateGroupDto[]
  onSubmit: (data: RideTemplateRequest) => void | Promise<void>
  onCancel: () => void
  isPending: boolean
  submitButtonText?: string
}

export function RideTemplateEditor({
  team,
  allowedVisibilities,
  teamSlug,
  initialValues,
  storedGroups,
  onSubmit,
  onCancel,
  isPending,
  submitButtonText,
}: RideTemplateEditorProps) {
  const { t } = useTranslation()
  const { config, decimalSeparator, speedToDisplay, speedFromDisplay } = useUnits()

  const form = useForm<RideTemplateRequest>({
    validate: zodFormValidator<RideTemplateRequest>(CreateTemplateBody),
    initialValues,
    validateInputOnChange: true,
  })

  const groups = form.values.groups

  const [leaderNames, setLeaderNames] = useState<Record<string, PublicUserDto>>(() =>
    Object.fromEntries(
      (storedGroups ?? []).flatMap((g) => (g.leader ? [[g.leader.id, g.leader]] : []))
    )
  )
  // The index of the group whose route is being picked
  const [picking, setPicking] = useState<number | null>(null)
  const [pickedRouteNames, setPickedRouteNames] = useState<Record<string, string>>({})
  const routeSlugs = Array.from(
    new Set(groups.map((g) => g.routeSlug).filter((s): s is string => !!s))
  ).sort()
  const { data: bulk } = useRoutesBulk(teamSlug, { slug: routeSlugs, geometry: false })
  const routeName = (slug: string) =>
    bulk?.routes.find((r) => r.slug === slug)?.name ?? pickedRouteNames[slug] ?? slug

  const handleAddGroup = () => {
    form.insertListItem('groups', {
      name: t('rideTemplates.form.groups.defaultName', { number: groups.length + 1 }),
    })
  }

  const handleRemoveGroup = (index: number) => {
    form.removeListItem('groups', index)
  }

  const handleMoveGroup = (index: number, direction: 'up' | 'down') => {
    const newIndex = direction === 'up' ? index - 1 : index + 1
    if (newIndex >= 0 && newIndex < groups.length) {
      form.reorderListItem('groups', { from: index, to: newIndex })
    }
  }

  const handleSubmit = (values: RideTemplateRequest) => {
    onSubmit(values)
  }

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack>
        <TextInput
          label={
            <>
              {t('rideTemplates.form.name.label')}{' '}
              <Text span c="red">
                *
              </Text>
            </>
          }
          placeholder={t('rideTemplates.form.name.placeholder')}
          {...form.getInputProps('name')}
        />

        <Stack gap="xs">
          <Text size="sm" fw={500}>
            {t('form.description')}
          </Text>
          <MarkdownEditor
            value={form.values.markdown || ''}
            onChange={(val) => form.setFieldValue('markdown', val)}
            placeholder={t('form.description')}
            minHeight="150px"
            disabled={isPending}
            ariaLabel={t('form.description')}
          />
        </Stack>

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
          </Stack>
        </SimpleGrid>

        <NumberInput
          label={t('rideTemplates.form.nextNumber.label')}
          description={t('rideTemplates.form.nextNumber.description')}
          placeholder={t('rideTemplates.form.nextNumber.placeholder')}
          min={0}
          allowDecimal={false}
          allowNegative={false}
          value={form.values.nextNumber ?? ''}
          onChange={(val) => form.setFieldValue('nextNumber', val === '' ? undefined : Number(val))}
          disabled={isPending}
        />

        <TagPicker
          teamSlug={teamSlug}
          type="RIDE"
          value={form.values.tagIds}
          onChange={(ids) => form.setFieldValue('tagIds', ids)}
          disabled={isPending}
        />

        <VisibilitySelector
          allowed={allowedVisibilities ?? allowedVisibilitiesFor(team, 'rideTemplate')}
          value={form.values.visibility}
          onChange={(v) => form.setFieldValue('visibility', v)}
          error={form.errors.visibility}
          teamPrivate={team.visibility === Visibility.TEAM}
          disabled={isPending}
        />

        <Radio.Group label={t('form.status')} {...form.getInputProps('status')}>
          <Stack gap="xs" mt="xs">
            <Radio value="DRAFT" label={t('status.DRAFT')} />
            <Radio value="PUBLISHED" label={t('status.PUBLISHED')} />
            <Radio value="CANCELLED" label={t('status.CANCELLED')} />
          </Stack>
        </Radio.Group>

        {/* Groups */}
        <Stack gap="xs">
          <Group justify="space-between">
            <Text size="sm" fw={500}>
              {t('rides.create.form.groups.label')}
            </Text>
            <Button variant="subtle" size="xs" onClick={handleAddGroup}>
              {t('groups.add')}
            </Button>
          </Group>

          <Stack gap="sm">
            {groups.map((group, index) => {
              const stored = storedGroups?.find((g) => g.id === group.id)
              return (
                <Paper key={index} withBorder p="sm">
                  <Group justify="space-between" mb="sm">
                    <Group gap="xs">
                      <ReorderControls
                        index={index}
                        total={groups.length}
                        onMove={(dir) => handleMoveGroup(index, dir)}
                      />
                      <Text size="sm" fw={500}>
                        {group.name ||
                          t('rides.create.form.groups.defaultName', { number: index + 1 })}
                      </Text>
                      <PracticeBadge practice={group.practice} />
                    </Group>
                    <Button
                      variant="subtle"
                      size="xs"
                      color="danger"
                      onClick={() => handleRemoveGroup(index)}
                    >
                      {t('rides.create.form.groups.remove')}
                    </Button>
                  </Group>

                  <SimpleGrid cols={{ base: 1, sm: 4 }} spacing="xs">
                    <TextInput
                      placeholder={t('rides.create.form.groups.name.placeholder')}
                      {...form.getInputProps(`groups.${index}.name`)}
                    />
                    <Box pos="relative">
                      <TimeInput
                        value={form.values.groups[index]?.time || ''}
                        onChange={(e) =>
                          form.setFieldValue(
                            `groups.${index}.time`,
                            e.currentTarget.value || undefined
                          )
                        }
                      />
                      {group.time && (
                        <ActionIcon
                          variant="subtle"
                          size="sm"
                          pos="absolute"
                          right={30}
                          top="50%"
                          style={{ transform: 'translateY(-50%)' }}
                          onClick={() => form.setFieldValue(`groups.${index}.time`, undefined)}
                        >
                          <IconX size={14} />
                        </ActionIcon>
                      )}
                    </Box>
                    <NumberInput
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
                  <Box mt="sm" maw={{ sm: 260 }}>
                    <PracticeSelect
                      value={form.values.groups[index]?.practice}
                      onChange={(p) => form.setFieldValue(`groups.${index}.practice`, p)}
                      data-testid={`template-group-practice-${index}`}
                    />
                  </Box>

                  <Box mt="sm" data-testid={`template-group-route-${index}`}>
                    <Text size="xs" c="dimmed" mb={4}>
                      {t('rides.create.form.groups.route.label')}
                    </Text>
                    <Group gap="xs">
                      {group.routeSlug && (
                        <Text size="sm" style={{ flex: 1, minWidth: 0 }} truncate>
                          {routeName(group.routeSlug)}
                        </Text>
                      )}
                      <Button variant="default" size="xs" onClick={() => setPicking(index)}>
                        {t('routes.picker.title')}
                      </Button>
                      {group.routeSlug && (
                        <Button
                          variant="subtle"
                          size="xs"
                          color="danger"
                          onClick={() => form.setFieldValue(`groups.${index}.routeSlug`, undefined)}
                        >
                          {t('rideTemplates.form.groups.clearRoute')}
                        </Button>
                      )}
                    </Group>
                    <Text size="xs" c="dimmed" mt={4}>
                      {t('rideTemplates.form.groups.routeHint')}
                    </Text>
                    {stored?.routeUnavailable && !group.routeSlug && (
                      <Text size="xs" mt={4} data-testid={`template-group-route-lost-${index}`}>
                        {t('rideTemplates.form.groups.routeUnavailable')}
                      </Text>
                    )}
                  </Box>

                  {team.enableGroupLeader && (
                    <>
                      <GroupLeaderField
                        teamSlug={teamSlug}
                        leaderId={group.leaderId}
                        leaderNames={leaderNames}
                        onPick={(user) => {
                          setLeaderNames((names) => ({ ...names, [user.id]: user }))
                          form.setFieldValue(`groups.${index}.leaderId`, user.id)
                        }}
                        onClear={() => form.setFieldValue(`groups.${index}.leaderId`, undefined)}
                      />
                      {stored?.leaderUnavailable && !group.leaderId && (
                        <Text size="xs" mt={4} data-testid={`template-group-leader-lost-${index}`}>
                          {t('rideTemplates.form.groups.leaderUnavailable')}
                        </Text>
                      )}
                    </>
                  )}
                </Paper>
              )
            })}
            {groups.length === 0 && (
              <Text size="sm" c="dimmed" fs="italic">
                {t('rides.create.form.groups.empty')}
              </Text>
            )}
          </Stack>
          <Text size="xs" c="dimmed">
            {t('rides.create.form.groups.hint')}
          </Text>
        </Stack>

        <Group justify="flex-end" pt="md">
          <Button variant="default" onClick={onCancel} disabled={isPending}>
            {t('actions.cancelAction')}
          </Button>
          <Button type="submit" disabled={isPending || !form.isValid()} loading={isPending}>
            {submitButtonText || t('actions.save')}
          </Button>
        </Group>
      </Stack>
      <RoutePickerModal
        isOpen={picking !== null}
        onClose={() => setPicking(null)}
        teamSlug={teamSlug}
        selectedRouteSlug={picking === null ? undefined : groups[picking]?.routeSlug}
        onSelect={(route) => {
          if (picking === null) return
          if (route) setPickedRouteNames((names) => ({ ...names, [route.slug]: route.name }))
          form.setFieldValue(`groups.${picking}.routeSlug`, route?.slug)
          setPicking(null)
        }}
      />
    </form>
  )
}
