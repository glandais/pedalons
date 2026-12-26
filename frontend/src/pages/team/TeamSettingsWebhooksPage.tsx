import { useCallback, useRef } from 'react'
import { TeamSettingsFrame } from '@/components/team/TeamSettingsFrame'
import {
  TeamCommentWebhookSettings,
  TeamWebhookSettings,
} from '@/components/team/TeamWebhookSettings'
import { useLeaveGuard } from '@/hooks/useLeaveGuard'

export function TeamSettingsWebhooksPage() {
  // Each webhook has its own button: the guard holds the page as long as one is not saved.
  const dirtyRef = useRef({ announcements: false, comments: false })
  const guard = useLeaveGuard(() => dirtyRef.current.announcements || dirtyRef.current.comments)
  const setAnnouncementsDirty = useCallback((dirty: boolean) => {
    dirtyRef.current.announcements = dirty
  }, [])
  const setCommentsDirty = useCallback((dirty: boolean) => {
    dirtyRef.current.comments = dirty
  }, [])

  return (
    <>
      <TeamSettingsFrame subject="webhooks">
        {(team) => (
          <>
            <TeamWebhookSettings teamSlug={team.slug} onDirtyChange={setAnnouncementsDirty} />
            <TeamCommentWebhookSettings teamSlug={team.slug} onDirtyChange={setCommentsDirty} />
          </>
        )}
      </TeamSettingsFrame>
      {guard.dialog}
    </>
  )
}
