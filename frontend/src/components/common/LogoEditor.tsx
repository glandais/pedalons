import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Center, Group, Image, Paper, Text } from '@mantine/core'
import { IconPhoto, IconPlus, IconX } from '@tabler/icons-react'
import type { AssetDto } from '@/api/dto'
import { uploadAsset } from '@/api/endpoints/assets/assets'
import { getImageSizeWidth } from '@/lib/assetMarkdown'

export interface LogoEditorProps {
  logo?: AssetDto
  /**
   * Told the logo alone, possibly long after the pick: the parent merges it into its *current*
   * media, never the one it rendered with, or a text typed during the upload would be lost.
   */
  onChange: (logo: AssetDto | undefined) => void
  /** The upload needs a team, so a team being created has no logo yet. */
  teamSlug: string
  disabled?: boolean
}

/** The logo of a team or of a piece of content: its picture, and the buttons to change or remove it. */
export function LogoEditor({ logo, onChange, teamSlug, disabled }: LogoEditorProps) {
  const { t } = useTranslation()
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // The latest callback: an upload outlives the render it started from.
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  const handleSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)
    setError(null)

    try {
      onChangeRef.current(await uploadAsset(teamSlug, { file }, { assetType: 'LOGO' }))
    } catch {
      setError(t('error.loading'))
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <Paper withBorder p="sm" bg="var(--mantine-color-body)">
      <Group gap="xs" mb="sm">
        <IconPhoto size={16} />
        <Text size="sm" fw={500}>
          {t('logo.title')}
        </Text>
      </Group>

      <Group>
        {logo?.imageUrl ? (
          <Image
            src={logo.imageUrl?.replace('{size}', String(getImageSizeWidth('thumbnail')))}
            alt={t('logo.title')}
            w={64}
            h={64}
            radius="md"
            fit="cover"
          />
        ) : (
          <Center
            w={64}
            h={64}
            style={{
              border: '2px dashed var(--mantine-color-default-border)',
              borderRadius: 'var(--mantine-radius-md)',
            }}
          >
            <IconPhoto size={32} color="var(--mantine-color-dimmed)" />
          </Center>
        )}

        <Group gap="xs">
          <input
            ref={inputRef}
            type="file"
            accept="image/*,.heic,.heif"
            onChange={handleSelect}
            disabled={disabled || uploading}
            hidden
          />
          <Button
            variant="default"
            size="xs"
            onClick={() => inputRef.current?.click()}
            disabled={disabled || uploading}
            loading={uploading}
            leftSection={!uploading && !logo && <IconPlus size={14} />}
          >
            {logo ? t('logo.change') : t('logo.upload')}
          </Button>
          {logo && (
            <Button
              variant="outline"
              size="xs"
              color="danger"
              onClick={() => onChange(undefined)}
              disabled={disabled}
              leftSection={<IconX size={14} />}
            >
              {t('logo.remove')}
            </Button>
          )}
        </Group>
      </Group>

      {error && (
        <Text size="sm" c="red" mt="xs">
          {error}
        </Text>
      )}
    </Paper>
  )
}
