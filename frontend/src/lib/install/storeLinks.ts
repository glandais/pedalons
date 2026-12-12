/**
 * The iOS app on the App Store, without a locale (the store picks the visitor's). The install
 * banner points there on an iPhone, and the apps page links it.
 */
export const APP_STORE_URL: string = 'https://apps.apple.com/app/id6761760079'

/**
 * The Android package is `fr.pedalons.mobile` (docs/APP_LINKS.md). Null until it is on the Play
 * Store: the install offers on Android then fall back to the site installed as an app. Set, the
 * install banner points to the store instead.
 */
export const PLAY_STORE_URL: string | null = null
