import { createHash } from 'node:crypto'

export type SignInOutcome = 'success' | 'refused' | 'failed'
type Language = 'fr' | 'en'

const TEXTS: Record<Language, Record<SignInOutcome, { title: string; text: string }>> = {
  fr: {
    success: {
      title: 'Connexion réussie',
      text: 'Vous pouvez fermer cette fenêtre et revenir à votre assistant.',
    },
    // Says nothing of the account: a narrower sign-in may still stand when a wider scope is refused.
    refused: {
      title: 'Accès refusé',
      text: "L'autorisation n'a pas été donnée. Vous pouvez fermer cette fenêtre.",
    },
    failed: {
      title: 'Connexion impossible',
      text: "La connexion n'a pas abouti. Vous pouvez fermer cette fenêtre et réessayer depuis votre assistant.",
    },
  },
  en: {
    success: {
      title: "You're signed in",
      text: 'You can close this window and go back to your assistant.',
    },
    refused: {
      title: 'Access denied',
      text: 'The authorization was not given. You can close this window.',
    },
    failed: {
      title: "Couldn't sign in",
      text: "The sign-in didn't go through. You can close this window and try again from your assistant.",
    },
  },
}

// The card of the site's transactional pages (docs/BRANDING.md); the dark theme follows the system.
const STYLE = `
:root{color-scheme:light dark;--page:#fff;--card:#fff;--border:#ced4da;--title:#000;--text:#666d75;--shadow:0 1px 3px rgba(0,0,0,.05),0 28px 23px -7px rgba(0,0,0,.05),0 12px 12px -7px rgba(0,0,0,.04);--soft:#f1f3f5;--on-soft:#212529}
.success{--soft:#d3f9d8;--on-soft:#2b8a3e}
.failed{--soft:#ffe3e3;--on-soft:#c92a2a}
@media (prefers-color-scheme:dark){
:root{--page:#242424;--card:#2e2e2e;--border:#424242;--title:#fff;--text:#9a9a9a;--shadow:none;--soft:#111315;--on-soft:#f8f9fa}
.success{--soft:#16451f;--on-soft:#ebfbee}
.failed{--soft:#651515;--on-soft:#fff5f5}
}
body{margin:0;background:var(--page);font-family:Inter,system-ui,sans-serif}
main{box-sizing:border-box;min-height:100vh;min-height:100dvh;padding:32px 16px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px}
.brand{display:flex;align-items:center;gap:10px;font-size:18px;line-height:1.5;font-weight:700;color:var(--title)}
.card{box-sizing:border-box;width:100%;max-width:440px;padding:32px;border:1px solid var(--border);border-radius:16px;background:var(--card);box-shadow:var(--shadow);display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center}
.icon{width:64px;height:64px;border-radius:50%;background:var(--soft);color:var(--on-soft);display:flex;align-items:center;justify-content:center}
h1{margin:6px 0 0;font-size:26px;line-height:1.3;font-weight:700;color:var(--title);text-wrap:balance}
p{margin:0;font-size:16px;line-height:1.55;color:var(--text);text-wrap:balance}
`

// Browsers only honour it in a window opened by a script: the text stays for the others.
const CLOSE_SCRIPT = 'setTimeout(function(){window.close()},2000)'

