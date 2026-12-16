import { describe, expect, it } from 'vitest'
import { routesConfig } from './routes.config'

/** A stage's address is the trip's page opened on that stage (ledger WEB-329). */
describe('the stage-detail route', () => {
  const route = () => routesConfig.find((r) => r.id === 'stage-detail')

  it('is a child of the trip, prefetched, without a redirect', () => {
    expect(route()).toBeDefined()
    expect(route()?.parentId).toBe('trip-detail')
    expect(route()?.dataRedirect).toBeUndefined()
    expect(route()?.prefetch).toBeTypeOf('function')
  })

  it("is the trip's own component, so the page stays mounted from one address to the other", () => {
    const tripDetail = routesConfig.find((r) => r.id === 'trip-detail')
    expect(route()?.component).toBe(tripDetail?.component)
  })
})
