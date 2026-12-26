// Mesure la page d'une sortie au téléphone, vue « Tous », dans trois versions du code (docs/LEDGER_*.md WEB-407).
//
//   node docs/plans/2026-12-26-bouton-rejoindre-telephone/mesure.mjs
//   node …/mesure.mjs option-3=disque          # une seule version, ici les fichiers du disque
//
// Vite local, Chromium, données inventées (src/dev/cardGallery/fixtures.ts) : toute requête `/api` est
// servie ici, tout autre hôte est refusé. Une version est un commit : les fichiers de `frontend/src` qui
// y diffèrent du disque sont lus dans git, le dossier de travail n'est jamais modifié.
// Une exécution complète réécrit `mesures.json` et `captures/` ; une exécution partielle n'affiche que ses chiffres.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const HERE = import.meta.dirname
const ROOT = path.resolve(HERE, '../../..')
const FRONTEND = path.join(ROOT, 'frontend')
const require = createRequire(path.join(FRONTEND, 'package.json'))
const load = (name) => import(pathToFileURL(require.resolve(name)).href)

/** Une version : le commit dont `frontend/src` est servi, ou `disque`. */
const VERSIONS = {
  aujourdhui: '76a5b685f',
  'option-2': '5bd0895b1',
  'option-3': '1148410d1',
}

const WIDTHS = [
  { name: '360x740', width: 360, height: 740, phone: true },
  { name: '390x844', width: 390, height: 844, phone: true },
  { name: '500x844', width: 500, height: 844, phone: true },
  { name: '1280x900', width: 1280, height: 900, phone: false },
]

const SHORT = 'Casque obligatoire. Départ à l’heure, pause café au Roc’h Trévézel.'
const LONG = [
  'Rendez-vous un quart d’heure avant le départ, pneus gonflés et bidons pleins.',
  '**À prévoir** : un casque, deux chambres à air, un coupe-vent, un éclairage avant et arrière, de quoi manger pour trois heures.',
  '- Groupe A : relais réguliers, on s’attend en haut des bosses.\n- Groupe B : allure souple, un arrêt photo au mont Saint-Michel.\n- Groupe C : personne n’est laissé derrière, le parcours peut être raccourci à Brasparts.',
  'La descente vers Huelgoat est humide le matin : gardez vos distances. La route est ouverte à la circulation, restez en file simple quand une voiture arrive.',
  'Pause café à mi-parcours, prévoyez un peu de monnaie. En cas d’alerte météo, la sortie est reportée au dimanche et un commentaire le dit la veille avant 19 h.',
].join('\n\n')

const args = process.argv.slice(2).map((a) => a.split('='))
const partial = args.length > 0
const versions = partial ? Object.fromEntries(args) : VERSIONS

const { createServer } = await load('vite')
const { chromium } = require('@playwright/test')
const sharp = require('sharp')

// Une requête qui échapperait à la simulation échoue sur un port fermé, elle ne part pas sur staging.
process.env.VITE_API_TARGET = 'http://127.0.0.1:9'

const git = (...a) =>
  execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })

/** Sert les fichiers de `frontend/src` tels qu'au commit `ref`. */
function sourcesAt(ref) {
  if (ref === 'disque') return []
  const changed = new Set(
    git('diff', '--name-only', '--diff-filter=MD', ref, '--', 'frontend/src')
      .split('\n')
      .filter(Boolean)
  )
  return [
    {
      name: 'sources-at',
      enforce: 'pre',
      load(id) {
        const file = path.relative(ROOT, id.split('?')[0])
        if (changed.has(file)) return git('show', `${ref}:${file}`)
      },
    },
  ]
}

async function serve(ref) {
  const server = await createServer({
    root: FRONTEND,
    configFile: path.join(FRONTEND, 'vite.config.ts'),
    logLevel: 'error',
    plugins: sourcesAt(ref),
    server: {
      port: 5199,
      strictPort: true,
      host: '127.0.0.1',
      https: undefined,
      hmr: false,
      watch: null,
    },
  })
  await server.listen()
  return server
}

// --- Données ---------------------------------------------------------------------------------

