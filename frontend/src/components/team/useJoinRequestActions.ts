import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import i18next from 'i18next'
import { getGetTeamQueryKey, getListTeamsQueryKey } from '@/api/endpoints/teams/teams'
import {
  useRequestToJoin,
  useWithdrawJoinRequest,
} from '@/api/endpoints/team-join-requests/team-join-requests'
import { ErrorCode } from '@/api/dto'
import { apiErrorCode } from '@/lib/apiError'

/** Refusals that say the screen is out of date: rereading the team gives it the right state. */
const STALE_CODES: ErrorCode[] = [
  ErrorCode.ALREADY_MEMBER,
  ErrorCode.TEAM_JOIN_REQUEST_NOT_NEEDED,
  ErrorCode.TEAM_JOIN_REQUEST_TOO_SOON,
]

/**
 * Sending and withdrawing the caller's request to join a team (docs/LEDGER_*.md API-341). Where the
 * request stands is read on the team itself (`TeamDetailDto.joinRequest`), so both calls reread it.
 * A failure is toasted by the API mutator; nothing more is said here.
 */
export function useJoinRequestActions(teamSlug: string) {
  const queryClient = useQueryClient()
  const requestMutation = useRequestToJoin()
  const withdrawMutation = useWithdrawJoinRequest()

  const reread = () => queryClient.invalidateQueries({ queryKey: getGetTeamQueryKey(teamSlug) })

  /** `message` is left out when blank. `onSent` runs on success only: a failure keeps the text. */
  const send = (message: string, onSent: () => void) => {
    const trimmed = message.trim()
    requestMutation.mutate(
      { teamSlug, data: trimmed ? { message: trimmed } : {} },
      {
        onSuccess: () => {
          void reread()
          notifications.show({
            message: i18next.t('teams.joinRequest.sent'),
            color: 'green',
          })
          onSent()
        },
        onError: (error) => {
          const code = apiErrorCode(error)
          if (code && STALE_CODES.includes(code)) {
            void reread()
            // The member's views follow too: the team lists show the role.
            void queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() })
            onSent()
          }
        },
      }
    )
  }

  const withdraw = (onDone: () => void) =>
    withdrawMutation.mutate(
      { teamSlug },
      {
        onSuccess: () => {
          void reread()
          notifications.show({
            message: i18next.t('teams.joinRequest.withdrawn'),
            color: 'green',
          })
        },
        onSettled: onDone,
      }
    )

  return {
    send,
    isSending: requestMutation.isPending,
    withdraw,
    isWithdrawing: withdrawMutation.isPending,
  }
}
