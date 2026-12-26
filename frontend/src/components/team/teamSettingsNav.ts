import type { ComponentType } from 'react'
import {
  IconAlertTriangle,
  IconCreditCard,
  IconId,
  IconMapPin,
  IconPuzzle,
  IconWebhook,
  IconWorld,
} from '@tabler/icons-react'
import { paths } from '@/config/paths'
import { tRegister, type TranslationKey } from '@/lib/i18nUtils'

/**
 * The subjects of a team's settings, one page each (contracts/routes.yaml, `teamSettings*`,
 * docs/LEDGER_*.md WEB-414). The index, the pages' titles and their back link all read it from here.
 */
export type TeamSettingsSubject =
  'identity' | 'departures' | 'visibility' | 'features' | 'plan' | 'webhooks' | 'delete'

export interface TeamSettingsNavItem {
  subject: TeamSettingsSubject
  /** i18n key of the label. */
  labelKey: TranslationKey
  icon: ComponentType<{ size?: number | string; stroke?: number }>
  /** Read at render: `paths.*()` follows the current language. */
  to: (slug: string) => string
}

export const TEAM_SETTINGS_ITEMS: Record<TeamSettingsSubject, TeamSettingsNavItem> = {
  identity: {
    subject: 'identity',
    labelKey: tRegister('teams.settings.subject.identity'),
    icon: IconId,
    to: (slug) => paths.teamSettingsIdentity(slug),
  },
  departures: {
    subject: 'departures',
    labelKey: tRegister('teams.settings.subject.departures'),
    icon: IconMapPin,
    to: (slug) => paths.teamSettingsDepartures(slug),
  },
  visibility: {
    subject: 'visibility',
    labelKey: tRegister('teams.settings.subject.visibility'),
    icon: IconWorld,
    to: (slug) => paths.teamSettingsVisibility(slug),
  },
  features: {
    subject: 'features',
    labelKey: tRegister('teams.settings.subject.features'),
    icon: IconPuzzle,
    to: (slug) => paths.teamSettingsFeatures(slug),
  },
  plan: {
    subject: 'plan',
    labelKey: tRegister('teams.settings.subject.plan'),
    icon: IconCreditCard,
    to: (slug) => paths.teamSettingsPlan(slug),
  },
  webhooks: {
    subject: 'webhooks',
    labelKey: tRegister('teams.settings.subject.webhooks'),
    icon: IconWebhook,
    to: (slug) => paths.teamSettingsWebhooks(slug),
  },
  delete: {
    subject: 'delete',
    labelKey: tRegister('teams.settings.subject.delete'),
    icon: IconAlertTriangle,
    to: (slug) => paths.teamSettingsDelete(slug),
  },
}

/** What is set, then what reaches out or destroys. */
export const TEAM_SETTINGS_GROUPS: TeamSettingsNavItem[][] = [
  [
    TEAM_SETTINGS_ITEMS.identity,
    TEAM_SETTINGS_ITEMS.departures,
    TEAM_SETTINGS_ITEMS.visibility,
    TEAM_SETTINGS_ITEMS.features,
    TEAM_SETTINGS_ITEMS.plan,
  ],
  [TEAM_SETTINGS_ITEMS.webhooks, TEAM_SETTINGS_ITEMS.delete],
]
