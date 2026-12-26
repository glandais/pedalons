import { pages } from './pageComponents'
import { handlesSignInItself } from '@/lib/oauthAuthorize'
import type { RouteConfig, RoutesConfig, RouteParams } from './routes.types'
import { pathVariants } from './paths'
import { tRegister } from '@/lib/i18nUtils'
import { prefetchGetTeamQuery } from '@/api/endpoints/teams/teams'
import { getGetRideQueryKey } from '@/api/endpoints/rides/rides'
import { getGetTripQueryKey } from '@/api/endpoints/trips/trips'
import { getGetPostQueryKey } from '@/api/endpoints/posts/posts'
import { getGetRouteQueryKey } from '@/api/endpoints/routes/routes'
import { getGetPageQueryKey } from '@/api/endpoints/team-pages/team-pages'
import { centralLoginDataRedirect } from '@/pages/auth/centralLoginData'
import { platformAdminDataRedirect, teamContentDataRedirect, teamDataRedirect } from './guardTeam'
import { HELP_PAGES } from '@/pages/help/helpCatalog'
import { prefetchFeatures } from '@/pages/features/featuresData'
import { prefetchTeamSwitcher } from '@/components/team/teamSwitcherData'
import {
  prefetchRideDetail,
  prefetchRideMap,
  rideMapDataRedirect,
} from '@/pages/ride/rideDetailData'
import {
  prefetchRideGroupMap,
  rideGroupDataRedirect,
  rideGroupMapDataRedirect,
} from '@/pages/ride/rideGroupData'
import { prefetchRouteList, teamRoutesDataRedirect } from '@/pages/route/routeListData'
import {
  prefetchTripDetail,
  prefetchTripMap,
  tripMapDataRedirect,
} from '@/pages/trip/tripDetailData'
import { prefetchPostDetail } from '@/pages/post/postDetailData'
import { prefetchRouteDetail, prefetchRouteMap } from '@/pages/route/routeDetailData'
import {
  prefetchBlockedUsers,
  prefetchProfileDevices,
  prefetchProfileApplications,
  prefetchProfileNotifications,
  prefetchProfileOverview,
  prefetchProfilePrivacy,
  prefetchProfileSecurity,
} from '@/pages/profile/profileData'
import { prefetchCalendar } from '@/pages/calendar/calendarData'
import { prefetchGpxPreview, prefetchGpxPreviewView } from '@/pages/gpxtool/gpxPreviewData'
import { prefetchGpxPreviewList } from '@/pages/gpxtool/gpxPreviewListData'
import {
  createGpxPreviewDataRedirect,
  prefetchGpxPreviewForm,
  gpxPreviewFormDataRedirect,
} from '@/pages/gpxtool/gpxPreviewFormData'
import { prefetchTeamCalendar, teamCalendarDataRedirect } from '@/pages/calendar/teamCalendarData'
import { prefetchRoutesMap } from '@/pages/route/routesMapData'
import { prefetchStageMap, stageMapDataRedirect } from '@/pages/trip/stageMapData'
import { prefetchTeamForm } from '@/pages/team/teamFormData'
import { prefetchDeviceVerify } from '@/pages/device/deviceVerifyData'
import {
  prefetchCreateRideTemplateForm,
  prefetchEditRideTemplateForm,
  rideTemplateFormLeavesTo,
} from '@/pages/ridetemplate/rideTemplateFormData'
import { prefetchAdminDashboard } from '@/pages/admin/adminDashboardData'
import { prefetchAdminDomains } from '@/pages/admin/adminDomainsData'
import { prefetchAdminTeams } from '@/pages/admin/adminTeamsData'
import { prefetchAdminUsers } from '@/pages/admin/adminUsersData'
import { prefetchAdminOAuthClients } from '@/pages/admin/adminOAuthClientsData'
import { prefetchAdminStats } from '@/pages/admin/adminStatsData'
import { prefetchAdminMaintenance } from '@/pages/admin/adminMaintenanceData'
import { prefetchAdminAndroidBeta } from '@/pages/admin/adminAndroidBetaData'
import { prefetchApps } from '@/pages/apps/appsData'
import { prefetchAdminReports } from '@/pages/admin/adminReportsData'
import { prefetchTeamAbout } from '@/pages/team/teamAboutData'
import { prefetchTeamPage } from '@/pages/team/teamPageData'
import { prefetchTeamPagesAdmin } from '@/pages/team/teamPagesAdminData'
import { editTeamPageLeavesTo, prefetchEditTeamPageForm } from '@/pages/team/teamPageFormData'
import {
  createTripLeavesTo,
  editTripLeavesTo,
  prefetchCreateTripForm,
  prefetchEditTripForm,
} from '@/pages/trip/tripFormData'
import {
  createPostLeavesTo,
  editPostLeavesTo,
  prefetchCreatePostForm,
  prefetchEditPostForm,
} from '@/pages/post/postFormData'
import { prefetchRouteGenerator } from '@/pages/route/routeGeneratorData'
import {
  createRouteLeavesTo,
  editRouteLeavesTo,
  prefetchCreateRouteForm,
  prefetchEditRouteForm,
} from '@/pages/route/routeFormData'
import { prefetchAdDetail, adDetailDataRedirect, adDetailLeavesTo } from '@/pages/ad/adDetailData'
import { editAdDataRedirect, prefetchCreateAdForm, prefetchEditAdForm } from '@/pages/ad/adFormData'
import {
  teamAdminLeavesTo,
  teamAdminRootLeavesTo,
  teamOrganizerLeavesTo,
} from '@/pages/team/teamAdminData'
import {
  prefetchTeamSettingsDepartures,
  prefetchTeamSettingsPlan,
  prefetchTeamSettingsWebhooks,
} from '@/pages/team/teamSettingsData'
import { prefetchNotificationList } from '@/pages/notification/notificationListData'
import { prefetchTeamPlaces } from '@/pages/team/teamPlacesData'
import { prefetchTeamTagsAdmin } from '@/pages/team/teamTagsData'
import { prefetchTeamDirectory, prefetchTeamMembers } from '@/pages/team/teamMembersData'
import { prefetchTeamReports } from '@/pages/team/teamReportsData'
import { prefetchRideTemplateList } from '@/pages/ridetemplate/rideTemplateListData'
import { prefetchRideProgram } from '@/pages/ridetemplate/rideProgramData'
import {
  createRideLeavesTo,
  editRideLeavesTo,
  prefetchCreateRideForm,
  prefetchEditRideForm,
} from '@/pages/ride/rideFormData'
import { prefetchHomeFeed } from '@/pages/home/homeFeedData'
import { prefetchTeamList } from '@/pages/team/teamListData'
import { prefetchTeamHome } from '@/pages/team/teamHomeData'
import { prefetchTeamAgenda, teamAgendaDataRedirect } from '@/pages/team/teamAgendaData'
import { prefetchTeamPosts, teamPostsDataRedirect } from '@/pages/team/teamPostsData'
import {
  homeFeedRedirect,
  teamAgendaRedirect,
  teamHomeRedirect,
  teamRidesRedirect,
  teamTripsRedirect,
} from '@/pages/team/teamLegacyRedirects'
import { prefetchAdList, adListDataRedirect } from '@/pages/ad/adListData'
import { prefetchAllRouteList, prefetchAllRoutesMap } from '@/pages/route/allRouteListData'
import {
  homeMeta,
  teamsMeta,
  teamDetailMeta,
  teamAboutMeta,
  teamPageMeta,
  rideMeta,
  rideGroupMeta,
  tripMeta,
  stageMeta,
  postMeta,
  routeMeta,
  gpxBlankMapMeta,
  gpxPreviewMeta,
  appsMeta,
  featuresMeta,
  privacyMeta,
  termsMeta,
  supportMeta,
  helpMeta,
  helpPageMeta,
  loginMeta,
} from './routeMeta'
import { useAuthStore } from '@/store/authStore'
import type { QueryClient } from '@tanstack/react-query'