function buildCases(fx) {
  const withText = (markdown) => ({ media: { ...fx.media(), markdown } })
  const outsider = {
    canEdit: false,
    canDelete: false,
    canRegister: false,
    canComment: false,
    canSeeParticipants: false,
    indexable: true,
  }
  const base = fx.ride()
  const groups = (list) => ({
    groups: list,
    groupSummaries: list.map(fx.summaryOf),
    groupCount: list.length,
    participantCount: list.reduce((sum, g) => sum + g.countParticipants, 0),
  })
  return {
    'membre, consignes courtes': { ride: fx.ride({}, withText(SHORT)) },
    'membre, consignes longues': { ride: fx.ride({}, withText(LONG)) },
    'inscrit, adresse nue': { ride: fx.ride({ registered: true }, withText(SHORT)) },
    'inscrit, ?vue=tous': {
      ride: fx.ride({ registered: true }, withText(SHORT)),
      search: '?vue=tous',
    },
    'sans compte': {
      ride: fx.ride({}, { ...withText(SHORT), visibility: 'PUBLIC', permissions: outsider }),
      anonymous: true,
    },
    'sortie annulée': { ride: fx.ride({}, { ...withText(SHORT), status: 'CANCELLED' }) },
    'sortie finie': { ride: fx.ride({ offset: -4 }, withText(SHORT)) },
    'groupes tous complets': { ride: { ...fx.fullRide(), ...withText(SHORT) } },
    'un seul groupe': {
      ride: fx.ride({}, { ...withText(SHORT), ...groups(base.groups.slice(0, 1)) }),
    },
    'aucun parcours': {
      ride: fx.ride(
        {},
        {
          ...withText(SHORT),
          ...groups(
            base.groups.map((g) => ({
              ...g,
              routeSlug: undefined,
              distance: undefined,
              elevationGain: undefined,
            }))
          ),
        }
      ),
    },
  }
}

/** Une boucle inventée autour de Huelgoat, `[lon, lat, altitude, distance]`. */
function loop(index, distance) {
  const count = 240
  return Array.from({ length: count + 1 }, (_, i) => {
    const a = (2 * Math.PI * i) / count
    const r = 0.11 - index * 0.025 + 0.012 * Math.sin(5 * a + index)
    return [
      Number((-3.84 + r * 1.5 * Math.sin(a)).toFixed(6)),
      Number((48.37 + r * (1 - Math.cos(a)) * 0.7).toFixed(6)),
      Number((180 + 90 * Math.sin(3 * a + index)).toFixed(1)),
      Math.round((distance * i) / count),
    ]
  })
}

function apiOf(fx, { ride, anonymous }) {
  const routes = [...fx.routeDetails().values()].map((route, index) => ({
    ...route,
    tracks: [
      { line: { type: 'LineString', coordinates: loop(index, route.distance) }, climbs: [] },
    ],
  }))
  const over = ride.finished || ride.status === 'CANCELLED'
  const legs = over ? [] : ride.groups.filter((g) => g.routeSlug).map((g) => fx.weatherLeg(g))
  const team = { ...fx.VCM_TEAM, ...(anonymous && { role: undefined, visibility: 'PUBLIC' }) }
  const config = {
    ...fx.APP_CONFIG,
    mapStyles: [
      {
        id: 'uni',
        label: 'Uni',
        group: 'Plan',
        url: 'http://127.0.0.1:5199/fond-uni.json',
        hillshade: 'NONE',
      },
    ],
  }
  const people = { participants: fx.PEOPLE, total: fx.PEOPLE.length, page: 0, size: 20 }
  const base = `/api/teams/${fx.VCM_SLUG}`
  return (method, url) => {
    const p = url.pathname
    if (method === 'POST' && p === '/api/auth/refresh')
      return anonymous
        ? { status: 401, json: { code: 'UNAUTHORIZED', message: '' } }
        : { json: { accessToken: 'jeton-invente', user: fx.READER, hasPasskeys: true } }
    if (method === 'POST' && /\/groups\/[^/]+\/join$/.test(p)) return { json: ride }
    if (method !== 'GET') return undefined
    if (p === '/api/config') return { json: config }
    if (p === '/api/version') return { json: { version: '0.0.0' } }
    if (p === '/api/users/me') return { json: fx.READER }
    if (p === '/api/me/changes') return { status: 204 }
    if (p === '/api/notifications/unread-count') return { json: { count: 0, unreadCount: 0 } }
    if (p === '/api/gps/available') return { json: [] }
    if (p === base) return { json: team }
    if (p === `${base}/routes/bulk`) {
      const slugs = url.searchParams.getAll('slug')
      return { json: { routes: routes.filter((r) => slugs.includes(r.slug)) } }
    }
    if (p === `${base}/rides/${ride.slug}`) return { json: ride }
    if (p === `${base}/rides/${ride.slug}/weather`)
      return {
        json: {
          status: over ? 'OUT_OF_RANGE' : 'OK',
          departure: over
            ? { status: 'OUT_OF_RANGE' }
            : { status: 'OK', conditions: fx.weatherLeg(ride.groups[0]).checkpoints[0].weather },
          legs,
          attribution: { name: 'Open-Meteo', url: 'https://open-meteo.com' },
        },
      }
    if (p === `${base}/rides/${ride.slug}/participants`) return { json: people }
    if (p === `${base}/rides/${ride.slug}/comments`)
      return { json: { items: [], total: 0, itemTotal: 0, page: 0, size: 20 } }
    return undefined
  }
}