// assets/icon.svg
const LOGO = `<svg width="32" height="32" viewBox="0 0 512 512" aria-hidden="true"><rect width="512" height="512" rx="96" fill="#228be6"/><path fill="#fd7e14" d="M0 0m 207.54997,220.14692 c 24.35568,53.93823 29.73954,65.35405 46.30261,103.95826 16.56307,38.60421 16.73244,38.73182 52.75826,127.7774 2.69012,6.64921 6.76057,14.42368 -8.11731,21.63587 -14.87788,7.21218 -19.92885,-3.29266 -23.71573,-10.50544 -45.49944,-86.66154 -45.63597,-86.82437 -63.14786,-120.14147 -17.30596,-35.08509 -11.55997,-22.65348 -42.4501,-92.82859 -2.61137,-5.93241 -2.58825,-5.84787 -3.03817,-18.59046 -0.15621,-4.42424 0.12992,-3.26378 14.87967,-8.87925 23.25495,-8.85353 23.12158,-9.9716 26.52863,-2.42632 z M0 0m 149.28215,94.317359 c 15.5608,-3.51237 16.05788,-4.267766 16.97391,-1.446954 4.26854,13.144455 3.12107,9.452595 14.70336,46.465485 11.5823,37.01289 14.00197,45.63074 19.99958,64.93203 1.49721,4.81825 1.40989,5.19908 -15.47101,11.41401 -19.65256,7.23535 -20.43897,6.37515 -22.37287,1.39294 -0.95636,-2.46384 -3.26443,-2.93012 -5.49047,-2.94493 -3.59302,-0.0239 -8.47262,6.35225 -8.47262,6.35225 l -14.40205,-47.17183 c 0,0 5.17121,-2.48433 11.07545,-9.87791 3.33157,-4.17194 2.9277,-10.26434 -1.9618,-14.05136 -4.15019,-3.21442 -17.63683,-2.33527 -17.63683,-2.33527 l -8.61538,-29.94319 c 0,0 9.50549,0.61746 13.63662,-1.04668 2.28796,-0.92166 2.9135,-1.82037 3.62019,-3.87424 1.38794,-4.03376 -0.24677,-7.62931 -1.45814,-12.273774 -0.83634,-3.20658 -0.88814,-1.80748 15.87206,-5.590577 z M0 0m 127.77604,90.989275 c 2.55503,2.062252 2.73036,2.327431 31.08809,-3.935207 4.98208,-1.100263 6.9261,-1.420903 6.9261,-1.420903 l 53.83344,6.772778 5.50929,-44.546497 -59.33485,-7.281149 c 0,0 -0.93475,0.303703 -8.98028,1.929273 -34.09385,6.888536 -34.87247,7.17236 -36.99091,10.703752 -2.11844,3.531392 -2.32911,4.82056 1.45404,20.266204 3.78315,15.445644 3.94005,15.449496 6.49508,17.511749 z M0 0m 301.41977,48.403114 -74.25768,-0.01824 0.0492,44.517934 c 0,0 62.92447,-0.208255 74.25269,-0.04036 11.32822,0.167895 16.48854,1.722976 23.35486,5.039281 6.86632,3.316311 12.17112,7.432641 16.66291,13.058061 4.49179,5.62543 7.89326,11.29354 9.86014,18.25467 1.96688,6.96113 2.56486,15.9811 1.5,23 -1.06486,7.0189 -3.96498,13.09912 -7,18.25 -3.03502,5.15088 -7.11916,9.09819 -11.25,12.6875 -4.13084,3.58931 -8.17367,5.45172 -14,8 -5.82633,2.54828 -12.02068,3.26977 -18.1822,3.33554 -25.21495,0.26916 -75.20358,-0.0108 -75.20358,-0.0108 l 0.009,44.54316 c 0,0 48.77072,0.19899 75.1619,0.004 9.09765,-0.0672 18.13611,-1.60002 26.95845,-4.26474 8.82234,-2.66471 17.35439,-6.3774 25.45584,-11.66725 8.10145,-5.28986 16.17321,-12.14842 22.45064,-19.97577 6.27743,-7.82734 11.05313,-15.98581 14.67247,-26.33973 3.61934,-10.35391 5.93147,-24.02333 5.83363,-35.17856 -0.0978,-11.15523 -2.25214,-21.31389 -5.65685,-30.75915 -3.40471,-9.44526 -8.64475,-17.976846 -14.14214,-25.279065 -5.49739,-7.302219 -10.90296,-13.077171 -18.208,-18.384776 -7.30504,-5.307605 -15.50873,-9.439963 -25.27907,-12.727922 -9.77034,-3.287959 -20.97462,-6.073294 -33.04178,-6.044108 -12.06716,0.02918 -4.3e-4,3.25e-4 -4.3e-4,3.25e-4 z"/></svg>`

const CHECK = '<path d="M5 12l5 5l10 -10"/>'
const CROSS = '<path d="M18 6l-12 12"/><path d="M6 6l12 12"/>'

const sha256 = (text: string) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`

export const CALLBACK_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': [
    "default-src 'none'",
    `style-src ${sha256(STYLE)}`,
    `script-src ${sha256(CLOSE_SCRIPT)}`,
    'img-src data:',
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; '),
}

/** The first of French and English the browser lists; English when it lists neither. */
export function pickLanguage(acceptLanguage: string | undefined): Language {
  for (const entry of (acceptLanguage ?? '').split(',')) {
    const language = entry.trim().slice(0, 2).toLowerCase()
    if (language === 'fr' || language === 'en') return language
  }
  return 'en'
}

/** The page the browser ends on. Self-contained, and built from constants only: no query value enters it. */
export function callbackPage(outcome: SignInOutcome, language: Language): string {
  const { title, text } = TEXTS[language][outcome]
  return `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Pédalons</title>
<link rel="icon" href="data:,">
<style>${STYLE}</style>
</head>
<body>
<main class="${outcome}">
<div class="brand">${LOGO}Pédalons</div>
<div class="card">
<div class="icon"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${outcome === 'success' ? CHECK : CROSS}</svg></div>
<h1>${title}</h1>
<p>${text}</p>
</div>
</main>${outcome === 'success' ? `\n<script>${CLOSE_SCRIPT}</script>` : ''}
</body>
</html>
`
}
