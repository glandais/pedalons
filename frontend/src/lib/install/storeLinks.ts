/**
 * The iOS app on the App Store, without a locale (the store picks the visitor's). The install
 * banner points there on an iPhone, and the apps page links it.
 */
export const APP_STORE_URL: string = 'https://apps.apple.com/app/id6761760079'

/**
 * The Android package is `fr.pedalons.mobile` (docs/APP_LINKS.md). Null until it is on the Play
 * Store: the install offers on Android then fall back to the site installed as an app. Set, the
 * install banner and the apps page point to the store instead, and the page stops taking sign-ups to the
 * beta (docs/LEDGER_*.md API-299).
 */
export const PLAY_STORE_URL: string | null = null

/**
 * The same listing during the closed test: it opens only for a tester who accepted the test, so the
 * apps page shows it only to a member who was sent the link (docs/LEDGER_*.md API-299).
 */
export const PLAY_STORE_BETA_URL =
  'https://play.google.com/store/apps/details?id=fr.pedalons.mobile'
