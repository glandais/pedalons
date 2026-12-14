import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { getMainSite } from '@/config/appConfig'
import { isSigningOut } from '@/store/authStore'
import { aliasHandoffUrl } from '@/lib/centralSignIn'
import { LoadingPage } from '@/components/common/LoadingSpinner'

/**
 * On a team's own domain (an alias), the pages whose operations only the main site accepts — password
 * reset, e-mail links, consent, device pairing, platform administration — are not shown: the browser
 * goes to the same path on the main site (docs/LEDGER_*.md API-269, WEB-317). A document request is
 * redirected by the server render already (`aliasAuthRedirect`); this covers a navigation of the
 * router, which makes no document request.
 */
export function MainSiteHandoff({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation()
  const location = useLocation()
  const mainSite = getMainSite()
  const target = aliasHandoffUrl({
    pathname: location.pathname,
    search: location.search,
    mainSite,
  })
  useEffect(() => {
    if (target && !isSigningOut()) window.location.replace(target)
  }, [target])
  return target ? (
    <LoadingPage message={t('auth.central.redirecting', { mainName: mainSite?.name })} />
  ) : (
    <>{children}</>
  )
}
