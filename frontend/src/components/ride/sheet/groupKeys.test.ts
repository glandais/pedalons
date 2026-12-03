import { describe, expect, it } from 'vitest'
import { renderHook } from '@testing-library/react'
import type { GroupRequest } from '@/api/dto'
import { useGroupKeys } from './groupKeys'
import { groupBlocks } from './groupBlocks'

const g = (name: string, extra: Partial<GroupRequest> = {}) => ({ name, ...extra }) as GroupRequest

describe('useGroupKeys (WEB-273)', () => {
  it('keeps the key of a group when another one takes a route and the order changes', () => {
    const x = g('X')
    const y = g('Y')
    const q = g('Q')
    const z = g('Z', { routeSlug: 'r1' })
    const { result, rerender } = renderHook(({ groups }) => useGroupKeys(groups), {
      initialProps: { groups: [x, y, q, z] },
    })
    const [, , qKey] = result.current
    // X is given r1: the sheet shows X, Z, Y, Q
    const x2 = { ...x, routeSlug: 'r1' }
    rerender({ groups: [x2, z, y, q] })
    const keys = result.current
    expect(keys[3]).toBe(qKey)
    const blocks = groupBlocks([x2, z, y, q], keys)
    expect(blocks.find((b) => b.indices.includes(3))?.key).toBe(`none:${qKey}`)
  })

  it('follows a group edited in place, and gives a new group a new key', () => {
    const a = g('A')
    const b = g('B')
    const { result, rerender } = renderHook(({ groups }) => useGroupKeys(groups), {
      initialProps: { groups: [a, b] },
    })
    const [aKey, bKey] = result.current
    rerender({ groups: [{ ...a, name: 'A2' }, b] })
    expect(result.current).toEqual([aKey, bKey])
    rerender({ groups: [{ ...a, name: 'A2' }, b, g('C')] })
    expect(result.current.slice(0, 2)).toEqual([aKey, bKey])
    expect(new Set(result.current).size).toBe(3)
  })

  it('follows a group that is removed from the middle', () => {
    const a = g('A')
    const b = g('B')
    const c = g('C')
    const { result, rerender } = renderHook(({ groups }) => useGroupKeys(groups), {
      initialProps: { groups: [a, b, c] },
    })
    const [aKey, , cKey] = result.current
    rerender({ groups: [a, c] })
    expect(result.current).toEqual([aKey, cKey])
  })
})
