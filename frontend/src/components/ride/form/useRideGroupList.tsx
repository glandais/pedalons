import { useState, type ReactNode } from 'react'
import type { UseFormReturnType } from '@mantine/form'
import { useTranslation } from 'react-i18next'
import type { RideRequest } from '@/api/dto'
import { ConfirmDialog } from '../../common/ConfirmDialog'

export interface RideGroupList {
  /** Appends a group, and gives its index. */
  add: () => number
  remove: (index: number) => void
  move: (index: number, direction: 'up' | 'down') => void
  canRemove: boolean
  /** How many people are registered in the group at this index (0 for a group not saved yet). */
  ridersOf: (index: number) => number
  /** The confirmation shown before removing a group with riders; render it once in the form. */
  confirmDialog: ReactNode
}

/** Adding, removing and ordering the groups of a ride form. `keepOne`: the last group stays. */
export function useRideGroupList({
  form,
  participantCounts,
  keepOne = false,
}: {
  form: UseFormReturnType<RideRequest>
  participantCounts?: Record<string, number>
  keepOne?: boolean
}): RideGroupList {
  const { t } = useTranslation()
  const groups = form.values.groups

  // A group with riders: confirmed first. Saving unregisters them — and notifies them.
  const [pendingRemoval, setPendingRemoval] = useState<{ index: number; riders: number } | null>(
    null
  )

  const add = () => {
    form.insertListItem('groups', {
      name: t('rides.create.form.groups.defaultName', { number: groups.length + 1 }),
    })
    return groups.length
  }

  const remove = (index: number) => {
    if (keepOne && groups.length <= 1) return
    const groupId = groups[index]?.id
    const riders = (groupId && participantCounts?.[groupId]) || 0
    if (riders > 0) {
      setPendingRemoval({ index, riders })
    } else {
      form.removeListItem('groups', index)
    }
  }

  const move = (index: number, direction: 'up' | 'down') => {
    const newIndex = direction === 'up' ? index - 1 : index + 1
    if (newIndex >= 0 && newIndex < groups.length) {
      form.reorderListItem('groups', { from: index, to: newIndex })
    }
  }

  const confirmDialog = (
    <ConfirmDialog
      testId="registered-group-remove-dialog"
      isOpen={pendingRemoval !== null}
      onClose={() => setPendingRemoval(null)}
      onConfirm={() => {
        if (pendingRemoval && (!keepOne || groups.length > 1)) {
          form.removeListItem('groups', pendingRemoval.index)
        }
        setPendingRemoval(null)
      }}
      title={t('rides.create.form.groups.removeRegistered.title')}
      message={t('rides.create.form.groups.removeRegistered.message', {
        count: pendingRemoval?.riders ?? 0,
      })}
      confirmText={t('rides.create.form.groups.removeRegistered.confirm')}
      variant="danger"
    />
  )

  const ridersOf = (index: number) => {
    const groupId = groups[index]?.id
    return (groupId && participantCounts?.[groupId]) || 0
  }

  return { add, remove, move, canRemove: !keepOne || groups.length > 1, ridersOf, confirmDialog }
}
