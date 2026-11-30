import { useTranslation } from 'react-i18next'
import { ActionIcon, Button, Group, Paper, Stack, Text, Tooltip } from '@mantine/core'
import { IconFile, IconX } from '@tabler/icons-react'
import { formatFileSize } from '@/utils/unitFormat'

interface GpxFileCardProps {
  file: File
  onChange: () => void
  onRemove: () => void
}

/** The chosen GPX file, in place of a file field: its name, its size, change it or remove it. */
export function GpxFileCard({ file, onChange, onRemove }: GpxFileCardProps) {
  const { t, i18n } = useTranslation()
  const remove = t('routes.create.form.gpxFileRemove')
  return (
    <Paper
      withBorder
      p="xs"
      bg="var(--mantine-color-default-hover)"
      role="group"
      aria-label={t('routes.create.form.gpxFile')}
    >
      <Group gap="sm" wrap="nowrap">
        <IconFile size={24} color="var(--mantine-color-dimmed)" aria-hidden />
        <Stack gap={0} style={{ flex: 1, minWidth: 0 }}>
          <Text size="sm" fw={600} truncate>
            {file.name}
          </Text>
          <Text size="xs" c="dimmed">
            {formatFileSize(file.size, i18n.language)}
          </Text>
        </Stack>
        <Button variant="subtle" size="compact-sm" onClick={onChange}>
          {t('routes.create.form.gpxFileChange')}
        </Button>
        <Tooltip label={remove}>
          <ActionIcon variant="subtle" color="gray" aria-label={remove} onClick={onRemove}>
            <IconX size={16} />
          </ActionIcon>
        </Tooltip>
      </Group>
    </Paper>
  )
}
