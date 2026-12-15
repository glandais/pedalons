import i18n from 'i18next'

export const supportedLanguages = ['fr', 'en'] as const
export type SupportedLanguage = (typeof supportedLanguages)[number]

/**
 * Cookie carrying the last language explicitly chosen on this browser: a LanguageSwitcher choice,
 * or the stored preference `/me` switched to (adoptPreferredLanguage). The SSR server reads it after
 * a signed-in visitor's stored preference and before Accept-Language (entry-server.tsx) — the only
 * way an anonymous visitor's choice survives a reload without a hydration mismatch. Without SSR
 * (`pnpm dev`), the client's detector reads it before the browser's language, so the first render
 * already follows that choice (docs/LEDGER_*.md WEB-314).
 */
export const LANGUAGE_COOKIE = 'lang'
const LANGUAGE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365 // one year, in seconds

/** The supported language held by the {@link LANGUAGE_COOKIE} in a `Cookie` header, if any. */
export function languageFromCookieHeader(
  cookieHeader: string | undefined
): SupportedLanguage | undefined {
  const match = cookieHeader?.match(new RegExp(`(?:^|;\\s*)${LANGUAGE_COOKIE}=([^;]*)`))
  const value = match?.[1]
  return value && (supportedLanguages as readonly string[]).includes(value)
    ? (value as SupportedLanguage)
    : undefined
}

/**
 * Remember an explicit language choice for the next document request. Only explicit choices are
 * written: persisting the detected language would pin the Accept-Language of the first visit.
 */
export function persistLanguageChoice(language: string) {
  if (!(supportedLanguages as readonly string[]).includes(language)) return
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${LANGUAGE_COOKIE}=${language}; Path=/; Max-Age=${LANGUAGE_COOKIE_MAX_AGE}; SameSite=Lax${secure}`
}

/**
 * Switch to a signed-in visitor's stored preference (`UserDto.language`, BCP-47) and remember it
 * in the {@link LANGUAGE_COOKIE}, so the next document request renders in it from the first frame —
 * also without SSR, where nothing else carries it (docs/LEDGER_*.md WEB-314). A regional tag keeps
 * its primary subtag (`fr-CA` → `fr`); a language the site does not offer is not written, so the
 * fallback never gets pinned.
 */
export function adoptPreferredLanguage(language: string) {
  persistLanguageChoice(language.split('-')[0].toLowerCase())
  return i18n.changeLanguage(language)
}
