import { StickyActions } from '@/components/common/StickyActions'
import { useRef, useState } from 'react'
import { useForm } from '@mantine/form'
import { zodFormValidator } from '@/lib/formUtils'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import i18next from 'i18next'
import {
  TextInput,
  Textarea,
  Checkbox,
  Stack,
  Group,
  Button,
  Text,
  Modal,
  Space,
} from '@mantine/core'
import {
  useCreatePlace,
  useUpdatePlace,
  getListPlacesQueryKey,
  getGetPlaceQueryKey,
} from '../../api/endpoints/places/places'
import { CreatePlaceBody } from '../../api/zod/places/places.zod'
import type { PlaceDetailDto, TeamPlaceDto, PlaceRequest, GeoJsonPoint } from '../../api/dto'
import { GeocoderAutocomplete } from '../common/GeocoderAutocomplete'
import { addressFromLabel, afterPick, PLACE_ADDRESS_MAX } from './placeAddress'

const validatePlace = zodFormValidator<PlaceRequest>(CreatePlaceBody)

// Address and link are optional, but the contract bounds them to 3+ characters when present — and
// a blank TextInput holds '', not undefined. Validated as-is, a new place (both seeded to '') kept
// « Ajouter » disabled with no error shown until both were filled. A blank field means "none".
const blankToUndefined = (value?: string) => (value?.trim() ? value : undefined)
const normalizePlace = (values: PlaceRequest): PlaceRequest => ({
  ...values,
  address: blankToUndefined(values.address),
  link: blankToUndefined(values.link),
  // Always sent ('' clears): an absent key means « leave unchanged » on the server.
  notes: values.notes ?? '',
})

interface PlaceFormProps {
  teamSlug: string
  place: PlaceDetailDto | TeamPlaceDto
  onClose: () => void
  /** Called with the saved place once it is created or updated. */
  onSaved?: (place: PlaceDetailDto) => void
}