/**
 * `prefetch` for an authenticated, team-scoped screen — every form and admin page under
 * `/teams/{slug}/…`.
 *
 * They all render the team's name (breadcrumb, layout header) yet none of them used to prefetch
 * it, so `GET /api/teams/{slug}` was the single most repeated prefetch gap found: ~20 routes
 * fetching the same already-cacheable object after the first paint. `extra` adds whatever else the
 * page reads — pass the same `prefetchXxxQuery` its read-only sibling route uses, so the query key
 * matches by construction rather than by hand-copying params.
 *
 * Skipped entirely for an anonymous request: these routes render a redirect, not a page, so the
 * fetch would be wasted (and the API call pointless) before the guard sends the visitor away.
 */
function teamScopedPrefetch(
  extra?: (queryClient: QueryClient, params: RouteParams, url: URL) => Promise<unknown>
): (queryClient: QueryClient, params: RouteParams, url: URL) => Promise<void> {
  return async (queryClient, params, url) => {
    if (!useAuthStore.getState().isAuthenticated) return
    await Promise.all([
      prefetchGetTeamQuery(queryClient, params.teamSlug!),
      extra ? extra(queryClient, params, url) : Promise.resolve(),
    ])
  }
}

/**
 * A route that mounts `TeamLayout` adds the team switcher's listing to its own data
 * (docs/LEDGER_*.md WEB-111) — the same on every such route, so it is not repeated in each page's
 * companion module.
 */
async function withTeamSwitcher(queryClient: QueryClient, page: Promise<unknown>): Promise<void> {
  await Promise.all([page, prefetchTeamSwitcher(queryClient)])
}

