import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'

const size = vi.hoisted(() => ({ width: 400 }))
vi.mock('@mantine/hooks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@mantine/hooks')>()),
  useElementSize: () => ({ ref: () => {}, width: size.width, height: 180 }),
}))
vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})

import { ClimbProfile } from './ClimbProfile'

afterEach(cleanup)

const SECTIONS = [
  { from: 10000, to: 10200, grade: 4.8 },
  { from: 10200, to: 11100, grade: 7.5 },
  { from: 11100, to: 12000, grade: 6.1111 },
]
const POINTS = [10000, 10200, 10500, 11100, 11600, 12000].map((d, i) => ({ d, z: 500 + i * 100 }))

function show(props: Partial<Parameters<typeof ClimbProfile>[0]> = {}) {
  return render(
    <MantineProvider>
      <ClimbProfile points={POINTS} sections={SECTIONS} ramps={[]} S={10000} E={12000} {...props} />
    </MantineProvider>
  )
}

describe('ClimbProfile (WEB-339)', () => {
  it('draws one area per section with its percentage written on it', () => {
    show()
    expect(screen.getAllByTestId('climb-section')).toHaveLength(3)
    expect(screen.getAllByTestId('climb-section-grade').map((n) => n.textContent)).toEqual([
      '5 %',
      '8 %',
      '6 %',
    ])
  })

  it('keeps a title on each area, and lists the sections for assistive technology', () => {
    show()
    const titles = [...document.querySelectorAll('svg title')].map((n) => n.textContent)
    expect(titles).toHaveLength(3)
    expect(titles[1]).toContain('8 %')
    expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(3)
  })

  it('adds the offset of its track to the km written, not to the drawing (MOB-265)', () => {
    show()
    const drawn = screen.getAllByTestId('climb-section').map((n) => n.getAttribute('points'))
    cleanup()
    show({ offset: 5000 })
    expect(screen.getAllByTestId('climb-section').map((n) => n.getAttribute('points'))).toEqual(
      drawn
    )
    const text = (screen.getByTestId('climb-profile').textContent ?? '').replace(/\s/g, ' ')
    expect(text).toContain('15,0 km')
    expect(text).toContain('17,0 km')
    expect(text).not.toContain('10,0 km')
  })

  it('writes a narrow section upright, smaller, rather than not at all', () => {
    // 200 px for 2 000 m: the first section (200 m) is 19 px
    size.width = 200
    show()
    const labels = screen.getAllByTestId('climb-section-grade')
    expect(labels.map((n) => n.textContent)).toEqual(['5 %', '8 %', '6 %'])
    expect(labels[0].getAttribute('data-upright')).toBe('true')
    expect(labels[1].getAttribute('data-upright')).toBeNull()
    size.width = 400
  })

  it('writes every percentage of a long climb of 16 sections in a 392 px column', () => {
    size.width = 400
    const sections = Array.from({ length: 16 }, (_, i) => ({
      from: i * 600,
      to: (i + 1) * 600,
      grade: 5 + (i % 4),
    }))
    const points = [0, 2500, 5000, 7500, 9600].map((d, i) => ({ d, z: 100 + i * 120 }))
    show({ points, sections, S: 0, E: 9600 })
    expect(screen.getAllByTestId('climb-section-grade')).toHaveLength(16)
  })

  it('marks every steep stretch under the axis', () => {
    show({
      ramps: [
        { start: 10500, end: 10650, maxGrade: 12, at: 10575 },
        { start: 11600, end: 11700, maxGrade: 9.4, at: 11675 },
      ],
    })
    expect(screen.getAllByTestId('climb-ramp-marker')).toHaveLength(2)
    expect(screen.getAllByTestId('climb-ramp')).toHaveLength(2)
  })

  it('is drawn from the sections when the track has no altitude', () => {
    show({ points: POINTS.map((p) => ({ ...p, z: undefined })) })
    expect(screen.getAllByTestId('climb-section')).toHaveLength(3)
  })

  it('draws nothing before it is measured', () => {
    size.width = 0
    show()
    expect(screen.queryAllByTestId('climb-section')).toHaveLength(0)
    size.width = 400
  })
})
