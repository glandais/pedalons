import { describe, expect, it } from 'vitest'
import { siteRedirect } from './ssrRedirect'

describe('siteRedirect (WEB-378)', () => {
  it.each([
    ['/equipes/np', '/equipes/np'],
    ['/connexion?next=%2Fequipes%2Fnp%3Fa%3D1', '/connexion?next=%2Fequipes%2Fnp%3Fa%3D1'],
    ['/equipes/np/sorties/été', '/equipes/np/sorties/%C3%A9t%C3%A9'],
    ['/equipes/np%2F%2Fevil.example', '/equipes/np%2F%2Fevil.example'],
  ])('keeps a path of the site: %s', (target, expected) => {
    expect(siteRedirect(target)).toBe(expected)
  })

  it.each([
    '//evil.example',
    '//evil.example/equipes/np',
    '/\\evil.example',
    '/\t/evil.example',
    '/.//evil.example',
    'https://evil.example/',
    'javascript:alert(1)',
    'equipes/np',
    '',
  ])('refuses to leave the site: %j', (target) => {
    expect(siteRedirect(target)).toBe('/')
  })
})
