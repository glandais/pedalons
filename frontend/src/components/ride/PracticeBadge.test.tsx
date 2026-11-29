import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

import { PracticeBadge } from './PracticeBadge'

afterEach(cleanup)

describe('PracticeBadge (WEB-232)', () => {
  it('shows nothing without a practice', () => {
    render(
      <MantineProvider>
        <PracticeBadge practice={undefined} />
        <PracticeBadge practice={null} />
      </MantineProvider>
    )
    expect(screen.queryByTestId('practice-badge')).toBeNull()
  })

  it('names the practice and carries it as data', () => {
    render(
      <MantineProvider>
        <PracticeBadge practice="MTB" />
      </MantineProvider>
    )
    const badge = screen.getByTestId('practice-badge')
    expect(badge.textContent).toBe('VTT')
    expect(badge.getAttribute('data-practice')).toBe('MTB')
  })
})
