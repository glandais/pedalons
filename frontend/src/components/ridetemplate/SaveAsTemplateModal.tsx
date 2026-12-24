import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import {
  Alert,
  Button,
  Center,
  Checkbox,
  Group,
  Loader,
  Modal,
  NumberInput,
  Stack,
  Text,
  TextInput,
} from '@mantine/core'
import type { RideDto } from '@/api/dto'
import { getGetRideQueryKey, useGetRide, useUpdateRide } from '@/api/endpoints/rides/rides'
import {
  getListTemplatesQueryKey,
  useCreateTemplate,
  useListTemplates,
  useUpdateTemplate,
} from '@/api/endpoints/ride-templates/ride-templates'
import { invalidateTeamDashboard, invalidateTeamPublications } from '@/lib/teamDashboardCache'
import { useGetTeam } from '@/api/endpoints/teams/teams'
import { LIST_REQUEST } from '@/lib/listQuery'
import { BASE_TEMPLATES_PARAMS, rideToRequest, useRideCopyKeep } from '@/pages/ride/rideFormData'
import { rideToTemplateRequest, suggestTemplateName } from '@/pages/ride/rideBase'

interface SaveAsTemplateModalProps {
  teamSlug: string
  rideSlug: string
  opened: boolean
  onClose: () => void
}

/**
 * « Enregistrer comme modèle »: the ride's groups and their captains, places, text, tags and
 * visibility become a template (ledger WEB-252), with the groups' routes unless unchecked
 * (docs/LEDGER_*.md API-339). The ride is read in
 * full, a list row has neither the text nor the practices. The ride is then attached to the template
 * (WEB-269): the next ride made from it carries on the numbering instead of repeating the ride's own.
 */
export function SaveAsTemplateModal({
  teamSlug,
  rideSlug,
  opened,
  onClose,
}: SaveAsTemplateModalProps) {
  const { t } = useTranslation()
  const ride = useGetRide(teamSlug, rideSlug, {
    query: { enabled: opened },
    // The modal says it itself: no second message in a toast.
    request: { skipErrorToast: true },
  })

  return (
    <Modal
      closeButtonProps={{ 'aria-label': t('aria.closeDialog') }}
      opened={opened}
      onClose={onClose}
      title={t('rides.saveAsTemplate.action')}
    >
      {ride.data ? (
        <SaveAsTemplateForm
          key={ride.data.id}
          ride={ride.data}
          teamSlug={teamSlug}
          onClose={onClose}
        />
      ) : ride.isError ? (
        <Text c="red">{t('error.loading')}</Text>
      ) : (
        <Center py="xl">
          <Loader />
        </Center>
      )}
    </Modal>
  )
}

