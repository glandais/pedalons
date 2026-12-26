import { TeamSettingsForm } from '@/components/team/TeamSettingsForm'
import { TeamSettingsFrame } from '@/components/team/TeamSettingsFrame'

export function TeamSettingsVisibilityPage() {
  return (
    <TeamSettingsFrame subject="visibility">
      {(team) => <TeamSettingsForm key={team.id} team={team} subject="visibility" />}
    </TeamSettingsFrame>
  )
}
