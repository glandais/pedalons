import { useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { paths } from '../../config/paths'
import { teamAdminRootLeavesTo, useTeamAdminData } from './teamAdminData'
import { LoadingPage } from '../../components/common/LoadingSpinner'
import { useTranslation } from 'react-i18next'
import { useAuthStore, selectIsPlatformAdmin } from '@/store/authStore'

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

    // The route's loader answers this first; the page only decides where it kept silent (WEB-378).
    navigate(teamAdminRootLeavesTo(team, isPlatformAdmin), { replace: true })
  }, [team, isLoading, navigate, isPlatformAdmin])

  return <LoadingPage message={t('loading')} />
}
