import { TeamSettingsForm } from '@/components/team/TeamSettingsForm'
import { TeamSettingsFrame } from '@/components/team/TeamSettingsFrame'

export function TeamSettingsFeaturesPage() {
  return (
    <TeamSettingsFrame subject="features">
      {(team) => <TeamSettingsForm key={team.id} team={team} subject="features" />}
    </TeamSettingsFrame>
  )
}
