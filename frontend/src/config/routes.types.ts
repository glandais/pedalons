import type { ComponentType, LazyExoticComponent } from 'react'
import type { QueryClient } from '@tanstack/react-query'
import type { Locale } from './paths'
import type { RouteMetaFn } from '@/lib/seo'
import type { TranslationKey } from '@/lib/i18nUtils'

/**
 * Authentication requirement for a route
 */
export type AuthRequirement = 'public' | 'authenticated' | 'unauthenticated'

/**
 * Parameter definitions for dynamic segments
 */
export interface RouteParams {
  teamSlug?: string
  rideSlug?: string
  /** A ride group's id (TSID), the address that opens the ride on that group (WEB-310). */
  groupId?: string
  postSlug?: string
  tripSlug?: string
  stageSlug?: string
  routeSlug?: string
  templateSlug?: string
  adSlug?: string
  pageSlug?: string
  previewId?: string
}

/**
 * Entity types that can provide dynamic breadcrumb labels
 */
export type EntityType =
  | 'team'
  | 'ride'
  | 'rideGroup'
  | 'post'
  | 'trip'
  | 'stage'
  | 'route'
  | 'rideTemplate'
  | 'ad'
  | 'teamPage'
  | 'gpxPreview'

/**
 * Breadcrumb label configuration
 * - Static: i18n key string (e.g., "common:teams")
 * - Dynamic: object with entity type to fetch name from
 */
export type BreadcrumbLabel =
  { type: 'static'; i18nKey: TranslationKey } | { type: 'dynamic'; entity: EntityType }

/**
 * A shared navigation group whose (runtime-gated) items feed a breadcrumb crumb's dropdown.
 * - 'home': the top-level sections (feed, teams, calendar, routes)
 * - 'team': the team sections (publications, calendar, routes, ads, about, dynamic pages)
 */
export type NavGroup = 'home' | 'team'

/**
 * Single route configuration entry
 */
export interface RouteConfig {
  /** Unique identifier for this route */
  id: string

  /** URL path patterns per locale (react-router format). */
  paths: Record<Locale, string>

  /** Page component to render */
  component: ComponentType | LazyExoticComponent<ComponentType>

  /** Authentication requirement */
  auth: AuthRequirement

  /**
   * The requirement read from the query string, for a `public` route whose page wraps itself in the
   * sign-in guard depending on it. The server render redirects on it (`lib/ssrAuthRedirect.ts`,
   * docs/LEDGER_*.md WEB-378); keep it in step with the page.
   */
  authFromSearch?: (search: URLSearchParams) => AuthRequirement

  /**
   * Which shell wraps this route.
   * - 'app' (default): rendered inside the shared `<Layout>` AppShell (header, footer, breadcrumbs).
   * - 'bare': rendered outside `<Layout>` — no header/footer/breadcrumbs. Auth guards still apply.
   *   Bare pages set their `document.title` through `useBarePageTitle` (Layout won't). Used for fullscreen experiences.
   */
  layout?: 'app' | 'bare'

  /**
   * Parent route ID for breadcrumb hierarchy
   * Explicit parent allows custom breadcrumb chains that don't follow URL structure
   * null = no parent (root level)
   */
  parentId: string | null

  /**
   * Which shared navigation group populates this crumb's dropdown. The dropdown then mirrors the
   * actual tab bar for that level — honoring auth, team feature flags, membership and dynamic pages
   * — instead of a static hand-authored list. Omit for crumbs with no sibling-level switcher.
   */
  navGroup?: NavGroup

  /**
   * Breadcrumb label for this route
   * undefined = route not shown in breadcrumbs
   */
  breadcrumb?: BreadcrumbLabel

