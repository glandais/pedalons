import { useTranslation } from 'react-i18next'
import { IconMap } from '@tabler/icons-react'
import { Text, Stack, UnstyledButton, Switch, Divider } from '@mantine/core'
import { groupStyles, isKnownGroup, type MapStyle, type MapStyleId } from './mapStyles'
import { MapPanel } from './MapPanel'

interface MapStyleSwitcherProps {
  /** The served basemaps, in served order. Empty while the config is in flight. */
  styles: readonly MapStyle[]
  currentStyleId: MapStyleId | undefined
  onStyleChange: (styleId: MapStyleId) => void
  terrain3d?: boolean
  onTerrain3DChange?: (enabled: boolean) => void
  contours?: boolean
  onContoursChange?: (enabled: boolean) => void
  hillshade?: boolean
  onHillshadeChange?: (enabled: boolean) => void
  /** The basemap already draws its relief: the switch is disabled, the preference kept (BRAND-12). */
  hillshadeBuiltIn?: boolean
  lightMap?: boolean
  /** Left out where the switch would do nothing: a light theme, a basemap without a dark counterpart. */
  onLightMapChange?: (enabled: boolean) => void
}

export function MapStyleSwitcher({
  styles,
  currentStyleId,
  onStyleChange,
  terrain3d = false,
  onTerrain3DChange,
  contours = false,
  onContoursChange,
  hillshade = false,
  onHillshadeChange,
  hillshadeBuiltIn = false,
  lightMap = false,
  onLightMapChange,
}: MapStyleSwitcherProps) {
  const { t } = useTranslation()
  return (
    <MapPanel
      id="style"
      zone="display"
      slot="style"
      label={t('map.styles.switch')}
      title={t('map.styles.title')}
      icon={<IconMap size={20} />}
      width={200}
    >
      {(close) => (
        <>
          <Stack gap="sm">
            {/* Sections follow the served order — the server classifies its basemaps, the client
          doesn't re-sort. A group this build has no label for is titled with its raw value
          rather than with its untranslated key, or silently merged into the one above. */}
            {groupStyles(styles).map((section) => (
              <Stack key={section.group} gap={4}>
                <Text size="xs" fw={600} c="dimmed" tt="uppercase">
                  {isKnownGroup(section.group)
                    ? t(`map.styles.group.${section.group}`)
                    : section.group}
                </Text>
                {section.styles.map((style) => {
                  const isSelected = style.id === currentStyleId
                  return (
                    <UnstyledButton
                      key={style.id}
                      onClick={() => {
                        onStyleChange(style.id)
                        close()
                      }}
                      px="sm"
                      py="xs"
                      style={{
                        borderRadius: 'var(--mantine-radius-sm)',
                        backgroundColor: isSelected
                          ? 'var(--mantine-primary-color-light)'
                          : undefined,
                        transition: 'background-color 150ms',
                      }}
                    >
                      <Text
                        size="sm"
                        c={isSelected ? 'var(--mantine-primary-color-filled)' : undefined}
                        fw={isSelected ? 500 : 400}
                      >
                        {style.label}
                      </Text>
                    </UnstyledButton>
                  )
                })}
              </Stack>
            ))}
          </Stack>
          {(onLightMapChange || onTerrain3DChange || onHillshadeChange || onContoursChange) && (
            <>
              <Divider my="xs" />
              <Stack gap={6}>
                {onLightMapChange && (
                  <Switch
                    size="sm"
                    checked={lightMap}
                    onChange={(e) => onLightMapChange(e.currentTarget.checked)}
                    label={t('map.styles.lightMap')}
                  />
                )}
                {onTerrain3DChange && (
                  <Switch
                    size="sm"
                    checked={terrain3d}
                    onChange={(e) => onTerrain3DChange(e.currentTarget.checked)}
                    label={t('map.terrain3d.label')}
                  />
                )}
                {onHillshadeChange && (
                  <Switch
                    size="sm"
                    checked={hillshade}
                    onChange={(e) => onHillshadeChange(e.currentTarget.checked)}
                    label={t('map.hillshade.label')}
                    disabled={hillshadeBuiltIn}
                    description={hillshadeBuiltIn ? t('map.hillshade.builtIn') : undefined}
                  />
                )}
                {onContoursChange && (
                  <Switch
                    size="sm"
                    checked={contours}
                    onChange={(e) => onContoursChange(e.currentTarget.checked)}
                    label={t('map.contours.label')}
                  />
                )}
              </Stack>
            </>
          )}
        </>
      )}
    </MapPanel>
  )
}
