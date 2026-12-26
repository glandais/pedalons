import { lazy, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Stack, Text, TextInput } from '@mantine/core'
import type { UseFormReturnType } from '@mantine/form'
import type { GeoJsonPoint, PlaceDetailDto, TeamRequest } from '@/api/dto'
import { paths } from '@/config/paths'
import { sameCoordinates } from '@/lib/geoPoint'
import { GeocoderAutocomplete } from '../../common/GeocoderAutocomplete'
import { LogoEditor } from '../../common/LogoEditor'
import { MediaEditor } from '../../common/MediaEditor'
import { SlugEditor } from '../../common/SlugEditor'
import { DeferredMap } from '../../map/DeferredMap'

const TeamLocationMap = lazy(() =>
  import('../TeamLocationMap').then((m) => ({ default: m.TeamLocationMap }))
)
const LOCATION_MAP_HEIGHT = 160

interface TeamIdentityFieldsProps {
  form: UseFormReturnType<TeamRequest>
  disabled: boolean
  create: boolean
  teamSlug?: string
  /** The saved default start place: it names the location when it is that very point. */
  defaultStartPlace?: PlaceDetailDto
  onSlugChange?: (newSlug: string) => Promise<void>
  onSlugDirtyChange?: (dirty: boolean) => void
  slugBlocked?: number
  onResolvingChange: (resolving: boolean) => void
}

export function TeamIdentityFields({
  form,
  disabled,
  create,
  teamSlug,
  defaultStartPlace,
  onSlugChange,
  onSlugDirtyChange,
  slugBlocked,
  onResolvingChange,
}: TeamIdentityFieldsProps) {
  const { t } = useTranslation()
  const currentGeometry = form.values.geometry as GeoJsonPoint | null | undefined

  // The API stores the location's point, not its name (docs/LEDGER_*.md WEB-414): the address just
  // picked names it, else the default start place when it is that very point, else a small map.
  const [pickedLocation, setPickedLocation] = useState<{ point: GeoJsonPoint; name: string }>()
  const locationName =
    pickedLocation && sameCoordinates(pickedLocation.point, currentGeometry)
      ? pickedLocation.name
      : sameCoordinates(defaultStartPlace?.geometry as GeoJsonPoint | undefined, currentGeometry)
        ? defaultStartPlace?.name
        : undefined
  const showLocationMap = !!currentGeometry?.coordinates && !locationName

  return (
    <>
      <TextInput
        label={
          <>
            {t('teams.create.form.name.label')}
            {create && (
              <Text span c="red">
                {' '}
                *
              </Text>
            )}
          </>
        }
        placeholder={create ? t('teams.create.form.name.placeholder') : undefined}
        {...form.getInputProps('name')}
        disabled={disabled}
      />

      {/* With the name, not under « Description » (docs/LEDGER_*.md WEB-414). Merged into the
          form's current media: the text may have changed during the upload. */}
      {!create && teamSlug && (
        <LogoEditor
          logo={form.values.media.assets.logo}
          onChange={(logo) => {
            const media = form.getValues().media
            form.setFieldValue('media', { ...media, assets: { ...media.assets, logo } })
          }}
          teamSlug={teamSlug}
          disabled={disabled}
        />
      )}

      {!create && teamSlug && onSlugChange && (
        <SlugEditor
          currentSlug={teamSlug}
          baseUrl={paths.team('')}
          onSlugChange={onSlugChange}
          onDirtyChange={onSlugDirtyChange}
          blocked={slugBlocked}
        />
      )}

      <Stack gap="xs">
        <Text size="sm" fw={500}>
          {t('form.description')}
        </Text>
        <MediaEditor
          value={form.values.media}
          onChange={(val) => form.setFieldValue('media', val)}
          placeholder={t('teams.create.form.description.placeholder')}
          minHeight="150px"
          disabled={disabled}
          ariaLabel={t('teams.create.form.description.placeholder')}
          teamSlug={teamSlug}
          hideLogo
        />
        <Text size="xs" c="dimmed">
          {t('form.charCount', {
            count: form.values.media.markdown.length || 0,
            max: 2000,
          })}
        </Text>
      </Stack>

      <Stack gap="xs">
        <GeocoderAutocomplete
          value={currentGeometry}
          onChange={(point, name) => {
            form.setFieldValue('geometry', point ?? undefined)
            setPickedLocation(point && name ? { point, name } : undefined)
          }}
          label={t('geocoder.label')}
          savedLabel={locationName ?? t('geocoder.savedPosition')}
          disabled={disabled}
          onResolvingChange={onResolvingChange}
        />
        {showLocationMap && currentGeometry && (
          <DeferredMap height={`${LOCATION_MAP_HEIGHT}px`}>
            <TeamLocationMap point={currentGeometry} height={LOCATION_MAP_HEIGHT} />
          </DeferredMap>
        )}
      </Stack>
    </>
  )
}