// --- Page ------------------------------------------------------------------------------------

const unserved = new Set()
const pageErrors = new Set()

async function openPage(browser, fx, size, testCase) {
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    hasTouch: size.phone,
    isMobile: size.phone,
    deviceScaleFactor: size.phone ? 2 : 1,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    colorScheme: 'light',
    serviceWorkers: 'block',
  })
  const page = await context.newPage()
  page.on('pageerror', (e) => pageErrors.add(e.message))
  const joins = []
  const api = apiOf(fx, testCase)
  await page.route('**/*', (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.protocol === 'data:' || url.protocol === 'blob:') return route.continue()
    if (url.host !== '127.0.0.1:5199') {
      unserved.add(`${request.method()} ${url.origin}${url.pathname}`)
      return route.abort()
    }
    if (url.pathname === '/fond-uni.json')
      return route.fulfill({
        json: {
          version: 8,
          sources: {},
          layers: [
            { id: 'background', type: 'background', paint: { 'background-color': '#e9ecef' } },
          ],
        },
      })
    if (!url.pathname.startsWith('/api/')) return route.continue()
    const answer = api(request.method(), url)
    if (!answer) {
      unserved.add(`${request.method()} ${url.pathname}`)
      return route.fulfill({ status: 404, json: { code: 'NOT_FOUND', message: 'mesure' } })
    }
    if (/\/join$/.test(url.pathname)) joins.push(url.pathname)
    return route.fulfill({
      status: answer.status ?? 200,
      ...(answer.json && { json: answer.json }),
    })
  })
  await page.goto(
    `http://127.0.0.1:5199/equipes/${fx.VCM_SLUG}/sorties/${testCase.ride.slug}${testCase.search ?? ''}`
  )
  await page.getByTestId('ride-groups').waitFor({ timeout: 60_000 })
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)
  await settle(page)
  return { context, page, joins }
}

/** Attend que la page ne bouge plus : ni hauteur ni défilement pendant 400 ms. */
async function settle(page) {
  let last = ''
  let still = 0
  for (let i = 0; i < 80 && still < 4; i++) {
    const now = await page.evaluate(
      () => `${document.documentElement.scrollHeight}/${window.scrollY}`
    )
    still = now === last ? still + 1 : 0
    last = now
    await page.waitForTimeout(100)
  }
}

