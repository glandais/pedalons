import { TeamSettingsForm } from '@/components/team/TeamSettingsForm'
import { TeamSettingsFrame } from '@/components/team/TeamSettingsFrame'

export function TeamSettingsIdentityPage() {
  return (
    <TeamSettingsFrame subject="identity">
      {(team) => <TeamSettingsForm key={team.id} team={team} subject="identity" />}
    </TeamSettingsFrame>
  )
}
