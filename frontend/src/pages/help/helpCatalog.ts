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
  { id: 'gpx-tools', section: 'start', slugs: { fr: 'outils-gpx', en: 'gpx-tools' } },
  { id: 'join-ride', section: 'join', slugs: { fr: 'participer-a-une-sortie', en: 'join-a-ride' } },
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
  { id: 'add-route', section: 'organize', slugs: { fr: 'ajouter-un-parcours', en: 'add-a-route' } },
  {
    id: 'generate-route',
    section: 'organize',
    slugs: { fr: 'generer-un-parcours', en: 'generate-a-route' },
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
    id: 'notifications',
    section: 'account',
    slugs: { fr: 'regler-ses-notifications', en: 'set-up-notifications' },
  },
  {
    id: 'report-block',
    section: 'join',
    slugs: { fr: 'signaler-ou-bloquer', en: 'report-or-block' },
  },
  {
    id: 'plans',
    section: 'administer',
    slugs: { fr: 'comprendre-les-offres', en: 'understand-the-plans' },
  },
  {
    id: 'data-account',
    section: 'account',
    slugs: { fr: 'donnees-et-suppression-du-compte', en: 'data-and-account-deletion' },
  },
] as const satisfies readonly {
  id: string
  section: HelpSection
  slugs: Record<Locale, string>
}[]

export type HelpPage = (typeof HELP_PAGES)[number]
