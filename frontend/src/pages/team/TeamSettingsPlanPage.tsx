import { Box } from '@mantine/core'
import { TeamPlanForm } from '@/components/team/TeamPlanForm'
import { TeamPlanSummary } from '@/components/team/TeamPlanSummary'
import { TeamSettingsFrame } from '@/components/team/TeamSettingsFrame'
import { selectIsPlatformAdmin, useAuthStore } from '@/store/authStore'

export function TeamSettingsPlanPage() {
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)

  return (
    <TeamSettingsFrame subject="plan">
      {(team) =>
        isPlatformAdmin ? (
          <TeamPlanForm key={team.id} team={team} />
        ) : (
          <Box mt="md">
            <TeamPlanSummary plan={team} />
          </Box>
        )
      }
    </TeamSettingsFrame>
  )
}