/** Dans la page : positions des blocs, et actions d'inscription visibles sans défiler. */
function readPage() {
  const round = Math.round
  const visible = (el) => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'
  }
  const top = (el) =>
    el && visible(el) ? round(el.getBoundingClientRect().top + window.scrollY) : null
  const main = document.querySelector('main') ?? document.body
  const buttons = [...main.querySelectorAll('button')].filter(visible)
  const text = (el) => el.textContent.trim()
  const action = (el) => /^(Rejoindre|Choisir un groupe|Changer pour .*)$/.test(text(el))
  const inFlow = (el) => !el.closest('.group-join-bar')
  const onScreen = (el) => {
    const r = el.getBoundingClientRect()
    if (r.top < 0 || r.bottom > window.innerHeight) return false
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return !!hit && el.contains(hit)
  }
  const join = buttons.find((b) => text(b) === 'Rejoindre' && inFlow(b))
  const heading = [...main.querySelectorAll('h2')].find((h) => text(h) === 'Groupes')
  return {
    premierRejoindre: top(join),
    ecrans: join ? Number((top(join) / window.innerHeight).toFixed(2)) : null,
    actionALArrivee: buttons.filter(action).filter(onScreen).map(text)[0] ?? null,
    barreCollee:
      [...main.querySelectorAll('.group-join-bar button')].filter(visible).map(text)[0] ?? null,
    changerPour: buttons.filter((b) => text(b).startsWith('Changer pour') && inFlow(b)).length,
    carte: top(main.querySelector('.detail-map')),
    titreGroupes: top(heading),
    personnes: top(document.getElementById('ride-participants-title')),
    consignes: top(main.querySelector('[data-testid="ride-instructions"]')),
    meteo: top(document.getElementById('meteo')),
    hauteurPage: document.documentElement.scrollHeight,
    debordement: document.documentElement.scrollWidth > window.innerWidth,
  }
}

const button = (page, name) =>
  page.getByRole('main').getByRole('button', { name, exact: true }).filter({ visible: true })

/** Les touchers, défilement à la main exclu, jusqu'à l'envoi de l'inscription. */
async function joinByHand({ page, joins }, arrival) {
  let taps = 0
  let afterChoose
  if (arrival.actionALArrivee === 'Choisir un groupe') {
    await button(page, 'Choisir un groupe').tap()
    taps++
    await settle(page)
    afterChoose = await page.evaluate(readPage)
    afterChoose.focus = await page.evaluate(() => document.activeElement?.textContent)
    afterChoose.adresse = await page.evaluate(() => location.pathname + location.search)
  }
  const seen = afterChoose ?? arrival
  const scrolled = seen.actionALArrivee !== 'Rejoindre'
  await button(page, 'Rejoindre').first().tap()
  taps++
  await page.waitForTimeout(300)
  return {
    touchers: taps,
    defilementALaMain: scrolled,
    inscriptionEnvoyee: joins.length === 1,
    ...(afterChoose && {
      apresChoisir: {
        rejoindreVisible: afterChoose.actionALArrivee === 'Rejoindre',
        boutonColleEfface: afterChoose.barreCollee === null,
        focus: afterChoose.focus,
        adresse: afterChoose.adresse,
      },
    }),
  }
}

/** La carte : le même canvas d'une vue à l'autre, et où elle se trouve après le toucher d'un calque. */
async function mapChecks(page) {
  await page.getByTestId('deferred-map').evaluate((el) => el.scrollIntoView({ block: 'center' }))
  const canvas = page.locator('canvas.maplibregl-canvas')
  await canvas.waitFor({ timeout: 60_000 })
  await settle(page)
  await canvas.evaluate((el) => (window.__probe = el))
  const same = () =>
    page.evaluate(() => {
      const all = document.querySelectorAll('canvas.maplibregl-canvas')
      return all.length === 1 && all[0] === window.__probe
    })
  const shown = () =>
    page.evaluate(() => {
      const r = document.querySelector('canvas.maplibregl-canvas').getBoundingClientRect()
      const part = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0)
      return Math.max(0, Math.round((100 * part) / r.height))
    })
  const mapTop = () => canvas.evaluate((el) => Math.round(el.getBoundingClientRect().top))
  const before = await shown()
  const topBefore = await mapTop()
  const scrollBefore = await page.evaluate(() => Math.round(window.scrollY))
  await page.locator('.mantine-SegmentedControl-label', { hasText: 'Pente' }).click()
  await page.waitForURL(/\/groupes\//)
  await settle(page)
  // En pourcentage de la hauteur de la carte ; en pixels depuis le haut de l'écran ; le défilement que la page a fait seule.
  const calque = {
    carteVisibleAvant: before,
    carteVisibleApres: await shown(),
    carteAvant: topBefore,
    carteApres: await mapTop(),
    pageDeplaceeDe: (await page.evaluate(() => Math.round(window.scrollY))) - scrollBefore,
    memeCanvas: await same(),
  }
  await page.getByTestId('group-bar-all').click()
  await settle(page)
  const retour = await same()
  await page.getByTestId('group-bar-item').nth(1).click()
  await settle(page)
  return { calque, memeCanvasTousPuisGroupe: retour && (await same()) }
}

