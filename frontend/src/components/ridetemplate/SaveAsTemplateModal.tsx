import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import {
  Button,
  Center,
  Group,
  Loader,
  Modal,
  NumberInput,
  Stack,
  Text,
  TextInput,
} from '@mantine/core'
import type { RideDto } from '@/api/dto'
import { useGetRide } from '@/api/endpoints/rides/rides'
import {
  getListTemplatesQueryKey,
  useCreateTemplate,
} from '@/api/endpoints/ride-templates/ride-templates'
import { invalidateTeamDashboard } from '@/lib/teamDashboardCache'
import { rideToTemplateRequest, suggestTemplateName } from '@/pages/ride/rideBase'

interface SaveAsTemplateModalProps {
  teamSlug: string
  rideSlug: string
  opened: boolean
  onClose: () => void
}

/**
 * « Enregistrer comme modèle »: the ride's groups, places, text, tags and visibility become a
 * template (ledger WEB-252). No route nor captain: a template carries neither. The ride is read in
 * full, a list row has neither the text nor the practices.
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
    <Modal opened={opened} onClose={onClose} title={t('rides.saveAsTemplate.action')}>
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

  const trimmed = name.trim()
  const nameInvalid = trimmed.length === 0 || trimmed.length > 200

  const submit = () => {
    if (nameInvalid) return
    create.mutate(
      {
        teamSlug,
        data: rideToTemplateRequest(
          ride,
          trimmed,
          nextNumber === '' ? undefined : Number(nextNumber)
        ),
      },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: getListTemplatesQueryKey(teamSlug) })
          invalidateTeamDashboard(queryClient, teamSlug)
          notifications.show({
            message: t('rides.saveAsTemplate.saved', { name: trimmed }),
            color: 'green',
          })
          onClose()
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
        <Text size="sm" c="dimmed">
          {t('rides.saveAsTemplate.hint')}
        </Text>
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            {t('actions.cancelAction')}
          </Button>
          <Button type="submit" loading={create.isPending} disabled={nameInvalid}>
            {t('rides.saveAsTemplate.submit')}
          </Button>
        </Group>
      </Stack>
    </form>
  )
}
