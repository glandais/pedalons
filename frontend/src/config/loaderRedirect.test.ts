import { afterEach, describe, expect, it } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import {
  UNSAFE_createRouter,
  createBrowserRouter,
  type LoaderFunction,
  type RouteObject,
} from 'react-router-dom'
import type { ConfigDto } from '@/api/dto'
import { seedAppConfig } from './appConfig'
import { getCurrentLocale } from './locale-context'
import { pathVariants } from './paths'
import { getPinnedHistory } from './pinnedHistory'
import { makeLoader } from './RouteGenerator'
import type { RouteConfig } from './routes.types'

/**
 * A loader redirect and the history it leaves (docs/LEDGER_*.md WEB-427): a real browser router on
 * jsdom's history, since what is at stake is what the address bar shows while the loader runs.
 */

type Router = ReturnType<typeof createBrowserRouter>

let router: Router | undefined

const loader = (redirect: RouteConfig['redirect']): LoaderFunction =>
  makeLoader({ redirect } as RouteConfig, new QueryClient()) as LoaderFunction

const routesAt = (prefix: string): RouteObject[] => {
  const route = (path: string, redirect?: RouteConfig['redirect']) => ({
    path: prefix + path,
    element: null,
    ...(redirect && { loader: loader(redirect) }),
  })
  return [
    route('/start'),
    route('/agenda'),
    route('/admin', () => `${prefix}/settings?tab=a`),
    route('/settings'),
    // Two redirects in a row, the second address redirecting on its own.
    route('/old', () => `${prefix}/admin`),
  ]
}

/** Once the router is idle on a new entry, or the same one for a navigation that stays. */
async function settled() {
  await new Promise((resolve) => setTimeout(resolve, 0))
  while (router!.state.navigation.state !== 'idle' || !router!.state.initialized) {
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

async function go(delta: number) {
  const popped = new Promise((resolve) =>
    window.addEventListener('popstate', resolve, { once: true })
  )
  window.history.go(delta)
  await popped
  await settled()
}

const address = () => window.location.pathname + window.location.search

async function push(to: string, replace?: boolean) {
  await router!.navigate(to, { replace })
  await settled()
}

afterEach(() => {
  router?.dispose()
  router = undefined
  window.history.replaceState(null, '', '/')
})

async function open(path: string) {
  window.history.replaceState(null, '', path)
  router = createBrowserRouter(routesAt(''))
  await settled()
}

describe('a loader redirect in the browser', () => {
  it('pushes on a navigation: Back returns to the page left', async () => {
    await open('/start')
    await push('/agenda')
    await push('/admin')
    expect(address()).toBe('/settings?tab=a')

    await go(-1)
    expect(address()).toBe('/agenda')
    await go(1)
    expect(address()).toBe('/settings?tab=a')
  })

  it('pushes once for a chain of redirects', async () => {
    await open('/start')
    await push('/agenda')
    await push('/old#top')
    expect(address()).toBe('/settings?tab=a')

    await go(-1)
    expect(address()).toBe('/agenda')
  })

  it.each(['/admin', '/old'])('replaces on a POP onto %s: Back is not trapped', async (from) => {
    await open('/start')
    await push('/agenda')
    // An entry made while the address did not redirect yet.
    window.history.pushState(null, '', from)
    window.history.pushState(null, '', '/start')

    await go(-1)
    expect(address()).toBe('/settings?tab=a')
    await go(-1)
    expect(address()).toBe('/agenda')
  })

  it('replaces when the link says so', async () => {
    await open('/start')
    await push('/agenda')
    await push('/admin', true)
    expect(address()).toBe('/settings?tab=a')

    await go(-1)
    expect(address()).toBe('/start')
  })

  it('replaces the address the document was loaded on', async () => {
    window.history.replaceState(null, '', '/start')
    window.history.pushState(null, '', '/admin')
    router = createBrowserRouter(routesAt(''))
    await settled()
    expect(address()).toBe('/settings?tab=a')

    await go(-1)
    expect(address()).toBe('/start')
  })
})

describe('on a pinned host, whose address bar hides the team prefix', () => {
  afterEach(() => seedAppConfig(null as unknown as ConfigDto))

  it('pushes on a navigation and replaces on a POP', async () => {
    seedAppConfig({ singleTeam: true, pinnedTeamSlug: 'np' } as ConfigDto)
    window.history.replaceState(null, '', '/start')
    // A path no team route knows takes the prefix of the current language.
    const prefix = pathVariants.team('np')[getCurrentLocale()]
    router = UNSAFE_createRouter({
      routes: routesAt(prefix),
      history: getPinnedHistory()!,
    }).initialize()
    await settled()

    await push(`${prefix}/agenda`)
    await push(`${prefix}/old`)
    expect(address()).toBe('/settings?tab=a')
    await go(-1)
    expect(address()).toBe('/agenda')

    window.history.pushState(null, '', '/old')
    window.history.pushState(null, '', '/start')
    await go(-1)
    expect(address()).toBe('/settings?tab=a')
    await go(-1)
    expect(address()).toBe('/agenda')
  })
})