function SaveAsTemplateForm({
  ride,
  teamSlug,
  onClose,
}: {
  ride: RideDto
  teamSlug: string
  onClose: () => void
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const suggestion = suggestTemplateName(ride.name)
  const [name, setName] = useState(suggestion.name)
  const [nextNumber, setNextNumber] = useState<number | string>(suggestion.nextNumber ?? '')
  const create = useCreateTemplate()
  const attach = useUpdateRide()
  const restore = useUpdateTemplate()
  const existing = useListTemplates(teamSlug, BASE_TEMPLATES_PARAMS, { request: LIST_REQUEST })
  const { data: team } = useGetTeam(teamSlug)
  // A route deleted since and a captain who left are not kept, as for a ride redone (WEB-271)
  const { keep, loading: keepLoading, losses } = useRideCopyKeep(teamSlug, ride)
  const [keepRoutes, setKeepRoutes] = useState(true)
  const hasRoutes = ride.groups.some((g) => g.routeSlug && keep?.routeSlugs.has(g.routeSlug))
  const lostRoutes = keepRoutes ? (losses?.routes ?? 0) : 0
  const lostLeaders = losses?.leaders ?? 0
  const requestOf = (next: number | undefined) =>
    rideToTemplateRequest(ride, trimmed, next, { keep, keepRoutes })

  const trimmed = name.trim()
  const nameInvalid = trimmed.length === 0 || trimmed.length > 200
  const homonym = (existing.data?.templates ?? []).some(
    (x) => x.name.trim().toLowerCase() === trimmed.toLowerCase()
  )

  const done = (attached: boolean, restored = false) => {
    void queryClient.invalidateQueries({ queryKey: getListTemplatesQueryKey(teamSlug) })
    void queryClient.invalidateQueries({ queryKey: getGetRideQueryKey(teamSlug, ride.slug) })
    invalidateTeamPublications(queryClient, teamSlug)
    invalidateTeamDashboard(queryClient, teamSlug)
    notifications.show({
      message: attached
        ? t('rides.saveAsTemplate.saved', { name: trimmed })
        : t(
            restored
              ? 'rides.saveAsTemplate.attachFailedRestored'
              : 'rides.saveAsTemplate.attachFailed',
            { name: trimmed }
          ),
      color: attached ? 'green' : 'yellow',
    })
    onClose()
  }

  const submit = () => {
    if (nameInvalid || keepLoading) return
    // The field is the number of the NEXT ride. Attaching the ride raises the template's counter by
    // one, like a creation from it does: the template starts at the ride's own number.
    const typed = nextNumber === '' ? undefined : Number(nextNumber)
    const next = typed === undefined ? undefined : Math.max(0, typed - 1)
    create.mutate(
      { teamSlug, data: requestOf(next) },
      {
        onSuccess: (template) => {
          attach.mutate(
            {
              teamSlug,
              rideSlug: ride.slug,
              // No tagIds: « unchanged » (a tag deleted since would be refused)
              data: {
                ...rideToRequest(ride),
                tagIds: undefined,
                templateId: template.id,
                expectedVersion: ride.version,
              },
            },
            {
              onSuccess: () => done(true),
              // The attach raises the counter: without it the template would hand the ride's own
              // number out again, so the counter goes back to what the field said
              onError: () =>
                restore.mutate(
                  {
                    teamSlug,
                    templateSlug: template.slug,
                    // Its groups have no id: the server creates them anew
                    data: requestOf(typed),
                  },
                  { onSuccess: () => done(false, true), onError: () => done(false) }
                ),
            }
          )
        },
      }
    )
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <Stack>
        <TextInput
          label={t('rideTemplates.form.name.label')}
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
          maxLength={200}
          required
          data-autofocus
        />
        <NumberInput
          label={t('rideTemplates.form.nextNumber.label')}
          description={t('rideTemplates.form.nextNumber.description')}
          min={0}
          allowDecimal={false}
          allowNegative={false}
          value={nextNumber}
          onChange={setNextNumber}
        />
        {homonym && (
          <Alert color="yellow" data-testid="save-as-template-homonym">
            {t('rides.saveAsTemplate.homonym', { name: trimmed })}
          </Alert>
        )}
        {hasRoutes && (
          <Checkbox
            checked={keepRoutes}
            onChange={(event) => setKeepRoutes(event.currentTarget.checked)}
            label={t('rides.saveAsTemplate.keepRoutes')}
            description={t('rides.saveAsTemplate.keepRoutesHint')}
          />
        )}
        {(lostRoutes > 0 || lostLeaders > 0) && (
          <Alert color="yellow" data-testid="save-as-template-losses">
            {[
              lostRoutes > 0 ? t('rides.create.copyLosses.routes', { count: lostRoutes }) : null,
              lostLeaders > 0 ? t('rides.create.copyLosses.leaders', { count: lostLeaders }) : null,
            ]
              .filter(Boolean)
              .join(' ')}
          </Alert>
        )}
        <Text size="sm" c="dimmed">
          {team?.enableGroupLeader
            ? t('rides.saveAsTemplate.hint')
            : t('rides.saveAsTemplate.hintNoLeader')}
        </Text>
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            {t('actions.cancelAction')}
          </Button>
          <Button
            type="submit"
            loading={create.isPending || attach.isPending || restore.isPending}
            disabled={nameInvalid || keepLoading}
          >
            {t('rides.saveAsTemplate.submit')}
          </Button>
        </Group>
      </Stack>
    </form>
  )
}
