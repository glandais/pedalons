import { TeamSettingsForm } from '@/components/team/TeamSettingsForm'
import { TeamSettingsFrame } from '@/components/team/TeamSettingsFrame'

export function TeamSettingsDeparturesPage() {
  return (
    <TeamSettingsFrame subject="departures">
      {(team) => <TeamSettingsForm key={team.id} team={team} subject="departures" />}
    </TeamSettingsFrame>
  )
}
