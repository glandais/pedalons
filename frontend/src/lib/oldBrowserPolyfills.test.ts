import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_THEME, mergeMantineTheme } from '@mantine/core'

/** The real inline script of index.html that supplies what Chrome 90 lacks (WEB-379). */
const template = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8')
const script = [...template.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map((m) => m[1])
  .find((code) => code.includes('hasOwn'))!

const natives: [object, string, PropertyDescriptor][] = (
  [
    [Object, 'hasOwn'],
    [Array.prototype, 'at'],
    [Array.prototype, 'findLastIndex'],
    [String.prototype, 'at'],
  ] as [object, string][]
).map(([owner, name]) => [owner, name, Object.getOwnPropertyDescriptor(owner, name)!])

const removeNatives = () => natives.forEach(([owner, name]) => Reflect.deleteProperty(owner, name))
const restoreNatives = () =>
  natives.forEach(([owner, name, native]) => Object.defineProperty(owner, name, native))

/** Calls `run` as in a browser without these methods, and puts them back before any assertion. */
function onOldBrowser<T>(run: () => T): T {
  removeNatives()
  try {
    return run()
  } finally {
    restoreNatives()
  }
}

const mergeTheme = () => mergeMantineTheme(DEFAULT_THEME, { headings: { fontWeight: '600' } })

describe('the polyfills of index.html (WEB-379)', () => {
  afterEach(restoreNatives)

  it("lets Mantine merge the site's theme without Object.hasOwn", () => {
    expect(() => onOldBrowser(mergeTheme)).toThrow(/hasOwn/)
    const theme = onOldBrowser(() => {
      new Function(script)()
      return mergeTheme()
    })
    expect(theme.headings.fontWeight).toBe('600')
  })

  it('behaves like the native methods', () => {
    const read = () => [
      Object.hasOwn({ a: undefined }, 'a'),
      Object.hasOwn({}, 'toString'),
      Object.hasOwn(Object.create(null) as object, 'a'),
      [1, 2, 3].findLastIndex((n) => n < 3),
      [1, 2, 3].findLastIndex((n) => n > 3),
      ...[0, 1, -1, -3, -4, 3, 1.7, NaN].flatMap((i) => [['x', 'y', 'z'].at(i), 'xyz'.at(i)]),
    ]
    const polyfilled = onOldBrowser(() => {
      new Function(script)()
      return read()
    })
    expect(polyfilled).toEqual(read())
  })

  it('leaves the native methods alone, and adds nothing enumerable', () => {
    new Function(script)()
    natives.forEach(([owner, name, native]) =>
      expect(Object.getOwnPropertyDescriptor(owner, name)).toEqual(native)
    )
    const keys = onOldBrowser(() => {
      new Function(script)()
      const found: string[] = []
      for (const key in ['x']) found.push(key)
      return found
    })
    expect(keys).toEqual(['0'])
  })
})