export function PlaceForm({ teamSlug, place, onClose, onSaved }: PlaceFormProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const createMutation = useCreatePlace()
  const updateMutation = useUpdatePlace()

  const isEditing = place.id !== ''
  // A picked place whose position is still being looked up (docs/LEDGER_*.md API-129).
  const [geocoding, setGeocoding] = useState(false)

  // The last address filled from a pick, and a picked label offered when the text was kept.
  const autoFilled = useRef<string | null>(null)
  const [found, setFound] = useState<string | null>(null)
  // What was typed in the search without picking a suggestion: never lost silently.
  const [searchText, setSearchText] = useState('')

  const form = useForm<PlaceRequest>({
    validate: (values) => validatePlace(normalizePlace(values)),
    transformValues: normalizePlace,
    initialValues: { ...place, notes: ('notes' in place && place.notes) || '' },
    validateInputOnChange: true,
  })

  // Clearing the position never touches the address: its text sits in its own visible field.
  const handleGeocoded = (point: GeoJsonPoint | null, label?: string) => {
    form.setFieldValue('geometry', point ?? undefined)
    if (!point) {
      setFound(null)
      return
    }
    if (!label) return
    const r = afterPick(form.getValues().address, label, autoFilled.current)
    if (r.address) {
      form.setFieldValue('address', r.address)
      autoFilled.current = r.address
      setFound(null)
    } else if (r.offer) {
      setFound(r.offer)
    }
  }

  const handleSubmit = (data: PlaceRequest) => {
    if (geocoding) return
    // A search typed but never picked: kept as the address when none was written, else it would
    // vanish with the search field.
    if (!data.address && searchText.trim()) {
      data = { ...data, address: addressFromLabel(searchText) ?? undefined }
    }
    if (isEditing) {
      updateMutation.mutate(
        { teamSlug, placeId: place.id, data },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListPlacesQueryKey(teamSlug) })
            queryClient.invalidateQueries({ queryKey: getGetPlaceQueryKey(teamSlug, place.id) })
            notifications.show({
              message: i18next.t('teams.notifications.placeUpdated'),
              color: 'green',
            })
            onClose()
          },
        }
      )
    } else {
      createMutation.mutate(
        { teamSlug, data },
        {
          onSuccess: (created) => {
            queryClient.invalidateQueries({ queryKey: getListPlacesQueryKey(teamSlug) })
            notifications.show({
              message: i18next.t('teams.notifications.placeCreated'),
              color: 'green',
            })
            onSaved?.(created)
            onClose()
          },
        }
      )
    }
  }

  const mutation = isEditing ? updateMutation : createMutation

  return (
    <Modal
      closeButtonProps={{ 'aria-label': t('aria.closeDialog') }}
      opened={true}
      onClose={onClose}
      title={isEditing ? t('places.form.editTitle') : t('places.add')}
      size="md"
    >
      <form
        id="place-form"
        onSubmit={(event) => {
          // The modal is portalled, yet React events follow the component tree: without this, the
          // submit would also reach the <form> of a parent (ride, team, template) rendering this one.
          event.stopPropagation()
          form.onSubmit(handleSubmit)(event)
        }}
      >
        <Stack>
          <TextInput
            label={
              <>
                {t('places.form.name.label')}{' '}
                <Text span c="red">
                  *
                </Text>
              </>
            }
            placeholder={t('places.form.name.placeholder')}
            {...form.getInputProps('name')}
          />

          <Stack gap="xs">
            <GeocoderAutocomplete
              label={t('places.form.address.label')}
              description={t('places.form.address.searchDescription')}
              value={form.values.geometry as GeoJsonPoint | null | undefined}
              disabled={mutation.isPending}
              onResolvingChange={setGeocoding}
              onQueryChange={setSearchText}
              onChange={handleGeocoded}
            />
            <TextInput
              label={t('places.form.address.text.label')}
              description={t('places.form.address.text.description')}
              placeholder={t('places.form.address.placeholder')}
              maxLength={PLACE_ADDRESS_MAX}
              {...form.getInputProps('address')}
              onChange={(e) => {
                form.getInputProps('address').onChange(e)
                setFound(null)
              }}
            />
            {searchText.trim() && (
              <Text size="xs" c="dimmed" data-testid="place-search-unpicked">
                {t('places.form.address.unpicked')}
              </Text>
            )}
            {form.values.address?.trim() && !form.values.geometry && (
              <Text size="xs" c="dimmed">
                {t('places.form.address.notPlaced')}
              </Text>
            )}
            {found && (
              <Button
                variant="subtle"
                size="compact-xs"
                data-testid="place-address-use-found"
                onClick={() => {
                  form.setFieldValue('address', found)
                  autoFilled.current = found
                  setFound(null)
                }}
              >
                {t('places.form.address.useFound', { address: found })}
              </Button>
            )}
          </Stack>

          <TextInput
            label={t('places.form.link.label')}
            placeholder={t('places.form.link.placeholder')}
            type="url"
            {...form.getInputProps('link')}
          />

          <Textarea
            label={t('places.form.notes.label')}
            description={t('places.form.notes.description')}
            placeholder={t('places.form.notes.placeholder')}
            autosize
            minRows={2}
            maxRows={8}
            maxLength={2000}
            {...form.getInputProps('notes')}
          />

          <Group>
            <Checkbox
              label={t('places.form.startPlace')}
              {...form.getInputProps('startPlace', { type: 'checkbox' })}
            />
            <Checkbox
              label={t('places.form.endPlace')}
              {...form.getInputProps('endPlace', { type: 'checkbox' })}
            />
          </Group>
        </Stack>
      </form>
      <Space h="md" />
      <StickyActions in="modal">
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            {t('actions.cancelAction')}
          </Button>
          <Button
            type="submit"
            form="place-form"
            disabled={mutation.isPending || geocoding || !form.isValid()}
            loading={mutation.isPending}
          >
            {isEditing ? t('actions.save') : t('places.form.create')}
          </Button>
        </Group>
      </StickyActions>
    </Modal>
  )
}
