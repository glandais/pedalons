import { useId, useState, type ReactNode } from 'react'
import { Box, Collapse, Group, Text, Title, UnstyledButton } from '@mantine/core'
import { IconChevronDown } from '@tabler/icons-react'

interface SettingsSectionProps {
  title: string
  /** What the folded row says of the section; hidden once it is open, where the section says it. */
  state: ReactNode
  /** Something in the section needs attention: it opens by itself, at once or when that happens. */
  attention?: boolean
  danger?: boolean
  children: ReactNode
}

/**
 * A folded section under the team's settings form (docs/LEDGER_*.md WEB-414): one row, its title
 * and its state. Folding keeps the content mounted, so that nothing typed is lost.
 */
export function SettingsSection({
  title,
  state,
  attention = false,
  danger = false,
  children,
}: SettingsSectionProps) {
  const id = useId()
  const titleId = `${id}-title`
  const stateId = `${id}-state`
  const panelId = `${id}-panel`
  const [open, setOpen] = useState(attention)
  // Opens when the attention appears, and never folds by itself when it goes: a successful test
  // message must not close the section it was sent from.
  const [hadAttention, setHadAttention] = useState(attention)
  if (attention !== hadAttention) {
    setHadAttention(attention)
    if (attention) setOpen(true)
  }

  return (
    <Box
      component="section"
      aria-labelledby={titleId}
      style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}
    >
      <Title order={3} size="lg">
        <UnstyledButton
          w="100%"
          py="md"
          aria-expanded={open}
          aria-controls={panelId}
          aria-labelledby={titleId}
          aria-describedby={open ? undefined : stateId}
          onClick={() => setOpen(!open)}
        >
          <Group component="span" justify="space-between" wrap="nowrap" gap="sm">
            <Group component="span" gap="xs" style={{ minWidth: 0 }}>
              <Text span inherit id={titleId} c={danger ? 'red' : undefined}>
                {title}
              </Text>
              {!open && (
                <Group component="span" gap="xs" id={stateId} fz="sm" fw={400} c="dimmed">
                  {state}
                </Group>
              )}
            </Group>
            <IconChevronDown
              size={18}
              aria-hidden
              style={{ flexShrink: 0, transform: open ? 'rotate(180deg)' : undefined }}
            />
          </Group>
        </UnstyledButton>
      </Title>
      <Collapse expanded={open} id={panelId}>
        <Box pb="xl">{children}</Box>
      </Collapse>
    </Box>
  )
}
