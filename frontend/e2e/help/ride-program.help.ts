import type {
  PublicationListResponse,
  RideDto,
  RideGroupDto,
  RouteDetailDto,
} from '../../src/api/dto'
import { apiGet } from '../support/api'
import { nightLoops } from './answers'
import { test } from './capture'
import { demoTemplate, recordRoutes } from './content'

/**
 * The captures of « Préparer un programme de sorties » (content/ride-program.*.md). The programme's
 * rides are made up in the browser from the club's Saturday ride, and nothing is created: real ones
 * would move the template's next number, which other pages show.
 */
test('ride-program', async ({ page, club, language, label, signInAs, shot, openInTeam }) => {
  await page.setViewportSize({ width: 1120, height: 1100 })
  const julien = await signInAs('julien')
  const template = await demoTemplate(julien, club.team, language)
  const ride = await apiGet<RideDto>(julien, `/api/teams/${club.team}/rides/${club.ride}`)
  const { lac, forclaz } = club.routes
  // The row gives a route's figures with its group, as the API does.
  const figures = new Map<string | undefined, { distance: number; elevationGain: number }>()
  for (const slug of [lac, forclaz]) {
    const route = await apiGet<RouteDetailDto>(julien, `/api/teams/${club.team}/routes/${slug}`)
    figures.set(slug, { distance: route.distance, elevationGain: route.elevationGain })
  }
  // Two Saturdays: the first has its routes but one, the second is still to do.
  const routes = [
    [forclaz, lac, undefined],
    [undefined, undefined, undefined],
  ]
  const week = 7 * 24 * 3600 * 1000
  const later = (instant: string, weeks: number) =>
    new Date(Date.parse(instant) + weeks * week).toISOString()
  const rides = routes.map((slugs, i): RideDto => ({
    ...ride,
    id: `programme-${i}`,
    slug: `programme-${i}`,
    name: `${template.name} #${24 + i}`,
    status: 'DRAFT',
    dateTime: later(ride.dateTime, i + 1),
    groups: [],
    groupSummaries: template.groups.map((group, g) => ({
      id: `programme-${i}-${g}`,
      name: group.name,
      startAt: later(ride.dateTime, i + 1),
      countParticipants: 0,
      full: false,
      routeSlug: slugs[g],
      ...figures.get(slugs[g]),
      sortOrder: g,
    })),
  }))
  await page.route(
    (url) =>
      url.pathname === `/api/teams/${club.team}/publications` &&
      url.searchParams.get('template') === template.id,
    (route) =>
      route.fulfill({
        json: {
          publications: rides,
          total: rides.length,
          page: 0,
          size: 20,
        } satisfies PublicationListResponse,
      })
  )
  const main = page.getByRole('main')
  await openInTeam(`/admin/programme-sorties?template=${template.slug}`)
  const form = main.getByTestId('ride-program-form')
  await form.waitFor()
  await main.getByLabel(label('rideProgram.form.count')).fill('4')
  const submit = main.getByTestId('ride-program-submit')
  await shot('ride-program-dates', {
    region: form,
    highlight: [main.getByTestId('ride-program-dates'), submit],
  })

  const table = main.getByTestId('ride-program-table')
  await shot('ride-program-table', {
    region: [main.getByText(label('rideProgram.table.title'), { exact: true }), table],
    highlight: table
      .getByRole('button', {
        name: new RegExp(label('rideProgram.table.chooseRoute')),
      })
      .first(),
  })

  // « À étudier »: the loops prepared overnight, in the panel of the first cell still empty.
  await recordRoutes(julien, club.team, club.routes, ['forclaz', 'lac', 'semnoz'])
  await page.route(`**/api/teams/${club.team}/route-generator/catalog?*`, (route) =>
    route.fulfill({ json: nightLoops() })
  )
  // The panel reads the ride again, with its groups in full.
  const [first] = rides
  const groups = first.groupSummaries.map((group): RideGroupDto => ({
    ...ride.groups[0],
    id: group.id,
    name: group.name,
    startAt: group.startAt,
    routeSlug: group.routeSlug,
    leader: undefined,
    sortOrder: group.sortOrder,
  }))
  await page.route(`**/api/teams/${club.team}/rides/${first.slug}`, (route) =>
    route.fulfill({ json: { ...first, groups } satisfies RideDto })
  )
  await table
    .getByRole('button', { name: new RegExp(label('rideProgram.table.chooseRoute')) })
    .first()
    .click()
  const panel = page.getByTestId('programme-route-panel')
  // The label: the segmented control hides its radio inputs.
  await panel.getByText(label('rideProgram.study.viewStudy'), { exact: true }).click()
  const study = panel.getByTestId('programme-study')
  await study.locator('canvas.maplibregl-canvas').waitFor()
  await shot('ride-program-study', {
    region: [panel.getByText(label('rideProgram.study.viewStudy'), { exact: true }), study],
    highlight: study.getByRole('button', { name: label('rideProgram.study.put') }),
  })
})
