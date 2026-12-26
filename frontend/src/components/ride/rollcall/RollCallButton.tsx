import { useEffect, useReducer } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@mantine/core'
import { IconUserCheck } from '@tabler/icons-react'
import type { RideGroupDto } from '@/api/dto'
import { useHydrated } from '@/hooks/useHydrated'

/** `setTimeout` overflows past this. */
const MAX_DELAY = 2 ** 31 - 1

/**
 * « Pointer les personnes » of a group (docs/LEDGER_*.md API-348): offered by `group.rollCall`,
 * which the server gives to who may call it — never from a role —, while the window is open. The
 * reader's clock is read once mounted only, so the server's render and the hydration agree.
 */
export function RollCallButton({ group, onOpen }: { group: RideGroupDto; onOpen: () => void }) {
  const { t } = useTranslation()
  const hydrated = useHydrated()
  const [turn, rerender] = useReducer((n: number) => n + 1, 0)
  const opensAt = group.rollCall ? Date.parse(group.rollCall.opensAt) : undefined
  const closesAt = group.rollCall ? Date.parse(group.rollCall.closesAt) : undefined

  // The page left open sees the window open and close.
  useEffect(() => {
    const next = [opensAt, closesAt].find((at) => at !== undefined && at > Date.now())
    if (next === undefined) return
    const timer = setTimeout(rerender, Math.min(next - Date.now(), MAX_DELAY))
    return () => clearTimeout(timer)
  }, [opensAt, closesAt, turn])

  if (!hydrated || opensAt === undefined || closesAt === undefined) return null
  const now = Date.now()
  if (now < opensAt || now >= closesAt) return null

  return (
    <Button
      variant="light"
      leftSection={<IconUserCheck size={16} />}
      onClick={onOpen}
      data-testid="roll-call-open"
    >
      {t('rides.rollCall.open')}
    </Button>
  )
}
