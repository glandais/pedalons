import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useFavicon } from './useFavicon'

const icons = () =>
  [...document.querySelectorAll("link[rel~='icon']")].map((link) => link.getAttribute('href'))

describe('useFavicon', () => {
  beforeEach(() => {
    // Hands the site's icons back, then starts from what index.html declares.
    renderHook(() => useFavicon(null))
    document.head.innerHTML =
      '<link rel="icon" href="/favicon.ico" sizes="any" />' +
      '<link rel="icon" type="image/svg+xml" href="/icon.svg" />' +
      '<link rel="apple-touch-icon" href="/apple-touch-icon-180x180.png" />'
  })

  it('replaces every icon of the site with the logo', () => {
    renderHook(() => useFavicon('/logo-a'))
    expect(icons()).toEqual(['/logo-a'])
    expect(document.querySelector("link[rel='apple-touch-icon']")).not.toBeNull()
  })

  it('goes from one team to another, then back to the icons of the site', () => {
    const { rerender } = renderHook(({ url }) => useFavicon(url), {
      initialProps: { url: '/logo-a' as string | undefined },
    })
    rerender({ url: '/logo-b' })
    expect(icons()).toEqual(['/logo-b'])
    rerender({ url: undefined })
    expect(icons()).toEqual(['/favicon.ico', '/icon.svg'])
  })

  it('leaves the icons of the site alone for a team without a logo', () => {
    renderHook(() => useFavicon(undefined))
    expect(icons()).toEqual(['/favicon.ico', '/icon.svg'])
  })

  it('keeps the logo when the page is left', () => {
    renderHook(() => useFavicon('/logo-a')).unmount()
    expect(icons()).toEqual(['/logo-a'])
  })
})