  /**
   * Comment l'onglet nomme la page quand son libellé de fil d'Ariane ne suffit pas (plan 2026-11-25 D2).
   * - `edit` : « Modifier · {nom de l'entité} » ;
   * - `parent` : le titre de la page parente — une vue ou une carte plein écran d'elle ;
   * - `withParent` : « {libellé} · {libellé du parent} », quand le libellé seul se confond avec celui
   *   d'une autre page (« Membres » de la gestion contre l'annuaire, docs/LEDGER_*.md WEB-208).
   * Absent : le libellé du fil d'Ariane.
   */
  pageTitle?: { type: 'edit'; entity: EntityType } | { type: 'parent' } | { type: 'withParent' }

  /**
   * Whether this route is an index route (renders at parent path)
   */
  index?: boolean

  /**
   * Whether to show a prominent back link to parent in breadcrumb
   * Use for create/edit pages that need clear navigation back
   */
  showBackLink?: boolean

  /**
   * Hide/redirect this route on a single-team site (domain flagged single-team, or a pinned alias
   * host). Team browsing and team creation are meaningless there. Used both to redirect the route
   * to home and to drop its breadcrumb crumb.
   */
  hideWhenSingleTeam?: boolean

  /**
   * Keep this public page out of search indexes (`<meta name="robots" content="noindex">`, no
   * canonical link). A page that is not `auth: 'public'` is never indexed anyway
   * (`routeIndexable`): this flag is for public pages that are transactional — a link from an
   * e-mail, a token in the query string — or deliberately left out of search (docs/LEDGER_*.md
   * WEB-31: routes and map pages).
   */
  noindex?: boolean

  /**
   * Optional data prefetch, run as a React Router loader in BOTH environments (SSR and client).
   *
   * On the server the request carries the visitor's session when the document request resolved one
   * (see docs/SSR.md) — but that resolution can fail or simply find no session, in which case the request
   * goes out anonymous. On the client the loader fires before auth initialization. Either way,
   * implementations must tolerate 401/403 responses. The loader adapter (see RouteGenerator) catches
   * all errors, so a failed prefetch never blocks the render; components fall back to their own
   * loading/error states.
   *
   * `url` carries the query string: a list page whose filters live there (`useUrlFilters`) must
   * prefetch the variant the URL asks for, not the default one — read it back with
   * `readUrlFilters(url.searchParams, …)` so the page and the prefetch resolve it identically.
   */
  prefetch?: (queryClient: QueryClient, params: RouteParams, url: URL) => Promise<void>

  /**
   * Optional redirect, checked by the route's loader before its `prefetch`: a non-empty return is
   * where the URL now lives. The loader throws React Router's `replace()`, so the server answers a
   * real redirect and a client navigation replaces its history entry instead of stacking the old
   * address under the new one. For former addresses kept for the links already out there — the
   * team feed and its tabs (pages/team/teamLegacyRedirects.ts, ledger `WEB-68`). Must be a pure
   * function of the URL, and return `undefined` for the URL it leads to.
   */
  redirect?: (params: RouteParams, url: URL) => string | undefined

  /**
   * Optional redirect that depends on the route's data, checked by the loader **after** `prefetch`:
   * a non-empty return is where the page now lives, thrown as React Router's `replace()` like
   * {@link redirect} — a 302 from the server, a replaced history entry on the client, never a
   * permanent redirect. It only READS the cache the prefetch filled, returns `undefined` when the
   * data it needs is missing (a failed or unauthorised prefetch: the page then falls back on its
   * own), and never fetches. A group's address on a ride with at most one group leaves for the
   * ride's (ledger WEB-79). Kept apart from `redirect`, whose contract is a pure function of the URL.
   */
  dataRedirect?: (queryClient: QueryClient, params: RouteParams, url: URL) => string | undefined

  /**
   * Optional server-side link-preview (Open Graph / Twitter) descriptor. Invoked in entry-server
   * AFTER `prefetch` has populated the per-request QueryClient, so it only READS the cache (zero
   * extra fetches). Returns undefined to fall back to site-wide default tags. Attached to each
   * emitted RouteObject's `handle` by RouteGenerator so the matched leaf exposes it during SSR.
   */
  meta?: RouteMetaFn
}

/**
 * Complete route configuration
 */
export type RoutesConfig = RouteConfig[]
