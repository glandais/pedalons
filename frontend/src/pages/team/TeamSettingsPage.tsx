import { useTranslation } from 'react-i18next'
import { Box, Text, Title } from '@mantine/core'
import { TeamSettingsGate } from '@/components/team/TeamSettingsFrame'
import { TeamSettingsIndex } from '@/components/team/TeamSettingsIndex'
import { paths } from '@/config/paths'

export function TeamSettingsPage() {
  const { t } = useTranslation()

  return (
    <TeamSettingsGate canonical={(slug) => paths.teamSettings(slug)}>
      {(team) => (
        <Box>
          <Title order={2}>{t('teams.admin.tabs.settings')}</Title>
          <Text c="dimmed" mt="xs">
            {t('teams.settings.subtitle')}
          </Text>
          <TeamSettingsIndex team={team} />
        </Box>
      )}
    </TeamSettingsGate>
  )
}
