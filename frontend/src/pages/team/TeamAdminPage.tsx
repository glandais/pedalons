import { useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { paths } from '../../config/paths'
import { useTeamAdminData } from './teamAdminData'
import { LoadingPage } from '../../components/common/LoadingSpinner'
import { useTranslation } from 'react-i18next'
import { useAuthStore, selectIsPlatformAdmin } from '@/store/authStore'
import { teamAccess } from '@/lib/teamAccess'

export function TeamAdminPage() {
  const { t } = useTranslation()
  const { teamSlug } = useParams<{ teamSlug: string }>()
  const navigate = useNavigate()

  const { data: team, isLoading } = useTeamAdminData(teamSlug)
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)

  useEffect(() => {
    if (isLoading) return

    if (!team) {
      navigate(paths.teams(), { replace: true })
      return
    }

    // A platform admin administers every team, member or not (docs/LEDGER_*.md API-137).
    const access = teamAccess(team, isPlatformAdmin)
    if (!access.isOrganizer) {
      navigate(paths.team(teamSlug!), { replace: true })
      return
    }

    // Settings is the first tab, for admins; organizers start on the ride templates.
    if (access.isAdmin) {
      navigate(paths.teamSettings(teamSlug!), { replace: true })
      return
    }

    // Redirect to ride templates as the default admin tab
    navigate(paths.rideTemplates(teamSlug!), { replace: true })
  }, [team, isLoading, teamSlug, navigate, isPlatformAdmin])

  return <LoadingPage message={t('loading')} />
}
