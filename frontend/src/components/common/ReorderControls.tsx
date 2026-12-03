import { Group, ActionIcon, Badge } from '@mantine/core'
import { IconChevronUp, IconChevronDown } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

export interface ReorderControlsProps {
  index: number
  total: number
  onMove: (direction: 'up' | 'down') => void
  showIndex?: boolean
  disabled?: boolean
  /** One direction alone has nowhere to go (on top of the first/last rule). */
  disableUp?: boolean
  disableDown?: boolean
  /** What is moved, said by the arrows' accessible names (« Monter Groupe 2 »). */
  name?: string
  /** Ids of the two arrows, for the focus to come back to one after a move: `{up, down}`. */
  ids?: { up: string; down: string }
}

export function ReorderControls({
  index,
  total,
  onMove,
  showIndex = true,
  disabled = false,
  disableUp = false,
  disableDown = false,
  name,
  ids,
}: ReorderControlsProps) {
  const { t } = useTranslation()
  const isFirst = index === 0
  const isLast = index >= total - 1
  // 44 px targets on a phone, the compact size elsewhere
  const touch = { base: 44, sm: 0 }

  return (
    <Group gap={4}>
      {showIndex && (
        <Badge size="sm" circle color="primary" variant="light">
          {index + 1}
        </Badge>
      )}
      <ActionIcon
        variant="subtle"
        color="gray"
        size="sm"
        mih={touch}
        miw={touch}
        id={ids?.up}
        onClick={() => onMove('up')}
        disabled={disabled || isFirst || disableUp}
        aria-label={name ? t('aria.moveUpNamed', { name }) : t('aria.moveUp')}
      >
        <IconChevronUp size={16} />
      </ActionIcon>
      <ActionIcon
        variant="subtle"
        color="gray"
        size="sm"
        mih={touch}
        miw={touch}
        id={ids?.down}
        onClick={() => onMove('down')}
        disabled={disabled || isLast || disableDown}
        aria-label={name ? t('aria.moveDownNamed', { name }) : t('aria.moveDown')}
      >
        <IconChevronDown size={16} />
      </ActionIcon>
    </Group>
  )
}