async function capture(page, name) {
  mkdirSync(path.join(HERE, 'captures'), { recursive: true })
  const png = await page.screenshot({ animations: 'disabled' })
  await sharp(png)
    .png({ palette: true, colours: 64, compressionLevel: 9 })
    .toFile(path.join(HERE, 'captures', `${name}.png`))
}

// --- Exécution -------------------------------------------------------------------------------

const MAIN_CASES = ['membre, consignes courtes', 'membre, consignes longues']
const result = { chromium: '', versions: {} }
const browser = await chromium.launch()
result.chromium = browser.version()
try {
  for (const [version, ref] of Object.entries(versions)) {
    const server = await serve(ref)
    try {
      const fx = await server.ssrLoadModule('/src/dev/cardGallery/fixtures.ts')
      const cases = buildCases(fx)
      const out = (result.versions[version] = { code: ref, cas: {} })
      for (const [name, testCase] of Object.entries(cases)) {
        const main = MAIN_CASES.includes(name)
        out.cas[name] = {}
        for (const size of WIDTHS) {
          if (!main && !['390x844', '1280x900'].includes(size.name)) continue
          const opened = await openPage(browser, fx, size, testCase)
          const arrival = await opened.page.evaluate(readPage)
          const measure = (out.cas[name][size.name] = { arrivee: arrival })
          const shoot = !partial && size.name === '390x844'
          if (shoot && name === MAIN_CASES[0]) await capture(opened.page, `${version}-arrivee`)
          if (size.phone && arrival.premierRejoindre !== null) {
            measure.inscription = await joinByHand(opened, arrival)
          }
          await opened.context.close()
          if (shoot && name === MAIN_CASES[0] && arrival.actionALArrivee === 'Choisir un groupe') {
            const again = await openPage(browser, fx, size, testCase)
            await button(again.page, 'Choisir un groupe').tap()
            await settle(again.page)
            await capture(again.page, `${version}-apres-le-toucher`)
            await again.context.close()
          }
          if (size.name === '390x844' && name === MAIN_CASES[0]) {
            const again = await openPage(browser, fx, size, testCase)
            out.carte = await mapChecks(again.page)
            await again.context.close()
          }
        }
      }
    } finally {
      await server.close()
    }
  }
} finally {
  await browser.close()
}

result.requetesNonServies = [...unserved]
result.erreursDePage = [...pageErrors]

for (const [version, { cas, carte }] of Object.entries(result.versions)) {
  console.log(`\n${version}`)
  for (const [name, sizes] of Object.entries(cas))
    for (const [size, { arrivee: a, inscription: i }] of Object.entries(sizes))
      console.log(
        `  ${name} · ${size} : Rejoindre ${a.premierRejoindre} (${a.ecrans} écrans), à l'arrivée « ${a.actionALArrivee} », carte ${a.carte}, groupes ${a.titreGroupes}, consignes ${a.consignes}, personnes ${a.personnes}, météo ${a.meteo}${a.debordement ? ', DÉBORDE' : ''}`,
        i ? JSON.stringify(i) : ''
      )
  console.log('  carte', JSON.stringify(carte))
}
console.log(
  '\nrequêtes non servies',
  result.requetesNonServies,
  '\nerreurs de page',
  result.erreursDePage
)
if (!partial) writeFileSync(path.join(HERE, 'mesures.json'), JSON.stringify(result, null, 2) + '\n')
if (unserved.size > 0 || pageErrors.size > 0) process.exitCode = 1
