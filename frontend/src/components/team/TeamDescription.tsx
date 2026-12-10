import { useTranslation } from 'react-i18next'
import { Paper, Title } from '@mantine/core'
import type { ReactNode } from 'react'
import type { TeamDetailDto } from '@/api/dto'
import { MediaDisplay } from '@/components/common/MediaDisplay'

/**
 * « À propos de l'équipe »: the description the team wrote, framed and titled. The « À propos »
 * page adds its figures under it (`children`); the dashboard shows it alone when it has nothing
 * else to say (docs/LEDGER_*.md WEB-307).
 */
export function TeamDescription({ team, children }: { team: TeamDetailDto; children?: ReactNode }) {
  const { t } = useTranslation()
  return (
    <Paper component="section" aria-labelledby="team-description" p="lg" withBorder>
      <Title order={2} id="team-description" mb="md">
        {t('teams.detail.about.title')}
      </Title>
      <MediaDisplay media={team.about} topHeadingLevel={3} />
      {children}
    </Paper>
  )
}
