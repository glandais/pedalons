import { getMcpUrl } from '@/config/appConfig'
import type { Locale } from '@/config/paths'

/** The help centre's sections, in the order the summary shows them. */
export const HELP_SECTIONS = [
  'start',
  'join',
  'routes',
  'organize',
  'administer',
  'account',
] as const

export type HelpSection = (typeof HELP_SECTIONS)[number]

/**
 * The pages of the help centre, in reading order (docs/LEDGER_*.md WEB-289). Each one is a route of
 * its own (`routes.config.ts`), so an unknown address is a real 404. Its title and summary are the
 * keys `help.pages.<id>.*`, its text `content/<id>.<locale>.md`, without a level-1 heading.
 */
export const HELP_PAGES = [
  { id: 'sign-in', section: 'start', slugs: { fr: 'creer-un-compte', en: 'create-an-account' } },
  { id: 'join-team', section: 'start', slugs: { fr: 'rejoindre-une-equipe', en: 'join-a-team' } },
  {
    id: 'install-app',
    section: 'start',
    slugs: { fr: 'installer-l-application', en: 'install-the-app' },
  },
  { id: 'gpx-tools', section: 'start', slugs: { fr: 'outils-gpx', en: 'gpx-tools' } },
  { id: 'join-ride', section: 'join', slugs: { fr: 'participer-a-une-sortie', en: 'join-a-ride' } },
  {
    // On a team that has messaging (docs/LEDGER_*.md MSG-2).
    id: 'discuss-ride',
    section: 'join',
    slugs: { fr: 'discuter-d-une-sortie', en: 'discuss-a-ride' },
  },
  { id: 'join-trip', section: 'join', slugs: { fr: 'participer-a-un-voyage', en: 'join-a-trip' } },
  {
    id: 'ride-weather',
    section: 'join',
    slugs: { fr: 'lire-la-meteo-d-une-sortie', en: 'read-a-ride-s-weather' },
  },
  { id: 'calendar', section: 'join', slugs: { fr: 'suivre-l-agenda', en: 'follow-the-calendar' } },
  {
    id: 'report-block',
    section: 'join',
    slugs: { fr: 'signaler-ou-bloquer', en: 'report-or-block' },
  },
  { id: 'ads', section: 'join', slugs: { fr: 'publier-une-annonce', en: 'post-an-ad' } },
  {
    id: 'find-route',
    section: 'routes',
    slugs: { fr: 'trouver-et-lire-un-parcours', en: 'find-and-read-a-route' },
  },
  {
    id: 'send-to-gps',
    section: 'routes',
    slugs: { fr: 'envoyer-un-parcours-vers-un-compteur', en: 'send-a-route-to-a-bike-computer' },
  },
  {
    id: 'device-apps',
    section: 'routes',
    slugs: { fr: 'installer-sur-un-compteur', en: 'install-on-a-bike-computer' },
  },
  {
    id: 'create-ride',
    section: 'organize',
    slugs: { fr: 'creer-une-sortie', en: 'create-a-ride' },
  },
  {
    id: 'edit-ride',
    section: 'organize',
    slugs: { fr: 'modifier-ou-annuler-une-sortie', en: 'edit-or-cancel-a-ride' },
  },
  {
    id: 'ride-templates',
    section: 'organize',
    slugs: { fr: 'utiliser-les-modeles-de-sortie', en: 'use-ride-templates' },
  },
  {
    // Several dates from one template (docs/LEDGER_*.md WEB-254).
    id: 'ride-program',
    section: 'organize',
    slugs: { fr: 'preparer-un-programme-de-sorties', en: 'prepare-a-ride-programme' },
  },
  {
    id: 'organize-trip',
    section: 'organize',
    slugs: { fr: 'organiser-un-voyage', en: 'organize-a-trip' },
  },
  {
    id: 'write-post',
    section: 'organize',
    slugs: { fr: 'ecrire-une-publication', en: 'write-a-post' },
  },
  { id: 'add-route', section: 'organize', slugs: { fr: 'ajouter-un-parcours', en: 'add-a-route' } },
  {
    id: 'generate-route',
    section: 'organize',
    slugs: { fr: 'generer-un-parcours', en: 'generate-a-route' },
  },
  {
    id: 'retouch-route',
    section: 'organize',
    slugs: { fr: 'retoucher-un-parcours', en: 'adjust-a-route' },
  },
  {
    id: 'create-team',
    section: 'administer',
    slugs: { fr: 'creer-une-equipe', en: 'create-a-team' },
  },
  {
    id: 'invite-members',
    section: 'administer',
    slugs: { fr: 'inviter-des-membres', en: 'invite-members' },
  },
  {
    id: 'manage-roles',
    section: 'administer',
    slugs: { fr: 'gerer-les-roles', en: 'manage-roles' },
  },
  {
    id: 'places-tags-pages',
    section: 'administer',
    slugs: { fr: 'gerer-les-lieux-les-tags-et-les-pages', en: 'manage-places-tags-and-pages' },
  },
  {
    id: 'handle-report',
    section: 'administer',
    slugs: { fr: 'traiter-un-signalement', en: 'handle-a-report' },
  },
  {
    id: 'webhook',
    section: 'administer',
    slugs: { fr: 'annoncer-dans-une-messagerie', en: 'announce-in-a-chat-app' },
  },
  {
    id: 'plans',
    section: 'administer',
    slugs: { fr: 'comprendre-les-offres', en: 'understand-the-plans' },
  },
  {
    id: 'notifications',
    section: 'account',
    slugs: { fr: 'regler-ses-notifications', en: 'set-up-notifications' },
  },
  {
    id: 'data-account',
    section: 'account',
    slugs: { fr: 'donnees-et-suppression-du-compte', en: 'data-and-account-deletion' },
  },
  {
    // Authorizing, removing and declaring OAuth applications (docs/LEDGER_*.md API-201, WEB-316).
    id: 'external-apps',
    section: 'account',
    slugs: { fr: 'applications-externes', en: 'external-applications' },
  },
  {
    // Connecting Claude or ChatGPT to the MCP server (docs/LEDGER_*.md MCP-5). Only where one runs:
    // `isHelpPageAvailable`.
    id: 'ai-assistants',
    section: 'account',
    slugs: { fr: 'assistants-ia', en: 'ai-assistants' },
  },
] as const satisfies readonly {
  id: string
  section: HelpSection
  slugs: Record<Locale, string>
}[]

export type HelpPage = (typeof HELP_PAGES)[number]

/**
 * Whether this deployment has the page. One that has not shows it nowhere: no route (a real 404,
 * `buildRoutes`), and neither the summary, the search nor the sitemap. Read per request on the
 * server, so never at module level.
 */
export function isHelpPageAvailable(page: HelpPage): boolean {
  return page.id !== 'ai-assistants' || getMcpUrl() !== null
}

/** The pages of this deployment, in reading order. */
export function availableHelpPages(): HelpPage[] {
  return HELP_PAGES.filter(isHelpPageAvailable)
}
