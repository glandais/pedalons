import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import type { TripDto } from '@/api/dto'
import { getGetTripQueryKey } from '@/api/endpoints/trips/trips'
import { pathVariants, paths } from './paths'
import { routesConfig } from './routes.config'

/** A trip's fullscreen map (ledger WEB-324): a web route only, generated from routes.yaml. */
describe('the tripMap route', () => {
  const route = () => routesConfig.find((r) => r.id === 'trip-map')

  const cached = (trip: Partial<TripDto>) => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(getGetTripQueryKey('np', 'voyage'), {
      slug: 'voyage',
      ...trip,
    } as TripDto)
    return queryClient
  }
  const params = { teamSlug: 'np', tripSlug: 'voyage' }
  const url = new URL('https://x/equipes/np/voyages/voyage/carte?color=wind')

  it('builds the paths of the plan, in both languages', () => {
    expect(pathVariants.tripMap('np', 'voyage')).toEqual({
      en: '/teams/np/trips/voyage/map',
      fr: '/equipes/np/voyages/voyage/carte',
    })
  })

  it('is registered as a bare page under the trip, with a prefetch and a redirect', () => {
    expect(route()).toBeDefined()
    expect(route()?.paths).toEqual(pathVariants.tripMap(':teamSlug', ':tripSlug'))
    expect(route()?.layout).toBe('bare')
    expect(route()?.auth).toBe('public')
    expect(route()?.parentId).toBe('trip-detail')
    expect(route()?.prefetch).toBeTypeOf('function')
  })

  it('stays for a trip without stages on its own route, sends any other trip to its page', () => {
    const redirect = route()!.dataRedirect!
    expect(redirect(cached({ stages: [], routeSlug: 'boucle' }), params, url)).toBeUndefined()
    expect(redirect(cached({ stages: [], routeSlug: undefined }), params, url)).toBe(
      paths.trip('np', 'voyage')
    )
    expect(
      redirect(cached({ stages: [{ id: 's1' } as never], routeSlug: undefined }), params, url)
    ).toBe(paths.trip('np', 'voyage'))
    // Nothing read (a private team, anonymously): the page decides on the client
    expect(redirect(new QueryClient(), params, url)).toBeUndefined()
  })

  it("is a universal link: the app opens the trip's page in its place (appParent)", () => {
    const aasa = readFileSync(
      resolve(process.cwd(), 'public/.well-known/apple-app-site-association'),
      'utf8'
    )
    expect(aasa).toContain('"/teams/*/trips/*/map"')
    expect(aasa).not.toContain('"NOT /teams/*/trips/*/map"')
    expect(aasa).toContain('"/equipes/*/voyages/*/carte"')
    expect(aasa).not.toContain('"NOT /equipes/*/voyages/*/carte"')
  })
})
