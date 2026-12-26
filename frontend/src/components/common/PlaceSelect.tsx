import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDebouncedValue } from '@mantine/hooks'
import {
  Box,
  Button,
  Combobox,
  Group,
  Input,
  InputBase,
  Loader,
  Text,
  useCombobox,
} from '@mantine/core'
import { IconMapPin, IconPlus, IconSearch } from '@tabler/icons-react'
import { useListPlaces, useGetPlace } from '../../api/endpoints/places/places'
import { placeSelectParams } from './placeSelectParams'
import { PlaceNotesInfo } from './PlaceNotesInfo'
import { PlaceForm } from '../team/PlaceForm'
import type { PlaceDetailDto } from '@/api/dto'

interface PlaceSelectProps {
  teamSlug: string
  value?: string
  onChange: (placeId: string | undefined) => void
  filterStart?: boolean
  filterEnd?: boolean
  /** The search field's hint, inside the dropdown. */
  placeholder?: string
  disabled?: boolean
}

function PlaceLine({ place }: { place: PlaceDetailDto }) {
  return (
    <Group gap="sm" wrap="nowrap">
      <IconMapPin size={18} color="var(--mantine-color-dimmed)" style={{ flexShrink: 0 }} />
      <Box style={{ minWidth: 0 }}>
        <Text size="sm" fw={500} truncate>
          {place.name}
        </Text>
        {place.address && (
          <Text size="xs" c="dimmed" truncate>
            {place.address}
          </Text>
        )}
      </Box>
    </Group>
  )
}

/**
 * Picks one of the team's places: a field that opens a list already filled with the team's places
 * (the first page, before anything is typed), searchable from the dropdown. Built on Mantine's
 * `Combobox` (« select with search in dropdown ») rather than `Select searchable`, whose filtering is
 * client-side: here the search goes to the server, so a team with more places than one page still
 * finds them all.
 */
export function PlaceSelect({
  teamSlug,
  value,
  onChange,
  filterStart,
  filterEnd,
  placeholder,
  disabled,
}: PlaceSelectProps) {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search, 300)
  // The place being created from the dropdown: named after what was typed, flagged for this field.
  const [creating, setCreating] = useState<PlaceDetailDto | null>(null)

  const combobox = useCombobox({
    onDropdownOpen: () => combobox.focusSearchInput(),
    onDropdownClose: () => {
      combobox.resetSelectedOption()
      setSearch('')
    },
  })

  const { data: selectedPlaceData } = useGetPlace(teamSlug, value ?? '', {
    query: { enabled: !!value },
  })
  const selectedPlace = value ? selectedPlaceData : undefined

  // Runs from the mount, open or not: the list is there the moment the dropdown opens, and the
  // ride form's prefetch (`rideFormData`) fills exactly this query.
  const { data: placesData, isFetching } = useListPlaces(
    teamSlug,
    placeSelectParams({ filterStart, filterEnd, search: debouncedSearch })
  )
  const places = placesData?.places ?? []
  const total = placesData?.total ?? 0
  const searching = isFetching || search !== debouncedSearch

  return (
    <>
      {/* The icon sits beside the field: the InputBase is a <button>, nothing interactive nests in it. */}
      <Group gap={4} wrap="nowrap" align="center">
        <Box style={{ flex: 1, minWidth: 0 }}>
          <Combobox
            store={combobox}
            onOptionSubmit={(id) => {
              onChange(id)
              combobox.closeDropdown()
            }}
          >
            <Combobox.Target>
              <InputBase
                component="button"
                type="button"
                pointer
                leftSection={<IconMapPin size={16} />}
                disabled={disabled}
                rightSection={
                  value && !disabled ? (
                    <Combobox.ClearButton
                      onClear={() => onChange(undefined)}
                      // Mantine hides it from the keyboard and assistive tech (a select clears by
                      // retyping); here it is the only way to take the place off.
                      aria-hidden={false}
                      tabIndex={0}
                      aria-label={t('planner.clear')}
                    />
                  ) : (
                    <Combobox.Chevron />
                  )
                }
                rightSectionPointerEvents={value && !disabled ? 'all' : 'none'}
                onClick={() => combobox.toggleDropdown()}
                multiline
              >
                {selectedPlace ? (
                  <Text size="sm" truncate component="span" display="block">
                    {selectedPlace.name}
                    {selectedPlace.address && (
                      <Text span size="xs" c="dimmed">
                        {' · '}
                        {selectedPlace.address}
                      </Text>
                    )}
                  </Text>
                ) : value ? (
                  <Text size="sm" c="dimmed" component="span">
                    …
                  </Text>
                ) : (
                  <Input.Placeholder>{t('autocomplete.choosePlace')}</Input.Placeholder>
                )}
              </InputBase>
            </Combobox.Target>

            <Combobox.Dropdown>
              <Combobox.Search
                value={search}
                onChange={(event) => setSearch(event.currentTarget.value)}
                placeholder={placeholder || t('autocomplete.searchPlaces')}
                leftSection={<IconSearch size={14} />}
                rightSection={searching ? <Loader size={14} /> : null}
              />
              <Combobox.Options mah={280} style={{ overflowY: 'auto' }}>
                {places.length > 0 ? (
                  places.map((place) => (
                    <Combobox.Option value={place.id} key={place.id} active={place.id === value}>
                      <PlaceLine place={place} />
                    </Combobox.Option>
                  ))
                ) : placesData && !searching ? (
                  <Combobox.Empty>
                    {search ? t('autocomplete.noPlacesFound') : t('autocomplete.noTeamPlaces')}
                  </Combobox.Empty>
                ) : (
                  <Combobox.Empty>
                    <Loader size="xs" />
                  </Combobox.Empty>
                )}
              </Combobox.Options>
              <Combobox.Footer>
                <Button
                  variant="subtle"
                  size="compact-sm"
                  fullWidth
                  justify="flex-start"
                  leftSection={<IconPlus size={14} />}
                  onClick={() => {
                    setCreating({
                      id: '',
                      name: search.trim(),
                      address: '',
                      link: '',
                      // The flag of the field it is picked from is on; the other keeps the form's default.
                      startPlace: true,
                      endPlace: true,
                    })
                    combobox.closeDropdown()
                  }}
                >
                  {search.trim()
                    ? t('autocomplete.createPlaceNamed', { name: search.trim() })
                    : t('autocomplete.createPlace')}
                </Button>
              </Combobox.Footer>
              {total > places.length && (
                <Combobox.Footer>
                  <Text size="xs" c="dimmed">
                    {t('autocomplete.placesMore', { shown: places.length, total })}
                  </Text>
                </Combobox.Footer>
              )}
            </Combobox.Dropdown>
          </Combobox>
        </Box>
        {value && selectedPlace && (
          <PlaceNotesInfo
            teamSlug={teamSlug}
            placeId={value}
            placeName={selectedPlace.name}
            enabled
          />
        )}
      </Group>
      {creating && (
        <PlaceForm
          teamSlug={teamSlug}
          place={creating}
          onClose={() => setCreating(null)}
          onSaved={(place) => onChange(place.id)}
        />
      )}
    </>
  )
}