export const routesConfig: RoutesConfig = [
  // === Home ===
  {
    id: 'home',
    paths: pathVariants.home(),
    component: pages.HomePage,
    auth: 'public',
    parentId: null,
    index: true,
    navGroup: 'home',
    breadcrumb: { type: 'static', i18nKey: tRegister('home.tabs.feed') },
    // A former « À venir » link (`?w=upcoming`, RL15) loses its period: « Tout » holds it.
    redirect: (_params, url) => homeFeedRedirect(url.searchParams),
    // Resolves the feed the URL actually asks for, filters and page included, the same way
    // HomePage does: the membership probe of `useMembershipDefault` feeds the schema's default,
    // the query string overrides it, and `publicationApiParams` projects the result.
    prefetch: (queryClient, _params, url) => prefetchHomeFeed(queryClient, url),
    meta: homeMeta,
  },
  {
    id: 'all-routes',
    paths: pathVariants.allRoutes(),
    component: pages.AllRoutesPage,
    auth: 'public',
    // Not indexed: routes are a map and a GPX rather than a text to index, which is why they are
    // left out of the sitemap (docs/LEDGER_*.md WEB-31) — and this catalogue lists nothing else,
    // under as many URLs as there are filter combinations.
    noindex: true,
    parentId: null,
    navGroup: 'home',
    breadcrumb: { type: 'static', i18nKey: tRegister('nav.explore') },
    // Matches AllRoutesPage's initial useListAllRoutes key when no URL filters are set. Signed
    // in, the list's `minRole` depends on team membership (see useMembershipDefault) —
    // replicated here so the resolved variant, not a guess, lands in the cache (same pattern as
    // the `home` and `teams` routes).
    prefetch: (queryClient, _params, url) => prefetchAllRouteList(queryClient, url),
  },
  {
    id: 'all-routes-map',
    paths: pathVariants.allRoutesMap(),
    component: pages.AllRoutesMapPage,
    auth: 'public',
    // Not indexed, like `all-routes`: a map page (docs/LEDGER_*.md WEB-31).
    noindex: true,
    parentId: 'all-routes',
    navGroup: 'home',
    breadcrumb: { type: 'static', i18nKey: tRegister('routes.view.map') },
    // Matches AllRoutesMapPage's initial useGetAllRoutesBounds key when no URL filters are set —
    // same minRole resolution as `all-routes` above.
    prefetch: (queryClient, _params, url) => prefetchAllRoutesMap(queryClient, url),
  },

  // === GPX Tools Routes ===
  {
    id: 'gpx-tools',
    paths: pathVariants.gpxTools(),
    component: pages.GpxToolsPage,
    auth: 'authenticated',
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('gpxTools.title') },
  },
  {
    id: 'gpx-tools-list',
    paths: pathVariants.gpxToolsList(),
    component: pages.MyGpxPreviewsPage,
    auth: 'authenticated',
    parentId: 'gpx-tools',
    breadcrumb: { type: 'static', i18nKey: tRegister('gpxTools.listFiles.title') },
    prefetch: (queryClient, _params, url) => prefetchGpxPreviewList(queryClient, url),
  },
  {
    id: 'gpx-tools-new',
    paths: pathVariants.gpxToolsNew(),
    component: pages.CreateGpxPreviewPage,
    auth: 'authenticated',
    parentId: 'gpx-tools',
    breadcrumb: { type: 'static', i18nKey: tRegister('gpxTools.createFromScratch.title') },
    dataRedirect: createGpxPreviewDataRedirect,
  },
  {
    id: 'gpx-tools-blank-map',
    paths: pathVariants.gpxToolsBlankMap(),
    component: pages.GpxBlankMapPage,
    // A map with nothing on it reads only /api/config: anyone may open it, signed in or not.
    auth: 'public',
    // Nothing to index — an empty map is the same page on every domain.
    noindex: true,
    layout: 'bare',
    parentId: 'gpx-tools',
    breadcrumb: { type: 'static', i18nKey: tRegister('gpxTools.blankMap.pageTitle') },
    meta: gpxBlankMapMeta,
  },
  {
    id: 'gpx-tools-view',
    paths: pathVariants.gpxToolsView(':previewId'),
    component: pages.GpxPreviewPage,
    // The link is shareable: holding the unguessable id is enough to view it.
    auth: 'public',
    // Not indexed: a member's own file, shown to whoever holds the link — like unlisted content
    // (docs/LEDGER_*.md WEB-4).
    noindex: true,
    parentId: 'gpx-tools',
    breadcrumb: { type: 'dynamic', entity: 'gpxPreview' },
    // Public/anonymous endpoint — prefetches fine under stateless SSR, and feeds gpxPreviewMeta.
    prefetch: (queryClient, params) => prefetchGpxPreviewView(queryClient, params.previewId!),
    meta: gpxPreviewMeta,
  },
  {
    id: 'gpx-tools-map',
    paths: pathVariants.gpxToolsMap(':previewId'),
    component: pages.GpxPreviewFullscreenMapPage,
    // The link is shareable: holding the unguessable id is enough to view it.
    auth: 'public',
    // Not indexed: a member's own file, shown to whoever holds the link — like unlisted content
    // (docs/LEDGER_*.md WEB-4).
    noindex: true,
    layout: 'bare',
    parentId: 'gpx-tools-view',
    breadcrumb: { type: 'static', i18nKey: tRegister('map.fullscreen.title') },
    pageTitle: { type: 'parent' },
    // Public/anonymous endpoint — prefetches fine under stateless SSR, and feeds gpxPreviewMeta.
    prefetch: (queryClient, params) => prefetchGpxPreview(queryClient, params.previewId!),
    meta: gpxPreviewMeta,
  },
  {
    id: 'gpx-tools-edit',
    paths: pathVariants.gpxToolsEdit(':previewId'),
    component: pages.EditGpxPreviewPage,
    // Editing is owner-only: `dataRedirect` sends anyone else to the read view.
    auth: 'authenticated',
    parentId: 'gpx-tools-view',
    breadcrumb: { type: 'static', i18nKey: tRegister('gpxTools.edit.title') },
    pageTitle: { type: 'edit', entity: 'gpxPreview' },
    prefetch: (queryClient, params) => prefetchGpxPreviewForm(queryClient, params.previewId!),
    dataRedirect: gpxPreviewFormDataRedirect,
  },

  // === Apps ===
  {
    id: 'apps',
    paths: pathVariants.apps(),
    component: pages.AppsPage,
    auth: 'public',
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('apps.title') },
    prefetch: (queryClient) => prefetchApps(queryClient),
    meta: appsMeta,
  },

  // === Features (static presentation of the product; only the reader's team listing is prefetched) ===
  {
    id: 'features',
    paths: pathVariants.features(),
    component: pages.FeaturesPage,
    auth: 'public',
    parentId: null,
    prefetch: (queryClient) => prefetchFeatures(queryClient),
    breadcrumb: { type: 'static', i18nKey: tRegister('nav.features') },
    meta: featuresMeta,
  },

  // === Legal Routes ===
  {
    id: 'privacy',
    meta: privacyMeta,
    paths: pathVariants.privacy(),
    component: pages.PrivacyPolicyPage,
    auth: 'public',
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('legal.privacy.title') },
  },
  {
    id: 'terms',
    meta: termsMeta,
    paths: pathVariants.terms(),
    component: pages.TermsOfServicePage,
    auth: 'public',
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('legal.terms.title') },
  },
  {
    id: 'support',
    meta: supportMeta,
    paths: pathVariants.support(),
    component: pages.SupportPage,
    auth: 'public',
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('legal.support.title') },
  },

  // === Help centre (docs/LEDGER_*.md WEB-289) ===
  {
    id: 'help',
    meta: helpMeta,
    paths: pathVariants.help(),
    component: pages.HelpHomePage,
    auth: 'public',
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('help.title') },
  },
  ...HELP_PAGES.map((page): RouteConfig => ({
    id: `help-${page.id}`,
    meta: helpPageMeta(page.id),
    paths: {
      fr: pathVariants.helpPage(page.slugs.fr).fr,
      en: pathVariants.helpPage(page.slugs.en).en,
    },
    component: pages.HelpArticlePage,
    auth: 'public',
    parentId: 'help',
    breadcrumb: { type: 'static', i18nKey: tRegister(`help.pages.${page.id}.title`) },
  })),

  // === Auth Routes ===
  {
    id: 'login',
    meta: loginMeta,
    paths: pathVariants.login(),
    component: pages.LoginPage,
    auth: 'unauthenticated',
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('auth.login.pageTitle') },
  },
  {
    // The main site's sign-in screen for a team's own domain (docs/LEDGER_*.md API-269, WEB-317).
    // Public: a signed-in member gets the « Continuer en tant que » card, an anonymous one the form.
    id: 'central-login',
    paths: pathVariants.centralLogin(),
    component: pages.CentralLoginPage,
    auth: 'public',
    noindex: true,
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('auth.login.pageTitle') },
    dataRedirect: centralLoginDataRedirect,
  },
  {
    // The consent screen of the OAuth flow for external applications (docs/LEDGER_*.md API-199).
    id: 'oauth-authorize',
    paths: pathVariants.oauthAuthorize(),
    component: pages.OAuthAuthorizePage,
    // Public so that `prompt=none` can answer without a session (docs/LEDGER_*.md API-270), and so
    // that `prompt=login` and `max_age` show one sign-in form, their own (API-275): the page wraps
    // itself in the sign-in guard otherwise. Never indexed (routeIndexable reads `public`).
    auth: 'public',
    authFromSearch: (search) => (handlesSignInItself(search) ? 'public' : 'authenticated'),
    noindex: true,
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('oauth.title') },
  },
  {
    id: 'device-verify-garmin',
    paths: pathVariants.deviceVerifyGarmin(),
    component: pages.DeviceVerifyPage,
    auth: 'authenticated',
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('device.title') },
    prefetch: (queryClient, _params, url) => prefetchDeviceVerify(queryClient, url),
  },
  {
    id: 'device-verify-karoo',
    paths: pathVariants.deviceVerifyKaroo(),
    component: pages.DeviceVerifyPage,
    auth: 'authenticated',
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('device.title') },
    prefetch: (queryClient, _params, url) => prefetchDeviceVerify(queryClient, url),
  },
  {
    // The Hammerhead step of a Karoo pairing alone (docs/LEDGER_*.md API-63).
    id: 'device-hammerhead',
    paths: pathVariants.deviceHammerhead(),
    component: pages.DeviceVerifyPage,
    auth: 'authenticated',
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('device.title') },
    prefetch: (queryClient, _params, url) => prefetchDeviceVerify(queryClient, url),
  },
  {
    id: 'verify-email',
    paths: pathVariants.verifyEmail(),
    component: pages.VerifyEmailPage,
    auth: 'public',
    // Not indexed: transactional, opened from a link carrying its token in the query string.
    noindex: true,
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('auth.verifyEmail.title') },
  },
  {
    // Public, not authenticated: the page has to be able to say who is inviting and to what before
    // anyone signs in, or a signed-out invitee lands on a bare login form with no explanation.
    id: 'invitation',
    paths: pathVariants.invitation(),
    component: pages.AcceptInvitationPage,
    auth: 'public',
    // Not indexed: transactional, opened from a link carrying its token in the query string.
    noindex: true,
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('invitations.accept.pageTitle') },
  },
  {
    // A team's invitation link (API-340). No prefetch: the server renders a loader and a generic
    // title, so a preview robot learns nothing of the team.
    id: 'team-join',
    paths: pathVariants.teamJoin(),
    component: pages.JoinByLinkPage,
    auth: 'public',
    // Not indexed: transactional, opened from a link carrying its token in the query string.
    noindex: true,
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('invitations.link.pageTitle') },
  },
  {
    // Public for the same reason as `invitation`: a signed-out admin arriving from biketeam must see
    // what is being moved before signing in. The signed request in ?request= is not a credential;
    // confirming needs a session. See docs/plans/2026-09-22-biketeam-live-migration.md §4.3.
    id: 'biketeam-migration',
    paths: pathVariants.biketeamMigration(),
    component: pages.BiketeamMigrationPage,
    auth: 'public',
    // Not indexed: transactional, opened from a link carrying its token in the query string.
    noindex: true,
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('biketeamMigration.pageTitle') },
  },
  {
    id: 'forgot-password',
    paths: pathVariants.forgotPassword(),
    component: pages.ForgotPasswordPage,
    auth: 'unauthenticated',
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('auth.forgotPassword.title') },
  },
  {
    id: 'reset-password',
    paths: pathVariants.resetPassword(),
    component: pages.ResetPasswordPage,
    auth: 'public',
    // Not indexed: transactional, opened from a link carrying its token in the query string.
    noindex: true,
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('auth.resetPassword.pageTitle') },
  },
  // === Profile: the overview, then one page per subject (contracts/routes.yaml) ===
  {
    id: 'profile',
    paths: pathVariants.profile(),
    component: pages.ProfileOverviewPage,
    auth: 'authenticated',
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('nav.profile') },
    // `/me` is seeded by the server with the session; the summary carries every state line.
    prefetch: (queryClient) => prefetchProfileOverview(queryClient),
  },
  {
    id: 'profile-preferences',
    paths: pathVariants.profilePreferences(),
    component: pages.ProfilePreferencesPage,
    auth: 'authenticated',
    parentId: 'profile',
    breadcrumb: { type: 'static', i18nKey: tRegister('profile.nav.preferences') },
    // Reads `/me` only, which the server seeds.
  },
  {
    id: 'profile-notifications',
    paths: pathVariants.profileNotifications(),
    component: pages.ProfileNotificationsPage,
    auth: 'authenticated',
    parentId: 'profile',
    breadcrumb: { type: 'static', i18nKey: tRegister('profile.nav.notifications') },
    prefetch: (queryClient) => prefetchProfileNotifications(queryClient),
  },
  {
    id: 'profile-devices',
    paths: pathVariants.profileDevices(),
    component: pages.ProfileDevicesPage,
    auth: 'authenticated',
    parentId: 'profile',
    breadcrumb: { type: 'static', i18nKey: tRegister('profile.nav.devices') },
    prefetch: (queryClient) => prefetchProfileDevices(queryClient),
  },
  {
    // Declared OAuth applications (docs/LEDGER_*.md API-201, WEB-316): a sub-page of the devices.
    id: 'profile-applications',
    paths: pathVariants.profileApplications(),
    component: pages.ProfileApplicationsPage,
    auth: 'authenticated',
    parentId: 'profile-devices',
    breadcrumb: { type: 'static', i18nKey: tRegister('profile.applications.title') },
    prefetch: (queryClient) => prefetchProfileApplications(queryClient),
  },
  {
    id: 'profile-security',
    paths: pathVariants.profileSecurity(),
    component: pages.ProfileSecurityPage,
    auth: 'authenticated',
    parentId: 'profile',
    breadcrumb: { type: 'static', i18nKey: tRegister('profile.nav.security') },
    prefetch: (queryClient) => prefetchProfileSecurity(queryClient),
  },
  {
    id: 'profile-privacy',
    paths: pathVariants.profilePrivacy(),
    component: pages.ProfilePrivacyPage,
    auth: 'authenticated',
    parentId: 'profile',
    breadcrumb: { type: 'static', i18nKey: tRegister('profile.nav.privacy') },
    prefetch: (queryClient) => prefetchProfilePrivacy(queryClient),
  },
  {
    id: 'blocked-users',
    paths: pathVariants.blockedUsers(),
    component: pages.BlockedUsersPage,
    auth: 'authenticated',
    parentId: 'profile-privacy',
    breadcrumb: { type: 'static', i18nKey: tRegister('profile.blockedUsers.title') },
    prefetch: (queryClient) => prefetchBlockedUsers(queryClient),
  },
  {
    id: 'profile-account',
    paths: pathVariants.profileAccount(),
    component: pages.ProfileAccountPage,
    auth: 'authenticated',
    parentId: 'profile',
    breadcrumb: { type: 'static', i18nKey: tRegister('profile.nav.account') },
    // Reads `/me` only; the deletion impact is read when its confirmation opens.
  },
  {
    id: 'profile-help',
    paths: pathVariants.profileHelp(),
    component: pages.ProfileHelpPage,
    auth: 'authenticated',
    parentId: 'profile',
    breadcrumb: { type: 'static', i18nKey: tRegister('profile.nav.help') },
    // The version is the footer's, which the server prefetches for every document.
  },
  {
    id: 'notifications',
    paths: pathVariants.notifications(),
    component: pages.NotificationListPage,
    auth: 'authenticated',
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('notifications.title') },
    prefetch: (queryClient, _params, url) => prefetchNotificationList(queryClient, url),
  },
  // No prefetch: a message never goes into a server-rendered document (docs/LEDGER_*.md MSG-2).
  {
    id: 'messages',
    paths: pathVariants.messages(),
    component: pages.MessagesPage,
    auth: 'authenticated',
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('messages.title') },
  },
  {
    id: 'conversation',
    paths: pathVariants.conversation(':conversationId'),
    component: pages.MessagesPage,
    auth: 'authenticated',
    parentId: 'messages',
    breadcrumb: { type: 'static', i18nKey: tRegister('messages.conversation') },
  },
  {
    id: 'calendar',
    paths: pathVariants.calendar(),
    component: pages.CalendarPage,
    auth: 'authenticated',
    parentId: null,
    navGroup: 'home',
    breadcrumb: { type: 'static', i18nKey: tRegister('calendar.title') },
    // CalendarPage's first events query, keyed on the same `getInitialCalendarRange()` the hook
    // seeds its state with. The window is wider than any single view on purpose, so the visible
    // grid `CalendarView` reports on mount — and every step within six months — is served from it.
    prefetch: (queryClient, _params, url) => prefetchCalendar(queryClient, url),
  },

  // === Team Routes ===
  {
    id: 'teams',
    paths: pathVariants.teams(),
    component: pages.TeamListPage,
    auth: 'public',
    parentId: null,
    navGroup: 'home',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.title') },
    hideWhenSingleTeam: true,
    // Matches TeamListPage's initial useListTeams key when no URL filters are set (search
    // undefined, page 0). Signed in, the list's `minRole` depends on team membership (see
    // useMembershipDefault) — replicated here so the resolved variant, not a guess, lands in the
    // cache. Without this, a signed-in visitor's real first query misses the SSR cache and
    // refetches after hydration (member: wrong shape cached; non-member: the optimistic
    // "member" default used while the probe is loading fires one fetch, then correcting to
    // "all" fires a second) — hydrating with the resolved probe result upfront skips that
    // optimistic guess entirely.
    prefetch: (queryClient, _params, url) => prefetchTeamList(queryClient, url),
    meta: teamsMeta,
  },
  {
    id: 'teams-new',
    paths: pathVariants.teamsNew(),
    component: pages.CreateTeamPage,
    auth: 'authenticated',
    parentId: 'teams',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.create.title') },
    prefetch: (queryClient) => prefetchTeamForm(queryClient),
    showBackLink: true,
    hideWhenSingleTeam: true,
  },
  {
    id: 'team-detail',
    paths: pathVariants.team(':teamSlug'),
    component: pages.TeamHomePage,
    auth: 'public',
    parentId: 'teams',
    navGroup: 'team',
    breadcrumb: { type: 'dynamic', entity: 'team' },
    // The dashboard, for everyone (API-86): a member gets their own blocks on top of the public
    // part — see pages/team/teamHomeData.ts. The former feed's addresses (`?tab=publications`, a
    // visitor's `?type=…`) lead to the agenda or the posts (ledger WEB-68).
    redirect: (params, url) => teamHomeRedirect(params.teamSlug!, url.searchParams),
    prefetch: (queryClient, params) =>
      withTeamSwitcher(queryClient, prefetchTeamHome(queryClient, params.teamSlug!)),
    meta: teamDetailMeta,
  },
  // « Agenda » — the team's rides and trips, upcoming first — and « Publications », its posts,
  // newest first (ledger WEB-68, plan docs/plans/archive/2026-10-06-team-agenda.md). A ride's and a trip's
  // page hang under the agenda, a post's under the posts.
  {
    id: 'team-agenda',
    paths: pathVariants.teamAgenda(':teamSlug'),
    component: pages.TeamAgendaPage,
    auth: 'public',
    parentId: 'team-detail',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.detail.tabs.agenda') },
    // « À venir » and « Passées » are gone (RL15): their links open « Toutes les dates ».
    redirect: (params, url) => teamAgendaRedirect(params.teamSlug!, url.searchParams),
    prefetch: (queryClient, params, url) =>
      withTeamSwitcher(queryClient, prefetchTeamAgenda(queryClient, params.teamSlug!, url)),
    dataRedirect: teamAgendaDataRedirect,
  },
  {
    id: 'team-posts',
    paths: pathVariants.teamPosts(':teamSlug'),
    component: pages.TeamPostsPage,
    auth: 'public',
    parentId: 'team-detail',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.detail.tabs.posts') },
    prefetch: (queryClient, params, url) =>
      withTeamSwitcher(queryClient, prefetchTeamPosts(queryClient, params.teamSlug!, url)),
    dataRedirect: teamPostsDataRedirect,
  },
  // The former « Sorties » and « Voyages » tabs (WEB-64), kept for the links already out there:
  // their loader redirects to the agenda, so the page never renders.
  {
    id: 'team-rides',
    paths: pathVariants.teamRides(':teamSlug'),
    component: pages.TeamAgendaPage,
    auth: 'public',
    parentId: 'team-detail',
    redirect: (params, url) => teamRidesRedirect(params.teamSlug!, url.searchParams),
  },
  {
    id: 'team-trips',
    paths: pathVariants.teamTrips(':teamSlug'),
    component: pages.TeamAgendaPage,
    auth: 'public',
    parentId: 'team-detail',
    redirect: (params, url) => teamTripsRedirect(params.teamSlug!, url.searchParams),
  },
  {
    id: 'team-about',
    paths: pathVariants.teamAbout(':teamSlug'),
    component: pages.TeamAboutPage,
    auth: 'public',
    parentId: 'team-detail',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.detail.tabs.about') },
    prefetch: (queryClient, params) =>
      withTeamSwitcher(queryClient, prefetchTeamAbout(queryClient, params.teamSlug!)),
    meta: teamAboutMeta,
  },
  {
    // The members' own directory (docs/LEDGER_*.md WEB-1); `team-members` is the admin screen.
    // Signed-in only: the server lets an organiser, or a member of a team that opened its
    // directory, read it (API-39), and the page shows its 403 to anyone else.
    id: 'team-directory',
    paths: pathVariants.teamMembers(':teamSlug'),
    component: pages.TeamDirectoryPage,
    auth: 'authenticated',
    // A team section of its own (WEB-112): the team is its parent, like the row's other tabs.
    parentId: 'team-detail',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.detail.members.title') },
    prefetch: teamScopedPrefetch((qc, p, url) =>
      withTeamSwitcher(qc, prefetchTeamDirectory(qc, p.teamSlug!, url))
    ),
  },
  {
    id: 'team-calendar',
    paths: pathVariants.teamCalendar(':teamSlug'),
    component: pages.TeamCalendarPage,
    // Member-only server-side: `@PermitAll` on TeamCalendarResource only lets the token-authed ICS
    // feed through, while `CalendarAccessChecker` LIST requires a signed-in user *and* a team role.
    // The agenda's calendar view (WEB-69): its own path, under the agenda.
    auth: 'authenticated',
    parentId: 'team-agenda',
    breadcrumb: { type: 'static', i18nKey: tRegister('calendar.title') },
    pageTitle: { type: 'parent' },
    prefetch: (queryClient, params) =>
      withTeamSwitcher(queryClient, prefetchTeamCalendar(queryClient, params.teamSlug!)),
    dataRedirect: teamCalendarDataRedirect,
  },
  {
    id: 'team-page',
    paths: pathVariants.teamPage(':teamSlug', ':pageSlug'),
    component: pages.TeamPageDetailPage,
    auth: 'public',
    parentId: 'team-detail',
    breadcrumb: { type: 'dynamic', entity: 'teamPage' },
    prefetch: (queryClient, params) =>
      withTeamSwitcher(
        queryClient,
        prefetchTeamPage(queryClient, params.teamSlug!, params.pageSlug!)
      ),
    meta: teamPageMeta,
  },
  // === Team Admin Routes ===
  {
    id: 'team-admin',
    paths: pathVariants.teamAdmin(':teamSlug'),
    component: pages.TeamAdminPage,
    auth: 'authenticated',
    parentId: 'team-detail',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.admin.title') },
    prefetch: teamScopedPrefetch(),
    dataRedirect: teamDataRedirect(teamAdminRootLeavesTo),
  },
  {
    id: 'team-admin-places',
    paths: pathVariants.teamAdminPlaces(':teamSlug'),
    component: pages.TeamPlacesPage,
    auth: 'authenticated',
    parentId: 'team-admin',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.admin.tabs.places') },
    prefetch: teamScopedPrefetch((qc, p, url) => prefetchTeamPlaces(qc, p.teamSlug!, url)),
    dataRedirect: teamDataRedirect(teamOrganizerLeavesTo),
  },
  {
    // The tag vocabulary (docs/LEDGER_*.md WEB-40) — team admins only, the page redirects others.
    id: 'team-admin-tags',
    paths: pathVariants.teamAdminTags(':teamSlug'),
    component: pages.TeamTagsPage,
    auth: 'authenticated',
    parentId: 'team-admin',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.admin.tabs.tags') },
    prefetch: teamScopedPrefetch((qc, p) => prefetchTeamTagsAdmin(qc, p.teamSlug!)),
    dataRedirect: teamDataRedirect(teamAdminLeavesTo),
  },
  {
    id: 'team-admin-pages',
    paths: pathVariants.teamAdminPages(':teamSlug'),
    component: pages.TeamPagesAdminPage,
    auth: 'authenticated',
    parentId: 'team-admin',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.admin.tabs.pages') },
    prefetch: teamScopedPrefetch((qc, p) => prefetchTeamPagesAdmin(qc, p.teamSlug!)),
    dataRedirect: teamDataRedirect(teamAdminLeavesTo),
  },
  {
    id: 'team-admin-page-new',
    paths: pathVariants.teamAdminPageNew(':teamSlug'),
    component: pages.CreateTeamPagePage,
    auth: 'authenticated',
    parentId: 'team-admin-pages',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.pages.create.title') },
    prefetch: teamScopedPrefetch(),
    showBackLink: true,
    dataRedirect: teamDataRedirect(teamAdminLeavesTo),
  },
  {
    id: 'team-admin-page-edit',
    paths: pathVariants.teamAdminPageEdit(':teamSlug', ':pageSlug'),
    component: pages.EditTeamPagePage,
    auth: 'authenticated',
    parentId: 'team-admin-pages',
    breadcrumb: { type: 'dynamic', entity: 'teamPage' },
    pageTitle: { type: 'edit', entity: 'teamPage' },
    prefetch: teamScopedPrefetch((qc, p) => prefetchEditTeamPageForm(qc, p.teamSlug!, p.pageSlug!)),
    showBackLink: true,
    dataRedirect: teamContentDataRedirect(
      (p) => getGetPageQueryKey(p.teamSlug!, p.pageSlug!),
      editTeamPageLeavesTo
    ),
  },
  {
    id: 'team-members',
    paths: pathVariants.teamAdminMembers(':teamSlug'),
    component: pages.TeamMembersPage,
    auth: 'authenticated',
    parentId: 'team-admin',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.admin.tabs.members') },
    // « Membres » is also the directory's tab: « Membres · Gestion de l'équipe » tells them apart (docs/LEDGER_*.md WEB-208, WEB-112).
    pageTitle: { type: 'withParent' },
    prefetch: teamScopedPrefetch((qc, p, url) => prefetchTeamMembers(qc, p.teamSlug!, url)),
    dataRedirect: teamDataRedirect(teamAdminLeavesTo),
  },
  {
    id: 'team-admin-reports',
    paths: pathVariants.teamAdminReports(':teamSlug'),
    component: pages.TeamReportsPage,
    auth: 'authenticated',
    parentId: 'team-admin',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.admin.tabs.reports') },
    prefetch: teamScopedPrefetch((qc, p, url) => prefetchTeamReports(qc, p.teamSlug!, url)),
    dataRedirect: teamDataRedirect(teamOrganizerLeavesTo),
  },
  {
    id: 'team-settings',
    paths: pathVariants.teamSettings(':teamSlug'),
    component: pages.TeamSettingsPage,
    auth: 'authenticated',
    parentId: 'team-admin',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.admin.tabs.settings') },
    prefetch: teamScopedPrefetch((qc, p) => prefetchTeamSettingsWebhooks(qc, p.teamSlug!)),
    dataRedirect: teamDataRedirect(teamAdminLeavesTo),
  },
  {
    id: 'team-settings-identity',
    paths: pathVariants.teamSettingsIdentity(':teamSlug'),
    component: pages.TeamSettingsIdentityPage,
    auth: 'authenticated',
    parentId: 'team-settings',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.settings.subject.identity') },
    pageTitle: { type: 'withParent' },
    prefetch: teamScopedPrefetch(),
    dataRedirect: teamDataRedirect(teamAdminLeavesTo),
  },
  {
    id: 'team-settings-departures',
    paths: pathVariants.teamSettingsDepartures(':teamSlug'),
    component: pages.TeamSettingsDeparturesPage,
    auth: 'authenticated',
    parentId: 'team-settings',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.settings.subject.departures') },
    pageTitle: { type: 'withParent' },
    prefetch: teamScopedPrefetch((qc, p) => prefetchTeamSettingsDepartures(qc, p.teamSlug!)),
    dataRedirect: teamDataRedirect(teamAdminLeavesTo),
  },
  {
    id: 'team-settings-visibility',
    paths: pathVariants.teamSettingsVisibility(':teamSlug'),
    component: pages.TeamSettingsVisibilityPage,
    auth: 'authenticated',
    parentId: 'team-settings',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.settings.subject.visibility') },
    pageTitle: { type: 'withParent' },
    prefetch: teamScopedPrefetch(),
    dataRedirect: teamDataRedirect(teamAdminLeavesTo),
  },
  {
    id: 'team-settings-features',
    paths: pathVariants.teamSettingsFeatures(':teamSlug'),
    component: pages.TeamSettingsFeaturesPage,
    auth: 'authenticated',
    parentId: 'team-settings',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.settings.subject.features') },
    pageTitle: { type: 'withParent' },
    prefetch: teamScopedPrefetch(),
    dataRedirect: teamDataRedirect(teamAdminLeavesTo),
  },
  {
    id: 'team-settings-plan',
    paths: pathVariants.teamSettingsPlan(':teamSlug'),
    component: pages.TeamSettingsPlanPage,
    auth: 'authenticated',
    parentId: 'team-settings',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.settings.subject.plan') },
    pageTitle: { type: 'withParent' },
    prefetch: teamScopedPrefetch((qc, p) => prefetchTeamSettingsPlan(qc, p.teamSlug!)),
    dataRedirect: teamDataRedirect(teamAdminLeavesTo),
  },
  {
    id: 'team-settings-webhooks',
    paths: pathVariants.teamSettingsWebhooks(':teamSlug'),
    component: pages.TeamSettingsWebhooksPage,
    auth: 'authenticated',
    parentId: 'team-settings',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.settings.subject.webhooks') },
    pageTitle: { type: 'withParent' },
    prefetch: teamScopedPrefetch((qc, p) => prefetchTeamSettingsWebhooks(qc, p.teamSlug!)),
    dataRedirect: teamDataRedirect(teamAdminLeavesTo),
  },
  {
    id: 'team-settings-delete',
    paths: pathVariants.teamSettingsDelete(':teamSlug'),
    component: pages.TeamSettingsDeletePage,
    auth: 'authenticated',
    parentId: 'team-settings',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.settings.subject.delete') },
    pageTitle: { type: 'withParent' },
    prefetch: teamScopedPrefetch(),
    dataRedirect: teamDataRedirect(teamAdminLeavesTo),
  },

  // === Ride Routes ===
  // A ride's page hangs under the agenda (WEB-68), its creation under the team.
  {
    id: 'ride-new',
    paths: pathVariants.rideNew(':teamSlug'),
    component: pages.RideFormPage,
    auth: 'authenticated',
    parentId: 'team-detail',
    breadcrumb: { type: 'static', i18nKey: tRegister('rides.create.title') },
    prefetch: teamScopedPrefetch((qc, p, url) => prefetchCreateRideForm(qc, p.teamSlug!, url)),
    showBackLink: true,
    dataRedirect: teamDataRedirect(createRideLeavesTo),
  },
  {
    id: 'ride-detail',
    paths: pathVariants.ride(':teamSlug', ':rideSlug'),
    component: pages.RideDetailPage,
    auth: 'public',
    parentId: 'team-agenda',
    breadcrumb: { type: 'dynamic', entity: 'ride' },
    prefetch: (queryClient, params, url) =>
      prefetchRideDetail(queryClient, params.teamSlug!, params.rideSlug!, url),
    meta: rideMeta,
  },
  {
    // One group of a ride (ledger WEB-77): the ride's page opened on that group (WEB-310). The same
    // component reference as `ride-detail`, which is what keeps the page — its map — mounted from
    // one address to the other: no parent route, no second `lazyPage` of that module.
    id: 'ride-group',
    paths: pathVariants.rideGroup(':teamSlug', ':rideSlug', ':groupId'),
    component: pages.RideDetailPage,
    auth: 'public',
    parentId: 'ride-detail',
    breadcrumb: { type: 'dynamic', entity: 'rideGroup' },
    prefetch: (queryClient, params, url) =>
      prefetchRideDetail(queryClient, params.teamSlug!, params.rideSlug!, url, params.groupId),
    // A ride with at most one group has nothing to choose: its own page is the group's (WEB-79).
    dataRedirect: rideGroupDataRedirect,
    meta: rideGroupMeta,
  },
  {
    // The group's map in full screen (ledger WEB-117), its colour mode in `?color=`: the ride
    // page's reads on that group, minus what only that page's children read.
    id: 'ride-group-map',
    paths: pathVariants.rideGroupMap(':teamSlug', ':rideSlug', ':groupId'),
    component: pages.RideGroupFullscreenMapPage,
    auth: 'public',
    layout: 'bare',
    parentId: 'ride-group',
    breadcrumb: { type: 'static', i18nKey: tRegister('map.fullscreen.title') },
    pageTitle: { type: 'parent' },
    prefetch: (queryClient, params) =>
      prefetchRideGroupMap(queryClient, params.teamSlug!, params.rideSlug!),
    // No group to choose on a ride with at most one group (WEB-79), so no group map either: a solo
    // ride's is the ride's own map (WEB-118), `?color=` kept; a ride without groups, its page.
    dataRedirect: rideGroupMapDataRedirect,
    meta: rideGroupMeta,
  },
  {
    // A solo ride's map in full screen (ledger WEB-118): its one group's route, its colour mode in
    // `?color=` — the ride page's reads, minus what only that page's children read.
    id: 'ride-map',
    paths: pathVariants.rideMap(':teamSlug', ':rideSlug'),
    component: pages.RideFullscreenMapPage,
    auth: 'public',
    layout: 'bare',
    parentId: 'ride-detail',
    breadcrumb: { type: 'static', i18nKey: tRegister('map.fullscreen.title') },
    pageTitle: { type: 'parent' },
    prefetch: (queryClient, params) =>
      prefetchRideMap(queryClient, params.teamSlug!, params.rideSlug!),
    // Only a solo ride has this map: any other goes to its page.
    dataRedirect: rideMapDataRedirect,
    meta: rideMeta,
  },
  {
    id: 'ride-edit',
    paths: pathVariants.rideEdit(':teamSlug', ':rideSlug'),
    component: pages.RideFormPage,
    auth: 'authenticated',
    parentId: 'ride-detail',
    breadcrumb: { type: 'static', i18nKey: tRegister('rides.edit.title') },
    pageTitle: { type: 'edit', entity: 'ride' },
    prefetch: teamScopedPrefetch((qc, p) => prefetchEditRideForm(qc, p.teamSlug!, p.rideSlug!)),
    showBackLink: true,
    dataRedirect: teamContentDataRedirect(
      (p) => getGetRideQueryKey(p.teamSlug!, p.rideSlug!),
      editRideLeavesTo
    ),
  },

  // === Ride Template Routes ===
  {
    id: 'ride-templates',
    paths: pathVariants.rideTemplates(':teamSlug'),
    component: pages.RideTemplateListPage,
    auth: 'authenticated',
    parentId: 'team-admin',
    breadcrumb: { type: 'static', i18nKey: tRegister('teams.admin.tabs.rideTemplates') },
    prefetch: teamScopedPrefetch((qc, p, url) => prefetchRideTemplateList(qc, p.teamSlug!, url)),
    dataRedirect: teamDataRedirect(teamOrganizerLeavesTo),
  },
  {
    // A programme of rides from a template (docs/LEDGER_*.md WEB-254): an organizer's page.
    id: 'ride-program',
    paths: pathVariants.rideProgram(':teamSlug'),
    component: pages.RideProgramPage,
    auth: 'authenticated',
    parentId: 'team-admin',
    breadcrumb: { type: 'static', i18nKey: tRegister('rideProgram.title') },
    prefetch: teamScopedPrefetch((qc, p, url) => prefetchRideProgram(qc, p.teamSlug!, url)),
    dataRedirect: teamDataRedirect(teamOrganizerLeavesTo),
  },
  {
    id: 'ride-template-new',
    paths: pathVariants.rideTemplateNew(':teamSlug'),
    component: pages.CreateRideTemplatePage,
    auth: 'authenticated',
    parentId: 'ride-templates',
    breadcrumb: { type: 'static', i18nKey: tRegister('rideTemplates.create.title') },
    prefetch: teamScopedPrefetch((qc, p) => prefetchCreateRideTemplateForm(qc, p.teamSlug!)),
    showBackLink: true,
    dataRedirect: teamDataRedirect(rideTemplateFormLeavesTo),
  },
  {
    id: 'ride-template-edit',
    paths: pathVariants.rideTemplateEdit(':teamSlug', ':templateSlug'),
    component: pages.EditRideTemplatePage,
    auth: 'authenticated',
    parentId: 'ride-templates',
    breadcrumb: { type: 'dynamic', entity: 'rideTemplate' },
    pageTitle: { type: 'edit', entity: 'rideTemplate' },
    prefetch: teamScopedPrefetch((qc, p) =>
      prefetchEditRideTemplateForm(qc, p.teamSlug!, p.templateSlug!)
    ),
    showBackLink: true,
    dataRedirect: teamDataRedirect(rideTemplateFormLeavesTo),
  },

  // === Trip Routes ===
  // A trip's page hangs under the agenda (WEB-68), its creation under the team.
  {
    id: 'trip-new',
    paths: pathVariants.tripNew(':teamSlug'),
    // The same component as `trip-edit`: the sheet stays mounted when the address becomes its
    // draft's (docs/LEDGER_*.md WEB-363).
    component: pages.TripFormPage,
    auth: 'authenticated',
    parentId: 'team-detail',
    breadcrumb: { type: 'static', i18nKey: tRegister('trips.create.title') },
    prefetch: teamScopedPrefetch((qc, p) => prefetchCreateTripForm(qc, p.teamSlug!)),
    showBackLink: true,
    dataRedirect: teamDataRedirect(createTripLeavesTo),
  },
  {
    id: 'trip-detail',
    paths: pathVariants.trip(':teamSlug', ':tripSlug'),
    component: pages.TripDetailPage,
    auth: 'public',
    parentId: 'team-agenda',
    breadcrumb: { type: 'dynamic', entity: 'trip' },
    prefetch: (queryClient, params, url) =>
      prefetchTripDetail(queryClient, params.teamSlug!, params.tripSlug!, url),
    meta: tripMeta,
  },
  {
    // The map of a trip without stages in full screen (ledger WEB-324), its colour mode in
    // `?color=`: the trip page's reads, minus what only that page's children read.
    id: 'trip-map',
    paths: pathVariants.tripMap(':teamSlug', ':tripSlug'),
    component: pages.TripFullscreenMapPage,
    auth: 'public',
    layout: 'bare',
    parentId: 'trip-detail',
    breadcrumb: { type: 'static', i18nKey: tRegister('map.fullscreen.title') },
    pageTitle: { type: 'parent' },
    prefetch: (queryClient, params) =>
      prefetchTripMap(queryClient, params.teamSlug!, params.tripSlug!),
    // Only a trip without stages, riding its own route, has this map: any other goes to its page.
    dataRedirect: tripMapDataRedirect,
    meta: tripMeta,
  },
  {
    id: 'trip-edit',
    paths: pathVariants.tripEdit(':teamSlug', ':tripSlug'),
    component: pages.TripFormPage,
    auth: 'authenticated',
    parentId: 'trip-detail',
    breadcrumb: { type: 'static', i18nKey: tRegister('trips.edit.title') },
    pageTitle: { type: 'edit', entity: 'trip' },
    prefetch: teamScopedPrefetch((qc, p) => prefetchEditTripForm(qc, p.teamSlug!, p.tripSlug!)),
    showBackLink: true,
    dataRedirect: teamContentDataRedirect(
      (p) => getGetTripQueryKey(p.teamSlug!, p.tripSlug!),
      editTripLeavesTo
    ),
  },
  {
    id: 'stage-detail',
    paths: pathVariants.stage(':teamSlug', ':tripSlug', ':stageSlug'),
    // A stage of a trip (ledger WEB-329): the trip's page opened on that stage. The same component
    // reference as `trip-detail` keeps the page mounted from one address to the other (WEB-310 §4).
    // No dataRedirect: a lone stage's address shows it, its thread included.
    component: pages.TripDetailPage,
    auth: 'public',
    parentId: 'trip-detail',
    breadcrumb: { type: 'dynamic', entity: 'stage' },
    // The trip's page opened on a stage (docs/LEDGER_*.md WEB-329): the trip's reads, plus the
    // stage's thread and route, looked up by `stageSlug` within the trip's own stages once the
    // trip is in cache.
    prefetch: (queryClient, params, url) =>
      prefetchTripDetail(queryClient, params.teamSlug!, params.tripSlug!, url, params.stageSlug),
    meta: stageMeta,
  },
  {
    id: 'stage-map',
    paths: pathVariants.stageMap(':teamSlug', ':tripSlug', ':stageSlug'),
    component: pages.StageFullscreenMapPage,
    auth: 'public',
    layout: 'bare',
    parentId: 'stage-detail',
    breadcrumb: { type: 'static', i18nKey: tRegister('map.fullscreen.title') },
    pageTitle: { type: 'parent' },
    prefetch: (queryClient, params) =>
      prefetchStageMap(queryClient, params.teamSlug!, params.tripSlug!, params.stageSlug!),
    // The trip's `permissions.indexable` decides: a private team's trip, read by link, leaves no
    // team in the cache for withIndexing to fall back on (docs/LEDGER_*.md WEB-166).
    meta: stageMeta,
    dataRedirect: stageMapDataRedirect,
  },

  // === Post Routes ===
  // A post's page hangs under the team's « Publications » (WEB-68), its creation under the team.
  {
    id: 'post-new',
    paths: pathVariants.postNew(':teamSlug'),
    component: pages.CreatePostPage,
    auth: 'authenticated',
    parentId: 'team-detail',
    breadcrumb: { type: 'static', i18nKey: tRegister('posts.create.title') },
    prefetch: teamScopedPrefetch((qc, p) => prefetchCreatePostForm(qc, p.teamSlug!)),
    showBackLink: true,
    dataRedirect: teamDataRedirect(createPostLeavesTo),
  },
  {
    id: 'post-detail',
    paths: pathVariants.post(':teamSlug', ':postSlug'),
    component: pages.PostDetailPage,
    auth: 'public',
    parentId: 'team-posts',
    breadcrumb: { type: 'dynamic', entity: 'post' },
    prefetch: (queryClient, params) =>
      prefetchPostDetail(queryClient, params.teamSlug!, params.postSlug!),
    meta: postMeta,
  },
  {
    id: 'post-edit',
    paths: pathVariants.postEdit(':teamSlug', ':postSlug'),
    component: pages.EditPostPage,
    auth: 'authenticated',
    parentId: 'post-detail',
    breadcrumb: { type: 'static', i18nKey: tRegister('posts.edit.title') },
    pageTitle: { type: 'edit', entity: 'post' },
    prefetch: teamScopedPrefetch((qc, p) => prefetchEditPostForm(qc, p.teamSlug!, p.postSlug!)),
    showBackLink: true,
    dataRedirect: teamContentDataRedirect(
      (p) => getGetPostQueryKey(p.teamSlug!, p.postSlug!),
      editPostLeavesTo
    ),
  },

  // === Route Routes ===
  // Note: routes have a list page, so route-detail has parent 'routes'
  {
    id: 'routes',
    paths: pathVariants.routes(':teamSlug'),
    component: pages.RouteListPage,
    auth: 'public',
    // Not indexed, like `all-routes`: a list of maps under as many URLs as filter combinations.
    // Each route's own page stays indexable (docs/LEDGER_*.md WEB-85).
    noindex: true,
    parentId: 'team-detail',
    breadcrumb: { type: 'static', i18nKey: tRegister('nav.routes') },
    prefetch: (queryClient, params, url) =>
      withTeamSwitcher(queryClient, prefetchRouteList(queryClient, params.teamSlug!, url)),
    dataRedirect: teamRoutesDataRedirect,
  },
  {
    id: 'routes-map',
    paths: pathVariants.routesMap(':teamSlug'),
    component: pages.RoutesMapPage,
    auth: 'public',
    noindex: true,
    parentId: 'routes',
    breadcrumb: { type: 'static', i18nKey: tRegister('routes.view.map') },
    prefetch: (queryClient, params, url) =>
      withTeamSwitcher(queryClient, prefetchRoutesMap(queryClient, params.teamSlug!, url)),
    dataRedirect: teamRoutesDataRedirect,
  },
  {
    id: 'route-generate',
    paths: pathVariants.routeGenerate(':teamSlug'),
    component: pages.RouteGeneratorPage,
    auth: 'authenticated',
    noindex: true,
    parentId: 'routes',
    breadcrumb: { type: 'static', i18nKey: tRegister('routeGenerator.title') },
    // The generation itself is client-only (a POST under a rate limit): only the counts that pick
    // the default type and the places are prefetched, with the switcher of its TeamLayout
    prefetch: teamScopedPrefetch((qc, p) =>
      withTeamSwitcher(qc, prefetchRouteGenerator(qc, p.teamSlug!))
    ),
    showBackLink: true,
    dataRedirect: teamDataRedirect(createRouteLeavesTo),
  },
  {
    id: 'route-new',
    paths: pathVariants.routeNew(':teamSlug'),
    component: pages.CreateRoutePage,
    auth: 'authenticated',
    parentId: 'routes',
    breadcrumb: { type: 'static', i18nKey: tRegister('routes.create.title') },
    prefetch: teamScopedPrefetch((qc, p) => prefetchCreateRouteForm(qc, p.teamSlug!)),
    showBackLink: true,
    dataRedirect: teamDataRedirect(createRouteLeavesTo),
  },
  {
    id: 'route-detail',
    paths: pathVariants.route(':teamSlug', ':routeSlug'),
    component: pages.RouteDetailPage,
    auth: 'public',
    parentId: 'routes',
    breadcrumb: { type: 'dynamic', entity: 'route' },
    // Comments are member-only (RouteDetailPage's `isMember`, from the team's `role`) and GPS
    // export options are authenticated-only — both resolved from data already being prefetched
    // here, so this replicates the page's own gating instead of guessing.
    prefetch: (queryClient, params) =>
      prefetchRouteDetail(queryClient, params.teamSlug!, params.routeSlug!),
    meta: routeMeta,
  },
  {
    id: 'route-map',
    paths: pathVariants.routeMap(':teamSlug', ':routeSlug'),
    component: pages.RouteFullscreenMapPage,
    auth: 'public',
    layout: 'bare',
    parentId: 'route-detail',
    breadcrumb: { type: 'static', i18nKey: tRegister('map.fullscreen.title') },
    pageTitle: { type: 'parent' },
    prefetch: (queryClient, params) =>
      prefetchRouteMap(queryClient, params.teamSlug!, params.routeSlug!),
    meta: routeMeta,
  },
  {
    id: 'route-edit',
    paths: pathVariants.routeEdit(':teamSlug', ':routeSlug'),
    component: pages.EditRoutePage,
    auth: 'authenticated',
    parentId: 'route-detail',
    breadcrumb: { type: 'static', i18nKey: tRegister('routes.edit.title') },
    pageTitle: { type: 'edit', entity: 'route' },
    prefetch: teamScopedPrefetch((qc, p) => prefetchEditRouteForm(qc, p.teamSlug!, p.routeSlug!)),
    showBackLink: true,
    dataRedirect: teamContentDataRedirect(
      (p) => getGetRouteQueryKey(p.teamSlug!, p.routeSlug!),
      editRouteLeavesTo
    ),
  },

  // === Ad Routes ===
  {
    id: 'ads',
    paths: pathVariants.ads(':teamSlug'),
    component: pages.AdListPage,
    // The whole ad API is `@RolesAllowed("user")` and the tab only shows to members — a public
    // route here just rendered a shell that 401s.
    auth: 'authenticated',
    parentId: 'team-detail',
    breadcrumb: { type: 'static', i18nKey: tRegister('ads.title') },
    // AdListPage reads the team plus its first two, unfiltered ad pages — matches its query key
    // exactly (including `view`), same pattern as the publications and routes lists above.
    prefetch: (queryClient, params, url) =>
      withTeamSwitcher(queryClient, prefetchAdList(queryClient, params.teamSlug!, url)),
    dataRedirect: adListDataRedirect,
  },
  {
    id: 'ad-new',
    paths: pathVariants.adNew(':teamSlug'),
    component: pages.CreateAdPage,
    auth: 'authenticated',
    parentId: 'ads',
    breadcrumb: { type: 'static', i18nKey: tRegister('ads.create.title') },
    prefetch: teamScopedPrefetch((qc, p) => prefetchCreateAdForm(qc, p.teamSlug!)),
    showBackLink: true,
    dataRedirect: teamDataRedirect(adDetailLeavesTo),
  },
  {
    id: 'ad-detail',
    paths: pathVariants.ad(':teamSlug', ':adSlug'),
    component: pages.AdDetailPage,
    auth: 'authenticated',
    parentId: 'ads',
    breadcrumb: { type: 'dynamic', entity: 'ad' },
    prefetch: (queryClient, params) =>
      prefetchAdDetail(queryClient, params.teamSlug!, params.adSlug!),
    // No `meta`: a member-only page has no link preview to build — every unfurl crawler is
    // anonymous, so the prefetch it would read from answers 401. See docs/LINK_PREVIEW.md.
    dataRedirect: adDetailDataRedirect,
  },
  {
    id: 'ad-edit',
    paths: pathVariants.adEdit(':teamSlug', ':adSlug'),
    component: pages.EditAdPage,
    auth: 'authenticated',
    parentId: 'ad-detail',
    breadcrumb: { type: 'static', i18nKey: tRegister('ads.edit.title') },
    pageTitle: { type: 'edit', entity: 'ad' },
    prefetch: teamScopedPrefetch((qc, p) => prefetchEditAdForm(qc, p.teamSlug!, p.adSlug!)),
    showBackLink: true,
    dataRedirect: editAdDataRedirect,
  },

  // === Platform Admin Routes ===
  {
    id: 'admin',
    paths: pathVariants.admin(),
    component: pages.AdminDashboardPage,
    auth: 'authenticated',
    parentId: null,
    breadcrumb: { type: 'static', i18nKey: tRegister('admin.title') },
    prefetch: (queryClient) => prefetchAdminDashboard(queryClient),
    dataRedirect: platformAdminDataRedirect,
  },
  {
    id: 'admin-domains',
    paths: pathVariants.adminDomains(),
    component: pages.AdminDomainsPage,
    auth: 'authenticated',
    parentId: 'admin',
    breadcrumb: { type: 'static', i18nKey: tRegister('admin.tabs.domains') },
    prefetch: (queryClient) => prefetchAdminDomains(queryClient),
    dataRedirect: platformAdminDataRedirect,
  },
  {
    id: 'admin-teams',
    paths: pathVariants.adminTeams(),
    component: pages.AdminTeamsPage,
    auth: 'authenticated',
    parentId: 'admin',
    breadcrumb: { type: 'static', i18nKey: tRegister('admin.tabs.teams') },
    prefetch: (queryClient) => prefetchAdminTeams(queryClient),
    dataRedirect: platformAdminDataRedirect,
  },
  {
    id: 'admin-users',
    paths: pathVariants.adminUsers(),
    component: pages.AdminUsersPage,
    auth: 'authenticated',
    parentId: 'admin',
    breadcrumb: { type: 'static', i18nKey: tRegister('admin.tabs.users') },
    prefetch: (queryClient) => prefetchAdminUsers(queryClient),
    dataRedirect: platformAdminDataRedirect,
  },
  {
    id: 'admin-oauth-clients',
    paths: pathVariants.adminOAuthClients(),
    component: pages.AdminOAuthClientsPage,
    auth: 'authenticated',
    parentId: 'admin',
    breadcrumb: { type: 'static', i18nKey: tRegister('admin.tabs.applications') },
    prefetch: (queryClient) => prefetchAdminOAuthClients(queryClient),
    dataRedirect: platformAdminDataRedirect,
  },
  {
    id: 'admin-android-beta',
    paths: pathVariants.adminAndroidBeta(),
    component: pages.AdminAndroidBetaPage,
    auth: 'authenticated',
    parentId: 'admin',
    breadcrumb: { type: 'static', i18nKey: tRegister('admin.tabs.androidBeta') },
    prefetch: (queryClient) => prefetchAdminAndroidBeta(queryClient),
    dataRedirect: platformAdminDataRedirect,
  },
  {
    id: 'admin-reports',
    paths: pathVariants.adminReports(),
    component: pages.AdminReportsPage,
    auth: 'authenticated',
    parentId: 'admin',
    breadcrumb: { type: 'static', i18nKey: tRegister('admin.tabs.reports') },
    prefetch: (queryClient, _params, url) => prefetchAdminReports(queryClient, url),
    dataRedirect: platformAdminDataRedirect,
  },
  {
    id: 'admin-stats',
    paths: pathVariants.adminStats(),
    component: pages.AdminStatsPage,
    auth: 'authenticated',
    parentId: 'admin',
    breadcrumb: { type: 'static', i18nKey: tRegister('admin.tabs.stats') },
    prefetch: (queryClient) => prefetchAdminStats(queryClient),
    dataRedirect: platformAdminDataRedirect,
  },
  {
    id: 'admin-maintenance',
    paths: pathVariants.adminMaintenance(),
    component: pages.AdminMaintenancePage,
    auth: 'authenticated',
    parentId: 'admin',
    breadcrumb: { type: 'static', i18nKey: tRegister('admin.tabs.maintenance') },
    prefetch: (queryClient) => prefetchAdminMaintenance(queryClient),
    dataRedirect: platformAdminDataRedirect,
  },
]
